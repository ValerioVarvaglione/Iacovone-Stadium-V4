"""Stage 21 (V10 EXPERIMENT) - ENVIRONMENT SAMPLE around the stage17 pilot building (OSM way 397712292, Blender centre ~(100,-91) = three x~100, z~91).
Run AFTER stage17_building_photo_v10:  build.sh exp-urb stage17_building_photo_v10 stage21_env_sample_v10
One coherent sample, NOT the neighbourhood: a window W of ~98 x 120 m around the building. Everything new is named V10U_* and lives in the collection V10U_ENV_SAMPLE.
Nothing outside W is touched; no existing object is edited or deleted (the V9 terrain, forecourt, roads, pavements and stadium stay as they are, the new meshes sit 8-10 cm above them).
Evidence classes (see docs/v10/exp/ENVIRONMENT.md for the per-element table):
  OBSERVED  p1/p3/p4/p6/p9/p11 + drone frames F_surroundings t044/t047/t069: dry ochre/straw ground, dark pine masses between blocks and stadium, low perimeter wall in front of the block,
            paved apron in front of the ground floor, rounded shrubs at the wall, cypress, light concrete around the stadium, dirt tracks on the dry fields.
  ESTIMATED positions/sizes/colours (no survey, no calibrated camera). No road markings, no parking, no entrances, no vehicles, no lamp posts, no fences are invented.
R2 (2026-12-12): the VEGETATION is no longer baked in the GLB. This stage only decides WHERE it stands and writes src/vegetation-v10-sites.json (three coordinates); src/vegetation-v10.js draws it as InstancedMesh
with alpha-tested cards, 3 LOD levels and impostors. Ground / apron / wall variation is extended here (vertex colours only, no new texture).
Materials: only EXISTING materials are reused (URB_ground / URB_walk / URB_asphalt / URB_curb) so that the Material&Lighting grading (?env=v10, by material name) flows over the sample; one new
untextured material V10U_foliage (vertex colours). All tonal variation, contact occlusion (AO), duff under trees, dust and wear are baked in vertex colours (COLOR_0, 8 bit after the optimiser)."""
import bpy, bmesh, json, math, os, random, sys
from mathutils import Vector, geometry, noise
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.abspath(os.path.join(HERE, '..', '..', '..'))
SRC = ROOT + '/outputs/v4-blender-source'
sys.path.insert(0, SRC)
from pbrlib import box_uv
BLEND = os.environ.get('IAC_BLEND', ROOT + '/outputs/iacovone-v4-professional.blend')
bpy.ops.wm.open_mainfile(filepath=BLEND)
OSM_ID = '397712292'
FOOT = json.load(open(SRC + '/v9_data/footprints.json'))
RING = [tuple(p) for p in FOOT[OSM_ID]['rings'][0]]                       # Blender (x, y): P0..P7
OTHERS = [[tuple(p) for r in v['rings'][:1] for p in r] for k, v in FOOT.items() if k != OSM_ID]
W = dict(x0=52.0, x1=150.0, y0=-148.0, y1=-28.0)                           # the sample window (Blender metres)
FADE = 15.0

# ------------------------------------------------------------------ helpers
clamp = lambda v, a=0.0, b=1.0: max(a, min(b, v))
def sstep(a, b, x):
    t = clamp((x - a) / (b - a) if b != a else 0.0); return t * t * (3 - 2 * t)
def lerp(a, b, t): return a + (b - a) * t
def mix3(a, b, t): return (lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t))
def mul3(a, k): return (a[0] * k, a[1] * k, a[2] * k)
def n2(x, y, s, seed=0): return noise.noise(Vector((x / s + seed * 17.31, y / s - seed * 5.13, seed * 3.71))) * 0.5 + 0.5
def fbm(x, y, s, seed=0): return n2(x, y, s, seed) * 0.55 + n2(x, y, s * 0.43, seed + 5) * 0.30 + n2(x, y, s * 0.19, seed + 9) * 0.15
def rnd_hash(a, b): return (math.sin(a * 127.1 + b * 311.7) * 43758.5453) % 1.0

# --- building frame: u along the wing (P2 -> P3), v along the long arm (P2 -> P1)
P = RING; O = Vector(P[2]); Uv = (Vector(P[3]) - O).normalized(); Vv = Vector((-Uv.y, Uv.x))
def xy(u, v): p = O + Uv * u + Vv * v; return (p.x, p.y)
def uv_of(x, y): d = Vector((x, y)) - O; return (d.dot(Uv), d.dot(Vv))

