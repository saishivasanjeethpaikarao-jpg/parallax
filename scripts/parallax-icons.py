#!/usr/bin/env python3
"""Cut every app icon from the owner's own drawing.

The drawing is the source of truth: this script only scales it with a high-quality filter and crops it. It never
redraws, retraces, tidies or recolours anything, so the brush texture and the uneven line survive at every size.

    python3 scripts/parallax-icons.py path/to/drawing.jpg

Writes the desktop icons (PNG set, .ico, .icns), the Android launcher icons including the adaptive foreground on a
cream background, and the iOS app icon. The .icns container is written here because no ICNS encoder is installed.
"""
import io
import struct
import sys
from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
CREAM = (250, 243, 227)
PADDING = 0.06  # share of the square left around the drawing


def content_box(image):
    """The box the drawing occupies, measured against the cream field at the corners."""
    rgb = image.convert("RGB")
    width, height = rgb.size
    corner = rgb.getpixel((2, 2))
    mask = Image.new("L", (width, height), 0)
    pixels = rgb.load()
    out = mask.load()
    for y in range(height):
        for x in range(width):
            r, g, b = pixels[x, y]
            if abs(r - corner[0]) + abs(g - corner[1]) + abs(b - corner[2]) > 24:
                out[x, y] = 255
    box = mask.getbbox()
    if box is None:
        raise SystemExit("the drawing is the same colour as its background; nothing to cut")
    return box


