"""Stage 18 (V10) — LOCALISED architectural sample: continuous silver skin, convex eave roll, continuous roof membrane, slender dark columns.
Runs on a COPY of the blend (IAC_BLEND), after stage17 and before stage8. Nothing outside the two sample zones is touched.

Evidence (private photos + drone frames, see docs/v10/V10_PHOTOGRAPHIC_AUDIT.md; every dimension below is ESTIMATED from images without scale, not surveyed):
  * the real skin is a continuous silver shell, gently pillowed panel by panel, joined with fine closed grooves; it rolls over into the roof through a thick CONVEX eave (no sharp edge);
  * under the skin: an open dark steel frame with slender columns every ~8-10 m and NO white plinth/lintel/piers;
  * V9 facade = 192 separate prisms with ~10 cm open gaps and nothing behind (root cause of the green / red-blue lines, docs/v10/V10_CLADDING_DIAGNOSIS.md).
Objects written: FACADE_V10_skin (skin + roll, real continuous UVs in tiles), ROOF_V10_membrane (continuous roof slab), STRUCT_V10_columns (columns + header beam).
Removed inside the zones only: FACADE_V51_panels modules, ROOF_V51_panels bands, ROOF_V51_ribs beams, ROOF_outer_fascia, STRUCT_outer_piers, STRUCT_outer_lintel, FACADE_base_plinth, BASE_V51_frame.
Seat meshes, ids, ring/sector geometry and orientation are not touched."""
import bpy, bmesh, math, json, os
from mathutils import Vector

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
P = os.environ.get('IAC_BLEND', ROOT + '/outputs/iacovone-v4-professional.blend')
bpy.ops.wm.open_mainfile(filepath=P)
N = 192
ZONES = [(44, 76), (140, 164)]      # module index ranges [a, b): SW corner (visible from the default hero camera) and NE corner (the pilot building side)

def inzone(i): return any(a <= i < b for a, b in ZONES)

def resampled(length, width, radius, count=192):
    corners = ((length/2-radius, width/2-radius, 0), (-length/2+radius, width/2-radius, 90), (-length/2+radius, -width/2+radius, 180), (length/2-radius, -width/2+radius, 270))
    out = []
    for k, (cx, cy, start) in enumerate(corners):
        for j in range(16):
            a = math.radians(start + j*90/16); out.append(Vector((cx + radius*math.cos(a), cy + radius*math.sin(a))))
        end = Vector((cx + radius*math.cos(math.radians(start+90)), cy + radius*math.sin(math.radians(start+90))))
        nx, ny, na = corners[(k+1) % 4]
        begin = Vector((nx + radius*math.cos(math.radians(na)), ny + radius*math.sin(math.radians(na))))
        for j in range(32): out.append(end.lerp(begin, j/32))
    assert len(out) == count
    return out

ZK = [12.35, 16.15, 20.75, 24.85]
RINGS = [resampled(185.6, 141.6, 22.0), resampled(191.4, 147.4, 23.2), resampled(193.5, 149.5, 24.0), resampled(190.0, 146.0, 23.0)]
BASE = resampled(185.0, 141.0, 22.0)
ROOF_OUT, ROOF_IN = resampled(190.0, 146.0, 23.0), resampled(151.0, 110.0, 14.0)

def ring_at(ring, i, fu): return ring[i % N].lerp(ring[(i+1) % N], fu)
def _vn(i):
    t = (RINGS[2][(i+1) % N] - RINGS[2][(i-1) % N]).normalized(); return Vector((t.y, -t.x))      # ring runs counter-clockwise, outward normal = tangent rotated by -90 deg
def outward(i, fu): return _vn(i % N).lerp(_vn((i+1) % N), fu).normalized()
def roof_point(i, fu, t):
    o = ring_at(ROOF_OUT, i, fu); n = ring_at(ROOF_IN, i, fu); q = o.lerp(n, t)
    return Vector((q.x, q.y, 25.02 + 5.8*t))

