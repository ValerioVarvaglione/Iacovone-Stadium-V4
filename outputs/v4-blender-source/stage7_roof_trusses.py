"""Stage 7 (V6 · G) — volumetric roof structure: main cantilever trusses, nodes, edge ring beams and support masts, modelled in Blender.
Replaces TRUSS_V4_secondary_depth (square chords of 0.26 m, one plane) which read as thin lines. Reference: Gaballo Engineering / construction photos
("travi reticolari spaziali a sbalzo", closely spaced trusses and secondary members under the roof) — section and member sizes are an ESTIMATE, not a drawing.

Per bay (64, aligned with the 64 piers of the arcade — one truss per structural bay):
  * triangular-section cantilever truss (1 top chord, 2 bottom chords) from the outer support (a=94) to the inner edge (a=75.7), depth tapering 3.2 m -> 1.4 m
  * top chord follows the underside of ROOF_V51_panels; 8 panels, Warren diagonals on both flanks, struts, cross bracing every other panel, gusset plates at the top nodes
  * support mast (0.9 x 1.0 m) from the top of STRUCT_upper_back_wall to the truss root
Plus continuous inner and outer ring beams. All members are real boxes with volume (chords 0.38–0.5 m, diagonals 0.24–0.3 m), merged into 3 meshes for batching.
Run: blender -b --python stage7_roof_trusses.py   (after stage6, before stage3)"""
import bpy, bmesh, json, math, os
from mathutils import Vector, Matrix
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..')); P = ROOT + '/outputs/iacovone-v4-professional.blend'
bpy.ops.wm.open_mainfile(filepath=P)
root = bpy.data.collections['IACOVONE']; STR = bpy.data.collections['STRUCTURE_V4']; ARCH = bpy.data.collections['ARCHIVE_NOT_EXPORTED']
steel = bpy.data.materials['V4_truss_steel_secondary']; frame = bpy.data.materials['V4_floodlight_frame']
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
def beam(bm, p0, p1, w, h=None, mi=0, up=Vector((0, 0, 1)), caps=False):
    """Box member from p0 to p1 with cross-section w x h. End caps are omitted by default: the ends are buried in gusset plates / neighbouring members (saves a third of the triangles)."""
    p0, p1 = Vector(p0), Vector(p1); d = p1 - p0; L = d.length
    if L < 1e-5: return
    z = d.normalized(); x = up.cross(z)
    if x.length < 1e-4: x = Vector((1, 0, 0)).cross(z)
    x.normalize(); y = z.cross(x); h = h or w; c = (p0 + p1) / 2; vs = []
    for sx in (-1, 1):
        for sy in (-1, 1):
            for sz in (-1, 1): vs.append(bm.verts.new(c + x * sx * w / 2 + y * sy * h / 2 + z * sz * L / 2))
    for q in [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6)] + ([(0, 2, 6, 4), (1, 5, 7, 3)] if caps else []):
        try: f = bm.faces.new([vs[i] for i in q]); f.material_index = mi
        except ValueError: pass
def plate(bm, c, size, mi=1):
    r = bmesh.ops.create_cube(bm, size=1.0); bmesh.ops.scale(bm, vec=size, verts=r['verts']); bmesh.ops.translate(bm, vec=c, verts=r['verts'])
    for f in {f for v in r['verts'] for f in v.link_faces}: f.material_index = mi

