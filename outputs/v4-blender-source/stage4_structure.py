"""Stage 4 (V6) — load-bearing structure of the stands, modelled in Blender (not in Three.js).

Problem found in V5: the stands were single-sided shells (ARCH_*) whose only "body" was the façade envelope (FACADE_*), which the viewer fades together with
the roof in sector mode. With the envelope hidden the rakes hovered over a few thin posts and the pitch was visible through the ground floor.

This stage adds the missing structure as separate, named, independently-toggleable assets, and tags EVERY exported object with a `v6_group` custom
property (exported as glTF extras) so the viewer can use a per-mode visibility matrix instead of name guessing:
  foundation | structure | pillars | lower_stand | upper_stand | envelope_base | facade_skin | roof | trusses | seats | accesses | pitch | urban

Geometry is derived from the ring profiles already in the file (ARCH_*, FACADE_*): every section is a closed solid swept around the same rounded-rectangle
plan (corner radius and short half-axis interpolated from the known rings), so the new walls meet the existing shells to the centimetre.
Evidence: the section of the structure is an ESTIMATE derived from the visible geometry of the model (no structural drawings exist); pier spacing and the
ground-floor openings are a PLACEHOLDER proposal (flagged in custom properties).
Run: blender -b --python stage4_structure.py   (after stage2, before stage3)"""
import bpy, bmesh, json, math, os, re
from mathutils import Vector, Matrix
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
P = ROOT + '/outputs/iacovone-v4-professional.blend'
bpy.ops.wm.open_mainfile(filepath=P)
root = bpy.data.collections['IACOVONE']

def mk(name, parent=root):
    c = bpy.data.collections.get(name) or bpy.data.collections.new(name)
    if c.name not in [x.name for x in parent.children]: parent.children.link(c)
    return c
def lin(h):
    f = lambda c: (c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4)
    v = int(h, 16); return (f(((v >> 16) & 255) / 255), f(((v >> 8) & 255) / 255), f((v & 255) / 255))