def seg_dist(px, py, a, b):
    ax, ay = a; bx, by = b; dx, dy = bx - ax, by - ay; l2 = dx * dx + dy * dy
    t = clamp(((px - ax) * dx + (py - ay) * dy) / l2) if l2 else 0.0
    return math.hypot(px - (ax + t * dx), py - (ay + t * dy))
ROAD = [tuple(q) for r in json.load(open(SRC + '/v9_data/ground_input.json'))['roads'] if r['id'] == '477069378' for q in r['pts']]
def road_dist(x, y): return min(seg_dist(x, y, ROAD[i], ROAD[i + 1]) for i in range(len(ROAD) - 1))
def ring_dist(px, py, ring):
    return min(seg_dist(px, py, ring[i], ring[(i + 1) % len(ring)]) for i in range(len(ring)))
def inside(px, py, ring):
    c = False
    for i in range(len(ring)):
        (x1, y1), (x2, y2) = ring[i], ring[(i + 1) % len(ring)]
        if (y1 > py) != (y2 > py) and px < (x2 - x1) * (py - y1) / (y2 - y1) + x1: c = not c
    return c
def dist_other_buildings(px, py): return min(0.0 if inside(px, py, r) else ring_dist(px, py, r) for r in OTHERS if r)

# terrain colour sampler (the V9 baked macro colour; used so that the sample fades into the untouched terrain)
terr = bpy.data.objects['URB_terrain']; tme = terr.data; tcol = tme.color_attributes['Col']
TXS = sorted({round(v.co.x, 3) for v in tme.vertices}); TYS = sorted({round(v.co.y, 3) for v in tme.vertices})
TC = {}
for i, v in enumerate(tme.vertices): TC[(round(v.co.x, 3), round(v.co.y, 3))] = tuple(tcol.data[i].color[:3])
def terrain_col(x, y):
    def idx(arr, q):
        lo = 0
        while lo + 2 < len(arr) and arr[lo + 1] <= q: lo += 1
        return lo
    i, j = idx(TXS, x), idx(TYS, y); tx = clamp((x - TXS[i]) / (TXS[i + 1] - TXS[i])); ty = clamp((y - TYS[j]) / (TYS[j + 1] - TYS[j]))
    c = [TC[(TXS[i + a], TYS[j + b])] for a in (0, 1) for b in (0, 1)]
    return mix3(mix3(c[0], c[1], ty), mix3(c[2], c[3], ty), tx)

mats = {n: bpy.data.materials[n] for n in ('URB_ground', 'URB_walk', 'URB_asphalt', 'URB_curb')}
coll = bpy.data.collections.get('V10U_ENV_SAMPLE') or bpy.data.collections.new('V10U_ENV_SAMPLE')
if coll.name not in bpy.context.scene.collection.children: bpy.context.scene.collection.children.link(coll)
STATS = {}

def finish(bm, name, mat, colfun, tile=None, smooth=False, props=None):
    """bmesh -> object V10U_<name> with a POINT colour attribute 'Col' = colfun(x, y, z, nz) per vertex (linear), world-axis UVs at `tile` m, v6_group = urban."""
    bmesh.ops.triangulate(bm, faces=bm.faces[:]); bm.normal_update()
    me = bpy.data.meshes.new('V10U_' + name); cols = [colfun(v.co.x, v.co.y, v.co.z, v.normal.z) for v in bm.verts]
    bm.to_mesh(me); bm.free(); me.materials.append(mat)
    attr = me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT')
    for i, c in enumerate(cols): attr.data[i].color = (c[0], c[1], c[2], 1.0)
    me.color_attributes.active_color = attr; me.color_attributes.render_color_index = 0
    for p in me.polygons: p.use_smooth = smooth
    ob = bpy.data.objects.new('V10U_' + name, me); coll.objects.link(ob)
    ob['v6_group'] = 'urban'; ob['v7_layer'] = 'A'; ob['evidence'] = 'estimated'; ob['v10u_sample'] = 'env-sample-397712292'
    for k, v in (props or {}).items(): ob[k] = v
    if tile: box_uv(ob, tile)
    STATS[ob.name] = len(me.polygons); return ob

def bisect_all(bm, planes, clear=None):
    for (co, no) in planes:
        geom = bm.verts[:] + bm.edges[:] + bm.faces[:]
        bmesh.ops.bisect_plane(bm, geom=geom, plane_co=Vector(co), plane_no=Vector(no), clear_outer=(clear == 'outer'), clear_inner=(clear == 'inner'))
