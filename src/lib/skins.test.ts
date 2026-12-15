import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { describe, expect, it } from "vitest";
import { SKINS, SKIN_IDS, SKIN_SCHEME, DEFAULT_SKIN_CHOICE, PRIOR_INSTALL_SKIN, THEME_SKINS, resolveSkin } from "./skins";

const css = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), "../styles.css"),
  "utf8",
);

const blocks = new Set(
  [...css.matchAll(/\[data-skin="([a-z-]+)"\]/g)].map(([, id]) => id),
);

describe("skins", () => {
  const blockOf = (id: string) => css.match(new RegExp(`\\[data-skin="${id}"\\]\\s*\\{([^}]*)\\}`))?.[1] ?? "";
  const tokensOf = (id: string) => new Set([...blockOf(id).matchAll(/(--[\w-]+)\s*:/g)].map(([, name]) => name));

  it("gives every registered skin a stylesheet block", () => {
    for (const id of SKIN_IDS) expect(blocks).toContain(id);
  });

  it("defines the same tokens in every skin, so a look switch never drops one", () => {
    const reference = tokensOf(PRIOR_INSTALL_SKIN);
    expect(reference.size).toBeGreaterThan(15);
    expect(reference).toContain("--color-composer-ring");
    for (const id of SKIN_IDS) {
      expect([...reference].filter((token) => !tokensOf(id).has(token))).toEqual([]);
    }
  });

  it("keeps the brand's five colours in the cream page and the same five reversed in the ink one", () => {
    const cream = blockOf("parallax");
    expect(cream).toContain("--color-app: #f2eee4;");
    expect(cream).toContain("--color-ink: #151a1f;");
    expect(cream).toContain("--color-accent: #0e6e74;");
    expect(cream).toContain("--color-clay: #d9542b;");
    expect(cream).toContain("--color-sand: #e8dcc0;");
    const ink = blockOf("parallax-ink");
    expect(ink).toContain("--color-app: #151a1f;");
    expect(ink).toContain("--color-ink: #f2eee4;");
  });

  it("selects a code-only light or dark palette in every skin", () => {
    for (const id of SKIN_IDS) {
      expect(blockOf(id)).toContain(`--code-color-scheme: ${SKIN_SCHEME[id]};`);
    }
    expect(css).toMatch(/\.chat-md \.shiki\s*\{\s*color-scheme:\s*var\(--code-color-scheme\);\s*\}/);
  });

  it("follows the computer between the cream page and the ink one by default", () => {
    expect(DEFAULT_SKIN_CHOICE).toBe("system");
    expect(THEME_SKINS).toEqual({ light: "parallax", dark: "parallax-ink" });
    expect(resolveSkin("system", false)).toBe("parallax");
    expect(resolveSkin("system", true)).toBe("parallax-ink");
    expect(resolveSkin("parallax-ink", false)).toBe("parallax-ink");
  });

  it("describes each skin exactly once", () => {
    expect(SKINS.map((skin) => skin.id).sort()).toEqual([...SKIN_IDS].sort());
    for (const skin of SKINS) {
      expect(skin.name.length).toBeGreaterThan(0);
      expect(skin.tagline.length).toBeGreaterThan(0);
    }
  });
});