def mat(name, hexs, rough=0.85, metal=0.0):
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']; c = lin(hexs)
    b.inputs['Base Color'].default_value = (c[0], c[1], c[2], 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    return m

CONC = mat('V6_concrete', 'B9BBB7', 0.88); CONC_DK = mat('V6_concrete_dark', '5C5F62', 0.92)
TILE = 2.0                                                   # metres per UV unit (real-world scale: 1 UV tile = 2 m)

# ---- plan outline: rounded rectangle, same 52-point parametrisation as the existing rings ------------------------------------
def dims(a):                                                 # short half-axis and corner radius as a function of the long half-axis (fit to the existing rings)
    return a - 19.0 - (a - 58.5) / 12.0, 12.0 + (a - 58.5) * 0.278
def loop(a, z, n=12):
    b, r = dims(a); pts = []
    for ci, (sx, sy) in enumerate([(1, 1), (-1, 1), (-1, -1), (1, -1)]):
        cx, cy = sx * (a - r), sy * (b - r)
        for k in range(n + 1):
            t = math.radians(90 * ci + 90 * k / n); pts.append(Vector((cx + r * math.cos(t), cy + r * math.sin(t), z)))
    return pts
def length(pts): return sum((pts[(i + 1) % len(pts)] - pts[i]).length for i in range(len(pts)))

def sweep(name, profile, mi=0):
    """Closed solid: the (a, z) polygon `profile` swept around the plan. UVs in metres / TILE (u along the perimeter, v along the section)."""
    bm = bmesh.new(); uvl = bm.loops.layers.uv.new('UVMap')
    K = len(profile); rings = [loop(a, z) for a, z in profile]; N = len(rings[0])
    verts = [[bm.verts.new(p) for p in r] for r in rings]
    cum = []
    for r in rings:
        c = [0.0]
        for j in range(N): c.append(c[-1] + (r[(j + 1) % N] - r[j]).length)
        cum.append(c)
    vc = [0.0]
    for i in range(K): vc.append(vc[-1] + math.hypot(profile[(i + 1) % K][0] - profile[i][0], profile[(i + 1) % K][1] - profile[i][1]))
    for i in range(K):
        i2 = (i + 1) % K
        for j in range(N):
            j2 = (j + 1) % N
            try: f = bm.faces.new((verts[i][j], verts[i][j2], verts[i2][j2], verts[i2][j]))
            except ValueError: continue
            f.material_index = mi
            uvs = [(cum[i][j], vc[i]), (cum[i][j + 1], vc[i]), (cum[i2][j + 1], vc[i + 1]), (cum[i2][j], vc[i + 1])]
            for l, (u, v) in zip(f.loops, uvs): l[uvl].uv = (u / TILE, v / TILE)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    return bm

# ---- boxes placed along the perimeter (piers, footings) ----------------------------------------------------------------------
def perimeter_samples(a, count):
    """`count` points equally spaced along the loop of half-axis a, starting at half a step from the +x axis midpoint. Returns (point, tangent, outward normal)."""
    pts = loop(a, 0.0, 24); poly = [Vector((a, 0, 0))] + pts + [Vector((a, 0, 0))]
    seg = [(poly[i + 1] - poly[i]) for i in range(len(poly) - 1)]; total = sum(s.length for s in seg); out = []
    for k in range(count):
        s = total * (k + 0.5) / count; acc = 0.0
        for i, d in enumerate(seg):
            if acc + d.length >= s or i == len(seg) - 1:
                t = d.normalized(); p = poly[i] + t * (s - acc); out.append((p, t, Vector((t.y, -t.x, 0)))); break
            acc += d.length
    return out
def add_box(bm, center, size, rotz, uvl):
    r = bmesh.ops.create_cube(bm, size=1.0); vs = r['verts']
    bmesh.ops.scale(bm, vec=size, verts=vs); bmesh.ops.rotate(bm, verts=vs, cent=(0, 0, 0), matrix=Matrix.Rotation(rotz, 3, 'Z')); bmesh.ops.translate(bm, vec=center, verts=vs)
    for f in {f for v in vs for f in v.link_faces}:
        n = f.normal; ax = max(range(3), key=lambda i: abs(n[i]))
        for l in f.loops:
            p = l.vert.co; u, v = {0: (p.y, p.z), 1: (p.x, p.z), 2: (p.x, p.y)}[ax]; l[uvl].uv = (u / TILE, v / TILE)
        f.material_index = 0

def make(name, bm, mats, coll, group, props):
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    for m in mats: me.materials.append(m)
    for p in me.polygons: p.use_smooth = False
    ob = bpy.data.objects.new(name, me); coll.objects.link(ob); ob['v6_group'] = group
    for k, v in props.items(): ob[k] = v
    return ob

SRC = mk('STRUCTURE_V6')
EST = 'ESTIMATED: section derived from the ring profiles of the model; no structural drawings available'
PLH = 'PLACEHOLDER: structural arcade (pier spacing, ground-floor openings) is a proposal, not from drawings'
for old in [o for o in SRC.objects]: bpy.data.objects.remove(old, do_unlink=True)    # idempotent when re-run on an already patched file

# ---- 1. foundation / podium slab -----------------------------------------------------------------------------------------------
make('FOUND_podium_slab', sweep('FOUND_podium_slab', [(57.0, -0.7), (97.0, -0.7), (97.0, 0.25), (57.0, 0.25)]), [CONC], SRC, 'foundation', {'evidence': EST, 'role': 'ground slab / basement podium under the whole stand footprint'})

# ---- 2. lower stand body: solid concrete under the rake + back wall up to the upper-tier soffit -----------------------------
make('STRUCT_lower_stand_body', sweep('STRUCT_lower_stand_body', [(58.5, 0.25), (81.8, 0.25), (81.8, 10.1), (81.2, 10.1), (81.2, 7.66), (58.5, 0.85)]), [CONC_DK], SRC, 'lower_stand',
     {'evidence': EST, 'role': 'concrete body of the lower ring (rake 1.0->7.9 m), back wall to the upper soffit'})

# ---- 3. upper stand: cantilevered concourse slab + raker wedge under the upper rake ------------------------------------------
make('STRUCT_mezzanine_slab', sweep('STRUCT_mezzanine_slab', [(77.0, 9.3), (79.2, 9.3), (79.2, 10.6), (77.0, 10.6)]), [CONC], SRC, 'upper_stand', {'evidence': EST, 'role': 'cantilevered concourse slab with front fascia, under ARCH_mid_concourse'})
make('STRUCT_upper_stand_wedge', sweep('STRUCT_upper_stand_wedge', [(78.6, 9.4), (93.0, 12.4), (93.0, 16.75), (78.6, 10.25)]), [CONC_DK], SRC, 'upper_stand', {'evidence': EST, 'role': 'concrete raker deck under the upper rake (soffit 9.4->12.4 m)'})
make('STRUCT_upper_back_wall', sweep('STRUCT_upper_back_wall', [(92.0, 12.4), (93.3, 12.4), (93.3, 17.0), (92.5, 17.0)]), [CONC], SRC, 'upper_stand', {'evidence': EST, 'role': 'outer back wall of the upper ring above the glazing (12.4->17.0 m)'})

# ---- 4. outer ground floor: lintel ring + rear wall + piers (pillars) + footings ----------------------------------------------
make('STRUCT_outer_lintel', sweep('STRUCT_outer_lintel', [(92.9, 4.6), (94.5, 4.6), (94.5, 6.6), (92.9, 6.6)]), [CONC], SRC, 'structure', {'evidence': EST, 'role': 'continuous lintel ring above the ground-floor arcade, flush with FACADE_base_plinth'})
make('STRUCT_rear_wall', sweep('STRUCT_rear_wall', [(90.4, 0.25), (90.9, 0.25), (90.9, 12.0), (90.4, 12.0)]), [CONC_DK], SRC, 'structure', {'evidence': EST, 'role': 'rear wall of the concourse; closes the arcade openings (access portals read as recessed bays)'})
N_PIER = 4 * round(length(loop(93.7, 0)) / (4 * 9.6)); bm = bmesh.new(); uvl = bm.loops.layers.uv.new('UVMap'); bf = bmesh.new(); fuv = bf.loops.layers.uv.new('UVMap')
for p, t, n in perimeter_samples(93.7, N_PIER):
    ang = math.atan2(t.y, t.x)
    add_box(bm, Vector((p.x, p.y, 0.25 + (4.6 - 0.25) / 2)), (3.2, 1.7, 4.6 - 0.25), ang, uvl)
    add_box(bf, Vector((p.x, p.y, -0.05 + 0.2)), (3.9, 2.4, 0.6), ang, fuv)
make('STRUCT_outer_piers', bm, [CONC], SRC, 'pillars', {'evidence': PLH, 'piers': N_PIER, 'section_m': '3.2 x 1.7', 'height_m': 4.35})
make('FOUND_pier_footings', bf, [CONC], SRC, 'foundation', {'evidence': PLH, 'footings': N_PIER})

# ---- 5. tag every exported object with its structural group (glTF extras) ------------------------------------------------------
RULES = [(r'^(FOUND_)', 'foundation'), (r'^STRUCT_outer_piers', 'pillars'), (r'^(STRUCT_|BASE_V51)', 'structure'), (r'^ARCH_lower_rake', 'lower_stand'), (r'^ARCH_upper_rake', 'upper_stand'),
         (r'^ARCH_(mid_concourse|concourse_guard)', 'upper_stand'), (r'^ARCH_pitch_parapet', 'pitch'), (r'^FACADE_(base_plinth|dark_glazing|glass_reveal)', 'envelope_base'), (r'^FACADE_', 'facade_skin'),
         (r'^ROOF_', 'roof'), (r'^TRUSS_', 'trusses'), (r'^LIGHT_V4_floodlight', 'trusses'), (r'^LIGHT_', 'envelope_base'), (r'^SIGN_screen', 'trusses'), (r'^SIGN_|^SIGN', 'facade_skin'), (r'^(PITCH_|ENV_|GOAL_)', 'pitch'),
         (r'^DETAIL_player_tunnel', 'accesses'), (r'^DETAIL_', 'pitch'), (r'^(URB_|CAMPO_B)', 'urban')]
tagged = {}
for o in bpy.data.objects:
    if o.type != 'MESH' or 'v6_group' in o: continue
    colls = {c.name for c in o.users_collection}
    if 'Seats' in colls: g = 'seats'
    else:
        g = next((grp for rx, grp in RULES if re.match(rx, o.name)), None)
        if g is None and colls & {'ROADS', 'SIDEWALKS', 'PARKING', 'TERRAIN', 'CAMPO_B', 'BUILDINGS_ADJACENT', 'BUILDINGS_CONTEXT'}: g = 'urban'
    if g: o['v6_group'] = g
for o in SRC.objects: tagged[o['v6_group']] = tagged.get(o['v6_group'], 0) + 1
untagged = [o.name for o in bpy.data.objects if o.type == 'MESH' and 'v6_group' not in o and not o.users_collection[0].name.startswith('ARCHIVE')]
report = {'piers': N_PIER, 'new_groups': tagged, 'untagged_exported': untagged[:20], 'untagged_n': len(untagged), 'tris_new': sum(len(o.data.polygons) for o in SRC.objects)}
bpy.ops.wm.save_as_mainfile(filepath=P)
print('JSON' + json.dumps(report))
