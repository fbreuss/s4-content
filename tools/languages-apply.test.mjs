// node --test tools/        tests of the switch logic with small made-up files, no packs needed
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { beforeEach, afterEach, test } from 'node:test';
import { applyPlan, isAllowedPath, planLanguage } from './languages-apply.mjs';

const ENGLISH = 0;
const GERMAN = 1;
const SPANISH = 3;
const POLISH = 5;
const HUNGARIAN = 11;

const contents = new Map();
const entry = (relPath, content) => {
  const sha256 = crypto.createHash('sha256').update(content).digest('hex');
  contents.set(sha256, content);
  return { path: relPath, sha256, size: Buffer.byteLength(content) };
};

const original = {
  'VideoEN/Intro_US.bik': 'intro english',
  'VideoEN/Cut01.bik': 'cut without speech',
  'Snd/CampaignEN/dark01.MP3': 'dark english',
  'Snd/Campaign/AO_picture1.mp3': 'picture german',
};
const index = {
  original: Object.entries(original).filter(([p]) => !p.includes('Cut01')).map(([p, c]) => entry(p, c)),
  languages: {
    es: { gameLanguage: SPANISH, parts: {} },
    pl: {
      gameLanguage: POLISH,
      parts: {
        voice: [
          entry('Snd/CampaignEN/dark01.mp3', 'dark polish!'), // same size as the English one
          entry('Snd/CampaignEN/AO_roman1.mp3', 'roman polish'), // no English original
          entry('Snd/Campaign/AO_picture1.mp3', 'picture polish'),
        ],
        video: [entry('VideoEN/Intro_US.bik', 'intro polish')],
      },
    },
    hu: {
      gameLanguage: HUNGARIAN,
      parts: {
        voice: [
          entry('Snd/CampaignEN/dark01.mp3', 'dark hungarian'),
          entry('Snd/CampaignEN/AO_roman1.mp3', 'roman hungarian'),
        ],
      },
    },
  },
  former: [entry('Snd/CampaignEN/AO_roman1.mp3', 'roman polish, first version')],
};

let game;
const file = (p) => path.join(game, ...p.split('/'));
const write = (p, c) => {
  fs.mkdirSync(path.dirname(file(p)), { recursive: true });
  fs.writeFileSync(file(p), c);
};
const read = (p) => (fs.existsSync(file(p)) ? fs.readFileSync(file(p), 'utf8') : null);
const fetchTo = async (f, target) => fs.writeFileSync(target, contents.get(f.sha256));
const switchTo = async (language, options) => {
  const plan = await planLanguage(index, game, language, options);
  await applyPlan(plan, game, fetchTo);
  return plan;
};
const snapshot = () =>
  fs.readdirSync(game, { recursive: true, withFileTypes: true })
    .filter((e) => e.isFile())
    .map((e) => path.join(e.parentPath ?? e.path, e.name))
    .sort()
    .map((f) => [path.relative(game, f).toLowerCase(), fs.readFileSync(f, 'utf8')]);
const isEmpty = (plan) => !plan.install.length && !plan.remove.length;

beforeEach(() => {
  game = fs.mkdtempSync(path.join(os.tmpdir(), 's4-languages-'));
  Object.entries(original).forEach(([p, c]) => write(p, c));
});
afterEach(() => fs.rmSync(game, { recursive: true, force: true }));

test('untouched game, language without own files: nothing to do', async () => {
  assert.ok(isEmpty(await planLanguage(index, game, ENGLISH)));
  assert.ok(isEmpty(await planLanguage(index, game, GERMAN)));
  assert.ok(isEmpty(await planLanguage(index, game, SPANISH)));
});

test('Polish installs everything, a second start has nothing to do', async () => {
  const plan = await switchTo(POLISH);
  assert.equal(plan.install.length, 4);
  assert.equal(read('Snd/CampaignEN/dark01.mp3'), 'dark polish!');
  assert.equal(read('Snd/CampaignEN/AO_roman1.mp3'), 'roman polish');
  assert.equal(read('VideoEN/Cut01.bik'), 'cut without speech');
  assert.ok(isEmpty(await planLanguage(index, game, POLISH)));
});

