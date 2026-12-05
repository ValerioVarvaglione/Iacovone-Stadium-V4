"""V10 pilot: Blender (Cycles, CPU) preview of URB_pilot_397712292 LOD0 on the work copy of the blend. Not part of the build; evidence for docs/v10/V10_ENVIRONMENT_PILOT.md.
Usage: IAC_BLEND=work/v10/pilot.blend blender -b --python render_pilot_v10.py -- <outDir>"""
import bpy, os, sys, math
from mathutils import Vector
out = sys.argv[sys.argv.index('--') + 1]; os.makedirs(out, exist_ok=True)
bpy.ops.wm.open_mainfile(filepath=os.environ['IAC_BLEND'])
ID = os.environ.get('V10_BUILDING_ID', '397712292')
keep = {f'URB_pilot_{ID}_LOD0'}
for o in bpy.data.objects:
    if o.type == 'MESH': o.hide_render = o.name not in keep
ob = bpy.data.objects[f'URB_pilot_{ID}_LOD0']
bb = [ob.matrix_world @ Vector(c) for c in ob.bound_box]; c = sum(bb, Vector()) / 8
bpy.ops.mesh.primitive_plane_add(size=400, location=(c.x, c.y, -0.02)); g = bpy.context.object; gm = bpy.data.materials.new('g'); gm.diffuse_color = (0.35, 0.32, 0.26, 1); gm.use_nodes = True
gm.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0.30, 0.27, 0.20, 1); g.data.materials.append(gm)
# the build bakes tint + corner AO into COLOR_0 (the glTF material multiplies it): reproduce that in the Blender preview
for mname in ('URB_pilot_plaster', 'URB_pilot_atlas'):
    nt = bpy.data.materials[mname].node_tree; bsdf = nt.nodes['Principled BSDF']; link = bsdf.inputs['Base Color'].links[0]
    va = nt.nodes.new('ShaderNodeVertexColor'); va.layer_name = 'Col'; mx = nt.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.blend_type = 'MULTIPLY'; mx.inputs['Factor'].default_value = 1.0
    nt.links.new(link.from_socket, mx.inputs['A']); nt.links.new(va.outputs['Color'], mx.inputs['B']); nt.links.new(mx.outputs['Result'], bsdf.inputs['Base Color'])
sc = bpy.context.scene; sc.view_settings.view_transform = 'AgX'; sc.view_settings.exposure = -0.6; sc.render.engine = 'CYCLES'; sc.cycles.samples = 48; sc.cycles.device = 'CPU'; sc.render.resolution_x, sc.render.resolution_y = 1440, 900; sc.cycles.use_denoising = True
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; bg = w.node_tree.nodes['Background']; bg.inputs['Color'].default_value = (0.55, 0.68, 0.88, 1); bg.inputs['Strength'].default_value = 1.0
sun = bpy.data.lights.new('sun', 'SUN'); sun.energy = 4.0; sun.color = (1.0, 0.93, 0.80); so = bpy.data.objects.new('sun', sun); sc.collection.objects.link(so)
so.rotation_euler = (math.radians(52), 0, math.radians(-125))      # afternoon sun from the south-west (Blender frame: x = north, -y = east)
cam = bpy.data.cameras.new('cam'); cam.lens = 20; co = bpy.data.objects.new('cam', cam); sc.collection.objects.link(co); sc.camera = co
def shot(name, pos, target):
    co.location = Vector(pos); d = Vector(target) - co.location; co.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler(); sc.render.filepath = f'{out}/{name}.png'; bpy.ops.render.render(write_still=True)
# Blender frame: three(x, y, z) = (bx, bz, -by)
shot('blender-front', (62, -55, 14), (c.x, c.y, 6))
shot('blender-rear', (c.x + 40, c.y + 52, 18), (c.x, c.y, 6))
print('RENDERED')
