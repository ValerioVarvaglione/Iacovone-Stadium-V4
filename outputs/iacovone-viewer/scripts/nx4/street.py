"""NX-4.2 · Streets round the stadium as DATA, from OpenStreetMap (ODbL): python3 scripts/nx4/street.py
out: public/nx4/street.json  kerbs with rounded corners, pavements, road paint, parking bays, cars, street furniture, things on the roofs
     public/nx4/site-mask-2.webp / .avif  the ground mask of NX-3.4 with the asphalt redrawn on the same kerb line (R), concrete (G) and greenness (B) as they were
WHERE things are: roads, parking places, buildings = OpenStreetMap; walls and fences = measured (site-e.js). HOW they are furnished (which car, which bin, which sign) = ESTIMATED with the rules written below, never a survey.
Nothing here enters the baked light or the bowl: seats, stands and stadium are not touched. Axes: x north, z east, metres."""
import json, math, os, random, subprocess
import numpy as np
from PIL import Image
H = os.path.dirname(os.path.abspath(__file__)); PUB = H + '/../../public/'; osm = json.load(open(H + '/../../../v4-source/osm-2km-compact.json')); site = json.load(open(PUB + 'lab-e/site.json')); R_ = random.Random(1927); a = math.radians(10)
T = lambda p: (-math.sin(a) * p[0] + math.cos(a) * p[1] - 7.4, math.cos(a) * p[0] + math.sin(a) * p[1] + 17.9)
W = dict(secondary=5.0, tertiary=4.0, unclassified=3.5, residential=3.5, living_street=3, service=2.4, busway=3.5); LIM, STEP = 352, .5; N = int(LIM * 2 / STEP); g = (np.arange(N) + .5) * STEP - LIM; Z, X = np.meshgrid(g, g)   # row = x, column = z
def segd(A, B, x, z): dx, dz = B[0] - A[0], B[1] - A[1]; L = dx * dx + dz * dz or 1e-9; t = np.clip(((x - A[0]) * dx + (z - A[1]) * dz) / L, 0, 1); return np.hypot(x - A[0] - t * dx, z - A[1] - t * dz)
idx = lambda v: int(np.clip((v + LIM) / STEP, 0, N))
def win(P, m): xs = [p[0] for p in P]; zs = [p[1] for p in P]; return slice(idx(min(xs) - m), idx(max(xs) + m) + 1), slice(idx(min(zs) - m), idx(max(zs) + m) + 1)
def line(F, P, w):
    for A, B in zip(P, P[1:]):
        s = win([A, B], w + 9)
        if X[s].size: F[s] = np.minimum(F[s], segd(A, B, X[s], Z[s]) - w)
def poly(F, P):
    s = win(P, 9); x, z = X[s], Z[s]
    if not x.size: return
    d = np.full(x.shape, 99.); ins = np.zeros(x.shape, bool)
    for A, B in zip(P, P[1:] + P[:1]):
        if A == B: continue
        d = np.minimum(d, segd(A, B, x, z)); c = (A[1] > z) != (B[1] > z); ins ^= c & (x < (B[0] - A[0]) * (z - A[1]) / ((B[1] - A[1]) or 1e-9) + A[0])
    F[s] = np.minimum(F[s], np.where(ins, -d, d))
inside = lambda p, q: sum(((A[1] > p[1]) != (B[1] > p[1])) and p[0] < (B[0] - A[0]) * (p[1] - A[1]) / ((B[1] - A[1]) or 1e-9) + A[0] for A, B in zip(q, q[1:] + q[:1])) % 2 == 1
near = lambda P: min(math.hypot(*p) for p in P)
road = np.full((N, N), 99.); roads, lots = [], []
for w in osm:
    k = w['tags']; P = [T(p) for p in w['points']]
    if near(P) > 640: continue
    if k.get('highway') in W:                                                                                   # same correction as scripts/lab-e/build_site.py: west road measured on photo 9
        if any(abs(q[0] - 82.7) < .2 and abs(q[1] + 108.9) < .2 for q in P) and any(abs(q[0] + 108.6) < .2 for q in P): i = [abs(q[0] + 108.6) < .2 for q in P].index(True); m_ = [(-80, -92), (-50, -98.0), (-20, -100.6), (20, -104.3)]; P = P[:i + 1] + m_ + P[i + 1:] if P[min(i + 1, len(P) - 1)][0] > P[i][0] else P[:i] + m_[::-1] + P[i:]
        line(road, P, W[k['highway']]); roads.append((k['highway'], P, k.get('oneway') == 'yes'))
    elif k.get('amenity') == 'parking': poly(road, P); lots.append(P[:-1] if P[0] == P[-1] else P)
