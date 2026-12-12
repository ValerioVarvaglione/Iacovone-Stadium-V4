"""R2 BAKING: Cycles reference render of the HIGH-POLY sample against the LOW-POLY + baked atlas (colour, normal, roughness, metalness; no AO map: Cycles does its own occlusion),
same cameras as the Three.js views, same sun (2.8) and sky (uniform 0.6): the fidelity of the NORMAL BAKE itself, independent of the web renderer.
Run (under the lock):  outputs/v10-experiment/bake/run_render.sh     -> work/v10/exp/bake/render/blender__{hp,lp}__<view>.png  (docs copy made by compare.py)"""
import bpy, sys, os, math, time, json
import numpy as np
from mathutils import Vector
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE); import bakelib as B
ROOT = os.path.abspath(os.path.join(HERE, '..', '..', '..')); TEX = ROOT + '/work/v10/exp/bake/tex/'; OUT = ROOT + '/work/v10/exp/bake/render/'; os.makedirs(OUT, exist_ok=True)
VIEWS = {'skin': ((-1.7, 1.9, 0.5), (0, 1.7, 0.35), 42), 'plate': ((-1.4, 1.7, -3.8), (0, 0.17, -3.8), 42), 'stair': ((-2.7, 1.5, 2.3), (0.9, 0.35, 4.1), 48)}   # three coords
only = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else list(VIEWS)
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = 48; sc.cycles.use_denoising = True; sc.cycles.denoiser = 'OPENIMAGEDENOISE'
sc.render.resolution_x, sc.render.resolution_y = 960, 600; sc.view_settings.view_transform = 'Standard'
sc.world = bpy.data.worlds.new('w'); sc.world.use_nodes = True; bg = sc.world.node_tree.nodes['Background']; bg.inputs['Color'].default_value = (0.62, 0.72, 0.9, 1); bg.inputs['Strength'].default_value = 0.6
ld = bpy.data.lights.new('sun', 'SUN'); ld.energy = 2.8; ld.angle = math.radians(0.53); sun = bpy.data.objects.new('sun', ld); B.link(sun, 'CTX'); sun.rotation_euler = Vector((-120, 90, 141)).normalized().to_track_quat('Z', 'Y').to_euler()
def mat_plain(name, alb):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (*alb, 1); b.inputs['Roughness'].default_value = 1; return m
gm = bpy.data.meshes.new('g'); import bmesh; bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1); bm.to_mesh(gm); bm.free(); g = bpy.data.objects.new('ground', gm); g.scale = (80, 80, 1); g.location = (0, 0, B.GROUND_Z - 0.51); gm.materials.append(mat_plain('gm', (0.12, 0.28, 0.07))); B.link(g, 'CTX')
cam_d = bpy.data.cameras.new('c'); cam = bpy.data.objects.new('c', cam_d); B.link(cam, 'CTX'); sc.camera = cam; cam_d.sensor_fit = 'VERTICAL'
def aim(view):
    p, t, fov = VIEWS[view]; P = Vector((p[0], -p[2], p[1])); T = Vector((t[0], -t[2], t[1]))     # three (x,y,z) -> Blender (x, -z, y)
    cam.location = P; cam.rotation_euler = (T - P).to_track_quat('-Z', 'Y').to_euler(); cam_d.angle = math.radians(fov)
def render(name):
    sc.render.filepath = OUT + name + '.png'; t0 = time.time(); bpy.ops.render.render(write_still=True); print('JSON' + json.dumps({name + '_s': round(time.time() - t0, 1)}), flush=True)
def attr_mat():
    m = bpy.data.materials.new('hp_attr'); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']
    for key, inp, kind in (('col', 'Base Color', 'Color'), ('rough', 'Roughness', 'Fac'), ('metal', 'Metallic', 'Fac')):
        a = nt.nodes.new('ShaderNodeAttribute'); a.attribute_name = key; nt.links.new(a.outputs[kind], b.inputs[inp])
    return m
# ---- HP
hp = [B.build_hp_skin(0.003)[0], B.build_hp_stair(0.004)[0], B.build_hp_plate(0.0025)[0]]; am = attr_mat()
for o in hp: o.data.materials.append(am)
for v in only: aim(v); render(f'blender__hp__{v}')
for o in hp: o.hide_render = True
# ---- LP + baked maps
lp = B.build_lp(); m = bpy.data.materials.new('lp'); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']
def tex(f, srgb):
    t = nt.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(TEX + f); t.image.colorspace_settings.name = 'sRGB' if srgb else 'Non-Color'; t.extension = 'EXTEND'; return t
c, n, o = tex('v10bk_color.png', True), tex('v10bk_normal.png', False), tex('v10bk_orm.png', False)
nt.links.new(c.outputs['Color'], b.inputs['Base Color']); nm = nt.nodes.new('ShaderNodeNormalMap'); nt.links.new(n.outputs['Color'], nm.inputs['Color']); nt.links.new(nm.outputs['Normal'], b.inputs['Normal'])
sp = nt.nodes.new('ShaderNodeSeparateColor'); nt.links.new(o.outputs['Color'], sp.inputs['Color']); nt.links.new(sp.outputs['Green'], b.inputs['Roughness']); nt.links.new(sp.outputs['Blue'], b.inputs['Metallic'])
lp.data.materials.append(m)
for v in only: aim(v); render(f'blender__lp__{v}')
# ---- LP with NO normal map (what the low poly alone gives)
nt.links.remove(nm.outputs['Normal'].links[0])
for v in only: aim(v); render(f'blender__lpflat__{v}')
