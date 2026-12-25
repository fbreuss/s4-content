// Reference implementation of the language switch for the launcher. No dependencies, no saved state: everything follows
// from languages.json and the files in the game folder, so it also repairs itself after an aborted download or after
// Ubisoft Connect restored its own files.
//
// Three rules for every path that occurs in any language pack:
//   A  the selected pack has the path      -> the file must be exactly the one of the pack, else install it
//   B  it has not, but the file on disk is one of a language pack (now or earlier)
//                                          -> put the original back, or delete it if the game has no such original
//   C  anything else (original, missing, changed by the player, e.g. removed intros) -> never touch it
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

// The only places a language file may be written to. The launcher runs as administrator: check every path, always.
// Texts (Txt/s4_texts.dat*) have balancing values, they come from BalanceConfigs.zip, never from a language pack.
const ALLOWED = [
  /^VideoEN\/[A-Za-z0-9_]+\.bik$/i,
  /^Snd\/Campaign(EN)?\/[A-Za-z0-9_]+\.mp3$/i,
];

export function isAllowedPath(relPath) {
  return ALLOWED.some((r) => r.test(relPath));
}

export async function sha256File(file) {
  const hash = crypto.createHash('sha256');
  for await (const chunk of fs.createReadStream(file)) hash.update(chunk);
  return hash.digest('hex');
}

function statOrNull(file) {
  try {
    return fs.statSync(file);
  } catch (e) {
    if (e.code === 'ENOENT') return null;
    throw e;
  }
}

const key = (relPath) => relPath.toLowerCase();

// The pack files that belong into the game folder for this language; empty for a language without a pack.
export function wantedFiles(index, gameLanguage, { video = true } = {}) {
  const language = Object.values(index.languages).find((l) => l.gameLanguage === gameLanguage);
  if (!language) return [];
  return Object.entries(language.parts)
    .filter(([part]) => video || part !== 'video')
    .flatMap(([, files]) => files);
}

// Compares the game folder with the selected language. Changes nothing.
// -> { install: [file entries], remove: [paths], downloadSize }
export async function planLanguage(index, gameDir, gameLanguage, options = {}) {
  const wanted = new Map(wantedFiles(index, gameLanguage, options).map((f) => [key(f.path), f]));
  const original = new Map(index.original.map((f) => [key(f.path), f]));

  // every file that ever came from a language pack, by path
  const fromPacks = new Map();
  const add = (f) => fromPacks.set(key(f.path), [...(fromPacks.get(key(f.path)) || []), f]);
  Object.values(index.languages).forEach((l) => Object.values(l.parts).flat().forEach(add));
  (index.former || []).forEach(add);

  const install = [];
  const remove = [];
  for (const [k, packFiles] of fromPacks) {
    const relPath = packFiles[0].path;
    if (!isAllowedPath(relPath)) throw new Error(`Path not allowed: ${relPath}`);
    const target = path.join(gameDir, ...relPath.split('/'));
    const stat = statOrNull(target);

    const want = wanted.get(k);
    if (want) {
      // rule A; the size alone already tells most differences, so only equal sizes are hashed
      if (!stat || stat.size !== want.size || (await sha256File(target)) !== want.sha256) install.push(want);
      continue;
    }

    // rules B and C
    if (!stat) continue;
    const sameSize = packFiles.filter((f) => f.size === stat.size);
    if (!sameSize.length) continue;
    const hash = await sha256File(target);
    if (!sameSize.some((f) => f.sha256 === hash)) continue;
    const orig = original.get(k);
    if (!orig) remove.push(relPath);
    else if (orig.sha256 !== hash) install.push(orig);
  }
  return { install, remove, downloadSize: install.reduce((sum, f) => sum + f.size, 0) };
}

// Carries out a plan. fetchTo(file, target) writes the content of a file entry to `target` (download or local copy).
// Every file goes to <name>.su-part next to its target first and replaces the old one only after its hash was checked:
// no second copy stays on the disk, and an aborted download leaves the old file usable.
export async function applyPlan(plan, gameDir, fetchTo, onFile = () => {}) {
  for (const file of plan.install) {
    if (!isAllowedPath(file.path)) throw new Error(`Path not allowed: ${file.path}`);
    const target = path.join(gameDir, ...file.path.split('/'));
    const part = `${target}.su-part`;
    fs.mkdirSync(path.dirname(target), { recursive: true });
    onFile('install', file.path, file.size);
    await fetchTo(file, part);
    const hash = await sha256File(part);
    if (hash !== file.sha256) {
      fs.rmSync(part, { force: true });
      throw new Error(`Hash mismatch: ${file.path}`);
    }
    fs.renameSync(part, target);
  }
  for (const relPath of plan.remove) {
    if (!isAllowedPath(relPath)) throw new Error(`Path not allowed: ${relPath}`);
    onFile('remove', relPath, 0);
    fs.rmSync(path.join(gameDir, ...relPath.split('/')), { force: true });
  }
}