def square_crop(image):
    """The drawing, centred on a square cream field with a little air around it."""
    left, top, right, bottom = content_box(image)
    side = int(max(right - left, bottom - top) * (1 + 2 * PADDING))
    cx, cy = (left + right) // 2, (top + bottom) // 2
    canvas = Image.new("RGB", (side, side), CREAM)
    canvas.paste(image.convert("RGB"), (side // 2 - cx, side // 2 - cy))
    return canvas


def without_background(image):
    """The same pixels with the cream field around the drawing made transparent, so the face can sit on a cream
    layer of any size without a seam. Interior cream stays: only the field touching the border is removed."""
    rgba = image.convert("RGBA")
    width, height = rgba.size
    pixels = rgba.load()
    seen = set()
    stack = [(x, y) for x in range(width) for y in (0, height - 1)]
    stack += [(x, y) for y in range(height) for x in (0, width - 1)]
    while stack:
        x, y = stack.pop()
        if (x, y) in seen or not (0 <= x < width and 0 <= y < height):
            continue
        seen.add((x, y))
        r, g, b, a = pixels[x, y]
        if a == 0 or abs(r - CREAM[0]) + abs(g - CREAM[1]) + abs(b - CREAM[2]) > 40:
            continue
        pixels[x, y] = (r, g, b, 0)
        stack.extend(((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)))
    return rgba


def resized(image, size):
    return image.resize((size, size), Image.LANCZOS)


def write_png(image, path):
    path.parent.mkdir(parents=True, exist_ok=True)
    image.save(path, "PNG", optimize=True)
    print("%s  %dpx" % (path.relative_to(ROOT), image.size[0]))


def write_icns(full, path):
    """A valid .icns: a header, then one PNG payload per type. No encoder for this format is installed here."""
    types = [
        (b"ic11", 32), (b"ic12", 64), (b"ic07", 128), (b"ic13", 256),
        (b"ic08", 256), (b"ic14", 512), (b"ic09", 512), (b"ic10", 1024),
    ]
    chunks = b""
    for code, size in types:
        buffer = io.BytesIO()
        resized(full, size).save(buffer, "PNG")
        payload = buffer.getvalue()
        chunks += code + struct.pack(">I", len(payload) + 8) + payload
    path.write_bytes(b"icns" + struct.pack(">I", len(chunks) + 8) + chunks)
    print("%s  %d bytes" % (path.relative_to(ROOT), path.stat().st_size))


def circle_masked(image):
    mask = Image.new("L", image.size, 0)
    ImageDraw.Draw(mask).ellipse((0, 0, image.size[0] - 1, image.size[1] - 1), fill=255)
    out = image.convert("RGBA")
    out.putalpha(mask)
    return out


def main():
    if len(sys.argv) != 2:
        raise SystemExit(__doc__)
    source = Image.open(sys.argv[1])
    full = square_crop(source)
    face = without_background(full)

    # Desktop: the PNG the app shows, the iconset, the Windows .ico and the macOS .icns.
    write_png(resized(full, 1024), ROOT / "build/icon-1024.png")
    write_png(resized(full, 512), ROOT / "electron/resources/app-icon.png")
    write_png(resized(full, 512), ROOT / "docs/store/play/icon-512.png")
    iconset = {
        "icon_16x16.png": 16, "icon_16x16@2x.png": 32, "icon_32x32.png": 32, "icon_32x32@2x.png": 64,
        "icon_128x128.png": 128, "icon_128x128@2x.png": 256, "icon_256x256.png": 256, "icon_256x256@2x.png": 512,
        "icon_512x512.png": 512, "icon_512x512@2x.png": 1024,
    }
    for name, size in iconset.items():
        write_png(resized(full, size), ROOT / "build/icon.iconset" / name)
    write_icns(full, ROOT / "build/icon.icns")
    ico_sizes = [16, 24, 32, 48, 64, 128, 256]
    resized(full, 256).save(ROOT / "build/icon.ico", "ICO", sizes=[(s, s) for s in ico_sizes])
    print("build/icon.ico  %s px" % ", ".join(str(s) for s in ico_sizes))

    # Android: the adaptive icon keeps the whole face inside the safe circle, on a cream background layer, so the
    # drawing never has to be edge-safe. The legacy icons are the drawing itself, one of them round.
    densities = {"mdpi": 48, "hdpi": 72, "xhdpi": 96, "xxhdpi": 144, "xxxhdpi": 192}
    for density, size in densities.items():
        folder = ROOT / "apps/mobile/android/app/src/main/res" / ("mipmap-%s" % density)
        write_png(resized(full, size), folder / "ic_launcher.png")
        write_png(circle_masked(resized(full, size)), folder / "ic_launcher_round.png")
        canvas = int(size * 108 / 48)  # the adaptive icon's 108dp canvas at this density
        write_png(Image.new("RGB", (canvas, canvas), CREAM), folder / "ic_launcher_background.png")
        foreground = Image.new("RGBA", (canvas, canvas), (0, 0, 0, 0))
        inner = int(canvas * 0.52)  # inside the 66dp safe circle of the 108dp canvas, with air to spare
        artwork = resized(face, inner)
        foreground.paste(artwork, ((canvas - inner) // 2, (canvas - inner) // 2), artwork)
        write_png(foreground, folder / "ic_launcher_foreground.png")

    # The phone's first screen shows the drawing itself, on the dark sheet, so it is the face with the field
    # around it made transparent.
    write_png(resized(face, 512), ROOT / "src/assets/parallax-mark.png")

    # Tray: macOS tints a template image, so it is the drawing's ink as a black silhouette; Windows shows the
    # colour face itself on a transparent background.
    def silhouette(image, size):
        small = resized(image, size).convert("RGBA")
        pixels = small.load()
        for y in range(size):
            for x in range(size):
                r, g, b, a = pixels[x, y]
                darkness = 255 - int(0.299 * r + 0.587 * g + 0.114 * b)
                pixels[x, y] = (0, 0, 0, min(a, darkness))
        return small

    write_png(silhouette(face, 16), ROOT / "electron/resources/trayTemplate.png")
    write_png(silhouette(face, 32), ROOT / "electron/resources/trayTemplate@2x.png")
    write_png(resized(face, 32), ROOT / "electron/resources/tray-icon.png")

    # Browser icons: the pages carry a PNG set, and the two SVGs embed the same PNG so the existing <link> works
    # without redrawing the mark as vector.
    import base64
    for svg in ("apps/dashboard/favicon.svg", "apps/artifacts/web/public/favicon.svg"):
        buffer = io.BytesIO()
        resized(full, 64).save(buffer, "PNG")
        encoded = base64.b64encode(buffer.getvalue()).decode()
        Path(svg).write_text(
            '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64">'
            "<title>Parallax</title>"
            '<image width="64" height="64" href="data:image/png;base64,' + encoded + '"/></svg>'
            + chr(10)
        )
        print("%s  embedded 64px PNG" % svg)
    write_png(resized(full, 32), ROOT / "apps/dashboard/favicon-32.png")
    resized(full, 48).save(ROOT / "apps/site/public/landing/favicon.ico", "ICO", sizes=[(16, 16), (32, 32), (48, 48)])
    print("apps/site/public/landing/favicon.ico  16, 32, 48 px")

    # iOS: the single 1024 icon and the two appearance variants, all the same drawing rather than a recolour.
    ios = ROOT / "apps/mobile/ios/App/App/Assets.xcassets/AppIcon.appiconset"
    write_png(resized(full, 1024), ios / "AppIcon-512@2x.png")
    write_png(resized(full, 1024), ios / "AppIcon-dark.png")
    write_png(resized(full, 1024), ios / "AppIcon-tinted.png")


if __name__ == "__main__":
    main()
