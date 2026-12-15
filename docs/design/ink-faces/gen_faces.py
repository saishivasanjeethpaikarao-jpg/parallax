import math, json

INK = "#171717"

def catmull(pts, closed=True):
    """Closed Catmull-Rom through points, emitted as cubic Beziers with fixed numbers."""
    n = len(pts)
    def p(i): return pts[i % n]
    d = f"M{pts[0][0]:.2f} {pts[0][1]:.2f}"
    for i in range(n):
        p0, p1, p2, p3 = p(i-1), p(i), p(i+1), p(i+2)
        c1 = (p1[0] + (p2[0]-p0[0])/6, p1[1] + (p2[1]-p0[1])/6)
        c2 = (p2[0] - (p3[0]-p1[0])/6, p2[1] - (p3[1]-p1[1])/6)
        d += f"C{c1[0]:.2f} {c1[1]:.2f} {c2[0]:.2f} {c2[1]:.2f} {p2[0]:.2f} {p2[1]:.2f}"
    return d + "Z"

def ring(cx, cy, r, n, wob, phase=0.0, squash=(1.0, 1.0)):
    """n points round a centre; `wob` is a list of fixed (harmonic, amplitude) pairs, so the lumps never move."""
    pts = []
    for i in range(n):
        a = 2*math.pi*i/n
        rr = r
        for k, amp in wob:
            rr += amp*math.sin(k*a + phase*k)
        pts.append((cx + rr*squash[0]*math.cos(a), cy + rr*squash[1]*math.sin(a)))
    return pts

def scallop(cx, cy, r, lobes, depth, squash=(1.0,1.0)):
    pts = []
    n = lobes*4
    for i in range(n):
        a = 2*math.pi*i/n
        rr = r + (depth if i % 4 == 0 else (depth*0.15 if i % 2 == 0 else -depth*0.35))
        pts.append((cx + rr*squash[0]*math.cos(a), cy + rr*squash[1]*math.sin(a)))
    return pts

def scaled(pts, cx, cy, s, dx=0.0, dy=0.0):
    return [(cx + (x-cx)*s + dx, cy + (y-cy)*s + dy) for x, y in pts]

# ---- the eight, each a silhouette with its own fixed wobble ----
shapes = {}

shapes["sprout"] = dict(
    colour="#1E6F70", body=ring(50, 58, 27, 16, [(3, 2.1), (5, 1.3), (7, 0.6)], 0.4, (1.02, 0.98)),
    extras=[("leaf", [(39.0, 30.5), (30.0, 24.0), (27.5, 15.0), (36.5, 14.5), (41.5, 22.0)]),
            ("leaf", [(51.5, 30.0), (57.0, 19.5), (66.0, 16.5), (66.0, 24.5), (58.0, 30.5)]),
            ("stem", [(48.0, 32.0), (50.0, 25.0)])])
shapes["cloud"] = dict(
    colour="#E7B04A", body=[(26,64),(22,54),(27,44),(37,41),(42,32),(53,31),(61,37),(72,40),(78,50),(74,61),(63,66),(44,68)],
    extras=[])
shapes["ghost"] = dict(
    colour="#93BEEA", body=[(28,34),(35,24),(50,21),(65,24),(72,34),(73,58),(71,64),(66,62),(62,67),(56,64),(50,67),(44,64),(38,67),(33,62),(28,64),(27,58)],
    extras=[])
shapes["square"] = dict(
    colour="#6E7C86", body=[(30,30),(50,27),(70,30),(74,38),(74,68),(70,76),(50,79),(30,76),(26,68),(26,38)],
    extras=[("stem", [(50.5, 28.0), (53.0, 16.0)]), ("ball", (55.5, 13.5, 4.2))])
shapes["pebble"] = dict(
    colour="#6C8A4E", body=[(30,38),(42,31),(58,31),(70,38),(76,52),(74,64),(62,72),(44,73),(31,66),(25,53)],
    extras=[])
shapes["flower"] = dict(
    colour="#C9622F", body=ring(50, 52, 23, 30, [(6, 2.6), (2, 0.7)], 0.3, (1.0, 1.0)), extras=[])
shapes["oval"] = dict(
    colour="#C98A93", body=ring(50, 52, 26, 16, [(2, 1.5), (3, 1.0), (5, 0.5)], 1.1, (0.84, 1.16)),
    extras=[])
