const { app, BrowserWindow, WebContentsView, ipcMain, session } = require("electron");
const path = require("node:path");
const fs = require("node:fs");
const { spawn } = require("node:child_process");

const TOR_PORT = 9150;
const TOR_PROXY = "socks5://127.0.0.1:" + TOR_PORT;
const PARTITION = "persist:darkbrowse";
const CHROME_HEIGHT = 138;
let torProcess = null;
let torReady = false;
let mainWindow = null;
let activeTabId = null;
let nextTabId = 1;
const tabs = new Map();
let bookmarks = [];
let history = [];

const dataDir = () => app.getPath("userData");
const readStore = (name, fallback) => {
  try { return JSON.parse(fs.readFileSync(path.join(dataDir(), name), "utf8")); }
  catch { return fallback; }
};
const writeStore = (name, value) => {
  try { fs.writeFileSync(path.join(dataDir(), name), JSON.stringify(value, null, 2)); } catch {}
};

app.commandLine.appendSwitch("disable-quic");
app.commandLine.appendSwitch("force-webrtc-ip-handling-policy", "disable_non_proxied_udp");
app.commandLine.appendSwitch("disable-features", "WebRtcHideLocalIpsWithMdns");

function findTor() {
  const options = [
    process.env.TOR_PATH,
    app.isPackaged ? path.join(process.resourcesPath, "tor", "tor.exe") : null,
    path.join(__dirname, "..", "vendor", "tor", "tor.exe")
  ].filter(Boolean);
  return options.find(p => fs.existsSync(p)) || (process.platform === "win32" ? "tor.exe" : "tor");
}

function startTor() {
  return new Promise((resolve, reject) => {
    const torDir = path.join(dataDir(), "tor-data");
    fs.mkdirSync(torDir, { recursive: true });
    const executable = findTor();
    const args = ["--SocksPort", "127.0.0.1:" + TOR_PORT, "--DataDirectory", torDir,
      "--ClientOnly", "1", "--SafeLogging", "1", "--SafeSocks", "1",
      "--AvoidDiskWrites", "1", "--Log", "notice stdout"];
    let settled = false;
    const timer = setTimeout(() => finish(new Error("Tor nuk u lidh brenda 120 sekondave. Kontrollo internetin ose firewall-in.")), 120000);
    const finish = error => {
      if (settled) return;
      settled = true; clearTimeout(timer);
      if (error) reject(error); else { torReady = true; resolve(); }
    };
    try {
      torProcess = spawn(executable, args, {
        cwd: path.isAbsolute(executable) || executable.includes(path.sep) ? path.dirname(executable) : process.cwd(),
        stdio: ["ignore", "pipe", "pipe"], windowsHide: true
      });
    } catch (e) { finish(new Error("Nuk u nis Tor: " + e.message)); return; }
    const inspect = chunk => { if (chunk.toString().includes("Bootstrapped 100%")) finish(); };
    torProcess.stdout.on("data", inspect);
    torProcess.stderr.on("data", inspect);
    torProcess.on("error", e => finish(new Error("Nuk u nis Tor. Kontrollo Tor Expert Bundle: " + e.message)));
    torProcess.on("exit", code => {
      torReady = false;
      if (!settled) finish(new Error("Tor u mbyll para lidhjes (exit " + code + ")."));
      broadcast("tor-status", { connected: false });
    });
  });
}

async function configureTor() {
  const ses = session.fromPartition(PARTITION);
  ses.setPermissionRequestHandler((_wc, _permission, callback) => callback(false));
  ses.setPermissionCheckHandler(() => false);
  ses.on("will-download", (_event, item) => {
    const target = path.join(app.getPath("downloads"), item.getFilename());
    item.setSavePath(target);
    broadcast("download", { filename: item.getFilename(), state: "started" });
    item.once("done", (_e, state) => broadcast("download", { filename: item.getFilename(), state }));
  });
  await ses.setProxy({ proxyRules: TOR_PROXY, proxyBypassRules: "" });
  await ses.forceReloadProxyConfig();
}

