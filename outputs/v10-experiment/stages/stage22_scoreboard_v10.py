"""Stage 22 (V10 R2) — SCOREBOARD: one large LED video board, rebuilt from the reference footage. Runs on a COPY of the blend (IAC_BLEND via outputs/v10-experiment/build.sh).
Objects written (all names `V10SB_*`, category SCOREBOARD / host ROOF copied from the legacy SIGN_screen_body so the board disappears with the roof; ids, seats, orientation untouched):
  V10SB_display    one quad, UV 0..1 (u runs left→right as seen from the pitch, v up), dark glass material V10SB_display_mat: the viewer (src/scoreboard-v10.js) puts a CanvasTexture on it.
  V10SB_cabinet    bezel/frame, rear cabinet, cooling ribs, top hood, bottom service ledge
  V10SB_structure  rear steel frame: 3 posts + chords + X bracing, service catwalk with rail, 4 hangers up to the roof main trusses, 2 rear ties to the truss masts
Removed: SIGN_screen_body / SIGN_screen_face (V9 placeholder: a 10 × 4.2 m box on the WEST stand at mid-length, with no evidence in the references).

EVIDENCE (private references; photos are never reproduced):
  OBSERVED  footage 13 (hand-held, pitch level, ~8-12 s and ~17 s): exactly ONE large black rectangular screen is visible, flat, no visible frame or pixel grid at that distance (switched off), in the
            lattice zone ABOVE the top of the lower seating ring, directly above the blue hoarding band, at the END of the stand that carries the TARANTO seat mosaic (Tribuna Est, VERIFIED by press
            reports in sector-evidence.js), on the side where the mosaic begins (the T): i.e. the north end of that stand. Faces the pitch. Behind it: steel lattice of the rear structure; roof trusses above.
  OBSERVED  aspect ≈ 1.6-1.7 (16:9 class) in frames 8.5 s and 10 s.
  ESTIMATED size 12.0 × 6.75 m (±35 %): ratio to the seating bays, the ring height (≈6.8 m for 17 rows at 0.4 m rise) and the ad-board band (1-1.5 m); no scale object, perspective not corrected.
  ESTIMATED position: bx = +38 m (north end of the east stand; lateral position ±12 m), face plane at by = -62.0 (three z = +62), bottom edge z = 17.6 m. In the photo the board sits directly on the
            ring-top band and there is NO upper tier in that bay; the model keeps the continuous V9 upper ring (ids can not change), so the board is placed ABOVE the rear of the upper ring and
            hung under the roof main trusses (clearance to the lowest truss member measured in this script). The position is NOT definitive.
  UNKNOWN   second board (the opposite end of the stand or the west side were not filmed), true size, LED pitch, supplier, whether it hangs from the roof or stands on the lattice, back structure.
"""
import bpy, bmesh, math, json, os
import numpy as np
from mathutils import Vector

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..'))
P = os.environ.get('IAC_BLEND', ROOT + '/outputs/iacovone-v4-professional.blend')
bpy.ops.wm.open_mainfile(filepath=P)

# R3: TWO boards (OBSERVED in footage 13: SE end ~8-11 s, NE end ~16-18 s, one at each end of the east stand), re-measured by AR (docs/v10/r3/TABELLONE_EVIDENZA.md). ALL numbers ESTIMATED.
W, H, ZB = 15.0, 8.44, 10.7   # display size 16:9 (+-20 %), bottom edge sits on the blue band on top of the lower ring
ZT = ZB + H
BEZEL, CAB = 0.10, 0.35       # barely any frame was visible in the footage (<0.15 m); shallow cabinet
BOARDS = {'SE': (-78.0, -62.0), 'NE': (78.0, -62.0)}   # Blender (bx, by): east stand = negative by; centre along the stand ±10 m, depth ±6 m
FACE = Vector((0.0, 0.0, 0.0))                         # point the boards face: the pitch centre (normal tolerance ±20°)

template = bpy.data.objects['SIGN_screen_body']
props = {k: template[k] for k in ('v6_group', 'v7_category', 'v7_host') if k in template}
colls = list(template.users_collection)

def mat(name, base, rough, metal, emit=None):
    m = bpy.data.materials.get(name)
    if m is None:
        m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*base, 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    if emit is not None:
        b.inputs['Emission Color'].default_value = (*emit, 1); b.inputs['Emission Strength'].default_value = 1.0
    return m
