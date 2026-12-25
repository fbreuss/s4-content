"use strict";
const node_child_process = require("node:child_process");
const node_path = require("node:path");
const node_fs = require("node:fs");
const source = require("./chunks/source-BQBYJE4E.js");
require("node:crypto");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function patient(run2, ms) {
  const until = Date.now() + ms;
  for (; ; )
    try {
      return await run2();
    } catch (e) {
      if (!["EBUSY", "EPERM", "EACCES", "ETXTBSY"].includes(e.code ?? "") || Date.now() > until) throw e;
      await sleep(200);
    }
}
async function applyUpdate(install2, patience = 15e3) {
  const root = node_path.join(install2, source.UPDATE_DIR);
  const ready = await source.readJson(node_path.join(root, "ready.json"));
  if (!ready) return { ok: false, version: "", build: "", error: "nothing ready" };
  const result = (ok, error) => ({ ok, version: ready.version, build: ready.build, ...error ? { error } : {} });
  const next = node_path.join(root, "next");
  const old = node_path.join(root, "old");
  const done = [];
  const put = async (from, to) => {
    await source.place(from, `${to}.new`);
    await patient(() => node_fs.promises.rename(`${to}.new`, to), patience);
  };
  const keep = async (rel) => {
    const at = source.safePath(install2, rel);
    const saved = source.safePath(old, rel);
    if (await source.hashFile(saved) === null && await source.hashFile(at) !== null) await source.place(at, saved);
  };
  try {
    for (const f of ready.changed) if (await source.hashFile(source.safePath(next, f.path)) !== f.sha256) throw new Error(`${f.path} is damaged`);
    const main = (p) => p.endsWith("out/main/index.js") ? 1 : 0;
    for (const f of [...ready.changed].sort((a, b) => main(a.path) - main(b.path))) {
      const at = source.safePath(install2, f.path);
      done.push(f.path);
      if (await source.hashFile(at) === f.sha256) continue;
      await keep(f.path);
      await put(source.safePath(next, f.path), at);
    }
    for (const rel of ready.obsolete) {
      await keep(rel);
      done.push(rel);
      await patient(() => node_fs.promises.rm(source.safePath(install2, rel), { force: true }), patience);
    }
    return result(true);
  } catch (e) {
    const why = e instanceof Error ? e.message : String(e);
    const lost = [];
    for (const rel of done.reverse())
      try {
        const at = source.safePath(install2, rel);
        const saved = source.safePath(old, rel);
        await node_fs.promises.rm(`${at}.new`, { force: true });
        if (await source.hashFile(saved) !== null) await put(saved, at);
        else await node_fs.promises.rm(at, { force: true });
      } catch {
        lost.push(rel);
      }
    return result(false, lost.length ? `${why}; not put back: ${lost.join(", ")}` : why);
  }
}
async function applyAndReport(install2) {
  const root = node_path.join(install2, source.UPDATE_DIR);
  const r = await applyUpdate(install2);
  await source.writeJson(node_path.join(root, "result.json"), r);
  await node_fs.promises.rm(node_path.join(root, "ready.json"), { force: true });
  return r;
}
const install = process.argv[2];
const pid = Number(process.argv[3]);
const alive = (id) => {
  try {
    process.kill(id, 0);
    return true;
  } catch {
    return false;
  }
};
async function run() {
  const root = node_path.join(install, source.UPDATE_DIR);
  const ready = await source.readJson(node_path.join(root, "ready.json"));
  if (!ready) return;
  const args = await source.readJson(node_path.join(root, "args.json")) ?? [];
  for (let k = 0; k < 150 && alive(pid); k++) await new Promise((r) => setTimeout(r, 100));
  try {
    if (!alive(pid)) await applyAndReport(install);
  } finally {
    const { ELECTRON_RUN_AS_NODE: _node, ...env } = process.env;
    node_child_process.spawn(node_path.join(install, ready.exe), args, { detached: true, stdio: "ignore", cwd: install, env }).unref();
  }
}
void run().finally(() => process.exit(0));