# ── vertical profile of the skin: wall (ring-exact Hermite through the three lower rings) + convex eave roll (Catmull-Rom in (offset, z)) ──
ROLL = [(-1.05, 16.15), (0.0, 20.75), (0.42, 22.20), (0.85, 23.60), (0.95, 24.60), (0.62, 25.50), (0.05, 26.05), (-0.70, 26.30), (-1.50, 26.35), (-3.00, 26.30), (-4.40, 26.22), (-5.65, 26.18), (-7.00, 26.12)]
SEG = len(ROLL) - 3                       # 10 segments between ROLL[1] and ROLL[11]
SLOPE_TOP = 0.256                         # d(offset)/dz at the top of the wall: continues the rise of the two lower rings so the wall and the roll share a tangent
def cr(p0, p1, p2, p3, t):
    return tuple(0.5*((2*b) + (-a + c)*t + (2*a - 5*b + 4*c - d)*t*t + (-a + 3*b - 3*c + d)*t**3) for a, b, c, d in zip(p0, p1, p2, p3))
def roll_offset(q):
    s = min(max(q, 0.0), 1.0)*SEG; k = min(int(s), SEG-1); t = s - k
    return cr(ROLL[k], ROLL[k+1], ROLL[k+2], ROLL[k+3], t)                       # (offset, z)
def hermite(p0, p1, m0, m1, t, h):
    t2, t3 = t*t, t*t*t
    return (2*t3 - 3*t2 + 1)*p0 + (t3 - 2*t2 + t)*h*m0 + (-2*t3 + 3*t2)*p1 + (t3 - t2)*h*m1
CLEAR = 1.05          # m: the upper stand terraces and seat rows reach the old skin line (they showed through the V9 gaps and poke through a closed skin), so the wall bulges slightly where they are
CUR = {'zone': (0, 1)}
def clear_amount(i, fu, z):
    a, b = CUR['zone']; pos = i + fu; edge = min(pos - a, b - pos) / 3.0; w = max(0.0, min(1.0, edge)); w = w*w*(3 - 2*w)
    h = (1.0 if z <= 19.4 else (0.5 + 0.5*math.cos(math.pi*(z - 19.4)/(20.75 - 19.4)))) if 12.3 <= z <= 20.75 else 0.0     # full clearance up to the terraces (z 17.7), eased out to zero at the roll
    return CLEAR*w*h
def wall_xy(i, fu, z):
    xy = _wall_xy(i, fu, z); return xy + outward(i, fu)*clear_amount(i, fu, z)
def _wall_xy(i, fu, z):
    R = [ring_at(RINGS[k], i, fu) for k in range(3)]; n = outward(i, fu)
    m0 = (R[1] - R[0])/(ZK[1]-ZK[0]); m1 = (R[2] - R[0])/(ZK[2]-ZK[0]); m2 = n*SLOPE_TOP
    if z <= ZK[1]:
        t = (z - ZK[0])/(ZK[1]-ZK[0]); h = ZK[1]-ZK[0]; return hermite(R[0], R[1], m0, m1, t, h)
    t = (z - ZK[1])/(ZK[2]-ZK[1]); h = ZK[2]-ZK[1]; return hermite(R[1], R[2], m1, m2, t, h)
def point(i, fu, key):
    kind, v = key
    if kind == 'w': xy = wall_xy(i, fu, v); return Vector((xy.x, xy.y, v))
    off, z = roll_offset(v); base = ring_at(RINGS[2], i, fu); n = outward(i, fu); xy = base + n*off; p = Vector((xy.x, xy.y, z))
    if v > 0.55:                                                                   # last stretch: blend onto the exact edge of the roof membrane so the two surfaces share vertices
        end = roof_point(i, fu, 0.2); e_off, e_z = roll_offset(1.0); e_xy = base + n*e_off; d = Vector((end.x - e_xy.x, end.y - e_xy.y, end.z - e_z))
        w = min(1.0, (v - 0.55)/0.45); w = w*w*(3 - 2*w); p += d*w
    return p

COLS = [0.0, 0.0035, 0.17, 0.33, 0.5, 0.67, 0.83, 0.9965]     # per module; the module boundary (fu = 0 of the next one) is the vertical joint
G = 0.02                                                        # groove half-width along the profile, m (wall: z; roll: q scaled below)
ROWS = [('w', 12.40, 'E'), ('w', 13.60, ''), ('w', 14.90, ''), ('w', 16.15-G, 'g'), ('w', 16.15, 'J'), ('w', 16.15+G, 'g'), ('w', 17.30, ''), ('w', 18.50, ''), ('w', 19.60, ''), ('w', 20.75-G, 'g'), ('w', 20.75, 'J'),
        ('r', 0.004, 'g'), ('r', 0.07, ''), ('r', 0.14, ''), ('r', 0.196, 'g'), ('r', 0.2, 'J'), ('r', 0.204, 'g'), ('r', 0.30, ''), ('r', 0.40, ''), ('r', 0.50, ''), ('r', 0.596, 'g'), ('r', 0.6, 'J'), ('r', 0.604, 'g'),
        ('r', 0.75, ''), ('r', 0.90, ''), ('r', 1.0, 'E')]
