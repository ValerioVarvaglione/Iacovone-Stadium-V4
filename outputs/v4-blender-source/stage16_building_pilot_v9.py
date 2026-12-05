"""Stage 16 (V9) — PROFESSIONAL BUILDING PILOT: one building rebuilt as architecture instead of an extruded footprint with a texture of windows.
Target: OSM way 397710526 (3 floors, 68 x 16 m, 33 m from the forecourt, the long slab that fills the lower left of the hero view).
EVIDENCE: footprint VERIFIED (OSM). Height 9.35 m ESTIMATED (V4 rule). Everything else — bays, balconies, shutters, terrace, colours — is an ESTIMATED Mediterranean reconstruction:
no photograph of this building was obtainable (docs/V7_URBAN_REFERENCE_BOARD.md, docs/V9_ENVIRONMENT_PILOT.md). It must never be presented as a replica of the real building.
Parts (LOD0): plinth in stone, plaster wall with real openings (reveals 22 cm), window frames + glass, roller-shutter boxes with partly lowered slats, balconies with slab and
railings on the street-facing facades, cornice, parapet with coping, flat roof terrace (stair head, water tanks, service units). Materials PBR: plaster (ambientCG, CC0, tiled) + ONE
procedural atlas (pbr/pilot_atlas_*.jpg, original work) for every detail -> 2 materials. Baked: per-corner ambient occlusion + plaster dirt, stored in COLOR_0.
LOD1 (> 280 m): flat walls with window/railing decals from the atlas, slab balconies, cornice, parapet. LOD2 (> 520 m): extruded block with plaster only.
Run: blender -b --python stage16_building_pilot_v9.py   (after stage15, before stage8)"""
import bpy, bmesh, json, math, os, sys, random
from mathutils import Vector, geometry
from mathutils.bvhtree import BVHTree
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from pbrlib import make_pbr
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.abspath(os.path.join(HERE, '..', '..')); P = ROOT + '/outputs/iacovone-v4-professional.blend'
TARGET = os.environ.get('PILOT_IDS', '397710526,397711233,397709786,397712252,397711532,397710706,397711550,397712202').split(',')    # first = THE pilot (LOD0 up to 280 m); the others are extensions validated after the pilot
PALETTE = [(0.93, 0.89, 0.80), (0.92, 0.82, 0.64), (0.88, 0.70, 0.56), (0.84, 0.84, 0.82), (0.90, 0.86, 0.72), (0.95, 0.93, 0.88)]      # cream · ochre · terracotta-pink · grey-white · sand · white (aerial references, docs/V7_REFERENCE_REGISTRY.md)
FOOT = json.load(open(HERE + '/v9_data/footprints.json'))
GP = json.load(open(ROOT + '/work/v9/ground_polys.json'))
SMALL_IDS = [k for k, v in FOOT.items() if v['zmax'] <= 4.0 and k not in TARGET]
bpy.ops.wm.open_mainfile(filepath=P)

# ---- parameters (metres) -------------------------------------------------------------------------------------------------------------------
PLINTH, DEPTH, PARAPET, CORNICE_H, CORNICE_OUT = 0.9, 0.22, 0.85, 0.28, 0.16
BAY_TARGET, WIN_W, WIN_SILL, WIN_H = 3.4, 1.25, 0.88, 1.45
DOOR_W, DOOR_H, BAL_DEPTH, BAL_T, RAIL_H, BALUSTER_STEP = 0.95, 2.2, 1.15, 0.14, 1.0, 0.19
TINT = (0.93, 0.89, 0.80)
CELLS = {'frame': (0, 0), 'glass': (1, 0), 'slats': (2, 0), 'rail': (3, 0), 'stone': (0, 1), 'roof': (1, 1), 'concrete': (2, 1), 'metal': (3, 1), 'winface': (0, 2), 'railface': (1, 2), 'unit': (2, 2), 'box': (3, 2)}
M_PLASTER, M_ATLAS = 0, 1

def cell_uv(name, u, v):
    cx, cy = CELLS[name]; m = 0.012
    return (cx * 0.25 + m + u * (0.25 - 2 * m), 1.0 - (cy + 1) * 0.25 + m + v * (0.25 - 2 * m))

class Builder:
    def __init__(self):
        self.bm = bmesh.new(); self.uv = self.bm.loops.layers.uv.verify(); self.col = self.bm.loops.layers.float_color.new('Col'); self.tris = 0
    def face(self, pts, mat, uvs, color=(1, 1, 1)):
        try: f = self.bm.faces.new([self.bm.verts.new(p) for p in pts])
        except ValueError: return None
        f.material_index = mat
        for l, uv in zip(f.loops, uvs): l[self.uv].uv = uv; l[self.col] = (*color, 1.0)
        self.tris += len(pts) - 2
        return f
    def quad(self, a, b, c, d, mat, uva, color=(1, 1, 1)):
        """a,b,c,d counter-clockwise seen from the front; uva = 4 uv pairs"""
        return self.face([a, b, c, d], mat, uva, color)

