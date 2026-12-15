import re, pathlib
eight = pathlib.Path("/tmp/eight.html").read_text()
# pull the eight 96px svgs out of the sheet, in order
svgs = re.findall(r'<svg width="96".*?</svg>', eight, re.S)
assert len(svgs) >= 8, len(svgs)
mine = "".join('<div class="cell">' + s.replace('width="96" height="96"', 'width="178" height="178"') + "</div>" for s in svgs[:8])
html = f'''<!doctype html><html><head><meta charset="utf-8"><style>
 body{{margin:0;background:#FBF7EE;font-family:-apple-system,"Segoe UI",Inter,Helvetica,Arial,sans-serif;color:#171717}}
 .sheet{{padding:26px 30px 30px;width:1536px}}
 h1{{font-size:17px;font-weight:600;margin:0 0 3px}}
 p.sub{{margin:0 0 18px;font-size:12px;color:#5d6a70}}
 .lbl{{font-size:11.5px;font-weight:600;color:#3d4b53;margin:14px 0 6px;letter-spacing:.02em}}
 .ref{{width:1536px;height:190px;overflow:hidden;border-radius:10px;background:#FBF3E4}}
 .ref img{{width:1536px;display:block;margin-top:-18px}}
 .row{{display:grid;grid-template-columns:repeat(8,1fr);gap:0}}
 .cell{{display:flex;align-items:center;justify-content:center}}
</style></head><body><div class="sheet">
<h1>Ours beside his reference, same size</h1>
<p class="sub">Top: the eight from the reference. Bottom: ours, same cell width. If a stranger cannot tell which row is which, it is not done.</p>
<div class="lbl">REFERENCE</div>
<div class="ref"><img src="file:///downloads/51069-73300f78-d783697b.jpg"></div>
<div class="lbl">OURS</div>
<div class="row">{mine}</div>
</div></body></html>'''
pathlib.Path("/tmp/compare.html").write_text(html)
print("ok")