shapes["bear"] = dict(
    colour="#F3E7CE", body=ring(50, 58, 25, 16, [(3, 1.9), (4, 1.1), (7, 0.5)], 0.7, (1.04, 1.0)),
    extras=[("ear", (33.5, 33.0, 8.2)), ("ear", (66.5, 33.0, 8.2))])

EYES = [(43.2, 55.4, 3.6), (56.8, 55.4, 3.6)]
MOUTH = "M46.6 62.2 C48.2 64.8 51.8 64.8 53.4 62.2"

def body_paths(pts):
    outer = catmull(pts)
    # the inner edge is not a copy: it wobbles on its own harmonics, so the ink band swells and thins the way a pen does
    cx = sum(x for x, _ in pts)/len(pts); cy = sum(y for _, y in pts)/len(pts)
    inner_pts = []
    n = len(pts)
    for i, (x, y) in enumerate(pts):
        dx, dy = x-cx, y-cy
        a = math.atan2(dy, dx)
        k = 0.865 + 0.022*math.sin(3*a + 0.9) + 0.014*math.sin(5*a + 2.1) + 0.008*math.sin(7*a + 4.0)
        inner_pts.append((cx + dx*k + 0.6, cy + dy*k - 0.4))
    return outer, catmull(inner_pts)

EYE_PTS = [(37.0, 49.0, 3.5), (64.0, 49.0, 3.5)]
MOUTH_PTS = [(44.0, 61.0), (50.0, 66.0), (56.0, 61.0)]
INSET = 4.0

def fit(points, extras):
    """Scale and centre so the whole drawing, ink included, sits INSET from the edge of the 100 grid. A face fills its
    box: the inset only keeps the stroke's outer half from being clipped."""
    xs, ys = [], []
    for x, y in points: xs.append(x); ys.append(y)
    for kind, d in extras:
        if kind in ("leaf", "stem"):
            for x, y in d: xs.append(x); ys.append(y)
        elif kind == "ball":
            xs += [d[0]-d[2], d[0]+d[2]]; ys += [d[1]-d[2], d[1]+d[2]]
        elif kind == "ear":
            xs += [d[0]-d[2], d[0]+d[2]]; ys += [d[1]-d[2], d[1]+d[2]]
    for x, y, r in EYE_PTS: xs += [x-r, x+r]; ys += [y-r, y+r]
    for x, y in MOUTH_PTS: xs.append(x); ys.append(y)
    # the stroke reaches 3.25 units past the silhouette, so the shape itself stops at INSET + 3.25
    pad = INSET + 3.25
    x0, x1, y0, y1 = min(xs), max(xs), min(ys), max(ys)
    scale = min((100 - 2*pad) / (x1 - x0), (100 - 2*pad) / (y1 - y0))
    ox = 50 - scale * (x0 + x1) / 2
    oy = 50 - scale * (y0 + y1) / 2
    T = lambda x, y: (x*scale + ox, y*scale + oy)
    pts = [T(x, y) for x, y in points]
    new_extras = []
    for kind, d in extras:
        if kind in ("leaf", "stem"): new_extras.append((kind, [T(x, y) for x, y in d]))
        elif kind == "ball": new_extras.append((kind, (T(d[0], d[1])[0], T(d[0], d[1])[1], d[2]*scale)))
        elif kind == "ear": new_extras.append((kind, (T(d[0], d[1])[0], T(d[0], d[1])[1], d[2]*scale)))
    # the face stays small in absolute terms: the eyes do not grow with the silhouette
    eyes = [(T(x, y)[0], T(x, y)[1], 3.5) for x, y, r in EYE_PTS]
    mouth = [T(x, y) for x, y in MOUTH_PTS]
    return pts, new_extras, eyes, mouth

out = {}
for name, s in shapes.items():
    pts, extras, eyes, mouth = fit(s["body"], s["extras"])
    outer, inner = body_paths(pts)
    out[name] = dict(colour=s["colour"], outer=outer, inner=inner, eyes=eyes, mouth=mouth,
                     extras=[(k, (catmull(v) if isinstance(v, list) and len(v) > 2 and not isinstance(v[0], (int, float)) else v)) for k, v in extras])
json.dump(out, open("/tmp/faces.json", "w"), indent=1)
print({k: round(v["eyes"][0][2], 2) for k, v in out.items()})
