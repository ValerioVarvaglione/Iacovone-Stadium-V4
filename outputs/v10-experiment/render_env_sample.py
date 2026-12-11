"""Blender (Cycles, CPU) renders of the V10 environment sample (V10U_*), for docs/v10/exp/environment/blender__*.jpg. NOT a Three.js screenshot.
Run under the Blender lock:  blender -b work/v10/exp/exp-urb.blend --python outputs/v10-experiment/render_env_sample.py -- <outdir>
Camera poses in Blender coordinates (bx, by, bz) = three (x, -z, y). Sun = the viewer's sun direction (south-west, 33 deg elevation in the ?env=v10 look), sky = Nishita."""
import bpy, sys, math, os
from mathutils import Vector
out = sys.argv[sys.argv.index('--') + 1] if '--' in sys.argv else '/tmp'
sc = bpy.context.scene
for c in bpy.data.collections:
    if c.name.startswith('ARCHIVE'): c.hide_render = True
for o in bpy.data.objects:                                   # keep the render light: drop the far context (> 330 m from the sample) and the 1.8 km terrain/backdrop meshes stay (cheap)
    if o.type == 'MESH' and (o.name.startswith('Upper_ROW') or o.name.startswith('Lower_ROW') or o.name.startswith('TRUSS_')): o.hide_render = True
# the glTF exporter writes COLOR_0 automatically, Blender's shader needs an explicit Color Attribute node: render-only per-object material copies (nothing is saved)
for o in [o for o in bpy.data.objects if o.name.startswith('V10U_') and o.type == 'MESH']:
    m = o.data.materials[0].copy(); o.data.materials[0] = m; nt_ = m.node_tree
    bs = next(n for n in nt_.nodes if n.type == 'BSDF_PRINCIPLED'); ca = nt_.nodes.new('ShaderNodeVertexColor'); ca.layer_name = 'Col'
    mx = nt_.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.blend_type = 'MULTIPLY'; mx.inputs['Factor'].default_value = 1.0
    link = bs.inputs['Base Color'].links[0] if bs.inputs['Base Color'].is_linked else None
    if link: nt_.links.new(link.from_socket, mx.inputs['A'])
    else: mx.inputs['A'].default_value = (1, 1, 1, 1)
    nt_.links.new(ca.outputs['Color'], mx.inputs['B']); nt_.links.new(mx.outputs['Result'], bs.inputs['Base Color'])
sc.view_settings.view_transform = 'Standard'; sc.view_settings.exposure = -1.2
sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = 32; sc.cycles.use_denoising = True
sc.render.resolution_x, sc.render.resolution_y = 1440, 900; sc.render.image_settings.file_format = 'JPEG'; sc.render.image_settings.quality = 88
w = bpy.data.worlds.new('env') if not sc.world else sc.world; sc.world = w; w.use_nodes = True; nt = w.node_tree; nt.nodes.clear()
sky = nt.nodes.new('ShaderNodeTexSky'); sky.sky_type = 'NISHITA'; sky.sun_elevation = math.radians(33); sky.sun_rotation = math.radians(200); sky.sun_intensity = 0.7
bg = nt.nodes.new('ShaderNodeBackground'); bgo = nt.nodes.new('ShaderNodeOutputWorld'); nt.links.new(sky.outputs[0], bg.inputs[0]); nt.links.new(bg.outputs[0], bgo.inputs[0]); bg.inputs[1].default_value = 0.6
POSES = {'oblique': ((60, -150, 32), (100, -90, 5), 40), 'street-front': ((130.5, -137.0, 1.8), (105.6, -121.1, 5), 52), 'hero': ((40, -215, 95), (100, -92, 4), 28), 'pad-view': ((79.4, -86.6, 2.2), (102.7, -70.3, 5), 55)}
cam_d = bpy.data.cameras.new('envcam'); cam = bpy.data.objects.new('envcam', cam_d); sc.collection.objects.link(cam); sc.camera = cam
for name, (pos, tgt, fov) in POSES.items():
    cam.location = pos; d = Vector(tgt) - Vector(pos); cam.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
    cam_d.sensor_fit = 'VERTICAL'; cam_d.sensor_height = 24; cam_d.angle_y = math.radians(fov); cam_d.clip_start = 0.3; cam_d.clip_end = 3000
    sc.render.filepath = os.path.join(out, 'blender__env-sample-%s.jpg' % name); bpy.ops.render.render(write_still=True); print('RENDERED', name)