def grid_planes(x0, x1, y0, y1, step):
    pl = []
    k = math.ceil(x0 / step) * step
    while k < x1: pl.append(((k, 0, 0), (1, 0, 0))); k += step
    k = math.ceil(y0 / step) * step
    while k < y1: pl.append(((0, k, 0), (0, 1, 0))); k += step
    return pl

def wdist(x, y): return min(x - W['x0'], W['x1'] - x, y - W['y0'], W['y1'] - y)           # distance inside the window edge (negative outside)

# ------------------------------------------------------------------ vegetation placement (needed first: ground colours depend on tree positions)
rng = random.Random(21)
TREES = []        # dict(kind, x, y, h, r)
def add_tree(kind, u, v, h, r, tint=None):
    x, y = xy(u, v)
    if dist_other_buildings(x, y) < 3.0 or ring_dist(x, y, RING) < r * 0.45 or wdist(x, y) < 6.0 or inside(x, y, RING): return
    TREES.append(dict(kind=kind, x=x, y=y, h=h, r=r, tint=tint))
# pines: dense dark crowns on the wing's south-west side (p1 centre, p3, p6) and in the courtyard of the L (p9)
for (u, v, h, r) in [(9, -10.5, 13.0, 4.9), (17.5, -12.5, 12.0, 4.7), (25.5, -10.0, 11.0, 4.3), (3.5, -13.5, 9.5, 3.9), (31, -15.5, 9.0, 3.6),
                     (24.5, 21.0, 10.5, 4.4), (21.0, 37.0, 12.0, 4.9)]: add_tree('pine', u, v, h, r)
# R2: three more pines in the courtyard clump (p1: a 5-7 tree dark group between the right-hand block and the stadium) - ESTIMATED positions, one rust-brown crown (p1 and p3 show a reddish-brown tree inside the clump)
for (u, v, h, r, tint) in [(28.5, 30.0, 9.5, 3.9, 3), (15.0, 26.0, 10.0, 4.1, 0), (17.0, 45.0, 8.5, 3.6, 1)]: add_tree('pine', u, v, h, r, tint)
for (u, v, h, r) in [(35.5, -11.0, 13.5, 1.7), (-4.5, -12.5, 14.0, 1.6)]: add_tree('cypress', u, v, h, r)
# R2 note: no street-side trees: the V9 pavement of OSM 477069378 lies 2.5-2.9 m from the pilot block (no verge) and the opposite side is the pale forecourt; no photo shows trees there -> none invented
SHRUBS = []
for (u, v, r) in [(34.0, 2.0, 1.2), (36.5, 12.0, 1.4)]: SHRUBS.append(('shrub',) + xy(u, v) + (r,))
# wall in front of the wing's end face P3-P4 (p1: low light-grey wall across the whole frontage, ~8 m in front of the garages)
WALL_U = 40.7; WALL_V0, WALL_V1 = -17.0, 29.0
SCRUB = []
for k in range(80):
    u = rng.uniform(46, 78); v = rng.uniform(-40, 60); x, y = xy(u, v)
    if wdist(x, y) < 5 or dist_other_buildings(x, y) < 3 or not (rng.random() < 0.34 + 0.4 * fbm(x, y, 12, 3)): continue
    SCRUB.append((x, y, rng.uniform(0.55, 1.1)))
SCRUB = SCRUB[:26]
# dirt track (terra battuta) on the dry field in front of the wall (p1 foreground path, t044/t047 diagonal tracks): ESTIMATED course, 2.4 m wide
TRACK = [xy(*p) for p in [(70, -44), (58, -26), (52, -6), (50, 18), (56, 40), (66, 58)]]
def track_dist(x, y): return min(seg_dist(x, y, TRACK[i], TRACK[i + 1]) for i in range(len(TRACK) - 1))

