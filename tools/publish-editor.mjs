// Publishes the map editor as signed, immutable versions, apart from the S4 content in bin/: with numbers of its own,
// below editor/ on the gh-pages branch. Runs in GitHub Actions at every push after publish.mjs. The editor updates
// itself from there (its src/main/update), the launcher fetches it from there too.
//
//   editor/stable   the version for everyone: release "stable"
//   editor/test     the version for who switched "Test versions" on in the editor: release "test". While there is none
//                   newer than the stable one, "test" is the stable one.
//
// Whatever the branch: the editor packed last counts. A push with the same or an older one publishes nothing.
//
//   node tools/publish-editor.mjs check     local dry run: what a push would publish (no network, no key)
//   node tools/publish-editor.mjs publish   (CI) upload new files, write the manifests, point the releases at them
//
// CI environment as for publish.mjs: SRC_DIR, PAGES_DIR, COMMIT, COMMIT_MESSAGE, GITHUB_REPOSITORY, GH_TOKEN, SIGNING_KEY.
// Tests: ASSET_DIR + ASSET_URL put the files into a folder instead of GitHub releases.
//
// This file comes from the editor's own repository (s4-helper, scripts/s4-content): change it there, "npm run release"
// copies it here together with editor/.
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import zlib from 'node:zlib';

const KIND = 's4-editor';
const FORMAT = 1;
const RELEASES = ['stable', 'test'];
const UPLOAD_BATCH = 20;
const MAX_ASSETS = 900;
const PACK_FROM = 0.9;
const ZIP_NAME = 'Settlers-IV-Map-Editor.zip';
const EXE = 'Settlers IV Map Editor.exe';
const BUILD_FILE = 'resources/app/build.json';

const SRC_DIR = process.env.SRC_DIR || path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const EDITOR_DIR = path.join(SRC_DIR, 'editor');

function env(name) {
  const value = process.env[name];
  if (!value) throw new Error(`Missing environment variable ${name}`);
  return value;
}

const readJson = (file, fallback) => (fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : fallback);
const sha256 = (data) => crypto.createHash('sha256').update(data).digest('hex');

// The signature covers the exact bytes of the file; the editor verifies them before parsing.
function writeSigned(file, obj, key) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, `${JSON.stringify(obj, null, 1)}\n`);
  fs.writeFileSync(`${file}.sig`, `${crypto.sign(null, fs.readFileSync(file), key).toString('base64')}\n`);
}

function walk(dir, prefix = '') {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const rel = prefix ? `${prefix}/${e.name}` : e.name;
    if (e.isDirectory()) return walk(path.join(dir, e.name), rel);
    if (!e.isFile()) throw new Error(`${rel}: only regular files and folders are allowed`);
    return [rel];
  });
}

const dirOf = (release) => path.join(EDITOR_DIR, release);

