import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { en, withoutStaleTranslations } from "./index";

const ROOT = join(fileURLToPath(new URL(".", import.meta.url)), "..", "..");
const listed = JSON.parse(readFileSync(join(ROOT, "src/locales/stale-catalogs.json"), "utf8")) as {
  version: number; locales: Record<string, string[]>;
};

describe("the stale translation list", () => {
  it("names a real catalog and a real English key for every entry", () => {
    const problems: string[] = [];
    for (const [code, keys] of Object.entries(listed.locales)) {
      const catalog = JSON.parse(readFileSync(join(ROOT, "src/locales", `${code}.json`), "utf8")) as Record<string, string>;
      for (const key of keys) {
        if (!Object.hasOwn(catalog, key)) problems.push(`${code}:${key} is listed but the catalog does not have it`);
        if (!Object.hasOwn(en, key)) problems.push(`${code}:${key} is listed but English does not have it`);
      }
    }
    expect(problems).toEqual([]);
  });

  it("keeps a stale string out of the pack, so the English shows instead", () => {
    const code = Object.keys(listed.locales)[0];
    const key = listed.locales[code][0];
    const pack = { [key]: "a translation from before the rebrand" };
    expect(withoutStaleTranslations(pack, code)).toEqual({});
    expect(withoutStaleTranslations(pack, "en")).toEqual(pack);
  });
});