# ── corners of the kerb at the junctions: radius 2.6 m (closing of the asphalt; every point carries its own distance, so the line is smooth below the size of the grid)
RAD, K = 2.6, 9; D = np.full((N, N), RAD + 1.8); src = np.where((road > RAD) & (road < RAD + 1.6), road - RAD, -99.)
for i in range(-K, K + 1):
    for j in range(-K, K + 1):
        d = math.hypot(i, j) * STEP
        if d > RAD + 1.8: continue
        s = np.roll(src, (i, j), (0, 1)); D = np.minimum(D, np.where(s > -9, d - s, 99.))
S = np.minimum(road, RAD - D); S = np.where(road >= RAD, road, S)
def at(F, x, z):
    u, v = (x + LIM) / STEP - .5, (z + LIM) / STEP - .5; i, j = min(N - 2, max(0, int(u))), min(N - 2, max(0, int(v))); f, h = u - i, v - j
    return float((F[i, j] * (1 - f) + F[i + 1, j] * f) * (1 - h) + (F[i, j + 1] * (1 - f) + F[i + 1, j + 1] * f) * h)
def grad(F, x, z): e = .35; u = at(F, x + e, z) - at(F, x - e, z); v = at(F, x, z + e) - at(F, x, z - e); l = math.hypot(u, v) or 1; return u / l, v / l
# ── walls that a pavement must not cross: buildings (OSM) and the measured walls and fences of src/lab/e/site-e.js
near_b = [b for b in site['buildings'] if near(b['p']) < 380]; bd = np.full((N, N), 99.); [poly(bd, [tuple(q) for q in b['p']]) for b in near_b]
WALL = [[(-129.0, -36.5), (-124.0, -29.5), (-119.6, -17.3), (-115.2, 4.5), (-113.1, 23.3), (-114.4, 45.7), (-121.0, 74.5), (-130.4, 100.5), (-139.5, 122)], [(62, -117.6), (2.5, -111.4)], [(1, -108.6), (-29.3, -103.6), (-52, -101.8)], [(88.5, -98.0), (104.5, -83.5)], [(49.8, -93.6), (57.8, -96.6)], [(24.0, -91.6), (-21.9, -94.4)], [(104.5, -83.5), (111, -72), (112, -40), (98.6, 50)], [(-79, -80.2), (-101, -76), (-117.5, -58), (-129.0, -36.5)], [(-51.8, -86.4), (-58.6, -83.4), (-79, -80.2)]]
wd = np.full((N, N), 99.); [line(wd, P, .15) for P in WALL]; stop = np.minimum(bd, wd)
# ── junctions, crossings, stop lines
node = {}
for c, P, one in roads:
    for i, q in enumerate(P):
        for j in (i - 1, i + 1):
            if 0 <= j < len(P): node.setdefault((round(q[0], 1), round(q[1], 1)), []).append((c, P[j], q, one))
paint, zebra, signs = [], [], []; big = ('secondary', 'tertiary'); r1 = lambda v: round(v, 2)
def cross(x, z, ux, uz, w, c):
    zebra.append((x, z, ux, uz, w, c)); n = int((w * 2 - .7) / 1.0); [paint.append((x + uz * v - ux * 1.5, z - ux * v - uz * 1.5, x + uz * v + ux * 1.5, z - ux * v + uz * 1.5, .5)) for v in (np.arange(n) - (n - 1) / 2)]
for x, z in ((-130, 95), (-142, 85)):                                                                         # MEASURED photo 11: the two crossings of the south road
    d, A, B, c = min((float(segd(A, B, np.float64(x), np.float64(z))), A, B, c) for c, P, _ in roads for A, B in zip(P, P[1:]) if A != B); L = math.dist(A, B); ux, uz = (B[0] - A[0]) / L, (B[1] - A[1]) / L; t = (x - A[0]) * ux + (z - A[1]) * uz; cross(A[0] + ux * t, A[1] + uz * t, ux, uz, W[c], c)
