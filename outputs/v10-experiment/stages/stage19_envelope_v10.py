"""Stage 19 (V10 EXPERIMENT) — WHOLE-RING continuous envelope: one smooth skin, tucked eave, one continuous roof membrane, lattice steel columns.
Runs on a COPY of the blend (IAC_BLEND via outputs/v10-experiment/build.sh). The baseline blend is never written. Seats, ids, rings, sectors, areas, orientation are untouched.

Method change versus the 192-panel V9 skin and the zone sample of cycle 2:
  * ONE continuous closed surface (periodic spline through the V9 ring points, 4 subdivisions per module, analytic smooth normals, continuous UVs in tiles of ≈1.2 m).
    No geometric grooves or pillows: panel joints, embossing and tone are the job of the material (src/cladding-v10.js), driven by the continuous UVs and world metres.
  * The skin offset is NOT a free "bulge": base profile = the V9 ring-exact photographic profile (V5.1 fit: rings at z 12.35/16.15/20.75), plus a delta that is derived from the
    MEASURED structure (the outermost vertices of every non-skin object between z 12 and 25, work/v10/exp/envelope_scan: Upper_ROW_11 sticks out of the V9 skin line by up to 1.15 m
    at z≈17.5 in 56 modules, STRUCT_upper_back_wall by 0.6-0.9 m at z≈12.4) + a cladding stand-off (ESTIMATED 0.25 m: clips + sub-frame). The delta is dilated and smoothed
    along the ring and in height so the surface stays one convex shell.
  * Eave: no thick roll sitting on top of the roof (cycle 2): the wall barrels out to a crest (z≈22) and TUCKS under the roof edge with a rounded shoulder that ends exactly on the
    roof's outer edge (photos 5 and 7: smooth barrel, thin flashing line at the roof edge).
  * Roof: one continuous membrane (thickness 0.16 m) over the whole ring from the outer edge to the inner edge, same vertices as the skin at the shared edge.
  * Lower structure: slender dark lattice columns (two chords + X bracing) every ≈9 m on the V9 base ring, header beam; the white piers, lintel, plinth and concrete frame are removed.
Objects written: FACADE_V10_skin, ROOF_V10_membrane, STRUCT_V10_columns (names the viewer already knows). Removed (whole objects): FACADE_V51_panels, ROOF_V51_panels, ROOF_V51_ribs,
ROOF_outer_fascia, STRUCT_outer_piers, STRUCT_outer_lintel, FACADE_base_plinth, BASE_V51_frame.
Every dimension is an ESTIMATE from images without scale unless marked VERIFIED (model data)."""
import bpy, bmesh, math, json, os
import numpy as np
from mathutils import Vector

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..'))
P = os.environ.get('IAC_BLEND', ROOT + '/outputs/iacovone-v4-professional.blend')
bpy.ops.wm.open_mainfile(filepath=P)
N = 192; SUB = 4
STANDOFF = 0.25          # m, ESTIMATED: cladding clips + sub-frame between the structure and the visible skin

def resampled(length, width, radius):
    corners = ((length/2-radius, width/2-radius, 0), (-length/2+radius, width/2-radius, 90), (-length/2+radius, -width/2+radius, 180), (length/2-radius, -width/2+radius, 270))
    out = []
    for k, (cx, cy, start) in enumerate(corners):
        for j in range(16):
            a = math.radians(start + j*90/16); out.append((cx + radius*math.cos(a), cy + radius*math.sin(a)))
        end = (cx + radius*math.cos(math.radians(start+90)), cy + radius*math.sin(math.radians(start+90)))
        nx, ny, na = corners[(k+1) % 4]
        begin = (nx + radius*math.cos(math.radians(na)), ny + radius*math.sin(math.radians(na)))
        for j in range(32): out.append((end[0] + (begin[0]-end[0])*j/32, end[1] + (begin[1]-end[1])*j/32))
    assert len(out) == N
    return np.array(out)

ZK = [12.35, 16.15, 20.75]
RINGS = [resampled(185.6, 141.6, 22.0), resampled(191.4, 147.4, 23.2), resampled(193.5, 149.5, 24.0)]
BASE = resampled(185.0, 141.0, 22.0)
ROOF_OUT, ROOF_IN = resampled(190.0, 146.0, 23.0), resampled(151.0, 110.0, 14.0)

