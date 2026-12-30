"""Variant E, light step 2: Cycles. Blender -b --python bake_e.py -- <dir> <day|night|golden> [samples] [ground size]
Out in <dir>: light-<tod>.npy (RGB float per vertex, then per seat) + ground-<tod>.npy (irradiance, ±256 m). Step 3 (pack_light.py) smooths, encodes and writes the files of the page.
Differences from NX-3.2: tree cards with their real outline cast the shadows, buildings and street lamps take part, ground colour comes from the site mask, soffit measured on a fine grid."""
import bpy, sys, json, math, time, os, numpy as np
from mathutils import Vector
A = sys.argv[sys.argv.index('--') + 1:]; ONLY = [a[7:].split(',') for a in A if a.startswith('--only=')]; ONLY = ONLY[0] if ONLY else None; A = [a for a in A if not a.startswith('--')]; D, TOD = A[:2];   # --only=NAME,NAME,ground,seats: re-measure these, keep the rest of the previous files
SPP = int(A[2]) if len(A) > 2 else 160; GS = int(A[3]) if len(A) > 3 else 2048; HALF = 256.0; t0 = time.time(); PUB = os.path.dirname(os.path.abspath(__file__)) + '/../../public/lab-e/'
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; sc.render.engine = 'CYCLES'; c = sc.cycles; c.samples = SPP; c.use_denoising = False; c.max_bounces = 6; c.diffuse_bounces = 5; c.glossy_bounces = 1; c.transparent_max_bounces = 12; c.caustics_reflective = False; c.sample_clamp_indirect = 5
try:
    p = bpy.context.preferences.addons['cycles'].preferences; p.compute_device_type = 'METAL'; p.get_devices(); [setattr(d, 'use', d.type == 'METAL') for d in p.devices]; c.device = 'GPU'
except Exception as e: print('CPU', e)
G = json.load(open(D + '/geo.json')); raw = open(D + '/geo.bin', 'rb').read(); night = TOD == 'night'; mats = {}
def mat(col, rough=.8, metal=0):
    k = (tuple(round(x, 3) for x in col), metal > .3)
    if k not in mats: x = bpy.data.materials.new('m'); x.use_nodes = True; b = x.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (*[min(.8, v) for v in col], 1); b.inputs['Roughness'].default_value = max(.5, rough); b.inputs['Metallic'].default_value = min(metal, .5); mats[k] = x
    return mats[k]
