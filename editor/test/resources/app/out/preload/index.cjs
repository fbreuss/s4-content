"use strict";
const electron = require("electron");
const api = {
  platform: process.platform,
  readFile: (path) => electron.ipcRenderer.invoke("fs:read", path),
  writeFile: (path, data, options) => electron.ipcRenderer.invoke("fs:write", path, data, options),
  fileExists: (path) => electron.ipcRenderer.invoke("fs:exists", path),
  openDialog: (o) => electron.ipcRenderer.invoke("dialog:open", o),
  saveDialog: (o) => electron.ipcRenderer.invoke("dialog:save", o),
  gamePaths: () => electron.ipcRenderer.invoke("game:paths"),
  readGameFile: (rel) => electron.ipcRenderer.invoke("game:read", rel),
  listGameDir: (rel) => electron.ipcRenderer.invoke("game:list", rel),
  listMaps: () => electron.ipcRenderer.invoke("game:maps"),
  loadSettings: () => electron.ipcRenderer.invoke("settings:load"),
  saveSettings: (s) => electron.ipcRenderer.invoke("settings:save", s),
  logError: (text) => electron.ipcRenderer.send("log:error", text),
  setTitle: (t) => electron.ipcRenderer.send("window:title", t),
  setFullscreen: (on) => electron.ipcRenderer.invoke("window:setFullscreen", on),
  isFullscreen: () => electron.ipcRenderer.invoke("window:isFullscreen"),
  onFullscreen: (listener) => {
    const fn = (_e, on) => listener(on);
    electron.ipcRenderer.on("window:fullscreen", fn);
    return () => electron.ipcRenderer.off("window:fullscreen", fn);
  },
  startupFiles: () => electron.ipcRenderer.invoke("app:startupFiles"),
  onOpenFile: (listener) => {
    const fn = (_e, path) => listener(path);
    electron.ipcRenderer.on("open-file", fn);
    return () => electron.ipcRenderer.off("open-file", fn);
  },
  onCloseRequest: (listener) => {
    const fn = () => listener();
    electron.ipcRenderer.on("close-request", fn);
    return () => electron.ipcRenderer.off("close-request", fn);
  },
  confirmClose: () => electron.ipcRenderer.send("app:confirmClose"),
  updateStatus: () => electron.ipcRenderer.invoke("update:status"),
  checkForUpdate: () => electron.ipcRenderer.invoke("update:check"),
  installUpdate: (file) => electron.ipcRenderer.send("update:install", file),
  onUpdate: (listener) => {
    const fn = (_e, s) => listener(s);
    electron.ipcRenderer.on("update:status", fn);
    return () => electron.ipcRenderer.off("update:status", fn);
  },
  revealInExplorer: (path) => electron.ipcRenderer.send("shell:reveal", path),
  openFolder: (path) => electron.ipcRenderer.send("shell:openFolder", path),
  autosaveDir: () => electron.ipcRenderer.invoke("app:autosaveDir"),
  autosave: (name, data) => electron.ipcRenderer.invoke("app:autosave", name, data),
  pathForFile: (file) => electron.webUtils.getPathForFile(file),
  setZoom: (factor) => electron.webFrame.setZoomFactor(factor),
  setTheme: (dark) => electron.ipcRenderer.send("window:theme", dark !== false),
  focusWindow: () => electron.ipcRenderer.send("window:focus"),
  setOnTop: (on) => electron.ipcRenderer.send("window:onTop", on === true),
  menuShow: (r) => electron.ipcRenderer.send("menu:show", r),
  menuHide: () => electron.ipcRenderer.send("menu:hide"),
  originalRmgStatus: () => electron.ipcRenderer.invoke("rmg:originalStatus"),
  originalRmg: (args, ahead) => electron.ipcRenderer.invoke("rmg:original", args, ahead === true),
  originalRmgPreview: (args, ahead) => electron.ipcRenderer.invoke("rmg:originalPreview", args, ahead === true)
};
electron.contextBridge.exposeInMainWorld("s4", api);
