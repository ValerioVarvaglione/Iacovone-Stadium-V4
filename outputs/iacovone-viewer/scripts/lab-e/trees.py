"""NX-3.4 · vegetation, grown and rendered here: Blender -b --python scripts/lab-e/trees.py -- <out dir>
A plant = trunk and branches (tubes) + lobes of the crown covered with real small leaves or needles. Every plant is rendered from three sides (0°, 120°, 240°) so that the crossed cards of the page show ONE plant, not the same drawing three times.
Two pictures per view: colour with ambient occlusion, and direction of the crown surface (lobe normals) for the light of the page. 16 cells of 512 px."""
import bpy, sys, math, random, numpy as np
OUT = sys.argv[sys.argv.index('--') + 1]; bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.samples = 128; sc.cycles.use_denoising = False; sc.cycles.transparent_max_bounces = 16; sc.render.film_transparent = True; sc.view_settings.view_transform = 'Standard'; sc.render.resolution_x = sc.render.resolution_y = 512; sc.render.image_settings.color_mode = 'RGBA'; sc.render.image_settings.color_depth = '16'; sc.render.filter_size = 1.2
try: p = bpy.context.preferences.addons['cycles'].preferences; p.compute_device_type = 'METAL'; p.get_devices(); [setattr(d, 'use', d.type == 'METAL') for d in p.devices]; sc.cycles.device = 'GPU'
except Exception as e: print(e)
def attrmat(name, emit):
    m = bpy.data.materials.new(name); m.use_nodes = True; t = m.node_tree; a = t.nodes.new('ShaderNodeAttribute'); a.attribute_name = 'nn' if emit else 'cc'
    if emit: e = t.nodes.new('ShaderNodeEmission'); t.links.new(a.outputs['Color'], e.inputs['Color']); t.links.new(e.outputs[0], t.nodes['Material Output'].inputs['Surface'])
    else: b = t.nodes['Principled BSDF']; b.inputs['Roughness'].default_value = .75; b.inputs['Specular IOR Level'].default_value = .15; tr = t.nodes.new('ShaderNodeBsdfTranslucent'); mx = t.nodes.new('ShaderNodeMixShader'); mx.inputs[0].default_value = .28; t.links.new(a.outputs['Color'], b.inputs['Base Color']); t.links.new(a.outputs['Color'], tr.inputs['Color']); t.links.new(b.outputs[0], mx.inputs[1]); t.links.new(tr.outputs[0], mx.inputs[2]); t.links.new(mx.outputs[0], t.nodes['Material Output'].inputs['Surface'])
    return m
