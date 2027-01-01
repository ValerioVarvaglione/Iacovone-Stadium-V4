"""NX-4.5 · turf and carpet pile, blade by blade, seen from above and baked by Cycles. Blender -b --python scripts/nx45/manto.py -- <out dir> <turf|pile>
One tile repeats in both directions (what leaves on one side comes back on the other). Out: <name>_col.png (colour × light that reaches it from the open sky) and <name>_nor.png."""
import bpy, sys, math, random
OUT, WHAT = sys.argv[sys.argv.index('--') + 1:][:2]; turf = WHAT == 'turf'; T = .50 if turf else .25; random.seed(7 if turf else 9); R = random.random
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.samples = 64; sc.cycles.use_denoising = True; sc.view_settings.view_transform = 'Standard'; sc.render.resolution_x = sc.render.resolution_y = 1024
try: p = bpy.context.preferences.addons['cycles'].preferences; p.compute_device_type = 'METAL'; p.get_devices(); [setattr(d, 'use', d.type == 'METAL') for d in p.devices]; sc.cycles.device = 'GPU'
except Exception as e: print(e)
W = [(random.randint(-3, 3), random.randint(-3, 3), R() * 6.28, R()) for _ in range(9)]
def wave(x, y, o=0): return sum(a * math.sin(6.2832 * (i * x + j * y) / T + f + o) for i, j, f, a in W) / sum(w[3] for w in W)      # soft and periodic
V, F, C = [], [], []; N = 15000 if turf else 52000
for _ in range(N):
    x, y = R() * T, R() * T; k = wave(x, y); dr = 3.0 * wave(x, y, 2.1) + random.gauss(0, 1.15 if turf else 2.5)
    if turf: h = .021 * (1 + .35 * k) * random.uniform(.55, 1.15); w = random.uniform(.0016, .0034); lean = h * random.uniform(.35, 1.5)
    else: h = .008 * random.uniform(.7, 1.1); w = random.uniform(.0014, .0022); lean = h * random.uniform(.25, 1.1)
    q = R()
    if turf: c = (.075 + .05 * R(), .155 + .075 * R(), .030 + .02 * R()) if q < .84 else (.20, .205, .075) if q < .93 else (.26, .215, .115)
    else: b = .30 + .25 * R(); c = (b, b, b)
    dx, dy = math.cos(dr), math.sin(dr); sx, sy = -dy * w / 2, dx * w / 2; seg = 4
    for ox in (-T, 0, T):
        for oy in (-T, 0, T):
            if not (-.03 < x + ox < T + .03 and -.03 < y + oy < T + .03): continue
            n0 = len(V)
            for s in range(seg + 1):
                t = s / seg; f = lean * t * t; z = h * (t - .28 * t * t * min(1.6, lean / h)); g = (1 - t ** 2.2) if turf else 1 - .4 * t
                for e in (-1, 1): V.append((x + ox + dx * f + sx * e * g, y + oy + dy * f + sy * e * g, z + (0 if e < 0 else w * .22))); C.append((*(v * (.45 + .55 * t) for v in c), 1))
            F += [(n0 + 2 * s, n0 + 2 * s + 1, n0 + 2 * s + 3, n0 + 2 * s + 2) for s in range(seg)]
me = bpy.data.meshes.new('b'); me.from_pydata(V, [], F); a = me.color_attributes.new('c', 'FLOAT_COLOR', 'POINT'); a.data.foreach_set('color', [v for c in C for v in c]); me.polygons.foreach_set('use_smooth', [True] * len(F)); o = bpy.data.objects.new('b', me); sc.collection.objects.link(o)
m = bpy.data.materials.new('b'); m.use_nodes = True; t = m.node_tree; b = t.nodes['Principled BSDF']; b.inputs['Roughness'].default_value = .6; b.inputs['Specular IOR Level'].default_value = .25; n = t.nodes.new('ShaderNodeVertexColor'); n.layer_name = 'c'; t.links.new(n.outputs[0], b.inputs['Base Color']); me.materials.append(m)
g = bpy.data.meshes.new('g'); g.from_pydata([(-1, -1, 0), (2, -1, 0), (2, 2, 0), (-1, 2, 0)], [], [(0, 1, 2, 3)]); go = bpy.data.objects.new('g', g); sc.collection.objects.link(go); gm = bpy.data.materials.new('g'); gm.use_nodes = True; gm.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (.055, .052, .030, 1) if turf else (.12, .12, .12, 1); g.materials.append(gm)
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (1, 1, 1, 1); w.node_tree.nodes['Background'].inputs[1].default_value = 1.0
c = bpy.data.cameras.new('c'); c.type = 'ORTHO'; c.ortho_scale = T; co = bpy.data.objects.new('c', c); co.location = (T / 2, T / 2, 1); sc.collection.objects.link(co); sc.camera = co
sc.render.filepath = f'{OUT}/{WHAT}_col.png'; bpy.ops.render.render(write_still=True)
nm = bpy.data.materials.new('n'); nm.use_nodes = True; t = nm.node_tree; t.nodes.clear(); ge = t.nodes.new('ShaderNodeNewGeometry'); ma = t.nodes.new('ShaderNodeVectorMath'); ma.operation = 'MULTIPLY_ADD'; ma.inputs[1].default_value = (.5,) * 3; ma.inputs[2].default_value = (.5,) * 3; em = t.nodes.new('ShaderNodeEmission'); ou = t.nodes.new('ShaderNodeOutputMaterial'); t.links.new(ge.outputs['Normal'], ma.inputs[0]); t.links.new(ma.outputs[0], em.inputs[0]); t.links.new(em.outputs[0], ou.inputs[0])
for x in (me, g): x.materials[0] = nm
sc.view_settings.view_transform = 'Raw'; sc.cycles.samples = 24; sc.cycles.use_denoising = False; sc.render.filepath = f'{OUT}/{WHAT}_nor.png'; bpy.ops.render.render(write_still=True)
