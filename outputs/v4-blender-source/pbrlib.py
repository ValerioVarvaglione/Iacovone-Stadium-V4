"""Shared Blender helpers for the PBR stages (V6 stage6 + V7 stages 10–12): material factory from the packed maps in pbr/, and real-world-scale UV projections."""
import bpy, bmesh, os
HERE = os.path.dirname(os.path.abspath(__file__)); PBR = HERE + '/pbr/'
def img(file, srgb):
    im = bpy.data.images.load(PBR + file, check_existing=True); im.colorspace_settings.name = 'sRGB' if srgb else 'Non-Color'; return im
def make_pbr(mat, prefix, tint=(1, 1, 1), uv_scale=(1, 1), normal_strength=1.0, rough_mul=1.0, metal_mul=1.0, spec=None):
    """Principled material wired like glTF: colour (sRGB) · normal (OpenGL) · ORM (R occlusion, G roughness, B metalness). tint -> baseColorFactor."""
    mat.use_nodes = True; nt = mat.node_tree; nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputMaterial'); bsdf = nt.nodes.new('ShaderNodeBsdfPrincipled'); nt.links.new(bsdf.outputs['BSDF'], out.inputs['Surface'])
    uv = nt.nodes.new('ShaderNodeTexCoord'); mp = nt.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (uv_scale[0], uv_scale[1], 1); nt.links.new(uv.outputs['UV'], mp.inputs['Vector'])
    def tex(file, srgb):
        t = nt.nodes.new('ShaderNodeTexImage'); t.image = img(file, srgb); t.extension = 'REPEAT'; nt.links.new(mp.outputs['Vector'], t.inputs['Vector']); return t
    c = tex(prefix + '_color.jpg', True); n = tex(prefix + '_normal.jpg', False); o = tex(prefix + '_orm.jpg', False)
    if tuple(tint) != (1, 1, 1):
        mx = nt.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.blend_type = 'MULTIPLY'; mx.inputs['Factor'].default_value = 1.0
        nt.links.new(c.outputs['Color'], mx.inputs['A']); mx.inputs['B'].default_value = (*tint, 1); nt.links.new(mx.outputs['Result'], bsdf.inputs['Base Color'])
    else: nt.links.new(c.outputs['Color'], bsdf.inputs['Base Color'])
    nm = nt.nodes.new('ShaderNodeNormalMap'); nm.inputs['Strength'].default_value = normal_strength; nt.links.new(n.outputs['Color'], nm.inputs['Color']); nt.links.new(nm.outputs['Normal'], bsdf.inputs['Normal'])
    sp = nt.nodes.new('ShaderNodeSeparateColor'); nt.links.new(o.outputs['Color'], sp.inputs['Color']); nt.links.new(sp.outputs['Green'], bsdf.inputs['Roughness']); nt.links.new(sp.outputs['Blue'], bsdf.inputs['Metallic'])
    if spec is not None: bsdf.inputs['Specular IOR Level'].default_value = spec
    mat['v6_pbr'] = prefix
def box_uv(ob, tile):
    """World-axis box projection: each face takes the plane most perpendicular to its normal; units = metres / tile (real-world scale)."""
    me = ob.data; bm = bmesh.new(); bm.from_mesh(me); uvl = bm.loops.layers.uv.verify(); W = ob.matrix_world
    for f in bm.faces:
        n = (W.to_3x3() @ f.normal); ax = max(range(3), key=lambda i: abs(n[i]))
        for l in f.loops:
            p = W @ l.vert.co; u, v = {0: (p.y, p.z), 1: (p.x, p.z), 2: (p.x, p.y)}[ax]; l[uvl].uv = (u / tile, v / tile)
    bm.to_mesh(me); bm.free()
