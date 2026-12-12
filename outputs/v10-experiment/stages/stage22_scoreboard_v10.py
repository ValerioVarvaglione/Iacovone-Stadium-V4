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

CX, FY = 38.0, -62.0          # Blender: bx of the board centre, by of the display plane (east stand = negative by; the board faces +by, toward the pitch)
W, H, ZB = 12.0, 6.75, 17.6   # ESTIMATED display size and bottom edge height
ZT = ZB + H
BEZEL, CAB = 0.28, 1.0        # bezel width, cabinet depth (towards the rear = -by)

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
    ob['v10_position_status'] = 'ESTIMATED'          # side of the stand OBSERVED, lateral position / size / mounting ESTIMATED: NOT definitive
    ob['v10_display_size_m'] = [W, H]
    return ob

xl, xr = CX - W/2, CX + W/2
fy = FY                        # display plane
# ── display: one quad. u=0 at the viewer's LEFT (viewer on the pitch looks toward -by: his right is -bx), v=1 at the top ──
dg = Geo(); dg.v = [(xr, fy, ZB), (xl, fy, ZB), (xl, fy, ZT), (xr, fy, ZT)]; dg.f = [(0, 1, 2, 3)]
disp = commit('V10SB_display', dg, M_DISP, smooth=True, recalc=False)
me = disp.data; lay = me.uv_layers.new(name='UVMap')
for poly in me.polygons:
    for li, vi in zip(poly.loop_indices, poly.vertices): lay.data[li].uv = [(0, 0), (1, 0), (1, 1), (0, 1)][vi]
if me.polygons[0].normal.y < 0:                       # must face +by (toward the pitch)
    bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.reverse_faces(bm, faces=bm.faces); bm.to_mesh(me); bm.free()
disp['v10_canvas_px'] = [640, 360]

# ── cabinet: bezel (4 strips standing 0.06 proud of the glass), rear box, ribs, hood, service ledge ──
cg = Geo(); yf = fy - 0.02                            # glass is 0.02 behind the bezel front plane (face = +by)
yb = fy - CAB
cg.box(xl - BEZEL, xr + BEZEL, yb, fy + 0.06, ZB - BEZEL, ZB)            # bottom strip (full width)
cg.box(xl - BEZEL, xr + BEZEL, yb, fy + 0.06, ZT, ZT + BEZEL)           # top strip
cg.box(xl - BEZEL, xl, yb, fy + 0.06, ZB, ZT)                            # sides
cg.box(xr, xr + BEZEL, yb, fy + 0.06, ZB, ZT)
cg.box(xl, xr, yb, fy - 0.02, ZB, ZT)                                    # rear cabinet behind the glass plane
cg.box(xl - BEZEL - 0.05, xr + BEZEL + 0.05, fy - 0.6, fy + 0.34, ZT + BEZEL, ZT + BEZEL + 0.07)   # top hood: thin plate that shades the glass
for i in range(11):                                                       # vertical cooling ribs on the back
    x = xl + 0.5 + i*(W - 1.0)/10; cg.box(x - 0.06, x + 0.06, yb - 0.14, yb, ZB + 0.3, ZT - 0.3)
cg.box(xl - BEZEL, xr + BEZEL, fy - 0.9, fy + 0.5, ZB - BEZEL - 0.12, ZB - BEZEL)   # service ledge under the board (catwalk edge in front of it)
commit('V10SB_cabinet', cg, M_CAB)

# ── rear structure: posts, chords, bracing, catwalk, hangers, ties ──
sg = Geo(); r = 0.09; ry = yb - 0.14 - 0.55           # rear frame plane, 0.55 m behind the ribs
z_lo, z_hi = ZB - 0.5, ZT + BEZEL + 0.25
posts = [xl + 0.8, CX, xr - 0.8]
for x in posts:
    sg.box(x - 0.14, x + 0.14, ry - 0.14, ry + 0.14, z_lo, z_hi)                         # posts (box section)
    sg.tube((x, ry + 0.14, ZB + 1.0), (x, yb - 0.14, ZB + 1.0), 0.05)                    # stubs to the cabinet
    sg.tube((x, ry + 0.14, ZT - 1.0), (x, yb - 0.14, ZT - 1.0), 0.05)
zs = [z_lo + 0.2, ZB + 2.3, ZB + 4.5, ZT - 0.2]
for z in zs:                                                                              # horizontal chords
    sg.tube((posts[0], ry, z), (posts[-1], ry, z), 0.07)
for a, b in zip(posts[:-1], posts[1:]):                                                   # X bracing per bay and storey
    for z0, z1 in zip(zs[:-1], zs[1:]):
        sg.tube((a, ry, z0), (b, ry, z1), 0.045); sg.tube((b, ry, z0), (a, ry, z1), 0.045)
# service catwalk: grating plate + front rail + posts every 3 m
cw_z = ZB - BEZEL - 0.12 - 0.08
sg.box(xl - 0.5, xr + 0.5, fy - 1.0, fy + 0.52, cw_z - 0.06, cw_z)
rail_z = cw_z + 1.05
sg.tube((xl - 0.5, fy + 0.5, rail_z), (xr + 0.5, fy + 0.5, rail_z), 0.035); sg.tube((xl - 0.5, fy + 0.5, rail_z - 0.5), (xr + 0.5, fy + 0.5, rail_z - 0.5), 0.03)
for i in range(5):
    x = xl - 0.5 + i*(W + 1.0)/4; sg.tube((x, fy + 0.5, cw_z), (x, fy + 0.5, rail_z), 0.035)
for x in posts: sg.tube((x, ry, cw_z - 0.06), (x, fy + 0.5, cw_z - 0.06), 0.07)         # catwalk brackets
# hangers: from the board top to the lowest member of the roof main trusses (z at by≈-63.2 ≈ 25.9: measured in the base model, see report) and ties to the masts
roof_under = 25.9
for x in (xl + 0.2, xr - 0.2):
    for y in (yb + 0.2, fy - 0.2):
        sg.tube((x, y, ZT + BEZEL + 0.07), (x, y, roof_under), 0.045)
mast_top = (None, -70.6, 21.65)                       # TRUSS_V6_masts: by -71.5…-70.6, top z 21.65 (VERIFIED model data)
for x in (xl + 0.8, xr - 0.8):
    sg.tube((x, ry, z_hi), (x, mast_top[1], mast_top[2] + 0.0), 0.06)
    sg.tube((x, ry, z_lo), (x, mast_top[1], 17.0), 0.06)                                 # lower ties to the top of the upper back wall (z 17.0)
commit('V10SB_structure', sg, M_STEEL)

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
lo = np.array([xl - 1.0, ry - 0.5, z_lo - 0.1]); hi = np.array([xr + 1.0, fy + 0.7, z_hi + 0.2])
hits = {}
for o in bpy.data.objects:
    if o.type != 'MESH' or o.name.startswith('V10SB_') or o.name.startswith(('URB', 'ENV', 'CTX')): continue
    a = world(o); m = ((a >= lo) & (a <= hi)).all(1)
    if m.any(): hits[o.name] = int(m.sum())
tris = {o.name: sum(max(1, len(p.vertices) - 2) for p in o.data.polygons) for o in bpy.data.objects if o.name.startswith('V10SB_')}
bpy.ops.wm.save_as_mainfile(filepath=P)
print('JSON' + json.dumps({'removed': removed, 'tris': tris, 'tris_total': sum(tris.values()), 'bbox_lo': lo.round(2).tolist(), 'bbox_hi': hi.round(2).tolist(), 'vertices_of_other_objects_inside_assembly_box': hits}))