# ------------------------------------------------------------------ 1. dry ground (terra battuta + straw + scrub), overlay on the V9 terrain at z = -0.35 (terrain top -0.45)
STRAW = (0.97, 0.76, 0.44); OCHRE = (0.90, 0.60, 0.30); DUST = (0.98, 0.90, 0.70); EARTH = (0.92, 0.74, 0.52); SCRUBC = (0.50, 0.56, 0.30); DUFF = (0.52, 0.36, 0.22)
def ground_color(x, y, z=0.0, nz=1.0):
    f1, f2, f3 = fbm(x, y, 38, 1), fbm(x, y, 11, 2), n2(x, y, 3.5, 3)
    c = mix3(STRAW, OCHRE, sstep(0.40, 0.65, f1)); c = mix3(c, DUST, sstep(0.55, 0.75, f2) * 0.55)
    c = mix3(c, SCRUBC, sstep(0.60, 0.78, fbm(x, y, 17, 4)) * 0.55)
    c = mul3(c, 0.88 + 0.22 * f3)
    # R2: dusty pale verge along the street, crushed-stone / gravel patches, darker compacted soil, long dry-grass streaks (p1 foreground, p9, t047)
    rd = road_dist(x, y); c = mix3(c, DUST, sstep(15.0, 7.5, rd) * 0.42)
    c = mix3(c, (0.80, 0.76, 0.68), sstep(0.63, 0.74, fbm(x, y, 7, 31)) * sstep(0.30, 0.52, fbm(x, y, 26, 32)) * 0.85)
    c = mix3(c, (0.55, 0.38, 0.22), sstep(0.64, 0.78, fbm(x, y, 9, 33)) * 0.80)
    c = mix3(c, (0.62, 0.42, 0.22), sstep(0.60, 0.72, fbm(x, y, 21, 35)) * 0.55)       # darker dry-grass / compacted soil drifts
    c = mix3(c, (1.0, 0.93, 0.70), sstep(0.62, 0.74, fbm(x, y, 16, 36)) * 0.55)          # sun-bleached straw
    streak = n2(x * 0.45 + y * 0.12, y * 1.6, 5.0, 34); c = mul3(c, 0.93 + 0.14 * sstep(0.35, 0.65, streak))
    # bare ground: along the track, near the building (no grass in the first metres), near the wall
    tdst = track_dist(x, y); c = mix3(c, EARTH, (sstep(2.4 + 0.8 * f2, 0.6, tdst) * 0.95) if tdst < 3.2 else 0.0)
    bd = ring_dist(x, y, RING); c = mix3(c, EARTH, sstep(7.0, 1.0, bd) * 0.65)
    u, v = uv_of(x, y)
    if abs(u - WALL_U) < 9 and WALL_V0 - 2 < v < WALL_V1 + 2: c = mix3(c, EARTH, sstep(4.5, 0.4, abs(u - WALL_U)) * 0.55)
    # pine duff + shade under the crowns
    for t in TREES:
        d = math.hypot(x - t['x'], y - t['y']); k = sstep(t['r'] * 1.05, t['r'] * 0.25, d)
        if k > 0: c = mul3(mix3(c, DUFF, 0.75 * k), 1.0 - 0.38 * k)
    # contact occlusion (AO, not directional: the viewer's ground does not receive shadow)
    ao = 1.0 - 0.52 * math.exp(-bd / 1.1)
    for s in SHRUBS: ao *= 1.0 - 0.30 * math.exp(-max(0.0, math.hypot(x - s[1], y - s[2]) - s[3]) / 0.8)
    c = mul3(c, ao)
    # fade into the untouched V9 terrain at the window edge
    w = sstep(0.0, FADE, wdist(x, y)); tc = terrain_col(x, y)
    return mix3(tc, c, w)

bm = bmesh.new(); CELL = 2.5
nx, ny = int((W['x1'] - W['x0']) / CELL), int((W['y1'] - W['y0']) / CELL); vmap = {}
def gv(i, j):
    if (i, j) not in vmap: vmap[(i, j)] = bm.verts.new((W['x0'] + i * CELL, W['y0'] + j * CELL, -0.35))
    return vmap[(i, j)]
for i in range(nx):
    for j in range(ny):
        cx, cy = W['x0'] + (i + 0.5) * CELL, W['y0'] + (j + 0.5) * CELL
        if inside(cx, cy, RING) and all(inside(W['x0'] + a * CELL, W['y0'] + b * CELL, RING) for a in (i, i + 1) for b in (j, j + 1)): continue      # under the building
        bm.faces.new((gv(i, j), gv(i + 1, j), gv(i + 1, j + 1), gv(i, j + 1)))
ground = finish(bm, 'ground_dry', mats['URB_ground'], ground_color, tile=3.2, smooth=True, props={'v10u_note': 'dry-grass / terra battuta overlay, ESTIMATED course of the track, colours from p1/p9/t044'})

