"""NX-3.4 · surroundings of variant E as DATA (starts from the rules of variant D, scripts/lab-d/build_site.py): python3 scripts/lab-e/build_site.py
new: skyline and heights read on photo 9, forecourt cut at the real walls, no tree where the photographs show none, calmer traffic
in : outputs/v4-source/osm-2km-compact.json (OpenStreetMap, ODbL) + positions read on the calibrated photos 9 and 11 rectified to the ground plane (docs/nx3-4/AMBIENTE.md: which item comes from where)
out: public/lab-e/site.json (footprints, roads, trees, lamps, cars) + public/lab-e/site-mask.webp (R distance from asphalt, G distance from concrete / paving, B greenness; 1 m per pixel, distances are ±8 m)
Axes: x north, z east, metres from the centre of the pitch."""
import json, math, random, re, sys, os
import numpy as np
from PIL import Image, ImageFilter
H = os.path.dirname(os.path.abspath(__file__)); OUT = H + '/../../public/lab-e/'; osm = json.load(open(H + '/../../../v4-source/osm-2km-compact.json')); a = math.radians(10); random.seed(1905)
T = lambda p: (-math.sin(a) * p[0] + math.cos(a) * p[1] - 7.4, math.cos(a) * p[0] + math.sin(a) * p[1] + 17.9)
HALF, N = 512, 1024; g = (np.arange(N) + .5) / N * 2 * HALF - HALF; Z, X = np.meshgrid(g, g)      # row = x, column = z
def win(pts, m): xs = [p[0] for p in pts]; zs = [p[1] for p in pts]; f = lambda v: int(np.clip((v + HALF) / (2 * HALF) * N, 0, N)); return slice(f(min(xs) - m), f(max(xs) + m) + 1), slice(f(min(zs) - m), f(max(zs) + m) + 1)
def segd(A, B, x, z): dx, dz = B[0] - A[0], B[1] - A[1]; L = dx * dx + dz * dz or 1e-9; t = np.clip(((x - A[0]) * dx + (z - A[1]) * dz) / L, 0, 1); return np.hypot(x - A[0] - t * dx, z - A[1] - t * dz)
road = np.full((N, N), 99., np.float32); pave = road.copy()
def line(F, pts, w):
    for A, B in zip(pts, pts[1:]): s = win([A, B], w + 9); 
    for A, B in zip(pts, pts[1:]):
        s = win([A, B], w + 9)
        if X[s].size: F[s] = np.minimum(F[s], segd(A, B, X[s], Z[s]) - w)
def poly(F, pts, grow=0):
    s = win(pts, 9 + grow); x, z = X[s], Z[s]
    if not x.size: return
    d = np.full(x.shape, 99.); ins = np.zeros(x.shape, bool)
    for A, B in zip(pts, pts[1:] + pts[:1]):
        if A == B: continue
        d = np.minimum(d, segd(A, B, x, z)); c = (A[1] > z) != (B[1] > z); ins ^= c & (x < (B[0] - A[0]) * (z - A[1]) / ((B[1] - A[1]) or 1e-9) + A[0])
    F[s] = np.minimum(F[s], np.where(ins, -d, d) - grow)
inside = lambda p, q: sum(((A[1] > p[1]) != (B[1] > p[1])) and p[0] < (B[0] - A[0]) * (p[1] - A[1]) / ((B[1] - A[1]) or 1e-9) + A[0] for A, B in zip(q, q[1:] + q[:1])) % 2 == 1
W = dict(secondary=5.0, tertiary=4.0, unclassified=3.5, residential=3.5, living_street=3, service=2.4, busway=3.5)
near = lambda pts: min(math.hypot(*p) for p in pts)
roads = []; heights = {}
hf = H + '/../lab-d/heights.json'; heights = json.load(open(hf)) if os.path.exists(hf) else {}
for w in osm:
    k = w['tags']; pts = [T(p) for p in w['points']]
    if min(max(abs(p[0]), abs(p[1])) for p in pts) > 700: continue
    if 'highway' in k:
        if any(abs(q[0] - 82.7) < .2 and abs(q[1] + 108.9) < .2 for q in pts) and any(abs(q[0] + 108.6) < .2 for q in pts): i = [abs(q[0] + 108.6) < .2 for q in pts].index(True); m_ = [(-80, -92), (-50, -98.0), (-20, -100.6), (20, -104.3)]; fw = pts[min(i + 1, len(pts) - 1)][0] > pts[i][0]; pts = pts[:i + 1] + m_ + pts[i + 1:] if fw else pts[:i] + m_[::-1] + pts[i:]      # MEASURED photo 9: near kerb about z −97, far fence about z −103.5
        c = k['highway']
        if c in W: line(road, pts, W[c]); roads.append((c, pts))
        elif c in ('footway', 'pedestrian', 'path', 'cycleway', 'steps') and near(pts) > 112: line(pave, pts, 1.2)
    elif k.get('amenity') == 'parking': poly(road, pts)
