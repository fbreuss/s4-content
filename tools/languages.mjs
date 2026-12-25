// Language packs for The Settlers IV: publishes languages/ (see languages/README.md).
//
//   node tools/languages.mjs check              validate languages/, print the sizes (no network, no key)
//   node tools/languages.mjs publish            (CI) upload new files, write languages.json + .sig into PAGES_DIR
//   node tools/languages.mjs originals --game <folder>
//                                               copy the missing original files from a game folder into languages/original/
//   node tools/languages.mjs apply --game <folder> --language <pl|hu|...|original> [--no-video] [--dry-run]
//                                               switch the language of a game folder, like the launcher will do it
//
// Only voices and videos: the texts have balancing values and therefore come from bin/s4_artifacts/BalanceConfigs.zip.
// There is only the current state for all releases (branches), no versions to look after: the branch whose languages/ was
// changed last counts. All files hang on ONE GitHub release (tag "languages"), named by SHA-256.
//
// CI environment: PAGES_DIR, COMMIT, GITHUB_REPOSITORY, SIGNING_KEY (Ed25519 PKCS#8 PEM), GH_TOKEN; SRC_DIR optional.
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { applyPlan, isAllowedPath, planLanguage, sha256File } from './languages-apply.mjs';

const FORMAT = 1;
const RELEASE = 'languages';
const UPLOAD_BATCH = 20;
const MAX_FILE_SIZE = 100 * 1024 * 1024; // git push limit of GitHub
const PARTS = { Snd: 'voice', VideoEN: 'video' }; // first folder -> part of the index
const ROOT = process.env.SRC_DIR || path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIR = path.join(ROOT, 'languages');
const CONFIG_FILE = path.join(DIR, 'config.json');
// SHA-256 of Ubisoft's original files that a pack can replace
const ORIGINALS_FILE = path.join(DIR, 'original-files.json');

const readJson = (file) => JSON.parse(fs.readFileSync(file, 'utf8'));
const key = (p) => p.toLowerCase();
const mb = (bytes) => `${(bytes / 1e6).toFixed(1)} MB`;
const sizeOf = (files) => files.reduce((sum, f) => sum + f.size, 0);
const byPath = (a, b) => (key(a.path) < key(b.path) ? -1 : 1);
const packFiles = (index) => Object.values(index.languages).flatMap((l) => Object.values(l.parts).flat());

function walk(dir, prefix = '') {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const rel = prefix ? `${prefix}/${e.name}` : e.name;
    return e.isDirectory() ? walk(path.join(dir, e.name), rel) : [rel];
  });
}

async function readPack(id, local) {
  const files = [];
  for (const rel of walk(path.join(DIR, id))) {
    const abs = path.join(DIR, id, ...rel.split('/'));
    const file = { path: rel, sha256: await sha256File(abs), size: fs.statSync(abs).size };
    local.set(file.sha256, abs);
    files.push(file);
  }
  return files.sort(byPath);
}

// languages/ -> { index without urls, local: sha256 -> file on this computer }; throws if anything is wrong.
async function readLanguages() {
  const config = readJson(CONFIG_FILE);
  const known = new Map(Object.entries(readJson(ORIGINALS_FILE)).map(([p, f]) => [key(p), { path: p, ...f }]));
  const problems = [];
  const local = new Map();

  const folders = fs.readdirSync(DIR, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name);
  for (const id of folders) {
    if (id !== 'original' && !config.languages[id]) problems.push(`${id}/: not in config.json`);
  }

  const original = await readPack('original', local);
  const available = new Set(original.map((f) => key(f.path)));
  for (const f of original) {
    if (known.get(key(f.path))?.sha256 !== f.sha256) problems.push(`original/${f.path}: not Ubisoft's file`);
  }

  const languages = {};
  const numbers = new Set();
  for (const [id, { name, gameLanguage }] of Object.entries(config.languages)) {
    if (!name || !Number.isInteger(gameLanguage)) problems.push(`${id}: "name" and "gameLanguage" are required`);
    if (numbers.has(gameLanguage)) problems.push(`${id}: gameLanguage ${gameLanguage} is used twice`);
    numbers.add(gameLanguage);
    const files = await readPack(id, local);
    const parts = {};
    const seen = new Set();
    for (const f of files) {
      if (seen.has(key(f.path))) problems.push(`${id}/${f.path}: occurs twice (upper/lower case)`);
      seen.add(key(f.path));
      const orig = known.get(key(f.path));
      if (orig?.sha256 === f.sha256) problems.push(`${id}/${f.path}: is the original file, leave it out`);
      else if (orig && !available.has(key(f.path))) {
        problems.push(`original/${orig.path}: missing, ${id} replaces it (node tools/languages.mjs originals --game <folder>)`);
      }
      const part = PARTS[f.path.split('/')[0]];
      (parts[part] = parts[part] || []).push(f);
    }
    languages[id] = { name, gameLanguage, parts };
  }

  for (const [where, files] of [['original', original], ...Object.entries(languages).map(([id, l]) => [id, Object.values(l.parts).flat()])]) {
    for (const f of files) {
      if (!isAllowedPath(f.path)) problems.push(`${where}/${f.path}: not a path a language file may have`);
      if (!f.size) problems.push(`${where}/${f.path}: is empty`);
      if (f.size > MAX_FILE_SIZE) problems.push(`${where}/${f.path}: larger than 100 MB`);
    }
  }
  if (problems.length) throw new Error(`languages/:\n  ${[...new Set(problems)].join('\n  ')}`);
  return { index: { format: FORMAT, version: 0, original, languages, former: [] }, local };
}

