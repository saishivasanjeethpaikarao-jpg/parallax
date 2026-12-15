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
  it("shares one viewport observer, pauses only hidden faces, and cleans up after the last face", async () => {
    let report: ((entries: IntersectionObserverEntry[]) => void) | undefined;
    const observe = vi.fn();
    const unobserve = vi.fn();
    const disconnect = vi.fn();
    const constructors = vi.fn();
    vi.stubGlobal("IntersectionObserver", class {
      constructor(callback: (entries: IntersectionObserverEntry[]) => void) { report = callback; constructors(); }
      observe = observe;
      unobserve = unobserve;
      disconnect = disconnect;
    });
    const { observeFaceMotion } = await import("./live-motion");
    const face = () => document.createElementNS("http://www.w3.org/2000/svg", "svg");
    const first = face(), second = face();
    const stopFirst = observeFaceMotion(first), stopSecond = observeFaceMotion(second);
    expect(constructors).toHaveBeenCalledOnce();
    expect(observe).toHaveBeenCalledTimes(2);
    const entry = (target: SVGSVGElement, isIntersecting: boolean): IntersectionObserverEntry => ({
      target, isIntersecting, time: 0, rootBounds: null,
      boundingClientRect: new DOMRect(), intersectionRect: new DOMRect(), intersectionRatio: Number(isIntersecting),
    });
    report!([entry(first, false), entry(second, true)]);
    expect(first.hasAttribute("data-face-offscreen")).toBe(true);
    expect(second.hasAttribute("data-face-offscreen")).toBe(false);
    stopFirst();
    expect(unobserve).toHaveBeenCalledWith(first);
    expect(disconnect).not.toHaveBeenCalled();
    stopSecond();
    expect(disconnect).toHaveBeenCalledOnce();
  });

});