# ── stadium precinct: concrete slabs all round (photo 9), service lane west, big pale yard east of the road (photo 9)
poly(pave, [(-60, -87.2), (-22, -87.2), (-22, -95), (24, -95), (24, -90), (60, -86), (100, -78), (108, -60), (108, 58), (76, 78), (-80, 78), (-102.5, 60), (-102, -8), (-104, -30), (-108, -48), (-100, -66), (-78, -80)]); poly(pave, [(28, 205), (-14, 205), (-96, 203), (-98, 330), (40, 330)])
campoB = [(-93, 80), (18, 80), (18, 154), (-93, 154)]
# ── buildings
B = []; SKIP = {397709745, 397709746, 397709747, 397712072, 397710646, 397711074, 397711299, 397711571, 397711114, 397710948, 397711234, 397711733, 397711824, 397710590, 397710809, 397709778}
for w in osm:
    k = w['tags']
    if 'building' not in k or w['id'] in SKIP or k['building'] in ('roof', 'shed', 'grandstand', 'construction'): continue
    p = [T(q) for q in w['points']]; p = p[:-1] if p[0] == p[-1] or math.dist(p[0], p[-1]) < .05 else p; cx = sum(q[0] for q in p) / len(p); cz = sum(q[1] for q in p) / len(p); d = math.hypot(cx, cz)
    if w['id'] in (397710418, 397710551, 397709858): continue
    if d > 1250 or any(abs(q[0]) < 101 and abs(q[1]) < 74 for q in p) or any(inside(q, campoB) for q in p): continue
    A = abs(sum(u[0] * v[1] - v[0] * u[1] for u, v in zip(p, p[1:] + p[:1]))) / 2
    if A < (45 if d < 250 else 130 if d < 350 else 400 if d < 640 else 800): continue      # radical simplification (NX-3.4): beyond 350 m from the centre only the large real footprints stay
    h = heights.get(str(w['id'])) or (6.5 if A < 150 else 9.6 if A < 260 else random.choice([12.8, 16, 19])); r = random.random(); hip = 0
    if w['id'] == 397710161: st, h, tint = 6, 3.9, (.30, .66, .72)                                                     # low turquoise building: colour and height from photo 11
    elif cx > 55 and -40 < cz < 235 and d < 290: st, h, tint = 0, (14.0 if A > 230 else 5.5), (1, .985, .96)                # white four-storey blocks (photos 1, 2, 6)
    elif cx > -40 and cz > 235: st, tint = 1, (1.0, .98, .95) if r < .7 else (1.02, 1.08, 1.05)                             # pink group (photo 9)
    elif cx < -140 and cz > -110: st, h, tint, hip = (5 if r < .45 else 1), 13.2, ((.98, 1.0, .92) if r < .45 else (.92, 1.02, .82)), 1   # long blocks with red tiled roofs (photos 11, 12)
    elif cz < -120: st = random.choice([2, 3, 4, 5]) if A > 380 else random.choice([0, 0, 1, 4, 5]); tint = random.choice([(1, 1, 1), (1.0, .96, .88), (.94, .92, .88), (.98, 1, 1.02)]); h = max(h, 19.2) if A > 380 and d > 250 else h   # city side (photo 11)
    else: st = random.choice([0, 0, 2, 4, 5]); tint = random.choice([(1, 1, .97), (1.0, .96, .9), (.93, .92, .9)])
    g_ = random.uniform(.84, 1.04); w_ = random.uniform(-.035, .035); tint = tuple(round(v * g_ * (1 + w_ * q), 3) for v, q in zip(tint, (1, 0, -1)))                # every building a little different
    if d > 350:                                                                                                           # far prisms: collinear and very short sides dropped
        q_ = [q for i, q in enumerate(p) if math.dist(q, p[i - 1]) > 3.5]; p = q_ if len(q_) > 3 else p
    B.append(dict(p=[[round(q[0], 1), round(q[1], 1)] for q in p], h=round(h, 1), s=st, t=tint, d=round(d), hip=hip)); poly(pave, p, 2.2)