def plaster_quad(B, a, b, c, d, s0, s1, z0, z1):
    B.quad(a, b, c, d, M_PLASTER, [(s0 / 2.0, z0 / 2.0), (s1 / 2.0, z0 / 2.0), (s1 / 2.0, z1 / 2.0), (s0 / 2.0, z1 / 2.0)])
def atlas_quad(B, a, b, c, d, name, flipv=False, repeat=(1, 1)):
    uv = [cell_uv(name, 0, 0), cell_uv(name, repeat[0], 0), cell_uv(name, repeat[0], repeat[1]), cell_uv(name, 0, repeat[1])]
    B.quad(a, b, c, d, M_ATLAS, uv)
def atlas_box(B, lo, hi, name, faces='lrtbf'):
    """axis-aligned local box [x0,y0,z0]..[x1,y1,z1] in world coordinates (already world axes)"""
    x0, y0, z0 = lo; x1, y1, z1 = hi
    P = lambda x, y, z: Vector((x, y, z))
    for sel, pts in (('t', (P(x0, y0, z1), P(x1, y0, z1), P(x1, y1, z1), P(x0, y1, z1))), ('b', (P(x0, y1, z0), P(x1, y1, z0), P(x1, y0, z0), P(x0, y0, z0))),
                     ('f', (P(x0, y0, z0), P(x1, y0, z0), P(x1, y0, z1), P(x0, y0, z1))), ('k', (P(x1, y1, z0), P(x0, y1, z0), P(x0, y1, z1), P(x1, y1, z1))),
                     ('l', (P(x0, y1, z0), P(x0, y0, z0), P(x0, y0, z1), P(x0, y1, z1))), ('r', (P(x1, y0, z0), P(x1, y1, z0), P(x1, y1, z1), P(x1, y0, z1)))):
        if sel in faces or sel == 'k' and 'k' in faces: atlas_quad(B, *pts, name)

class Frame:
    """local frame of one facade edge: s along the edge, d outward, z up"""
    def __init__(self, a, b):
        self.a = Vector((a[0], a[1], 0)); d = Vector((b[0] - a[0], b[1] - a[1], 0)); self.L = d.length; self.u = d / self.L; self.n = Vector((self.u.y, -self.u.x, 0))
    def P(self, s, z, d=0.0): return self.a + self.u * s + self.n * d + Vector((0, 0, z))

def inset_ring(ring, t):
    n = len(ring); out = []
    for i in range(n):
        p0, p1, p2 = Vector(ring[i - 1]), Vector(ring[i]), Vector(ring[(i + 1) % n])
        e0 = (p1 - p0).normalized(); e1 = (p2 - p1).normalized(); n0 = Vector((-e0.y, e0.x)); n1 = Vector((-e1.y, e1.x))     # inward for CCW
        q0, q1 = p1 + n0 * t, p1 + n1 * t
        hit = geometry.intersect_line_line_2d(q0, q0 + e0, q1, q1 + e1)
        out.append(tuple(hit) if hit else tuple(p1 + (n0 + n1).normalized() * t))
    return out

def street_facing(a, b):
    """distance (m) from the facade edge to the nearest carriageway: minimum over 7 sample points along the edge"""
    best = 1e9
    segs = [(poly[i], poly[(i + 1) % len(poly)]) for p in GP['asphalt'] for poly in [p['ext']] + p['holes'] for i in range(len(poly))]
    for k in range(7):
        t = k / 6; mx, my = a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t
        for (x0, y0), (x1, y1) in segs:
            dx, dy = x1 - x0, y1 - y0; l2 = dx * dx + dy * dy
            u = 0 if l2 == 0 else max(0, min(1, ((mx - x0) * dx + (my - y0) * dy) / l2)); best = min(best, math.hypot(mx - x0 - u * dx, my - y0 - u * dy))
    return best

