"""Stage 13 (V7 live review · P1 urban ground) — kerbs and pavements along the active OSM roads, so the ground stops reading as one brown desert with grey ribbons.
 Derived ONLY from geometry that is already in the scene (the OSM road strips; nothing invented about where roads, buildings or trees are):
   URB_sidewalks  paving (ambientCG PavingStones136, material URB_walk) 2.8 m wide, raised 0.14 m above the carriageway, with a skirt down to the terrain
   URB_curbs      the 0.18 m kerb stone on top of the road edge (plain light concrete, material URB_curb)
 Pavement pieces are dropped where they would sit on another road (junctions), inside a building bounding box (+1 m), or inside the stadium forecourt, and beyond 330 m.
 Evidence class: ESTIMATED (width and height typical of Italian residential streets; OSM has no sidewalk tags for these ways).
Run: blender -b --python stage13_ground_v7.py   (after stage12, before stage8)"""
import bpy, bmesh, json, os, sys, math
from mathutils import Vector
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from pbrlib import make_pbr, box_uv
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..')); P = ROOT + '/outputs/iacovone-v4-professional.blend'
bpy.ops.wm.open_mainfile(filepath=P)
active = lambda o: not any(c.name.startswith('ARCHIVE') for c in o.users_collection)
for n in ('URB_sidewalks', 'URB_curbs'):                     # idempotent
    if n in bpy.data.objects: bpy.data.objects.remove(bpy.data.objects[n], do_unlink=True)
roads = [o for o in bpy.data.objects if o.type == 'MESH' and o.name.startswith('URB_road_') and active(o)]
bldgs = [o for o in bpy.data.objects if o.type == 'MESH' and o.name.startswith('URB_building_') and active(o)]

# ---- spatial indices (plan view) -----------------------------------------------------------------------------------------------------
def inside(poly, x, y):
    c = False; j = len(poly) - 1
    for i in range(len(poly)):
        xi, yi = poly[i]; xj, yj = poly[j]
        if (yi > y) != (yj > y) and x < (xj - xi) * (y - yi) / (yj - yi) + xi: c = not c
        j = i
    return c