# ------------------------------------------------------------------ 2. pale concrete apron around the stadium (the V9 forecourt is dark asphalt; photos p9/t044/p1 show pale concrete): overlay of the existing forecourt polygon
fc = bpy.data.objects['ENV_asphalt_forecourt']; bm = bmesh.new(); bm.from_mesh(fc.data); bm.transform(fc.matrix_world)
bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.normal.z < 0.9], context='FACES')
bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS')
for v in bm.verts: v.co.z = -0.19
bisect_all(bm, [((W['x0'], 0, 0), (-1, 0, 0)), ((W['x1'], 0, 0), (1, 0, 0)), ((0, W['y0'], 0), (0, -1, 0)), ((0, W['y1'], 0), (0, 1, 0))], clear='outer')
# cut away what lies under the stadium: circumscribed 48-gon of the facade plan + 1.5 m
sk = bpy.data.objects['FACADE_V51_panels']; spts = [(sk.matrix_world @ v.co) for v in sk.data.vertices]
planes = []
for k in range(48):
    a = k * math.pi / 24; nrm = (math.cos(a), math.sin(a)); h = max(p.x * nrm[0] + p.y * nrm[1] for p in spts) + 1.5; planes.append(((nrm[0] * h, nrm[1] * h, 0), (nrm[0], nrm[1], 0)))
def in_hull(x, y): return all(x * n[0] + y * n[1] <= (co[0] * n[0] + co[1] * n[1]) + 1e-6 for co, n in planes)
bisect_all(bm, planes)
bmesh.ops.delete(bm, geom=[f for f in bm.faces if in_hull(*f.calc_center_median()[:2])], context='FACES')
bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS')
bx0 = min(v.co.x for v in bm.verts); bx1 = max(v.co.x for v in bm.verts); by0 = min(v.co.y for v in bm.verts); by1 = max(v.co.y for v in bm.verts)
bisect_all(bm, grid_planes(bx0, bx1, by0, by1, 2.5))
CONC = (0.94, 0.96, 0.97); CONC_DARK = (0.40, 0.40, 0.40)
def pad_color(x, y, z=0, nz=1):
    f1, f2, f3 = fbm(x, y, 30, 6), fbm(x, y, 9, 7), n2(x, y, 2.6, 8)
    c = mix3(CONC, (0.90, 0.86, 0.78), sstep(0.45, 0.7, f1) * 0.6); c = mix3(c, (0.97, 0.92, 0.80), sstep(0.6, 0.8, f2) * 0.35); c = mul3(c, 0.90 + 0.12 * f3)
    slab = 4.0; jx = abs(((x / slab) % 1.0) - 0.5) * slab; jy = abs(((y / slab) % 1.0) - 0.5) * slab
    c = mul3(c, 1.0 - 0.10 * (1.0 if min(0.5 * slab - jx, 0.5 * slab - jy) < 0.35 else 0.0))   # coarse (per-vertex) slab tone steps, the real joints come from the paving texture
    bd = ring_dist(x, y, RING); c = mul3(c, 1.0 - 0.35 * math.exp(-bd / 1.4))
    for t in TREES:
        d = math.hypot(x - t['x'], y - t['y']); c = mul3(c, 1.0 - 0.25 * sstep(t['r'], 0.0, d))
    return mix3(CONC_DARK, c, sstep(0.0, 10.0, wdist(x, y)) if wdist(x, y) < 10 else 1.0)
pad = finish(bm, 'apron_pad', mats['URB_walk'], pad_color, tile=2.0, props={'v10u_note': 'pale concrete overlay on the V9 forecourt polygon (ESTIMATED extent, colour from p9/t044/p1)'})

# ------------------------------------------------------------------ 3. perimeter pavement + front apron (p1: light paved strip along the base, grey paved apron in front of the garages), z = +0.05, skirt to the terrain
RS = [P[0], P[1], P[2], P[3], P[4], P[5], P[7]]                                   # simplified ring (the 2 m stair notch P5-P6-P7 is bridged)
area = sum(RS[i][0] * RS[(i + 1) % len(RS)][1] - RS[(i + 1) % len(RS)][0] * RS[i][1] for i in range(len(RS)))
sign = 1.0 if area > 0 else -1.0                                                # CCW ring -> outward normal is the right-hand normal of the edge
widths = {0: 1.5, 1: 1.5, 2: 1.5, 3: 7.9, 4: 1.5, 5: 2.0, 6: 1.5}
def offset_ring(ring, widths):
    n = len(ring); out = []
    for i in range(n):
        a, v, b = Vector(ring[i - 1]), Vector(ring[i]), Vector(ring[(i + 1) % n]); d1 = (v - a).normalized(); d2 = (b - v).normalized()
        n1 = Vector((d1.y, -d1.x)) * sign; n2_ = Vector((d2.y, -d2.x)) * sign; w1, w2 = widths[(i - 1) % n], widths[i]
        p1 = v + n1 * w1; p2 = v + n2_ * w2; den = d1.x * d2.y - d1.y * d2.x
        if abs(den) < 1e-6: out.append((p2.x, p2.y)); continue
        t = ((p2.x - p1.x) * d2.y - (p2.y - p1.y) * d2.x) / den; q = p1 + d1 * t; out.append((q.x, q.y))
    return out