M_DISP = mat('V10SB_display_mat', (0.012, 0.013, 0.016), 0.28, 0.0, emit=(0, 0, 0))   # off screen: dark glass; the viewer drives emissive + map
# the glTF exporter writes TEXCOORD_0 only for materials that sample a texture: a tiny dark placeholder image on the emission slot keeps the UVs; the viewer replaces it with the CanvasTexture
img = bpy.data.images.get('V10SB_placeholder') or bpy.data.images.new('V10SB_placeholder', 4, 4)
img.pixels = [0.02, 0.022, 0.028, 1.0]*16; img.pack()
nt = M_DISP.node_tree
if not any(n.type == 'TEX_IMAGE' for n in nt.nodes):
    tex = nt.nodes.new('ShaderNodeTexImage'); tex.image = img; tex.interpolation = 'Linear'
    nt.links.new(tex.outputs['Color'], nt.nodes['Principled BSDF'].inputs['Emission Color']); nt.nodes['Principled BSDF'].inputs['Emission Strength'].default_value = 1.0
M_CAB = mat('V10SB_cabinet_mat', (0.07, 0.075, 0.082), 0.5, 0.65)
M_STEEL = mat('V10SB_steel_mat', (0.2, 0.21, 0.22), 0.55, 0.7)

class Geo:
    def __init__(s): s.v = []; s.f = []
    def box(s, x0, x1, y0, y1, z0, z1):
        k = len(s.v)
        s.v += [(x0, y0, z0), (x1, y0, z0), (x1, y1, z0), (x0, y1, z0), (x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1)]
        s.f += [(k, k+3, k+2, k+1), (k+4, k+5, k+6, k+7), (k, k+1, k+5, k+4), (k+1, k+2, k+6, k+5), (k+2, k+3, k+7, k+6), (k+3, k, k+4, k+7)]
    def tube(s, a, b, r, sides=6):
        a = Vector(a); b = Vector(b); d = b - a
        if d.length < 1e-6: return
        d.normalize(); u = d.cross(Vector((0, 0, 1)))
        if u.length < 1e-4: u = d.cross(Vector((1, 0, 0)))
        u.normalize(); w = d.cross(u); k = len(s.v)
        for e in (a, b):
            for j in range(sides):
                t = math.tau*j/sides; s.v.append(tuple(e + u*(r*math.cos(t)) + w*(r*math.sin(t))))
        for j in range(sides): s.f.append((k + j, k + (j+1) % sides, k + sides + (j+1) % sides, k + sides + j))
        s.f.append(tuple(reversed(range(k, k + sides)))); s.f.append(tuple(range(k + sides, k + 2*sides)))

def commit(name, geo, material, smooth=False, uv=None, recalc=True):
    me = bpy.data.meshes.new(name); me.from_pydata(geo.v, [], geo.f); me.update()
    if recalc:
        bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free()
    for p in me.polygons: p.use_smooth = smooth
    me.materials.append(material)
    ob = bpy.data.objects.new(name, me)
    for c in colls: c.objects.link(ob)
    for k, v in props.items(): ob[k] = v
    ob['v10_exp'] = True; ob['v10_scoreboard'] = True
    ob['v10_position_status'] = 'ESTIMATED'          # end of the east stand and count (2) OBSERVED; lateral position / size / mounting ESTIMATED: NOT definitive
    ob['v10_display_size_m'] = [W, H]; ob['v10_r3'] = True
    return ob

