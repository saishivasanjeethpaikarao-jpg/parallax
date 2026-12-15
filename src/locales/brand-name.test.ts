import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { locales } from "./index";

const ROOT = join(fileURLToPath(new URL(".", import.meta.url)), "..", "..");

/** The two lines that send the person to System Settings, which lists the app by its bundle name, "Parallax". */
const SETTINGS_NAME = new Set(["composer.dictation.micFailed", "computer.problem.localMac"]);

/** Words people read outside the locale packs: the OS prompt, the site's titles and the Linux installer's lines. */
const SHOWN = [
  "src/lib/user-presence.ts", "apps/site/public/app/index.html", "apps/site/public/dev/index.html",
  "apps/site/public/landing/pages.js", "apps/site/public/landing/waitlist.js", "build/linux-after-install.sh", "build/linux-after-remove.sh",
];
// a path or the bundle itself (Parallax.app, Logs/Parallax), and comments, keep the bundle's name
const NOT_SHOWN = /^\s*(?:#|\/\/|\/?\*)|Parallax\.app|\/Parallax\b/;

// This fork is Parallax, a proper noun, so the name is capitalised everywhere a person reads it. What this file
// guards is that the name it replaced is gone: upstream's own rule here required a lowercase "dusk bot", and the
// rebrand rewrote the words without rewriting the rule, which left the guard failing on its own product's name.
// The old brand may not come back, in any casing, and the new one is spelled one way.
const OLD_BRAND = /\bdusk bot\b/i;
const WRONG_CASE = /\bPARALLAX\b|\bparallax\b/;

describe("the name is Parallax", () => {
  it("in every locale, with no trace of the name it replaced", () => {
    const offending = Object.entries(locales).flatMap(([code, pack]) => Object.entries(pack)
      .filter(([key, value]) => typeof value === "string" && !SETTINGS_NAME.has(key) && (OLD_BRAND.test(value) || WRONG_CASE.test(value)))
      .map(([key]) => `${code}:${key}`));
    expect(offending).toEqual([]);
  });

  it("in the OS prompt, the site's titles and the installer's lines", () => {
    const offending = SHOWN.flatMap((file) => readFileSync(join(ROOT, file), "utf8").split("\n")
      .map((line, index) => [line, index + 1] as const)
      .filter(([line]) => !NOT_SHOWN.test(line) && (OLD_BRAND.test(line) || WRONG_CASE.test(line)))
      .map(([, at]) => `${file}:${at}`));
    expect(offending).toEqual([]);
  });
});