COL, NRM = attrmat('col', False), attrmat('nrm', True)
class Plant:
    def __init__(s, seed): s.r = np.random.default_rng(seed); s.V, s.F, s.C, s.N, s.n = [], [], [], [], 0
    def add(s, V, F, C, N): s.V.append(V); s.F.append(F + s.n); s.C.append(C); s.N.append(N); s.n += len(V)
    def tube(s, P, R, col, sides=7):
        P = np.array(P, float); R = np.array(R, float); k = len(P); D = np.gradient(P, axis=0); D /= np.linalg.norm(D, axis=1, keepdims=True) + 1e-9; ref = np.where(np.abs(D[:, 2:]) > .9, [[1, 0, 0]], [[0, 0, 1]]); A = np.cross(D, ref); A /= np.linalg.norm(A, axis=1, keepdims=True); B = np.cross(D, A); t = np.arange(sides) / sides * 2 * math.pi
        N = A[:, None] * np.cos(t)[None, :, None] + B[:, None] * np.sin(t)[None, :, None]; V = P[:, None] + N * R[:, None, None] * (1 + .12 * s.r.random((k, sides, 1))); i = np.arange(k - 1)[:, None] * sides + np.arange(sides)[None]; j = np.arange(k - 1)[:, None] * sides + (np.arange(sides)[None] + 1) % sides
        F = np.concatenate([np.stack([i, j, j + sides], -1).reshape(-1, 3), np.stack([i, j + sides, i + sides], -1).reshape(-1, 3)]); C = np.array(col) * (.7 + .6 * s.r.random((k, sides, 1))); s.add(V.reshape(-1, 3), F, np.broadcast_to(C, V.shape).reshape(-1, 3), N.reshape(-1, 3))
    def branch(s, a, b, r0, r1, col, sag=.12):
        a, b = np.array(a, float), np.array(b, float); L = np.linalg.norm(b - a); t = np.linspace(0, 1, 11)[:, None]; w = (s.r.normal(0, .035 * L, (1, 3)) * np.sin(t * math.pi) + s.r.normal(0, .016 * L, (1, 3)) * np.sin(t * math.pi * 2.3)); s.tube(a + (b - a) * t + np.array([0, 0, 1]) * L * sag * np.sin(t * math.pi) + w, r0 + (r1 - r0) * t[:, 0], col)
    def lobe(s, c, rad, n, cols, size, kind, fill=.55, nw=.75):
        """n leaves in an ellipsoid shell"""
        c, rad = np.array(c, float), np.array(rad, float); u = s.r.normal(size=(n, 3)); u /= np.linalg.norm(u, axis=1, keepdims=True); q = (fill + (1 - fill) * s.r.random((n, 1)) ** .6) * (1 + .10 * np.sin(u[:, :1] * 7 + c[0] * 3) * np.sin(u[:, 1:2] * 6 + c[1] * 5)); P = c + u * rad * q
        pal = np.array(cols); k = s.r.random((n, 1)); tone = pal[0] + (pal[1] - pal[0]) * k; tone = np.where(s.r.random((n, 1)) < .06, pal[2], tone) * (.80 + .4 * s.r.random((n, 1))) * (.78 + .30 * np.clip(u[:, 2:] * .5 + .5, 0, 1)); nn = u * nw + np.array([0, 0, 1 - nw]); nn /= np.linalg.norm(nn, axis=1, keepdims=True)
        if kind == 'leaf':
            d = s.r.normal(size=(n, 3)) + u * .6; d /= np.linalg.norm(d, axis=1, keepdims=True); e = np.cross(d, s.r.normal(size=(n, 3))); e /= np.linalg.norm(e, axis=1, keepdims=True); L = size[0] * (.7 + .6 * s.r.random((n, 1))); W = size[1] * (.7 + .6 * s.r.random((n, 1)))
            V = np.stack([P, P + d * L * .5 + e * W, P + d * L, P + d * L * .5 - e * W], 1); F = np.array([[0, 1, 2], [0, 2, 3]])[None] + np.arange(n)[:, None, None] * 4; m = 4
        else:                                                                             # tuft of needles: 11 thin blades from one point
            b = 11; d = s.r.normal(size=(n, b, 3)) + (u * 1.1 + np.array([0, 0, .35]))[:, None]; d /= np.linalg.norm(d, axis=2, keepdims=True); e = np.cross(d, s.r.normal(size=(n, b, 3))); e /= np.linalg.norm(e, axis=2, keepdims=True); L = size[0] * (.7 + .5 * s.r.random((n, b, 1))); Q = P[:, None]
            V = np.stack([Q + e * size[1], Q - e * size[1], Q + d * L], 2).reshape(n, b * 3, 3); F = (np.array([[0, 1, 2]])[None] + np.arange(b)[:, None, None] * 3).reshape(1, b, 3) + np.arange(n)[:, None, None] * b * 3; m = b * 3
        s.add(V.reshape(-1, 3), F.reshape(-1, 3), np.repeat(tone, m, 0), np.repeat(nn, m, 0))
    def mesh(s):
        V, F, C, N = (np.concatenate(x) for x in (s.V, s.F, s.C, s.N)); me = bpy.data.meshes.new('p'); me.vertices.add(len(V)); me.vertices.foreach_set('co', V.ravel()); k = len(F); me.loops.add(k * 3); me.loops.foreach_set('vertex_index', F.ravel().astype(np.int32)); me.polygons.add(k); me.polygons.foreach_set('loop_start', np.arange(0, k * 3, 3, dtype=np.int32)); me.polygons.foreach_set('loop_total', np.full(k, 3, np.int32)); me.update(calc_edges=True)
        for n, D in (('cc', C), ('nn', N * .5 + .5)): a = me.color_attributes.new(n, 'FLOAT_COLOR', 'POINT'); a.data.foreach_set('color', np.c_[np.clip(D, 0, 1), np.ones(len(D))].ravel())
        me.materials.append(COL); o = bpy.data.objects.new('p', me); sc.collection.objects.link(o); return o, V