# ── periodic Catmull-Rom through ring points: smooth silhouette, analytic tangent ──
def cr_ring(ring, i, f):
    i = int(i) % N; p0, p1, p2, p3 = ring[(i-1) % N], ring[i], ring[(i+1) % N], ring[(i+2) % N]
    f2, f3 = f*f, f*f*f
    pos = 0.5*((2*p1) + (-p0 + p2)*f + (2*p0 - 5*p1 + 4*p2 - p3)*f2 + (-p0 + 3*p1 - 3*p2 + p3)*f3)
    tan = 0.5*((-p0 + p2) + (2*(2*p0 - 5*p1 + 4*p2 - p3))*f + 3*(-p0 + 3*p1 - 3*p2 + p3)*f2)
    return pos, tan
def outward_n(tan):
    t = tan/np.linalg.norm(tan); return np.array([t[1], -t[0]])      # ring runs counter-clockwise: outward = tangent rotated by -90 deg

# ── 1. measured structure requirement (VERIFIED model data): outermost non-skin vertices vs the V9 skin line ──
R2 = RINGS[2]
T2 = np.roll(R2, -1, 0) - np.roll(R2, 1, 0); T2 /= np.linalg.norm(T2, axis=1)[:, None]; NRM2 = np.stack([T2[:, 1], -T2[:, 0]], 1)
OFF = [((RINGS[k] - R2)*NRM2).sum(1) for k in range(3)]       # V9 ring offsets relative to ring 2, along its normal
def v9_skin(i, z):
    if z <= ZK[0]: return OFF[0][i]
    if z <= ZK[1]: t = (z - ZK[0])/(ZK[1]-ZK[0]); return OFF[0][i] + (OFF[1][i]-OFF[0][i])*t
    t = min(1, (z - ZK[1])/(ZK[2]-ZK[1])); return OFF[1][i] + (OFF[2][i]-OFF[1][i])*t
ZB0, ZBS, NZB = 12.0, 0.5, 26
need = np.full((N, NZB), -9.0)            # required skin offset (rel. ring 2) at bin centres = structure + stand-off; -9 = no structure near the skin
for ob in bpy.data.objects:
    n = ob.name
    if ob.type != 'MESH' or n.startswith(('URB', 'ENV', 'FACADE_', 'ROOF', 'SIGN', 'BASE_V51', 'V10U_', 'PILOT', 'BLDG', 'OSM')) or 'ROOF' in n: continue
    me = ob.data; k = len(me.vertices)
    if not k: continue
    a = np.empty(k*3); me.vertices.foreach_get('co', a); a = a.reshape(-1, 3)
    M = np.array(ob.matrix_world); a = (M[:3, :3] @ a.T).T + M[:3, 3]
    a = a[(a[:, 2] > ZB0) & (a[:, 2] < ZB0 + NZB*ZBS)]
    if not len(a): continue
    idx = np.empty(len(a), int)
    for s in range(0, len(a), 2000): idx[s:s+2000] = ((a[s:s+2000, None, :2] - R2[None, :, :])**2).sum(2).argmin(1)
    o = ((a[:, :2] - R2[idx])*NRM2[idx]).sum(1)
    zi = ((a[:, 2] - ZB0)/ZBS).astype(int)
    for j in range(len(a)):
        zc = ZB0 + (zi[j] + 0.5)*ZBS
        if o[j] > 2.0: continue                                  # not part of the stadium (neighbouring buildings, pilot block): the measured maximum structure excess is 1.15 m
        if o[j] - v9_skin(idx[j], zc) > -1.2:                         # only structure that is near or beyond the skin line matters
            need[idx[j], zi[j]] = max(need[idx[j], zi[j]], o[j] + STANDOFF)

# ── 2. base profile + structure delta, dilated and smoothed so the shell stays one convex surface ──
def hermite(p0, p1, m0, m1, t, h):
    t2, t3 = t*t, t*t*t
    return (2*t3 - 3*t2 + 1)*p0 + (t3 - 2*t2 + t)*h*m0 + (-2*t3 + 3*t2)*p1 + (t3 - t2)*h*m1
SLOPE_TOP = 0.256            # d(offset)/dz at the top of the wall: continues the rise of the two lower rings
def base_off(i, z):          # offsets relative to ring 2 along ring-2 normal (i = module index, may be fractional via interpolation outside)
    o0, o1, o2 = OFF[0][i], OFF[1][i], 0.0
    m0 = (o1 - o0)/(ZK[1]-ZK[0]); m1 = (o2 - o0)/(ZK[2]-ZK[0]); m2 = SLOPE_TOP
    if z <= ZK[1]: return hermite(o0, o1, m0, m1, (z - ZK[0])/(ZK[1]-ZK[0]), ZK[1]-ZK[0])
    return hermite(o1, o2, m1, m2, (z - ZK[1])/(ZK[2]-ZK[1]), ZK[2]-ZK[1])
