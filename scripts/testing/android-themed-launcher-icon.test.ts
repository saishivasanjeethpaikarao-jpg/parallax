// Android 13 draws a themed icon from a single-colour silhouette, so the app has to supply one: a monochrome layer
// inside the adaptive icon. This fork's layer is cut from the owner's own mark by scripts/parallax-monochrome-icon.py,
// one colour as the platform requires and nothing redrawn. These checks hold the two things that go wrong quietly: a
// density that was never written, and a shape that spills outside the 66dp safe zone the launcher crops to.
import { existsSync, readFileSync } from "node:fs";
import { inflateSync } from "node:zlib";
import { describe, expect, it } from "vitest";

const ROOT = new URL("../../", import.meta.url);
const RES = new URL("apps/mobile/android/app/src/main/res/", ROOT);
// adaptive icons are 108dp; the launcher may crop to the middle 66dp, which spans 21..87
const CANVAS_DP = 108;
const SAFE = [21, 87];
const DENSITIES = { mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 };

/** Width, height and the box the opaque pixels occupy, read from an RGBA PNG: IHDR for the size, then the scanlines. */
function ink(path: URL): { width: number; height: number; box: [number, number, number, number] } {
  const bytes = readFileSync(path);
  const width = bytes.readUInt32BE(16), height = bytes.readUInt32BE(20);
  const depth = bytes[24], colour = bytes[25], interlace = bytes[28];
  expect({ depth, colour, interlace }, `${path.pathname} is 8-bit RGBA, not interlaced`).toEqual({ depth: 8, colour: 6, interlace: 0 });
  const parts: Buffer[] = [];
  for (let at = 8; at < bytes.length;) {
    const length = bytes.readUInt32BE(at), type = bytes.toString("ascii", at + 4, at + 8);
    if (type === "IDAT") parts.push(bytes.subarray(at + 8, at + 8 + length));
    at += 12 + length;
  }
  const raw = inflateSync(Buffer.concat(parts));
  const stride = width * 4;
  const pixels = Buffer.alloc(stride * height);
  for (let row = 0; row < height; row++) {
    const filter = raw[row * (stride + 1)]!;
    const line = raw.subarray(row * (stride + 1) + 1, (row + 1) * (stride + 1));
    for (let x = 0; x < stride; x++) {
      const left = x >= 4 ? pixels[row * stride + x - 4]! : 0;
      const up = row ? pixels[(row - 1) * stride + x]! : 0;
      const upLeft = row && x >= 4 ? pixels[(row - 1) * stride + x - 4]! : 0;
      const value = line[x]!;
      // the five PNG row filters, in the order the format numbers them
      pixels[row * stride + x] = filter === 0 ? value : filter === 1 ? (value + left) & 0xff : filter === 2 ? (value + up) & 0xff
        : filter === 3 ? (value + ((left + up) >> 1)) & 0xff : (value + paeth(left, up, upLeft)) & 0xff;
    }
  }
  let minX = width, minY = height, maxX = -1, maxY = -1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (pixels[(y * width + x) * 4 + 3]! === 0) continue;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
  }
  return { width, height, box: [minX, minY, maxX, maxY] };
}

function paeth(left: number, up: number, upLeft: number): number {
  const estimate = left + up - upLeft;
  const toLeft = Math.abs(estimate - left), toUp = Math.abs(estimate - up), toUpLeft = Math.abs(estimate - upLeft);
  return toLeft <= toUp && toLeft <= toUpLeft ? left : toUp <= toUpLeft ? up : upLeft;
}

describe("Android's monochrome launcher layer, cut from the mark", () => {
  it("exists at every launcher density, at the adaptive canvas size", () => {
    for (const [density, factor] of Object.entries(DENSITIES)) {
      const path = new URL(`mipmap-${density}/ic_launcher_monochrome.png`, RES);
      expect(existsSync(path), `${density} has no monochrome layer`).toBe(true);
      const { width, height } = ink(path);
      expect({ density, width, height }).toEqual({ density, width: CANVAS_DP * factor, height: CANVAS_DP * factor });
    }
  });

  it("keeps the whole mark inside Android's 66dp safe zone", () => {
    for (const [density, factor] of Object.entries(DENSITIES)) {
      const { box } = ink(new URL(`mipmap-${density}/ic_launcher_monochrome.png`, RES));
      const dp = box.map((at) => at / factor);
      expect(dp[0]!, `${density} ink starts left of the safe zone`).toBeGreaterThanOrEqual(SAFE[0]!);
      expect(dp[1]!, `${density} ink starts above the safe zone`).toBeGreaterThanOrEqual(SAFE[0]!);
      expect(dp[2]!, `${density} ink runs past the safe zone`).toBeLessThanOrEqual(SAFE[1]!);
      expect(dp[3]!, `${density} ink runs below the safe zone`).toBeLessThanOrEqual(SAFE[1]!);
    }
  });

  it("is wired in both adaptive launcher icons, so Android 13 finds it", () => {
    for (const file of ["mipmap-anydpi-v26/ic_launcher.xml", "mipmap-anydpi-v26/ic_launcher_round.xml"]) {
      const xml = readFileSync(new URL(file, RES), "utf8");
      expect(xml, file).toContain('<monochrome android:drawable="@mipmap/ic_launcher_monochrome"/>');
    }
  });
});
