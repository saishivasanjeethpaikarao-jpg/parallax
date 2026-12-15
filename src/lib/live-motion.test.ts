// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

describe("live motion", () => {
  beforeEach(() => {
    vi.resetModules();
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("moves while the window has focus, and stops when it loses it", async () => {
    let focused = true;
    vi.stubGlobal("document", {
      visibilityState: "visible",
      hasFocus: () => focused,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      documentElement: { dataset: {} as Record<string, string> },
    });
    const listeners: Array<() => void> = [];
    vi.stubGlobal("window", { addEventListener: (_: string, cb: () => void) => listeners.push(cb) });
    const { liveMotionActive, subscribeLiveMotion } = await import("./live-motion");
    const heard = vi.fn();
    subscribeLiveMotion(heard);
    expect(liveMotionActive()).toBe(true);
    focused = false;
    for (const listener of listeners) listener();
    expect(liveMotionActive()).toBe(false);
    expect(heard).toHaveBeenCalled();
    focused = true;
    for (const listener of listeners) listener();
    expect(liveMotionActive()).toBe(true);
  });

  it("stays still while the page is hidden, whatever the window says", async () => {
    vi.stubGlobal("document", {
      visibilityState: "hidden",
      hasFocus: () => true,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      documentElement: { dataset: {} as Record<string, string> },
    });
    vi.stubGlobal("window", { addEventListener: vi.fn() });
    const { liveMotionActive } = await import("./live-motion");
    expect(liveMotionActive()).toBe(false);
  });
});