WALL_ZS = [12.40] + [12.5 + 0.5*k for k in range(17)] + [20.75]       # 12.5 … 20.5
zc_bins = np.array([ZB0 + (b + 0.5)*ZBS for b in range(NZB)])
delta = np.zeros((N, NZB))
for b, zc in enumerate(zc_bins):
    if zc > 20.75: continue
    for i in range(N):
        if need[i, b] > -8: delta[i, b] = max(0.0, need[i, b] - base_off(i, max(zc, ZK[0])))
raw = delta.copy()
def dilate_i(a, r):
    out = a.copy()
    for s in range(-r, r+1): out = np.maximum(out, np.roll(a, s, 0))
    return out
def gauss_i(a, sig):
    r = int(3*sig) + 1; k = np.exp(-0.5*(np.arange(-r, r+1)/sig)**2); k /= k.sum(); out = np.zeros_like(a)
    for s, w in zip(range(-r, r+1), k): out += w*np.roll(a, s, 0)
    return out
def gauss_z(a, sig):
    r = int(3*sig) + 1; k = np.exp(-0.5*(np.arange(-r, r+1)/sig)**2); k /= k.sum(); pad = np.pad(a, ((0, 0), (r, r)), mode='edge'); out = np.zeros_like(a)
    for s, w in zip(range(-r, r+1), k): out += w*pad[:, r+s:r+s+a.shape[1]]
    return out
delta = dilate_i(delta, 4); delta = gauss_i(delta, 2.5)
pad = lambda a: np.pad(a, ((0, 0), (1, 1)), mode='edge'); delta = np.maximum(delta, gauss_z(np.maximum.reduce([delta, pad(delta)[:, :-2], pad(delta)[:, 2:]]), 1.6))
delta = np.maximum(delta, raw)
def delta_at(i, fu, z):
    # conservative: the value of a row is the max over every height bin it can touch (±0.5 m) and over the two modules it spans, so no structure vertex ever ends up outside the skin
    bs = [b for b in range(NZB) if abs(zc_bins[b] - z) <= 0.75]
    d = max(delta[i % N, b] for b in bs) if bs else 0.0
    d = max(d, max(delta[(i+1) % N, b] for b in bs) if bs else 0.0)
    fade = 1.0 if z <= 19.0 else 0.5 + 0.5*math.cos(math.pi*(min(z, 20.75) - 19.0)/(20.75 - 19.0))      # the structure never asks for anything near the eave: ease to zero at the crest
    return d*fade

# ── 2b. one convex shell per module: concave majorant (upper hull) of base+structure requirement along the height, then smoothed with the end values/slopes preserved ──
def upper_hull(zs, vs):
    pts = list(zip(zs, vs)); hull = []
    for p in pts:
        while len(hull) >= 2 and (hull[-1][0]-hull[-2][0])*(p[1]-hull[-2][1]) - (hull[-1][1]-hull[-2][1])*(p[0]-hull[-2][0]) >= 0: hull.pop()
        hull.append(p)
    return np.interp(zs, [h[0] for h in hull], [h[1] for h in hull])
def smooth_odd(vals, sig_rows):
    v = np.asarray(vals); r = int(3*sig_rows) + 1; kk = np.exp(-0.5*(np.arange(-r, r+1)/sig_rows)**2); kk /= kk.sum()
    pad = np.concatenate([2*v[0] - v[1:r+1][::-1], v, 2*v[-1] - v[-r-1:-1][::-1]]); return np.convolve(pad, kk, mode='valid')
PROF = np.zeros((N, len(WALL_ZS))); WZ = np.array(WALL_ZS)
for i in range(N):
    vals = np.array([base_off(i, z) + delta_at(i, 0.0, z) for z in WALL_ZS]); hull = upper_hull(WZ, vals); sm = smooth_odd(hull, 1.6)
    taper = np.sin(np.pi*(WZ - WZ[0])/(WZ[-1] - WZ[0]))**0.5; deficit = max(0.0, float(np.max((hull - sm)*(taper > 0.05)))); PROF[i] = sm + deficit*taper
ZINDEX = {z: k for k, z in enumerate(WALL_ZS)}