GROOVE, PILLOW = 0.03, 0.05

def build_skin(zone):
    a, b = zone; CUR['zone'] = zone
    cols = []
    for i in range(a, b): cols += [(i, f, 'J' if f == 0.0 else ('g' if f in (0.0035, 0.9965) else '')) for f in COLS]
    cols.append((b, 0.0, 'E'))
    nr, nc = len(ROWS), len(cols)
    pos = [[point(c[0], c[1], (r[0], r[1])) for c in cols] for r in ROWS]
    # outward normals from the undisplaced grid
    nrm = [[None]*nc for _ in range(nr)]
    for y in range(nr):
        for x in range(nc):
            du = pos[y][min(x+1, nc-1)] - pos[y][max(x-1, 0)]; dv = pos[min(y+1, nr-1)][x] - pos[max(y-1, 0)][x]
            nrm[y][x] = du.cross(dv).normalized()
    ref = nrm[3][2]; flip = ref.dot(Vector((pos[3][2].x, pos[3][2].y, 0))) < 0       # one orientation for the whole sheet (the crest of the roll points up, so a per-vertex radial test would be wrong)
    if flip:
        for y in range(nr):
            for x in range(nc): nrm[y][x] = -nrm[y][x]
    # panel coordinates for pillow/groove: joints split the grid into panels
    col_panel = []; k = 0
    for x, c in enumerate(cols):
        col_panel.append(k)
        if c[2] == 'J': k += 1
    # fraction inside the panel between two joints (columns by arc position; rows by index order)
    def span_frac(flags, idx):
        lo = idx
        while lo > 0 and flags[lo] != 'J': lo -= 1
        hi = idx
        while hi < len(flags)-1 and flags[hi] != 'J': hi += 1
        if flags[idx] == 'J' or lo == hi: return None
        return (idx, lo, hi)
    colflags = [c[2] if c[2] != 'E' else 'J' for c in cols]; rowflags = [r[2] if r[2] != 'E' else 'J' for r in ROWS]
    colfrac = []
    for x in range(nc):
        s = span_frac(colflags, x)
        if s is None: colfrac.append(None); continue
        idx, lo, hi = s; colfrac.append((cols[idx][0] + cols[idx][1] - (cols[lo][0] + cols[lo][1]))/max(1e-6, (cols[hi][0] + cols[hi][1] - (cols[lo][0] + cols[lo][1]))))
    rowfrac = []
    for y in range(nr):
        s = span_frac(rowflags, y)
        if s is None: rowfrac.append(None); continue
        idx, lo, hi = s; rowfrac.append((y - lo)/(hi - lo))
    verts = []
    for y in range(nr):
        for x in range(nc):
            p = pos[y][x].copy(); n = nrm[y][x]; d = 0.0
            if colflags[x] == 'J' or rowflags[y] == 'J': d -= GROOVE
            elif colflags[x] == 'g' or rowflags[y] == 'g': d -= GROOVE*0.15
            elif colfrac[x] is not None and rowfrac[y] is not None and ROWS[y][0] == 'w':
                d += PILLOW*(math.sin(math.pi*colfrac[x])**1.2)*(math.sin(math.pi*rowfrac[y])**1.2)
            verts.append(p + n*d)
    return verts, cols, nr, nc, flip

def tiles_uv(cols, nr, nc, verts):
    """Continuous UVs in TILES (≈1.2 m): an integer number of tiles per module column and per panel row, so panel joints coincide with tile edges."""
    u = []; acc = 0.0
    for x, c in enumerate(cols):
        if x == 0: u.append(0.0); continue
        i, fu, f = c; pi, pf, _ = cols[x-1]
        if i == pi: seg = fu - pf
        else: seg = 1.0 - pf + fu
        ring = RINGS[2]; mod_len = (ring[(pi+1) % N] - ring[pi % N]).length; tiles = max(1, round(mod_len/1.2)); acc += seg*tiles; u.append(acc)
    # v: per column cumulative along the profile, rescaled to integer tiles between joints
    v = [[0.0]*nc for _ in range(nr)]
    for x in range(nc):
        acc = 0.0; panel_start = 0; panel_tiles_before = 0.0
        pts = [verts[y*nc + x] for y in range(nr)]
        seg_len = [0.0] + [(pts[y] - pts[y-1]).length for y in range(1, nr)]
        y0 = 0
        flags = [r[2] if r[2] != 'E' else 'J' for r in ROWS]
        for y in range(1, nr):
            if flags[y] == 'J':
                ln = sum(seg_len[y0+1:y+1]); tiles = max(1, round(ln/1.2)); cum = 0.0
                for yy in range(y0, y+1):
                    cum += seg_len[yy] if yy > y0 else 0.0; v[yy][x] = panel_tiles_before + tiles*(cum/ln if ln else 0)
                panel_tiles_before += tiles; y0 = y
        # the groove rows next to a joint belong to the panel they close; leave them as computed
    return u, v

