"""Stage 17 (V10) — URBAN PILOT: ONE building rebuilt from photographic evidence (private references p1/p3/p9, see docs/v10/V10_ENVIRONMENT_PILOT.md).
Run AFTER stage16 and BEFORE stage8:  IAC_BLEND=<copy of the .blend> blender -b --python stage17_building_photo_v10.py
Target footprint: OSM way 397712292 (L-shaped block, 63 m slab + wing, 17 m from the stadium apron). EVIDENCE: footprint VERIFIED (OSM); that THIS footprint is the block seen in the photos is ESTIMATED
(same typology and position relative to the stadium, no survey). Storeys (ground + 3), balcony type, colours, roof furniture: OBSERVED in the photos of the same typology, dimensions ESTIMATED.
What the photos show and the model reproduces: white painted plaster · red/white chequered base panels at the ground floor · deep concrete eave (cornice) · continuous white balcony slabs with solid
parapets and brown-red doors · narrow stair-core window strip · AC units · striped awnings on a few balconies · flat roofs: bright membrane on the front block, dark bitumen on the wing, white stair box with
a red-brown door and stepped service boxes.
Outputs: URB_pilot_397712292_LOD0/1/2 in BUILDINGS_ADJACENT (the extruded URB_building_397712292 is removed). Same material pair as the V9 pilots (plaster + atlas) -> no new textures except the four atlas cells."""
import os, sys, math, random, re, json
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.abspath(os.path.join(HERE, '..', '..'))
OSM_ID = os.environ.get('V10_BUILDING_ID', '397712292')
BLEND = os.environ.get('IAC_BLEND', ROOT + '/outputs/iacovone-v4-professional.blend')
# the helpers (Builder, Frame, atlas/plaster quads, AO bake, winding report, materials) live in stage16: execute its definitions without its main loop
_src = open(HERE + '/stage16_building_pilot_v9.py').read()
_src = _src.split('# ---- materials')[0].replace("P = ROOT + '/outputs/iacovone-v4-professional.blend'", "P = os.environ.get('IAC_BLEND', ROOT + '/outputs/iacovone-v4-professional.blend')")
os.environ['PILOT_IDS'] = OSM_ID
exec(compile(_src, 'stage16_helpers', 'exec'))
CELLS.update({'redpanel': (0, 3), 'browndoor': (1, 3), 'stripes': (2, 3), 'bitumen': (3, 3)})
TAGS = {0: (0.97, 0.95, 0.90), 1: (0.80, 0.24, 0.17), 2: (0.97, 0.97, 0.96)}      # plaster tint by face tag: 0 painted white · 1 red base panel · 2 bright roof membrane

# ---- parameters (metres, ESTIMATED from the photos) ------------------------------------------------------------------------------------------
FLOORS = 4; H_GROUND = 3.1; H_FLOOR = 2.95; Z_TOP = H_GROUND + H_FLOOR * (FLOORS - 1); PARAPET_H = 0.55; H_TOP = Z_TOP + PARAPET_H
BAY = 3.6; BAND_H = 1.35; MODULE = 1.2; BAL_D = 1.65; SLAB_T = 0.26; PARA_H = 1.08; EAVE_OUT = 1.05; EAVE_T = 0.52     # V10 refinement: deeper balcony slabs, thicker solid parapets, deeper eave (the first pilot read as thin lines at mid distance)
WIN_W, WIN_H, WIN_SILL = 1.15, 1.45, 0.95; DOOR_W, DOOR_H = 0.95, 2.15

def face_tag(B, f, tag):
    if f is None: return None
    f[B.bm.faces.layers.int.get('tag')] = tag; return f
def pq(B, a, b, c, d, s0, s1, z0, z1, tag=0):
    return face_tag(B, B.quad(a, b, c, d, M_PLASTER, [(s0 / 2.0, z0 / 2.0), (s1 / 2.0, z0 / 2.0), (s1 / 2.0, z1 / 2.0), (s0 / 2.0, z1 / 2.0)]), tag)

