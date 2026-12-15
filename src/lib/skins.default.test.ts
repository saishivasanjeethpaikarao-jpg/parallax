import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const values = new Map<string, string>();
const os = { dark: false, listeners: new Set<() => void>() };

async function boot() {
  vi.resetModules();
  const skins = await import("./skins");
  skins.applySkinChoice(skins.readSkinChoice());
  return { skin: document.documentElement.dataset.skin, stored: values.get("parallax-skin") };
}

function setOsDark(dark: boolean) {
  os.dark = dark;
  for (const listener of os.listeners) listener();
}

beforeEach(() => {
  values.clear();
  os.dark = false;
  os.listeners.clear();
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => { values.set(key, value); },
    removeItem: (key: string) => { values.delete(key); },
  });
  vi.stubGlobal("window", new EventTarget());
  vi.stubGlobal("document", { documentElement: { dataset: {} as Record<string, string> } });
  vi.stubGlobal("matchMedia", (query: string) => ({
    get matches() { return query === "(prefers-color-scheme: dark)" && os.dark; },
    addEventListener: (_type: string, listener: () => void) => { os.listeners.add(listener); },
    removeEventListener: (_type: string, listener: () => void) => { os.listeners.delete(listener); },
  }));
});
afterEach(() => { vi.unstubAllGlobals(); });

describe("default skin", () => {
  it("opens a fresh install following the computer's light or dark setting, and keeps following it", async () => {
    expect(await boot()).toEqual({ skin: "parallax", stored: "system" });
    values.set("dusk-installed", "2026-10-17T00:00:00.000Z");
    os.dark = true;
    expect(await boot()).toEqual({ skin: "parallax-ink", stored: "system" });
  });

  it("switches between the cream page and the ink one when the computer does, while following it", async () => {
    await boot();
    setOsDark(true);
    expect(document.documentElement.dataset.skin).toBe("parallax-ink");
    setOsDark(false);
    expect(document.documentElement.dataset.skin).toBe("parallax");
  });

  it("says dark or light on the page's root with every skin it wears", async () => {
    await boot();
    expect(document.documentElement.dataset.scheme).toBe("light");
    setOsDark(true);
    expect(document.documentElement.dataset.scheme).toBe("dark");
    const skins = await import("./skins");
    skins.applySkin("parallax");
    expect(document.documentElement.dataset.scheme).toBe("light");
    skins.wearSkin("parallax-ink");
    expect(document.documentElement.dataset).toMatchObject({ skin: "parallax-ink", scheme: "dark" });
    skins.wearSkin("no-such-skin");
    expect(document.documentElement.dataset).toMatchObject({ skin: "parallax-ink", scheme: "dark" });
  });

  it("stops following the computer once someone picks a skin", async () => {
    await boot();
    const skins = await import("./skins");
    skins.applySkin("parallax-ink");
    setOsDark(false);
    expect(document.documentElement.dataset.skin).toBe("parallax-ink");
    expect(values.get("parallax-skin")).toBe("parallax-ink");
  });

  it("keeps what an install that ran before chose, and falls back to the cream page when nothing usable is saved", async () => {
    values.set("parallax-skin", "parallax-ink");
    expect(await boot()).toMatchObject({ skin: "parallax-ink" });
    values.set("parallax-skin", "retired-skin");
    expect(await boot()).toMatchObject({ skin: "parallax" });
    values.clear();
    values.set("dusk-installed", "2026-01-01T00:00:00.000Z");
    expect(await boot()).toEqual({ skin: "parallax", stored: "parallax" });
  });

  it("shows System as the theme in Appearance on a fresh install", async () => {
    os.dark = true;
    await boot();
    const { ThemeRow } = await import("@/components/ThemeRow");
    const theme = renderToStaticMarkup(createElement(ThemeRow));
    expect(theme.match(/role="combobox" aria-label="Theme"[^>]*>(?:<[^>]+>)*([^<]+)</)?.[1]).toBe("Follow system");
  });
});
