"""R2 BAKING SAMPLE - shared geometry (run inside Blender, `import bakelib`).  Owner: ASSET (docs/v10/r2/BAKING.md).

ONE small sample, three pieces, all procedural and derived from OUR model's vocabulary (no photograph is reproduced):
  P1  skin campata   2.40 x 3.60 m, two 1.20 m silver strips: quilted diamond relief (cell 0.18 m, as in cladding-v10.js), lap joint + groove, rolled edges, fixing rib with rivets, rust drips.
  P2  concrete stair 3 treads x 2.40 m: formwork board joints, tie holes, nosing chamfer, spalls, a hairline crack, pitting.
  P3  base plate     0.90 x 0.90 m: steel plate on grout, 4 washers + nuts + bolt ends, scratches, rust blooms.
All sizes are ESTIMATED tuning values (no survey): the sample measures a PIPELINE, it does not claim to be the stadium's real detail.
HP = a height field on a dense grid (spacing is a parameter: the coarse version feeds the "geometry instead of normal map" comparison); LP = a handful of quads sharing ONE atlas material.
Frames (Blender metres): front faces look toward -bx (the viewer's side when the camera stands west of the pitch centre); u runs toward -by (viewer's right), v up.  three = (bx, bz, -by)."""
import bpy, bmesh, math, numpy as np
from mathutils import Vector

ATLAS, LM = 1024, 256
GROUND_Z = 0.09                      # PITCH_base top (measured: 0.09)
# atlas regions in pixels, origin bottom-left (v up): (x0, y0, x1, y1)
R1 = (0, 256, 512, 1024)             # P1: 512 x 768 px for 2.4 x 3.6 m = 213.3 px/m (4.7 mm/px)
R2 = (512, 512, 1024, 1024)          # P2: 512 x 512 px, 2.4 m along u -> 213.3 px/m, the unrolled stair profile along v
R3 = (512, 0, 1024, 512)             # P3: 512 x 512 px for 0.9 m = 568.9 px/m (1.8 mm/px)
RN = (0, 0, 512, 256)                # neutral patch: back/sides/caps (flat normal, AO 1, grey)
PXM = 512 / 2.4                      # px per metre on P1/P2
# piece placement (Blender): front plane / centre
P1_BX, P1_BY = 0.0, 0.0              # front plane of the skin panel (it stands on the pitch, depth 0.03 behind it)
P2_BX, P2_BY = 0.0, -4.0             # first riser of the stair
P3_BX, P3_BY = 0.0, 3.8              # centre of the base plate
STAIR = dict(riser=0.18, tread=0.50, steps=3, chamfer=0.015)
PLATE_TOP = 0.075                    # LP box height of P3 above the pitch

# ------------------------------------------------------------------ noise
def _h(ix, iy, seed):
    return np.modf(np.sin(ix * 127.1 + iy * 311.7 + seed * 17.13) * 43758.5453)[0] % 1.0
def vnoise(x, y, seed=0):
    ix, iy = np.floor(x), np.floor(y); fx, fy = x - ix, y - iy
    fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy)
    a, b, c, d = _h(ix, iy, seed), _h(ix + 1, iy, seed), _h(ix, iy + 1, seed), _h(ix + 1, iy + 1, seed)
    return (a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + d * fx) * fy
def fbm(x, y, seed=0):
    return vnoise(x, y, seed) * 0.55 + vnoise(x * 2.3, y * 2.3, seed + 5) * 0.30 + vnoise(x * 5.1, y * 5.1, seed + 9) * 0.15
sstep = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))