def roof_faces(B, poly, z, split=None, up=True):
    """tessellated roof polygon; `split` = (point, direction) bisects it so the bright membrane and the bitumen meet along a straight line"""
    flat = [Vector((x, y, z)) for x, y in poly]
    tris = []
    for ai, bi_, ci in geometry.tessellate_polygon([flat]):
        tri = [flat[ai], flat[bi_], flat[ci]]
        if (tri[1] - tri[0]).cross(tri[2] - tri[0]).z < 0: tri.reverse()
        tris.append(tri)
    mesh = bmesh.new(); uvl = mesh.loops.layers.uv.verify()
    for tri in tris: mesh.faces.new([mesh.verts.new(p) for p in tri])
    if split:
        geom = mesh.verts[:] + mesh.edges[:] + mesh.faces[:]
        bmesh.ops.bisect_plane(mesh, geom=geom, plane_co=Vector((*split[0], z)), plane_no=Vector((*split[1], 0)), clear_inner=False, clear_outer=False)
    out = []
    for f in mesh.faces:
        c = f.calc_center_median(); side = (c.x - split[0][0]) * split[1][0] + (c.y - split[0][1]) * split[1][1] if split else 0.0
        out.append(([v.co.copy() for v in f.verts], 'white' if side >= 0 else 'dark'))
    mesh.free()
    for pts, kind in out:
        if kind == 'white': face_tag(B, B.face(pts, M_PLASTER, [(p.x / 2.0, p.y / 2.0) for p in pts]), 2)
        else: B.face(pts, M_ATLAS, [cell_uv('bitumen', 0.5, 0.5)] * len(pts))

def box_world(B, ring_frame, s0, s1, d0, d1, z0, h, name='plaster', door=None, tag=0):
    """service box on the roof, in the local frame F of the roof's longest edge (s along, d inward)"""
    F = ring_frame; P = lambda s, d, z: F.P(s, z, -d)
    def side(sa, da, sb, db, nm):
        if name == 'plaster': pq(B, P(sb, db, z0), P(sa, da, z0), P(sa, da, z0 + h), P(sb, db, z0 + h), 0, 3, z0, z0 + h, tag)
        else: atlas_quad(B, P(sb, db, z0), P(sa, da, z0), P(sa, da, z0 + h), P(sb, db, z0 + h), name)
    side(s0, d0, s1, d0, 'f'); side(s1, d0, s1, d1, 'r'); side(s1, d1, s0, d1, 'b'); side(s0, d1, s0, d0, 'l')
    atlas_quad(B, P(s0, d0, z0 + h), P(s1, d0, z0 + h), P(s1, d1, z0 + h), P(s0, d1, z0 + h), 'concrete')
    if door:                                                              # (edge 'f' side, centred): brown-red door
        sc, w, hh = door; atlas_quad(B, P(sc - w / 2, d0 - 0.015, z0), P(sc + w / 2, d0 - 0.015, z0), P(sc + w / 2, d0 - 0.015, z0 + hh), P(sc - w / 2, d0 - 0.015, z0 + hh), 'browndoor')