def build(name, P, I, material, uv=None):
    me = bpy.data.meshes.new(name); n = len(I) // 3; Q = np.empty_like(P); Q[0::3] = P[0::3]; Q[1::3] = -P[2::3]; Q[2::3] = P[1::3]
    me.vertices.add(len(P) // 3); me.vertices.foreach_set('co', Q); me.loops.add(n * 3); me.loops.foreach_set('vertex_index', I.astype(np.int32)); me.polygons.add(n); me.polygons.foreach_set('loop_start', np.arange(0, n * 3, 3, dtype=np.int32)); me.polygons.foreach_set('loop_total', np.full(n, 3, dtype=np.int32)); me.update(calc_edges=True); me.materials.append(material)
    if uv is not None: me.uv_layers.new(name='u').data.foreach_set('uv', uv[I].ravel())
    o = bpy.data.objects.new(name, me); sc.collection.objects.link(o); return o
smooth = lambda o, v: o.data.polygons.foreach_set('use_smooth', np.full(len(o.data.polygons), v))
def hide(o): o.visible_shadow = o.visible_diffuse = o.visible_glossy = o.visible_transmission = False
targets = []
for m in G['meshes']:
    P = np.frombuffer(raw, np.float32, m['verts'] * 3, m['pos']); I = np.frombuffer(raw, np.uint32, m['tris'] * 3, m['idx']); o = build(m['name'], P, I, mat(m['color'], m['rough'], m['metal'])); smooth(o, bool(m.get('tube') or m.get('smooth')))
    if m.get('nocast'): hide(o)
    if m.get('bake'): targets.append((o, P, I, m))
P = np.frombuffer(raw, np.float32, G['seats'] * 9, G['seatPos']); seats = build('seats', P, np.arange(G['seats'] * 3, dtype=np.uint32), mat([.8, .8, .8])); hide(seats)
# trees: two crossed cards per tree with the drawing used by the page, one turned to the sun
vt = bpy.data.images.load(PUB + 'veg.webp'); tm = bpy.data.materials.new('veg'); tm.use_nodes = True; nt = tm.node_tree; b = nt.nodes['Principled BSDF']; tx = nt.nodes.new('ShaderNodeTexImage'); tx.image = vt; nt.links.new(tx.outputs['Color'], b.inputs['Base Color']); nt.links.new(tx.outputs['Alpha'], b.inputs['Alpha']); b.inputs['Roughness'].default_value = 1
TI = G['treeInfo']; V, UV, IX = [], [], []; az = math.atan2(G['sun'][2], G['sun'][0])
for s, x, z, h, seed in G['trees']:
    if max(abs(x), abs(z)) > HALF + 20: continue
    S_ = h * TI['k'][TI['first'][s]]; h = S_
    w = S_ / 2
    for k in (0, math.pi / 2):
        cell = TI['first'][s] + (1 if k and TI['views'][s] > 1 else 0); cu, cv = cell % 4, cell // 4; u0, u1 = (cu + .0075) / 4, (cu + .9925) / 4; v0, v1 = 1 - (cv + .9925) / 4, 1 - (cv + .0075) / 4
        a = az + math.pi / 2 + k; dx, dz = math.cos(a) * w, math.sin(a) * w; n = len(V); V += [(x - dx, .02, z - dz), (x + dx, .02, z + dz), (x + dx, h, z + dz), (x - dx, h, z - dz)]; UV += [(u0, v0), (u1, v0), (u1, v1), (u0, v1)]; IX += [n, n + 1, n + 2, n, n + 2, n + 3]
build('trees', np.array(V, np.float32).ravel(), np.array(IX, np.uint32), tm, np.array(UV, np.float32))
# ground
bpy.ops.mesh.primitive_plane_add(size=2 * HALF, location=(0, 0, .04)); gr = bpy.context.object; gm = bpy.data.materials.new('ground'); gm.use_nodes = True; nt = gm.node_tree; b = nt.nodes['Principled BSDF']; b.inputs['Roughness'].default_value = 1
mk = bpy.data.images.load(PUB + 'site-mask.webp'); q = np.empty(1024 * 1024 * 4, np.float32); mk.colorspace_settings.name = 'Non-Color'; mk.pixels.foreach_get(q); q = q.reshape(1024, 1024, 4)[::-1]; q = q[256:768, 256:768]                  # rows = x, columns = z, 1 m
cl = lambda v: np.clip(v, 0, 1)[..., None]; C = np.array([.23, .19, .115]) * (1 - q[..., 2:3]) + np.array([.09, .11, .04]) * q[..., 2:3]; C = C + (np.array([.42, .39, .34]) - C) * cl(.5 - (q[..., 1] * 16 - 8)); C = C + (np.array([.11, .11, .11]) - C) * cl(.5 - (q[..., 0] * 16 - 8)); xx = np.arange(512) - 255.5; X, Z = np.meshgrid(xx, xx, indexing='ij'); C[(abs(X) < 69) & (abs(Z) < 43)] = (.025, .08, .32); C[(abs(X) < 55.2) & (abs(Z) < 35.6)] = (.055, .105, .03)
img = bpy.data.images.new('g', 512, 512); img.colorspace_settings.name = 'Non-Color'; F = np.ones((512, 512, 4), np.float32); F[..., :3] = C.transpose(1, 0, 2)[::-1]; img.pixels.foreach_set(F.ravel()); tx = nt.nodes.new('ShaderNodeTexImage'); tx.image = img; nt.links.new(tx.outputs['Color'], b.inputs['Base Color'])      # plane u = x, v = −z
out = bpy.data.images.new('light', GS, GS, float_buffer=True); on = nt.nodes.new('ShaderNodeTexImage'); on.image = out; nt.nodes.active = on; gr.data.materials.append(gm)
# land around, only to send light back to the far buildings
bpy.ops.mesh.primitive_plane_add(size=5000, location=(0, 0, -.05)); bpy.context.object.data.materials.append(mat([.17, .145, .09]))
# light
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; wn = w.node_tree; bg = wn.nodes['Background']; blend = lambda v: (v[0], -v[2], v[1])
def grad(stops):
    tc = wn.nodes.new('ShaderNodeTexCoord'); sx = wn.nodes.new('ShaderNodeSeparateXYZ'); cr = wn.nodes.new('ShaderNodeValToRGB'); wn.links.new(tc.outputs['Generated'], sx.inputs[0]); wn.links.new(sx.outputs['Z'], cr.inputs[0]); wn.links.new(cr.outputs['Color'], bg.inputs['Color']); e = cr.color_ramp.elements; e[0].position, e[0].color = stops[0]; e[1].position, e[1].color = stops[-1]
    for q in stops[1:-1]: x = e.new(q[0]); x.color = q[1]
def light(kind, name, pos, e, col, r, aim=None, ang=60):
    l = bpy.data.lights.new(name, kind); l.energy = e; l.color = col; l.shadow_soft_size = r; o = bpy.data.objects.new(name, l); sc.collection.objects.link(o); o.location = blend(pos)
    if aim: l.spot_size = math.radians(ang); l.spot_blend = .7; o.rotation_euler = (Vector(blend(aim)) - o.location).to_track_quat('-Z', 'Y').to_euler()
if not night:
    gold = TOD == 'golden'; G['sun'] = json.load(open(os.path.dirname(os.path.abspath(__file__)) + '/../../src/lab/e/light-sets.json'))[TOD]['sun']
    if gold: grad([(0.0, (.60, .40, .26, 1)), (.12, (.46, .40, .40, 1)), (.4, (.24, .30, .46, 1)), (1.0, (.12, .19, .38, 1))])                 # low sun, warm band on the horizon
    else: grad([(0.0, (.75, .80, .86, 1)), (.25, (.42, .58, .85, 1)), (1.0, (.16, .32, .70, 1))])
    s = bpy.data.lights.new('sun', 'SUN'); s.energy = 4.6 if gold else 5.0; s.angle = math.radians(.7); s.color = (1.0, .58, .28) if gold else (1.0, .91, .78); o = bpy.data.objects.new('sun', s); sc.collection.objects.link(o); o.rotation_euler = Vector(blend(G['sun'])).to_track_quat('Z', 'Y').to_euler()
else:
    grad([(0.0, (.085, .075, .10, 1)), (.15, (.035, .055, .13, 1)), (1.0, (.012, .024, .075, 1))]); bg.inputs['Strength'].default_value = .8                      # end of the blue hour
    L = G['lamps']
    for i, (x, z) in enumerate(L):
        if i % 3 == 0: long = abs(z) > 43; light('SPOT', 's', (x * .985, 25.2, z * .985), 5600, (.94, .97, 1.0), .6, (x * (.5 + .5 * ((i // 3) % 3) / 2) if long else x * .45, 0, -z * (.05 + .3 * ((i // 3) % 2)) if long else z * .3), 112)
    warm = (1.0, .78, .52)
    for x in range(-77, 78, 14):
        for s in (1, -1): light('POINT', 'p', (x, 5.2, s * 66.2), 420, warm, .25)
    for z in range(-49, 36, 14):
        for s in (1, -1): light('POINT', 'p', (s * 93, 5.2, z), 420, warm, .25)
    for x, z, h in G['street']:
        if max(abs(x), abs(z)) < HALF + 25: light('POINT', 'p', (x, h - .3, z + 1.2), 760 if h > 7 else 480, (1.0, .76, .47), .2)
def select(o): bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
def bake(o):
    me = o.data; ca = me.color_attributes.get('B') or me.color_attributes.new('B', 'FLOAT_COLOR', 'POINT'); me.color_attributes.active_color = ca; me.color_attributes.render_color_index = 0; select(o); bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'}, target='VERTEX_COLORS', margin=0); a = np.empty(len(me.vertices) * 4, np.float32); me.color_attributes['B'].data.foreach_get('color', a); return a.reshape(-1, 4)[:, :3].copy()
lum = lambda q: q @ np.array([.21, .72, .07]); vals = []; old = np.load(f'{D}/light-{TOD}.npy') if ONLY else None; at = 0
for o, P, I, m in targets:
    at += len(P) // 3
    if ONLY and m['name'] not in ONLY: vals.append(old[at - len(P) // 3:at]); continue
    if m.get('tube') and len(P) % 36 == 0 and not any(k in m['name'] for k in ('rail', 'goals', 'posts', 'brackets')):                        # six-sided bars: measured along the bar and just outside it, not inside the joints
        n = 6; R = P.reshape(-1, 2, n, 3); k = R.mean(axis=2, keepdims=True); mid = (k[:, :1] + k[:, 1:]) / 2; Q = ((k + (mid - k) * .3) + (R - k) * 1.5).reshape(-1).astype(np.float32); f = build('probe', Q, I, o.data.materials[0]); hide(f); smooth(f, True); a = bake(f); bpy.data.objects.remove(f, do_unlink=True)
    else: a = bake(o)
    if not m.get('tube') and not m.get('closed'):                                   # thin sheets: the side that sees the light, whatever the winding
        f = build('flip', P, I.reshape(-1, 3)[:, ::-1].ravel(), o.data.materials[0]); hide(f); smooth(f, bool(m.get('smooth'))); b2 = bake(f); bpy.data.objects.remove(f, do_unlink=True); a = np.where((lum(b2) > lum(a))[:, None], b2, a)
    if m.get('grid'):                                                               # soffit: one smooth sheet, the noise of the samples is averaged along the ring (5 × 3 cells)
        r, n = m['grid']; g = a.reshape(r, n, 3)[:, :-1]
        for _ in range(3): g = (np.roll(g, 1, 1) + 2 * g + np.roll(g, -1, 1)) / 4; e = np.pad(g, ((1, 1), (0, 0), (0, 0)), 'edge'); g = (e[:-2] + 2 * e[1:-1] + e[2:]) / 4
        a = np.concatenate([g, g[:, :1]], 1).reshape(-1, 3)
    vals.append(a); print(o.name, len(a), a.mean(axis=0).round(3), round(time.time() - t0, 1), flush=True)
vals.append(old[at:] if ONLY and 'seats' not in ONLY else bake(seats).reshape(-1, 3, 3).mean(axis=1)); np.save(f'{D}/light-{TOD}.npy', np.concatenate(vals).astype(np.float32))
if ONLY and 'ground' not in ONLY: print('DONE', TOD, round(time.time() - t0, 1), 's'); sys.exit(0)
select(gr); c.samples = max(48, SPP // 2); bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'}, margin=0); g = np.empty(GS * GS * 4, np.float32); out.pixels.foreach_get(g)
np.save(f'{D}/ground-{TOD}.npy', g.reshape(GS, GS, 4)[..., :3].astype(np.float32)); print('DONE', TOD, round(time.time() - t0, 1), 's')