# ------------------------------------------------------------------ mesh helpers
def mesh_from_grid(name, V, nu, nv, flip=False):
    """V: (nv, nu, 3) vertex grid -> quad mesh, smooth shaded. Face (i,j)-(i+1,j)-(i+1,j+1)-(i,j+1) has normal du x dv (flip reverses)."""
    me = bpy.data.meshes.new(name)
    me.vertices.add(nu * nv); me.vertices.foreach_set('co', V.reshape(-1, 3).astype(np.float32).ravel())
    ii, jj = np.meshgrid(np.arange(nu - 1), np.arange(nv - 1)); a = (jj * nu + ii).ravel()
    F = np.stack([a, a + 1, a + nu + 1, a + nu], 1)
    if flip: F = F[:, ::-1]
    nf = len(F); me.loops.add(nf * 4); me.polygons.add(nf)
    me.loops.foreach_set('vertex_index', F.astype(np.int32).ravel()); me.polygons.foreach_set('loop_start', np.arange(0, nf * 4, 4, dtype=np.int32))
    me.polygons.foreach_set('use_smooth', np.ones(nf, dtype=bool)); me.update(calc_edges=False); me.validate()
    return me
def add_attr(me, name, arr, kind):
    if kind == 'COLOR':
        a = me.attributes.new(name, 'FLOAT_COLOR', 'POINT'); a.data.foreach_set('color', np.concatenate([arr.reshape(-1, 3), np.ones((arr.size // 3, 1))], 1).astype(np.float32).ravel())
    else:
        a = me.attributes.new(name, 'FLOAT', 'POINT'); a.data.foreach_set('value', arr.reshape(-1).astype(np.float32))
def link(obj, coll='V10BK'):
    c = bpy.data.collections.get(coll) or bpy.data.collections.new(coll)
    if c.name not in bpy.context.scene.collection.children: bpy.context.scene.collection.children.link(c)
    c.objects.link(obj); return obj

# ------------------------------------------------------------------ P1 skin (u 0..2.4, v 0..3.6)
def field_skin(u, v):
    p = 0.18
    a = ((u + v) / p) % 1.0; b = ((u - v) / p) % 1.0
    pill = (np.sin(np.pi * a) * np.sin(np.pi * b)) ** 0.8
    rib_mask = np.exp(-((v - 1.8) / 0.05) ** 2); edge_d = np.minimum(u, 2.4 - u)
    pillow = 0.010 * pill * (1 - np.clip(rib_mask * 1.5, 0, 1)) * sstep(0.012, 0.03, edge_d) * (1 - np.exp(-((u - 1.2) / 0.012) ** 2))
    lap = 0.004 * sstep(-0.004, 0.004, u - 1.2)
    groove = -0.007 * np.exp(-((u - 1.2) / 0.0035) ** 2)
    edge = 0.006 * np.exp(-((edge_d - 0.008) / 0.006) ** 2)
    rib = 0.012 * np.cos(np.clip((v - 1.8) / 0.028, -1, 1) * np.pi / 2) ** 2
    rivets = np.zeros_like(u); rows = [1.8, 0.12, 3.48]
    for rv in rows:
        du = ((u + 0.06) % 0.12) - 0.06; r = np.hypot(du, v - rv)
        rivets = np.maximum(rivets, 0.006 * np.clip(1 - (r / 0.0095) ** 2, 0, 1) ** 0.5)
    can = 0.0015 * np.sin(2 * np.pi * u / 1.2 + 0.5) * np.sin(2 * np.pi * v / 1.8 + 1.0)
    h = pillow + lap + groove + edge + rib + rivets + can
    # colour / roughness / metalness
    strip = np.where(u > 1.2, 1.03, 0.97)
    crease = 1 - pill
    streak = 0.95 + 0.10 * vnoise(u * 38, v * 1.6, 3)
    dirt = np.exp(-((u - 1.2) / 0.012) ** 2) * 0.45 + crease * 0.10 * (1 - rib_mask)
    rust = np.zeros_like(u)
    for rv in rows:
        du = ((u + 0.06) % 0.12) - 0.06
        ridx = np.floor((u + 0.06) / 0.12); pick = (_h(ridx, rv * 10, 31) > (0.35 if rv == 1.8 else 0.8)).astype(float)       # only some rivets bleed
        drip = np.exp(-(du / 0.0055) ** 2) * np.clip((rv - v) / (0.22 if rv == 1.8 else 0.12), 0, 1) * (v < rv) * np.clip(0.4 + vnoise(u * 90 + rv * 5, v * 6, 11), 0, 1) * pick
        rust = np.maximum(rust, drip * (0.75 if rv == 1.8 else 0.4))
    base = np.array([0.60, 0.62, 0.645])
    col = base[None, None, :] * (strip * streak * (1 - dirt))[..., None]
    col = col * (1 - rust[..., None]) + np.array([0.20, 0.10, 0.06])[None, None, :] * rust[..., None]
    rough = np.clip(0.30 + 0.20 * dirt + 0.35 * rust + 0.04 * vnoise(u * 60, v * 60, 4), 0, 1)
    metal = np.clip(1.0 - 0.55 * rust, 0, 1)
    return h, col, rough, metal

def build_hp_skin(d):
    nu, nv = int(2.4 / d) + 1, int(3.6 / d) + 1
    u, v = np.meshgrid(np.linspace(0, 2.4, nu), np.linspace(0, 3.6, nv))
    h, col, rough, metal = field_skin(u, v)
    eu, ev, en = np.array([0, -1, 0.]), np.array([0, 0, 1.]), np.array([-1, 0, 0.])
    O = np.array([P1_BX, P1_BY + 1.2, GROUND_Z])
    V = O + u[..., None] * eu + v[..., None] * ev + h[..., None] * en
    me = mesh_from_grid('V10BK_hp_skin', V, nu, nv)
    add_attr(me, 'col', col, 'COLOR'); add_attr(me, 'rough', rough, 'F'); add_attr(me, 'metal', metal, 'F')
    return link(bpy.data.objects.new('V10BK_hp_skin', me)), nu * nv

# ------------------------------------------------------------------ P2 stair (path s, along u 0..2.4)
def stair_path(smooth=0.0):
    r, t, n, c = STAIR['riser'], STAIR['tread'], STAIR['steps'], STAIR['chamfer']
    pts = [(0.0, 0.0)]
    for k in range(n):
        x0, z0 = k * t, k * r
        pts += [(x0, z0 + r - c), (x0 + c, z0 + r), (x0 + t, z0 + r)]
    pts = np.array(pts)
    return pts
def densify(pts, d):
    seg = np.hypot(*(pts[1:] - pts[:-1]).T); s = np.concatenate([[0], np.cumsum(seg)]); L = s[-1]
    n = int(L / d) + 1; ss = np.linspace(0, L, n)
    return np.stack([np.interp(ss, s, pts[:, 0]), np.interp(ss, s, pts[:, 1])], 1), ss, L
def smooth_polyline(P, sigma_px):
    k = int(sigma_px * 3) * 2 + 1; x = np.arange(k) - k // 2; w = np.exp(-0.5 * (x / sigma_px) ** 2); w /= w.sum()
    out = np.empty_like(P)
    for c in range(2):
        pad = np.pad(P[:, c], (k // 2, k // 2), mode='edge'); out[:, c] = np.convolve(pad, w, mode='valid')
    out[0] = P[0]; out[-1] = P[-1]; return out
def field_stair(s, u, P, N):
    """s,u: (nv,nu) path index grids as arrays (s metres along the path, u metres along the stair); P,N: per-s points and outward normals (nv,2)."""
    zp, xp = P[:, 1][:, None] * np.ones_like(u), P[:, 0][:, None] * np.ones_like(u)
    nx, nz = N[:, 0][:, None] * np.ones_like(u), N[:, 1][:, None] * np.ones_like(u)
    riser = np.abs(nx) > 0.7; tread = np.abs(nz) > 0.7
    r, c = STAIR['riser'], STAIR['chamfer']
    kk = np.floor(zp / r + 1e-6).clip(0, STAIR['steps'] - 1); zl = zp - kk * r      # height inside the step
    boards = np.floor(zl / 0.09)                                                 # three boards per riser (0.18 m)... 9 cm tall: formwork panels
    zb = zl % 0.09
    groove = -0.0012 * np.exp(-((zb) / 0.0025) ** 2) * riser
    bstep = 0.0008 * (_h(boards, kk, 2) - 0.5) * 2 * riser
    holes = np.zeros_like(u); streak = np.zeros_like(u)
    for m in range(4):
        uc = 0.3 + 0.6 * m
        for k in range(STAIR['steps']):
            zc = k * r + 0.09; rr = np.hypot(u - uc, zp - zc) * riser
            holes = holes - 0.012 * np.clip(1 - rr / 0.011, 0, 1) * (rr > 0)
            streak = np.maximum(streak, np.exp(-((u - uc) / 0.01) ** 2) * np.clip((zc - zp) / 0.1, 0, 1) * (zp < zc) * riser * (rr > 0.011))
    pit = -0.0012 * np.clip(vnoise(u * 140, s * 140, 5) - 0.55, 0, 1) / 0.45
    und = 0.0012 * (vnoise(u * 3, s * 3, 6) - 0.5)
    # nosing spalls
    spalls = np.zeros_like(u); spmask = np.zeros_like(u)
    for (su, sk, sr) in [(0.55, 0, 0.03), (1.62, 1, 0.04), (2.1, 2, 0.028), (0.25, 2, 0.022)]:
        zc, xc = sk * r + r, sk * STAIR['tread'] + c
        d = np.hypot(u - su, np.hypot(xp - xc, zp - zc)) ; d = np.hypot(u - su, np.hypot((xp - xc), (zp - zc)))
        blob = sr * (0.8 + 0.4 * vnoise(u * 60, s * 60, 7)) - d
        spalls = np.minimum(spalls, -0.006 * np.clip(blob / (0.35 * sr), 0, 1)); spmask = np.maximum(spmask, np.clip(blob / (0.35 * sr), 0, 1))
    # hairline crack on riser 2
    t = np.linspace(0, 1, 60); cu = 0.5 + 1.1 * t + 0.05 * np.sin(t * 17); cz = STAIR['riser'] + 0.01 + 0.15 * (0.5 + 0.5 * np.sin(t * 9 + 1)) * 0.9
    dist = np.full_like(u, 9.0)
    for a in range(len(t) - 1):
        ax, az, bx, bz = cu[a], cz[a], cu[a + 1], cz[a + 1]; dx, dz = bx - ax, bz - az; l2 = dx * dx + dz * dz
        tt = np.clip(((u - ax) * dx + (zp - az) * dz) / l2, 0, 1); dist = np.minimum(dist, np.hypot(u - (ax + tt * dx), zp - (az + tt * dz)))
    crack = -0.0025 * np.exp(-(dist / 0.0012) ** 2) * riser * (kk == 1)
    h = groove + bstep + holes + pit + und + spalls + crack
    # colour
    base = 0.30 + 0.03 * (_h(boards, kk, 3) - 0.5) * riser + 0.03 * (fbm(u * 4, s * 4, 8) - 0.5)
    cham = (~riser) & (~tread)
    base = base + 0.04 * cham - 0.08 * np.exp(-(dist / 0.003) ** 2) * riser * (kk == 1) - 0.12 * (-holes / 0.012) - 0.04 * streak
    base = np.where(spmask > 0.2, 0.20 + 0.04 * vnoise(u * 80, s * 80, 12), base)
    col = np.stack([base * 1.01, base * 0.995, base * 0.96], -1)
    rough = np.clip(0.88 + 0.07 * (vnoise(u * 50, s * 50, 13) - 0.5) - 0.06 * (spmask > 0.2), 0, 1)
    return h, col, rough, np.zeros_like(u)

def build_hp_stair(d):
    P0, ss, L = densify(stair_path(), d)
    P = smooth_polyline(P0, 0.004 / d)                       # ~4 mm rounding of every corner and of the chamfers
    T = np.gradient(P, axis=0); T /= np.linalg.norm(T, axis=1)[:, None]; N = np.stack([-T[:, 1], T[:, 0]], 1)
    nu = int(2.4 / d) + 1; uu = np.linspace(0, 2.4, nu)
    s, u = np.meshgrid(ss, uu, indexing='ij')                # (nv, nu)
    h, col, rough, metal = field_stair(s, u, P, N)
    V = np.zeros((len(ss), nu, 3))
    V[..., 0] = P_BX() + P[:, 0][:, None] + h * N[:, 0][:, None]
    V[..., 1] = P2_BY + 1.2 - u
    V[..., 2] = GROUND_Z + P[:, 1][:, None] + h * N[:, 1][:, None]
    me = mesh_from_grid('V10BK_hp_stair', V, nu, len(ss))   # columns = u (-by), rows = path: du x ds = (-by) x path points outward (checked in bake_sample.py)
    add_attr(me, 'col', col, 'COLOR'); add_attr(me, 'rough', rough, 'F'); add_attr(me, 'metal', metal, 'F')
    return link(bpy.data.objects.new('V10BK_hp_stair', me)), len(ss) * nu
def P_BX(): return P2_BX

# ------------------------------------------------------------------ P3 base plate (x,y in -0.45..0.45; frame: u = -by, v = +bx)
def sd_round_box(x, y, hx, hy, r):
    qx, qy = np.abs(x) - hx + r, np.abs(y) - hy + r
    return np.hypot(np.maximum(qx, 0), np.maximum(qy, 0)) + np.minimum(np.maximum(qx, qy), 0) - r
def field_plate(x, y):
    dp = sd_round_box(x, y, 0.30, 0.30, 0.02)               # <0 inside the plate
    plate = sstep(0.0035, -0.0035, dp)                      # 1 on the plate (steep rounded wall)
    grout = -0.030 - 0.012 * sstep(0.30, 0.45, np.maximum(np.abs(x), np.abs(y))) + 0.0025 * (fbm(x * 18, y * 18, 21) - 0.5)
    top = -0.0004 * (fbm(x * 70, y * 70, 22)) - 0.0010 * np.clip(0.0, 0, 1)                # mill scale
    h = grout * (1 - plate) + top * plate
    nuts = np.zeros_like(x); wash = np.zeros_like(x); rust = np.zeros_like(x); metalmask = plate.copy()
    for sx in (-1, 1):
        for sy in (-1, 1):
            cx, cy = 0.22 * sx, 0.22 * sy; dx, dy = x - cx, y - cy; r = np.hypot(dx, dy)
            wmask = sstep(0.0365, 0.0335, r); wash = np.maximum(wash, 0.006 * wmask)
            # hexagon: apothem 0.020, rotated 15 deg per bolt
            ang = np.deg2rad(15 + 22 * (sx + sy)); ca, sa = np.cos(ang), np.sin(ang); rx, ry = dx * ca + dy * sa, -dx * sa + dy * ca
            hexd = np.max(np.stack([np.abs(rx * np.cos(k * np.pi / 3) + ry * np.sin(k * np.pi / 3)) for k in range(3)], 0), 0)
            nmask = sstep(0.0205, 0.0185, hexd) * sstep(0.0245, 0.0215, r)
            nuts = np.maximum(nuts, nmask * (0.024 * np.clip((0.0235 - r) / 0.004, 0.25, 1)))
            bolt = np.clip(1 - (r / 0.0115) ** 2, 0, 1) ** 0.5
            nuts = np.maximum(nuts, 0.024 + 0.011 * bolt * (r < 0.0115))
            rust = np.maximum(rust, np.exp(-((r - 0.055) / 0.03) ** 2) * np.clip(fbm(dx * 55, dy * 55, 23) * 1.8 - 0.55, 0, 1))
    h = h + np.where(plate > 0.5, 1, 0) * (wash + nuts)
    # scratches
    sc = np.full_like(x, 9.0)
    for (x0, y0, x1, y1) in [(-0.27, -0.10, 0.20, 0.25), (-0.1, -0.28, 0.28, -0.05), (-0.24, 0.1, -0.02, 0.27)]:
        dx, dy = x1 - x0, y1 - y0; tt = np.clip(((x - x0) * dx + (y - y0) * dy) / (dx * dx + dy * dy), 0, 1); sc = np.minimum(sc, np.hypot(x - (x0 + tt * dx), y - (y0 + tt * dy)))
    h = h - 0.0007 * np.exp(-(sc / 0.0009) ** 2) * plate
    # colour
    steel = np.array([0.34, 0.35, 0.37]); zinc = np.array([0.66, 0.67, 0.68]); conc = np.array([0.38, 0.365, 0.34])
    hw = np.clip((nuts + wash) / 0.01, 0, 1)
    col = conc[None, None, :] * (0.92 + 0.12 * fbm(x * 25, y * 25, 24))[..., None] * (1 - plate[..., None]) + steel[None, None, :] * (0.95 + 0.10 * fbm(x * 40, y * 40, 25))[..., None] * plate[..., None]
    col = col * (1 - hw[..., None] * plate[..., None]) + zinc[None, None, :] * (hw * plate)[..., None]
    rr = np.clip(rust, 0, 1) * (0.6 + 0.4 * plate)
    col = col * (1 - rr[..., None]) + np.array([0.24, 0.12, 0.07])[None, None, :] * rr[..., None]
    col = col * (1 - 0.25 * np.exp(-(sc / 0.0015) ** 2))[..., None]
    rough = np.clip(np.where(plate > 0.5, 0.42, 0.93) + 0.2 * rr + 0.05 * (vnoise(x * 80, y * 80, 26) - 0.5) - 0.12 * hw * plate, 0, 1)
    metal = np.clip(plate * (1 - 0.6 * rr), 0, 1)
    return h, col, rough, metal

def build_hp_plate(d):
    n = int(0.9 / d) + 1; xs = np.linspace(-0.45, 0.45, n)
    uu, vv = np.meshgrid(xs, xs)                              # u runs -by, v runs +bx (viewer's up on the ground)
    # field uses (x,y) = (v?) keep symmetric: use (uu, vv)
    h, col, rough, metal = field_plate(uu, vv)
    V = np.zeros((n, n, 3)); V[..., 0] = P3_BX + vv; V[..., 1] = P3_BY - uu; V[..., 2] = GROUND_Z + PLATE_TOP + h
    me = mesh_from_grid('V10BK_hp_plate', V, n, n)           # du x dv = (-by) x (+bx) = +bz
    add_attr(me, 'col', col, 'COLOR'); add_attr(me, 'rough', rough, 'F'); add_attr(me, 'metal', metal, 'F')
    return link(bpy.data.objects.new('V10BK_hp_plate', me)), n * n

# ------------------------------------------------------------------ LP (one object, one material, UV0 = atlas, UV1 = lightmap)
def px_uv(region, px, py):                                    # pixel inside region (origin bottom-left) -> atlas uv
    return (region[0] + px) / ATLAS, (region[1] + py) / ATLAS
def build_lp(name='V10BK_atlas'):
    bm = bmesh.new(); uv0 = bm.loops.layers.uv.new('atlas'); bm.loops.layers.uv.new('lm')
    X, Y, Z = Vector((1, 0, 0)), Vector((0, 1, 0)), Vector((0, 0, 1))
    def quad(pts, uvs, n):
        """n = expected outward normal; the winding is reversed when it disagrees (so every face is outward by construction)."""
        P = [Vector(p) for p in pts]; nrm = (P[1] - P[0]).cross(P[2] - P[1])
        if nrm.dot(n) < 0: P = P[::-1]; uvs = uvs[::-1]
        f = bm.faces.new([bm.verts.new(p) for p in P])
        for l, uv in zip(f.loops, uvs): l[uv0].uv = uv
        return f
    neutral = [px_uv(RN, 256, 128)] * 4
    # ---- P1: panel shell, the front face carries the detail
    W, H, T = 2.4, 3.6, 0.03
    def P1(u, v, depth=0.0): return (P1_BX + depth, P1_BY + 1.2 - u, GROUND_Z + v)
    quad([P1(0, 0), P1(0, H), P1(W, H), P1(W, 0)], [px_uv(R1, 0, 0), px_uv(R1, 0, 768), px_uv(R1, 512, 768), px_uv(R1, 512, 0)], -X)
    quad([P1(0, 0, T), P1(W, 0, T), P1(W, H, T), P1(0, H, T)], neutral, X)
    quad([P1(0, 0), P1(W, 0), P1(W, 0, T), P1(0, 0, T)], neutral, -Z); quad([P1(0, H), P1(0, H, T), P1(W, H, T), P1(W, H)], neutral, Z)
    quad([P1(0, 0), P1(0, 0, T), P1(0, H, T), P1(0, H)], neutral, Y); quad([P1(W, 0), P1(W, H), P1(W, H, T), P1(W, 0, T)], neutral, -Y)
    # ---- P2: stair prism, the profile is unrolled along v of region R2 (u along the stair = x of the region)
    pts = stair_path(); tang = pts[1:] - pts[:-1]; seglen = np.hypot(*tang.T); sacc = np.concatenate([[0], np.cumsum(seglen)])
    A = lambda u, x, z: (P2_BX + x, P2_BY + 1.2 - u, GROUND_Z + z)
    for i in range(len(pts) - 1):
        y0, y1 = sacc[i] * PXM, sacc[i + 1] * PXM; t = tang[i] / seglen[i]; nrm = Vector((-t[1], 0.0, t[0]))
        quad([A(0, *pts[i]), A(0, *pts[i + 1]), A(2.4, *pts[i + 1]), A(2.4, *pts[i])], [px_uv(R2, 0, y0), px_uv(R2, 0, y1), px_uv(R2, 512, y1), px_uv(R2, 512, y0)], nrm)
    last = pts[-1]
    quad([A(0, last[0], last[1]), A(0, last[0], 0), A(2.4, last[0], 0), A(2.4, last[0], last[1])], neutral, X)
    quad([A(0, 0, 0), A(2.4, 0, 0), A(2.4, last[0], 0), A(0, last[0], 0)], neutral, -Z)
    for u, ny in ((0.0, Y), (2.4, -Y)):                                                                         # end caps (n-gons)
        poly = [A(u, 0, 0)] + [A(u, p[0], p[1]) for p in pts] + [A(u, last[0], 0)]
        P = [Vector(p) for p in poly]; nrm = sum(((P[i] - P[0]).cross(P[(i + 1) % len(P)] - P[0]) for i in range(1, len(P) - 1)), Vector())
        if nrm.dot(ny) < 0: P = P[::-1]
        f = bm.faces.new([bm.verts.new(p) for p in P])
        for l in f.loops: l[uv0].uv = neutral[0]
    # ---- P3: slab 0.9 x 0.9 x PLATE_TOP, the top carries the detail (u = -by, v = +bx)
    def P3(x, y, z): return (P3_BX + y, P3_BY - x, GROUND_Z + z)
    S = 0.45; zt = PLATE_TOP
    quad([P3(-S, -S, zt), P3(S, -S, zt), P3(S, S, zt), P3(-S, S, zt)], [px_uv(R3, 0, 0), px_uv(R3, 512, 0), px_uv(R3, 512, 512), px_uv(R3, 0, 512)], Z)
    quad([P3(-S, -S, 0), P3(-S, S, 0), P3(S, S, 0), P3(S, -S, 0)], neutral, -Z)
    for (a, b) in [((-S, -S), (S, -S)), ((S, -S), (S, S)), ((S, S), (-S, S)), ((-S, S), (-S, -S))]:
        mid = Vector(((a[1] + b[1]) / 2, -(a[0] + b[0]) / 2, 0))
        quad([P3(a[0], a[1], 0), P3(b[0], b[1], 0), P3(b[0], b[1], zt), P3(a[0], a[1], zt)], neutral, mid)
    bm.normal_update()
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    for p in me.polygons: p.use_smooth = False
    ob = bpy.data.objects.new(name, me); link(ob); return ob

def make_lm_uv(ob):
    """Second UV set (lightmap): smart projection, packed in 0..1 without overlap."""
    me = ob.data; me.uv_layers.active = me.uv_layers['lm']
    for o in bpy.context.view_layer.objects: o.select_set(False)
    ob.select_set(True); bpy.context.view_layer.objects.active = ob
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=0.012, area_weight=0.6)
    bpy.ops.object.mode_set(mode='OBJECT'); me.uv_layers.active = me.uv_layers['atlas']