def build_photo(lod, seed):
    rec = FOOT[OSM_ID]; ring = [tuple(p) for p in rec['rings'][0]]
    if sum(ring[i][0] * ring[(i + 1) % len(ring)][1] - ring[(i + 1) % len(ring)][0] * ring[i][1] for i in range(len(ring))) < 0: ring.reverse()
    rnd = random.Random(seed); B = Builder(); n = len(ring); B.bm.faces.layers.int.new('tag')       # the layer must exist before the first face is created
    fz = [0.0, H_GROUND] + [H_GROUND + H_FLOOR * k for k in range(1, FLOORS)]; stats = {'balcony_runs': 0, 'ac_units': 0, 'awnings': 0}
    for i in range(n):
        a, b = ring[i], ring[(i + 1) % n]; F = Frame(a, b); L = F.L; P = F.P
        if L < 0.05: continue
        sd = street_facing(a, b); street = sd < 24.0
        deck = L >= 20.0                                  # long facades carry the continuous balconies (front) — the rear ones keep a lighter rhythm
        nb = max(1, round((L - 1.2) / BAY)) if L > 5 else 0; bay = (L - 1.2) / nb if nb else 0
        core = nb // 2 if (deck and nb >= 5) else -1      # stair-core bay: flush, tall narrow window strip, entrance below
        # ---- storey walls with openings -----------------------------------------------------------------------------------------------
        for fi in range(FLOORS):
            z0, z1 = fz[fi], fz[fi + 1]; ops = []
            if nb and lod <= 1:
                for bi in range(nb):
                    sc = 0.6 + (bi + 0.5) * bay
                    if bi == core:
                        if fi == 0: ops.append((sc - 0.7, sc + 0.7, 0.0, 2.3, 'door', bi))
                        else: ops.append((sc - 0.35, sc + 0.35, z0 + 0.35, z1 - 0.35, 'strip', bi))
                    elif fi == 0:
                        if street and deck and bi % 6 == 1: ops.append((sc - 1.3, sc + 1.3, 0.0, 2.35, 'garage', bi))
                        else: ops.append((sc - WIN_W / 2, sc + WIN_W / 2, z0 + 1.55, z0 + 1.55 + 0.9, 'window', bi))
                    else:
                        # two openings per bay: window + balcony door (door side alternates a little, like the photos)
                        flip = (bi + fi) % 3 == 0
                        wc = sc + (0.65 if flip else -0.65) * bay / BAY * 0.9; dc = sc - (0.65 if flip else -0.65) * bay / BAY * 0.9
                        if deck: ops.append((dc - DOOR_W / 2, dc + DOOR_W / 2, z0 + 0.02, z0 + DOOR_H, 'door_bal', bi)); ops.append((wc - WIN_W / 2 * 0.9, wc + WIN_W / 2 * 0.9, z0 + WIN_SILL, z0 + WIN_SILL + WIN_H, 'window', bi))
                        else: ops.append((sc - WIN_W / 2, sc + WIN_W / 2, z0 + WIN_SILL, z0 + WIN_SILL + WIN_H, 'window', bi))
                ops.sort(key=lambda o: o[0])
            if not ops: pq(B, P(0, z0), P(L, z0), P(L, z1), P(0, z1), 0, L, z0, z1); continue
            s_prev = 0.0
            for (s0, s1, zs, zh, kind, bi) in ops:
                if s0 > s_prev + 1e-3: pq(B, P(s_prev, z0), P(s0, z0), P(s0, z1), P(s_prev, z1), s_prev, s0, z0, z1)
                if zs > z0 + 1e-3: pq(B, P(s0, z0), P(s1, z0), P(s1, zs), P(s0, zs), s0, s1, z0, zs)
                if z1 > zh + 1e-3: pq(B, P(s0, zh), P(s1, zh), P(s1, z1), P(s0, z1), s0, s1, zh, z1)
                dep = 0.26 if lod == 0 else 0.0
                if lod == 0:
                    pq(B, P(s0, zs, -dep), P(s0, zs, 0), P(s0, zh, 0), P(s0, zh, -dep), 0, dep, zs, zh)
                    pq(B, P(s1, zs, 0), P(s1, zs, -dep), P(s1, zh, -dep), P(s1, zh, 0), 0, dep, zs, zh)
                    if kind in ('window', 'strip', 'garage'): pq(B, P(s0, zs, 0), P(s1, zs, 0), P(s1, zs, -dep), P(s0, zs, -dep), s0, s1, 0, dep)
                    pq(B, P(s0, zh, -dep), P(s1, zh, -dep), P(s1, zh, 0), P(s0, zh, 0), s0, s1, 0, dep)
                    if kind in ('window', 'strip'):
                        gd = -0.17
                        atlas_quad(B, P(s0 + 0.05, zs + 0.05, gd), P(s1 - 0.05, zs + 0.05, gd), P(s1 - 0.05, zh - 0.05, gd), P(s0 + 0.05, zh - 0.05, gd), 'glass')
                        fw = 0.08; fd = -0.11
                        for (x0, z0f, x1, z1f) in ((s0, zs, s1, zs + fw), (s0, zh - fw, s1, zh), (s0, zs, s0 + fw, zh), (s1 - fw, zs, s1, zh), ((s0 + s1) / 2 - 0.025, zs, (s0 + s1) / 2 + 0.025, zh)):
                            atlas_quad(B, P(x0, z0f, fd), P(x1, z0f, fd), P(x1, z1f, fd), P(x0, z1f, fd), 'frame')
                        if kind == 'window':                                                               # projecting concrete sill (davanzale) with a drip shadow below
                            atlas_quad(B, P(s0 - 0.08, zs, 0.14), P(s1 + 0.08, zs, 0.14), P(s1 + 0.08, zs - 0.06, 0.14), P(s0 - 0.08, zs - 0.06, 0.14), 'concrete')
                            atlas_quad(B, P(s0 - 0.08, zs, 0.0), P(s1 + 0.08, zs, 0.0), P(s1 + 0.08, zs, 0.14), P(s0 - 0.08, zs, 0.14), 'concrete')
                        if kind == 'window' and fi >= 1:                                                   # roller-shutter box + partly lowered brown slats (like the photos)
                            atlas_quad(B, P(s0 - 0.04, zh + 0.03, 0.13), P(s1 + 0.04, zh + 0.03, 0.13), P(s1 + 0.04, zh + 0.30, 0.13), P(s0 - 0.04, zh + 0.30, 0.13), 'box')
                            atlas_quad(B, P(s0 - 0.04, zh + 0.03, 0.0), P(s1 + 0.04, zh + 0.03, 0.0), P(s1 + 0.04, zh + 0.03, 0.13), P(s0 - 0.04, zh + 0.03, 0.13), 'box')
                            atlas_quad(B, P(s0 - 0.04, zh + 0.30, 0.13), P(s1 + 0.04, zh + 0.30, 0.13), P(s1 + 0.04, zh + 0.30, 0.0), P(s0 - 0.04, zh + 0.30, 0.0), 'box')
                            for gs in (s0 - 0.02, s1 + 0.02): atlas_quad(B, P(gs, zs, -0.04), P(gs + 0.035, zs, -0.04), P(gs + 0.035, zh, -0.04), P(gs, zh, -0.04), 'frame')   # shutter guide rails
                            t = rnd.choice([0, 0, 0.3, 0.45, 0.7, 1.0, 0, 0.2, 0.55])
                            if t > 0: atlas_quad(B, P(s0 + 0.03, zh - t * (zh - zs), -0.07), P(s1 - 0.03, zh - t * (zh - zs), -0.07), P(s1 - 0.03, zh, -0.07), P(s0 + 0.03, zh - t * 0 , -0.07), 'slats', repeat=(1, max(0.2, t)))
                            if fi >= 1 and rnd.random() < 0.28:                                            # split AC unit beside the window
                                ac = s1 + 0.12 if s1 + 0.7 < L else s0 - 0.62
                                atlas_quad(B, P(ac, zs + 0.2, 0.0), P(ac + 0.5, zs + 0.2, 0.0), P(ac + 0.5, zs + 0.55, 0.0), P(ac, zs + 0.55, 0.0), 'unit'); stats['ac_units'] += 1
                    elif kind in ('door_bal', 'door', 'garage'):
                        atlas_quad(B, P(s0, zs, -0.10), P(s1, zs, -0.10), P(s1, zh, -0.10), P(s0, zh, -0.10), 'browndoor')
                else:
                    face = {'window': 'winface', 'strip': 'winface'}.get(kind, 'browndoor')
                    atlas_quad(B, P(s0, zs, 0.015), P(s1, zs, 0.015), P(s1, zh, 0.015), P(s0, zh, 0.015), face, repeat=(1, 1))
                s_prev = max(s_prev, s1)
            if s_prev < L - 1e-3: pq(B, P(s_prev, z0), P(L, z0), P(L, z1), P(s_prev, z1), s_prev, L, z0, z1)
        atlas_quad(B, P(0, 0, 0.07), P(L, 0, 0.07), P(L, 0.16, 0.07), P(0, 0.16, 0.07), 'concrete')                                   # concrete footing: reads as a contact line at the foot of the wall
        # ---- chequered base band (front facades): red / white painted panels 1.2 m wide ---------------------------------------------------
        if deck and lod <= 1:
            for k in range(int(L // MODULE)):
                s0, s1 = k * MODULE, (k + 1) * MODULE
                if lod == 0: face_tag(B, B.quad(P(s0, 0, 0.012), P(s1, 0, 0.012), P(s1, BAND_H, 0.012), P(s0, BAND_H, 0.012), M_PLASTER, [(0, 0), (0.6, 0), (0.6, 0.67), (0, 0.67)]), 1 if k % 2 == 0 else 0)
                else: face_tag(B, B.quad(P(s0, 0, 0.01), P(s1, 0, 0.01), P(s1, BAND_H, 0.01), P(s0, BAND_H, 0.01), M_PLASTER, [(0, 0), (0.6, 0), (0.6, 0.67), (0, 0.67)]), 1 if k % 2 == 0 else 0)
        # ---- continuous balconies on the long facades ----------------------------------------------------------------------------------
        if deck and lod <= 1 and nb:
            segs = [(0.35, L - 0.35)] if core < 0 else [(0.35, 0.6 + core * bay - 0.12), (0.6 + (core + 1) * bay + 0.12, L - 0.35)]
            for fi in range(1, FLOORS):
                zt = fz[fi]; zb = zt - SLAB_T
                for (sa, sb) in segs:
                    stats['balcony_runs'] += 1
                    atlas_quad(B, P(sa, zt, 0), P(sb, zt, 0), P(sb, zt, BAL_D), P(sa, zt, BAL_D), 'concrete')                           # top
                    atlas_quad(B, P(sa, zb, BAL_D), P(sb, zb, BAL_D), P(sb, zt, BAL_D), P(sa, zt, BAL_D), 'concrete')                     # front edge
                    atlas_quad(B, P(sa, zb, 0), P(sb, zb, 0), P(sb, zb, BAL_D), P(sa, zb, BAL_D), 'concrete')                              # soffit
                    atlas_quad(B, P(sa, zb, 0), P(sa, zb, BAL_D), P(sa, zt, BAL_D), P(sa, zt, 0), 'concrete')
                    atlas_quad(B, P(sb, zb, BAL_D), P(sb, zb, 0), P(sb, zt, 0), P(sb, zt, BAL_D), 'concrete')
                    zp = zt + PARA_H; dp = BAL_D - 0.09                                                                                      # solid white parapet + concrete cap
                    pq(B, P(sa, zt, dp + 0.075), P(sb, zt, dp + 0.075), P(sb, zp, dp + 0.075), P(sa, zp, dp + 0.075), sa, sb, zt, zp)
                    if lod == 0:
                        pq(B, P(sb, zt, dp - 0.075), P(sa, zt, dp - 0.075), P(sa, zp, dp - 0.075), P(sb, zp, dp - 0.075), sa, sb, zt, zp)
                        pq(B, P(sa, zt, dp - 0.075), P(sa, zt, dp + 0.075), P(sa, zp, dp + 0.075), P(sa, zp, dp - 0.075), 0, 0.15, zt, zp)
                        pq(B, P(sb, zt, dp + 0.075), P(sb, zt, dp - 0.075), P(sb, zp, dp - 0.075), P(sb, zp, dp + 0.075), 0, 0.15, zt, zp)
                        atlas_quad(B, P(sa - 0.04, zp, dp + 0.12), P(sb + 0.04, zp, dp + 0.12), P(sb + 0.04, zp, dp - 0.12), P(sa - 0.04, zp, dp - 0.12), 'concrete')           # cap with a drip edge
                        atlas_quad(B, P(sa - 0.04, zp - 0.05, dp + 0.12), P(sb + 0.04, zp - 0.05, dp + 0.12), P(sb + 0.04, zp, dp + 0.12), P(sa - 0.04, zp, dp + 0.12), 'concrete')
                    else:
                        atlas_quad(B, P(sa, zp, dp + 0.08), P(sb, zp, dp + 0.08), P(sb, zp, dp - 0.08), P(sa, zp, dp - 0.08), 'concrete')
                    if lod == 0 and rnd.random() < 0.30 and sb - sa > 6:                                                                      # striped awning on one balcony in ten
                        sc = sa + rnd.uniform(1.5, sb - sa - 4.0); stats['awnings'] += 1
                        atlas_quad(B, P(sc, zt + 1.55, BAL_D - 0.1), P(sc + 2.6, zt + 1.55, BAL_D - 0.1), P(sc + 2.6, zt + 1.05, BAL_D - 0.1), P(sc, zt + 1.05, BAL_D - 0.1), 'stripes', repeat=(2, 1))
        # ---- cornice: deep concrete eave on the front facades, light fascia elsewhere ------------------------------------------------------
        zc0 = Z_TOP - EAVE_T; out = EAVE_OUT if deck else 0.16
        atlas_quad(B, P(0, zc0, out), P(L, zc0, out), P(L, Z_TOP, out), P(0, Z_TOP, out), 'concrete')
        atlas_quad(B, P(0, zc0, 0), P(L, zc0, 0), P(L, zc0, out), P(0, zc0, out), 'concrete')
        atlas_quad(B, P(0, Z_TOP, out), P(L, Z_TOP, out), P(L, Z_TOP, 0), P(0, Z_TOP, 0), 'concrete')
        pq(B, P(0, Z_TOP), P(L, Z_TOP), P(L, H_TOP), P(0, H_TOP), 0, L, Z_TOP, H_TOP)                                                     # parapet outer face
        atlas_quad(B, P(0, H_TOP, -0.02), P(L, H_TOP, -0.02), P(L, H_TOP, 0.07), P(0, H_TOP, 0.07), 'concrete')
    # ---- parapet inner faces + roofs (bright membrane on the front block, dark bitumen on the rest) ------------------------------------------
    inner = inset_ring(ring, 0.22)
    for i in range(n):
        a, b = Vector((*inner[i], 0)), Vector((*inner[(i + 1) % n], 0)); d = b - a; L = d.length
        if L < 1e-3: continue
        u = d / L; nin = Vector((-u.y, u.x, 0)); z0, z1 = Z_TOP + 0.02, H_TOP
        B.quad(a + Vector((0, 0, z1)), b + Vector((0, 0, z1)), b + Vector((0, 0, z0)), a + Vector((0, 0, z0)), M_PLASTER, [(0, z1 / 2), (L / 2, z1 / 2), (L / 2, z0 / 2), (0, z0 / 2)])
    # long axis of the footprint -> the front block is the first 38 % of it
    pts = [Vector(p) for p in ring]; ci = max(range(n), key=lambda k: (pts[(k + 1) % n] - pts[k]).length); ax = (pts[(ci + 1) % n] - pts[ci]).normalized(); axis2 = (ax.x, ax.y)
    proj = [(p - pts[ci]).dot(ax) for p in pts]; lo, hi = min(proj), max(proj); cut = lo + (hi - lo) * 0.40
    split = ((pts[ci].x + ax.x * cut, pts[ci].y + ax.y * cut), axis2)
    if lod <= 1: roof_faces(B, inner, Z_TOP + 0.02, split=split)
    else: roof_faces(B, inner, Z_TOP + 0.02, split=split)
    # ---- roof furniture (LOD0 only): stair box with red-brown door, stepped service boxes on the dark wing, water tanks, roof AC units, masts ---------------
    if lod == 0:
        F = Frame(ring[ci], ring[(ci + 1) % n]); Lr = F.L; zr = Z_TOP + 0.02
        s_front = lambda f: lo_s + (hi_s - lo_s) * f
        lo_s, hi_s = 0.0, Lr
        box_world(B, F, Lr * 0.12, Lr * 0.12 + 3.1, 3.2, 6.0, zr, 2.65, door=(Lr * 0.12 + 1.55, 0.95, 2.05))                 # stair box (front block)
        box_world(B, F, Lr * 0.12 + 4.2, Lr * 0.12 + 5.6, 3.6, 4.9, zr, 1.2)                                                 # tank housing
        for k in range(3): box_world(B, F, Lr * (0.50 + 0.14 * k), Lr * (0.50 + 0.14 * k) + 4.2 - k * 0.9, 3.0, 5.4 - k * 0.4, zr, 1.9 - k * 0.45)   # stepped boxes on the wing
        sb0 = Lr * 0.12; atlas_quad(B, F.P(sb0 - 0.25, zr + 2.65, -2.95), F.P(sb0 + 3.35, zr + 2.65, -2.95), F.P(sb0 + 3.35, zr + 2.65, -6.25), F.P(sb0 - 0.25, zr + 2.65, -6.25), 'concrete')          # stair-box roof slab overhangs the walls
        for k in range(2):                                                                                                      # round water tanks
            cs, cd = Lr * 0.62 + k * 2.4, 8.2; r = 0.7
            for j in range(8):
                a0, a1 = math.tau * j / 8, math.tau * (j + 1) / 8
                atlas_quad(B, F.P(cs + r * math.cos(a1), zr, -(cd + r * math.sin(a1))), F.P(cs + r * math.cos(a0), zr, -(cd + r * math.sin(a0))), F.P(cs + r * math.cos(a0), zr + 1.5, -(cd + r * math.sin(a0))), F.P(cs + r * math.cos(a1), zr + 1.5, -(cd + r * math.sin(a1))), 'unit')
        for k in range(3): box_world(B, F, Lr * 0.36 + k * 3.1, Lr * 0.36 + k * 3.1 + 0.9, 2.4, 3.1, zr, 0.95, name='unit')   # ventilation hoods
        for k in range(5): box_world(B, F, Lr * 0.30 + k * 2.6, Lr * 0.30 + k * 2.6 + 0.8, 7.4, 7.9, zr, 0.55, name='unit')
        for k in range(3):                                                                                                    # thin TV masts (observed in the photos)
            m = F.P(Lr * (0.22 + 0.2 * k), zr, -9.0); atlas_quad(B, m + Vector((-0.03, 0, 0)), m + Vector((0.03, 0, 0)), m + Vector((0.03, 0, 3.4)), m + Vector((-0.03, 0, 3.4)), 'rail')
    B.bm.normal_update()
    return B, ring, H_TOP, stats

def bake_color_v10(B, ring, rng_seed):
    """same corner-AO + splash-zone dirt as stage16, but the plaster tint comes from the face tag (white / red panel / bright roof)"""
    bm = B.bm; bm.faces.ensure_lookup_table(); tagl = bm.faces.layers.int.get('tag')
    verts = [Vector(v.co) for v in bm.verts]; tris = []; idx = {v.index: i for i, v in enumerate(bm.verts)}
    for f in bm.faces:
        vs = [idx[v.index] for v in f.verts]
        for k in range(1, len(vs) - 1): tris.append((vs[0], vs[k], vs[k + 1]))
    g = 120.0; base = len(verts); verts += [Vector((-g + ring[0][0], -g + ring[0][1], -0.02)), Vector((g + ring[0][0], -g + ring[0][1], -0.02)), Vector((g + ring[0][0], g + ring[0][1], -0.02)), Vector((-g + ring[0][0], g + ring[0][1], -0.02))]
    tris += [(base, base + 1, base + 2), (base, base + 2, base + 3)]
    bvh = BVHTree.FromPolygons(verts, tris); dirs = []
    for i in range(40):
        u = (i + 0.5) / 40; r = math.sqrt(u); th = i * 2.399963229728653; dirs.append(Vector((r * math.cos(th), r * math.sin(th), math.sqrt(1 - u))))
    for f in bm.faces:
        nrm = f.normal; up = Vector((0, 0, 1)) if abs(nrm.z) < 0.9 else Vector((1, 0, 0)); t = nrm.cross(up).normalized(); bb = nrm.cross(t)
        tag = f[tagl] if tagl else 0; tc = TAGS.get(tag, TAGS[0]) if f.material_index == M_PLASTER else (1.0, 1.0, 1.0)
        for l in f.loops:
            p = l.vert.co + nrm * 0.03; occ = 0.0
            for d in dirs:
                w = t * d.x + bb * d.y + nrm * d.z; hit = bvh.ray_cast(p, w, 3.5)
                if hit[0] is not None: occ += 1.0 - (hit[3] / 3.5) * 0.8
            ao = max(0.26, 1.0 - 1.25 * occ / len(dirs)); z = l.vert.co.z
            streak = max(0.0, math.sin(l.vert.co.x * 6.3 + l.vert.co.y * 5.1 + math.sin(z * 0.9) * 0.6)) ** 6 * 0.07 * min(1.0, z / 3.0)          # rain streaks that run down from sills and slabs
            tone = 0.965 + 0.05 * ((hash((round(f.calc_center_median().x, 1), round(f.calc_center_median().y, 1), round(f.calc_center_median().z, 1))) % 97) / 97.0)    # plaster tone varies from panel to panel
            dirt = (1.0 - 0.24 * max(0.0, 1.0 - z / 1.2) - 0.05 * (math.sin(l.vert.co.x * 2.7 + l.vert.co.y * 2.1) * 0.5 + 0.5) - 0.07 * max(0.0, 1.0 - (H_TOP - z) / 1.2) - streak) * tone
            l[B.col] = (tc[0] * ao * dirt, tc[1] * ao * dirt, tc[2] * ao * dirt, 1.0)

m_pl = bpy.data.materials['URB_pilot_plaster']; m_at = bpy.data.materials['URB_pilot_atlas']
for name in [o.name for o in bpy.data.objects if o.name in ('URB_building_' + OSM_ID,) or re.match(rf'^URB_pilot_{OSM_ID}_LOD\d$', o.name)]: bpy.data.objects.remove(bpy.data.objects[name], do_unlink=True)
report = {}; seed = int(OSM_ID) % 100000
for lod in (0, 1, 2):
    B, ring, H, stats = build_photo(lod, seed)
    if lod < 2: bake_color_v10(B, ring, seed)
    else:
        tagl = B.bm.faces.layers.int.get('tag')
        for f in B.bm.faces:
            tc = TAGS.get(f[tagl] if tagl else 0, TAGS[0]) if f.material_index == M_PLASTER else (1.0, 1.0, 1.0); k = 0.84 if abs(f.normal.z) < 0.5 else 1.0
            for l in f.loops: l[B.col] = (tc[0] * k, tc[1] * k, tc[2] * k, 1.0)
    tri = B.tris; wr = winding_report(B, ring) if lod == 0 else None
    props = {'v6_group': 'urban', 'evidence': 'estimated', 'osm_id': OSM_ID, 'v7_layer': 'A', 'footprint_evidence': 'verified (OSM)', 'height_evidence': 'estimated (4 storeys observed in photos, storey height estimated)',
             'v10_reconstruction': 'photographic pilot: typology OBSERVED in private reference photos; the match with this footprint is ESTIMATED; not a replica of a surveyed building',
             'zone': FOOT[OSM_ID].get('zone'), 'height_m': round(H, 2), 'v9_lod': lod, 'v9_lod_max_m': [280, 520, 99999][lod], 'v10_pilot': True, 'v9_pilot': False, 'v9_extension': False, 'v9_small': False}
    ob = to_object(B, f'URB_pilot_{OSM_ID}_LOD{lod}', [m_pl, m_at], props)
    report[f'LOD{lod}'] = {'tris': tri, 'verts': len(ob.data.vertices), 'winding': wr, **(stats if lod == 0 else {})}
OUT = os.environ.get('IAC_BLEND_OUT', BLEND)
bpy.ops.wm.save_as_mainfile(filepath=OUT)
print('JSON' + json.dumps(report))
