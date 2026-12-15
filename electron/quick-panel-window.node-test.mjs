import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import test from "node:test";
import { createQuickPanelWindows, isQuickPanelWindow } from "./quick-panel-window.mjs";

const flush = () => new Promise(resolve => setImmediate(resolve));

function harness({ area = { x: 0, y: 28, width: 1440, height: 860 } } = {}) {
  const made = [];
  class FakeBrowserWindow {
    constructor(options) {
      Object.assign(this, { options, url: "", bounds: { x: options.x, y: options.y, width: options.width, height: options.height }, calls: [], destroyed: false, loaded: false });
      this.events = new EventEmitter();
      this.webContents = Object.assign(new EventEmitter(), {
        mainFrame: { name: "main" },
        setWindowOpenHandler: handler => { this.openHandler = handler; },
        send: (channel, value) => this.webContents.emit("sent", channel, value),
      });
      made.push(this);
    }
    on(name, handler) { this.events.on(name, handler); }
    setBounds(bounds) { this.bounds = { ...bounds }; this.calls.push(["setBounds", { ...bounds }]); }
    show() { this.calls.push(["show"]); }
    focus() { this.calls.push(["focus"]); }
    showInactive() { this.calls.push(["showInactive"]); }
    hide() { this.calls.push(["hide"]); }
    loadURL(url) { this.url = url; return Promise.resolve(); }
    isDestroyed() { return this.destroyed; }
    destroy() { this.destroyed = true; this.events.emit("closed"); }
  }
  const screen = Object.assign(new EventEmitter(), {
    getCursorScreenPoint: () => ({ x: 700, y: 5 }),
    getDisplayNearestPoint: () => ({ id: 1, workArea: area }),
    getAllDisplays: () => [{ id: 1, workArea: area }],
    getPrimaryDisplay: () => ({ id: 1, workArea: area }),
  });
  const actions = [];
  const windows = createQuickPanelWindows({
    BrowserWindow: FakeBrowserWindow, screen, preload: "/tmp/preload.cjs",
    dockHtml: "<!doctype html><title>dock</title>", panelHtml: "<!doctype html><title>panel</title>",
    onAction: (action, value) => actions.push([action, value]),
  });
  const ipc = (win, channel, action, value, frame = win.webContents.mainFrame) =>
    win.webContents.emit("ipc-message", { senderFrame: frame }, channel, action, value);
  const loaded = async win => { win.webContents.emit("did-finish-load"); await flush(); };
  return { windows, made, screen, actions, ipc, loaded };
}

test("the dock is a notch-sized, never-focusable window that cannot steal typing", async () => {
  const { windows, made, loaded } = harness();
  windows.dock();
  assert.equal(made.length, 1);
  const [dock] = made;
  assert.equal(dock.options.focusable, false);
  assert.equal(dock.options.alwaysOnTop, true);
  assert.deepEqual(dock.bounds, { x: 613, y: 28, width: 214, height: 41 });
  assert.match(dock.url, /dock/);
  assert.ok(isQuickPanelWindow(dock));
  await loaded(dock);
  assert.deepEqual(dock.calls.at(-1), ["showInactive"]);
  assert.equal(dock.calls.some(([name]) => name === "show" || name === "focus"), false);
});

test("the panel is created on demand, takes focus, and only the panel is focusable", async () => {
  const { windows, made, ipc, loaded } = harness();
  windows.dock();
  const [dock] = made;
  await loaded(dock);
  ipc(dock, "quick-panel:action", "open");
  const panel = made[1];
  assert.ok(panel, "opening the dock creates the panel");
  assert.equal(panel.options.focusable, true);
  assert.deepEqual(panel.bounds, { x: 370, y: 36, width: 700, height: 198 });
  assert.deepEqual(dock.calls.at(-1), ["hide"]);
  await loaded(panel);
  assert.deepEqual(panel.calls.slice(-2), [["show"], ["focus"]]);
});

test("an ask expands the same panel to the conversation height instead of a second window", async () => {
  const { windows, made, ipc, loaded } = harness();
  windows.dock();
  await loaded(made[0]);
  windows.open();
  const panel = made[1];
  await loaded(panel);
  ipc(panel, "quick-panel:action", "chat");
  assert.equal(made.length, 2);
  assert.deepEqual(panel.bounds, { x: 370, y: 36, width: 700, height: 400 });
});

