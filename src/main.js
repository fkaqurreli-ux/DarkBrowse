const { app, BrowserWindow, WebContentsView, ipcMain, session } = require("electron");
const path = require("node:path");
const fs = require("node:fs");
const { spawn } = require("node:child_process");

const TOR_SOCKS_PORT = 9150;
const TOR_SOCKS = `socks5://127.0.0.1:${TOR_SOCKS_PORT}`;
const BROWSER_PARTITION = "persist:darkbrowse";
let torProcess = null;
let mainWindow = null;
let pageView = null;
let torReady = false;

function findTorExecutable() {
  // Set TOR_PATH to the full path of tor.exe on Windows.
  return process.env.TOR_PATH || (process.platform === "win32" ? "tor.exe" : "tor");
}

function startTor() {
  return new Promise((resolve, reject) => {
    const dataDir = path.join(app.getPath("userData"), "tor-data");
    fs.mkdirSync(dataDir, { recursive: true });

    const args = [
      "--SocksPort", String(TOR_SOCKS_PORT),
      "--DataDirectory", dataDir,
      "--ClientOnly", "1",
      "--SafeLogging", "1",
      "--AvoidDiskWrites", "1",
      "--Log", "notice stdout"
    ];

    let settled = false;
    const timeout = setTimeout(() => {
      if (!settled) {
        settled = true;
        reject(new Error("Tor nuk u lidh brenda 120 sekondave. Kontrollo instalimin dhe rrjetin."));
      }
    }, 120000);

    try {
      torProcess = spawn(findTorExecutable(), args, { stdio: ["ignore", "pipe", "pipe"], windowsHide: true });
    } catch (error) {
      clearTimeout(timeout);
      reject(error);
      return;
    }

    const inspectLog = (chunk) => {
      const line = chunk.toString();
      if (line.includes("Bootstrapped 100%") && !settled) {
        settled = true;
        torReady = true;
        clearTimeout(timeout);
        resolve();
      }
    };

    torProcess.stdout.on("data", inspectLog);
    torProcess.stderr.on("data", (chunk) => {
      process.stderr.write(`[Tor] ${chunk}`);
      inspectLog(chunk);
    });

    torProcess.on("error", (error) => {
      if (!settled) {
        settled = true;
        clearTimeout(timeout);
        reject(new Error(`Nuk u nis Tor: ${error.message}. Instalo Tor Expert Bundle ose cakto TOR_PATH.`));
      }
    });

    torProcess.on("exit", (code) => {
      torReady = false;
      if (!settled) {
        settled = true;
        clearTimeout(timeout);
        reject(new Error(`Tor u mbyll para se të lidhej (exit ${code}).`));
      } else {
        sendStatus();
      }
    });
  });
}

async function configureTorProxy() {
  const browserSession = session.fromPartition(BROWSER_PARTITION);
  await browserSession.setProxy({
    proxyRules: TOR_SOCKS,
    proxyBypassRules: ""
  });
  await browserSession.forceReloadProxyConfig();
}

function normalizeAddress(input) {
  const value = String(input || "").trim();
  if (!value) throw new Error("Shkruaj një adresë ose kërkim.");
  if (/^[a-zA-Z][a-zA-Z\d+.-]*:/.test(value)) return value;
  if (/^[\w.-]+\.[a-z]{2,}(:\d+)?(\/.*)?$/i.test(value)) return `https://${value}`;
  if (value.endsWith(".onion")) return `http://${value}`;
  return `https://duckduckgo.com/?q=${encodeURIComponent(value)}`;
}

function sendStatus() {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send("tor-status", { connected: torReady });
  }
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 850,
    minWidth: 850,
    minHeight: 600,
    backgroundColor: "#090b10",
    title: "DarkBrowse",
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });

  pageView = new WebContentsView({
    webPreferences: {
      partition: BROWSER_PARTITION,
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });

  mainWindow.contentView.addChildView(pageView);
  pageView.setBounds({ x: 0, y: 94, width: 1280, height: 756 });
  pageView.setAutoResize({ width: true, height: true });

  pageView.webContents.setWindowOpenHandler(({ url }) => {
    if (torReady && /^https?:/i.test(url)) pageView.webContents.loadURL(url);
    return { action: "deny" };
  });

  pageView.webContents.on("will-navigate", (event, url) => {
    if (!torReady || !/^https?:/i.test(url)) event.preventDefault();
  });

  mainWindow.on("resize", () => {
    const [width, height] = mainWindow.getContentSize();
    pageView.setBounds({ x: 0, y: 94, width, height: Math.max(100, height - 94) });
  });

  mainWindow.on("closed", () => {
    mainWindow = null;
    if (pageView) {
      pageView.webContents.close();
      pageView = null;
    }
  });

  mainWindow.loadFile(path.join(__dirname, "index.html"));
  sendStatus();
}

ipcMain.handle("navigate", async (_event, input) => {
  if (!torReady || !pageView) throw new Error("Tor nuk është lidhur. Shfletimi është bllokuar për të shmangur lidhjen direkte.");
  const url = normalizeAddress(input);
  if (!/^https?:/i.test(url)) throw new Error("Lejohen vetëm adresat HTTP dhe HTTPS.");
  await pageView.webContents.loadURL(url);
  return { url };
});

ipcMain.handle("browser-action", (_event, action) => {
  if (!pageView) return;
  if (action === "back" && pageView.webContents.canGoBack()) pageView.webContents.goBack();
  if (action === "forward" && pageView.webContents.canGoForward()) pageView.webContents.goForward();
  if (action === "reload") pageView.webContents.reload();
});

ipcMain.handle("get-browser-state", () => ({
  connected: torReady,
  url: pageView ? pageView.webContents.getURL() : ""
}));

app.whenReady().then(async () => {
  try {
    await startTor();
    await configureTorProxy();
    createWindow();
  } catch (error) {
    createWindow();
    mainWindow.webContents.once("did-finish-load", () => {
      mainWindow.webContents.send("startup-error", error.message);
    });
  }
});

app.on("before-quit", () => {
  torReady = false;
  if (torProcess && !torProcess.killed) torProcess.kill();
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});
