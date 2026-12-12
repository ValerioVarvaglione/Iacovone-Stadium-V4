"""R2 BAKING SAMPLE - Cycles bake driver.  Run (under the Blender lock):  Blender -b --python bake_sample.py -- [normal|ao|col|orm|lm|hp|all]
Outputs (float32 .npy, raw bake results) in work/v10/exp/bake/raw/ ; bake/postprocess.py turns them into the PNG atlas set.
Cycles on CPU only (8 GB machine): HP 2.0 M triangles in the skin piece, 0.6 M stair, 0.4 M plate.  Timing of every pass is printed (JSON ... lines) for BAKING.md."""
import bpy, sys, os, time, json, math
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import bakelib as B
ROOT = os.path.abspath(os.path.join(HERE, '..', '..', '..')); RAW = ROOT + '/work/v10/exp/bake/raw'; os.makedirs(RAW, exist_ok=True)
args = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else ['all']
want = set(args) if 'all' not in args else {'normal', 'ao', 'col', 'orm', 'lm', 'hp'}
D_SKIN, D_STAIR, D_PLATE = 0.003, 0.004, 0.0025          # HP grid spacings (m)
log = {}
def T(k, t0): log[k] = round(time.time() - t0, 1); print('JSON' + json.dumps({k: log[k]}), flush=True)

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'
sc.cycles.use_denoising = False; sc.render.bake.margin = 16; sc.render.bake.margin_type = 'EXTEND'
sc.world = bpy.data.worlds.new('w'); sc.world.use_nodes = True; sc.world.light_settings.distance = 0.35   # AO distance (m): detail occlusion, not the whole stadium
lp = B.build_lp()
B.make_lm_uv(lp)

def new_img(name, srgb=False):
    im = bpy.data.images.new(name, B.ATLAS, B.ATLAS, alpha=False, float_buffer=True); im.colorspace_settings.name = 'Non-Color'; return im
def lp_material(img):
    m = bpy.data.materials.new('bake_target'); m.use_nodes = True; nt = m.node_tree
    n = nt.nodes.new('ShaderNodeTexImage'); n.image = img; nt.nodes.active = n; n.select = True
    lp.data.materials.clear(); lp.data.materials.append(m); return n
def emit_mat(name, attr, kind):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear()
    a = nt.nodes.new('ShaderNodeAttribute'); a.attribute_name = attr; a.attribute_type = 'GEOMETRY'
    e = nt.nodes.new('ShaderNodeEmission'); o = nt.nodes.new('ShaderNodeOutputMaterial')
    nt.links.new(a.outputs['Color' if kind == 'COLOR' else 'Fac'], e.inputs['Color']); nt.links.new(e.outputs['Emission'], o.inputs['Surface']); return m
def select_hp_active_lp(hps):
    for o in bpy.context.view_layer.objects: o.select_set(False)
    for h in hps: h.select_set(True)
    lp.select_set(True); bpy.context.view_layer.objects.active = lp
def save(img, key):
    a = np.empty(B.ATLAS * B.ATLAS * 4, dtype=np.float32); img.pixels.foreach_get(a); np.save(f'{RAW}/{key}.npy', a.reshape(B.ATLAS, B.ATLAS, 4)); print('saved', key)