OUTER = offset_ring(RS, widths)
bm = bmesh.new(); Z_AP = 0.05
flat = lambda ring, z: [Vector((x, y, z)) for x, y in ring]
tess = geometry.tessellate_polygon([flat(OUTER, Z_AP), flat(RING, Z_AP)])
allv = flat(OUTER, Z_AP) + flat(RING, Z_AP); verts = [bm.verts.new(p) for p in allv]
for a, b, c in tess:
    try:
        f = bm.faces.new((verts[a], verts[b], verts[c]))
        if f.normal.z < 0: f.normal_flip()
    except ValueError: pass
# skirt on the outer ring only
for i in range(len(OUTER)):
    (x0, y0), (x1, y1) = OUTER[i], OUTER[(i + 1) % len(OUTER)]
    va, vb = bm.verts.new((x0, y0, Z_AP)), bm.verts.new((x1, y1, Z_AP)); la, lb = bm.verts.new((x0, y0, -0.40)), bm.verts.new((x1, y1, -0.40))
    try:
        f = bm.faces.new((va, vb, lb, la))
        out_n = Vector((y1 - y0, -(x1 - x0))).normalized() * sign
        if f.normal.x * out_n.x + f.normal.y * out_n.y < 0: f.normal_flip()
    except ValueError: pass
ax0 = min(p[0] for p in OUTER); ax1 = max(p[0] for p in OUTER); ay0 = min(p[1] for p in OUTER); ay1 = max(p[1] for p in OUTER)
bisect_all(bm, grid_planes(ax0, ax1, ay0, ay1, 1.6))
APRON_C = (0.88, 0.90, 0.92)
def apron_color(x, y, z=0, nz=1):
    f1, f3 = fbm(x, y, 7, 11), n2(x, y, 1.8, 12)
    c = mix3(APRON_C, (0.74, 0.72, 0.66), sstep(0.5, 0.8, f1) * 0.7); c = mul3(c, 0.92 + 0.14 * f3)
    if nz < 0.5: return mul3((0.80, 0.80, 0.78), 0.8 + 0.2 * f3)                 # kerb face: plain light concrete
    c = mix3(c, (0.55, 0.55, 0.55), sstep(0.60, 0.68, n2(x * 0.5, y * 0.5, 1.0, 18)) * 0.55)    # R2: patched / resurfaced bays (darker repair slabs)
    c = mul3(c, 1.0 - 0.14 * sstep(0.64, 0.72, n2(x * 0.9, y * 0.9, 1.0, 19)))                # oil / damp stains
    bd = ring_dist(x, y, RING); c = mul3(c, 1.0 - 0.45 * math.exp(-bd / 0.9))
    u, v = uv_of(x, y)
    if u > 32.55 and v > -3: c = mix3(c, (0.78, 0.74, 0.66), 0.35)
    c = mul3(c, 1.0 - 0.25 * math.exp(-abs(u - WALL_U + 0.5) / 0.7) * (1.0 if WALL_V0 < v < WALL_V1 else 0.0))
    return c
apron = finish(bm, 'apron_walk', mats['URB_walk'], apron_color, tile=2.0, props={'v10u_note': 'perimeter pavement 1.5 m + 7.9 m paved apron in front of the end face (p1), ESTIMATED'})

