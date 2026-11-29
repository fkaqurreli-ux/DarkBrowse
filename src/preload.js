const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("darkBrowse", {
  navigate: (address) => ipcRenderer.invoke("navigate", address),
  action: (name) => ipcRenderer.invoke("browser-action", name),
  getState: () => ipcRenderer.invoke("get-browser-state"),
  onTorStatus: (callback) => ipcRenderer.on("tor-status", (_event, value) => callback(value)),
  onStartupError: (callback) => ipcRenderer.on("startup-error", (_event, message) => callback(message))
});
