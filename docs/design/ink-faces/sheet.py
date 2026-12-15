import json
F = json.load(open("/tmp/faces.json"))
INK = "#171717"
PAPER = "#F7F2E7"; DARK = "#1B1E22"

def svg(name, size, surface="light", extra_class=""):
    f = F[name]
    bg = PAPER if surface == "light" else DARK
    fill = f["colour"]
    # a face whose fill matches its surface swaps to the other surface's paper, so it never disappears
    if fill.lower() == bg.lower(): fill = DARK if surface == "light" else PAPER
    parts = [f'<svg width="{size}" height="{size}" viewBox="0 0 100 100" data-face="{name}">']
    parts.append(f'<path d="{f["outer"]}" fill="{INK}"/>')
    for kind, d in f["extras"]:
        if kind == "leaf": parts.append(f'<path d="{d}" fill="{INK}" stroke="{INK}" stroke-width="3.4" stroke-linejoin="round"/>')
        if kind == "stem": parts.append(f'<path d="{d}" fill="none" stroke="{INK}" stroke-width="4.4" stroke-linecap="round"/>')
        if kind == "ball": parts.append(f'<circle cx="{d[0]}" cy="{d[1]}" r="{d[2]}" fill="{INK}"/>')
        if kind == "ear": parts.append(f'<circle cx="{d[0]}" cy="{d[1]}" r="{d[2]}" fill="{INK}"/>')
    parts.append(f'<path d="{f["inner"]}" fill="{fill}"/>')
    # leaves and ears again, inside the ink, so they read as filled parts
    for kind, d in f["extras"]:
        if kind == "leaf": parts.append(f'<path d="{d}" fill="{fill}" transform="translate(0 0) scale(0.86) translate(7.1 8.4)"/>')
        if kind == "ball": parts.append(f'<circle cx="{d[0]}" cy="{d[1]}" r="{d[2]*0.45:.2f}" fill="{fill}"/>')
        if kind == "ear": parts.append(f'<circle cx="{d[0]}" cy="{d[1]}" r="{d[2]*0.55:.2f}" fill="{fill}"/>')
    for cx, cy, r in [(43.2,55.4,3.6),(56.8,55.4,3.6)]:
        parts.append(f'<circle cx="{cx}" cy="{cy}" r="{r}" fill="{INK}"/>')
    parts.append(f'<path d="M46.6 62.2 C48.2 64.8 51.8 64.8 53.4 62.2" fill="none" stroke="{INK}" stroke-width="3.2" stroke-linecap="round"/>')
    parts.append('</svg>')
    return "".join(parts)

names = ["sprout","cloud","ghost","square","pebble","flower","oval","bear"]
labels = ["sprout","cloud","ghost","aerial","pebble","flower","oval","bear"]
html = ['''<!doctype html><html><head><meta charset="utf-8"><style>
 body{margin:0;background:#FBF7EE;font-family:-apple-system,"Segoe UI",Inter,Helvetica,Arial,sans-serif;color:#171717}
 .sheet{padding:30px 38px 36px}
 h1{font-size:18px;font-weight:600;margin:0 0 3px}
 p.sub{margin:0 0 22px;font-size:12.5px;color:#5d6a70}
 .grid{display:grid;grid-template-columns:repeat(8,1fr);gap:18px}
 .col{display:flex;flex-direction:column;align-items:center;gap:12px}
 .cap{font-size:11px;color:#6d7d86}
 .darkrow{margin-top:26px;background:#1B1E22;border-radius:14px;padding:18px 0}
 .darkrow .cap{color:#9aa8b0}
 .darkrow .grid .col{padding:0}
</style></head><body><div class="sheet">
<h1>Parallax characters, in ink</h1>
<p class="sub">Eight silhouettes, one hand: a thick uneven ink contour, small eyes set low, a small mouth, the fill sitting slightly off the line. Every number is fixed in the path, so a face never changes between renders.</p>
<div class="grid">''']
for n, l in zip(names, labels):
    html.append(f'<div class="col">{svg(n,96)}<span class="cap">{l}</span></div>')
html.append('</div><div class="grid" style="margin-top:18px">')
for n in names:
    html.append(f'<div class="col">{svg(n,48)}</div>')
html.append('</div><div class="grid" style="margin-top:14px">')
for n in names:
    html.append(f'<div class="col">{svg(n,24)}</div>')
html.append('</div><div class="darkrow"><div class="grid">')
for n in names:
    html.append(f'<div class="col">{svg(n,48,"dark")}</div>')
html.append('</div><div class="grid" style="margin-top:14px">')
for n in names:
    html.append(f'<div class="col">{svg(n,24,"dark")}<span class="cap">24</span></div>')
html.append('</div></div></div></body></html>')
open("/tmp/eight.html","w").write("".join(html))
print("wrote", len("".join(html)))
