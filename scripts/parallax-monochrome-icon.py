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


INK = 80  # luminance below this is the drawing's ink; the cream face and the teal leaves are above it


def filled_silhouette(image: Image.Image) -> Image.Image:
    """The drawing's shape, filled to one solid white, with the face cut through it, on transparency.

    The mark is cream on cream with an ink outline, so "pixels that differ from the background" gives the stroke only.
    Filling from outside the stroke and keeping everything it cannot reach gives the whole shape, interior included.

    The eyes and the mouth are ink inside that shape, and a plain fill swallows them: the icon then reads as a piece of
    fruit rather than as the same face. So the ink is labelled into its parts, the outline is the part that touches the
    cream outside the drawing, and every other ink part (the two eyes and the mouth) is cut out of the fill as a hole.
    """
    rgb = image.convert("RGB")
    width, height = rgb.size
    corner = rgb.getpixel((2, 2))
    luminance = lambda p: 0.299 * p[0] + 0.587 * p[1] + 0.114 * p[2]
    pixels = rgb.load()
    stroke = Image.new("L", (width, height), 0)
    ink = bytearray(width * height)
    out = stroke.load()
    for y in range(height):
        for x in range(width):
            pixel = pixels[x, y]
            if abs(pixel[0] - corner[0]) + abs(pixel[1] - corner[1]) + abs(pixel[2] - corner[2]) > 24:
                out[x, y] = 255
            if luminance(pixel) < INK:
                ink[y * width + x] = 1
    # the leaves meet the head at a thin join; close a pixel so the flood fill cannot leak through it
    stroke = stroke.filter(ImageFilter.MaxFilter(3))
    # paint the reachable background black, then everything still white is inside the drawing
    outside = stroke.copy()
    for seed in [(0, 0), (width - 1, 0), (0, height - 1), (width - 1, height - 1)]:
        if outside.getpixel(seed) == 0:
            ImageDraw.floodfill(outside, seed, 128)
    shape = Image.new("L", (width, height), 0)
    shape.paste(255, mask=outside.point(lambda value: 255 if value != 128 else 0))
    # the cream the drawing does not enclose: everything the ink outline holds back is the face, and inside it the ink
    # that does not touch that outside cream is the eyes and the mouth
    # the background the flood reached, widened by the pixel the stroke was closed with, so the outline's own edge can
    # be told apart from the ink that sits inside the face
    background = Image.new("L", (width, height), 0)
    background.paste(255, mask=outside.point(lambda value: 255 if value == 128 else 0))
    background = background.filter(ImageFilter.MaxFilter(5))
    reachable = background.load()
    holes = bytearray(width * height)
    seen = bytearray(width * height)
    for start in range(width * height):
        if not ink[start] or seen[start]:
            continue
        part, stack, touches_outside = [], [start], False
        seen[start] = 1
        while stack:
            at = stack.pop()
            part.append(at)
            y, x = divmod(at, width)
            for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                nx, ny = x + dx, y + dy
                if nx < 0 or ny < 0 or nx >= width or ny >= height:
                    continue
                near = ny * width + nx
                if ink[near] and not seen[near]:
                    seen[near] = 1
                    stack.append(near)
                elif not ink[near] and reachable[nx, ny]:
                    # this ink sits against the cream outside the drawing: it is the outline, not a feature
                    touches_outside = True
        if not touches_outside:
            for at in part:
                holes[at] = 1
    silhouette = Image.new("RGBA", (width, height), (255, 255, 255, 0))
    cut = Image.frombytes("L", (width, height), bytes(255 if hole else 0 for hole in holes))
    silhouette.putalpha(Image.composite(Image.new("L", (width, height), 0), shape, cut))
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