function print(index) {
  const line = (id, name, files) => console.log(`  ${id.padEnd(9)}${name.padEnd(6)}${String(files.length).padStart(4)} files ${mb(sizeOf(files)).padStart(9)}`);
  line('original', '', index.original);
  for (const [id, l] of Object.entries(index.languages)) {
    for (const [part, files] of Object.entries(l.parts)) line(id, part, files);
  }
  const without = Object.keys(index.languages).filter((id) => !packFiles({ languages: { [id]: index.languages[id] } }).length);
  if (without.length) console.log(`  English voices and videos: ${without.join(', ')}`);
}

// Files that were published before: the launcher has to recognise them to clean up (rule B in languages-apply.mjs).
function formerFiles(published, next) {
  const id = (f) => `${key(f.path)} ${f.sha256}`;
  const current = new Set(packFiles(next).map(id));
  const former = new Map();
  for (const f of published ? [...(published.former || []), ...packFiles(published)] : []) {
    if (!current.has(id(f))) former.set(id(f), { path: f.path, sha256: f.sha256, size: f.size });
  }
  return [...former.values()].sort(byPath);
}

function gh(args) {
  for (let attempt = 1; ; attempt++) {
    try {
      return execFileSync('gh', args, { stdio: ['ignore', 'pipe', 'inherit'] }).toString();
    } catch (e) {
      if (attempt >= 4) throw e;
      console.warn(`gh ${args[0]} ${args[1]} failed, retrying (${attempt})...`);
      execFileSync('sleep', [`${attempt * 10}`]);
    }
  }
}

// GitHub API; undefined if there is no such thing.
async function get(repo, rel) {
  const api = process.env.GITHUB_API_URL || 'https://api.github.com';
  const headers = { accept: 'application/vnd.github+json', authorization: `Bearer ${process.env.GH_TOKEN}`, 'user-agent': 's4-content' };
  const res = await fetch(`${api}/repos/${repo}/${rel}`, { headers });
  if (res.status === 404) return undefined;
  if (!res.ok) throw new Error(`GitHub: ${rel}: HTTP ${res.status}`);
  return res.json();
}

// The version is the time (Unix seconds) of the last commit that changed languages/, so nobody has to count it up.
async function lastChange(repo) {
  const [commit] = await get(repo, `commits?sha=${process.env.COMMIT}&path=languages&per_page=1`);
  return Date.parse(commit.commit.committer.date) / 1000;
}

// Names of the completely uploaded files; undefined if the release does not exist.
async function uploadedFiles(repo) {
  const release = await get(repo, `releases/tags/${RELEASE}`);
  if (!release) return undefined;
  const files = new Map();
  for (let page = 1; ; page++) {
    const list = await get(repo, `releases/${release.id}/assets?per_page=100&page=${page}`);
    list.filter((a) => a.state === 'uploaded').forEach((a) => files.set(a.name, a.size));
    if (list.length < 100) return files;
  }
}

async function upload(files, local, repo) {
  let uploaded = await uploadedFiles(repo);
  if (!uploaded) {
    gh(['release', 'create', RELEASE, '--repo', repo, '--target', process.env.COMMIT, '--title', 'Sprachpakete',
      '--notes', 'Dateien aus languages/, benannt nach SHA-256.', '--latest=false']);
    uploaded = new Map();
  }
  const missing = files.filter((f) => uploaded.get(f.sha256) !== f.size);
  const staging = fs.mkdtempSync(path.join(process.env.RUNNER_TEMP || os.tmpdir(), 'languages-'));
  for (let i = 0; i < missing.length; i += UPLOAD_BATCH) {
    const batch = missing.slice(i, i + UPLOAD_BATCH).map((f) => {
      const target = path.join(staging, f.sha256);
      fs.copyFileSync(local.get(f.sha256), target);
      return target;
    });
    gh(['release', 'upload', RELEASE, '--repo', repo, '--clobber', ...batch]);
    batch.forEach((f) => fs.rmSync(f));
  }
  console.log(`${missing.length} of ${files.length} files uploaded (${mb(sizeOf(missing))})`);
}