for q, arms in node.items():
    if len(arms) < 3 or math.hypot(*q) > 300 or all(x[0] == 'service' for x in arms): continue
    for c, to, o, one in arms:
        L = math.dist(to, o)
        if c == 'service' or L < 17: continue
        ux, uz = (to[0] - o[0]) / L, (to[1] - o[1]) / L; w = W[c]; s = next((s for s in np.arange(5, 24, .5) if abs(at(S, o[0] + ux * s, o[1] + uz * s) + w) < .25 and at(S, o[0] + ux * s + uz * w, o[1] + uz * s - ux * w) > -.6 and at(S, o[0] + ux * s - uz * w, o[1] + uz * s + ux * w) > -.6), None)
        if s is None: continue
        s += 2.4; x, z = o[0] + ux * s, o[1] + uz * s
        if any(math.hypot(x - v[0], z - v[1]) < 34 for v in zebra) or R_.random() < (.15 if any(x[0] in big for x in arms) else .72) or s + 6 > L: continue
        cross(x, z, ux, uz, w, c)
        x2, z2 = x + ux * 2.7, z + uz * 2.7                                                                    # who arrives keeps to the right: the stop line covers the right half
        paint.append((x2 - uz * .15, z2 + ux * .15, x2 - uz * (w - .3), z2 + ux * (w - .3), .42)); signs.append((x - uz * (w + .55), z + ux * (w + .55), math.atan2(ux, uz), 0)); signs.append((x + uz * (w + .55), z - ux * (w + .55), math.atan2(-ux, -uz), 0))
        if c not in big: signs.append((x2 - uz * (w + .55) + ux * .8, z2 + ux * (w + .55) + uz * .8, math.atan2(ux, uz), 1))
# ── kerb lines: marching squares on the distance field, then thinned
def contour():
    A = S; seg = {}; I, J = np.where((np.minimum(np.minimum(A[:-1, :-1], A[1:, :-1]), np.minimum(A[:-1, 1:], A[1:, 1:])) < 0) & (np.maximum(np.maximum(A[:-1, :-1], A[1:, :-1]), np.maximum(A[:-1, 1:], A[1:, 1:])) >= 0)); E = {}
    for i, j in zip(I.tolist(), J.tolist()):
        c = [(i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1)]; v = [A[p] for p in c]; X_ = []
        for k in range(4):
            p, q, u, w = c[k], c[(k + 1) % 4], v[k], v[(k + 1) % 4]
            if (u < 0) != (w < 0): t = u / (u - w); key = (min(p, q), max(p, q)); E[key] = (g[0] + (p[0] + (q[0] - p[0]) * t) * STEP, g[0] + (p[1] + (q[1] - p[1]) * t) * STEP); X_.append(key)
        for k in range(0, len(X_) - 1, 2): seg.setdefault(X_[k], []).append(X_[k + 1]); seg.setdefault(X_[k + 1], []).append(X_[k])
    out, used = [], set()
    for s in sorted(seg, key=lambda k: len(seg[k])):
        if s in used: continue
        L, cur = [s], s; used.add(s)
        while True:
            n = next((k for k in seg[cur] if k not in used), None)
            if n is None: break
            used.add(n); L.append(n); cur = n
        P = [E[k] for k in L]; closed = len(P) > 3 and s in seg[cur] and len(seg[s]) == 2; out.append((P, closed))
    return out
def thin(P, tol):
    keep = [0, len(P) - 1]; st = [(0, len(P) - 1)]
    while st:
        i, j = st.pop()
        if j - i < 2: continue
        A, B = P[i], P[j]; q = np.array(P[i + 1:j]); d = segd(A, B, q[:, 0], q[:, 1]); k = int(d.argmax())
        if d[k] > tol or math.dist(A, B) > 14: k = k if d[k] > tol else (j - i) // 2 - 1; keep.append(i + 1 + k); st += [(i, i + 1 + k), (i + 1 + k, j)]
    return [P[i] for i in sorted(set(keep))]
