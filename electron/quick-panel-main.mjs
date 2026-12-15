// The quick panel's own state and wiring, kept out of main.mjs so that file stays inside its size ratchet.
// It holds only what the typed ask reported, so the panel never invents an answer, a receipt or a success of
// its own; the stop button aborts the ask instead of hiding the window.
import { fileURLToPath } from "node:url";
import { createQuickPanelWindows } from "./quick-panel-window.mjs";
import { quickDockHtml, quickPanelHtml } from "./quick-panel-html.mjs";
import { ASLEEP_AFTER_MS, quickPanelMood } from "./quick-panel-mood.mjs";

const STATUS = error => {
  const code = error?.code ?? error?.message ?? "";
  if (code === "starting") return "The app is still starting. Try again in a moment.";
  if (code === "server-down") return "Open Parallax to ask.";
  if (code === "no-dusk") return "Set up your helper in the full app first.";
  if (code === "moved") return "Your bots live in the cloud now: ask them there.";
  if (code === "lost" || code === "refused") return "That ask didn't finish. Try again.";
  return "That ask didn't finish. Try again.";
};

export function installQuickPanel({ talk, BrowserWindow, screen, log }) {
  let panel = null;
  const view = { state: "ready", asks: [], receipts: [], answer: "", status: "", busy: false, dot: 0, mood: "idle", activity: "" };
  const snapshot = () => ({ ...view, state: view.busy || view.answer ? "chat" : view.state });
  // The notch goes to sleep on its own when nothing is happening, so the idle clock is kept here rather than in the page.
  let idleSince = Date.now();
  let sleepTimer = null;

  async function act(action, value) {
    if (!panel) return;
    if (action === "stop") {
      talk.stopTyped();
      view.busy = false;
      view.status = "Stopped";
      panel.send(snapshot());
      return;
    }
    if (action !== "send") return;
    const text = String(value ?? "").trim().slice(0, 4000);
    if (!text || view.busy) return;
    view.asks.push(text);
    view.answer = "";
    view.receipts = [];
    view.status = "Thinking…";
    view.busy = true;
    view.dot = 1;
    panel.send(snapshot());
    try {
      const result = await talk.askTyped(text, update => {
        if (update.kind === "reply") { view.answer = update.text; view.status = ""; }
        else if (update.kind === "needs-you") view.status = "Needs you in the full app";
        else if (update.kind === "thinking") view.status = "Thinking…";
        view.busy = update.kind !== "done";
        panel?.send(snapshot());
      });
      view.busy = false;
      view.dot = 0;
      view.status = result === "failed" ? "No answer came back. Try again." : "";
    } catch (error) {
      view.busy = false;
      view.dot = 0;
      view.status = STATUS(error);
    }
    panel?.send(snapshot());
  }

  function mood(next) {
    const status = Array.isArray(next?.bots) ? next.bots[0]?.status : undefined;
    const resting = !status || status === "idle";
    const now = Date.now();
    if (!resting) idleSince = now;
    clearTimeout(sleepTimer);
    sleepTimer = null;
    if (resting) {
      const left = Math.max(0, ASLEEP_AFTER_MS - (now - idleSince));
      sleepTimer = setTimeout(() => mood(next), left + 50);
      sleepTimer.unref?.();
    }
    const { mood: face, activity } = quickPanelMood(next, { now, idleForMs: resting ? now - idleSince : 0 });
    if (face === view.mood && activity === view.activity) return;
    view.mood = face;
    view.activity = activity;
    panel?.send(snapshot());
  }

  function start() {
    if (panel) return panel;
    try {
      panel = createQuickPanelWindows({
        BrowserWindow, screen,
        preload: fileURLToPath(new URL("./quick-panel-preload.cjs", import.meta.url)),
        dockHtml: quickDockHtml({ faceId: "sprout" }),
        panelHtml: quickPanelHtml({ faceId: "sprout", standby: "Ready. Say Hey Parallax." }),
        onAction: (action, value) => void act(action, value),
        report: error => log(`quick panel: ${error?.message ?? error}`),
      });
      panel.dock();
    } catch (error) {
      panel = null;
      log(`quick panel unavailable: ${error?.message ?? error}`);
    }
    return panel;
  }

  return { start, mood, close: () => panel?.close() };
}
