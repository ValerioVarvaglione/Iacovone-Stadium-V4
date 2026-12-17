"""NX-2 geometry fix — STRUCT_lower_stand_body (lower-ring concrete body + back wall).

Defect (found by the NX-1 view audit, confirmed by section probes in the viewer, ~900 lower-ring seats = rows 15 and 16 of every sector):
  stage4_structure.py sweeps the body around dims(a): short half-axis b = a - 19 - (a - 58.5)/12 and corner radius 12 + (a - 58.5)*0.278.
  The seat layout (src/seat-layout.js, the source of truth for ids/positions) uses a constant offset: W = A - 19.0 and radius 12 + row*0.13.
  => on the short sides the back wall (a = 81.2..81.8) lands at z = 60.3..60.9, i.e. 1.9 m IN FRONT of row 16 (z 62.28) and across row 15 (z 60.96); on the
     long sides the wall front (x 81.2) sits 0.08 m behind row 16's centre (x 81.28), so the seat back/eye is inside the wall. Corners differ by up to ~4 m (radius 18.3 vs 14.0).
Fix (source of the model, not a runtime patch): rebuild ONLY this solid with the seat-layout parametrisation and push the wall behind the last row:
  wall front a = 82.2 (row 16 centre 81.28 + 0.92 m seat depth + clearance), 0.6 m thick, top 10.8 m so it ends inside STRUCT_upper_stand_wedge (soffit 10.1..10.6 there).
  Rake top keeps the original slope 0.30 (0.85 m at a = 58.5): 7.96 m at the wall, 0.18..0.46 m below the treads of ARCH_lower_rake.
Nothing else is moved: seats, ids, rake, mezzanine slab, upper wedge, roof are untouched. Evidence tag stays ESTIMATED (no structural drawings; the reference photos do not show the back of the lower ring).
Run: IAC_BLEND_IN=<r3-all.blend> IAC_BLEND_OUT=<nx2-all.blend> blender -b --python stage20_nx2_lower_stand_fix.py"""
import bpy, bmesh, math, os
from mathutils import Vector
SRC = os.environ['IAC_BLEND_IN']; OUT = os.environ['IAC_BLEND_OUT']
bpy.ops.wm.open_mainfile(filepath=SRC)
ob = bpy.data.objects['STRUCT_lower_stand_body']; old = ob.data
mats = [m for m in old.materials]; TILE = 2.0
STEP, RISE = 1.32, 0.39
def loop_seat(a, z, n=12):
    """Rounded rectangle exactly as seat-layout.js: half-length A, half-width A-19, corner radius 12 + row*0.13 (row = (A-59.5)/1.32 - 0.5)."""
    b = a - 19.0; r = 12.0 + ((a - 59.5) / STEP - 0.5) * 0.13; pts = []
    for ci, (sx, sy) in enumerate([(1, 1), (-1, 1), (-1, -1), (1, -1)]):
        cx, cy = sx * (a - r), sy * (b - r)
        for k in range(n + 1):
            t = math.radians(90 * ci + 90 * k / n); pts.append(Vector((cx + r * math.cos(t), cy + r * math.sin(t), z)))
    return pts
def sweep(profile, mi=0):
    bm = bmesh.new(); uvl = bm.loops.layers.uv.new('UVMap'); K = len(profile); rings = [loop_seat(a, z) for a, z in profile]; N = len(rings[0])
    verts = [[bm.verts.new(p) for p in r] for r in rings]; cum = []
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
            for l, uv in zip(f.loops, [(cum[i][j], vc[i]), (cum[i][j + 1], vc[i]), (cum[i2][j + 1], vc[i + 1]), (cum[i2][j], vc[i + 1])]): l[uvl].uv = (uv[0] / TILE, uv[1] / TILE)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); return bm
WALL_FRONT, WALL_BACK, WALL_TOP = 82.2, 82.8, 10.8
slope = (7.66 - 0.85) / (81.2 - 58.5)                         # original body slope, kept
top_at_wall = 0.85 + slope * (WALL_FRONT - 58.5)
profile = [(58.5, 0.25), (WALL_BACK, 0.25), (WALL_BACK, WALL_TOP), (WALL_FRONT, WALL_TOP), (WALL_FRONT, top_at_wall), (58.5, 0.85)]
bm = sweep(profile); me = bpy.data.meshes.new('STRUCT_lower_stand_body'); bm.to_mesh(me); bm.free()
for m in mats: me.materials.append(m)
for p in me.polygons: p.use_smooth = False
ob.data = me; bpy.data.meshes.remove(old)
ob['nx2_fix'] = 'stage20: seat-layout parametrisation, back wall moved from a=81.2 to 82.2 (behind row 16), see docstring'
ob['evidence'] = 'ESTIMATED: section derived from the model; reference photos do not show the back of the lower ring; aligned to the seat layout (NX-2)'
bpy.ops.wm.save_as_mainfile(filepath=OUT, compress=True)
print('JSON', {'wall_front': WALL_FRONT, 'top_at_wall': round(top_at_wall, 3), 'faces': len(me.polygons)})