hyp = lambda x, z: math.hypot(x, z + 20); cls = lambda x, z: min(((float(segd(A, B, np.float64(x), np.float64(z))) - W[c], c) for c, P, _ in roads for A, B in zip(P, P[1:]) if min(A[0], B[0]) - 12 < x < max(A[0], B[0]) + 12 and min(A[1], B[1]) - 12 < z < max(A[1], B[1]) + 12), default=(9, 'service'))[1]
kerbs = []; total = 0
for P, closed in contour():
    if len(P) < 14: continue
    P = [((A[0] + 2 * B[0] + C[0]) / 4, (A[1] + 2 * B[1] + C[1]) / 4) if 0 < i < len(P) - 1 else B for i, (A, B, C) in enumerate(zip([P[0]] + P[:-1], P, P[1:] + [P[-1]]))]; P = thin(P + ([P[0]] if closed else []), .045); K_ = []
    for x, z in P:
        gx, gz = grad(S, x, z); town = np.clip((hyp(x, z) - 128) / 30, 0, 1); room = min(stop_ for stop_ in (at(stop, x + gx * v, z + gz * v) + v * .3 for v in (.4, 1.0, 1.9))); isl = at(S, x + gx * 2.2, z + gz * 2.2); w = 1.7 if town > .4 else .0
        if isl < 1.9: w = 0                                                                                    # narrow island or median: kerb round the soil, no paving
        w = min(w, max(0, room - .35)); w = 0 if w < .5 else w; h = .13; zb = min((math.hypot(x - v[0], z - v[1]) - v[4] for v in zebra), default=9); h = .025 if zb < 1.7 else .13; K_ += [round(x * 20), round(z * 20), round(gx * 60), round(gz * 60), round(w * 20), round(h * 100)]
    total += len(P); kerbs.append(K_)
    for A, B in zip(P, P[1:]):                                                                                 # edge line of the larger roads, 30 cm from the kerb
        m = ((A[0] + B[0]) / 2, (A[1] + B[1]) / 2)
        if hyp(*m) < 330 and cls(*m) in big and min((math.hypot(m[0] - v[0], m[1] - v[1]) for v in zebra), default=99) > 7: ga, gb = grad(S, *A), grad(S, *B); paint.append((A[0] - ga[0] * .38, A[1] - ga[1] * .38, B[0] - gb[0] * .38, B[1] - gb[1] * .38, .12))
for c, P, one in roads:                                                                                       # centre lines: dashed, continuous near a crossing
    if c not in big + ('residential', 'unclassified') or near(P) > 330 or one: continue
    acc = 0.
    for A, B in zip(P, P[1:]):
        L = math.dist(A, B) or 1; ux, uz = (B[0] - A[0]) / L, (B[1] - A[1]) / L; s = -acc
        while s < L:
            s0, s1 = max(0, s), min(L, s + 3); x, z = A[0] + ux * (s0 + s1) / 2, A[1] + uz * (s0 + s1) / 2; s += 7.5
            if s1 > s0 + .4 and math.hypot(x, z) < 345 and at(S, x, z) > -W[c] - .15 and min((math.hypot(x - v[0], z - v[1]) for v in zebra), default=99) > 5: paint.append((A[0] + ux * s0, A[1] + uz * s0, A[0] + ux * s1, A[1] + uz * s1, .12))
        acc = (acc + L) % 7.5
# ── cars [x, z, heading, kind, colour]. Kinds: 0 small 1 saloon 2 compact suv 3 estate 4 van. Shares of an ordinary Italian street; colours: mostly white, greys, black
KIND = lambda: R_.choices(range(5), (42, 11, 25, 13, 9))[0]; COL = lambda k: R_.choices(range(11), (62, 12, 3, 6, 4, 6, 2, 1, 1, 1, 2) if k == 4 else (25, 17, 15, 14, 9, 7, 6, 2, 2, 2, 1))[0]; LEN = (3.95, 4.62, 4.32, 4.6, 5.0); cars = []
def car(x, z, y, k=None, m=0):
    k = KIND() if k is None else k
    cy, sy = math.cos(y), math.sin(y)
    if any(at(bd, x + u * cy + v * sy, z - u * sy + v * cy) < .6 for u in (-LEN[k] / 2, 0, LEN[k] / 2) for v in (-1, 1)): return   # some lanes of the map run against a wall
    if all((x - c[0]) ** 2 + (z - c[1]) ** 2 > (m or (LEN[k] + LEN[c[3]]) / 2 + .55) ** 2 for c in cars) and not (abs(x) < 108 and abs(z) < 84) and not (x < 112 and -114 < z < -76): cars.append([r1(x), r1(z), round(y + R_.uniform(-.022, .022), 3), k, COL(k)]); return True