BARK, GREYB = (.115, .075, .05), (.17, .145, .12)
PINE = [(.085, .125, .035), (.175, .215, .060), (.26, .24, .09)]; STONE = [(.075, .120, .032), (.145, .195, .055), (.21, .22, .08)]; CYP = [(.045, .075, .028), (.090, .125, .045), (.14, .15, .07)]; OLIVE = [(.150, .175, .110), (.280, .305, .215), (.40, .41, .32)]; ROUND = [(.080, .135, .034), (.170, .235, .060), (.27, .28, .09)]; OLEA = [(.085, .135, .055), (.170, .225, .095), (.62, .22, .30)]; DRY = [(.30, .23, .12), (.46, .37, .20), (.22, .20, .09)]
def pine(seed):                                                                           # Aleppo pine: leaning trunk, irregular open crown in clouds
    p = Plant(seed); r = p.r; lean = r.normal(0, .06, 2); top = np.array([lean[0] * 9, lean[1] * 9, 8.6]); p.branch((0, 0, 0), top, .24, .07, BARK, 0); L = 19
    for i in range(L): h = .36 + .60 * i / (L - 1); a = i * 2.4 + r.random(); R = 3.1 * math.sin(min(1, (1.08 - h) * 2.0) * 1.35) * (.75 + .45 * r.random()); base = top * h * .93; c = base + np.array([math.cos(a) * R, math.sin(a) * R, .55 + .5 * r.random()]); p.branch(base * [1, 1, .94], c, .075, .025, BARK); s = .95 + .55 * r.random(); p.lobe(c, (1.0 * s, 1.0 * s, .55 * s), 900, PINE, (.20, .007), 'needle', .30); p.lobe(c + r.normal(0, .75, 3), (.7 * s, .7 * s, .42 * s), 420, PINE, (.20, .007), 'needle', .3)
    p.lobe(top + [0, 0, .5], (1.2, 1.2, .9), 1500, PINE, (.20, .007), 'needle', .35); return p
def stone(seed):                                                                          # stone pine: bare trunk, umbrella
    p = Plant(seed); r = p.r; top = np.array([r.normal(0, .25), r.normal(0, .25), 6.4]); p.branch((0, 0, 0), top, .27, .15, BARK, 0); n = 24
    for i in range(n): a = i * 2.39996; R = 3.7 * math.sqrt((i + .4) / n); c = np.array([top[0] + math.cos(a) * R, top[1] + math.sin(a) * R, 8.7 - .055 * R * R + r.normal(0, .14)]); (i % 2 == 0) and p.branch(top * [1, 1, .97], c - [0, 0, .4], .11, .03, BARK, -.05); s = .9 + .35 * r.random(); p.lobe(c, (1.05 * s, 1.05 * s, .62 * s), 1500, STONE, (.18, .007), 'needle', .4)
    return p
def cypress(seed):
    p = Plant(seed); r = p.r; p.branch((0, 0, 0), (0, 0, 9.5), .17, .03, GREYB, 0)
    for i in range(44): h = .5 + 9.0 * i / 43; R = .88 * math.sin(min(1.0, (h - .1) / 2.8) * 1.5) * (1 - max(0, (h - 3.2) / 7.2)) ** .75; a = i * 2.4; p.lobe((math.cos(a) * R * .55, math.sin(a) * R * .55, h), (.18 + R * .62, .18 + R * .62, .75), 1500, CYP, (.075, .018), 'leaf', .55, .85)
    return p
def olive(seed):
    p = Plant(seed); r = p.r; f = np.array([r.normal(0, .1), r.normal(0, .1), 1.3]); p.branch((0, 0, 0), f, .30, .22, GREYB, 0)
    for i in range(13): a = i * 2.4 + r.random() * .6; R = 1.75 * math.sqrt((i + .5) / 13); c = np.array([math.cos(a) * R, math.sin(a) * R, 3.9 - .30 * R * R + r.normal(0, .22)]); p.branch(f, c, .10, .02, GREYB); s = .85 + .4 * r.random(); p.lobe(c, (.95 * s, .95 * s, .82 * s), 2300, OLIVE, (.10, .014), 'leaf', .25)
    return p
