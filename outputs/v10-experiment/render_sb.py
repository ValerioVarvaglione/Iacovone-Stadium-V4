"""R2 BT-A: Blender (Eevee) render of the scoreboard assembly on a COPY of the blend (geometry check). Usage: blender -b <blend> --python render_sb.py -- <out_dir> <prefix> <poses.json>
Poses are in three.js coordinates (x, y, z) -> Blender (x, -z, y). Roof and façade hidden to see under the roof; the display is shown with a flat blue-grey emission (the real content is a CanvasTexture in the viewer)."""
import bpy, sys, json, math
from mathutils import Vector
argv = sys.argv[sys.argv.index('--')+1:]; out, prefix, poses = argv[0], argv[1], json.load(open(argv[2]))
sc = bpy.context.scene
keep = ('V10SB_', 'STRUCT_', 'TRUSS', 'Upper_ROW', 'Lower_ROW', 'ARCH_', 'ROOF_V10', 'PITCH_base')
for o in bpy.data.objects:
    if o.type == 'MESH' and not o.name.startswith(keep): o.hide_render = True
for o in bpy.data.objects:
    if o.name.startswith('ROOF_V10'): o.hide_render = True            # roof hidden: look under it
m = bpy.data.materials['V10SB_display_mat']; b = m.node_tree.nodes['Principled BSDF']; b.inputs['Emission Color'].default_value = (0.05, 0.12, 0.3, 1); b.inputs['Emission Strength'].default_value = 1.2
for l in list(m.node_tree.links): m.node_tree.links.remove(l)
bpy.ops.mesh.primitive_plane_add(size=600, location=(0, 0, 0.0)); g = bpy.context.object
gm = bpy.data.materials.new('R_ground'); gm.use_nodes = True; gm.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0.2, 0.2, 0.19, 1); g.data.materials.append(gm)
w = bpy.data.worlds.new('sky'); w.use_nodes = True; sc.world = w; w.node_tree.nodes['Background'].inputs[0].default_value = (0.55, 0.65, 0.8, 1); w.node_tree.nodes['Background'].inputs[1].default_value = 1.0
sun = bpy.data.lights.new('sun', 'SUN'); sun.energy = 3.0; so = bpy.data.objects.new('sun', sun); sc.collection.objects.link(so); so.rotation_euler = (math.radians(50), 0, math.radians(120))
sc.render.engine = 'BLENDER_EEVEE_NEXT'; sc.render.resolution_x, sc.render.resolution_y = 1280, 800
cam = bpy.data.cameras.new('c'); co = bpy.data.objects.new('c', cam); sc.collection.objects.link(co); sc.camera = co
for v in poses:
    p = v['position']; t = v['target']; co.location = Vector((p[0], -p[2], p[1])); d = Vector((t[0], -t[2], t[1])) - co.location
    co.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler(); cam.angle = math.radians(v.get('fov', 45)); cam.clip_end = 2000
    sc.render.filepath = f"{out}/{prefix}-{v['name']}.png"; bpy.ops.render.render(write_still=True)
