"""Stage 6 (V6 · D–E) — real PBR materials (ambientCG, CC0) applied in the Blender source, with real-world-scale UVs.
Sample scope (verified in the browser before extending): stand concrete (new STRUCT_/FOUND_ solids) and the galvanized steel of the spatial trusses,
the secondary trusses and the floodlight gantries. Maps live in pbr/ (prepare_pbr.py packs them: colour sRGB, normal OpenGL, ORM = occlusion/roughness/metalness).
glTF-Transform (optimize-v4.mjs) later wires the R channel of the ORM texture as the occlusion texture.
UV scale: 1 UV unit = 2 m for concrete (the texture tile is 2 m); 1 UV unit = 1 m for steel (box projection in world axes).
Run: blender -b --python stage6_pbr_sample.py   (after stage5, before stage3)"""
import bpy, bmesh, json, os
from mathutils import Vector
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..')); HERE = os.path.dirname(os.path.abspath(__file__))
P = ROOT + '/outputs/iacovone-v4-professional.blend'
bpy.ops.wm.open_mainfile(filepath=P)
PBR = HERE + '/pbr/'
def img(file, srgb):
    im = bpy.data.images.load(PBR + file, check_existing=True); im.colorspace_settings.name = 'sRGB' if srgb else 'Non-Color'; im.pack() if False else None; return im
def make_pbr(mat, prefix, tint=(1, 1, 1), uv_scale=(1, 1), normal_strength=1.0, rough_mul=1.0):
    mat.use_nodes = True; nt = mat.node_tree; nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputMaterial'); bsdf = nt.nodes.new('ShaderNodeBsdfPrincipled'); nt.links.new(bsdf.outputs['BSDF'], out.inputs['Surface'])
    uv = nt.nodes.new('ShaderNodeTexCoord'); mp = nt.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (uv_scale[0], uv_scale[1], 1); nt.links.new(uv.outputs['UV'], mp.inputs['Vector'])
    def tex(file, srgb):
        t = nt.nodes.new('ShaderNodeTexImage'); t.image = img(file, srgb); t.extension = 'REPEAT'; nt.links.new(mp.outputs['Vector'], t.inputs['Vector']); return t
    c = tex(prefix + '_color.jpg', True); n = tex(prefix + '_normal.jpg', False); o = tex(prefix + '_orm.jpg', False)
    if tint != (1, 1, 1):                                   # exported by the glTF exporter as baseColorFactor (keeps the dark variant a distinct material)
        mx = nt.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.blend_type = 'MULTIPLY'; mx.inputs['Factor'].default_value = 1.0
        nt.links.new(c.outputs['Color'], mx.inputs['A']); mx.inputs['B'].default_value = (*tint, 1); nt.links.new(mx.outputs['Result'], bsdf.inputs['Base Color'])
    else: nt.links.new(c.outputs['Color'], bsdf.inputs['Base Color'])
    nm = nt.nodes.new('ShaderNodeNormalMap'); nm.inputs['Strength'].default_value = normal_strength; nt.links.new(n.outputs['Color'], nm.inputs['Color']); nt.links.new(nm.outputs['Normal'], bsdf.inputs['Normal'])
    sp = nt.nodes.new('ShaderNodeSeparateColor'); nt.links.new(o.outputs['Color'], sp.inputs['Color']); nt.links.new(sp.outputs['Green'], bsdf.inputs['Roughness']); nt.links.new(sp.outputs['Blue'], bsdf.inputs['Metallic'])
    mat['v6_pbr'] = prefix
def box_uv(ob, tile):
    """World-axis box projection: each face takes the plane most perpendicular to its normal; units = metres / tile (real-world scale)."""
    me = ob.data; bm = bmesh.new(); bm.from_mesh(me); uvl = bm.loops.layers.uv.verify(); W = ob.matrix_world
    for f in bm.faces:
        n = (W.to_3x3() @ f.normal); ax = max(range(3), key=lambda i: abs(n[i]))
        for l in f.loops:
            p = W @ l.vert.co; u, v = {0: (p.y, p.z), 1: (p.x, p.z), 2: (p.x, p.y)}[ax]; l[uvl].uv = (u / tile, v / tile)
    bm.to_mesh(me); bm.free()

done = {}
# concrete of the new structure: stay named V6_concrete / V6_concrete_dark so assignments and viewer rules are untouched (the viewer tints the dark variant)
for name, tint in (('V6_concrete', (1, 1, 1)), ('V6_concrete_dark', (0.42, 0.43, 0.45))):
    make_pbr(bpy.data.materials[name], 'concrete', tint=tint); done[name] = 'concrete (ambientCG Concrete034)'
# galvanized steel of the trusses and gantries
for name in ('V51_Truss_steel', 'V4_truss_steel_secondary', 'V4_floodlight_frame'):
    m = bpy.data.materials.get(name)
    if m: make_pbr(m, 'galvanized_steel', normal_strength=1.0); done[name] = 'galvanized_steel (ambientCG Metal049A)'
uvd = []
for oname in ('TRUSS_V51_spatial', 'TRUSS_V4_secondary_depth', 'LIGHT_V4_floodlight_gantries'):
    ob = bpy.data.objects.get(oname)
    if ob: box_uv(ob, 1.0); uvd.append(oname)
bpy.ops.wm.save_as_mainfile(filepath=P)
print('JSON' + json.dumps({'materials': done, 'uv_projected': uvd}))