def make_object(name, verts, faces, template, materials, uv=None):
    mesh = bpy.data.meshes.new(name); mesh.from_pydata(verts, [], faces); mesh.update()
    for p in mesh.polygons: p.use_smooth = True
    ob = bpy.data.objects.new(name, mesh)
    for c in template.users_collection: c.objects.link(ob)
    for m in materials: mesh.materials.append(m)
    for k, v in template.items():
        if k in ('v6_group', 'v7_category', 'v7_host'): ob[k] = v
    if uv:
        layer = mesh.uv_layers.new(name='V10_UV')
        for poly in mesh.polygons:
            for li, vi in zip(poly.loop_indices, poly.vertices): layer.data[li].uv = uv[vi]
    return ob

def purge(obj, pred):
    bm = bmesh.new(); bm.from_mesh(obj.data); dead = [f for f in bm.faces if pred(f)]
    bmesh.ops.delete(bm, geom=dead, context='FACES'); bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS')
    bm.to_mesh(obj.data); bm.free(); obj.data.update(); return len(dead)
def ring_index(x, y):
    best, bi = 1e9, 0
    for k, q in enumerate(BASE):
        d = (q.x - x)**2 + (q.y - y)**2
        if d < best: best, bi = d, k
    return bi
def centroid(face, obj):
    c = obj.matrix_world @ face.calc_center_median(); return c.x, c.y