if want & {'normal', 'ao', 'col', 'orm'}:
    t0 = time.time()
    hp1, n1 = B.build_hp_skin(D_SKIN); hp2, n2 = B.build_hp_stair(D_STAIR); hp3, n3 = B.build_hp_plate(D_PLATE); hps = [hp1, hp2, hp3]
    bpy.context.view_layer.update()
    tris = {o.name: len(o.data.polygons) * 2 for o in hps}; log['hp_tris'] = tris; log['hp_tris_total'] = sum(tris.values()); print('JSON' + json.dumps({'hp_tris': tris}), flush=True)
    # orientation check: mean normal of each HP piece against the expected outward direction
    for o, exp in ((hp1, (-1, 0, 0)), (hp2, (-1, 0, 0)), (hp3, (0, 0, 1))):
        nn = np.empty(len(o.data.polygons) * 3, dtype=np.float32); o.data.polygons.foreach_get('normal', nn); nn = nn.reshape(-1, 3)
        print('JSON' + json.dumps({'normal_check_' + o.name: [round(float(x), 3) for x in nn.mean(0)], 'expected': exp}), flush=True)
    T('build_hp_s', t0)
    b = sc.render.bake; b.use_selected_to_active = True; b.cage_extrusion = 0.06; b.max_ray_distance = 0.12; b.use_clear = True
    sc.cycles.samples = 16
    passes = []
    if 'normal' in want: passes.append(('normal', 'NORMAL', None, None))
    if 'ao' in want: passes.append(('ao', 'AO', None, None))
    if 'col' in want: passes.append(('col', 'EMIT', 'col', 'COLOR'))
    if 'orm' in want: passes += [('rough', 'EMIT', 'rough', 'F'), ('metal', 'EMIT', 'metal', 'F')]
    for key, typ, attr, kind in passes:
        img = new_img('bake_' + key); lp_material(img)
        if attr:
            m = emit_mat('hpm_' + attr, attr, kind)
            for h in hps: h.data.materials.clear(); h.data.materials.append(m)
        select_hp_active_lp(hps)
        sc.cycles.samples = 64 if typ == 'AO' else 8
        if typ == 'NORMAL': b.normal_space = 'TANGENT'; b.normal_r, b.normal_g, b.normal_b = 'POS_X', 'POS_Y', 'POS_Z'
        t1 = time.time(); bpy.ops.object.bake(type=typ); T('bake_' + key + '_s', t1); save(img, key)
        bpy.data.images.remove(img)
    for h in hps: bpy.data.objects.remove(h, do_unlink=True)

if 'hp' in want:
    # the coarse HP: "geometry instead of normal map" alternative, exported WITHOUT bake textures (vertex colours carry the albedo variation)
    t0 = time.time(); hp1, n1 = B.build_hp_skin(0.012); hp2, n2 = B.build_hp_stair(0.008); hp3, n3 = B.build_hp_plate(0.006)
    tris = sum(len(o.data.polygons) * 2 for o in (hp1, hp2, hp3)); log['hp_coarse_tris'] = tris; print('JSON' + json.dumps({'hp_coarse_tris': tris}), flush=True)
    for o in (hp1, hp2, hp3):
        ca = o.data.attributes['col']; o.data.color_attributes.render_color_index = list(o.data.color_attributes.keys()).index('col')
        m = bpy.data.materials.new('V10BK_geo_mat'); m.use_nodes = True; b_ = m.node_tree.nodes['Principled BSDF']
        vc = m.node_tree.nodes.new('ShaderNodeVertexColor'); vc.layer_name = 'col'; m.node_tree.links.new(vc.outputs['Color'], b_.inputs['Base Color']); b_.inputs['Roughness'].default_value = 0.5
        o.data.materials.append(m)
    for o in bpy.context.view_layer.objects: o.select_set(False)
    for o in (hp1, hp2, hp3): o.select_set(True)
    bpy.data.objects.remove(lp, do_unlink=True)
    out = ROOT + '/work/v10/exp/bake/hp-coarse.glb'
    bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', use_selection=True, export_apply=False, export_extras=False, export_vertex_color='ACTIVE', export_cameras=False, export_lights=False)
    T('hp_export_s', t0); print('EXPORTED', out, os.path.getsize(out))
    if want == {'hp'}: print('JSON' + json.dumps(log)); sys.exit(0)
    lp = B.build_lp(); B.make_lm_uv(lp)

