"use strict";
const electron = require("electron");
const node_child_process = require("node:child_process");
const node_fs = require("node:fs");
const node_os = require("node:os");
const node_path = require("node:path");
const source$1 = require("./chunks/source-BQBYJE4E.js");
const node_crypto = require("node:crypto");
const node_stream = require("node:stream");
const promises = require("node:stream/promises");
const node_zlib = require("node:zlib");
const AUTO_UPDATE_DEFAULT = true;
const newer = (a, b) => Date.parse(a.build) > Date.parse(b.build);
const takes = (own2, next, test) => test ? newer(next, own2) : !next.test && (newer(next, own2) || test === false && !!own2.test);
const APP = "resources/app";
const STALL_MS = 3e4;
class FolderError extends Error {
}
async function download(fetch, f, to, onBytes) {
  const part = `${to}.part`;
  await node_fs.promises.mkdir(node_path.dirname(to), { recursive: true });
  const stop = new AbortController();
  let timer = setTimeout(() => stop.abort(), STALL_MS);
  let got = 0;
  try {
    const res = await fetch(f.url, { signal: stop.signal });
    if (!res.ok || !res.body) throw new Error(`HTTP ${res.status}`);
    const count = new node_stream.Transform({
      transform(chunk, _enc, done) {
        clearTimeout(timer);
        timer = setTimeout(() => stop.abort(), STALL_MS);
        got += chunk.length;
        onBytes(chunk.length);
        done(null, chunk);
      }
    });
    const hash = node_crypto.createHash("sha256");
    let size = 0;
    const check = new node_stream.Transform({
      transform(chunk, _enc, done) {
        hash.update(chunk);
        size += chunk.length;
        done(size > f.size ? new Error("too long") : null, chunk);
      }
    });
    const body = node_stream.Readable.fromWeb(res.body);
    const out = node_fs.createWriteStream(part);
    if (f.encoding === "gzip") await promises.pipeline(body, count, node_zlib.createGunzip(), check, out);
    else await promises.pipeline(body, count, check, out);
    if (size !== f.size || hash.digest("hex") !== f.sha256) throw new Error("not the file expected");
    await node_fs.promises.rm(to, { force: true });
    await node_fs.promises.rename(part, to);
  } catch (e) {
    onBytes(-got);
    await node_fs.promises.rm(part, { force: true }).catch(() => void 0);
    throw new Error(`${f.path}: ${e instanceof Error ? e.message : String(e)}`);
  } finally {
    clearTimeout(timer);
  }
}
async function stageUpdate(o) {
  const root2 = node_path.join(o.install, source$1.UPDATE_DIR);
  const next = node_path.join(root2, "next");
  try {
    await node_fs.promises.mkdir(next, { recursive: true });
    await node_fs.promises.rm(node_path.join(root2, "ready.json"), { force: true });
    await node_fs.promises.rm(node_path.join(root2, "old"), { recursive: true, force: true });
    await node_fs.promises.writeFile(node_path.join(root2, "try"), "");
    await node_fs.promises.rm(node_path.join(root2, "try"));
  } catch (e) {
    throw new FolderError(e instanceof Error ? e.message : String(e));
  }
  const files = o.manifest.files;
  if (!files.some((f) => f.path === o.exe)) throw new Error(`${o.exe} is not in the new version`);
  const changed = [];
  const load = [];
  for (const f of files) {
    const at = source$1.safePath(o.install, f.path);
    const to = source$1.safePath(next, f.path);
    if (await source$1.hashFile(at) === f.sha256) {
      await source$1.place(at, to);
      continue;
    }
    changed.push(f);
    if (await source$1.hashFile(to) !== f.sha256) load.push(f);
  }
  const total = load.reduce((n, f) => n + (f.packed ?? f.size), 0);
  let done = 0;
  o.onProgress(0, total);
  for (const f of load)
    for (let k = 1; ; k++)
      try {
        await download(o.fetch, f, source$1.safePath(next, f.path), (n) => o.onProgress(done += n, total));
        break;
      } catch (e) {
        if (k >= 3) throw e;
        await new Promise((r) => setTimeout(r, k * (o.retryMs ?? 2e3)));
      }
  const mine = new Set(files.map((f) => f.path.toLowerCase()));
  for (const rel of await source$1.walk(next)) if (!mine.has(rel.toLowerCase())) await node_fs.promises.rm(node_path.join(next, rel), { force: true });
  const obsolete = (await source$1.walk(node_path.join(o.install, APP))).map((rel) => `${APP}/${rel}`).filter((rel) => !mine.has(rel.toLowerCase()));
  const { version, build, test } = o.manifest;
  const ready = { version, build, ...test ? { test } : {}, exe: o.exe, changed: changed.map(({ path, sha256 }) => ({ path, sha256 })), obsolete, attempts: 0 };
  await source$1.writeJson(node_path.join(root2, "ready.json"), ready);
  return ready;
}
const install = node_path.dirname(process.execPath);
const root = node_path.join(install, source$1.UPDATE_DIR);
const readyFile = node_path.join(root, "ready.json");
const TRIES = 2;
const LIST_MS = 15e3;
const parse = (file) => {
  try {
    return JSON.parse(node_fs.readFileSync(file, "utf8"));
  } catch {
    return null;
  }
};
const own = electron.app.isPackaged ? parse(node_path.join(electron.app.getAppPath(), "build.json")) : null;
const source = parse(node_path.join(electron.app.getAppPath(), "package.json"))?.update ?? null;
const able = !!own && !!source && process.platform === "win32";
let status = able ? { state: "idle", own } : { state: "off" };
let report = () => void 0;
let log = () => void 0;
function set(next) {
  status = { ...next, ...own ? { own } : {} };
  report(status);
}
const updateStatus = () => status;
const failedFile = () => node_path.join(electron.app.getPath("userData"), "update.json");
function testWanted() {
  const file = node_path.join(electron.app.getPath("userData"), "settings.json");
  if (!node_fs.existsSync(file)) return false;
  const settings = parse(file);
  return settings ? settings.testVersions === true : null;
}
function pending() {
  const ready = able ? parse(readyFile) : null;
  return ready && ready.attempts < TRIES && takes(own, ready, testWanted()) ? ready : null;
}
const buildOf = (b) => ({ version: b.version, build: b.build, ...b.test ? { test: true } : {} });
function handOver(args) {
  const ready = pending();
  if (!ready) return false;
  const next = node_path.join(root, "next");
  try {
    node_fs.writeFileSync(readyFile, JSON.stringify({ ...ready, attempts: ready.attempts + 1 }));
    node_fs.writeFileSync(node_path.join(root, "args.json"), JSON.stringify(args));
    const helper = node_child_process.spawn(node_path.join(next, ready.exe), [node_path.join(next, "resources", "app", "out", "main", "applyUpdate.js"), install, String(process.pid)], {
      detached: true,
      stdio: "ignore",
      windowsHide: true,
      cwd: node_os.tmpdir(),
      env: { ...process.env, ELECTRON_RUN_AS_NODE: "1" }
    });
    helper.on("error", () => void 0);
    helper.unref();
    return helper.pid !== void 0;
  } catch (e) {
    log(`update: ${e instanceof Error ? e.message : String(e)}`);
    return false;
  }
}
const installAtStart = () => handOver(process.argv.slice(1));
const installAtEnd = (file) => handOver([...process.argv.slice(1).filter((a) => !/\.(map|edm)$/i.test(a)), ...file ? [file] : []]);
async function initUpdates(o) {
  report = o.report;
  log = o.log;
  if (!able) return;
  const left = await source$1.readJson(readyFile);
  const result = await source$1.readJson(node_path.join(root, "result.json")) ?? (left && left.attempts >= TRIES ? { ok: false, version: left.version, build: left.build, error: "the new version did not start" } : null);
  if (result && !result.ok) {
    log(`update to ${result.version} (${result.build}): ${result.error ?? "failed"}`);
    await source$1.writeJson(failedFile(), { failed: result.build }).catch(() => void 0);
  }
  if (result) set({ state: "idle", just: result.ok ? "updated" : "failed" });
  const waiting = pending();
  if (waiting) set({ state: "ready", next: buildOf(waiting) });
  else if (node_fs.existsSync(root)) setTimeout(() => void tidy(), 5e3);
}
async function tidy() {
  if (running || pending()) return;
  try {
    await node_fs.promises.rm(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 1e3 });
  } catch {
  }
}
class Failed extends Error {
  constructor(kind, message) {
    super(message);
    this.kind = kind;
  }
}
async function signed(path) {
  const get = async (p) => {
    const res = await electron.net.fetch(`${source.url}${p}?t=${Date.now()}`, { signal: AbortSignal.timeout(LIST_MS) });
    if (!res.ok) throw new Error(`HTTP ${res.status}: ${p}`);
    return Buffer.from(await res.arrayBuffer());
  };
  let data, sig;
  try {
    [data, sig] = await Promise.all([get(path), get(`${path}.sig`)]);
  } catch (e) {
    throw new Failed("offline", e instanceof Error ? e.message : String(e));
  }
  try {
    return source$1.readSigned(data, sig.toString("utf8"), source.keys.map((k) => `-----BEGIN PUBLIC KEY-----
${k}
-----END PUBLIC KEY-----
`));
  } catch (e) {
    throw new Failed("signature", `${path}: ${e instanceof Error ? e.message : String(e)}`);
  }
}
async function look(byUser, test) {
  const before = pending();
  if (!before) set({ state: "checking" });
  let manifest;
  const list = await signed("releases.json");
  try {
    const number = source$1.releaseNumber(list, test ? "test" : "stable");
    if (number === null) return set({ state: "current" });
    manifest = source$1.readManifest(await signed(`manifests/${number}.json`), number, source.url);
  } catch (e) {
    if (e instanceof Failed) throw e;
    throw new Failed("signature", e instanceof Error ? e.message : String(e));
  }
  const next = buildOf(manifest);
  if (before && !newer(next, before)) return set({ state: "ready", next: buildOf(before) });
  if (!takes(own, next, test)) return set({ state: "current" });
  if (!byUser && (await source$1.readJson(failedFile()))?.failed === next.build) return set({ state: "error", error: "apply", next });
  set({ state: "loading", next, done: 0, total: 0 });
  let told = 0;
  try {
    await stageUpdate({
      install,
      exe: node_path.basename(process.execPath),
      manifest,
      fetch: (url, init) => electron.net.fetch(url, init),
      onProgress: (done, total) => {
        if (Date.now() - told < 200 && done < total) return;
        told = Date.now();
        set({ state: "loading", next, done, total });
      }
    });
  } catch (e) {
    throw new Failed(e instanceof FolderError ? "folder" : "download", e instanceof Error ? e.message : String(e));
  }
  set(pending() ? { state: "ready", next } : { state: "idle" });
}
let running = null;
let runningTest = null;
function checkForUpdate(byUser) {
  if (!able) return Promise.resolve(status);
  const test = testWanted();
  if (running && test !== runningTest) return running.then(() => checkForUpdate(byUser));
  if (running) return running;
  runningTest = test;
  running = look(byUser, test).catch((e) => {
    const kind = e instanceof Failed ? e.kind : "download";
    const detail = e instanceof Error ? e.message : String(e);
    log(`update: ${kind}: ${detail}`);
    const ready = pending();
    if (ready) set({ state: "ready", next: buildOf(ready) });
    else set({ state: "error", error: kind, detail });
  }).then(() => {
    running = null;
    return status;
  });
  return running;
}
const isDev = !electron.app.isPackaged && process.env["ELECTRON_RENDERER_URL"] !== void 0;
let mainWindow = null;
let allowClose = false;
const pendingFiles = process.argv.slice(isDev ? 2 : 1).filter((a) => /\.(map|edm)$/i.test(a));
const settingsFile = () => node_path.join(electron.app.getPath("userData"), "settings.json");
const autosaveDir = () => node_path.join(electron.app.getPath("userData"), "autosave");
async function loadSettings() {
  try {
    return JSON.parse(await node_fs.promises.readFile(settingsFile(), "utf8"));
  } catch {
    return {};
  }
}
const dialogDirsFile = () => node_path.join(electron.app.getPath("userData"), "dialogs.json");
let dialogDirs = null;
async function loadDialogDirs() {
  if (!dialogDirs) {
    try {
      dialogDirs = JSON.parse(await node_fs.promises.readFile(dialogDirsFile(), "utf8"));
    } catch {
      dialogDirs = {};
    }
  }
  return dialogDirs;
}
async function dialogStart(kind, proposed, save) {
  if (!kind) return proposed;
  const dir = (await loadDialogDirs())[kind];
  if (!dir || !node_fs.existsSync(dir)) return proposed;
  if (!save) return dir;
  const name = proposed ? node_path.basename(proposed) : "";
  return name ? node_path.join(dir, name) : dir;
}
async function rememberDialogDir(kind, dir) {
  if (!kind) return;
  const dirs = await loadDialogDirs();
  if (dirs[kind] === dir) return;
  dirs[kind] = dir;
  try {
    await node_fs.promises.mkdir(node_path.dirname(dialogDirsFile()), { recursive: true });
    await node_fs.promises.writeFile(dialogDirsFile(), JSON.stringify(dirs, null, 2), "utf8");
  } catch {
  }
}
const errorLog = () => node_path.join(electron.app.getPath("userData"), "errors.log");
async function logError(what) {
  try {
    await node_fs.promises.appendFile(errorLog(), `${(/* @__PURE__ */ new Date()).toISOString()} ${what.replace(/\s*\n\s*/g, " | ")}${"\n"}`, "utf8");
  } catch {
  }
}
async function saveSettings(s) {
  await node_fs.promises.mkdir(node_path.dirname(settingsFile()), { recursive: true });
  await node_fs.promises.writeFile(settingsFile(), JSON.stringify(s, null, 2), "utf8");
}
function regQuery(key, value) {
  return new Promise((res) => {
    node_child_process.execFile("reg", ["query", key, "/v", value], { windowsHide: true }, (err, stdout) => {
      if (err) return res(null);
      const m = stdout.match(new RegExp(`${value}\\s+REG_\\w+\\s+(.+)`));
      res(m ? m[1].trim() : null);
    });
  });
}
const isGameDir = (dir) => node_fs.existsSync(node_path.join(dir, "S4_Main.exe")) && node_fs.existsSync(node_path.join(dir, "Gfx"));
let cachedPaths = null;
async function detectGamePaths() {
  if (cachedPaths) return cachedPaths;
  const settings = await loadSettings();
  const candidates = [];
  if (settings.gameDir) candidates.push(settings.gameDir);
  const ubi = await regQuery("HKLM\\SOFTWARE\\WOW6432Node\\Ubisoft\\Launcher\\Installs\\11785", "InstallDir");
  if (ubi) candidates.push(ubi);
  const gog = await regQuery("HKLM\\SOFTWARE\\WOW6432Node\\GOG.com\\Games\\1439210862", "path");
  if (gog) candidates.push(gog);
  candidates.push("C:/Program Files (x86)/Ubisoft/Ubisoft Game Launcher/games/thesettlers4");
  const gameDir = candidates.map((c) => node_path.normalize(c)).find(isGameDir) ?? null;
  const docs = node_path.join(electron.app.getPath("documents"), "TheSettlers4", "Maps", "User");
  const classic = await regQuery("HKCU\\Software\\Settlers United\\S4\\Game", "ClassicControl");
  cachedPaths = {
    gameDir,
    userMapDir: gameDir ? node_path.join(gameDir, "Map", "User") : null,
    documentsMapDir: node_fs.existsSync(docs) ? docs : null,
    classicControl: classic === null ? null : parseInt(classic, 16) === 1
  };
  return cachedPaths;
}
async function gameFilePath(rel) {
  const { gameDir } = await detectGamePaths();
  if (!gameDir) throw new Error("Settlers IV installation not found");
  const full = node_path.resolve(gameDir, rel);
  if (node_path.relative(gameDir, full).startsWith("..")) throw new Error("path outside of the game folder");
  return full;
}
async function listMaps() {
  const paths = await detectGamePaths();
  const roots = [];
  if (paths.gameDir) roots.push(node_path.join(paths.gameDir, "Map"));
  if (paths.documentsMapDir) roots.push(paths.documentsMapDir);
  const out = [];
  const walk = async (dir, root2, depth) => {
    let entries;
    try {
      entries = await node_fs.promises.readdir(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const e of entries) {
      const full = node_path.join(dir, e.name);
      if (e.isDirectory()) {
        if (depth < 3 && !e.name.startsWith(".")) await walk(full, root2, depth + 1);
      } else if (/\.(map|edm)$/i.test(e.name)) {
        const st = await node_fs.promises.stat(full);
        out.push({
          path: full,
          name: node_path.basename(e.name, node_path.extname(e.name)),
          folder: node_path.relative(root2, dir) || ".",
          size: st.size,
          modified: st.mtimeMs
        });
      }
    }
  };
  for (const r of roots) await walk(r, r, 0);
  return out;
}
const WEB_PREFERENCES = {
  preload: node_path.join(__dirname, "../preload/index.cjs"),
  contextIsolation: true,
  nodeIntegration: false,
  sandbox: false
};
let menuWindow = null;
let darkTheme = true;
const themeColors = () => darkTheme ? { bg: "#14171c", bar: "#14171c", symbol: "#c9d1d9" } : { bg: "#eceff3", bar: "#e3e7ec", symbol: "#262d36" };
const MENU_AWAY = { x: -32e3, y: -32e3, width: 10, height: 10 };
function putMenuAway(win) {
  win.setOpacity(0);
  win.setIgnoreMouseEvents(true);
  win.setBounds(MENU_AWAY);
}
const windowStateFile = () => node_path.join(electron.app.getPath("userData"), "window.json");
function loadWindowState() {
  try {
    return JSON.parse(node_fs.readFileSync(windowStateFile(), "utf8"));
  } catch {
    return {};
  }
}
function keptBounds(s) {
  const { x, y, width, height } = s;
  if (x === void 0 || y === void 0 || !width || !height) return null;
  const seen = electron.screen.getAllDisplays().some((d) => {
    const a = d.workArea;
    const w = Math.min(a.x + a.width, x + width) - Math.max(a.x, x);
    const h = Math.min(a.y + a.height, y + height) - Math.max(a.y, y);
    return w >= 200 && h >= 100;
  });
  return seen ? { x, y, width, height } : null;
}
let normalBounds = null;
let windowStateTimer;
function saveWindowState(now = false) {
  const win = mainWindow;
  if (!win || win.isDestroyed()) return;
  const write = () => {
    if (win.isDestroyed() || win.isMinimized()) return;
    const state = { ...normalBounds ?? win.getNormalBounds(), maximized: win.isMaximized(), fullscreen: win.isFullScreen() };
    try {
      node_fs.writeFileSync(windowStateFile(), JSON.stringify(state));
    } catch (e) {
      void logError(`window state ${windowStateFile()}: ${e instanceof Error ? e.message : String(e)}`);
    }
  };
  clearTimeout(windowStateTimer);
  if (now) write();
  else windowStateTimer = setTimeout(write, 600);
}
function createWindow() {
  const state = loadWindowState();
  const kept = keptBounds(state);
  normalBounds = kept;
  mainWindow = new electron.BrowserWindow({
    width: 1600,
    height: 960,
    ...kept ?? {},
    minWidth: 1e3,
    minHeight: 640,
    backgroundColor: "#14171c",
    icon: appIcon(),
    show: false,
    titleBarStyle: "hidden",
    titleBarOverlay: { color: "#14171c", symbolColor: "#c9d1d9", height: 36 },
    webPreferences: WEB_PREFERENCES
  });
  mainWindow.setMenu(null);
  mainWindow.once("ready-to-show", () => {
    if (state.maximized) mainWindow?.maximize();
    if (state.fullscreen) mainWindow?.setFullScreen(true);
    mainWindow?.show();
  });
  const track = () => {
    const win = mainWindow;
    if (win && !win.isMaximized() && !win.isFullScreen() && !win.isMinimized()) normalBounds = win.getBounds();
    saveWindowState();
  };
  mainWindow.on("resize", track);
  mainWindow.on("move", track);
  for (const ev of ["maximize", "unmaximize"]) mainWindow.on(ev, () => saveWindowState());
  for (const [ev, on] of [["enter-full-screen", true], ["leave-full-screen", false]])
    mainWindow.on(ev, () => {
      saveWindowState();
      mainWindow?.webContents.send("window:fullscreen", on);
    });
  mainWindow.on("close", (e) => {
    if (allowClose) return saveWindowState(true);
    e.preventDefault();
    mainWindow?.webContents.send("close-request");
  });
  mainWindow.webContents.setWindowOpenHandler(({ url, frameName }) => {
    if (url === "about:blank" && frameName === "s4-panel-script") {
      const c = themeColors();
      return {
        action: "allow",
        overrideBrowserWindowOptions: {
          minWidth: 560,
          minHeight: 360,
          icon: appIcon(),
          backgroundColor: c.bg,
          autoHideMenuBar: true,
          titleBarStyle: "hidden",
          titleBarOverlay: { color: c.bar, symbolColor: c.symbol, height: 36 },
          webPreferences: WEB_PREFERENCES
        }
      };
    }
    if (url === "about:blank" && frameName.startsWith("s4-panel-"))
      return {
        action: "allow",
        overrideBrowserWindowOptions: {
          minWidth: 240,
          minHeight: 200,
          // owned by the editor window: always in front of it (not of other programs), minimized with it
          parent: mainWindow ?? void 0,
          icon: appIcon(),
          backgroundColor: themeColors().bg,
          autoHideMenuBar: true,
          // no title bar of its own: the panel's header moves the window, its buttons dock or close it
          frame: false,
          // the same web preferences as the editor window (new windows are sandboxed by default): with different
          // ones Electron cuts the window off from its opener and window.open returns null
          webPreferences: WEB_PREFERENCES
        }
      };
    if (url === "about:blank" && frameName === "s4-menu")
      return {
        action: "allow",
        overrideBrowserWindowOptions: {
          parent: mainWindow ?? void 0,
          show: false,
          frame: false,
          transparent: true,
          backgroundColor: "#00000000",
          hasShadow: false,
          focusable: false,
          skipTaskbar: true,
          resizable: false,
          movable: false,
          minimizable: false,
          maximizable: false,
          width: 10,
          height: 10,
          webPreferences: WEB_PREFERENCES
        }
      };
    void electron.shell.openExternal(url);
    return { action: "deny" };
  });
  mainWindow.webContents.on("did-create-window", (win, details) => {
    if (details.frameName === "s4-menu") {
      menuWindow = win;
      win.on("closed", () => {
        if (menuWindow === win) menuWindow = null;
      });
      putMenuAway(win);
      win.showInactive();
    }
    win.setMenu(null);
    win.webContents.setZoomFactor(mainWindow?.webContents.getZoomFactor() ?? 1);
    mainWindow?.once("closed", () => {
      if (!win.isDestroyed()) win.close();
    });
  });
  mainWindow.webContents.on("before-input-event", (_e, input) => {
    if (input.type === "keyDown" && input.key === "F12" && isDev) mainWindow?.webContents.toggleDevTools();
  });
  if (isDev) void mainWindow.loadURL(process.env["ELECTRON_RENDERER_URL"]);
  else void mainWindow.loadFile(node_path.join(__dirname, "../renderer/index.html"));
}
function registerIpc() {
  electron.ipcMain.handle("fs:read", async (_e, path) => new Uint8Array(await node_fs.promises.readFile(path)));
  electron.ipcMain.handle("fs:write", async (_e, path, data, options) => {
    if (options?.backup && node_fs.existsSync(path)) await node_fs.promises.copyFile(path, `${path}.bak`);
    const tmp = `${path}.tmp`;
    await node_fs.promises.mkdir(node_path.dirname(path), { recursive: true });
    await node_fs.promises.writeFile(tmp, data);
    await node_fs.promises.rename(tmp, path);
  });
  electron.ipcMain.handle("fs:exists", (_e, path) => node_fs.existsSync(path));
  electron.ipcMain.handle("dialog:open", async (_e, o) => {
    const { folder, kind, ...rest } = o;
    const defaultPath = await dialogStart(kind, rest.defaultPath, false);
    const r = await electron.dialog.showOpenDialog(mainWindow, { ...rest, defaultPath, properties: [folder ? "openDirectory" : "openFile"] });
    const p = r.canceled ? null : r.filePaths[0] ?? null;
    if (p) await rememberDialogDir(kind, folder ? p : node_path.dirname(p));
    return p;
  });
  electron.ipcMain.handle("dialog:save", async (_e, o) => {
    const { kind, ...rest } = o;
    const defaultPath = await dialogStart(kind, rest.defaultPath, true);
    const r = await electron.dialog.showSaveDialog(mainWindow, { ...rest, defaultPath });
    const p = r.canceled ? null : r.filePath ?? null;
    if (p) await rememberDialogDir(kind, node_path.dirname(p));
    return p;
  });
  electron.ipcMain.handle("game:paths", () => detectGamePaths());
  electron.ipcMain.handle("game:read", async (_e, rel) => new Uint8Array(await node_fs.promises.readFile(await gameFilePath(rel))));
  electron.ipcMain.handle("game:list", async (_e, rel) => node_fs.promises.readdir(await gameFilePath(rel)));
  electron.ipcMain.handle("game:maps", () => listMaps());
  electron.ipcMain.handle("rmg:originalStatus", () => originalRmgStatus());
  electron.ipcMain.handle("rmg:original", (_e, args, ahead) => runOriginalRmg(args, ahead === true));
  electron.ipcMain.handle("rmg:originalPreview", (_e, args, ahead) => runOriginalPreview(args, ahead === true));
  electron.ipcMain.handle("settings:load", () => loadSettings());
  electron.ipcMain.handle("settings:save", async (_e, s) => {
    try {
      await saveSettings(s);
    } catch (e) {
      await logError(`settings:save ${settingsFile()}: ${e instanceof Error ? e.stack ?? e.message : String(e)}`);
      throw e;
    }
    if (s.gameDir) cachedPaths = null;
  });
  electron.ipcMain.on("log:error", (_e, text) => void logError(String(text).slice(0, 4e3)));
  electron.ipcMain.on("window:title", (_e, title) => mainWindow?.setTitle(title));
  electron.ipcMain.handle("window:setFullscreen", (_e, on) => {
    const win = mainWindow;
    if (!win || win.isDestroyed()) return false;
    const next = on ?? !win.isFullScreen();
    win.setFullScreen(next);
    return next;
  });
  electron.ipcMain.handle("window:isFullscreen", () => mainWindow?.isFullScreen() ?? false);
  electron.ipcMain.handle("app:startupFiles", () => pendingFiles.splice(0));
  electron.ipcMain.on("app:confirmClose", () => {
    allowClose = true;
    mainWindow?.close();
  });
  electron.ipcMain.handle("update:status", () => updateStatus());
  electron.ipcMain.handle("update:check", () => checkForUpdate(true));
  electron.ipcMain.on("update:install", (_e, file) => {
    if (installAtEnd(typeof file === "string" && /\.(map|edm)$/i.test(file) ? file : void 0)) electron.app.releaseSingleInstanceLock();
    allowClose = true;
    mainWindow?.close();
  });
  electron.ipcMain.on("shell:reveal", (_e, path) => electron.shell.showItemInFolder(path));
  electron.ipcMain.on("shell:openFolder", (_e, path) => {
    void node_fs.promises.mkdir(path, { recursive: true }).then(
      () => electron.shell.openPath(path),
      () => electron.shell.showItemInFolder(path)
    );
  });
  electron.ipcMain.on("window:focus", (e) => {
    const win = electron.BrowserWindow.fromWebContents(e.sender);
    if (!win) return;
    if (win.isMinimized()) win.restore();
    win.focus();
  });
  electron.ipcMain.on("window:onTop", (e, on) => electron.BrowserWindow.fromWebContents(e.sender)?.setAlwaysOnTop(on === true));
  electron.ipcMain.on("window:theme", (e, dark) => {
    darkTheme = dark !== false;
    const win = electron.BrowserWindow.fromWebContents(e.sender);
    if (!win) return;
    const c = themeColors();
    try {
      win.setTitleBarOverlay({ color: c.bar, symbolColor: c.symbol, height: 36 });
    } catch {
    }
    win.setBackgroundColor(c.bg);
  });
  electron.ipcMain.on("menu:show", (e, r) => {
    const main = electron.BrowserWindow.fromWebContents(e.sender);
    const win = menuWindow;
    if (!main || main !== mainWindow || !win || win.isDestroyed()) return;
    const zoom = main.webContents.getZoomFactor();
    win.webContents.setZoomFactor(zoom);
    const c = main.getContentBounds();
    win.setBounds({ x: Math.round(c.x + r.x * zoom), y: Math.round(c.y + r.y * zoom), width: Math.max(1, Math.ceil(r.w * zoom)), height: Math.max(1, Math.ceil(r.h * zoom)) });
    if (!win.isVisible()) win.showInactive();
    win.setIgnoreMouseEvents(false);
    win.setOpacity(1);
    win.moveTop();
  });
  electron.ipcMain.on("menu:hide", () => {
    if (menuWindow && !menuWindow.isDestroyed()) putMenuAway(menuWindow);
  });
  electron.ipcMain.handle("app:autosaveDir", async () => {
    await node_fs.promises.mkdir(autosaveDir(), { recursive: true });
    return autosaveDir();
  });
  electron.ipcMain.handle("app:autosave", async (_e, name, data) => {
    const dir = autosaveDir();
    await node_fs.promises.mkdir(dir, { recursive: true });
    const safe = node_path.basename(String(name)).replace(/[<>:"/\\|?*\x00-\x1f]/g, "_").slice(0, 120) || "untitled";
    const target = node_path.join(dir, `${safe}.autosave.edm`);
    const tmp = `${target}.tmp`;
    await node_fs.promises.writeFile(tmp, data);
    await node_fs.promises.rename(tmp, target);
    return target;
  });
}
const appIcon = () => electron.app.isPackaged ? node_path.join(process.resourcesPath, "icon.png") : node_path.join(electron.app.getAppPath(), "resources", "icon.png");
const mapgenHelper = () => electron.app.isPackaged ? node_path.join(process.resourcesPath, "bin", "s4mapgen.exe") : node_path.join(electron.app.getAppPath(), "resources", "bin", "s4mapgen.exe");
async function originalRmgStatus() {
  if (process.platform !== "win32") return { ok: false, reason: "platform" };
  const { gameDir } = await detectGamePaths();
  if (!gameDir) return { ok: false, reason: "noGame" };
  const dll = node_path.join(gameDir, "Editor", "MapGenerator2.dll");
  if (!node_fs.existsSync(dll)) return { ok: false, reason: "noDll", dll };
  if (!node_fs.existsSync(mapgenHelper())) return { ok: false, reason: "noHelper", dll };
  return { ok: true, dll };
}
const MAPGEN_ERRORS = {
  1: "invalid parameters",
  2: "MapGenerator2.dll could not be loaded",
  3: "the generator crashed",
  4: "MapGenerator2.dll has an unexpected interface version",
  5: "the result could not be written"
};
const MAPGEN_HELPERS = Math.max(1, Math.min(3, node_os.cpus().length - 1));
const MAPGEN_IDLE_MS = 9e4;
const mapgenPool = [];
const mapgenQueue = [];
let mapgenIdle;
function startMapgenHelper(dll, preview = false) {
  const proc = node_child_process.spawn(mapgenHelper(), ["--serve", dll], { windowsHide: true, stdio: ["pipe", "pipe", "pipe"] });
  const h = { proc, dll, preview, job: null, chunks: [], bytes: 0, need: -1, stderr: "" };
  proc.stdout.on("data", (d) => {
    h.chunks.push(d);
    h.bytes += d.length;
    if (h.bytes < 8) return;
    if (h.need < 0) {
      const head = h.chunks.length === 1 ? h.chunks[0] : Buffer.concat(h.chunks, h.bytes);
      h.chunks = [head];
      h.need = 8 + head.readUInt32LE(4);
    }
    if (h.bytes < h.need) return;
    let all = h.chunks.length === 1 ? h.chunks[0] : Buffer.concat(h.chunks, h.bytes);
    const status2 = all.readUInt32LE(0);
    const job = h.job;
    const data = new Uint8Array(all.subarray(8, h.need));
    all = all.subarray(h.need);
    h.chunks = all.length ? [all] : [];
    h.bytes = all.length;
    h.need = -1;
    h.job = null;
    if (job) {
      clearTimeout(job.timer);
      job.done(status2 === 0 ? { ok: true, data, ms: Date.now() - job.started } : { ok: false, message: status2 === 2 ? "no preview" : MAPGEN_ERRORS[1] });
    }
    if (h.preview) pumpPreview();
    else pumpMapgen();
  });
  proc.stderr.on("data", (d) => h.stderr = (h.stderr + d.toString()).slice(-2e3));
  proc.on("error", (e) => endMapgenHelper(h, e.message));
  proc.on("exit", (code) => endMapgenHelper(h, h.stderr.trim() || MAPGEN_ERRORS[code ?? -1] || `exit code ${code}`));
  proc.stdin.on("error", () => void 0);
  if (preview) {
    previewHelper = h;
    if (proc.pid !== void 0)
      try {
        node_os.setPriority(proc.pid, node_os.constants.priority.PRIORITY_ABOVE_NORMAL);
      } catch {
      }
  } else mapgenPool.push(h);
  return h;
}
function endMapgenHelper(h, message) {
  const i = mapgenPool.indexOf(h);
  if (i >= 0) mapgenPool.splice(i, 1);
  if (previewHelper === h) previewHelper = null;
  const job = h.job;
  h.job = null;
  if (job) {
    clearTimeout(job.timer);
    job.done({ ok: false, message });
  }
  if (!h.proc.killed && h.proc.exitCode === null) h.proc.kill();
  if (h.preview) pumpPreview();
  else pumpMapgen();
}
function armMapgenIdle() {
  clearTimeout(mapgenIdle);
  if (mapgenQueue.length || previewQueue.length || mapgenPool.some((h) => h.job) || previewHelper?.job) return;
  mapgenIdle = setTimeout(() => {
    for (const h of [...mapgenPool]) h.proc.stdin.end();
    previewHelper?.proc.stdin.end();
  }, MAPGEN_IDLE_MS);
}
function mapgenPriority(h, ahead) {
  if (h.proc.pid === void 0) return;
  try {
    node_os.setPriority(h.proc.pid, ahead ? node_os.constants.priority.PRIORITY_LOW : node_os.constants.priority.PRIORITY_NORMAL);
  } catch {
  }
}
function pumpMapgen() {
  clearTimeout(mapgenIdle);
  for (; ; ) {
    const k = mapgenQueue.findIndex((j) => !j.ahead);
    const next = k >= 0 ? k : mapgenQueue.length ? 0 : -1;
    if (next < 0) break;
    const dll = mapgenDll;
    if (!dll) break;
    let h = mapgenPool.find((p) => !p.job && p.dll === dll);
    if (!h && mapgenPool.length < MAPGEN_HELPERS) h = startMapgenHelper(dll);
    if (!h) break;
    const job = mapgenQueue.splice(next, 1)[0];
    h.job = job;
    job.started = Date.now();
    job.timer = setTimeout(() => endMapgenHelper(h, "the generator took too long"), 12e4);
    mapgenPriority(h, job.ahead);
    h.proc.stdin.write(`${job.args.join(" ")}
`);
  }
  armMapgenIdle();
}
let previewHelper = null;
const previewQueue = [];
const PREVIEW_AHEAD_KEEP = 6;
function pumpPreview() {
  clearTimeout(mapgenIdle);
  const dll = mapgenDll;
  const job = previewQueue[0];
  if (job && dll) {
    if (previewHelper && previewHelper.dll !== dll && !previewHelper.job) {
      previewHelper.proc.stdin.end();
      previewHelper = null;
    }
    const h = previewHelper ?? startMapgenHelper(dll, true);
    if (!h.job) {
      previewQueue.shift();
      h.job = job;
      job.started = Date.now();
      job.timer = setTimeout(() => endMapgenHelper(h, "the preview took too long"), 2e4);
      h.proc.stdin.write(`p ${job.args.join(" ")}
`);
    }
  }
  armMapgenIdle();
}
async function runOriginalPreview(args, ahead = false) {
  if (!Array.isArray(args) || args.length !== 7 || !args.every((a) => typeof a === "string" && /^\d{1,7}$/.test(a))) return { ok: false, message: "invalid parameters" };
  const status2 = await originalRmgStatus();
  if (!status2.ok || !status2.dll) return { ok: false, message: status2.reason ?? "unavailable" };
  mapgenDll = status2.dll;
  return new Promise((done) => {
    const job = { args, ahead, done, started: 0 };
    if (ahead) {
      previewQueue.push(job);
      const waiting = previewQueue.filter((j) => j.ahead);
      for (const old of waiting.slice(0, Math.max(0, waiting.length - PREVIEW_AHEAD_KEEP))) {
        previewQueue.splice(previewQueue.indexOf(old), 1);
        old.done({ ok: false, message: "cancelled" });
      }
    } else {
      for (const old of previewQueue.filter((j) => !j.ahead)) {
        previewQueue.splice(previewQueue.indexOf(old), 1);
        old.done({ ok: false, message: "cancelled" });
      }
      previewQueue.unshift(job);
    }
    pumpPreview();
  });
}
let mapgenDll = null;
async function runOriginalRmg(args, ahead = false) {
  if (!Array.isArray(args) || args.length !== 7 || !args.every((a) => typeof a === "string" && /^\d{1,7}$/.test(a))) return { ok: false, message: "invalid parameters" };
  const status2 = await originalRmgStatus();
  if (!status2.ok || !status2.dll) return { ok: false, message: status2.reason ?? "unavailable" };
  if (mapgenDll !== status2.dll) {
    for (const h of [...mapgenPool]) if (!h.job) h.proc.stdin.end();
  }
  mapgenDll = status2.dll;
  if (!ahead) {
    for (const j of mapgenQueue.splice(0)) j.done({ ok: false, message: "cancelled" });
    for (const h of mapgenPool)
      if (h.job && !h.job.ahead) {
        h.job.ahead = true;
        mapgenPriority(h, true);
      }
  }
  return new Promise((done) => {
    mapgenQueue.push({ args, ahead, done, started: 0 });
    pumpMapgen();
  });
}
const UPDATE_CHECK_MS = 8e3;
async function startUpdates() {
  await initUpdates({ report: (s) => mainWindow?.webContents.send("update:status", s), log: (text) => void logError(text) });
  setTimeout(() => {
    void loadSettings().then((s) => {
      if (s.autoUpdate ?? AUTO_UPDATE_DEFAULT) void checkForUpdate(false);
    });
  }, UPDATE_CHECK_MS);
}
const gotLock = electron.app.requestSingleInstanceLock();
if (!gotLock) {
  electron.app.quit();
} else if (installAtStart()) {
  electron.app.exit(0);
} else {
  electron.app.on("second-instance", (_e, argv) => {
    const file = argv.find((a) => /\.(map|edm)$/i.test(a));
    if (file && mainWindow) mainWindow.webContents.send("open-file", file);
    if (mainWindow?.isMinimized()) mainWindow.restore();
    mainWindow?.focus();
  });
  void electron.app.whenReady().then(() => {
    registerIpc();
    createWindow();
    void startUpdates();
  });
  electron.app.on("window-all-closed", () => electron.app.quit());
  electron.app.on("will-quit", () => {
    for (const h of [...mapgenPool]) h.proc.kill();
    previewHelper?.proc.kill();
  });
}
