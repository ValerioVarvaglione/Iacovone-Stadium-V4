"""V9 terrain — vertex-colour macro variation (run with the build venv: work/venv-geo/bin/python terrain_geometry_v9.py).
The V7 terrain is ONE 8-vertex box with one tiled texture: from the air it reads as a flat brown desert. Here the ground becomes a graded grid (8 m inside 200 m, wider
cells out to 900 m) carrying a baked colour term (COLOR_0, linear, multiplies the tiled PBR albedo; never brighter than 1):
   * low-frequency patches between dry grass, ruderal green and bare sandy soil (two noise octaves, fixed seed)
   * darker, drier verge along carriageways and pavements (0-5 m from the asphalt edge)
   * contact darkening around building footprints (0-3 m)
   * slow fade to a neutral tone beyond 450 m so the haze takes over without a visible edge
ESTIMATED surface treatment: nothing here says that a given lot is grass or soil; it only breaks the uniformity. No vegetation objects are added.
Output: work/v9/terrain.json {xs, ys, colors[]}  consumed by stage15_terrain_v9.py"""
import json, math, os
import numpy as np
import shapely
from shapely.geometry import Polygon
from shapely.ops import unary_union
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.abspath(os.path.join(HERE, '..', '..')); W = ROOT + '/work/v9/'
g = json.load(open(HERE + '/v9_data/ground_input.json')); gp = json.load(open(W + 'ground_polys.json'))
asphalt = unary_union([Polygon(p['ext'], p['holes']).buffer(0) for p in gp['asphalt']])
walk = unary_union([Polygon(p['ext'], p['holes']).buffer(0) for p in gp['walk']])
paved = unary_union([asphalt, walk]).simplify(0.3)
buildings = unary_union([Polygon(p).buffer(0) for b in g['buildings'] for p in b['polys'] if len(p) >= 3]).buffer(0.5)
fore = unary_union([Polygon(p).buffer(0) for p in g['forecourt'] if len(p) >= 3])
# grid lines: 8 m up to 300, then 25 m to 900
def lines():
    """8 m cells inside 200 m (hero and sector views), 16 m to 400 m, 50 m beyond: about 9 k vertices."""
    fine = list(np.arange(-200, 200.01, 8)); mid = list(np.arange(216, 400.01, 16)); far = list(np.arange(450, 900.01, 50))
    return sorted(fine + mid + far + [-v for v in mid + far])
xs, ys = lines(), lines()
X, Y = np.meshgrid(xs, ys, indexing='ij'); pts = shapely.points(X.ravel(), Y.ravel())
def noise(x, y, scale, seed):
    rng = np.random.default_rng(seed); n = 64; g = rng.random((n, n))
    u, v = (x / scale) % n, (y / scale) % n; i, j = np.floor(u).astype(int), np.floor(v).astype(int); fu, fv = u - i, v - j
    s = lambda t: t * t * (3 - 2 * t); fu, fv = s(fu), s(fv)
    a, b, c, d = g[i % n, j % n], g[(i + 1) % n, j % n], g[i % n, (j + 1) % n], g[(i + 1) % n, (j + 1) % n]
    return a * (1 - fu) * (1 - fv) + b * fu * (1 - fv) + c * (1 - fu) * fv + d * fu * fv
x, y = X.ravel(), Y.ravel()
patch = 0.65 * noise(x, y, 70, 11) + 0.35 * noise(x, y, 22, 12)             # 0..1 patches
mottle = noise(x, y, 9, 13) - 0.5                                            # fine mottling
dist_paved = shapely.distance(pts, paved); dist_b = shapely.distance(pts, buildings); on_fore = shapely.contains(fore, pts)
verge = np.clip(1 - dist_paved / 5.0, 0, 1) * (dist_paved > 0.0)             # 1 at the edge, 0 at 5 m
contact = np.clip(1 - dist_b / 3.0, 0, 1)
far = np.clip((np.hypot(x, y) - 450) / 300, 0, 1)
green = np.array([0.88, 0.96, 0.74]); sand = np.array([1.00, 0.91, 0.78]); neutral = np.array([0.90, 0.90, 0.84])
t = np.clip((patch - 0.30) / 0.30, 0, 1)[:, None]
col = green * (1 - t) + sand * t
col = col * (1 + 0.10 * mottle)[:, None]
col = col * (1 - 0.30 * verge)[:, None] * (1 - 0.28 * contact)[:, None]
col = col * (1 - far[:, None]) + neutral * far[:, None]
col = np.clip(col, 0.0, 1.0)
json.dump({'xs': [round(v, 2) for v in xs], 'ys': [round(v, 2) for v in ys], 'colors': [[round(float(c), 3) for c in row] for row in col]}, open(W + 'terrain.json', 'w'))
print('TERRAIN', len(xs), 'x', len(ys), 'verts', len(xs) * len(ys), 'tris', 2 * (len(xs) - 1) * (len(ys) - 1), 'mean', col.mean(axis=0).round(3).tolist())