async function publish() {
  for (const name of ['PAGES_DIR', 'COMMIT', 'GITHUB_REPOSITORY', 'SIGNING_KEY', 'GH_TOKEN']) {
    if (!process.env[name]) throw new Error(`Missing environment variable ${name}`);
  }
  const repo = process.env.GITHUB_REPOSITORY;
  const target = path.join(process.env.PAGES_DIR, 'languages.json');
  const published = fs.existsSync(target) ? readJson(target) : undefined;
  const version = await lastChange(repo);
  if (published && published.version > version) {
    console.log('Newer language files of another branch are already published: nothing to do.');
    return;
  }

  const { index, local } = await readLanguages();
  index.version = version;
  index.former = formerFiles(published, index);
  for (const f of [...index.original, ...packFiles(index)]) f.url = `https://github.com/${repo}/releases/download/${RELEASE}/${f.sha256}`;
  if (JSON.stringify(published) === JSON.stringify(index)) {
    console.log('The language files are already published.');
    return;
  }

  print(index);
  await upload([...new Map([...index.original, ...packFiles(index)].map((f) => [f.sha256, f])).values()], local, repo);

  // The signature covers the exact bytes of the file, like in publish.mjs.
  const data = Buffer.from(`${JSON.stringify(index, null, 2)}\n`);
  const signature = crypto.sign(null, data, crypto.createPrivateKey(process.env.SIGNING_KEY));
  fs.writeFileSync(target, data);
  fs.writeFileSync(`${target}.sig`, `${signature.toString('base64')}\n`);
  console.log('languages.json written');
}

async function check() {
  print((await readLanguages()).index);
  console.log('OK');
}

function option(args, name) {
  const i = args.indexOf(name);
  return i < 0 ? undefined : args[i + 1];
}

function gameFolder(args) {
  const dir = option(args, '--game');
  if (!dir || !fs.existsSync(path.join(dir, 'S4_Main.exe'))) throw new Error('--game: folder with S4_Main.exe required');
  return dir;
}

async function originals(args) {
  const gameDir = gameFolder(args);
  const config = readJson(CONFIG_FILE);
  const replaced = new Set(Object.keys(config.languages).flatMap((id) => walk(path.join(DIR, id)).map(key)));
  let copied = 0;
  for (const [rel, f] of Object.entries(readJson(ORIGINALS_FILE))) {
    const target = path.join(DIR, 'original', ...rel.split('/'));
    if (!replaced.has(key(rel)) || fs.existsSync(target)) continue;
    const source = path.join(gameDir, ...rel.split('/'));
    if (!fs.existsSync(source) || (await sha256File(source)) !== f.sha256) {
      console.warn(`  ${rel}: missing or changed in the game folder (Ubisoft Connect: "verify files")`);
      process.exitCode = 1;
      continue;
    }
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.copyFileSync(source, target);
    copied++;
  }
  console.log(`${copied} original files copied`);
}

async function apply(args) {
  const gameDir = gameFolder(args);
  const { index, local } = await readLanguages();
  const id = option(args, '--language');
  if (id !== 'original' && !index.languages[id]) throw new Error(`--language: original, ${Object.keys(index.languages).join(', ')}`);

  const gameLanguage = id === 'original' ? -1 : index.languages[id].gameLanguage;
  const plan = await planLanguage(index, gameDir, gameLanguage, { video: !args.includes('--no-video') });
  console.log(`${id}: ${plan.install.length} files to install (${mb(plan.downloadSize)}), ${plan.remove.length} to remove`);
  if (args.includes('--dry-run')) {
    plan.install.forEach((f) => console.log(`  install ${f.path}`));
    plan.remove.forEach((p) => console.log(`  remove  ${p}`));
    return;
  }
  await applyPlan(plan, gameDir, async (file, target) => fs.copyFileSync(local.get(file.sha256), target));
  console.log('Done.');
}

const [command, ...args] = process.argv.slice(2);
const commands = { check, publish, originals, apply };
if (!commands[command]) {
  console.error(`Usage: node tools/languages.mjs ${Object.keys(commands).join('|')}`);
  process.exitCode = 1;
} else {
  try {
    await commands[command](args);
  } catch (e) {
    console.error(`ERROR: ${e.message}`);
    process.exitCode = 1;
  }
}