def roundt(seed):                                                                         # clipped street tree of the central reservation (photos 9, 10): dense, dark, slightly open below
    p = Plant(seed); r = p.r; f = np.array([r.normal(0, .06), r.normal(0, .06), 1.9]); p.branch((0, 0, 0), f, .13, .11, GREYB, 0)
    for i in range(22): z = 1 - 2 * (i + .5) / 22; q = math.sqrt(1 - z * z); a = i * 2.39996 + r.random() * .5; c = np.array([math.cos(a) * q * 1.35, math.sin(a) * q * 1.35, 3.75 + z * 1.15]) * (1 + r.normal(0, .10, 3)); (z > -.7 and i % 2 == 0) and p.branch(f, c, .06, .015, GREYB); s = .85 + .4 * r.random(); p.lobe(c, (.68 * s, .68 * s, .56 * s), 2300, ROUND, (.085, .023), 'leaf', .25)
    p.lobe((0, 0, 3.8), (1.1, 1.1, 1.0), 3500, ROUND, (.085, .023), 'leaf', .2); return p
def oleander(seed):
    p = Plant(seed); r = p.r
    for i in range(15): a = i * 2.4; R = .85 * math.sqrt((i + .5) / 15); c = np.array([math.cos(a) * R, math.sin(a) * R, 1.35 - .5 * R * R + r.normal(0, .1)]); p.branch((c[0] * .2, c[1] * .2, 0), c, .025, .01, GREYB); p.lobe(c, (.5, .5, .55), 1300, OLEA, (.15, .014), 'leaf', .15, .6)
    return p
def tuft(seed):
    p = Plant(seed); r = p.r; n = 900; a = r.random(n) * 6.283; R = .30 * np.sqrt(r.random(n)); P = np.c_[np.cos(a) * R, np.sin(a) * R, np.zeros(n)]; d = np.c_[np.cos(a) * R * 1.5, np.sin(a) * R * 1.5, np.ones(n) * .8] + r.normal(0, .16, (n, 3)); L = (.25 + .6 * r.random((n, 1)) ** 1.4); M = P + d * L * .55; Q = P + d * L + np.c_[r.normal(0, .10, (n, 2)), -.06 * np.ones(n)]; e = np.c_[-np.sin(a), np.cos(a), np.zeros(n)] * .0055; V = np.stack([P - e, P + e, M + e * .8, M - e * .8, Q], 1).reshape(-1, 3); F = (np.array([[0, 1, 2], [0, 2, 3], [3, 2, 4]])[None] + np.arange(n)[:, None, None] * 5).reshape(-1, 3); k = r.random((n, 1)); C = np.array(DRY[0]) + (np.array(DRY[1]) - DRY[0]) * k; C = np.where(r.random((n, 1)) < .18, DRY[2], C); p.add(V, F, np.repeat(C, 5, 0), np.tile([0, 0, 1.0], (len(V), 1))); return p
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs['Color'].default_value = (1, 1, 1, 1)
sun = bpy.data.lights.new('s', 'SUN'); sun.energy = 1.6; sun.angle = 1.4; so = bpy.data.objects.new('s', sun); sc.collection.objects.link(so)                                  # wide light from above: depth inside the crown, no direction
cam = bpy.data.cameras.new('c'); cam.type = 'ORTHO'; co = bpy.data.objects.new('c', cam); sc.collection.objects.link(co); sc.camera = co; info = []; cell = 0
for name, fn, seed, views in [('pine', pine, 3, 3), ('stone', stone, 8, 3), ('cypress', cypress, 2, 2), ('olive', olive, 5, 2), ('round', roundt, 4, 3), ('oleander', oleander, 6, 1), ('tuft', tuft, 9, 1), ('pine2', pine, 21, 1)]:
    o, V = fn(seed).mesh(); hgt = V[:, 2].max(); rad = np.percentile(np.hypot(V[:, 0], V[:, 1]), 99.95); S = max(hgt * 1.02, rad * 2.02); cam.ortho_scale = S
    for v in range(views):
        a = v * 2 * math.pi / 3; co.location = (math.sin(a) * 40, -math.cos(a) * 40, S / 2 - .005 * S); co.rotation_euler = (math.pi / 2, 0, a)
        for m, tag, spp in ((COL, 'c', 80), (NRM, 'n', 24)): o.data.materials[0] = m; sc.cycles.samples = spp; sc.view_settings.view_transform = 'Standard' if tag == 'c' else 'Raw'; sc.render.filepath = f'{OUT}/tree{cell:02d}-{tag}.png'; bpy.ops.render.render(write_still=True)
        info.append(dict(cell=cell, name=name, view=v, size=float(S), h=float(hgt), rad=float(rad), az=a)); cell += 1
    bpy.data.objects.remove(o, do_unlink=True)
import json; json.dump(info, open(OUT + '/trees.json', 'w'))