head = lambda dx, dz: math.atan2(-dz, dx)                                                                     # rotation about y that takes +x to (dx, dz)
for c, P, one in roads:
    if c not in ('residential', 'tertiary', 'unclassified'): continue
    for A, B in zip(P, P[1:]):
        L = math.dist(A, B); ux, uz = (B[0] - A[0]) / (L or 1), (B[1] - A[1]) / (L or 1)
        for side in (1, -1):                                                                                  # right of the direction A→B is (−uz, ux): x north, z east, seen from above
            s = 3.
            while s < L - 3:
                k = KIND(); off = W[c] - 1.12; x, z = A[0] + ux * s - uz * off * side, A[1] + uz * s + ux * off * side; full = .44 if at(bd, x, z) < 26 else .035; busy = .5 + .5 * math.sin(x * .047 + 1.3) * math.cos(z * .039 + side); s += LEN[k] + R_.uniform(.7, 1.6)
                if 110 < math.hypot(x, z) < 335 and R_.random() < full * (.45 + busy) and abs(at(S, x, z) + 1.12) < .3 and min((math.hypot(x - v[0], z - v[1]) for v in zebra), default=99) > 7.5: d = side if not one else 1; car(x, z, head(ux * d, uz * d), k)
bays = 0; n0 = len(cars)
for P in lots:
    if near(P) > 300: continue
    i0 = max(range(len(P)), key=lambda i: math.dist(P[i], P[(i + 1) % len(P)])); A, B = P[i0], P[(i0 + 1) % len(P)]; L = math.dist(A, B); ux, uz = (B[0] - A[0]) / L, (B[1] - A[1]) / L; vx, vz = -uz, ux
    if not inside(((A[0] + B[0]) / 2 + vx * 2, (A[1] + B[1]) / 2 + vz * 2), P): vx, vz = -vx, -vz
    size = abs(sum(u[0] * v[1] - v[0] * u[1] for u, v in zip(P, P[1:] + P[:1]))) / 2; occ = .17 if size > 6000 else .58; ok = lambda x, z: inside((x, z), P) and at(road, x, z) < -.25; rows = []; v = .5
    while v < 200: rows += [(v, 1), (v + 5 + 6.2, -1)]; v += 16.4                                                  # two rows of bays, an aisle of 6.2 m between them
    for v, face in rows:
        for i in range(-60, 120):
            s = i * 2.5 + .6; f = lambda ds, dv: (A[0] + ux * (s + ds) + vx * (v + dv), A[1] + uz * (s + ds) + vz * (v + dv))
            if not all(ok(*f(ds, dv)) for ds in (.1, 2.4) for dv in (.1, 4.9)): continue
            bays += 1; p, q = f(0, .1), f(0, 5); paint.append((*p, *q, .1))
            if not (ok(*f(2.6, .1)) and ok(*f(2.6, 4.9))): p, q = f(2.5, .1), f(2.5, 5); paint.append((*p, *q, .1))
            if R_.random() < occ * (.6 + .8 * (math.sin(s * .21 + v) > -.2)): x, z = f(1.25 + R_.uniform(-.12, .12), 2.5 + R_.uniform(-.2, .2)); sg = face * R_.choice((1, -1, -1)); car(x, z, head(vx * sg, vz * sg), None, 2.3)
    c_ = P[i0]; signs.append((c_[0], c_[1], R_.random() * 6, 2))
BAYS = cars[n0:]
# ── NX-4.3: the cars above only keep the draws of the furniture as they were. The real ones are placed here, with their own dice.
# along a kerb the free space between two cars is 8 to 25 m, measured from bumper to bumper on the line of the kerb, across bends too; none on a crossing (5 m, art. 158 CdS), near a junction (9 m), on a pavement. 6th number: 0 kerb, 1 kerb close to a junction, 2 parking bay
OLD, C_ = cars, random.Random(4343); cars = []; HALF = (.86, .90, .92, .91, 1.0); lane = []; cross = [q for q, arms in node.items() if len(arms) > 2]
body = lambda x, z, y, k, e=0: [(x + u * math.cos(y) + v * math.sin(y), z - u * math.sin(y) + v * math.cos(y)) for u in (-LEN[k] / 2 - e, 0, LEN[k] / 2 + e) for v in (-HALF[k] - e, HALF[k] + e)]
def look(near_):                                                                                              # type and colour unlike those of the neighbours
    for _ in range(60):
        k = C_.choices(range(5), (42, 11, 25, 13, 9))[0]; c = C_.choices(range(11), (62, 12, 3, 6, 4, 6, 2, 1, 1, 1, 2) if k == 4 else (25, 17, 15, 14, 9, 7, 6, 2, 2, 2, 1))[0]
        if all(k != n[3] and c != n[4] for n in near_): return k, c
    return next((k, c) for k in range(5) for c in range(8) if all(k != n[3] and c != n[4] for n in near_))