DEBUG = []
def build(osm_id, lod, seed):
    rec = FOOT[osm_id]; ring = [tuple(p) for p in rec['rings'][0]]; H = rec['zmax']
    area = sum(ring[i][0] * ring[(i + 1) % len(ring)][1] - ring[(i + 1) % len(ring)][0] * ring[i][1] for i in range(len(ring))) / 2
    if area < 0: ring.reverse()
    rnd = random.Random(seed); B = Builder()
    z_top = H - 0.70; floors = max(1, round((z_top - 3.2) / 2.75) + 1); fz = [0.0, 3.2 + 0.0]
    heights = [3.2] + [(z_top - 3.2) / (floors - 1)] * (floors - 1) if floors > 1 else [z_top]
    fz = [0.0]
    for h in heights: fz.append(fz[-1] + h)
    n = len(ring)
    for i in range(n):
        a, b = ring[i], ring[(i + 1) % n]; F = Frame(a, b); L = F.L
        sd = street_facing(a, b); street = sd < 24.0 and L > 6; DEBUG.append((osm_id, lod, i, round(L, 1), round(sd, 1), street))
        nb = max(1, round((L - 1.2) / BAY_TARGET)) if L > 5 else 0; bay = (L - 1.2) / nb if nb else 0
        P = F.P
        # ---- stone plinth + wall bands -------------------------------------------------------------------------------------------------
        if lod <= 1:
            atlas_quad(B, P(0, 0), P(L, 0), P(L, PLINTH), P(0, PLINTH), 'stone', repeat=(1, 1))
        for fi in range(floors):
            z0, z1 = fz[fi], fz[fi + 1]; zb = max(z0, PLINTH) if fi == 0 else z0
            ops = []
            if nb and lod <= 1:
                for bi in range(nb):
                    sc = 0.6 + (bi + 0.5) * bay; balcony = fi >= 1 and L > 20 and (((bi + fi) % 2 == 0) if street else ((bi * 2 + fi) % 3 == 0))     # front: every other bay · rear: lighter rhythm (every third)
                    door = fi == 0 and street and bi % 6 == 3
                    garage = fi == 0 and street and bi % 9 == 7
                    if garage: w, sill, head, kind = 2.6, PLINTH, 2.4, 'garage'
                    elif door: w, sill, head, kind = 1.3, PLINTH, 2.3, 'door'
                    elif balcony: w, sill, head, kind = DOOR_W, 0.02, DOOR_H, 'balcony'
                    else: w, sill, head, kind = WIN_W, WIN_SILL + (0.2 if fi == 0 else 0), WIN_SILL + WIN_H + (0.2 if fi == 0 else 0), 'window'
                    ops.append((sc - w / 2, sc + w / 2, z0 + sill if fi else max(z0 + sill, PLINTH), z0 + head, kind, balcony, bi))
            # wall pieces around the openings
            s_prev = 0.0
            for (s0, s1, zs, zh, kind, balcony, bi) in ops:
                if s0 > s_prev + 1e-3: plaster_quad(B, P(s_prev, zb), P(s0, zb), P(s0, z1), P(s_prev, z1), s_prev, s0, zb, z1)
                if zs > zb + 1e-3: plaster_quad(B, P(s0, zb), P(s1, zb), P(s1, zs), P(s0, zs), s0, s1, zb, zs)
                if z1 > zh + 1e-3: plaster_quad(B, P(s0, zh), P(s1, zh), P(s1, z1), P(s0, z1), s0, s1, zh, z1)
                dep = DEPTH if lod == 0 else 0.0
                if lod == 0:
                    plaster_quad(B, P(s0, zs, -dep), P(s0, zs, 0), P(s0, zh, 0), P(s0, zh, -dep), 0, dep, zs, zh)                      # left reveal (faces +s)
                    plaster_quad(B, P(s1, zs, 0), P(s1, zs, -dep), P(s1, zh, -dep), P(s1, zh, 0), 0, dep, zs, zh)                      # right reveal
                    if kind != 'balcony': plaster_quad(B, P(s0, zs, 0), P(s1, zs, 0), P(s1, zs, -dep), P(s0, zs, -dep), s0, s1, 0, dep)  # sill (faces up)
                    plaster_quad(B, P(s0, zh, -dep), P(s1, zh, -dep), P(s1, zh, 0), P(s0, zh, 0), s0, s1, 0, dep)                       # head (faces down)
                    glass_d = -0.16
                    if kind in ('window', 'balcony'):
                        atlas_quad(B, P(s0 + 0.05, zs + 0.05, glass_d), P(s1 - 0.05, zs + 0.05, glass_d), P(s1 - 0.05, zh - 0.05, glass_d), P(s0 + 0.05, zh - 0.05, glass_d), 'glass')
                        fw = 0.06; fd = -0.10
                        for (x0, z0f, x1, z1f) in ((s0, zs, s1, zs + fw), (s0, zh - fw, s1, zh), (s0, zs, s0 + fw, zh), (s1 - fw, zs, s1, zh), ((s0 + s1) / 2 - 0.025, zs, (s0 + s1) / 2 + 0.025, zh)):
                            atlas_quad(B, P(x0, z0f, fd), P(x1, z0f, fd), P(x1, z1f, fd), P(x0, z1f, fd), 'frame')
                        # roller-shutter box + partially lowered slats (about 40% of the windows)
                        if kind == 'window':
                            atlas_quad(B, P(s0 - 0.03, zh + 0.03, 0.09), P(s1 + 0.03, zh + 0.03, 0.09), P(s1 + 0.03, zh + 0.27, 0.09), P(s0 - 0.03, zh + 0.27, 0.09), 'box')
                            atlas_quad(B, P(s0 - 0.03, zh + 0.27, 0.0), P(s0 - 0.03, zh + 0.27, 0.09), P(s1 + 0.03, zh + 0.27, 0.09), P(s1 + 0.03, zh + 0.27, 0.0), 'box')
                            t = rnd.choice([0, 0, 0.35, 0.6, 1.0, 0, 0.2])
                            if t > 0: atlas_quad(B, P(s0 + 0.03, zh - t * (zh - zs), -0.07), P(s1 - 0.03, zh - t * (zh - zs), -0.07), P(s1 - 0.03, zh, -0.07), P(s0 + 0.03, zh, -0.07), 'slats', repeat=(1, max(0.2, t)))
                    else:
                        atlas_quad(B, P(s0, zs, -0.10), P(s1, zs, -0.10), P(s1, zh, -0.10), P(s0, zh, -0.10), 'metal' if kind == 'garage' else 'frame')
                else:     # LOD1: one decal quad, no depth
                    if kind in ('window', 'balcony'): atlas_quad(B, P(s0, zs, 0.015), P(s1, zs, 0.015), P(s1, zh, 0.015), P(s0, zh, 0.015), 'winface')
                    else: atlas_quad(B, P(s0, zs, 0.015), P(s1, zs, 0.015), P(s1, zh, 0.015), P(s0, zh, 0.015), 'metal' if kind == 'garage' else 'frame')
                s_prev = s1
                if balcony:
                    sb0, sb1 = s0 - 0.35, s1 + 0.35; zt = z0; zb2 = zt - BAL_T
                    # slab (top, front, underside, two sides)
                    atlas_quad(B, P(sb0, zt, 0), P(sb1, zt, 0), P(sb1, zt, BAL_DEPTH), P(sb0, zt, BAL_DEPTH), 'concrete')
                    atlas_quad(B, P(sb0, zb2, BAL_DEPTH), P(sb1, zb2, BAL_DEPTH), P(sb1, zt, BAL_DEPTH), P(sb0, zt, BAL_DEPTH), 'concrete')
                    atlas_quad(B, P(sb0, zb2, 0), P(sb1, zb2, 0), P(sb1, zb2, BAL_DEPTH), P(sb0, zb2, BAL_DEPTH), 'concrete')
                    atlas_quad(B, P(sb0, zb2, 0), P(sb0, zb2, BAL_DEPTH), P(sb0, zt, BAL_DEPTH), P(sb0, zt, 0), 'concrete')
                    atlas_quad(B, P(sb1, zb2, BAL_DEPTH), P(sb1, zb2, 0), P(sb1, zt, 0), P(sb1, zt, BAL_DEPTH), 'concrete')
                    if lod == 0:
                        zr = zt + RAIL_H; g = 0.045                                  # railing: top rail + bottom rail + balusters (front + two sides)
                        def rail_run(p0, p1):                                        # p0,p1 = (s,d) endpoints of one railing run
                            (sa, da), (sb, db) = p0, p1; length = math.hypot(sb - sa, db - da); k = max(2, int(length / BALUSTER_STEP)); dirv = ((sb - sa) / length, (db - da) / length); perp = (-dirv[1], dirv[0])
                            for kk in range(k + 1):
                                cs, cd = sa + (sb - sa) * kk / k, da + (db - da) * kk / k; hw = 0.012
                                for (ox, oy) in ((hw * perp[0], hw * perp[1]), (-hw * perp[0], -hw * perp[1])):
                                    atlas_quad(B, P(cs + ox - hw * dirv[0], zt, cd + oy - hw * dirv[1]), P(cs + ox + hw * dirv[0], zt, cd + oy + hw * dirv[1]), P(cs + ox + hw * dirv[0], zr, cd + oy + hw * dirv[1]), P(cs + ox - hw * dirv[0], zr, cd + oy - hw * dirv[1]), 'rail')
                            for zz in (zt + 0.05, zr - 0.05):
                                atlas_quad(B, P(sa, zz, da), P(sb, zz, db), P(sb, zz + 0.04, db), P(sa, zz + 0.04, da), 'rail')
                            atlas_quad(B, P(sa, zr, da), P(sb, zr, db), P(sb, zr + 0.05, db), P(sa, zr + 0.05, da), 'rail')                                  # hand rail
                        rail_run((sb0 + 0.03, BAL_DEPTH - 0.03), (sb1 - 0.03, BAL_DEPTH - 0.03)); rail_run((sb0 + 0.03, 0.02), (sb0 + 0.03, BAL_DEPTH - 0.03)); rail_run((sb1 - 0.03, BAL_DEPTH - 0.03), (sb1 - 0.03, 0.02))
                    else:
                        atlas_quad(B, P(sb0, zt, BAL_DEPTH - 0.02), P(sb1, zt, BAL_DEPTH - 0.02), P(sb1, zt + RAIL_H, BAL_DEPTH - 0.02), P(sb0, zt + RAIL_H, BAL_DEPTH - 0.02), 'railface', repeat=(max(1, (sb1 - sb0) / 1.4), 1))
            if ops and ops[-1][1] < L:
                plaster_quad(B, P(s_prev, zb), P(L, zb), P(L, z1), P(s_prev, z1), s_prev, L, zb, z1)
            if not ops: plaster_quad(B, P(0, zb), P(L, zb), P(L, z1), P(0, z1), 0, L, zb, z1)
        # ---- cornice (concrete band) + parapet outside ---------------------------------------------------------------------------------
        zc0 = z_top - CORNICE_H
        atlas_quad(B, P(0, zc0, CORNICE_OUT), P(L, zc0, CORNICE_OUT), P(L, z_top, CORNICE_OUT), P(0, z_top, CORNICE_OUT), 'concrete')
        atlas_quad(B, P(0, zc0, 0), P(L, zc0, 0), P(L, zc0, CORNICE_OUT), P(0, zc0, CORNICE_OUT), 'concrete')
        atlas_quad(B, P(0, z_top, CORNICE_OUT), P(L, z_top, CORNICE_OUT), P(L, z_top, 0), P(0, z_top, 0), 'concrete')
        plaster_quad(B, P(0, z_top), P(L, z_top), P(L, H), P(0, H), 0, L, z_top, H)
        atlas_quad(B, P(0, H, -0.02), P(L, H, -0.02), P(L, H, 0.06), P(0, H, 0.06), 'concrete')                     # coping outer half
        # parapet inner face + coping inner half are built from the inset ring below
    # ---- parapet inner faces, roof, terrace ----------------------------------------------------------------------------------------
    inner = inset_ring(ring, 0.22)
    for i in range(n):
        a, b = Vector((*inner[i], 0)), Vector((*inner[(i + 1) % n], 0)); d = b - a; L = d.length; u = d / L; nin = Vector((-u.y, u.x, 0))
        z0, z1 = z_top + 0.02, H
        B.quad(a + Vector((0, 0, z1)), b + Vector((0, 0, z1)), b + Vector((0, 0, z0)), a + Vector((0, 0, z0)), M_PLASTER, [(0, z1 / 2), (L / 2, z1 / 2), (L / 2, z0 / 2), (0, z0 / 2)])
        a2, b2 = a + nin * 0.0, b + nin * 0.0
        atlas_quad(B, a + Vector((0, 0, z1)) - nin * 0.06, b + Vector((0, 0, z1)) - nin * 0.06, b + Vector((0, 0, z1)) + nin * 0.0, a + Vector((0, 0, z1)) + nin * 0.0, 'concrete')
    if lod <= 1:
        flat = [Vector((x, y, z_top + 0.02)) for x, y in inner]
        for ai, bi_, ci in geometry.tessellate_polygon([flat]):
            tri = [flat[ai], flat[bi_], flat[ci]]
            if (tri[1] - tri[0]).cross(tri[2] - tri[0]).z < 0: tri.reverse()          # the roof faces up
            B.face(tri, M_ATLAS, [cell_uv('roof', 0.5, 0.5)] * 3)
        # terrace: stair head, water tanks, service units, placed relative to the longest edge
        lens = [(math.dist(ring[k], ring[(k + 1) % n]), k) for k in range(n)]; _, k = max(lens); F = Frame(ring[k], ring[(k + 1) % n]); L = F.L; zr = z_top + 0.02
        if lod == 0:
            def box_local(s0, s1, d0, d1, h, name='concrete'):
                pts = lambda s, d, z: F.P(s, z, -d)
                for (p0, p1, p2, p3) in (((s0, d0), (s1, d0), (s1, d1), (s0, d1)),):
                    atlas_quad(B, pts(s0, d0, zr + h), pts(s1, d0, zr + h), pts(s1, d1, zr + h), pts(s0, d1, zr + h), name)
                for (sa, da, sb, db) in ((s0, d0, s1, d0), (s1, d0, s1, d1), (s1, d1, s0, d1), (s0, d1, s0, d0)):
                    atlas_quad(B, pts(sb, db, zr), pts(sa, da, zr), pts(sa, da, zr + h), pts(sb, db, zr + h), name)
            box_local(L * 0.42, L * 0.42 + 3.2, 4.2, 7.0, 2.5, 'concrete')                       # stair head
            for t in range(2): box_local(L * 0.2 + t * 1.8, L * 0.2 + t * 1.8 + 1.1, 5.0, 6.1, 1.35, 'box')       # water tanks (boxy, ESTIMATED)
            for t in range(6): box_local(L * 0.62 + t * 2.2, L * 0.62 + t * 2.2 + 0.8, 1.6, 2.1, 0.6, 'unit')   # service units
    # ---- baked AO (corner-level) + dirt -> COLOR_0 ------------------------------------------------------------------------------------
    B.bm.normal_update()                                  # windings are set by construction (the shell is open: recalc_face_normals would guess wrongly)
    return B, ring, H


