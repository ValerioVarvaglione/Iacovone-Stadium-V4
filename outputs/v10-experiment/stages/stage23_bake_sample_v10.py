"""Stage 23 (V10 R2, ASSET) - BAKING SAMPLE: one LP object `V10BK_atlas` (3 pieces, 1 material, 1 draw call) with the baked atlas set on the pitch centre.
Run:  outputs/v10-experiment/build.sh r2-bake stage23_bake_sample_v10   (needs the bake first: outputs/v10-experiment/bake/run_bake.sh all && python3 -I bake/postprocess.py)
Geometry and UVs come from bake/bakelib.py (the same code that produced the textures; counts in docs/v10/r2/BAKING.md); nothing of the stadium is touched, no id/orientation changes.
Pieces (ESTIMATED test details, three coords = (bx, bz, -by)): P1 skin campata at by=0, P2 concrete stair at by=-4 (three z=+4), P3 base plate at by=+3.8 (three z=-3.8), all on the pitch (z=0.09).
Material: colour (sRGB) / normal (OpenGL, tangent) / ORM (R occlusion, G roughness, B metalness) on UV0 = atlas; UV1 = lightmap UV: the lightmap rides in the emissive slot ONLY so that TEXCOORD_1 survives
the export (src/ would move it to `lightMap`, channel 1); bake/finalize-glb.mjs sets emissiveFactor 0, so the default look is not affected."""
import bpy, os, sys, math
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.abspath(os.path.join(HERE, '..', '..', '..'))
sys.path.insert(0, ROOT + '/outputs/v10-experiment/bake')
import bakelib as B
P = os.environ.get('IAC_BLEND', ROOT + '/outputs/iacovone-v4-professional.blend')
bpy.ops.wm.open_mainfile(filepath=P)
TEX = ROOT + '/work/v10/exp/bake/tex/'
tmpl = bpy.data.objects['PITCH_base']
props = {k: tmpl[k] for k in ('v6_group', 'v7_category', 'v7_host') if k in tmpl}

lp = B.build_lp('V10BK_atlas'); B.make_lm_uv(lp)
lp.data.uv_layers['atlas'].active_render = True
for k, v in props.items(): lp[k] = v
# move to the same collection as the template (visibility/export parity)
for c in list(lp.users_collection): c.objects.unlink(lp)
tmpl.users_collection[0].objects.link(lp)
if 'V10BK' in bpy.data.collections and not bpy.data.collections['V10BK'].objects: bpy.data.collections.remove(bpy.data.collections['V10BK'])

def img(name, file, srgb):
    im = bpy.data.images.load(TEX + file, check_existing=False); im.name = name; im.colorspace_settings.name = 'sRGB' if srgb else 'Non-Color'; im.pack(); return im
m = bpy.data.materials.new('V10BK_atlas_mat'); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear()
out = nt.nodes.new('ShaderNodeOutputMaterial'); bsdf = nt.nodes.new('ShaderNodeBsdfPrincipled'); nt.links.new(bsdf.outputs['BSDF'], out.inputs['Surface'])
def tex(image, uvmap=None):
    t = nt.nodes.new('ShaderNodeTexImage'); t.image = image; t.extension = 'EXTEND'
    if uvmap: u = nt.nodes.new('ShaderNodeUVMap'); u.uv_map = uvmap; nt.links.new(u.outputs['UV'], t.inputs['Vector'])
    return t
c = tex(img('v10bk_atlas_color', 'v10bk_color.png', True), 'atlas'); n = tex(img('v10bk_atlas_normal', 'v10bk_normal.png', False), 'atlas'); o = tex(img('v10bk_atlas_occrm', 'v10bk_orm.png', False), 'atlas')
nt.links.new(c.outputs['Color'], bsdf.inputs['Base Color'])
nm = nt.nodes.new('ShaderNodeNormalMap'); nm.uv_map = 'atlas'; nt.links.new(n.outputs['Color'], nm.inputs['Color']); nt.links.new(nm.outputs['Normal'], bsdf.inputs['Normal'])
sp = nt.nodes.new('ShaderNodeSeparateColor'); nt.links.new(o.outputs['Color'], sp.inputs['Color']); nt.links.new(sp.outputs['Green'], bsdf.inputs['Roughness']); nt.links.new(sp.outputs['Blue'], bsdf.inputs['Metallic'])
lm = tex(img('v10bk_lm_sky', 'v10bk_lm_sky.png', False), 'lm'); nt.links.new(lm.outputs['Color'], bsdf.inputs['Emission Color']); bsdf.inputs['Emission Strength'].default_value = 1.0
m['v6_pbr'] = 'v10bk'            # optimize-v4.mjs: reuse the ORM texture as the occlusion map
lp.data.materials.clear(); lp.data.materials.append(m)
bpy.ops.wm.save_as_mainfile(filepath=P)
print('EXP stage23', len(lp.data.polygons), 'faces', len(lp.data.vertices), 'verts')