rect = lambda x, z, y, k: [(x + a_ * LEN[k] / 2 * math.cos(y) + b_ * HALF[k] * math.sin(y), z - a_ * LEN[k] / 2 * math.sin(y) + b_ * HALF[k] * math.cos(y)) for a_, b_ in ((1, 1), (1, -1), (-1, -1), (-1, 1))]
def apart(P, Q): f = lambda A, B: min(float(segd(B[i], B[(i + 1) % 4], np.float64(p[0]), np.float64(p[1]))) for p in A for i in range(4)); return min(f(P, Q), f(Q, P))
def mates(x, z, y):                                                                                           # cars on the same line of kerb, whichever stretch of road they came from
    o = []
    for c in cars:
        dx, dz = c[0] - x, c[1] - z
        if c[5] == 2 or math.hypot(dx, dz) > 42: continue
        if any(abs(dx * math.cos(w) - dz * math.sin(w)) < 41 and abs(dx * math.sin(w) + dz * math.cos(w)) < 2.7 + abs(dx * math.cos(w) - dz * math.sin(w)) * .125 for w in (y, c[2])) and abs(math.cos(y - c[2])) > .78: o.append(c)
    return o
def gap(x, z, y, k):                                                                                          # smallest free length to a car on the same line of kerb, body to body
    P = rect(x, z, y, k); m = min((apart(P, rect(*c[:4])) for c in mates(x, z, y)), default=99); return 0 if any(c[5] < 2 and math.hypot(x - c[0], z - c[1]) < 6.2 for c in cars) else m
for c, P, one in roads:
    if c not in ('residential', 'tertiary', 'unclassified'): continue
    Q = [0]; [Q.append(Q[-1] + math.dist(A, B)) for A, B in zip(P, P[1:])]
    for side in (1, -1):
        s, last = C_.uniform(3, 14), []
        while s < Q[-1] - 3:
            i = max(j for j in range(len(P) - 1) if Q[j] <= s); A, B = P[i], P[i + 1]; L = math.dist(A, B) or 1; ux, uz = (B[0] - A[0]) / L, (B[1] - A[1]) / L; off = W[c] - 1.12 + C_.uniform(-.06, .06); x, z = A[0] + ux * (s - Q[i]) - uz * off * side, A[1] + uz * (s - Q[i]) + ux * off * side; d = side if not one else 1; y = head(ux * d, uz * d) + C_.uniform(-.022, .022); M_ = sorted(mates(x, z, y), key=lambda v: math.hypot(v[0] - x, v[1] - z))[:4]; k, col = look(M_[:2] if len(M_) > 3 else M_[:3]); q = min((math.hypot(x - v[0], z - v[1]) for v in cross), default=99); home = at(bd, x, z) < 26
            ok = 110 < math.hypot(x, z) < 335 and abs(at(S, x, z) + 1.12) < .3 and max(at(S, *p) for p in body(x, z, y, k)) < -.02 and min(at(bd, *p) for p in body(x, z, y, k)) > .6 and q > 9 + LEN[k] / 2 and min((math.hypot(p[0] - v[0], p[1] - v[1]) for p in body(x, z, y, k) for v in zebra), default=99) > 5 and not (abs(x) < 108 and abs(z) < 84) and not (x < 112 and -114 < z < -76)
            if not ok: s += 1.5; continue
            if not home and C_.random() < .80: s += C_.uniform(18, 60); continue                              # few people leave the car where nobody lives
            if gap(x, z, y, k) < 8.2: s += 1.5; continue
            cars.append([r1(x), r1(z), round(y, 3), k, col, int(q < 20)]); last.append(cars[-1]); s += LEN[k] + (C_.triangular(8.6, 25, 11) if C_.random() < .86 else C_.uniform(25, 48))
kerbside = len(cars)
for c in OLD:                                                                                                 # bays as in 4.2, types and colours drawn again
    if c in BAYS: n = sorted((v for v in cars if v[5] == 2 and math.hypot(v[0] - c[0], v[1] - c[1]) < 3.4), key=lambda v: math.hypot(v[0] - c[0], v[1] - c[1]))[:2]; k, col = look(n); (min((math.hypot(v[0] - c[0], v[1] - c[1]) for v in cars if v[5] != 2), default=9) > 6 and min((math.hypot(v[0] - c[0], v[1] - c[1]) for v in cars), default=9) > 2.2) and cars.append([*c[:3], k, col, 2])