// GitHub takes no file above 100 MB into a repository: "npm run release" cuts big ones into <name>.part01, .part02 ...
function collectFiles(release) {
  const dir = dirOf(release);
  const parts = new Map();
  for (const rel of walk(dir).sort()) {
    const m = /^(.*)\.part(\d\d)$/.exec(rel);
    const name = m ? m[1] : rel;
    const list = parts.get(name) ?? parts.set(name, []).get(name);
    list.push({ rel, n: m ? Number(m[2]) : 0 });
  }
  const files = [];
  const seen = new Set();
  for (const [name, list] of parts) {
    if (/[\\:*?"<>|\x00-\x1f]/.test(name)) throw new Error(`${name}: invalid character in the path`);
    if (seen.has(name.toLowerCase())) throw new Error(`${name}: there twice (upper and lower case)`);
    seen.add(name.toLowerCase());
    if (list[0].n && list.some((p, i) => p.n !== i + 1)) throw new Error(`${name}: a part is missing`);
    if (!list[0].n && list.length > 1) throw new Error(`${name}: there both whole and in parts`);
    const data = Buffer.concat(list.map((p) => fs.readFileSync(path.join(dir, p.rel))));
    files.push({ path: name, sha256: sha256(data), size: data.length, data });
  }
  for (const need of [EXE, BUILD_FILE, 'resources/app/out/main/index.js', 'resources/app/out/main/applyUpdate.js'])
    if (!files.some((f) => f.path === need)) throw new Error(`editor/${release}/${need} is missing`);
  const { version, build, test } = JSON.parse(files.find((f) => f.path === BUILD_FILE).data.toString('utf8'));
  if (typeof version !== 'string' || Number.isNaN(Date.parse(build))) throw new Error(`editor/${release}/${BUILD_FILE} is not complete`);
  // (copied by hand instead of "npm run release:promote": nobody could get back from it to the stable version)
  if ((test === true) !== (release === 'test')) throw new Error(`editor/${release} holds a ${test ? 'test' : 'stable'} version. Use npm run release, release:test or release:promote of the editor`);
  return { files, version, build };
}

function gh(args) {
  for (let attempt = 1; ; attempt++)
    try {
      return execFileSync('gh', args, { stdio: ['ignore', 'pipe', 'inherit'] }).toString();
    } catch (e) {
      if (attempt >= 4) throw e;
      console.warn(`gh ${args[0]} ${args[1]} failed, trying again (${attempt}) ...`);
      execFileSync('sleep', [`${attempt * 10}`]);
    }
}

function releaseExists(repo, tag) {
  try {
    execFileSync('gh', ['release', 'view', tag, '--repo', repo], { stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
}

// Uploads the new files, each named by its SHA-256 (packed ones with .gz), and with a stable version the whole editor as
// a ZIP for people who do not have it yet: https://github.com/<repo>/releases/latest/download/Settlers-IV-Map-Editor.zip
// (a test version is a pre-release, which is never the "latest". Its files stay in use: do not delete the release.)
function upload(objects, all, tag, title, index, test) {
  const work = fs.mkdtempSync(path.join(process.env.RUNNER_TEMP || os.tmpdir(), 'editor-'));
  const local = process.env.ASSET_DIR;
  const repo = local ? '' : env('GITHUB_REPOSITORY');
  if (objects.length > MAX_ASSETS) throw new Error(`${objects.length} new files are too many for one release`);
  const names = [];
  for (const f of objects) {
    const gz = zlib.gzipSync(f.data, { level: 9 });
    const packed = gz.length < f.size * PACK_FROM;
    const name = packed ? `${f.sha256}.gz` : f.sha256;
    fs.writeFileSync(path.join(work, name), packed ? gz : f.data);
    names.push(name);
    const base = local ? `${env('ASSET_URL')}${tag}` : `https://github.com/${repo}/releases/download/${tag}`;
    index.objects[f.sha256] = { url: `${base}/${name}`, ...(packed ? { encoding: 'gzip', packed: gz.length } : {}) };
  }
  if (local) {
    fs.mkdirSync(path.join(local, tag), { recursive: true });
    for (const name of names) fs.copyFileSync(path.join(work, name), path.join(local, tag, name));
  } else {
    if (!releaseExists(repo, tag))
      gh(['release', 'create', tag, '--repo', repo, '--target', env('COMMIT'), '--title', title, '--notes', process.env.COMMIT_MESSAGE || title, '--latest=false', ...(test ? ['--prerelease'] : [])]);
    for (let i = 0; i < names.length; i += UPLOAD_BATCH) gh(['release', 'upload', tag, '--repo', repo, '--clobber', ...names.slice(i, i + UPLOAD_BATCH).map((n) => path.join(work, n))]);
    if (!test) {
      const root = path.join(work, 'zip', 'Settlers IV Map Editor');
      for (const f of all) {
        fs.mkdirSync(path.dirname(path.join(root, f.path)), { recursive: true });
        fs.writeFileSync(path.join(root, f.path), f.data);
      }
      execFileSync('zip', ['-q', '-r', path.join(work, ZIP_NAME), 'Settlers IV Map Editor'], { cwd: path.join(work, 'zip'), stdio: 'inherit' });
      gh(['release', 'upload', tag, '--repo', repo, '--clobber', path.join(work, ZIP_NAME)]);
      gh(['release', 'edit', tag, '--repo', repo, '--latest']);
    }
  }
  fs.rmSync(work, { recursive: true, force: true });
}

/** Publishes one of the two when it is new; true: `index` changed. */
function publishOne(release, index, pages, key) {
  const { files, version, build } = collectFiles(release);
  const test = release === 'test';
  const at = Date.parse(build);
  const there = index.releases[release];
  const stable = index.releases.stable;
  const content = sha256(files.map((f) => `${f.path}\0${f.sha256}\n`).join(''));
  const say = (text) => console.log(`${release}: ${text}`);
  if (content === there?.content) return say(`nothing new, this is version ${there.version}.`);
  if (test && stable && at <= Date.parse(stable.build)) return say(`not published, the stable version (${stable.build}) is newer than this one (${build}).`);
  // (an editor only ever takes a build packed later than its own)
  if (there && at <= Date.parse(there.build))
    return say(`not published, this editor (${build}) is older than the one published (${there.build}). To go back to an old state, pack it again: npm run release`);
  const number = index.latest + 1;
  const seen = new Set();
  const objects = files.filter((f) => !index.objects[f.sha256] && !seen.has(f.sha256) && seen.add(f.sha256));
  say(`version ${number}: ${version} (${build}), ${files.length} files, ${objects.length} new.`);
  upload(objects, files, `editor-v${number}`, `Map editor ${version}${test ? ' test version' : ''} (${build.slice(0, 16).replace('T', ' ')} UTC)`, index, test);
  writeSigned(
    path.join(pages, 'manifests', `${number}.json`),
    {
      kind: KIND,
      format: FORMAT,
      version: number,
      name: version,
      build,
      ...(test ? { test: true } : {}),
      created: new Date().toISOString(),
      commit: process.env.COMMIT || '',
      message: process.env.COMMIT_MESSAGE || '',
      files: files.map((f) => ({ path: f.path, sha256: f.sha256, size: f.size, ...index.objects[f.sha256] })),
    },
    key,
  );
  index.latest = number;
  index.releases[release] = { version: number, name: version, build, content };
  // (who gets the test versions gets a stable one that is newer - or the same one, now for everyone)
  if (!test && !(Date.parse(index.releases.test?.build) > at)) index.releases.test = index.releases.stable;
  return true;
}

function publish() {
  const present = RELEASES.filter((release) => fs.existsSync(dirOf(release)));
  if (!present.length) return console.log('No editor/ on this branch.');
  const pages = path.join(env('PAGES_DIR'), 'editor');
  const key = crypto.createPrivateKey(env('SIGNING_KEY'));
  const indexFile = path.join(pages, 'index.json');
  const index = readJson(indexFile, { latest: 0, releases: {}, objects: {} });
  for (const release of present) {
    if (!publishOne(release, index, pages, key)) continue;
    const releases = Object.fromEntries(Object.entries(index.releases).map(([name, { version, name: v, build }]) => [name, { version, name: v, build }]));
    writeSigned(path.join(pages, 'releases.json'), { kind: KIND, format: FORMAT, seq: index.latest, updated: new Date().toISOString(), releases }, key);
    fs.writeFileSync(indexFile, `${JSON.stringify(index, null, 1)}\n`);
  }
}

function check() {
  for (const release of RELEASES.filter((r) => fs.existsSync(dirOf(r)))) {
    const { files, version, build } = collectFiles(release);
    console.log(`${release}: ${version} (${build}), ${files.length} files, ${(files.reduce((n, f) => n + f.size, 0) / 1e6).toFixed(0)} MB, all there.`);
  }
}

const command = { check, publish }[process.argv[2]];
if (!command) {
  console.error('Usage: node tools/publish-editor.mjs check|publish');
  process.exit(2);
}
try {
  command();
} catch (e) {
  console.error(e.message || e);
  process.exit(1);
}
