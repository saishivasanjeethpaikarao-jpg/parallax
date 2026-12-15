const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("quickPanel", {
  open: () => ipcRenderer.send("quick-panel:action", "open"),
  collapse: () => ipcRenderer.send("quick-panel:action", "collapse"),
  chat: () => ipcRenderer.send("quick-panel:action", "chat"),
  ready: () => ipcRenderer.send("quick-panel:action", "ready"),
  draft: (text) => ipcRenderer.send("quick-panel:action", "draft", text),
  send: (text) => ipcRenderer.send("quick-panel:action", "send", text),
  theme: (value) => ipcRenderer.send("quick-panel:action", "theme", value),
  stop: () => ipcRenderer.send("quick-panel:action", "stop"),
  subscribe: (receive) => {
    const listener = (_event, value) => receive(value);
    ipcRenderer.on("quick-panel:view", listener);
    return () => ipcRenderer.removeListener("quick-panel:view", listener);
  },
});
