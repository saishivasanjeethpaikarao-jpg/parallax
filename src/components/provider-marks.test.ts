// Monochrome marks belong to --color-ink, which inverts with the skin; only real brand colours stay literal.
import { readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { describe, expect, it } from "vitest";

const here = dirname(fileURLToPath(import.meta.url));
// The brand mark is not a provider logo. It is the owner's own drawing, and its face is filled with the page cream on
// purpose so it reads on the cream page and on ink alike (src/components/ParallaxMark.tsx); it has its own rule below.
const MARK_FILES = readdirSync(here).filter((name) => /Mark\.tsx$|^ProviderIcons\.tsx$/.test(name) && name !== "ParallaxMark.tsx");

describe("provider marks", () => {
  it("paints no mark in a colour a light skin cannot show", () => {
    expect(MARK_FILES.length).toBeGreaterThan(1);
    for (const file of MARK_FILES) {
      const source = readFileSync(join(here, file), "utf8");
      const tooLight = [...source.matchAll(/#([a-fA-F0-9]{3}|[a-fA-F0-9]{6})\b/g)]
        .map(([, hex]) => hex.length === 3 ? [...hex].map((c) => c + c).join("") : hex)
        .filter((hex) => {
          const [r, g, b] = [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16));
          return Math.min(r, g, b) >= 0xdd;
        });
      expect({ file, tooLight }).toEqual({ file, tooLight: [] });
    }
  });

  it("draws the brand mark in the page cream and the brand ink, and nothing paler", () => {
    const source = readFileSync(join(here, "ParallaxMark.tsx"), "utf8");
    const light = [...source.matchAll(/#([a-fA-F0-9]{6})\b/g)].map(([, hex]) => hex.toUpperCase())
      .filter((hex) => Math.min(...[0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16))) >= 0xdd);
    expect(light, "the only pale fill is the page cream the face is cut out of").toEqual(["F2EEE4"]);
  });
});