if 'lm' in want:
    t0 = time.time()
    # context: pitch ground (albedo 0.2) + a canopy slab over the stair (stands for the roof / tier overhang): both are TEST OCCLUDERS, not stadium geometry
    def box(name, cx, cy, cz, sx, sy, sz, alb):
        me = bpy.data.meshes.new(name); import bmesh; bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1.0); bm.to_mesh(me); bm.free()
        o = bpy.data.objects.new(name, me); o.scale = (sx, sy, sz); o.location = (cx, cy, cz); B.link(o, 'CTX')
        m = bpy.data.materials.new(name + '_m'); m.use_nodes = True; m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (alb, alb, alb, 1); m.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = 1; o.data.materials.append(m); return o
    box('ctx_ground', 0, 0, B.GROUND_Z - 0.51, 80, 80, 1.0, 0.2)
    box('ctx_canopy', B.P2_BX + 1.9, B.P2_BY, B.GROUND_Z + 2.6, 2.8, 3.4, 0.1, 0.5)
    lp.data.uv_layers.active = lp.data.uv_layers['lm']
    sc.cycles.samples = 256; b = sc.render.bake; b.use_selected_to_active = False; b.use_pass_direct = True; b.use_pass_indirect = True; b.use_pass_color = False; b.use_clear = True; b.margin = 6
    sc.cycles.max_bounces = 3; sc.cycles.diffuse_bounces = 3
    wnt = sc.world.node_tree; wnt.nodes.clear(); bg = wnt.nodes.new('ShaderNodeBackground'); wo = wnt.nodes.new('ShaderNodeOutputWorld'); wnt.links.new(bg.outputs['Background'], wo.inputs['Surface'])
    sun = None
    def lm_pass(key, sky_rgb, sky_strength, sun_strength):
        global sun
        bg.inputs['Color'].default_value = (*sky_rgb, 1); bg.inputs['Strength'].default_value = sky_strength
        if sun: bpy.data.objects.remove(sun, do_unlink=True); sun = None
        if sun_strength > 0:
            ld = bpy.data.lights.new('sun', 'SUN'); ld.energy = sun_strength; ld.angle = math.radians(0.53)
            sun = bpy.data.objects.new('sun', ld); B.link(sun, 'CTX')
            d = Vector((-120.0, 90.0, 141.0)).normalized(); sun.rotation_euler = d.to_track_quat('Z', 'Y').to_euler()       # viewer sunOffset (-120,141,-90) three -> Blender (-120, +90, 141)
        img = bpy.data.images.new('lm_' + key, B.LM, B.LM, alpha=False, float_buffer=True); img.colorspace_settings.name = 'Non-Color'
        m = bpy.data.materials.new('lm_white'); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear(); o_ = nt.nodes.new('ShaderNodeOutputMaterial'); d_ = nt.nodes.new('ShaderNodeBsdfDiffuse'); d_.inputs['Color'].default_value = (1, 1, 1, 1); nt.links.new(d_.outputs['BSDF'], o_.inputs['Surface'])
        t = nt.nodes.new('ShaderNodeTexImage'); t.image = img; nt.nodes.active = t; t.select = True
        uvn = nt.nodes.new('ShaderNodeUVMap'); uvn.uv_map = 'lm'; nt.links.new(uvn.outputs['UV'], t.inputs['Vector'])
        lp.data.materials.clear(); lp.data.materials.append(m)
        for o in bpy.context.view_layer.objects: o.select_set(False)
        lp.select_set(True); bpy.context.view_layer.objects.active = lp
        t1 = time.time(); bpy.ops.object.bake(type='DIFFUSE'); T('bake_lm_' + key + '_s', t1)
        a = np.empty(B.LM * B.LM * 4, dtype=np.float32); img.pixels.foreach_get(a); np.save(f'{RAW}/lm_{key}.npy', a.reshape(B.LM, B.LM, 4)); print('saved lm', key)
    from mathutils import Vector
    lm_pass('sky', (1.0, 1.0, 1.0), 1.0, 0.0)                      # sky visibility: uniform white environment, no sun: compatible with a dynamic sun (multiplies ambient only)
    lm_pass('sun', (0.62, 0.72, 0.9), 0.6, 2.8)                    # daylight: sun 2.8 (= viewer sun.intensity) + a bluish sky of ESTIMATED strength 0.6: NOT compatible with dynamic sun/IBL (double counting)
    T('lm_s', t0)
print('JSON' + json.dumps(log))