SMALL_H = 4.0           # footprints already classified as single-storey sheds/kiosks/substations by stage5 (height 3.0-4.0 m, ESTIMATED) get the small-structure typology
def build_small(osm_id, lod, seed):
    """Single-storey flat-roofed structure on a VERIFIED footprint (ESTIMATED height): stone plinth, plaster walls, one door (street side), one window or louvre,
    roof slab with a small overhang and a drip edge, service unit on the larger ones. LOD1 = decals + slab, LOD2 = block + roof."""
    rec = FOOT[osm_id]; ring = [tuple(p) for p in rec['rings'][0]]; H = rec['zmax']
    if sum(ring[i][0] * ring[(i + 1) % len(ring)][1] - ring[(i + 1) % len(ring)][0] * ring[i][1] for i in range(len(ring))) < 0: ring.reverse()
    rnd = random.Random(seed); B = Builder(); n = len(ring); SLAB, OVER, PL = 0.20, 0.12, 0.32; zw = H - SLAB
    lens = [math.dist(ring[i], ring[(i + 1) % n]) for i in range(n)]
    cand = [(street_facing(ring[i], ring[(i + 1) % n]), -lens[i], i) for i in range(n) if lens[i] >= 2.4]
    door_i = min(cand)[2] if cand else None
    rest = [(lens[i], i) for i in range(n) if i != door_i and lens[i] >= 3.0]
    win_i = max(rest)[1] if rest else None
    louvre = H >= 3.45                                           # 3.5 m: transformer-type structure -> louvre panel instead of a window
    for i in range(n):
        a, b = ring[i], ring[(i + 1) % n]; L = lens[i]
        if L < 0.05: continue
        F = Frame(a, b); P = F.P
        if lod <= 1: atlas_quad(B, P(0, 0), P(L, 0), P(L, PL), P(0, PL), 'stone')
        zb = PL if lod <= 1 else 0.0
        op = None
        if lod <= 1 and i == door_i: w = 1.0; sc = L * (0.5 if L < 4 else 0.3); op = (sc - w / 2, sc + w / 2, zb, min(2.1, zw - 0.25), 'door')
        elif lod <= 1 and i == win_i:
            sc = L * 0.5
            op = (sc - 0.7, sc + 0.7, 1.55, 1.55 + 0.9, 'window') if not louvre else (sc - 0.6, sc + 0.6, 1.1, 2.3, 'louvre')
        if op:
            s0, s1, zs, zh, kind = op
            plaster_quad(B, P(0, zb), P(s0, zb), P(s0, zw), P(0, zw), 0, s0, zb, zw)
            plaster_quad(B, P(s1, zb), P(L, zb), P(L, zw), P(s1, zw), s1, L, zb, zw)
            if zs > zb + 1e-3: plaster_quad(B, P(s0, zb), P(s1, zb), P(s1, zs), P(s0, zs), s0, s1, zb, zs)
            if zw > zh + 1e-3: plaster_quad(B, P(s0, zh), P(s1, zh), P(s1, zw), P(s0, zw), s0, s1, zh, zw)
            face = {'door': 'metal', 'window': 'winface', 'louvre': 'slats'}[kind]
            atlas_quad(B, P(s0, zs, 0.015), P(s1, zs, 0.015), P(s1, zh, 0.015), P(s0, zh, 0.015), face, repeat=(1, 3) if kind == 'louvre' else (1, 1))
            if kind == 'door': atlas_quad(B, P(s0 - 0.06, zh, 0.02), P(s1 + 0.06, zh, 0.02), P(s1 + 0.06, zh + 0.07, 0.02), P(s0 - 0.06, zh + 0.07, 0.02), 'concrete')      # lintel
            if kind == 'window': atlas_quad(B, P(s0 - 0.05, zs - 0.06, 0.03), P(s1 + 0.05, zs - 0.06, 0.03), P(s1 + 0.05, zs, 0.03), P(s0 - 0.05, zs, 0.03), 'concrete')       # sill
        else: plaster_quad(B, P(0, zb), P(L, zb), P(L, zw), P(0, zw), 0, L, zb, zw)
    # roof slab on the outset ring: drip edge (outer face), underside, top
    out = inset_ring(ring, -OVER)
    for i in range(n):
        a, b = Vector((*out[i], 0)), Vector((*out[(i + 1) % n], 0)); d = b - a; L = d.length
        if L < 0.05: continue
        atlas_quad(B, a + Vector((0, 0, zw)), b + Vector((0, 0, zw)), b + Vector((0, 0, H)), a + Vector((0, 0, H)), 'concrete')
    flat_u = [Vector((x, y, zw)) for x, y in out]
    for ai, bi_, ci in geometry.tessellate_polygon([flat_u]):
        tri = [flat_u[ai], flat_u[bi_], flat_u[ci]]
        if (tri[1] - tri[0]).cross(tri[2] - tri[0]).z > 0: tri.reverse()          # underside faces down
        B.face(tri, M_ATLAS, [cell_uv('concrete', 0.5, 0.5)] * 3)
    flat = [Vector((x, y, H)) for x, y in out]
    for ai, bi_, ci in geometry.tessellate_polygon([flat]):
        tri = [flat[ai], flat[bi_], flat[ci]]
        if (tri[1] - tri[0]).cross(tri[2] - tri[0]).z < 0: tri.reverse()          # roof faces up
        B.face(tri, M_ATLAS, [cell_uv('roof', 0.5, 0.5)] * 3)
    cx = sum(p[0] for p in ring) / n; cy = sum(p[1] for p in ring) / n
    if lod <= 1 and sum(lens) > 14.0:                                             # service unit on the larger structures
        atlas_box(B, (cx - 0.45, cy - 0.3, H), (cx + 0.45, cy + 0.3, H + 0.42), 'unit', faces='lrtbfk')
    B.bm.normal_update()
    return B, ring, H