gone = [w for w in OLD if w not in BAYS]; print('auto: lungo strada', kerbside, '(prima', len(gone), ') · presso incroci', sum(c[5] == 1 for c in cars), '· negli stalli', len(cars) - kerbside, '(prima', len(BAYS), ')')
# ── street furniture [x, z, heading, kind]: 0 waste container (colour in the 5th) 1 bollard 2 bin 3 cabinet
stuff = []; clear = lambda x, z, m: all((x - c[0]) ** 2 + (z - c[1]) ** 2 > m * m for c in OLD) and at(stop, x, z) > .7
for K_ in kerbs:
    Q = [(K_[i] / 20, K_[i + 1] / 20, K_[i + 2] / 60, K_[i + 3] / 60, K_[i + 4] / 20) for i in range(0, len(K_), 6)]
    for A, B in zip(Q, Q[1:]):
        L = math.dist(A[:2], B[:2])
        if L < 1: continue
        ux, uz = (B[0] - A[0]) / L, (B[1] - A[1]) / L; mx, mz = (A[0] + B[0]) / 2, (A[1] + B[1]) / 2; gx, gz = (A[2] + B[2]) / 2, (A[3] + B[3]) / 2
        if L > 7 and A[4] > .5 and B[4] > .5 and at(bd, mx, mz) < 24 and R_.random() < .14 and clear(mx - gx * .8, mz - gz * .8, 7) and min((math.hypot(mx - v[0], mz - v[1]) for v in zebra), default=99) > 11:
            for i in range(4): t = (i - 1.5) * 1.42; stuff.append([r1(mx + ux * t - gx * .72), r1(mz + uz * t - gz * .72), round(head(ux, uz), 2), 0, i])
        if 24 < mx < 62 and -101 < mz < -88 and gz > .3 or (min((math.hypot(mx - v[0], mz - v[1]) - v[4] for v in zebra), default=99) < 3.2 and A[4] > .5):
            for i in range(max(1, int(L / 1.6))): t = (i + .5) / max(1, int(L / 1.6)); x, z = A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t; (min((abs((x - v[0]) * v[2] + (z - v[1]) * v[3]) for v in zebra if math.hypot(x - v[0], z - v[1]) < 12), default=9) > 1.9) and stuff.append([r1(x + gx * .42), r1(z + gz * .42), 0, 1, 0])
        if A[4] > .5 and L > 5 and R_.random() < .05: stuff.append([r1(mx + gx * 1.3), r1(mz + gz * 1.3), round(head(gx, gz), 2), 3, 0])
# ── on the roofs and on the walls of the nearer blocks (photos 1-6: aerials, air conditioners, tanks) [x, y, z, heading, kind]: 0 air conditioner 1 aerial 2 dish 3 tank 4 vent
roof = []
for bi, b in enumerate(near_b):
    P = [tuple(q) for q in b['p']]; h = b['h']; cx, cz = sum(p[0] for p in P) / len(P), sum(p[1] for p in P) / len(P)
    if b['d'] > 330 or b.get('sky') or b['s'] == 6: continue
    area = abs(sum(u[0] * v[1] - v[0] * u[1] for u, v in zip(P, P[1:] + P[:1]))) / 2; ccw = sum(u[0] * v[1] - v[0] * u[1] for u, v in zip(P, P[1:] + P[:1])) > 0; xs = [p[0] for p in P]; zs = [p[1] for p in P]
    if not b['hip']:
        for _ in range(int(min(14, area / 38))):
            x, z = R_.uniform(min(xs), max(xs)), R_.uniform(min(zs), max(zs)); f = next((f for f in (at(bd, x, z),)), 0)
            if inside((x, z), P) and f < -1.0: k = R_.choices((1, 2, 3, 4), (46, 20, 8, 26))[0]; roof.append([r1(x), r1(h + .15), r1(z), round(R_.random() * 6.28, 2) if k != 2 else round(R_.uniform(-.3, .3), 2), k])
    fl = max(1, round(h / 3.1))
    for A, B in zip(P, P[1:] + P[:1]):
        L = math.dist(A, B); n_ = max(1, round(L / 3.4))
        if L < 9: continue
        nx, nz = (B[1] - A[1]) / L, -(B[0] - A[0]) / L; nx, nz = (nx, nz) if ccw else (-nx, -nz)
        for f in range(1, fl):
            for i in range(n_):
                if R_.random() < .10: t = (i + (.08 if R_.random() < .5 else .92)) / n_; roof.append([r1(A[0] + (B[0] - A[0]) * t + nx * .17), r1(h * f / fl + .62), r1(A[1] + (B[1] - A[1]) * t + nz * .17), round(head(-nz, nx), 2), 0])
