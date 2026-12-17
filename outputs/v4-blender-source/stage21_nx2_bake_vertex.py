"""NX-2 · Offline Cycles bake of floodlight + sky light into VERTEX COLOURS (no lightmap UVs needed) for the big smooth surfaces:
terraces (ARCH_lower_rake, ARCH_upper_rake, ARCH_mid_concourse), roof underside and pitch. Seats, trusses, cladding stay dynamic in the viewer.
Why vertex colours: the surfaces are smooth under the lamps (no sharp shadow edges at 1 m scale) and the model has no unique UV set; the repo already ships vertex AO the same way.
Light sources: the REAL projector lenses (V10I_lip_projectors, material V10I_projector_lens → emission), a dim blue sky world, everything else is an occluder / bounce surface.
Anti-duplication contract with the viewer (look B): baked surfaces are rendered UNLIT (albedo * baked light) — dynamic lights never touch them again; the dynamic lights keep lighting seats/trusses/cladding.
Run: IAC_BLEND_IN=<nx2-all.blend> IAC_BLEND_OUT=<nx2-baked.blend> IAC_BAKE_JSON=<bake.json> blender -b --python stage21_nx2_bake_vertex.py"""
import bpy, bmesh, os, json, time, math
SRC, OUT, JS = os.environ['IAC_BLEND_IN'], os.environ['IAC_BLEND_OUT'], os.environ['IAC_BAKE_JSON']
SAMPLES = int(os.environ.get('IAC_BAKE_SAMPLES', '128')); MAXEDGE = float(os.environ.get('IAC_BAKE_EDGE', '1.1'))
bpy.ops.wm.open_mainfile(filepath=SRC)
sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = SAMPLES; sc.cycles.use_denoising = False
sc.cycles.max_bounces = 4; sc.cycles.diffuse_bounces = 3
TARGETS = ['ARCH_lower_rake', 'ARCH_upper_rake', 'ARCH_mid_concourse', 'V10I_roof_underside', 'PITCH_base']
# 1. context objects that do not matter for the light of the bowl: not rendered
for o in bpy.data.objects:
    if o.name.startswith(('URB_', 'V10U_', 'SIGN_', 'ENV_')): o.hide_render = True
# 2. remove the daylight rig, add the night world + emissive lenses
for o in [o for o in bpy.data.objects if o.type == 'LIGHT']: bpy.data.objects.remove(o, do_unlink=True)
w = bpy.data.worlds.new('NX2_night') if 'NX2_night' not in bpy.data.worlds else bpy.data.worlds['NX2_night']; w.use_nodes = True; sc.world = w
bg = w.node_tree.nodes['Background']; bg.inputs['Color'].default_value = (0.03, 0.06, 0.16, 1); bg.inputs['Strength'].default_value = 0.35
# lamps: the real projector line (V10I_lip_projectors, clustered every ~9 m) + the four corner gantries; spot lights aimed at the pitch centre (what the real projectors do)
from mathutils import Vector
pr = bpy.data.objects['V10I_lip_projectors']; cells = {}
for v in pr.data.vertices:
    p = pr.matrix_world @ v.co; k = (round(p.x / 9.0), round(p.y / 9.0)); c = cells.setdefault(k, [Vector((0, 0, 0)), 0]); c[0] += p; c[1] += 1
LAMPS = [c[0] / c[1] for c in cells.values()] + [Vector((62, -48, 27)), Vector((-62, -48, 27)), Vector((62, 48, 27)), Vector((-62, 48, 27))]
POWER = float(os.environ.get('IAC_LAMP_POWER', '6000'))
for i, pos in enumerate(LAMPS):
    ld = bpy.data.lights.new(f'NX2_lamp_{i}', 'SPOT'); ld.energy = POWER; ld.spot_size = math.radians(115); ld.spot_blend = 0.6; ld.color = (0.9, 0.94, 1.0); ld.shadow_soft_size = 0.8
    lo = bpy.data.objects.new(ld.name, ld); sc.collection.objects.link(lo); lo.location = pos
    d = Vector((0, 0, 0)) - pos; lo.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
