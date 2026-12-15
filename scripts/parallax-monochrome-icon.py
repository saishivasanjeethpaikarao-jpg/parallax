#!/usr/bin/env python3
"""Android's monochrome launcher layer, cut from the owner's own drawing.

Android 13 draws a themed icon from a single-colour silhouette: the system supplies the colour, the app supplies the
shape. This script makes that shape from the mark itself, with no redrawing, retracing, tidying or recolouring: the
drawing's own outline is filled to one solid white, so the brush edge is the one he drew.

    python3 scripts/parallax-monochrome-icon.py [path/to/mark.jpg]

Writes res/mipmap-<density>/ic_launcher_monochrome.png at every launcher density, the mark centred inside Android's
66dp safe zone of the 108dp adaptive canvas.
"""
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
RES = ROOT / "apps/mobile/android/app/src/main/res"
DEFAULT_MARK = ROOT / "docs/brand/mark.jpg"

# adaptive icons are 108dp; the launcher may crop to the middle 66dp, so the shape lives inside that
CANVAS_DP = 108
SAFE_DP = 66
MARK_DP = 62  # a little inside the safe zone, for the brush edge
DENSITIES = {"mdpi": 1.0, "hdpi": 1.5, "xhdpi": 2.0, "xxhdpi": 3.0, "xxxhdpi": 4.0}


def filled_silhouette(image: Image.Image) -> Image.Image:
    """The drawing's shape, filled to one solid white, on transparency.

    The mark is cream on cream with an ink outline, so "pixels that differ from the background" gives the stroke only.
    Filling from outside the stroke and keeping everything it cannot reach gives the whole shape, interior included.
    """
    rgb = image.convert("RGB")
    width, height = rgb.size
    corner = rgb.getpixel((2, 2))
    stroke = Image.new("L", (width, height), 0)
    pixels, out = rgb.load(), stroke.load()
    for y in range(height):
        for x in range(width):
            r, g, b = pixels[x, y]
            if abs(r - corner[0]) + abs(g - corner[1]) + abs(b - corner[2]) > 24:
                out[x, y] = 255
    # the leaves meet the head at a thin join; close a pixel so the flood fill cannot leak through it
    stroke = stroke.filter(ImageFilter.MaxFilter(3))
    # paint the reachable background black, then everything still white is inside the drawing
    outside = stroke.copy()
    for seed in [(0, 0), (width - 1, 0), (0, height - 1), (width - 1, height - 1)]:
        if outside.getpixel(seed) == 0:
            ImageDraw.floodfill(outside, seed, 128)
    silhouette = Image.new("RGBA", (width, height), (255, 255, 255, 0))
    shape = Image.new("L", (width, height), 0)
    shape.paste(255, mask=outside.point(lambda value: 255 if value != 128 else 0))
    silhouette.putalpha(shape)
    return silhouette


def layer(mark: Image.Image, pixels: int) -> Image.Image:
    canvas = Image.new("RGBA", (pixels, pixels), (255, 255, 255, 0))
    size = round(pixels * MARK_DP / CANVAS_DP)
    cut = mark.crop(mark.getbbox())
    scale = min(size / cut.width, size / cut.height)
    cut = cut.resize((max(1, round(cut.width * scale)), max(1, round(cut.height * scale))), Image.LANCZOS)
    canvas.alpha_composite(cut, ((pixels - cut.width) // 2, (pixels - cut.height) // 2))
    return canvas


def main(argv: list[str]) -> int:
    source = Path(argv[1]) if len(argv) > 1 else DEFAULT_MARK
    mark = filled_silhouette(Image.open(source))
    written = []
    for density, factor in DENSITIES.items():
        folder = RES / f"mipmap-{density}"
        folder.mkdir(parents=True, exist_ok=True)
        target = folder / "ic_launcher_monochrome.png"
        layer(mark, round(CANVAS_DP * factor)).save(target)
        written.append(f"{target.relative_to(ROOT)}  {round(CANVAS_DP * factor)}px")
    print("\n".join(written))
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv))