def bake_color(B, ring, rng_seed, tint):
    bm = B.bm; bm.faces.ensure_lookup_table()
    verts = [Vector(v.co) for v in bm.verts]; tris = []
    idx = {v.index: i for i, v in enumerate(bm.verts)}
    for f in bm.faces:
        vs = [idx[v.index] for v in f.verts]
        for k in range(1, len(vs) - 1): tris.append((vs[0], vs[k], vs[k + 1]))
    g = 120.0; base = len(verts); verts += [Vector((-g + ring[0][0], -g + ring[0][1], -0.02)), Vector((g + ring[0][0], -g + ring[0][1], -0.02)), Vector((g + ring[0][0], g + ring[0][1], -0.02)), Vector((-g + ring[0][0], g + ring[0][1], -0.02))]
    tris += [(base, base + 1, base + 2), (base, base + 2, base + 3)]
    bvh = BVHTree.FromPolygons(verts, tris)
    dirs = []
    for i in range(40):
        u = (i + 0.5) / 40; r = math.sqrt(u); th = i * 2.399963229728653; dirs.append(Vector((r * math.cos(th), r * math.sin(th), math.sqrt(1 - u))))
    rnd = random.Random(rng_seed)
    for f in bm.faces:
        n = f.normal; up = Vector((0, 0, 1)) if abs(n.z) < 0.9 else Vector((1, 0, 0)); t = n.cross(up).normalized(); b = n.cross(t)
        for l in f.loops:
            p = l.vert.co + n * 0.03; occ = 0.0
            for d in dirs:
                w = t * d.x + b * d.y + n * d.z; hit = bvh.ray_cast(p, w, 5.0)
                if hit[0] is not None: occ += 1.0 - (hit[3] / 5.0) * 0.75
            ao = max(0.35, 1.0 - 1.1 * occ / len(dirs))
            z = l.vert.co.z; dirt = 1.0 - 0.18 * max(0.0, 1.0 - z / 1.1) - 0.05 * (math.sin(l.vert.co.x * 3.1 + l.vert.co.y * 2.3) * 0.5 + 0.5)       # splash zone + faint vertical staining
            tc = tint if f.material_index == M_PLASTER else (1.0, 1.0, 1.0)
            l[B.col] = (tc[0] * ao * dirt, tc[1] * ao * dirt, tc[2] * ao * dirt, 1.0)

