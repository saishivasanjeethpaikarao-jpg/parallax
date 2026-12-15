import json
F = json.load(open("/tmp/faces.json"))
INK = "#171717"
PAPER = "#F7F2E7"; DARK = "#1B1E22"

def svg(name, size, surface="light", extra_class=""):
    f = F[name]
    bg = PAPER if surface == "light" else DARK
    fill = f["colour"]
    if fill.lower() == bg.lower(): fill = DARK if surface == "light" else PAPER
    p = [f'<svg width="{size}" height="{size}" viewBox="0 0 100 100" data-face="{name}">']
    p.append('<g>')
    body = f["outer"]
    # the ink: the silhouette stroked at 6.5, so the contour is genuinely thick
    p.append(f'<path d="{body}" fill="{INK}" stroke="{INK}" stroke-width="6.5" stroke-linejoin="round"/>')
    # a second, heavier pass along the bottom edge: the pressed-ink look
    p.append(f'<path d="{body}" fill="none" stroke="{INK}" stroke-width="7.5" stroke-dasharray="72 400" stroke-dashoffset="-56" stroke-linecap="round"/>')
    # leaves, antenna, ears: outlined parts in ink, then filled
    for kind, d in f["extras"]:
        if kind == "leaf": p.append(f'<path d="{d}" fill="{INK}" stroke="{INK}" stroke-width="5.5" stroke-linejoin="round"/>')
        if kind == "stem": p.append(f'<path d="{d}" fill="none" stroke="{INK}" stroke-width="3.5" stroke-linecap="round"/>')
        if kind == "ball": p.append(f'<circle cx="{d[0]}" cy="{d[1]}" r="{d[2]}" fill="{INK}" stroke="{INK}" stroke-width="3.5"/>')
        if kind == "ear": p.append(f'<circle cx="{d[0]}" cy="{d[1]}" r="{d[2]}" fill="{INK}" stroke="{INK}" stroke-width="6"/>')
    # the colour, offset right and up, so it crosses the ink on one side and leaves it thick on the other
    p.append(f'<g transform="translate(0.8 -0.4)">')
    p.append(f'<path d="{f["inner"]}" fill="{fill}"/>')
    for kind, d in f["extras"]:
        if kind == "leaf": p.append(f'<path d="{d}" fill="{fill}"/>')
        if kind == "ball": p.append(f'<circle cx="{d[0]}" cy="{d[1]}" r="{d[2]*0.5:.2f}" fill="{fill}"/>')
        if kind == "ear": p.append(f'<circle cx="{d[0]}" cy="{d[1]}" r="{d[2]*0.62:.2f}" fill="{fill}"/>')
    p.append('</g>')
    # the face: small, low, and wide apart
    (e1x, e1y, er), (e2x, e2y, _) = f["eyes"]
    p.append(f'<circle cx="{e1x:.2f}" cy="{e1y:.2f}" r="{er}" fill="{INK}"/><circle cx="{e2x:.2f}" cy="{e2y:.2f}" r="{er}" fill="{INK}"/>')
    (m0x, m0y), (m1x, m1y), (m2x, m2y) = f["mouth"]
    p.append(f'<path d="M{m0x:.2f} {m0y:.2f} Q{m1x:.2f} {m1y:.2f} {m2x:.2f} {m2y:.2f}" fill="none" stroke="{INK}" stroke-width="3.8" stroke-linecap="round"/>')
    p.append('</g></svg>')
    return "".join(p)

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