function broadcast(channel, payload) {
  if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send(channel, payload);
}
function activeTab() { return tabs.get(activeTabId); }
function tabSnapshot(tab) {
  return { id: tab.id, title: tab.title || "Skedë e re", url: tab.url || "", active: tab.id === activeTabId, loading: tab.loading };
}
function sendTabs() { broadcast("tabs-changed", [...tabs.values()].map(tabSnapshot)); }
function layoutViews() {
  if (!mainWindow) return;
  const [width, height] = mainWindow.getContentSize();
  for (const tab of tabs.values()) {
    tab.view.setBounds(tab.id === activeTabId
      ? { x: 0, y: CHROME_HEIGHT, width, height: Math.max(0, height - CHROME_HEIGHT) }
      : { x: 0, y: CHROME_HEIGHT, width: 0, height: 0 });
  }
}
function normalizeAddress(input) {
  const value = String(input || "").trim();
  if (!value) throw new Error("Shkruaj një adresë ose kërkim.");
  if (/^[a-zA-Z][a-zA-Z\d+.-]*:/.test(value)) {
    const parsed = new URL(value);
    if (!["http:", "https:"].includes(parsed.protocol)) throw new Error("Lejohen vetëm adresat HTTP dhe HTTPS.");
    return parsed.href;
  }
  if (/^[a-z0-9-]+(\.[a-z0-9-]+)*\.onion(?::\d+)?(\/.*)?$/i.test(value)) return "http://" + value;
  if (/^[\w.-]+\.[a-z]{2,}(:\d+)?(\/.*)?$/i.test(value)) return "https://" + value;
  return "https://duckduckgo.com/?q=" + encodeURIComponent(value);
}
function addHistory(url, title) {
  if (!url || url.startsWith("about:")) return;
  history.unshift({ url, title: title || url, visitedAt: Date.now() });
  history = history.slice(0, 500);
  writeStore("history.json", history);
}
function createTab(url = "") {
  const id = nextTabId++;
  const view = new WebContentsView({ webPreferences: {
    partition: PARTITION, contextIsolation: true, nodeIntegration: false, sandbox: true
  }});
  const tab = { id, view, title: "Skedë e re", url: "", loading: false };
  tabs.set(id, tab);
  mainWindow.contentView.addChildView(view);
  view.webContents.setWindowOpenHandler(({ url: target }) => {
    if (torReady && /^https?:/i.test(target)) navigateTab(id, target).catch(() => {});
    return { action: "deny" };
  });
  view.webContents.on("will-navigate", (event, target) => {
    if (!torReady || !/^https?:/i.test(target)) event.preventDefault();
  });
  view.webContents.on("page-title-updated", (_e, title) => { tab.title = title; sendTabs(); });
  view.webContents.on("did-start-loading", () => { tab.loading = true; sendTabs(); });
  view.webContents.on("did-stop-loading", () => {
    tab.loading = false; tab.url = view.webContents.getURL(); sendTabs();
    broadcast("page-state", { id, url: tab.url, title: tab.title, canGoBack: view.webContents.canGoBack(), canGoForward: view.webContents.canGoForward() });
  });
  view.webContents.on("did-navigate", (_e, target) => { tab.url = target; addHistory(target, tab.title); sendTabs(); });
  activeTabId = id;
  layoutViews(); sendTabs();
  if (url && torReady) navigateTab(id, url).catch(e => broadcast("browser-error", e.message));
  return tab;
}
async function navigateTab(id, input) {
  const tab = tabs.get(id);
  if (!torReady || !tab) throw new Error("Tor nuk është lidhur. Lidhja direkte është e bllokuar.");
  const url = normalizeAddress(input);
  await tab.view.webContents.loadURL(url);
  tab.url = url; sendTabs();
  return { url };
}
function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1440, height: 940, minWidth: 900, minHeight: 620,
    backgroundColor: "#080b12", title: "DarkBrowse",
    webPreferences: { preload: path.join(__dirname, "preload.js"), contextIsolation: true, nodeIntegration: false, sandbox: true }
  });
  mainWindow.loadFile(path.join(__dirname, "index.html"));
  mainWindow.on("resize", layoutViews);
  mainWindow.on("closed", () => {
    mainWindow = null;
    for (const tab of tabs.values()) tab.view.webContents.close();
    tabs.clear();
  });
  createTab();
}

ipcMain.handle("navigate", (_e, input) => navigateTab(activeTabId, input));
ipcMain.handle("new-tab", (_e, url) => {
  const tab = createTab();
  if (url && torReady) navigateTab(tab.id, url).catch(e => broadcast("browser-error", e.message));
  return tabSnapshot(tab);
});
ipcMain.handle("switch-tab", (_e, id) => {
  if (!tabs.has(id)) return;
  activeTabId = id; layoutViews(); sendTabs();
  const tab = activeTab();
  broadcast("page-state", { id, url: tab.url, title: tab.title,
    canGoBack: tab.view.webContents.canGoBack(), canGoForward: tab.view.webContents.canGoForward() });
});
ipcMain.handle("close-tab", (_e, id) => {
  const tab = tabs.get(id);
  if (!tab) return;
  mainWindow.contentView.removeChildView(tab.view);
  tab.view.webContents.close(); tabs.delete(id);
  if (!tabs.size) createTab();
  else if (activeTabId === id) activeTabId = [...tabs.keys()].at(-1);
  layoutViews(); sendTabs();
});
ipcMain.handle("browser-action", (_e, action) => {
  const tab = activeTab(); if (!tab || !torReady) return;
  const wc = tab.view.webContents;
  if (action === "back" && wc.canGoBack()) wc.goBack();
  if (action === "forward" && wc.canGoForward()) wc.goForward();
  if (action === "reload") wc.reload();
  if (action === "home") wc.loadURL("about:blank").catch(() => {});
});
ipcMain.handle("get-browser-state", () => ({
  connected: torReady, tabs: [...tabs.values()].map(tabSnapshot),
  url: activeTab()?.url || "", bookmarks, history
}));
ipcMain.handle("toggle-bookmark", (_e, entry) => {
  const exists = bookmarks.some(b => b.url === entry.url);
  bookmarks = exists ? bookmarks.filter(b => b.url !== entry.url) : [{ ...entry, savedAt: Date.now() }, ...bookmarks];
  writeStore("bookmarks.json", bookmarks);
  broadcast("bookmarks-changed", bookmarks);
  return { saved: !exists };
});
ipcMain.handle("get-library", () => ({ bookmarks, history }));
ipcMain.handle("remove-bookmark", (_e, url) => {
  bookmarks = bookmarks.filter(b => b.url !== url); writeStore("bookmarks.json", bookmarks);
  broadcast("bookmarks-changed", bookmarks); return bookmarks;
});
ipcMain.handle("clear-history", () => { history = []; writeStore("history.json", history); return true; });

app.whenReady().then(async () => {
  bookmarks = readStore("bookmarks.json", []);
  history = readStore("history.json", []);
  createWindow();
  try {
    await startTor(); await configureTor();
    broadcast("tor-status", { connected: true });
    broadcast("startup-ready", true);
  } catch (error) {
    torReady = false; broadcast("startup-error", error.message);
    broadcast("tor-status", { connected: false });
  }
});
app.on("before-quit", () => { torReady = false; if (torProcess && !torProcess.killed) torProcess.kill(); });
app.on("window-all-closed", () => { if (process.platform !== "darwin") app.quit(); });
