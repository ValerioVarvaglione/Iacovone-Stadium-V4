"""Stage 15 (V9) — graded terrain with baked macro colour (see terrain_geometry_v9.py). Replaces URB_terrain (8-vertex box) by a flat grid at the same level.
Level: top face at z = -0.45 (as the old box). Same material (URB_ground, ambientCG Ground102 CC0), world-axis UV at 3.2 m. Colour attribute 'Col' (COLOR_0).
Run: blender -b --python stage15_terrain_v9.py   (after stage14, before stage8)"""
import bpy, bmesh, json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from pbrlib import box_uv
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..')); P = ROOT + '/outputs/iacovone-v4-professional.blend'
T = json.load(open(ROOT + '/work/v9/terrain.json'))
bpy.ops.wm.open_mainfile(filepath=P)
old = bpy.data.objects.get('URB_terrain'); coll = old.users_collection[0]; mat = old.data.materials[0]
for k in [o for o in bpy.data.objects if o.name in ('URB_terrain', 'URB_terrain_graded')]: bpy.data.objects.remove(k, do_unlink=True)
xs, ys, cols = T['xs'], T['ys'], T['colors']; nx, ny = len(xs), len(ys)
bm = bmesh.new(); V = [[bm.verts.new((xs[i], ys[j], -0.45)) for j in range(ny)] for i in range(nx)]
for i in range(nx - 1):
    for j in range(ny - 1): bm.faces.new((V[i][j], V[i + 1][j], V[i + 1][j + 1], V[i][j + 1]))
bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
for f in bm.faces:
    if f.normal.z < 0: f.normal_flip()
me = bpy.data.meshes.new('URB_terrain'); bm.to_mesh(me); bm.free(); me.materials.append(mat)
attr = me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT')
for i in range(nx):
    for j in range(ny): attr.data[i * ny + j].color = (*cols[i * ny + j], 1.0)
me.color_attributes.active_color = attr; me.color_attributes.render_color_index = 0
ob = bpy.data.objects.new('URB_terrain', me); coll.objects.link(ob)
ob['v6_group'] = 'urban'; ob['evidence'] = 'estimated'; ob['v9_terrain'] = 'graded grid with baked macro colour'
for p in me.polygons: p.use_smooth = True
box_uv(ob, 3.2)
bpy.ops.wm.save_as_mainfile(filepath=P)
print('JSON' + json.dumps({'verts': len(me.vertices), 'tris': len(me.polygons) * 2}))