# ── 3. eave: barrel crest then tuck under the roof edge (rounded shoulder), CR in (offset, z) ──
ROLL = [(-1.05, 16.15), (0.0, 20.75), (0.30, 22.0), (0.22, 23.2), (-0.40, 24.15), (-1.20, 24.80), (-1.75, 25.02), (-2.60, 25.14)]
SEG = len(ROLL) - 3
def cr(p0, p1, p2, p3, t):
    return tuple(0.5*((2*b) + (-a + c)*t + (2*a - 5*b + 4*c - d)*t*t + (-a + 3*b - 3*c + d)*t**3) for a, b, c, d in zip(p0, p1, p2, p3))
def roll_offset(q):
    s = min(max(q, 0.0), 1.0)*SEG; k = min(int(s), SEG-1); t = s - k
    return cr(ROLL[k], ROLL[k+1], ROLL[k+2], ROLL[k+3], t)
def roof_point(i, fu, t):
    o = cr_ring(ROOF_OUT, i, fu)[0]; n = cr_ring(ROOF_IN, i, fu)[0]; q = o + (n - o)*t
    return Vector((q[0], q[1], 25.02 + 5.8*t))
def skin_point(i, fu, key):
    pos, tan = cr_ring(R2, i, fu); n = outward_n(tan)
    kind, v = key
    if kind == 'w':
        k = ZINDEX[v]; off = PROF[i % N, k]*(1-fu) + PROF[(i+1) % N, k]*fu; xy = pos + n*off; return Vector((xy[0], xy[1], v))
    off, z = roll_offset(v); xy = pos + n*off; p = Vector((xy[0], xy[1], z))
    if v > 0.7:                                                  # last stretch lands exactly on the outer edge of the roof membrane (shared vertices)
        end = roof_point(i, fu, 0.0); e_off, e_z = roll_offset(1.0); e_xy = pos + n*e_off; d = Vector((end.x - e_xy[0], end.y - e_xy[1], end.z - e_z))
        w = min(1.0, (v - 0.7)/0.3); w = w*w*(3 - 2*w); p += d*w
    return p
def base_off_f(i, fu, z):
    a, b = base_off(i % N, z), base_off((i+1) % N, z); return a*(1-fu) + b*fu

ROWS = [('w', z) for z in WALL_ZS] + [('r', 0.1*k) for k in range(1, 11)]
fs = [k/SUB for k in range(SUB)]
cols = [(i, f) for i in range(N) for f in fs] + [(0, 0.0)]            # last column duplicates the first (UV seam), normals are set analytically from the periodic grid
nr, nc = len(ROWS), len(cols)
pos = np.zeros((nr, nc, 3))
for y, key in enumerate(ROWS):
    for x, (i, f) in enumerate(cols): pos[y, x] = skin_point(i, f, key)
# analytic smooth normals from the periodic grid
nrm = np.zeros_like(pos); core = nc - 1
for y in range(nr):
    for x in range(core):
        du = pos[y, (x+1) % core] - pos[y, (x-1) % core]; dv = pos[min(y+1, nr-1), x] - pos[max(y-1, 0), x]
        c = np.cross(du, dv); nrm[y, x] = c/np.linalg.norm(c)