white = bpy.data.materials.new('NX2_bake_white'); white.use_nodes = True; white.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0.8, 0.8, 0.8, 1)
white.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = 1.0; white.node_tree.nodes['Principled BSDF'].inputs['Metallic'].default_value = 0.0
# 3. subdivide targets so the vertex density carries the light gradient, then bake
report = {}; saved_mats = {}
for name in TARGETS:
    ob = bpy.data.objects[name]; me = ob.data; bm = bmesh.new(); bm.from_mesh(me)
    for _ in range(6):
        edges = [e for e in bm.edges if e.calc_length() > MAXEDGE]
        if not edges: break
        bmesh.ops.subdivide_edges(bm, edges=edges, cuts=1, use_grid_fill=True)
    bm.to_mesh(me); bm.free()
    FLIP = name in ('ARCH_lower_rake', 'ARCH_upper_rake', 'ARCH_mid_concourse')
    if FLIP: bm2 = bmesh.new(); bm2.from_mesh(me); bmesh.ops.reverse_faces(bm2, faces=bm2.faces[:]); bm2.to_mesh(me); bm2.free()    # shells are wound facing down; the lit side is the top
    for a in list(me.color_attributes): me.color_attributes.remove(a)                 # old vertex AO is replaced by the bake (which contains the occlusion)
    ca = me.color_attributes.new('NXBAKE', 'FLOAT_COLOR', 'POINT'); me.color_attributes.active_color = ca; me.color_attributes.render_color_index = list(me.color_attributes).index(ca)
    saved_mats[name] = [m for m in me.materials]
    for i in range(len(me.materials)): me.materials[i] = white
    report[name] = {'tris': sum(len(p.vertices) - 2 for p in me.polygons), 'verts': len(me.vertices)}
t0 = time.time(); bpy.ops.object.select_all(action='DESELECT')
sc.render.bake.target = 'VERTEX_COLORS' if hasattr(sc.render.bake, 'target') else None
vals = []
for name in TARGETS:
    ob = bpy.data.objects[name]; bpy.ops.object.select_all(action='DESELECT'); ob.select_set(True); bpy.context.view_layer.objects.active = ob
    bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'}, target='VERTEX_COLORS', margin=0)
    me = ob.data; arr = me.color_attributes['NXBAKE'].data
    for d in arr: c = d.color; vals.append(0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2])
vals.sort(); p99 = vals[int(len(vals) * 0.99)] or 1.0; p50 = vals[len(vals) // 2]
# 4. normalise (P99 -> 1), store sqrt (gamma 2) so 8/16-bit vertex colours have no banding in the dark; the viewer squares it and applies `gain`
for name in TARGETS:
    ob = bpy.data.objects[name]; me = ob.data
    for d in me.color_attributes['NXBAKE'].data:
        c = d.color; d.color = tuple(min(1.0, math.sqrt(max(0.0, ch) / p99)) for ch in c[:3]) + (1.0,)
    for i, m in enumerate(saved_mats[name]): me.materials[i] = m
    if name in ('ARCH_lower_rake', 'ARCH_upper_rake', 'ARCH_mid_concourse'): bm2 = bmesh.new(); bm2.from_mesh(me); bmesh.ops.reverse_faces(bm2, faces=bm2.faces[:]); bm2.to_mesh(me); bm2.free()       # original winding back
    ob['nx2_bake'] = 'vertex light, sqrt-encoded, P99-normalised, see stage21'
json.dump({'p99': p99, 'p50': p50, 'samples': SAMPLES, 'maxEdge': MAXEDGE, 'objects': report, 'seconds': round(time.time() - t0, 1), 'encoding': 'color = sqrt(light/p99); light = color^2 * gain', 'gain': 1.0}, open(JS, 'w'), indent=1)
bpy.ops.wm.save_as_mainfile(filepath=OUT, compress=True); print('JSON', report, 'p99', p99, 'p50', p50, 'sec', round(time.time() - t0, 1))