signs = [[r1(x), r1(z), round(y, 2), k] for x, z, y, k in signs if math.hypot(x, z) < 330 and at(S, x, z) > .2 and at(stop, x, z) > .3]
# ── lamps and trees of NX-3.4 that the drawn kerbs would leave on the asphalt step back onto the pavement
near_ = lambda x, z: max(abs(x), abs(z)) < LIM - 12
def off(x, z, want):
    for r in np.arange(0, 16, .25):   # the nearest free point, ring by ring
        for k in range(max(1, int(r * 8))):
            a = k / max(1, int(r * 8)) * 2 * math.pi; q = (x + r * math.cos(a), z + r * math.sin(a))
            if at(S, *q) >= want and near_(*q): return r1(q[0]), r1(q[1])
    return x, z
lamps = []; moved = {}; nl = 0
for l in site['lamps']:
    if near_(l[0], l[1]) and at(S, l[0], l[1]) < .45: q = off(l[0], l[1], .55); nl += 1; l = [q[0], q[1], *l[2:]]
    lamps.append(l)
for i, t in enumerate(site['trees']):
    if near_(t[1], t[2]) and at(S, t[1], t[2]) < .6: moved[i] = off(t[1], t[2], .9)
print('lampioni spostati', nl, max((math.dist(a[:2], b[:2]) for a, b in zip(site['lamps'], lamps)), default=0), '· alberi', len(moved), '· ancora su strada', sum(near_(l[0], l[1]) and at(S, l[0], l[1]) < .3 for l in lamps))
json.dump(dict(zebra=[[r1(v[0]), r1(v[1])] for v in zebra], junctions=[[r1(q[0]), r1(q[1])] for q in cross if math.hypot(*q) < 360]), open(H + '/../../test/nx4/street-rules.json', 'w'), separators=(',', ':'))   # for test/nx4/cars.test.js only, not published
out = dict(lamps=lamps, moved=moved, credit='© OpenStreetMap contributors, ODbL', kerbs=kerbs, paint=[round(v * 20) for p in paint for v in p], cars=cars, signs=signs, stuff=stuff, roof=roof); f = PUB + 'nx4/street.json'; json.dump(out, open(f, 'w'), separators=(',', ':'))
# ── ground mask: same picture, asphalt on the new kerb line. Beyond this square the old values
old = np.asarray(Image.open(PUB + 'lab-e/site-mask.webp').convert('RGB')).copy(); half = 512; gg = np.arange(1024) - half + .5; i0 = int(half - LIM + 6); i1 = 1024 - i0; sub = S[:N - N % 2, :N - N % 2]; M = (sub[0::2, 0::2] + sub[1::2, 0::2] + sub[0::2, 1::2] + sub[1::2, 1::2]) / 4; o = int(half - LIM); R2 = old[..., 0].copy(); R2[i0:i1, i0:i1] = np.clip((M[i0 - o:i1 - o, i0 - o:i1 - o] + 8) / 16 * 255, 0, 255).round().astype(np.uint8); old[..., 0] = R2; im = Image.fromarray(old); im.save(PUB + 'nx4/site-mask-2.webp', lossless=True, quality=100, method=6); t = '/tmp/_m2.png'; im.save(t); subprocess.run(['avifenc', '-q', '86', '-y', '444', '-s', '3', '-r', 'full', t, PUB + 'nx4/site-mask-2.avif'], check=True, stdout=subprocess.DEVNULL); os.remove(t)
print('cordoli', len(kerbs), 'linee,', total, 'punti · strisce', len(zebra), '· segni', len(paint), '· stalli', bays, '· auto', len(cars), [sum(c[3] == k for c in cars) for k in range(5)], '· cartelli', len(signs), '· arredi', len(stuff), '· tetti', len(roof), '|', os.path.getsize(f) // 1024, 'KB', os.path.getsize(PUB + 'nx4/site-mask-2.avif') // 1024, 'KB avif')