nrm[:, core] = nrm[:, 0]
mid = nrm[len(WALL_ZS)//2, 0]; flip = np.dot(mid, np.array([pos[len(WALL_ZS)//2, 0, 0], pos[len(WALL_ZS)//2, 0, 1], 0])) < 0
if flip: nrm = -nrm
# UVs: u = arc length along ring 2 (m) / tile, with an integer number of tiles around the ring; v = arc length along the profile from the base (m) / tile
arc = [0.0]
for x in range(1, nc): arc.append(arc[-1] + np.linalg.norm(cr_ring(R2, cols[x][0], cols[x][1])[0] - cr_ring(R2, cols[x-1][0], cols[x-1][1])[0]))
total = arc[-1]; tiles = max(1, round(total/1.2)); TILE = total/tiles
uv = np.zeros((nr, nc, 2))
for x in range(nc):
    acc = 0.0
    for y in range(nr):
        if y: acc += np.linalg.norm(pos[y, x] - pos[y-1, x])
        uv[y, x] = (arc[x]/TILE, acc/TILE)

def make_object(name, verts, faces, template, materials, uv_layer=None, normals=None, smooth=True):
    mesh = bpy.data.meshes.new(name); mesh.from_pydata([tuple(v) for v in verts], [], faces); mesh.update()
    for p in mesh.polygons: p.use_smooth = smooth
    ob = bpy.data.objects.new(name, mesh)
    for c in template.users_collection: c.objects.link(ob)
    for m in materials: mesh.materials.append(m)
    for k, v in template.items():
        if k in ('v6_group', 'v7_category', 'v7_host'): ob[k] = v
    if uv_layer is not None:
        layer = mesh.uv_layers.new(name='V10_UV')
        for poly in mesh.polygons:
            for li, vi in zip(poly.loop_indices, poly.vertices): layer.data[li].uv = tuple(uv_layer[vi])
    if normals is not None: mesh.normals_split_custom_set_from_vertices([tuple(n) for n in normals])
    ob['v10_exp'] = True
    return ob

fac = bpy.data.objects['FACADE_V51_panels']; roof = bpy.data.objects['ROOF_V51_panels']; piers = bpy.data.objects['STRUCT_outer_piers']
skin_mat = list(fac.data.materials)[:1]; roof_mat = list(roof.data.materials)[:1]
verts, normals, uvs = [], [], []
for y in range(nr):
    for x in range(nc): verts.append(pos[y, x]); normals.append(nrm[y, x]); uvs.append(uv[y, x])
faces = []
for y in range(nr-1):
    for x in range(nc-1):
        i0 = y*nc + x; q = (i0, i0 + 1, i0 + nc + 1, i0 + nc); faces.append(tuple(reversed(q)) if flip else q)
make_object('FACADE_V10_skin', verts, faces, fac, skin_mat, uv_layer=uvs, normals=normals)

# roof membrane: continuous closed ring slab, 2 columns per module, bands t = 0 … 1
rv, rf, ruv = [], [], []
fus = [0.0, 0.5]; rcols = [(i, f) for i in range(N) for f in fus]; nrc = len(rcols); ts = [0.0, 0.1, 0.25, 0.4, 0.55, 0.7, 0.85, 1.0]
top = [[roof_point(i, f, t) for (i, f) in rcols] for t in ts]; nrr = len(ts)
for row in top: rv += list(row)
bot0 = len(rv)
for row in top: rv += [Vector((p.x, p.y, p.z - 0.16)) for p in row]
def wrap(y, x): return y*nrc + (x % nrc)
for y in range(nrr-1):
    for x in range(nrc):
        rf.append((wrap(y, x), wrap(y, x+1), wrap(y+1, x+1), wrap(y+1, x)))                                       # top (up)
        rf.append((bot0 + wrap(y+1, x), bot0 + wrap(y+1, x+1), bot0 + wrap(y, x+1), bot0 + wrap(y, x)))          # bottom (down)
for x in range(nrc):                                                                                              # outer edge (t=0) and inner edge (t=1) walls
    rf.append((bot0 + wrap(0, x), bot0 + wrap(0, x+1), wrap(0, x+1), wrap(0, x)))
    rf.append((wrap(nrr-1, x), wrap(nrr-1, x+1), bot0 + wrap(nrr-1, x+1), bot0 + wrap(nrr-1, x)))
rcheck = Vector((rv[wrap(3, 10)].x, rv[wrap(3, 10)].y, 0))
roof_ob = make_object('ROOF_V10_membrane', rv, rf, roof, roof_mat)
# make sure the top faces point up (flip all if the first top face points down)
me = roof_ob.data; me.update()
if me.polygons[0].normal.z < 0:
    bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.reverse_faces(bm, faces=bm.faces); bm.to_mesh(me); bm.free()

# lower structure: lattice steel columns (two chords + X bracing) every ≈9 m on the V9 base ring + header beam; evidence: drone 3, 8, 72, 76 s and photo 5 (V/lattice legs under the skin)
steel = bpy.data.materials.get('V10_dark_steel')
if steel is None:
    steel = bpy.data.materials.new('V10_dark_steel'); steel.use_nodes = True; b = steel.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (0.075, 0.082, 0.09, 1); b.inputs['Metallic'].default_value = 0.7; b.inputs['Roughness'].default_value = 0.45
cv, cf = [], []
def tube(a, b, r, sides=6):
    a = Vector(a); b = Vector(b); d = (b - a); L = d.length
    if L < 1e-6: return
    d.normalize(); u = d.cross(Vector((0, 0, 1)))
    if u.length < 1e-4: u = d.cross(Vector((1, 0, 0)))
    u.normalize(); w = d.cross(u); k = len(cv)
    for e in (a, b):
        for j in range(sides):
            t = math.tau*j/sides; cv.append(e + u*(r*math.cos(t)) + w*(r*math.sin(t)))
    for j in range(sides): cf.append((k + j, k + (j+1) % sides, k + sides + (j+1) % sides, k + sides + j))
    cf.append(tuple(reversed(range(k, k + sides)))); cf.append(tuple(range(k + sides, k + 2*sides)))
ncols = 0; acc = 9.0; Z0, Z1 = 0.3, 12.3
for i in range(N):
    acc += np.linalg.norm(BASE[i] - BASE[i-1])
    if acc >= 9.0:
        acc = 0.0; p, tn = cr_ring(BASE, i, 0.0); n = outward_n(tn); t = tn/np.linalg.norm(tn)
        c = lambda dn, dz, dt=0.0: Vector((p[0] + n[0]*dn + t[0]*dt, p[1] + n[1]*dn + t[1]*dt, dz))
        tube(c(-0.40, Z0), c(-0.40, Z1), 0.11); tube(c(0.40, Z0), c(0.40, Z1), 0.11)             # two chords 0.8 m apart (ESTIMATED)
        for z in (Z0, 4.3, 8.3):
            tube(c(-0.40, z), c(0.40, z + 4.0), 0.05); tube(c(0.40, z), c(-0.40, z + 4.0), 0.05)  # X bracing
        for z in (4.3, 8.3): tube(c(-0.40, z), c(0.40, z), 0.05)
        ncols += 1
# header beam under the skin (continuous box 0.5 wide, 0.65 deep) following the base ring
k = len(cv)
for i in range(N):
    p, tn = cr_ring(BASE, i, 0.0); n = outward_n(tn)
    for dz in (11.65, 12.3):
        for dn in (-0.25, 0.25): cv.append(Vector((p[0] + n[0]*dn, p[1] + n[1]*dn, dz)))
for i in range(N):
    o0, o1 = k + i*4, k + ((i+1) % N)*4
    cf += [(o0, o1, o1 + 1, o0 + 1), (o0 + 2, o0 + 3, o1 + 3, o1 + 2), (o0 + 1, o1 + 1, o1 + 3, o0 + 3), (o0, o0 + 2, o1 + 2, o1)]
make_object('STRUCT_V10_columns', cv, cf, piers, [steel], smooth=False)

# remove the V9 objects this envelope replaces (whole objects)
removed = {}
for name in ('FACADE_V51_panels', 'ROOF_V51_panels', 'ROOF_V51_ribs', 'ROOF_outer_fascia', 'STRUCT_outer_piers', 'STRUCT_outer_lintel', 'FACADE_base_plinth', 'BASE_V51_frame'):
    o = bpy.data.objects.get(name)
    if o is None: continue
    removed[name] = len(o.data.polygons); me = o.data; bpy.data.objects.remove(o, do_unlink=True)
    if me.users == 0: bpy.data.meshes.remove(me)
# the plain grey rear wall of the stand body showed behind the columns (cycle 2: 'muro basso pieno'); in the photos the zone under the skin is a dark open void with steel: dark recess material
rw = bpy.data.objects.get('STRUCT_rear_wall')
if rw is not None:
    dm = bpy.data.materials.get('V10_dark_recess')
    if dm is None:
        dm = bpy.data.materials.new('V10_dark_recess'); dm.use_nodes = True; bd = dm.node_tree.nodes['Principled BSDF']
        bd.inputs['Base Color'].default_value = (0.035, 0.038, 0.042, 1); bd.inputs['Roughness'].default_value = 0.92; bd.inputs['Metallic'].default_value = 0.0
    rw.data.materials.clear(); rw.data.materials.append(dm)
bpy.ops.wm.save_as_mainfile(filepath=P)
rep = {'removed_faces': removed, 'skin_tris': len(faces)*2, 'skin_verts': len(verts), 'roof_tris': len(rf)*2, 'columns': ncols, 'column_tris': len(cf)*2,
       'tile_m': round(TILE, 4), 'structure_modules_needing_delta': int((raw.max(1) > 0.02).sum()), 'delta_max_raw_m': round(float(raw.max()), 3), 'delta_max_smoothed_m': round(float(delta.max()), 3), 'flip': bool(flip)}
print('JSON' + json.dumps(rep))
print('EXP delta raw/smoothed per z-bin (max over ring):', [(round(float(zc_bins[b]), 2), round(float(raw[:, b].max()), 2), round(float(delta[:, b].max()), 2)) for b in range(NZB) if delta[:, b].max() > 0.01])
