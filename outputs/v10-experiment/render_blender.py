"""Blender render of an experimental envelope blend (geometry check BEFORE the web export). Usage: blender -b <blend> --python render_blender.py -- <out_dir> <prefix> <poses.json> [samples]
three (x,y,z) -> Blender (x,-z,y). Envelope + structure + simple ground only (seats/urban hidden to fit 8 GB); procedural silver material; Nishita sky sun at 33 deg."""
import bpy, sys, json, math
from mathutils import Vector
argv = sys.argv[sys.argv.index('--')+1:]; out, prefix, poses = argv[0], argv[1], json.load(open(argv[2])); samples = int(argv[3]) if len(argv) > 3 else 48
sc = bpy.context.scene
keep = ('FACADE_', 'ROOF_', 'STRUCT_', 'BASE_', 'TRUSS', 'TERRACE', 'Upper_ROW', 'Lower_ROW', 'ARCH_', 'FOUND_', 'PITCH', 'ENV_asphalt')
for o in bpy.data.objects:
    if o.type == 'MESH' and not o.name.startswith(keep): o.hide_render = True; o.hide_viewport = True
for o in bpy.data.objects:
    if o.type == 'MESH' and o.name in ('FACADE_V10_skin',) or o.name.startswith('ROOF_V10'):
        m = bpy.data.materials.new('R_silver'); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']
        b.inputs['Base Color'].default_value = (0.78, 0.8, 0.82, 1); b.inputs['Metallic'].default_value = 1.0; b.inputs['Roughness'].default_value = 0.26 if 'skin' in o.name else 0.45
        o.data.materials.clear(); o.data.materials.append(m)
bpy.ops.mesh.primitive_plane_add(size=1200, location=(0, 0, 0.0)); g = bpy.context.object
gm = bpy.data.materials.new('R_ground'); gm.use_nodes = True; gm.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0.16, 0.15, 0.12, 1); g.data.materials.append(gm)
w = bpy.data.worlds.new('sky'); w.use_nodes = True; sc.world = w; nt = w.node_tree; nt.nodes.clear()
sky = nt.nodes.new('ShaderNodeTexSky'); sky.sky_type = 'NISHITA'; sky.sun_elevation = math.radians(33); sky.sun_rotation = math.radians(210)
bg = nt.nodes.new('ShaderNodeBackground'); outn = nt.nodes.new('ShaderNodeOutputWorld'); nt.links.new(sky.outputs[0], bg.inputs[0]); nt.links.new(bg.outputs[0], outn.inputs[0])
sc.view_settings.view_transform = 'AgX'; sc.view_settings.exposure = -2.2; sky.sun_intensity = 0.8; sky.air_density = 0.7; sky.dust_density = 1.2
sc.render.engine = 'CYCLES'; sc.cycles.samples = samples; sc.cycles.use_denoising = True; sc.render.resolution_x, sc.render.resolution_y = 1440, 900
try: sc.cycles.device = 'GPU'
except Exception: pass
for v in poses:
    if v.get('hero'): continue
    cam = bpy.data.cameras.new('c'); cam.angle_y = math.radians(v['fov']); co = bpy.data.objects.new('cam', cam); sc.collection.objects.link(co); sc.camera = co
    px, py, pz = v['position']; tx, ty, tz = v['target']; co.location = (px, -pz, py)
    d = Vector((tx, -tz, ty)) - co.location; co.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
    sc.render.filepath = f"{out}/blender__{prefix}-{v['name']}.png"; bpy.ops.render.render(write_still=True); print('EXP rendered', v['name'])
