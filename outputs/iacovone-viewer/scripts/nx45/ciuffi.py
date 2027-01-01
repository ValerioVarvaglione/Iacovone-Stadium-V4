"""NX-4.5 · turf at the scale of the tuft: 4 x 4 m of mown grass seen from above, baked by Cycles. manto.py has the single blades (50 cm); this has what the eye sees from a seat: tufts, thin places, grass lying one way or the other.
Blender -b --python scripts/nx45/ciuffi.py -- <out dir>"""
import bpy, sys, numpy as np
OUT = sys.argv[sys.argv.index('--') + 1]; T = 4.0; r = np.random.default_rng(21)
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.samples = 48; sc.cycles.use_denoising = True; sc.view_settings.view_transform = 'Standard'; sc.render.resolution_x = sc.render.resolution_y = 1024
try: p = bpy.context.preferences.addons['cycles'].preferences; p.compute_device_type = 'METAL'; p.get_devices(); [setattr(d, 'use', d.type == 'METAL') for d in p.devices]; sc.cycles.device = 'GPU'
except Exception as e: print(e)
def field(lo, hi, n=40):      # periodic noise between two wave numbers, about -1..1
    k = [(i, j) for i in range(-hi, hi + 1) for j in range(-hi, hi + 1) if lo <= np.hypot(i, j) <= hi]; k = [k[i] for i in r.choice(len(k), min(n, len(k)), replace=False)]; f = r.random(len(k)) * 6.28; a = np.array([1 / np.hypot(*q) ** .6 for q in k]); return lambda x, y: sum(s * np.sin(6.28318 * (i * x + j * y) / T + g) for (i, j), g, s in zip(k, f, a)) / np.sqrt((a ** 2).sum() / 2)
big, mid, small, turn, tone = field(1, 4), field(5, 14, 60), field(16, 38, 90), field(2, 9), field(3, 20, 60)
N = 330000; x, y = r.random(N) * T, r.random(N) * T; thin = .5 * big(x, y) + .8 * mid(x, y); keep = r.random(N) < np.clip(1.02 + .13 * thin, .62, 1); x, y = x[keep], y[keep]; N = len(x)
h = .030 * (1 + .22 * big(x, y) + .30 * mid(x, y) + .34 * small(x, y)).clip(.35, 2) * r.uniform(.7, 1.15, N); w = r.uniform(.006, .011, N); d = 1.4 * turn(x, y) + r.normal(0, .8, N); lean = h * r.uniform(.5, 1.5, N)
c = np.stack([.085 + .05 * r.random(N), .165 + .06 * r.random(N), .034 + .02 * r.random(N)], 1); dry = (r.random(N) < np.clip(.05 + .07 * tone(x, y), 0, .5))[:, None]; c = np.where(dry, np.array([.21, .20, .085]) * r.uniform(.8, 1.2, (N, 1)), c) * (1 + .16 * tone(x, y))[:, None]
V, C = [], []
for ox in (-T, 0, T):
    for oy in (-T, 0, T):
        m = (x + ox > -.08) & (x + ox < T + .08) & (y + oy > -.08) & (y + oy < T + .08); X, Y, H, W, D, L, K = x[m] + ox, y[m] + oy, h[m], w[m], d[m], lean[m], c[m]; cx, cy = np.cos(D), np.sin(D); rows = []
        for t, g in ((0, 1), (.55, .9), (1, .25)):
            for e in (-1, 1): rows.append(np.stack([X + cx * L * t * t - cy * W / 2 * e * g, Y + cy * L * t * t + cx * W / 2 * e * g, H * (t - .25 * t * t) + (e > 0) * W * .2], 1)); C.append((K * (.35 + .65 * t))[None])
        V.append(np.stack(rows, 1).reshape(-1, 3)); C[-6:] = [np.concatenate(C[-6:]).transpose(1, 0, 2).reshape(-1, 3)]
V, C = np.concatenate(V), np.concatenate(C); n = len(V) // 6; b = np.arange(n)[:, None] * 6; F = np.concatenate([b + [0, 1, 3, 2], b + [2, 3, 5, 4]]).astype(np.int32)
me = bpy.data.meshes.new('b'); me.vertices.add(len(V)); me.vertices.foreach_set('co', V.ravel()); me.loops.add(F.size); me.loops.foreach_set('vertex_index', F.ravel()); me.polygons.add(len(F)); me.polygons.foreach_set('loop_start', np.arange(len(F)) * 4); me.polygons.foreach_set('loop_total', np.full(len(F), 4)); me.update(calc_edges=True); me.polygons.foreach_set('use_smooth', np.ones(len(F), bool))
a = me.color_attributes.new('c', 'FLOAT_COLOR', 'POINT'); a.data.foreach_set('color', np.concatenate([C, np.ones((len(C), 1))], 1).ravel()); o = bpy.data.objects.new('b', me); sc.collection.objects.link(o)
def mat(name, rough): m = bpy.data.materials.new(name); m.use_nodes = True; q = m.node_tree.nodes['Principled BSDF']; q.inputs['Roughness'].default_value = rough; q.inputs['Specular IOR Level'].default_value = .2; return m, m.node_tree, q
m, t, q = mat('b', .6); v = t.nodes.new('ShaderNodeVertexColor'); v.layer_name = 'c'; t.links.new(v.outputs[0], q.inputs['Base Color']); me.materials.append(m)
g = bpy.data.meshes.new('g'); g.from_pydata([(-5, -5, 0), (9, -5, 0), (9, 9, 0), (-5, 9, 0)], [], [(0, 1, 2, 3)]); go = bpy.data.objects.new('g', g); sc.collection.objects.link(go); m2, t2, q2 = mat('g', .95); q2.inputs['Base Color'].default_value = (.075, .070, .035, 1); g.materials.append(m2)
w_ = bpy.data.worlds.new('w'); sc.world = w_; w_.use_nodes = True; w_.node_tree.nodes['Background'].inputs[0].default_value = (1, 1, 1, 1)
k = bpy.data.cameras.new('c'); k.type = 'ORTHO'; k.ortho_scale = T; co = bpy.data.objects.new('c', k); co.location = (T / 2, T / 2, 1); sc.collection.objects.link(co); sc.camera = co; sc.render.filepath = f'{OUT}/field_col.png'; bpy.ops.render.render(write_still=True)
nm = bpy.data.materials.new('n'); nm.use_nodes = True; t = nm.node_tree; t.nodes.clear(); ge = t.nodes.new('ShaderNodeNewGeometry'); ma = t.nodes.new('ShaderNodeVectorMath'); ma.operation = 'MULTIPLY_ADD'; ma.inputs[1].default_value = (.5,) * 3; ma.inputs[2].default_value = (.5,) * 3; em = t.nodes.new('ShaderNodeEmission'); ou = t.nodes.new('ShaderNodeOutputMaterial'); t.links.new(ge.outputs['Normal'], ma.inputs[0]); t.links.new(ma.outputs[0], em.inputs[0]); t.links.new(em.outputs[0], ou.inputs[0])
for z in (me, g): z.materials[0] = nm
sc.view_settings.view_transform = 'Raw'; sc.cycles.samples = 16; sc.cycles.use_denoising = False; sc.render.filepath = f'{OUT}/field_nor.png'; bpy.ops.render.render(write_still=True)
