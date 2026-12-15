// @vitest-environment happy-dom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { AppUpdateState } from "../../electron/app-update.mjs";
import { RailSpot, SidebarSpot, type SpotCta } from "./SidebarSpot";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let tell: (state: AppUpdateState) => void = () => {};
let now: AppUpdateState = { ready: null, available: null, progress: null };
const bridge = {
  state: vi.fn(async () => now),
  restart: vi.fn(async () => true),
  download: vi.fn(async () => "0.2.7" as string | null),
  open: vi.fn(async () => true),
  move: vi.fn(async () => true),
  seen: vi.fn(async () => {}),
  onState: vi.fn((cb: (state: AppUpdateState) => void) => { tell = cb; return () => {}; }),
};
const openExternal = vi.fn(async () => true);

let host: HTMLDivElement, root: Root;
beforeEach(() => {
  const saved = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => saved.get(key) ?? null,
    setItem: (key: string, value: string) => void saved.set(key, value),
    removeItem: (key: string) => void saved.delete(key),
  });
  now = { ready: null, available: null, progress: null, mode: "self" };
  (window as unknown as { duskDesktop: unknown }).duskDesktop = { appUpdate: bridge, openExternal };
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});

const spot = () => host.querySelector<HTMLButtonElement>("[data-sidebar-spot]");
const mount = async (component: typeof SidebarSpot | typeof RailSpot = SidebarSpot, props: Record<string, unknown> = {}) => {
  await act(async () => { root.render(createElement(component, { key: "spot", ...props })); });
};
const hear = async (state: AppUpdateState) => { await act(async () => { tell(state); }); };

describe("the sidebar's spot", () => {
  it("is not there at all when the app is up to date, so nothing sits above the account row", async () => {
    await mount();
    expect(spot()).toBeNull();
    expect(host.firstElementChild).toBeNull();
  });

  it("on a mac that installs its own: the found update, its download, then Restart to update with its version", async () => {
    await mount();
    await hear({ ready: null, available: "0.2.7", progress: null, mode: "self" });
    expect(spot()?.dataset.appUpdateState).toBe("available");
    expect(spot()?.textContent).toBe("Update to 0.2.7");
    await act(async () => { spot()!.click(); });
    expect(bridge.download).toHaveBeenCalled();
    await hear({ ready: null, available: "0.2.7", progress: 0.42, mode: "self" });
    expect(spot()?.dataset.appUpdateState).toBe("downloading");
    await hear({ ready: "0.2.7", available: "0.2.7", progress: 1, mode: "self" });
    expect(spot()?.dataset.appUpdateState).toBe("restart");
    expect(spot()?.textContent).toContain("Restart to update");
  });

  it("says a failed download plainly and opens the download page instead of retrying in silence", async () => {
    await mount();
    await hear({ ready: null, available: "0.2.7", progress: null, mode: "self", failed: true, checking: false } as AppUpdateState);
    expect(spot()?.dataset.appUpdateState).toBe("failed");
    await act(async () => { spot()!.click(); });
    expect(bridge.open).toHaveBeenCalled();
  });

  it("the collapsed rail keeps the spot for an update only, and shows nothing otherwise", async () => {
    await mount(RailSpot);
    expect(spot()).toBeNull();
    await hear({ ready: null, available: "0.2.7", progress: null, mode: "self" });
    expect(spot()?.dataset.sidebarSpot).toBe("update");
    expect(spot()?.getAttribute("aria-label")).toContain("0.2.7");
  });

  it("gives the offer the spot when there is no update, and its close puts the spot away", async () => {
    const onClose = vi.fn();
    const cta: SpotCta = { id: "offer", title: "Try the cloud", art: "bubbles", closeLabel: "Not now", onStart: vi.fn(), onClose };
    await mount(SidebarSpot, { cta });
    expect(host.querySelector("[data-sidebar-spot='cta']")).not.toBeNull();
    expect(spot()?.textContent).toBe("Try the cloud");
    await act(async () => { host.querySelector<HTMLButtonElement>("[data-spot-cta-close]")!.click(); });
    expect(onClose).toHaveBeenCalled();
  });

  it("still puts an update first when an offer is waiting", async () => {
    const cta: SpotCta = { id: "offer", title: "Try the cloud", art: "bubbles", closeLabel: "Not now", onStart: vi.fn(), onClose: vi.fn() };
    await mount(SidebarSpot, { cta });
    await hear({ ready: null, available: "0.2.7", progress: null, mode: "self" });
    expect(spot()?.dataset.sidebarSpot).toBe("update");
    expect(host.querySelector("[data-sidebar-spot='cta']")).toBeNull();
  });
});

describe("spotFor while a download runs", () => {
  it("shows the download, not the download page, when main also names a manual install", async () => {
    const { spotFor } = await import("./SidebarSpot");
    const update = { ready: null, available: "0.2.37", progress: 0.07, mode: "notice", manual: { version: "0.2.37", url: "https://example.invalid/download" } } as unknown as AppUpdateState;
    expect(spotFor(update, false, false)).toEqual({ kind: "downloading", version: "0.2.37", percent: 7 });
    expect(spotFor({ ...update, progress: null } as AppUpdateState, false, false)?.kind).toBe("manual");
    expect(spotFor({ ready: null, available: null, progress: null } as AppUpdateState, false, false)).toBeNull();
  });
});