# ------------------------------------------------------------------ 4. front wall (p1: light weathered concrete wall running across the frontage) + piers
bm = bmesh.new(); WT, WH, ZB = 0.28, 1.10, -0.40
def wall_color(x, y, z, nz):
    f = fbm(x, y, 5, 13) * 0.6 + n2(x * 0.6 + z, y * 0.6, 1.2, 14) * 0.4
    c = mul3((0.78, 0.74, 0.66), 0.86 + 0.26 * f)
    # R2: repaired / re-plastered sections in a warmer lime-wash, a grey cement patch, rain streaks under the cap (p1: the long wall is not one flat grey)
    k1 = sstep(0.56, 0.64, n2(x * 0.30, y * 0.30, 1.0, 15)); k2 = sstep(0.60, 0.68, n2(x * 0.22 + 4, y * 0.22, 1.0, 16))
    c = mix3(c, (0.90, 0.80, 0.62), k1 * 0.75); c = mix3(c, (0.56, 0.55, 0.52), k2 * 0.7)
    c = mul3(c, 1.0 - 0.18 * sstep(0.62, 0.70, n2(x * 2.6, y * 2.6, 1.0, 17)) * sstep(0.2, 1.0, z))
    c = mul3(c, 0.62 + 0.38 * sstep(-0.4, 0.8, z))                                # dirt near the ground
    if z > WH - 0.12: c = mul3(c, 1.08)                                           # cap
    if nz > 0.5: c = mul3(c, 1.04)
    return c
def wbox(bm, a, b, t, z0, z1, nseg):
    """box between 2D points a,b (centre line) thickness t, split into nseg panels along its length so that vertex colours vary"""
    d = (Vector(b) - Vector(a)); L = d.length; d.normalize(); nrm = Vector((-d.y, d.x)) * (t / 2); A = Vector(a); cols = []
    for k in range(nseg + 1):
        p = A + d * (L * k / nseg); cols.append((p + nrm, p - nrm))
    zs = [z0, lerp(z0, z1, 0.5), z1]
    side_a = [[bm.verts.new((cols[k][0].x, cols[k][0].y, z)) for z in zs] for k in range(nseg + 1)]
    side_b = [[bm.verts.new((cols[k][1].x, cols[k][1].y, z)) for z in zs] for k in range(nseg + 1)]
    for k in range(nseg):
        for j in range(2):
            try: bm.faces.new((side_a[k][j], side_a[k + 1][j], side_a[k + 1][j + 1], side_a[k][j + 1]))
            except ValueError: pass
            try: bm.faces.new((side_b[k][j], side_b[k][j + 1], side_b[k + 1][j + 1], side_b[k + 1][j]))
            except ValueError: pass
        try: bm.faces.new((side_a[k][2], side_a[k + 1][2], side_b[k + 1][2], side_b[k][2]))
        except ValueError: pass
    for (s0, s1) in ((side_a[0], side_b[0]), (side_b[nseg], side_a[nseg])):
        try: bm.faces.new((s0[0], s0[1], s0[2], s1[2], s1[1], s1[0]))
        except ValueError: pass
WA = xy(WALL_U, WALL_V0); WB = xy(WALL_U, WALL_V1)
for _ in range(40):                                  # the wall must not run into another building's footprint: shorten from the v1 end until it clears them
    if dist_other_buildings(*WB) > 4.0 and wdist(*WB) > 4.0: break
    WB = (WB[0] - Vv[0] * 1.0, WB[1] - Vv[1] * 1.0)
wbox(bm, WA, WB, WT, ZB, WH, max(4, int((Vector(WB) - Vector(WA)).length / 1.4)))
wbox(bm, WA, WB, WT + 0.08, WH, WH + 0.08, max(2, int((Vector(WB) - Vector(WA)).length / 3.0)))      # cap
L_w = (Vector(WB) - Vector(WA)).length; dW = (Vector(WB) - Vector(WA)).normalized()
for k in range(int(L_w / 5.0) + 1):                                                                  # piers every 5 m
    c = Vector(WA) + dW * min(L_w, k * 5.0); wbox(bm, (c.x - dW.x * 0.21, c.y - dW.y * 0.21), (c.x + dW.x * 0.21, c.y + dW.y * 0.21), 0.42, ZB, WH + 0.35, 2)
wall = finish(bm, 'wall_front', mats['URB_curb'], wall_color, props={'v10u_note': 'frontage wall 1.1 m, ESTIMATED position (p1: wall across the frontage ~8 m in front of the ground floor)'})

