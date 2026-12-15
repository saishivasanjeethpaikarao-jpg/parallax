import { quickPanelBounds } from "./quick-panel-layout.mjs";

const quickWindows = new WeakSet();
export const isQuickPanelWindow = win => quickWindows.has(win);

/** Two exact native windows: a mouse-sized dock and a focusable, lazily created panel. The surrounding desktop
 * never has a transparent renderer over it. Only app-authored HTML is loaded here; user data arrives separately. */
export function createQuickPanelWindows({ BrowserWindow, screen, preload, dockHtml, panelHtml, onAction, report = () => {} }) {
  let dock = null, panel = null, displayId = null, activeMode = "dock", shuttingDown = false;
  const currentArea = () => {
    const display = screen.getAllDisplays().find(x => x.id === displayId) ?? screen.getPrimaryDisplay();
    return display.workArea;
  };
  const live = win => win && !win.isDestroyed();

  const showDock = () => {
    if (shuttingDown) return;
    activeMode = "dock";
    if (live(panel)) panel.hide();
    if (!live(dock)) dock = create("dock", dockHtml);
    else place(dock, "dock");
    if (dock.loaded) dock.showInactive();
  };
  const showPanel = () => {
    if (shuttingDown) return;
    if (activeMode === "dock") activeMode = "ready";
    if (live(dock)) dock.hide();
    if (!live(panel)) panel = create(activeMode, panelHtml);
    else place(panel, activeMode);
    if (panel.loaded) { panel.show(); panel.focus(); }
  };
  function place(win, mode) {
    win.setBounds(quickPanelBounds(currentArea(), mode));
  }
  function create(mode, html) {
    const isDock = mode === "dock";
    const win = new BrowserWindow({
      ...quickPanelBounds(currentArea(), mode),
      frame: false, transparent: true, backgroundColor: "#00000000", skipTaskbar: true,
      alwaysOnTop: true, focusable: !isDock, show: false,
      acceptFirstMouse: true, resizable: false, minimizable: false, maximizable: false, fullscreenable: false,
      webPreferences: { preload, sandbox: true, contextIsolation: true, nodeIntegration: false, spellcheck: false },
    });
    quickWindows.add(win);
    win.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
    win.webContents.on("will-navigate", event => event.preventDefault());
    win.webContents.on("will-attach-webview", event => event.preventDefault());
    win.on("close", event => {
      if (!shuttingDown && !isDock) { event.preventDefault(); showDock(); }
    });
    win.webContents.on("ipc-message", (event, channel, action, value) => {
      if (channel !== "quick-panel:action" || event.senderFrame !== win.webContents.mainFrame) return;
      if (isDock) { if (action === "open") showPanel(); return; }
      if (action === "collapse") { showDock(); return; }
      if (action === "chat" || action === "ready") { activeMode = action; place(win, activeMode); return; }
      // No generic IPC route is exposed. These are UI intents, not authorization for anything on the desktop.
      if (["draft", "send", "theme", "stop"].includes(action)) onAction?.(action, value);
    });
    win.webContents.once("did-finish-load", () => {
      if (shuttingDown || !live(win)) return;
      win.loaded = true;
      if (isDock && activeMode === "dock") win.showInactive();
      if (!isDock && activeMode !== "dock") { place(win, activeMode); win.show(); win.focus(); }
    });
    void win.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(html)}`).catch(error => report(error));
    return win;
  }
  const onDisplayChange = () => {
    if (live(dock)) place(dock, "dock");
    if (activeMode !== "dock" && live(panel)) place(panel, activeMode);
  };
  for (const name of ["display-metrics-changed", "display-added", "display-removed"]) screen.on(name, onDisplayChange);
  return {
    dock() { if (!displayId) displayId = screen.getDisplayNearestPoint(screen.getCursorScreenPoint()).id; showDock(); },
    open() { showPanel(); },
    /** The notch draws the same view as the panel, so the eyes read the bot's state while the panel is closed. */
    send(view) {
      for (const win of [dock, panel]) if (live(win) && win.loaded) win.webContents.send("quick-panel:view", view);
    },
    close() {
      shuttingDown = true;
      for (const name of ["display-metrics-changed", "display-added", "display-removed"]) screen.removeListener(name, onDisplayChange);
      if (live(dock)) dock.destroy();
      if (live(panel)) panel.destroy();
    },
  };
}