test('back to English gives exactly the original folder', async () => {
  const before = snapshot();
  await switchTo(POLISH);
  await switchTo(ENGLISH);
  assert.deepEqual(snapshot(), before);
});

test('Polish -> Hungarian leaves nothing Polish', async () => {
  await switchTo(POLISH);
  await switchTo(HUNGARIAN);
  assert.equal(read('Snd/CampaignEN/AO_roman1.mp3'), 'roman hungarian');
  assert.equal(read('VideoEN/Intro_US.bik'), 'intro english');
  assert.equal(read('Snd/Campaign/AO_picture1.mp3'), 'picture german');
  assert.ok(!snapshot().some(([, c]) => c.includes('polish')));
});

test('videos are optional, switching them off restores the original ones', async () => {
  await switchTo(POLISH, { video: false });
  assert.equal(read('VideoEN/Intro_US.bik'), 'intro english');
  await switchTo(POLISH);
  assert.equal(read('VideoEN/Intro_US.bik'), 'intro polish');
  await switchTo(POLISH, { video: false });
  assert.equal(read('VideoEN/Intro_US.bik'), 'intro english');
  assert.equal(read('Snd/CampaignEN/dark01.mp3'), 'dark polish!');
});

test('Ubisoft Connect repaired the files: only these are installed again', async () => {
  await switchTo(POLISH);
  write('VideoEN/Intro_US.bik', original['VideoEN/Intro_US.bik']);
  const plan = await switchTo(POLISH);
  assert.deepEqual(plan.install.map((f) => f.path), ['VideoEN/Intro_US.bik']);
});

test("the player's own files stay", async () => {
  write('VideoEN/Intro_US.bik', 'my own intro');
  fs.rmSync(file('Snd/CampaignEN/dark01.mp3'));
  write('Snd/CampaignEN/AO_roman1.mp3', 'my own voice');
  assert.ok(isEmpty(await planLanguage(index, game, ENGLISH)));
});

test('files of an earlier pack version are cleaned up', async () => {
  write('Snd/CampaignEN/AO_roman1.mp3', 'roman polish, first version');
  await switchTo(ENGLISH);
  assert.equal(read('Snd/CampaignEN/AO_roman1.mp3'), null);
});

test('a broken download keeps the old file and the next start goes on', async () => {
  const plan = await planLanguage(index, game, POLISH);
  let n = 0;
  const broken = async (f, target) => fs.writeFileSync(target, ++n === 3 ? 'garbage' : contents.get(f.sha256));
  await assert.rejects(applyPlan(plan, game, broken), /Hash mismatch/);
  assert.ok(!snapshot().some(([p, c]) => p.endsWith('.su-part') || c === 'garbage'));
  assert.equal((await switchTo(POLISH)).install.length, 2);
  assert.ok(isEmpty(await planLanguage(index, game, POLISH)));
});

test('only known places can be written', async () => {
  for (const p of [
    'S4_Main.exe', 'Plugins/x.asi', '../VideoEN/a.bik', 'VideoEN/../S4_Main.exe', 'VideoEN\\a.bik', 'VideoEN/a.exe',
    'VideoEN/a.bik.exe', 'C:/VideoEN/a.bik', 'Txt/s4_texts.dat1', 'Txt/s4_texts.dat5', '/VideoEN/a.bik', 'VideoEN/a.bik\n',
  ]) {
    assert.equal(isAllowedPath(p), false, p);
  }
  const evil = { ...index, languages: { xx: { gameLanguage: 3, parts: { voice: [entry('Plugins/x.asi', 'x')] } } } };
  await assert.rejects(planLanguage(evil, game, 3), /not allowed/);
  await assert.rejects(applyPlan({ install: [entry('Plugins/x.asi', 'x')], remove: [] }, game, fetchTo), /not allowed/);
  await assert.rejects(applyPlan({ install: [], remove: ['S4_Main.exe'] }, game, fetchTo), /not allowed/);
});
