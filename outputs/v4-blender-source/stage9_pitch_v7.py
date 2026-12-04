"""Stage 9 (V7 · G) — photoreal pitch in Blender: PBR atlas + BAKED ambient occlusion.
 * PITCH_base gets real UVs over its 110 x 73 m footprint (u = (x+55)/110, v = (y+36.5)/73) and the material V7_pitch:
     base colour = pbr/pitch_color.jpg (mowing stripes, wear, every FIFA marking — see prepare_pitch.py)
     ORM         = R: ambient occlusion baked here with Cycles from the stands, parapet, benches, goals (roof/skin/trusses/urban hidden: open-sky AO,
                      so it stays correct when the roof fades in sector mode; the sun shadows stay dynamic in the viewer)
                   G: roughness (grass 0.92, paint 0.75) · B: 0
 * the old stripe / line meshes (PITCH_mowing_*, PITCH_goalline_*, PITCH_halfway, PITCH_touchline_*) are archived: the markings now live in the texture
   (crisp with anisotropic filtering, no z-fighting, 50 fewer meshes).
 * ARCH_pitch_parapet becomes the blue perimeter board band (V7_pitch_band).
Run: blender -b --python stage9_pitch_v7.py   (after stage7, before stage8)"""
import bpy, bmesh, json, os, time
import numpy as np
from mathutils import Vector
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..')); HERE = os.path.dirname(os.path.abspath(__file__)); P = ROOT + '/outputs/iacovone-v4-professional.blend'
PBR = HERE + '/pbr/'
bpy.ops.wm.open_mainfile(filepath=P)
ARCH = bpy.data.collections['ARCHIVE_NOT_EXPORTED']
for im in list(bpy.data.images):                      # idempotent re-runs: a stale datablock on the same file path makes Blender save an empty ORM
    if im.name.startswith(('pitch_', 'v7_')): bpy.data.images.remove(im)
base = bpy.data.objects['PITCH_base']

# ---- 1. UVs over the whole footprint -------------------------------------------------------------------------------------------------
me = base.data; bm = bmesh.new(); bm.from_mesh(me); uvl = bm.loops.layers.uv.verify(); W = base.matrix_world
for f in bm.faces:
    for l in f.loops:
        p = W @ l.vert.co; l[uvl].uv = ((p.x + 55.0) / 110.0, (p.y + 36.5) / 73.0)
bm.to_mesh(me); bm.free()

# ---- 2. archive the stripe and line meshes -------------------------------------------------------------------------------------------
archived = []
for o in list(bpy.data.objects):
    if o.name.startswith(('PITCH_mowing_', 'PITCH_goalline_', 'PITCH_halfway', 'PITCH_touchline_')):
        for c in list(o.users_collection): c.objects.unlink(o)
        ARCH.objects.link(o); o['archived'] = True; o['archive_reason'] = 'V7: markings and mowing stripes baked into the pitch atlas (V7_pitch)'; archived.append(o.name)

# ---- 3. AO bake with Cycles ----------------------------------------------------------------------------------------------------------
AO_W, AO_H = 1280, 850
ao_img = bpy.data.images.new('v7_pitch_ao_bake', AO_W, AO_H, alpha=False, float_buffer=True); ao_img.colorspace_settings.name = 'Non-Color'
mat = bpy.data.materials.get('V7_pitch') or bpy.data.materials.new('V7_pitch'); mat.use_nodes = True; nt = mat.node_tree; nt.nodes.clear()
out = nt.nodes.new('ShaderNodeOutputMaterial'); bsdf = nt.nodes.new('ShaderNodeBsdfPrincipled'); nt.links.new(bsdf.outputs['BSDF'], out.inputs['Surface'])
bake_node = nt.nodes.new('ShaderNodeTexImage'); bake_node.image = ao_img; bake_node.name = 'BAKE_TARGET'
nt.nodes.active = bake_node
base.data.materials.clear(); base.data.materials.append(mat)

hidden = []
for o in bpy.data.objects:
    if o.type != 'MESH': continue
    g = o.get('v6_group')
    if g in ('roof', 'trusses', 'facade_skin', 'urban') or o.name.startswith(('SIGN', 'LIGHT_', 'ENV_')) or any(c.name.startswith('ARCHIVE') for c in o.users_collection):
        o.hide_render = True; hidden.append(o.name)
sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = 96; sc.cycles.use_denoising = False
if sc.world is None: sc.world = bpy.data.worlds.new('W')
sc.world.light_settings.distance = 45.0
sc.cycles.bake_type = 'AO'
for o in bpy.context.view_layer.objects: o.select_set(False)
base.select_set(True); bpy.context.view_layer.objects.active = base
t0 = time.time()
bpy.ops.object.bake(type='AO', margin=4, use_clear=True)
print('AO bake s', round(time.time() - t0, 1))
for n in hidden: bpy.data.objects[n].hide_render = False
ao = np.empty(AO_W * AO_H * 4, np.float32); ao_img.pixels.foreach_get(ao); ao = ao.reshape(AO_H, AO_W, 4)[..., 0]

# ---- 4. ORM pack: R = baked AO, G = roughness, B = 0 -----------------------------------------------------------------------------------
# R = AO (open-air AO of a pitch is mild: the exponent makes the stand shade readable; the 0.42 floor keeps the margins under the parapet/benches from going black),
# G = roughness (pitch_rough.png resampled), B = 0. Blender 4.5 in background mode reads the 8-bit roughness PNG as zeros and writes an empty JPEG for a generated image
# filled from numpy, so the packing is done with Pillow in a helper process (deterministic, same result on every run).
import subprocess
ao_final = 0.42 + 0.58 * np.clip(ao, 0, 1) ** 1.8
np.save(PBR + '_pitch_ao_tmp.npy', ao_final.astype(np.float32))
HELPER = ("import numpy as np, sys\nfrom PIL import Image\n"
          "ao = np.flipud(np.load(sys.argv[1]))                      # Blender row 0 = bottom\n"
          "h, w = ao.shape; rough = np.asarray(Image.open(sys.argv[2]).convert('L').resize((w, h), Image.BILINEAR), np.float32) / 255\n"
          "orm = np.stack([ao, rough, np.zeros_like(ao)], -1)\nImage.fromarray((np.clip(orm, 0, 1) * 255 + 0.5).astype(np.uint8)).save(sys.argv[3], quality=92)\n")
subprocess.run(['python3', '-I', '-c', HELPER, PBR + '_pitch_ao_tmp.npy', PBR + 'pitch_rough.png', PBR + 'pitch_orm.jpg'], check=True)
os.remove(PBR + '_pitch_ao_tmp.npy')
stats = {'ao_exponent': 1.8, 'ao_min': float(ao.min()), 'ao_mean': float(ao.mean()), 'ao_p5': float(np.percentile(ao, 5))}

# ---- 5. final V7_pitch material -------------------------------------------------------------------------------------------------------
nt.nodes.clear()
out = nt.nodes.new('ShaderNodeOutputMaterial'); bsdf = nt.nodes.new('ShaderNodeBsdfPrincipled'); nt.links.new(bsdf.outputs['BSDF'], out.inputs['Surface'])
def tex(path, srgb):
    t = nt.nodes.new('ShaderNodeTexImage'); im = bpy.data.images.load(path, check_existing=False); im.colorspace_settings.name = 'sRGB' if srgb else 'Non-Color'; t.image = im; t.extension = 'EXTEND'; return t
c = tex(PBR + 'pitch_color.jpg', True); o_ = tex(PBR + 'pitch_orm.jpg', False)
nt.links.new(c.outputs['Color'], bsdf.inputs['Base Color'])
sp = nt.nodes.new('ShaderNodeSeparateColor'); nt.links.new(o_.outputs['Color'], sp.inputs['Color']); nt.links.new(sp.outputs['Green'], bsdf.inputs['Roughness']); nt.links.new(sp.outputs['Blue'], bsdf.inputs['Metallic'])
bsdf.inputs['Specular IOR Level'].default_value = 0.35
mat['v6_pbr'] = 'pitch'; mat['v7_pitch_atlas'] = 'pitch_color.jpg 2560x1700 (23 px/m) + pitch_orm.jpg 1280x850 (R=baked AO)'
# the bake image must not be exported
bpy.data.images.remove(ao_img)

# ---- 6. blue perimeter board band ------------------------------------------------------------------------------------------------------
band = bpy.data.materials.get('V7_pitch_band') or bpy.data.materials.new('V7_pitch_band'); band.use_nodes = True; bb = band.node_tree.nodes['Principled BSDF']
bb.inputs['Base Color'].default_value = (0.012, 0.075, 0.30, 1); bb.inputs['Roughness'].default_value = 0.42; bb.inputs['Metallic'].default_value = 0.0
par = bpy.data.objects['ARCH_pitch_parapet']; par.data.materials.clear(); par.data.materials.append(band)
bpy.ops.wm.save_as_mainfile(filepath=P)
print('JSON' + json.dumps({'archived': len(archived), 'ao': stats, 'hidden_for_bake': len(hidden)}))