def winding_report(B, ring):
    cx = sum(p[0] for p in ring) / len(ring); cy = sum(p[1] for p in ring) / len(ring); bad = up_bad = 0; walls = 0
    for f in B.bm.faces:
        if abs(f.normal.z) < 0.2 and f.calc_center_median().z > 1.0:
            c = f.calc_center_median(); out = (c.x - cx) * f.normal.x + (c.y - cy) * f.normal.y
            walls += 1; bad += out < 0
    return {'walls': walls, 'wall_faces_pointing_inward': bad}

def to_object(B, name, mats, group_props):
    me = bpy.data.meshes.new(name); B.bm.to_mesh(me); B.bm.free()
    for m in mats: me.materials.append(m)
    me.color_attributes.active_color = me.color_attributes['Col']; me.color_attributes.render_color_index = list(me.color_attributes.keys()).index('Col')
    ob = bpy.data.objects.new(name, me); bpy.data.collections['BUILDINGS_ADJACENT'].objects.link(ob)
    for k, v in group_props.items(): ob[k] = v
    for p in me.polygons: p.use_smooth = False
    return ob

# ---- materials ----------------------------------------------------------------------------------------------------------------------------
m_pl = bpy.data.materials.get('URB_pilot_plaster') or bpy.data.materials.new('URB_pilot_plaster'); make_pbr(m_pl, 'plaster', normal_strength=0.7)      # tint is baked per building in COLOR_0 (palette), never brighter than 1
m_at = bpy.data.materials.get('URB_pilot_atlas') or bpy.data.materials.new('URB_pilot_atlas'); make_pbr(m_at, 'pilot_atlas', normal_strength=1.0)
m_pl['v9'] = 'plaster ambientCG CC0, tiled 2 m, tint baked in material'; m_at['v9'] = 'procedural atlas (original), 4x4 cells'
report = {}
for osm_id in TARGET + SMALL_IDS:
    small = osm_id in SMALL_IDS
    for name in ('URB_building_' + osm_id,) + tuple(f'URB_pilot_{osm_id}_LOD{k}' for k in range(3)):
        if name in bpy.data.objects: bpy.data.objects.remove(bpy.data.objects[name], do_unlink=True)
    seed = int(osm_id) % 100000
    props = {'v6_group': 'urban', 'evidence': 'estimated', 'osm_id': osm_id, 'v7_layer': 'A', 'footprint_evidence': 'verified (OSM)', 'height_evidence': 'estimated',
             'v9_reconstruction': 'ESTIMATED Mediterranean reconstruction; no photograph available; not a replica of the real building', 'zone': FOOT[osm_id].get('zone'), 'height_m': FOOT[osm_id]['zmax']}
    for lod in ((1,) if small else (0, 1, 2) if osm_id == TARGET[0] else (1, 2)):        # pilot: LOD0/1/2; residential extensions: LOD1/2 (decals, slabs, roof terrace); small structures: ONE ~60-triangle level that stays in the normal urban batches (no extra draw calls)
        B, ring, H = (build_small if small else build)(osm_id, lod, seed)
        if lod == 2:   # block only: the walls of build() are already plain plaster quads
            pass
        tint = TINT if osm_id == TARGET[0] else PALETTE[seed % len(PALETTE)]
        if small: tint = tuple(c * 0.96 for c in PALETTE[(seed // 7) % len(PALETTE)])
        if lod < 2: bake_color(B, ring, seed, tint)
        else:
            for f in B.bm.faces:
                k = 0.82 if abs(f.normal.z) < 0.5 else 1.0
                for l in f.loops: l[B.col] = (tint[0] * k, tint[1] * k, tint[2] * k, 1.0)
        tri = B.tris; wr = winding_report(B, ring) if lod == 0 else None
        ob = to_object(B, (f'URB_building_{osm_id}' if small else f'URB_pilot_{osm_id}_LOD{lod}'), [m_pl, m_at] if lod < 2 else [m_pl, m_at], dict(props, v9_lod=lod, v9_lod_max_m=(([280, 520, 99999][lod]) if osm_id == TARGET[0] else ([0, 240, 99999][lod] if small else [0, 460, 99999][lod])), v9_pilot=(osm_id == TARGET[0]), v9_extension=(osm_id != TARGET[0] and not small), v9_small=small))
        report[f'{osm_id}_LOD{lod}' if not small else f'{osm_id}_small'] = {'tris': tri, 'verts': len(ob.data.vertices), 'winding': wr}
bpy.ops.wm.save_as_mainfile(filepath=P)
print('JSON' + json.dumps(report)); print('DBG', [d for d in DEBUG if d[1] == 0])