# ── skyline north-east, behind the stadium in the main view. Position, width and height MEASURED on photo 9 (flat ground assumed: exact from the main camera, within some tens of metres in plan); depth ESTIMATED. [name, x, z, width, depth, height, facade, tint, yaw°]
SKY = [('white tower', 610, 215, 40, 20, 76, 2, (1, 1, 1), 0), ('red and white', 878, 419, 42, 20, 69, 3, (1, 1, 1), 8), ('pink and dark', 896, 497, 46, 22, 72, 3, (1.0, .86, .84), 4), ('pink', 973, 610, 38, 24, 69, 1, (.92, .86, .84), 6),
    ('slab grey', 626, 268, 30, 13, 32, 4, (.95, .97, 1.0), 0), ('slab yellow', 602, 289, 34, 13, 33, 5, (1.12, 1.06, .90), 0), ('slab white', 572, 323, 66, 13, 37, 0, (1, 1, 1), 0), ('slab brown', 560, 388, 58, 13, 39, 4, (.92, .90, .87), 0), ('grey tower', 853, 747, 70, 24, 72, 2, (.84, .87, .93), 10), ('twin A', 1043, 1036, 34, 20, 70, 2, (1, 1, 1), 10), ('twin B', 1002, 1061, 34, 20, 70, 2, (1, 1, 1), 10), ('dark block', 982, 976, 38, 18, 40, 4, (.80, .80, .84), 10), ('brown tower', 952, 1144, 40, 32, 81, 1, (.80, .80, .82), 20),
    ('white slab', 541, 482, 48, 14, 42, 0, (.98, .99, 1), 14), ('grey slab', 520, 532, 56, 14, 48, 4, (.95, .96, .98), 26), ('far left tower', 1632, 675, 80, 26, 77, 3, (.96, .84, .86), 0), ('low left', 1225, 425, 40, 16, 39, 4, (.98, 1, 1.02), 0)]
view = math.degrees(math.atan2(323 + 181, 572 + 129))
def isin(p, q): return inside(p, q)
SKYP = []
for name, x, z, w, dp, h, st, tint, yaw in SKY:
    an = math.radians(view + 90 + yaw); ux, uz = math.cos(an), math.sin(an); P = [(x + ux * i * w / 2 - uz * j * dp / 2, z + uz * i * w / 2 + ux * j * dp / 2) for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))]; SKYP.append((x, z, max(w, dp) / 2 + 6)); 
    B.append(dict(p=[[round(q[0], 1), round(q[1], 1)] for q in P], h=float(h), s=st, t=tint, d=round(math.hypot(x, z)), hip=0, sky=1))
