const { contextBridge, ipcRenderer } = require("electron");
contextBridge.exposeInMainWorld("darkBrowse", {
  navigate: address => ipcRenderer.invoke("navigate", address),
  action: name => ipcRenderer.invoke("browser-action", name),
  newTab: url => ipcRenderer.invoke("new-tab", url),
  switchTab: id => ipcRenderer.invoke("switch-tab", id),
  closeTab: id => ipcRenderer.invoke("close-tab", id),
  getState: () => ipcRenderer.invoke("get-browser-state"),
  toggleBookmark: entry => ipcRenderer.invoke("toggle-bookmark", entry),
  getLibrary: () => ipcRenderer.invoke("get-library"),
  removeBookmark: url => ipcRenderer.invoke("remove-bookmark", url),
  clearHistory: () => ipcRenderer.invoke("clear-history"),
  on: (channel, callback) => {
    const allowed = ["tor-status", "startup-error", "startup-ready", "tabs-changed", "page-state", "browser-error", "download", "bookmarks-changed"];
    if (allowed.includes(channel)) ipcRenderer.on(channel, (_event, data) => callback(data));
  }
});