CELL = 20.0; grid = {}
road_polys = []
for o in roads:
    W = o.matrix_world
    for p in o.data.polygons:
        if len(p.vertices) != 4: continue
        pts = [(W @ o.data.vertices[i].co) for i in p.vertices]; poly = [(q.x, q.y) for q in pts]
        road_polys.append((o.name, poly)); idx = len(road_polys) - 1
        xs = [q[0] for q in poly]; ys = [q[1] for q in poly]
        for gx in range(int(min(xs) // CELL), int(max(xs) // CELL) + 1):
            for gy in range(int(min(ys) // CELL), int(max(ys) // CELL) + 1): grid.setdefault((gx, gy), []).append(idx)
def on_other_road(x, y, own):
    for idx in grid.get((int(x // CELL), int(y // CELL)), []):
        name, poly = road_polys[idx]
        if name != own and inside(poly, x, y): return True
    return False
boxes = []
for b in bldgs:
    ws = [b.matrix_world @ Vector(c) for c in b.bound_box]; boxes.append((min(w.x for w in ws) - 1, min(w.y for w in ws) - 1, max(w.x for w in ws) + 1, max(w.y for w in ws) + 1))
in_building = lambda x, y: any(a <= x <= c and b <= y <= d for a, b, c, d in boxes)
FORE = (-126.0, -99.0, 126.0, 99.0)
in_fore = lambda x, y: FORE[0] <= x <= FORE[2] and FORE[1] <= y <= FORE[3]

# ---- geometry ------------------------------------------------------------------------------------------------------------------------
W_WALK, H_WALK, W_CURB, STEP = 2.8, 0.14, 0.2, 5.0
bm_w, bm_c = bmesh.new(), bmesh.new()
def quad(bm, a, b, c, d):
    try: bm.faces.new([bm.verts.new(v) for v in (a, b, c, d)])
    except ValueError: pass
kept = skipped = 0; reasons = {}; DBG = []
for o in roads:
    Wm = o.matrix_world
    for p in o.data.polygons:
        if len(p.vertices) != 4: continue
        q = [Wm @ o.data.vertices[i].co for i in p.vertices]          # (A0, B0, B1, A1): cross-section 0 = q0,q1 ; cross-section 1 = q3,q2
        if min(abs(v.x) for v in q) > 330 and min(abs(v.y) for v in q) > 330: continue
        z0 = q[0].z
        for side in (0, 1):
            e0, e1 = (q[0], q[3]) if side == 0 else (q[1], q[2])          # the road edge on this side
            o0, o1 = (q[1], q[2]) if side == 0 else (q[0], q[3])          # the opposite edge
            n0 = (e0 - o0); n0.z = 0; n0.normalize(); n1 = (e1 - o1); n1.z = 0; n1.normalize()   # outward directions at both cross-sections
            L = (e1 - e0).length; pieces = max(1, int(L // STEP))
            for k in range(pieces):
                t0, t1 = k / pieces, (k + 1) / pieces
                a0 = e0.lerp(e1, t0); a1 = e0.lerp(e1, t1); d0 = n0.lerp(n1, t0).normalized(); d1 = n0.lerp(n1, t1).normalized()
                mx, my = (a0.x + a1.x) / 2 + (d0.x + d1.x) * W_WALK / 2, (a0.y + a1.y) / 2 + (d0.y + d1.y) * W_WALK / 2
                why = 'forecourt' if in_fore(mx, my) else 'building' if in_building(mx, my) else 'road' if on_other_road(mx, my, o.name) else None
                DBG.append((mx, my, why or 'ok'))
                if why:
                    skipped += 1; reasons[why] = reasons.get(why, 0) + 1; continue
                kept += 1
                zt = z0 + H_WALK; zb = -0.5
                b0 = a0 + d0 * W_CURB; b1 = a1 + d1 * W_CURB; c0 = a0 + d0 * W_WALK; c1 = a1 + d1 * W_WALK
                V = lambda v, z: (v.x, v.y, z)
                quad(bm_c, V(a0, zt), V(a1, zt), V(b1, zt), V(b0, zt))                                   # kerb top
                quad(bm_c, V(a0, z0), V(a1, z0), V(a1, zt), V(a0, zt))                                   # kerb face toward the carriageway
                quad(bm_c, V(b0, zt), V(b1, zt), V(b1, zt - 0.02), V(b0, zt - 0.02))
                quad(bm_w, V(b0, zt), V(b1, zt), V(c1, zt), V(c0, zt))                                   # pavement
                quad(bm_w, V(c0, zt), V(c1, zt), V(c1, zb), V(c0, zb))                                   # outer skirt to the terrain
for bm in (bm_w, bm_c):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
def finish(bm, name, mat, group):
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    ob = bpy.data.objects.new(name, me); me.materials.append(mat)
    coll = bpy.data.collections['SIDEWALKS']; coll.objects.link(ob)
    ob['v6_group'] = 'urban'; ob['evidence'] = 'estimated'; ob['v7_layer'] = 'A'; ob['footprint_evidence'] = 'derived from OSM road strips'
    ob['height_evidence'] = 'estimated (typical 0.14 m kerb)'; ob['v7_ground'] = group
    box_uv(ob, 2.0)
    return ob
walk = bpy.data.materials.get('URB_walk')
curb = bpy.data.materials.get('URB_curb') or bpy.data.materials.new('URB_curb')
curb.use_nodes = True; nt = curb.node_tree; nt.nodes.clear()
out = nt.nodes.new('ShaderNodeOutputMaterial'); bs = nt.nodes.new('ShaderNodeBsdfPrincipled'); nt.links.new(bs.outputs['BSDF'], out.inputs['Surface'])
bs.inputs['Base Color'].default_value = (0.58, 0.57, 0.54, 1); bs.inputs['Roughness'].default_value = 0.85
w_ob = finish(bm_w, 'URB_sidewalks', walk, 'pavement'); c_ob = finish(bm_c, 'URB_curbs', curb, 'curb')
if os.environ.get('GROUND_DEBUG'): json.dump({'pieces': DBG, 'roads': [[list(map(list, poly)), n] for n, poly in road_polys]}, open(os.environ['GROUND_DEBUG'], 'w'))
bpy.ops.wm.save_as_mainfile(filepath=P)
print('JSON' + json.dumps({'pieces_kept': kept, 'pieces_skipped': skipped, 'skip_reasons': reasons, 'walk_tris': len(w_ob.data.polygons) * 2, 'curb_tris': len(c_ob.data.polygons) * 2}))