report = {'zones': ZONES}
fac = bpy.data.objects['FACADE_V51_panels']; roof = bpy.data.objects['ROOF_V51_panels']; ribs = bpy.data.objects['ROOF_V51_ribs']
removed = {}
removed['facade'] = purge(fac, lambda f: inzone(f.verts[0].index // 72))
removed['roof'] = purge(roof, lambda f: inzone(f.verts[0].index // 120))
removed['ribs'] = purge(ribs, lambda f: inzone(((f.verts[0].index // 12) // 5) * 4))
for name in ('STRUCT_outer_piers', 'STRUCT_outer_lintel', 'FACADE_base_plinth', 'BASE_V51_frame', 'ROOF_outer_fascia'):
    o = bpy.data.objects[name]
    removed[name] = purge(o, lambda f, o=o: inzone(ring_index(*centroid(f, o))))
report['removed_faces'] = removed

skin_mats = list(fac.data.materials)[:1]; added = {'skin_tris': 0, 'roof_tris': 0}
all_v, all_f, all_uv = [], [], []
for zone in ZONES:
    verts, cols, nr, nc, flip = build_skin(zone); u, v = tiles_uv(cols, nr, nc, verts)
    base = len(all_v); all_v += verts; all_uv += [(u[x], v[y][x]) for y in range(nr) for x in range(nc)]
    for y in range(nr-1):
        for x in range(nc-1):
            i0 = base + y*nc + x; q = (i0, i0 + 1, i0 + nc + 1, i0 + nc); all_f.append(tuple(reversed(q)) if flip else q)
make_object('FACADE_V10_skin', all_v, all_f, fac, skin_mats, uv=all_uv)
added['skin_tris'] = len(all_f)*2; added['skin_verts'] = len(all_v)

# roof membrane: continuous slab (top + bottom + edge walls) from t=0.2 (where the roll ends) to the inner edge, bands of 0.2
rv, rf = [], []
for a, b in ZONES:
    fus = [0.0, 0.17, 0.33, 0.5, 0.67, 0.83]
    cols = [(i, f) for i in range(a, b) for f in fus] + [(b, 0.0)]
    ts = [0.2, 0.4, 0.6, 0.8, 1.0]
    top = [[roof_point(i, f, t) for (i, f) in cols] for t in ts]; nr, nc = len(ts), len(cols); base = len(rv)
    for row in top: rv += row
    bot0 = len(rv)
    for row in top: rv += [Vector((p.x, p.y, p.z - 0.16)) for p in row]
    for y in range(nr-1):
        for x in range(nc-1):
            i0 = base + y*nc + x; rf.append((i0, i0 + 1, i0 + nc + 1, i0 + nc))
            j0 = bot0 + y*nc + x; rf.append((j0 + nc, j0 + nc + 1, j0 + 1, j0))
    for x in range(nc-1):                                   # edge strips (merge edge and inner edge)
        for y in (0, nr-1):
            t0, t1 = base + y*nc + x, base + y*nc + x + 1; b0, b1 = bot0 + y*nc + x, bot0 + y*nc + x + 1
            rf.append((t0, t1, b1, b0) if y == nr-1 else (b0, b1, t1, t0))
    for y in range(nr-1):                                   # zone end caps
        for x, flip in ((0, False), (nc-1, True)):
            t0, t1 = base + y*nc + x, base + (y+1)*nc + x; b0, b1 = bot0 + y*nc + x, bot0 + (y+1)*nc + x
            rf.append((t0, t1, b1, b0) if flip else (b0, b1, t1, t0))
make_object('ROOF_V10_membrane', rv, rf, roof, list(roof.data.materials)[:1])
added['roof_tris'] = len(rf)*2

# columns: slender dark octagonal steel posts about every 9 m of arc, under the skin line, plus a header beam; evidence: drone 3, 8, 72, 76 s and photo 5
steel = bpy.data.materials.get('V10_dark_steel')
if steel is None:
    steel = bpy.data.materials.new('V10_dark_steel'); steel.use_nodes = True; b = steel.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (0.075, 0.082, 0.09, 1); b.inputs['Metallic'].default_value = 0.7; b.inputs['Roughness'].default_value = 0.45
cv, cf = [], []
def prism(cx, cy, z0, z1, r, sides=8):
    k = len(cv)
    for z in (z0, z1):
        for j in range(sides):
            t = math.tau*j/sides + math.pi/sides; cv.append(Vector((cx + r*math.cos(t), cy + r*math.sin(t), z)))
    for j in range(sides): cf.append((k + j, k + (j+1) % sides, k + sides + (j+1) % sides, k + sides + j))
    cf.append(tuple(reversed(range(k, k + sides)))); cf.append(tuple(range(k + sides, k + 2*sides)))
ncols = 0
for a, b in ZONES:
    acc = 9.0
    for i in range(a, b + 1):
        step = (BASE[(i) % N] - BASE[(i-1) % N]).length if i > a else 0.0; acc += step
        if acc >= 9.0 or i == a or i == b:
            p = BASE[i % N]; prism(p.x, p.y, 0.3, 12.3, 0.33); ncols += 1; acc = 0.0
    # header beam: continuous box under the skin (0.5 wide, 0.7 deep) following the base ring
    path = [BASE[i % N] for i in range(a, b + 1)]
    k = len(cv)
    for idx, p in enumerate(path):
        q = BASE[(a + idx + 1) % N] if idx < len(path)-1 else p; r = BASE[(a + idx - 1) % N] if idx > 0 else p
        tvec = (q - r).normalized(); n = Vector((tvec.y, -tvec.x))
        for dz in (11.65, 12.3):
            for dn in (-0.25, 0.25): cv.append(Vector((p.x + n.x*dn, p.y + n.y*dn, dz)))
    m = len(path)
    for idx in range(m-1):
        o0, o1 = k + idx*4, k + (idx+1)*4
        cf += [(o0, o1, o1 + 1, o0 + 1), (o0 + 2, o0 + 3, o1 + 3, o1 + 2), (o0 + 1, o1 + 1, o1 + 3, o0 + 3), (o0, o0 + 2, o1 + 2, o1)]
col_obj = make_object('STRUCT_V10_columns', cv, cf, bpy.data.objects['STRUCT_outer_piers'], [steel])
added['columns'] = ncols
for o in bpy.data.objects:
    if o.name in ('FACADE_V10_skin', 'ROOF_V10_membrane', 'STRUCT_V10_columns'): o['v10_sample'] = True
bpy.ops.wm.save_as_mainfile(filepath=P)
report['added'] = added
print('JSON' + json.dumps(report))