# ------------------------------------------------------------------ 5. vegetation SITES (R2): written as JSON for src/vegetation-v10.js (three coords: x = bx, z = -by); nothing is baked in the GLB any more
def in_tri(px, py, a, b, c):
    d1 = (px - b[0]) * (a[1] - b[1]) - (a[0] - b[0]) * (py - b[1]); d2 = (px - c[0]) * (b[1] - c[1]) - (b[0] - c[0]) * (py - c[1]); d3 = (px - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (py - a[1])
    return not ((d1 < 0 or d2 < 0 or d3 < 0) and (d1 > 0 or d2 > 0 or d3 > 0))
PADT = [[tuple(pad.data.vertices[i].co[:2]) for i in p.vertices] for p in pad.data.polygons]
def in_pad(x, y): return any(in_tri(x, y, *t) for t in PADT if min(t[0][0], t[1][0], t[2][0]) - 0.1 <= x <= max(t[0][0], t[1][0], t[2][0]) + 0.1 and min(t[0][1], t[1][1], t[2][1]) - 0.1 <= y <= max(t[0][1], t[1][1], t[2][1]) + 0.1)
tr = lambda x, y: (round(x, 2), round(-y, 2))                                   # Blender (bx, by) -> three (x, z)
SITES = {'pine': [], 'cypress': [], 'shrub': [], 'tuft': []}
for i, t in enumerate(TREES):
    x, z = tr(t['x'], t['y'])
    if t['kind'] in ('pine', 'street'): SITES['pine'].append([x, z, round(t['h'], 1), round(t['r'], 1), 11 + i * 7, t['tint'] if t.get('tint') is not None else i % 3, 1 if t['kind'] == 'street' else 0])
    else: SITES['cypress'].append([x, z, round(t['h'], 1), round(t['r'], 1), 11 + i * 7])
for k, sh in enumerate(SHRUBS): x, z = tr(sh[1], sh[2]); SITES['shrub'].append([x, z, 0.0, round(sh[3], 1), 301 + k])
hu = WALL_U - 1.5                                                                # low hedge inside the wall (p1: continuous green strip along the base of the wall)
for k in range(7):
    hx, hy = xy(hu, WALL_V0 + 1.5 + k * 1.7)
    if dist_other_buildings(hx, hy) > 4: x, z = tr(hx, hy); SITES['shrub'].append([x, z, 0.0, 0.95, 320 + k])
for (sx, sy, sc) in SCRUB: x, z = tr(sx, sy); SITES['shrub'].append([x, z, 1.0, round(sc, 2), 400 + int(sx * 3)])          # 1.0 flag = dry scrub bush (grey-green), not a trimmed shrub
# dry-grass tufts: dense on the dry field, thinner along the track, none on pavements / apron / forecourt / road / wall / under the building
rt = random.Random(77); tries = 0
while len(SITES['tuft']) < 360 and tries < 20000:
    tries += 1; x = rt.uniform(W['x0'] + 4, W['x1'] - 4); y = rt.uniform(W['y0'] + 4, W['y1'] - 4)
    if inside(x, y, OUTER) or in_pad(x, y) or road_dist(x, y) < 6.8 or dist_other_buildings(x, y) < 1.8 or ring_dist(x, y, RING) < 2.0: continue
    u, v = uv_of(x, y)
    if abs(u - WALL_U) < 1.0 and WALL_V0 - 1 < v < WALL_V1 + 1: continue
    dens = 0.25 + 0.75 * sstep(0.38, 0.70, fbm(x, y, 14, 21)) - 0.5 * (1.0 if track_dist(x, y) < 1.6 else 0.0)      # clumps, bare along the track
    if rt.random() > dens or wdist(x, y) < 3: continue
    px_, pz_ = tr(x, y); SITES['tuft'].append([px_, pz_, round(rt.uniform(0.55, 1.25), 2), rt.randint(1, 10 ** 6)])
json.dump(SITES, open(ROOT + '/outputs/iacovone-viewer/src/vegetation-v10-sites.json', 'w'), separators=(',', ':'))

# ------------------------------------------------------------------ save + report
for o in coll.objects:
    o.data.update(); o.data.validate()
tris = sum(len(o.data.polygons) for o in coll.objects)
bpy.ops.wm.save_as_mainfile(filepath=BLEND)
print('JSON' + json.dumps({'objects': {k: v for k, v in STATS.items()}, 'triangles_total': tris, 'trees': [(t['kind'], round(t['x'], 1), round(t['y'], 1), t['h']) for t in TREES],
                           'scrub': len(SCRUB), 'shrubs': len(SHRUBS), 'wall_from': [round(c, 1) for c in WA], 'wall_to': [round(c, 1) for c in WB]}))
