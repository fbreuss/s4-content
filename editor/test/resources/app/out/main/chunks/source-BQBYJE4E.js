"use strict";
const node_crypto = require("node:crypto");
const node_fs = require("node:fs");
const node_path = require("node:path");
const UPDATE_DIR = ".update";
const readJson = async (file) => {
  try {
    return JSON.parse(await node_fs.promises.readFile(file, "utf8"));
  } catch {
    return null;
  }
};
async function writeJson(file, value) {
  await node_fs.promises.writeFile(`${file}.tmp`, JSON.stringify(value, null, 1), "utf8");
  await node_fs.promises.rename(`${file}.tmp`, file);
}
const missing = (e) => e.code === "ENOENT";
async function hashFile(file) {
  const hash = node_crypto.createHash("sha256");
  try {
    for await (const chunk of node_fs.createReadStream(file, { highWaterMark: 1 << 20 })) hash.update(chunk);
  } catch (e) {
    if (missing(e)) return null;
    throw e;
  }
  return hash.digest("hex");
}
async function place(from, to) {
  await node_fs.promises.mkdir(node_path.dirname(to), { recursive: true });
  await node_fs.promises.rm(to, { force: true });
  try {
    await node_fs.promises.link(from, to);
  } catch {
    await node_fs.promises.copyFile(from, to);
  }
}
async function walk(dir, prefix = "") {
  let entries;
  try {
    entries = await node_fs.promises.readdir(dir, { withFileTypes: true });
  } catch (e) {
    if (missing(e)) return [];
    throw e;
  }
  const out = [];
  for (const e of entries) {
    const rel = prefix ? `${prefix}/${e.name}` : e.name;
    if (e.isDirectory()) out.push(...await walk(node_path.join(dir, e.name), rel));
    else out.push(rel);
  }
  return out;
}
const KIND = "s4-editor";
const FORMAT = 1;
function readSigned(data, signature, keys) {
  const sig = Buffer.from(signature.trim(), "base64");
  if (!keys.some((k) => node_crypto.verify(null, data, node_crypto.createPublicKey(k), sig))) throw new Error("invalid signature");
  const json = JSON.parse(data.toString("utf8"));
  if (json.kind !== KIND || json.format !== FORMAT) throw new Error(`not a file of the editor's releases (${String(json.kind)}, format ${String(json.format)})`);
  return json;
}
function releaseNumber(json, release) {
  const entry = json.releases?.[release];
  if (!entry) return null;
  const n = entry.version;
  if (!Number.isInteger(n) || n < 1) throw new Error(`invalid release "${release}"`);
  return n;
}
function safePath(root, rel) {
  if (rel.split("/").some((p) => p === "" || p === "." || p === "..") || /[\\:*?"<>|\x00-\x1f]/.test(rel)) throw new Error(`invalid path: ${rel}`);
  const base = node_path.resolve(root);
  const full = node_path.resolve(base, ...rel.split("/"));
  if (!full.startsWith(base + node_path.sep)) throw new Error(`invalid path: ${rel}`);
  return full;
}
function readManifest(json, number, base) {
  const { version, name, build, test, files } = json;
  if (version !== number) throw new Error(`manifest ${number} contains version ${String(version)}`);
  if (typeof name !== "string" || typeof build !== "string" || Number.isNaN(Date.parse(build)) || !Array.isArray(files) || !files.length) throw new Error("incomplete manifest");
  const origin = new URL(base).origin;
  const seen = /* @__PURE__ */ new Set();
  for (const f of files) {
    safePath("C:/x", f.path);
    const key = f.path.toLowerCase();
    if (seen.has(key)) throw new Error(`twice in the manifest: ${f.path}`);
    seen.add(key);
    if (!/^[0-9a-f]{64}$/.test(f.sha256) || !Number.isInteger(f.size) || f.size < 0) throw new Error(`invalid entry: ${f.path}`);
    if (f.encoding !== void 0 && f.encoding !== "gzip") throw new Error(`unknown encoding of ${f.path}: ${String(f.encoding)}`);
    const u = new URL(f.url);
    if (u.protocol !== "https:" && u.origin !== origin) throw new Error(`invalid address of ${f.path}`);
  }
  return { number, version: name, build, ...test === true ? { test } : {}, files };
}
exports.UPDATE_DIR = UPDATE_DIR;
exports.hashFile = hashFile;
exports.place = place;
exports.readJson = readJson;
exports.readManifest = readManifest;
exports.readSigned = readSigned;
exports.releaseNumber = releaseNumber;
exports.safePath = safePath;
exports.walk = walk;
exports.writeJson = writeJson;
