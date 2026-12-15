// The page Parallax shows when it cannot take over its data folder, and the one action that gets it started.
//
// This used to be the operating system's error box with an OK button and "try again shortly", which is a dead end
// for a process the person cannot see. Now the app waits for the previous server, stops it when it has to, and only
// shows this when even that failed. Its own module so main.mjs stays inside its size ratchet.
import { buildStartBlockedPage, START_BLOCKED_ACTION } from "./error-pages.mjs";

export function showStartBlockedWindow({ BrowserWindow, message, logDir, dataDir, relaunch, log }) {
  const win = new BrowserWindow({
    width: 560, height: 400, show: true, title: "Parallax", backgroundColor: "#faf3e3", autoHideMenuBar: true,
    webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false },
  });
  const show = text => void win.loadURL(buildStartBlockedPage({ message: text, logDir }))
    .catch(error => log(`start-blocked page: ${error?.message ?? error}`));
  show(message);
  win.webContents.on("will-navigate", (event, url) => {
    if (!url.startsWith(START_BLOCKED_ACTION)) return;
    event.preventDefault();
    void (async () => {
      try {
        const settled = await dataDir.settle({ waitMs: 500, stopStale: true });
        log(`start blocked: stopped a previous server (${settled?.pid ?? "unknown"}) and starting again`);
        relaunch();
      } catch (error) {
        log(`start blocked: the previous server still would not stop (${error?.message ?? error})`);
        show(error?.message ?? "Parallax still cannot take over its data folder.");
      }
    })();
  });
  return win;
}