N = 64; A_OUT, A_IN = 94.0, 75.7
def roof_under(a): return 24.9 + (95.0 - a) * (5.9 / 19.5) - 0.55          # underside of ROOF_V51_panels (24.9 m at a=95 -> 30.8 m at a=75.5), minus purlin clearance
MAST_S = perimeter_samples(92.9, N); out_s = perimeter_samples(A_OUT, N); in_s = perimeter_samples(A_IN, N)
bm = bmesh.new(); bg = bmesh.new(); bmast = bmesh.new(); members = 0
PANELS = 8
for i in range(N):
    po, to, no = out_s[i]; pi_, ti, ni = in_s[i]
    def top(t):
        a = A_OUT + (A_IN - A_OUT) * t; p = po.lerp(pi_, t); return Vector((p.x, p.y, roof_under(a)))
    def depth(t): return 3.2 - 1.8 * t
    def side(t, s):                                                           # bottom chord position: lateral offset s along the local tangent
        tp = top(t); tan = to.lerp(ti, t).normalized(); return tp - Vector((0, 0, depth(t))) + tan * s * (1.0 - 0.35 * t)
    ts = [k / PANELS for k in range(PANELS + 1)]
    for k in range(PANELS):
        a, b = ts[k], ts[k + 1]
        beam(bm, top(a), top(b), 0.5 - 0.12 * a, 0.42 - 0.1 * a); members += 1                       # top chord (tapers towards the tip)
        for s in (-1, 1):
            beam(bm, side(a, s), side(b, s), 0.34, 0.34); members += 1                               # bottom chords
            if k % 2 == 0: beam(bm, top(a), side(b, s), 0.26, 0.26)                                   # Warren diagonals, alternating
            else: beam(bm, side(a, s), top(b), 0.26, 0.26)
            members += 1
        if k % 2 == 0: beam(bm, side(a, -1), side(b, 1), 0.2, 0.2); members += 1                       # cross bracing every other panel
        else: beam(bm, side(a, 1), side(b, -1), 0.2, 0.2); members += 1
    for k in range(PANELS + 1):                                                                       # struts (top node -> mid bottom) and gussets
        t = ts[k]; tp = top(t); mid = (side(t, -1) + side(t, 1)) / 2
        beam(bm, tp, mid, 0.3, 0.3); members += 1
        beam(bm, side(t, -1), side(t, 1), 0.24, 0.24); members += 1                                   # bottom spreader
        plate(bg, tp + Vector((0, 0, 0.05)), (0.75, 0.75, 0.22)); plate(bg, mid, (0.5, 0.5, 0.18))
    r = top(0.0); base = r - Vector((0, 0, depth(0.0)))                                                # support mast onto the upper back wall (top at 17.0 m)
    mp = MAST_S[i][0]
    beam(bmast, Vector((mp.x, mp.y, 17.0)), Vector((mp.x, mp.y, base.z + 0.2)), 0.9, 1.0, 0, up=Vector((1, 0, 0))); members += 1
    plate(bg, Vector((mp.x, mp.y, base.z + 0.3)), (1.4, 1.4, 0.3))
# continuous edge beams along the inner and outer rim (follow the 52-point rings)
def ring_beam(a, z0, w, h):
    pts = loop(a, 0.0, 24); n = len(pts)
    for j in range(n):
        p, q = pts[j], pts[(j + 1) % n]; beam(bm, Vector((p.x, p.y, z0(a))), Vector((q.x, q.y, z0(a))), w, h, up=Vector((0, 0, 1)), caps=True)
ring_beam(A_IN + 0.0, lambda a: roof_under(a) - 1.4, 0.5, 0.9)
ring_beam(A_OUT - 0.2, lambda a: roof_under(a) - 3.2, 0.55, 0.8)
def make(name, b, mats, group, props):
    me = bpy.data.meshes.new(name); b.to_mesh(me); b.free()
    for m in mats: me.materials.append(m)
    ob = bpy.data.objects.new(name, me); STR.objects.link(ob); ob['v6_group'] = group
    for k, v in props.items(): ob[k] = v
    return ob
old = bpy.data.objects.get('TRUSS_V4_secondary_depth')
if old:
    for c in list(old.users_collection): c.objects.unlink(old)
    ARCH.objects.link(old); old['archived'] = True; old['archive_reason'] = 'replaced in V6 by TRUSS_V6_main (thin square chords read as lines)'
ev = 'ESTIMATED: member sizes and bay spacing from construction photos (Gaballo Engineering); not a structural drawing'
bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); bmesh.ops.recalc_face_normals(bg, faces=bg.faces[:]); bmesh.ops.recalc_face_normals(bmast, faces=bmast.faces[:])
o1 = make('TRUSS_V6_main', bm, [steel], 'trusses', {'evidence': ev, 'bays': N, 'members': members})
o2 = make('TRUSS_V6_nodes', bg, [steel, frame], 'trusses', {'evidence': ev, 'role': 'gusset plates and mast heads'})
o3 = make('TRUSS_V6_masts', bmast, [steel], 'trusses', {'evidence': ev, 'role': 'support masts from the upper back wall to the truss roots'})
# UVs: world box projection, 1 UV unit = 1 m
def box_uv(ob, tile):
    me = ob.data; b = bmesh.new(); b.from_mesh(me); uvl = b.loops.layers.uv.verify(); W = ob.matrix_world
    for f in b.faces:
        n = W.to_3x3() @ f.normal; ax = max(range(3), key=lambda i: abs(n[i]))
        for l in f.loops:
            p = W @ l.vert.co; u, v = {0: (p.y, p.z), 1: (p.x, p.z), 2: (p.x, p.y)}[ax]; l[uvl].uv = (u / tile, v / tile)
    b.to_mesh(me); b.free()
for o in (o1, o2, o3): box_uv(o, 1.0)
bpy.ops.wm.save_as_mainfile(filepath=P)
print('JSON' + json.dumps({'bays': N, 'members': members, 'tris': {o.name: len(o.data.polygons) * 2 for o in (o1, o2, o3)}}))
