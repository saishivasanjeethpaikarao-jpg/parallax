import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, it } from "vitest";

it("does not splice Tailwind easing utilities into custom property names or inline durations", () => {
  const src = fileURLToPath(new URL("../", import.meta.url));
  const bad = readdirSync(src, { recursive: true, encoding: "utf8" })
    .filter((file) => file.endsWith(".tsx"))
    .filter((file) => /--[a-z-]+-ease-\[var\(|\bms ease-\[var\(/.test(readFileSync(join(src, file), "utf8")));
  expect(bad).toEqual([]);
});