def build_board(tag, cx, fy):
    """Build one board in a LOCAL frame (display plane y=0 facing +y, centre x=0), then rotate about Z to face the pitch centre and move to (cx, fy)."""
    xl, xr = -W/2, W/2
    dg = Geo(); dg.v = [(xr, 0, ZB), (xl, 0, ZB), (xl, 0, ZT), (xr, 0, ZT)]; dg.f = [(0, 1, 2, 3)]
    disp = commit('V10SB_display_' + tag, dg, M_DISP, smooth=True, recalc=False)
    me = disp.data; lay = me.uv_layers.new(name='UVMap')
    for poly in me.polygons:
        for li, vi in zip(poly.loop_indices, poly.vertices): lay.data[li].uv = [(0, 0), (1, 0), (1, 1), (0, 1)][vi]
    if me.polygons[0].normal.y < 0:
        bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.reverse_faces(bm, faces=bm.faces); bm.to_mesh(me); bm.free()
    disp['v10_canvas_px'] = [640, 360]
    yb = -CAB
    cg = Geo()
    cg.box(xl - BEZEL, xr + BEZEL, yb, 0.04, ZB - BEZEL, ZB); cg.box(xl - BEZEL, xr + BEZEL, yb, 0.04, ZT, ZT + BEZEL)       # thin frame
    cg.box(xl - BEZEL, xl, yb, 0.04, ZB, ZT); cg.box(xr, xr + BEZEL, yb, 0.04, ZB, ZT)
    cg.box(xl, xr, yb, -0.02, ZB, ZT)                                                                                          # shallow rear cabinet
    cab = commit('V10SB_cabinet_' + tag, cg, M_CAB)
    # steel lattice wall behind the board (the open bay's own structure, OBSERVED as tubular posts, horizontal chords and diagonals): 4 posts, 3 chords, X bracing
    sg = Geo(); ry = yb - 0.25; z_lo, z_hi = ZB - 0.4, ZT + 1.2
    posts = [xl - 0.9, xl + W/3, xr - W/3, xr + 0.9]
    for x in posts: sg.box(x - 0.12, x + 0.12, ry - 0.12, ry + 0.12, z_lo, z_hi)
    zs = [z_lo + 0.1, (ZB + ZT)/2, z_hi - 0.1]
    for z in zs: sg.tube((posts[0], ry, z), (posts[-1], ry, z), 0.06)
    for a_, b_ in zip(posts[:-1], posts[1:]):
        for z0, z1 in zip(zs[:-1], zs[1:]): sg.tube((a_, ry, z0), (b_, ry, z1), 0.04); sg.tube((b_, ry, z0), (a_, ry, z1), 0.04)
    for x in (posts[1], posts[2]): sg.tube((x, ry + 0.12, (ZB + ZT)/2), (x, yb, (ZB + ZT)/2), 0.04)                              # stubs to the cabinet
    st = commit('V10SB_structure_' + tag, sg, M_STEEL)
    # place: local +y -> direction to the pitch centre
    d = FACE - Vector((cx, fy, 0)); d.z = 0; d.normalize()
    ang = math.atan2(-d.x, d.y)
    for o in (disp, cab, st):
        o.rotation_euler = (0, 0, ang); o.location = (cx, fy, 0)
    bpy.context.view_layer.update()
    return [disp, cab, st], ang

placed = {}
for tag, (cx, fy) in BOARDS.items():
    objs, ang = build_board(tag, cx, fy); placed[tag] = {'objects': [o.name for o in objs], 'yaw_deg': round(math.degrees(ang), 1)}

# ── remove the V9 placeholder ──
removed = []
for n in ('SIGN_screen_body', 'SIGN_screen_face'):
    o = bpy.data.objects.get(n)
    if o is None: continue
    me = o.data; bpy.data.objects.remove(o, do_unlink=True); removed.append(n)
    if me.users == 0: bpy.data.meshes.remove(me)

# ── report: clearance of the assembly to the nearest model geometry (roof trusses, masts, rows) ──
def world(o):
    me = o.data; k = len(me.vertices); a = np.empty(k*3); me.vertices.foreach_get('co', a); a = a.reshape(-1, 3); M = np.array(o.matrix_world); return (M[:3, :3] @ a.T).T + M[:3, 3]
hits = {}
for tag in BOARDS:
    ob = bpy.data.objects['V10SB_display_' + tag]; bb = world(ob); lo = bb.min(0) - [0.5, 0.5, 0.0]; hi = bb.max(0) + [0.5, 0.5, 0.0]
    lo[2] = ZB - 0.3; hi[2] = ZT + 0.3
    for o in bpy.data.objects:
        if o.type != 'MESH' or o.name.startswith('V10SB_') or o.name.startswith(('URB', 'ENV', 'CTX')): continue
        a = world(o); m = ((a >= lo) & (a <= hi)).all(1)
        if m.any(): hits[tag + ':' + o.name] = int(m.sum())
tris = {o.name: sum(max(1, len(p.vertices) - 2) for p in o.data.polygons) for o in bpy.data.objects if o.name.startswith('V10SB_')}
bpy.ops.wm.save_as_mainfile(filepath=P)
print('JSON' + json.dumps({'removed': removed, 'tris': tris, 'tris_total': sum(tris.values()), 'placed': placed, 'vertices_of_other_objects_inside_assembly_box': hits}))
