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

app.commandLine.appendSwitch("disable-quic");
app.commandLine.appendSwitch("force-webrtc-ip-handling-policy", "disable_non_proxied_udp");

function findTorExecutable() {
  const candidates = [
    process.env.TOR_PATH,
    app.isPackaged ? path.join(process.resourcesPath, "tor", "tor.exe") : null,
    path.join(__dirname, "..", "vendor", "tor", "tor.exe")
  ].filter(Boolean);

  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) return candidate;
  }

  return process.platform === "win32" ? "tor.exe" : "tor";
}

function startTor() {
  return new Promise((resolve, reject) => {
    const torExecutable = findTorExecutable();
    const dataDir = path.join(app.getPath("userData"), "tor-data");
    fs.mkdirSync(dataDir, { recursive: true });

    const args = [
      "--SocksPort", `127.0.0.1:${TOR_SOCKS_PORT}`,
      "--DataDirectory", dataDir,
      "--ClientOnly", "1",
      "--SafeLogging", "1",
      "--SafeSocks", "1",
      "--AvoidDiskWrites", "1",
      "--Log", "notice stdout"
    ];

    let settled = false;
    const timeout = setTimeout(() => {
      if (!settled) {
        settled = true;
        reject(new Error("Tor nuk u lidh brenda 120 sekondave. Kontrollo internetin ose firewall-in."));
      }
    }, 120000);

    const finish = (error) => {
      if (settled) return;
      settled = true;
      clearTimeout(timeout);
      if (error) reject(error);
      else {
        torReady = true;
        resolve();
      }
    };

    try {
      const torCwd = path.isAbsolute(torExecutable) || torExecutable.includes(path.sep)
        ? path.dirname(torExecutable)
        : process.cwd();
      torProcess = spawn(torExecutable, args, {
        cwd: torCwd,
        stdio: ["ignore", "pipe", "pipe"],
        windowsHide: true
      });
    } catch (error) {
      finish(new Error(`Nuk u nis Tor: ${error.message}`));
      return;
    }

    const inspectLog = (chunk) => {
      if (chunk.toString().includes("Bootstrapped 100%")) finish();
    };

    torProcess.stdout.on("data", inspectLog);
    torProcess.stderr.on("data", (chunk) => {
      process.stderr.write(`[Tor] ${chunk}`);
      inspectLog(chunk);
    });

    torProcess.on("error", (error) => {
      finish(new Error(`Nuk u nis Tor. Kontrollo TOR_PATH ose instalimin e Tor Expert Bundle: ${error.message}`));
    });

    torProcess.on("exit", (code) => {
      torReady = false;
      if (!settled) finish(new Error(`Tor u mbyll para lidhjes (exit ${code}).`));
      sendStatus();
    });
  });
}

async function configureTorProxy() {
  const browserSession = session.fromPartition(BROWSER_PARTITION);
  browserSession.setPermissionRequestHandler((_webContents, _permission, callback) => callback(false));
  browserSession.setPermissionCheckHandler(() => false);
  await browserSession.setProxy({ proxyRules: TOR_SOCKS, proxyBypassRules: "" });
  await browserSession.forceReloadProxyConfig();
}

function normalizeAddress(input) {
  const value = String(input || "").trim();
  if (!value) throw new Error("Shkruaj një adresë ose kërkim.");
  if (/^[a-zA-Z][a-zA-Z\d+.-]*:/.test(value)) {
    const parsed = new URL(value);
    if (!["http:", "https:"].includes(parsed.protocol)) {
      throw new Error("Lejohen vetëm adresat HTTP dhe HTTPS.");
    }
    return parsed.href;
  }
  if (/^[a-z0-9-]+(\.[a-z0-9-]+)*\.onion(?::\d+)?(\/.*)?$/i.test(value)) {
    return `http://${value}`;
  }
  if (/^[\w.-]+\.[a-z]{2,}(:\d+)?(\/.*)?$/i.test(value)) return `https://${value}`;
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
    if (!pageView || !mainWindow) return;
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
  await pageView.webContents.loadURL(url);
  return { url };
});

ipcMain.handle("browser-action", (_event, action) => {
  if (!pageView || !torReady) return;
  if (action === "back" && pageView.webContents.canGoBack()) pageView.webContents.goBack();
  if (action === "forward" && pageView.webContents.canGoForward()) pageView.webContents.goForward();
  if (action === "reload") pageView.webContents.reload();
});

ipcMain.handle("get-browser-state", () => ({
  connected: torReady,
  url: pageView ? pageView.webContents.getURL() : ""
}));

app.whenReady().then(async () => {
  createWindow();
  try {
    await startTor();
    await configureTorProxy();
    sendStatus();
  } catch (error) {
    torReady = false;
    mainWindow.webContents.send("startup-error", error.message);
    sendStatus();
  }
});

app.on("before-quit", () => {
  torReady = false;
  if (torProcess && !torProcess.killed) torProcess.kill();
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});