FAR = [b for b in B if b.get('sky') and b['d'] > 1250]; B = [b for b in B if b not in FAR]                                     # farther than the 3D ground: drawn in the horizon picture, on its own ground (scripts/lab-e/horizon.py)
B = [b for b in B if b.get('sky') or not any(math.hypot(sum(q[0] for q in b['p']) / len(b['p']) - x, sum(q[1] for q in b['p']) / len(b['p']) - z) < r for x, z, r in SKYP)]
OUT_ = {397710418, 397710551, 397709858}                                                                              # footprints of the same slabs in OpenStreetMap: replaced by the measured ones
# low white building by the south wall: MEASURED photos 9 and 11
B.append(dict(p=[[-100.4, 48.6], [-108.6, 52.8], [-108.2, 63.0], [-100.2, 57.6]], h=3.7, s=6, t=(.90, .89, .86), d=115, hip=0))
polys = [b['p'] for b in B]
# ── greenness: irrigated gardens near blocks, dry fields elsewhere (photos 1 and 9: ochre soil, dark patches of scrub)
rng = np.random.default_rng(7); n = np.zeros((N, N))
for s, w in ((8, .5), (24, .3), (70, .2)): q = Image.fromarray(rng.random((max(2, s), max(2, s))).astype(np.float32)).resize((N, N), Image.BICUBIC); n += w * np.asarray(q)
green = np.clip((n - .47) * 2.2, 0, 1) * .55
bd = np.full((N, N), 99., np.float32); [poly(bd, p) for p in polys]; green = np.clip(green + .35 * np.clip(1 - bd / 14, 0, 1), 0, 1)
enc = lambda F: np.clip((F + 8) / 16 * 255, 0, 255).round().astype(np.uint8)
X, Z = np.mgrid[0:N, 0:N] - N / 2 + 0.5; near_sw = (X > -128) & (X < -60) & (Z > -128) & (Z < -60); pave = pave   # the forecourt stops before the junction (photo 9); done here so that the parking places, already in the baked light, do not move
Image.fromarray(np.dstack([enc(road), enc(pave), ((green * 255).astype(np.uint8) // 8) * 8])).save(OUT + 'site-mask.webp', lossless=True, quality=100, method=6)
at = lambda F, x, z: float(F[min(N - 1, max(0, int((x + HALF) / (2 * HALF) * N))), min(N - 1, max(0, int((z + HALF) / (2 * HALF) * N)))])
# ── trees [species, x, z, height, seed]; species: 0 Aleppo pine 1 stone pine 2 cypress 3 olive 4 round street tree 5 oleander / shrub
trees = []; empty = lambda x, z: (-128 < x < 60 and 160 < z < 340) or (-60 < x < 160 and -240 < z < -118) or (150 < x < 480 and 60 < z < 300 and (x * 7.1 + z * 3.3) % 10 > 2.2)
free = lambda x, z, m=2.0: not empty(x, z) and at(road, x, z) > m * .6 and at(bd, x, z) > m and not (abs(x) < 112 and -106 < z < 82) and not (-96 < x < 21 and 78 < z < 157) and all((x - t[1]) ** 2 + (z - t[2]) ** 2 > (m * 1.1) ** 2 for t in trees)
def tree(s, x, z, h, force=False):
    if force or free(x, z): trees.append([s, round(x, 1), round(z, 1), round(h, 1), random.randrange(97)])
for x, z, h in [(-128, -8, 5.5), (-131, 2, 6), (-131, 11, 6.5), (-129, 21, 10), (-131, 32, 6), (-132, 41, 5.5), (-132, 50, 6.2), (-135, 62, 6), (-138, 72, 5), (-141, 82, 5.6)]: tree(4, x, z, h, True)      # MEASURED photo 11 / photo 9: central reservation of the south road
for x in [5, -3, -12, -20, -38, -53, -62, -70, -80, -86, -100, -113, -124, -132, -150]: tree(4, x + random.uniform(-.6, .6), 188 + random.uniform(-1, 1), random.uniform(4.2, 6), True)                    # MEASURED photo 9: row along the east road
S = json.load(open(H + '/../../src/vegetation-v10-sites.json'))
for x, z, h, *_ in S['pine']: tree(0, x, z, h, True)                                                                                                                                                 # photo 2 / 3: pines between the white blocks and the stadium
for x, z, h, *_ in S['cypress']: tree(2, x, z, h, True)
for x, z, h in [(172, 30, 9.6), (179.5, 37, 12.4), (188, 43, 10.8), (166, 38.5, 7.6), (194, 51, 12), (158, 128, 10), (168, 134, 11), (176, 142, 12), (150, 140, 9), (188, 150, 10), (128, 66, 11), (134, 74, 10), (121, 58, 9)]: tree(0 if h > 9.5 else 1, x, z, h)   # photo 9: groups between blocks (position within about 5 m)
for x, z, h in [(-72, 74, 7.5), (118, -62, 7), (124, -48, 8), (130, -80, 9), (108, -118, 8.5), (92, -121, 7.5)]: tree(4, x, z, h, True)                                                                      # photo 11: single tree by Campo B; photo 9: left edge
for c, pts in roads:                                                                                                                                                                                # street trees: TYPICAL, not measured
    if c not in ('secondary', 'tertiary', 'residential'): continue
    for A, Q in zip(pts, pts[1:]):
        L = math.dist(A, Q); k = int(L // 11)
        for i in range(k):
            if random.random() > (.62 if c == 'secondary' else .34): continue
            t = (i + random.uniform(.15, .85)) / k; ox, oz = -(Q[1] - A[1]) / L, (Q[0] - A[0]) / L; s = random.choice([-1, 1]); x = A[0] + (Q[0] - A[0]) * t + ox * s * (W[c] + random.uniform(1.8, 3.6)); z = A[1] + (Q[1] - A[1]) * t + oz * s * (W[c] + 2.2)
            if math.hypot(x, z) < 520: tree(random.choice([4, 4, 4, 1, 0]) if c == 'secondary' else random.choice([4, 4, 0, 3, 5]), x, z, random.triangular(3.8, 8.5, 5.4))
for p in polys:                                                                                                                                                                                     # gardens around blocks
    for _ in range(3): q = random.choice(p); an = random.random() * 6.28; r = random.uniform(5, 13); x, z = q[0] + math.cos(an) * r, q[1] + math.sin(an) * r; (math.hypot(x, z) < 480) and tree(random.choice([0, 1, 1, 3, 5, 4]), x, z, random.uniform(5, 11))
for _ in range(2600):                                                                                                                                                                               # olives and scrub in the fields where the mask is green
    x, z = random.uniform(-430, 430), random.uniform(-430, 430)
    if at(green, x, z) > .42 and at(pave, x, z) > 3 and random.random() < .22: tree(random.choice([5, 5, 5, 3, 0]), x, z, random.uniform(1.4, 3.4))
for i, t in enumerate(trees):
    if t[0] == 5: t[3] = min(t[3], 3.2)
# ── wooded strip between the blocks and the Mar Piccolo (seen on photo 9; single positions ESTIMATED) and scattered trees beside the far blocks: they stand on the 3D ground, which ends at 1400 m
BELT = [(700, 500), (1500, 200), (2700, 900), (2300, 2400), (1600, 2800), (1200, 1900)]; bpoly = lambda x, z: min((segd(A, Q, np.float64(x), np.float64(z)) for b in polys if abs(b[0][0] - x) < 90 and abs(b[0][1] - z) < 90 for A, Q in zip(b, b[1:] + b[:1])), default=99.); allroads = [(W[c], q) for c, q in roads]
far_ok = lambda x, z: math.hypot(x, z) < 1230 and bpoly(x, z) > 5 and not any(inside((x, z), b) for b in polys if abs(b[0][0] - x) < 90 and abs(b[0][1] - z) < 90) and all(segd(A, Q, np.float64(x), np.float64(z)) > w_ + 2.5 for w_, q in allroads for A, Q in zip(q, q[1:]))
n0 = len(trees); k = 0
while k < 330:
    x, z = random.uniform(560, 1230), random.uniform(180, 1000)
    if math.hypot(x, z) > 1230: continue
    k += 1
    if inside((x, z), BELT) and far_ok(x, z): trees.append([random.choice([0, 0, 1, 4]), round(x, 1), round(z, 1), round(random.triangular(4.5, 10, 7), 1), random.randrange(97)])
for b in polys[:]:
    if not 480 < math.hypot(*b[0]) < 1230: continue
    for _ in range(2):
        q = random.choice(b); an = random.random() * 6.28; r = random.uniform(8, 24); x, z = q[0] + math.cos(an) * r, q[1] + math.sin(an) * r
        if random.random() < .75 and far_ok(x, z): trees.append([random.choice([4, 4, 1, 0]), round(x, 1), round(z, 1), round(random.triangular(4.5, 9.5, 6.5), 1), random.randrange(97)])
print('alberi lontani', len(trees) - n0)
# ── lamps: west row (photo 9: two measured, spacing continued), then 28 m spacing on the main roads within 300 m
lamps = [[x, z, 8.5] for x, z in [(11.4, -103), (-12, -103), (-37.9, -95.9), (34, -103), (57, -102.6), (80, -102), (-62, -102.6), (-86, -102)]]
for c, pts in roads:
    if c not in ('secondary', 'tertiary') and not (c == 'residential' and near(pts) < 230): continue
    acc = 9.
    for A, Q in zip(pts, pts[1:]):
        L = math.dist(A, Q)
        while acc < L:
            t = acc / L; x = A[0] + (Q[0] - A[0]) * t - (Q[1] - A[1]) / L * (W[c] + .7); z = A[1] + (Q[1] - A[1]) * t + (Q[0] - A[0]) / L * (W[c] + .7); acc += 28
            if math.hypot(x, z) < 330 and at(road, x, z) > .2 and not (abs(x) < 112 and abs(z) < 84) and all(math.hypot(x - l[0], z - l[1]) > 15 for l in lamps): lamps.append([round(x, 1), round(z, 1), 9])
        acc -= L
# ── cars [x, z, yaw, colour]: kerbside, and rows in the mapped car parks within 300 m
cars = []
def car(x, z, y): (all((x - c[0]) ** 2 + (z - c[1]) ** 2 > 7.5 for c in cars) and not (abs(x) < 104 and abs(z) < 78)) and cars.append([round(x, 1), round(z, 1), round(y + random.uniform(-.03, .03), 2), random.choice([0, 0, 0, 0, 1, 1, 1, 2, 2, 3, 3, 4, 4, 5, 6])])
for c, pts in roads:
    if c not in ('residential', 'tertiary', 'service'): continue
    for A, Q in zip(pts, pts[1:]):
        L = math.dist(A, Q); 
        for i in range(int(L // 5.6)):
            if random.random() > .17: continue
            t = (i + .5) * 5.6 / L; s = random.choice([-1, 1]); off = W[c] - 1.05; x = A[0] + (Q[0] - A[0]) * t - (Q[1] - A[1]) / L * off * s; z = A[1] + (Q[1] - A[1]) * t + (Q[0] - A[0]) / L * off * s
            if 112 < math.hypot(x, z) < 300 and not (x < 112 and -112 < z < -76): car(x, z, math.atan2(Q[0] - A[0], Q[1] - A[1]))
for w in osm:
    if w['tags'].get('amenity') != 'parking': continue
    p = [T(q) for q in w['points']]
    if near(p) > 260: continue
    i0 = max(range(len(p) - 1), key=lambda i: math.dist(p[i], p[i + 1])); A, Q = p[i0], p[i0 + 1]; L = math.dist(A, Q); ux, uz = (Q[0] - A[0]) / L, (Q[1] - A[1]) / L
    for r in range(-12, 13):
        for i in range(int(L // 2.6)):
            s = i * 2.6 + 1.3; v = r * 8.2 + 3.2; x, z = A[0] + ux * s - uz * v, A[1] + uz * s + ux * v
            if inside((x, z), p) and inside((x + uz * 2, z - ux * 2), p) and random.random() < .2 and math.hypot(x, z) < 330: car(x, z, math.atan2(-uz, ux))
B.sort(key=lambda b: max(math.hypot(*q) for q in b['p'])); trees.sort(key=lambda t: math.hypot(t[1], t[2]))          # nearest first: context E2 draws only the first part of the same list
mark = [[[round(q[0], 1), round(q[1], 1)] for q in pts] + [W[c]] for c, pts in roads if near(pts) < 330 and c in ('secondary', 'tertiary', 'residential')]
json.dump(dict(credit='© OpenStreetMap contributors, ODbL', half=HALF, buildings=B, far=FAR, trees=trees, near=[sum(max(math.hypot(*q) for q in b['p']) < 445 for b in B), sum(math.hypot(t[1], t[2]) < 440 for t in trees)], lamps=lamps, cars=cars, roads=mark), open(OUT + 'site.json', 'w'), separators=(',', ':'))
print('edifici', len(B), 'alberi', len(trees), 'lampioni', len(lamps), 'auto', len(cars), 'strade', len(mark), '| site.json', os.path.getsize(OUT + 'site.json') // 1024, 'KB | mask', os.path.getsize(OUT + 'site-mask.webp') // 1024, 'KB')