test("the panel returns to the ready card without closing or losing the panel", async () => {
  const { windows, made, ipc, loaded } = harness();
  windows.dock();
  await loaded(made[0]);
  windows.open();
  const panel = made[1];
  await loaded(panel);
  ipc(panel, "quick-panel:action", "chat");
  ipc(panel, "quick-panel:action", "ready");
  assert.equal(made.length, 2, "still one panel window");
  assert.deepEqual(panel.bounds, { x: 370, y: 36, width: 700, height: 198 });
});

test("closing the panel returns to the dock and never ends the app's only window", async () => {
  const { windows, made, loaded } = harness();
  windows.dock();
  const [dock] = made;
  await loaded(dock);
  windows.open();
  const panel = made[1];
  await loaded(panel);
  let prevented = false;
  panel.events.emit("close", { preventDefault: () => { prevented = true; } });
  assert.equal(prevented, true);
  assert.deepEqual(dock.calls.at(-1), ["showInactive"]);
});

test("only a narrow action list reaches the app, and only from the panel's own main frame", async () => {
  const { windows, made, ipc, actions, loaded } = harness();
  windows.dock();
  await loaded(made[0]);
  windows.open();
  const panel = made[1];
  await loaded(panel);
  ipc(panel, "quick-panel:action", "send", "hello");
  ipc(panel, "quick-panel:action", "run-shell", "rm -rf /");
  ipc(panel, "quick-panel:action", "send", "spoofed", { name: "other-frame" });
  ipc(panel, "some:other-channel", "send", "wrong channel");
  assert.deepEqual(actions, [["send", "hello"]]);
});

test("the dock's own actions cannot draft or send, only open", async () => {
  const { windows, made, ipc, actions, loaded } = harness();
  windows.dock();
  const [dock] = made;
  await loaded(dock);
  ipc(dock, "quick-panel:action", "send", "hello");
  assert.deepEqual(actions, []);
  ipc(dock, "quick-panel:action", "open");
  assert.equal(made.length, 2);
});

test("a display change re-places the live windows on the new work area", async () => {
  const { windows, made, screen, loaded } = harness();
  windows.dock();
  await loaded(made[0]);
  windows.open();
  const panel = made[1];
  await loaded(panel);
  screen.getAllDisplays = () => [{ id: 1, workArea: { x: 0, y: 0, width: 1024, height: 700 } }];
  screen.emit("display-metrics-changed");
  assert.deepEqual(made[0].bounds, { x: 405, y: 0, width: 214, height: 41 });
  assert.deepEqual(panel.bounds, { x: 162, y: 8, width: 700, height: 198 });
});

test("the notch gets the same view, so its eyes follow the bot while the panel is closed", async () => {
  const { windows, made, loaded } = harness();
  windows.dock();
  const [dock] = made;
  await loaded(dock);
  const seen = [];
  dock.webContents.on("sent", (channel, view) => seen.push([channel, view]));
  windows.send({ mood: "working", activity: "Thinking" });
  assert.deepEqual(seen, [["quick-panel:view", { mood: "working", activity: "Thinking" }]]);
  windows.open();
  const panel = made[1];
  await loaded(panel);
  const toPanel = [];
  panel.webContents.on("sent", (channel, view) => toPanel.push([channel, view]));
  windows.send({ mood: "waiting", activity: "Needs you" });
  assert.deepEqual(toPanel, [["quick-panel:view", { mood: "waiting", activity: "Needs you" }]]);
});

test("shutdown destroys both windows and stops listening to displays", async () => {
  const { windows, made, screen, loaded } = harness();
  windows.dock();
  await loaded(made[0]);
  windows.open();
  await loaded(made[1]);
  windows.close();
  assert.equal(made.every(win => win.destroyed), true);
  assert.equal(screen.listenerCount("display-metrics-changed"), 0);
  assert.equal(screen.listenerCount("display-added"), 0);
  assert.equal(screen.listenerCount("display-removed"), 0);
});
