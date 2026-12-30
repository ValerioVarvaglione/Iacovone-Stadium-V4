"""NX-4.1 · second version, looked at beside the photographic reference: warm plaster, dense low town with terraces and stair heads, dark pines and olive groves, burnt soil with stubble, less blue in the shade.
NX-4 · horizon picture made only from our own material and OpenStreetMap: no Kie.ai, no photograph.
B = the same scene in the colours of the place. C (--ibrido) = also denser groves, pine woods, roofs with parapets and tanks, dirt tracks, ground broken up by a CC0 photograph (Poly Haven), stronger sun.
Blender -b --python scripts/nx4/horizon2.py -- <out dir> <work dir with fac/ and veg/> day|night|golden [--test]
REAL: footprints of the buildings farther than the 3D ones (OpenStreetMap), measured towers, shore of the Mar Piccolo (docs/nx3-4/AMBIENTE.md), direction of the city. ESTIMATED: plots, groves, houses beyond the map, hills.
Trees are cards that face the point the picture is taken from, painted with the plants modelled for NX-3.4 (scripts/lab-e/trees.py); walls use the modelled façades (scripts/lab-e/facades.py)."""
import bpy, sys, json, math, os, random, numpy as np, mathutils
A = sys.argv[sys.argv.index('--') + 1:]; OUT, WK, TOD = A[:3]; TEST = '--test' in A; VC = '--ibrido' in A; H = os.path.dirname(os.path.abspath(__file__)); W, HT = (4096, 168) if TEST else (8192, 336); EYE = (-95.0, 54.0, -160.0); random.seed(41); rng = np.random.default_rng(41); night = TOD == 'night'
SUN = {'day': (-.38, .78, -.51), 'golden': (.20, .20, -.96), 'night': None}[TOD]
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; sc.render.engine = 'CYCLES'; c = sc.cycles; c.samples = 32 if TEST else 128; c.use_denoising = False; c.max_bounces = 4; c.diffuse_bounces = 2; c.transparent_max_bounces = 48; sc.render.film_transparent = True; sc.render.resolution_x, sc.render.resolution_y = W, HT; sc.render.filter_size = 1.2; sc.view_settings.view_transform = 'Raw'; sc.render.image_settings.file_format = 'OPEN_EXR'; sc.render.image_settings.color_mode = 'RGBA'
try: p = bpy.context.preferences.addons['cycles'].preferences; p.compute_device_type = 'METAL'; p.get_devices(); [setattr(d, 'use', d.type == 'METAL') for d in p.devices]; c.device = 'GPU'
except Exception as e: print(e)
B = lambda x, y, z: (x, -z, y)                                                            # page axes (x north, y up, z east) → Blender
site = json.load(open(H + '/../../public/lab-e/site.json')); NEAR = site['near'][0]
def nodes(name): m = bpy.data.materials.new(name); m.use_nodes = True; t = m.node_tree; return m, t, t.nodes['Principled BSDF']
def mesh(name, V, F, m, col=None, uv=None):
    me = bpy.data.meshes.new(name); V = np.asarray(V, np.float32); F = np.asarray(F, np.int32); n, k = F.shape; me.vertices.add(len(V)); me.vertices.foreach_set('co', V.ravel()); me.loops.add(n * k); me.loops.foreach_set('vertex_index', F.ravel()); me.polygons.add(n); me.polygons.foreach_set('loop_start', np.arange(0, n * k, k, dtype=np.int32)); me.polygons.foreach_set('loop_total', np.full(n, k, np.int32)); me.update(calc_edges=True)
    if col is not None: a = me.color_attributes.new('cc', 'FLOAT_COLOR', 'POINT'); a.data.foreach_set('color', np.c_[np.asarray(col, np.float32), np.ones(len(V), np.float32)].ravel())
    if uv is not None: me.uv_layers.new(name='u').data.foreach_set('uv', np.asarray(uv, np.float32)[F.ravel()].ravel())
    me.materials.append(m); o = bpy.data.objects.new(name, me); sc.collection.objects.link(o); return o
def attr(t): a = t.nodes.new('ShaderNodeAttribute'); a.attribute_name = 'cc'; return a.outputs['Color']
def inpoly(p, P): return sum(((a[1] > p[1]) != (q[1] > p[1])) and p[0] < (q[0] - a[0]) * (p[1] - a[1]) / ((q[1] - a[1]) or 1e-9) + a[0] for a, q in zip(P, P[1:] + P[:1])) % 2 == 1
# ── water
MP = [(2900, -1500), (2500, -500), (2950, 300), (2813, 1116), (2446, 1438), (2526, 2196), (1868, 2414), (1710, 2747), (2050, 3700), (2478, 5251), (4000, 5700), (5537, 4905), (5225, 2195), (4900, 500), (4700, -1500)]
sea = lambda x, z: -.62 * x - .785 * z - 1750 - 140 * math.sin((x - z) / 700); water = lambda x, z: sea(x, z) > -25 or inpoly((x, z), MP)
m, t, b = nodes('water'); b.inputs['Base Color'].default_value = ((.045, .135, .215, 1) if TOD == 'day' else (.46, .36, .33, 1)) if not night else (.012, .022, .042, 1); b.inputs['Roughness'].default_value = 1; b.inputs['Specular IOR Level'].default_value = 0
me = bpy.data.meshes.new('mp'); me.from_pydata([B(x, .8, z) for x, z in MP], [], [tuple(range(len(MP)))]); me.materials.append(m); sc.collection.objects.link(bpy.data.objects.new('mp', me)); E = []
for s in np.linspace(-26000, 26000, 260): x, z = -.62 * 1750 + s * .785, -.785 * 1750 - s * .62; k = 140 * math.sin((x - z) / 700); E.append((x - .62 * k, z - .785 * k))
n = len(E); mesh('sea', [B(x, .7, z) for x, z in E] + [B(x - .62 * 52000, .7, z - .785 * 52000) for x, z in E], [(i, i + 1, n + i + 1, n + i) for i in range(n - 1)], m)
# ── ground: base + plots
PHOTO, PM = None, .2
if VC:
    src = bpy.data.images.load(H + '/../../public/lab-d/ground-albedo.webp'); iw, ih = src.size; px = np.empty(iw * ih * 4, np.float32); src.pixels.foreach_get(px); px = px.reshape(ih, iw, 4); n_ = max(1, round(ih / iw)); q_ = px[(n_ - 3) * iw:(n_ - 2) * iw] if n_ >= 3 else px[:iw]; PHOTO = bpy.data.images.new('photo', q_.shape[1], q_.shape[0], float_buffer=True); PHOTO.pixels.foreach_set(q_.ravel()); PHOTO.update(); PM = float((q_[..., :3] @ np.array([.2126, .7152, .0722])).mean()); print('foto', src.size[:], n_, PM)
def soil(name, rows):
    m, t, b = nodes(name); b.inputs['Roughness'].default_value = 1; b.inputs['Specular IOR Level'].default_value = .05; L = t.links.new; tc = t.nodes.new('ShaderNodeTexCoord'); prev = attr(t) if rows is not None else None
    if prev is None: r = t.nodes.new('ShaderNodeRGB'); r.outputs[0].default_value = (.185, .126, .068, 1); prev = r.outputs[0]
    for sc_, lo, hi, dark in ((1 / 120, .35, .65, .72), (1 / 22, .35, .7, .66), (1 / 5, .4, .7, .70)):
        q = t.nodes.new('ShaderNodeTexNoise'); q.inputs['Scale'].default_value = sc_; q.inputs['Detail'].default_value = 5; L(tc.outputs['Object'], q.inputs['Vector']); r = t.nodes.new('ShaderNodeMapRange'); r.inputs['From Min'].default_value, r.inputs['From Max'].default_value, r.inputs['To Min'].default_value, r.inputs['To Max'].default_value = lo, hi, 1.18, dark; L(q.outputs['Fac'], r.inputs['Value']); x = t.nodes.new('ShaderNodeVectorMath'); x.operation = 'SCALE'; L(prev, x.inputs[0]); L(r.outputs[0], x.inputs['Scale']); prev = x.outputs[0]
    if VC:
        for sz, amt in ((90., .55), (23., .45)):
            mp = t.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (1 / sz, 1 / sz, 1); mp.inputs['Rotation'].default_value = (0, 0, sz); L(tc.outputs['Object'], mp.inputs['Vector']); im = t.nodes.new('ShaderNodeTexImage'); im.image = PHOTO; L(mp.outputs[0], im.inputs[0]); hs = t.nodes.new('ShaderNodeRGBToBW'); L(im.outputs[0], hs.inputs[0]); r = t.nodes.new('ShaderNodeMapRange'); r.inputs['From Min'].default_value, r.inputs['From Max'].default_value, r.inputs['To Min'].default_value, r.inputs['To Max'].default_value = PM * .55, PM * 1.5, 1 - amt, 1 + amt; r.clamp = True; L(hs.outputs[0], r.inputs['Value']); x = t.nodes.new('ShaderNodeVectorMath'); x.operation = 'SCALE'; L(prev, x.inputs[0]); L(r.outputs[0], x.inputs['Scale']); prev = x.outputs[0]
    if rows:
        uv = t.nodes.new('ShaderNodeUVMap'); uv.uv_map = 'u'; wv = t.nodes.new('ShaderNodeTexWave'); wv.inputs['Scale'].default_value = .05; wv.inputs['Distortion'].default_value = 1.2; L(uv.outputs[0], wv.inputs['Vector']); r = t.nodes.new('ShaderNodeMapRange'); r.inputs['To Min'].default_value, r.inputs['To Max'].default_value = .72, 1.15; L(wv.outputs['Fac'], r.inputs['Value']); x = t.nodes.new('ShaderNodeVectorMath'); x.operation = 'SCALE'; L(prev, x.inputs[0]); L(r.outputs[0], x.inputs['Scale']); prev = x.outputs[0]
    L(prev, b.inputs['Base Color']); return m
rr = [0, 300, 900, 2000, 4000, 8000, 16000, 30000, 60000]; mesh('ground', [B(r * math.cos(i / 96 * 6.2832), 0, r * math.sin(i / 96 * 6.2832)) for r in rr for i in range(96)], [(k * 96 + i, k * 96 + (i + 1) % 96, k * 96 + 96 + (i + 1) % 96, k * 96 + 96 + i) for k in range(len(rr) - 1) for i in range(96)], soil('base', None))
city = lambda a: .9 if -122 < a < -14 else .0
trees = []; V, F, C, UV = [], [], [], []; VR, FR, CR, UR = [], [], [], []
KIND = dict(stubble=(.255, .182, .096), plough=(.125, .073, .045), red=(.150, .080, .047), weeds=(.150, .112, .050), green=(.052, .062, .022), olive=(.150, .088, .050), vine=(.120, .078, .044), scrub=(.130, .092, .046))
def tree(s, x, z, h, g=1.0): trees.append((s, x, z, h, g))
def busy(x, z): return any(abs(x - q[0]) < q[2] and abs(z - q[1]) < q[2] for q in KEEP)
KEEP = [(*np.mean(b['p'], 0), 12 + .5 * max(math.dist(b['p'][0], q) for q in b['p'])) for b in site['buildings'][NEAR:] + site['far']]
ca, sa = math.cos(.30), math.sin(.30); RINGS = ((95, 62, 330, 1500), (170, 110, 1500, 3200), (330, 230, 3200, 7000))
for PW, PH, r0, r1 in RINGS:
    for i in range(int(-r1 / PW) - 1, int(r1 / PW) + 2):
        for j in range(int(-r1 / PH) - 1, int(r1 / PH) + 2):
            u0, v0 = i * PW + (j % 3) * PW * .33, j * PH; q = [(u0 + du * PW + rng.normal(0, PW * .03), v0 + dv * PH + rng.normal(0, PH * .04)) for du, dv in ((0, 0), (1, 0), (1, 1), (0, 1))]; P = [(u * ca - v * sa, u * sa + v * ca) for u, v in q]; cx, cz = np.mean(P, 0); r = math.hypot(cx, cz); a = math.degrees(math.atan2(cz, cx))
            if not r0 <= r < r1 or any(water(*p_) for p_ in P) or (r > 900 and rng.random() < city(a)): continue
            belt = inpoly((cx, cz), [(700, 500), (1500, 200), (2700, 900), (2300, 2400), (1600, 2800), (1200, 1900)]); k = rng.choice(list(KIND), p=([.05, .10, .07, .04, .03, .43, .03, .25] if belt else [.23, .15, .12, .07, .02, .22, .03, .16]) if VC else ([.04, .07, .05, .10, .12, .38, .04, .20] if belt else [.20, .12, .09, .14, .06, .19, .05, .15])); col = np.array(KIND[k]) * rng.uniform(.82, 1.18); rows = k in ('plough', 'red', 'vine', 'green'); vv, ff, cc, uu = (VR, FR, CR, UR) if rows else (V, F, C, UV); b_ = len(vv); y = .06 + .02 * ((i * 3 + j) % 5); vv.extend([B(x, y, z) for x, z in P]); ff.append((b_, b_ + 1, b_ + 2, b_ + 3)); cc.extend([col] * 4); d_ = rng.random() < .5; uu.extend([(v, u) if d_ else (u, v) for u, v in q])
            pt = lambda s, t_: ((P[0][0] * (1 - s) + P[1][0] * s) * (1 - t_) + (P[3][0] * (1 - s) + P[2][0] * s) * t_, (P[0][1] * (1 - s) + P[1][1] * s) * (1 - t_) + (P[3][1] * (1 - s) + P[2][1] * s) * t_)
            if k == 'olive' and r < 3600:
                st = 9.5 if r < 1500 else 15
                for s in np.arange(st / 2, PW, st):
                    for t_ in np.arange(st / 2, PH, st):
                        if rng.random() > .07: x, z = pt((s + rng.normal(0, .5)) / PW, (t_ + rng.normal(0, .5)) / PH); tree(3, x, z, rng.uniform(3.6, 5.8) * (1 if r < 1500 else 1.35), rng.uniform(.8, 1.2))
            elif k == 'scrub' or (belt and r < 3000 and k != 'plough'):
                for _ in range(int(PW * PH / ((70 if belt else 105) if VC else (120 if belt else 170)) / (1 if r < 1500 else 2.6 if r < 3200 else 10))): x, z = pt(rng.random(), rng.random()); s = rng.choice([0, 1, 3, 4, 5], p=[.24, .10, .16, .26, .24]); tree(s, x, z, {0: rng.uniform(7, 12), 1: rng.uniform(7, 10), 3: rng.uniform(4, 6), 4: rng.uniform(5, 10), 5: rng.uniform(1.8, 3.2)}[s] * (1 if r < 1500 else 1.3), rng.uniform(.7, 1.25))
            if VC and rng.random() < .10 and r < 5200:                                                        # small pine wood or eucalyptus clump at a corner of the plot
                gx_, gz_ = pt(rng.uniform(.15, .85), rng.uniform(.15, .85))
                for _ in range(int(rng.integers(12, 46))): tree(int(rng.choice([0, 0, 1, 4])), gx_ + rng.normal(0, 13), gz_ + rng.normal(0, 10), rng.uniform(8, 15) * (1 if r < 1500 else 1.2), rng.uniform(.6, .95))
            if rng.random() < (.95 if r < 1100 else .88) and r < 5200:                                            # hedges and rows of trees between the plots
                for e in range(2):
                    kind = rng.choice([0, 1, 2]); L_ = PW if e == 0 else PH
                    for s in np.arange(0, 1, {0: 3.2, 1: 8, 2: 14}[kind] * (1 if r < 1500 else 1.8 if r < 3200 else 4) / L_):
                        if rng.random() < .80: x, z = pt(s, .0) if e == 0 else pt(.0, s); tree([5, 4, 0][kind], x + rng.normal(0, .8), z + rng.normal(0, .8), [rng.uniform(1.6, 3.4), rng.uniform(4, 8), rng.uniform(7, 11)][kind] * (1 if r < 1500 else 1.35), rng.uniform(.7, 1.1))
            if rng.random() < (.10 if r < 3200 else .22) and not busy(cx, cz): x, z = pt(.2, .2); KEEP.append((x, z, 14)); site['far'].append(dict(p=[[x + math.cos(.3) * a_ * w_ - math.sin(.3) * b2 * d2, z + math.sin(.3) * a_ * w_ + math.cos(.3) * b2 * d2] for w_, d2 in [(rng.uniform(5, 11), rng.uniform(4, 7))] for a_, b2 in ((-1, -1), (1, -1), (1, 1), (-1, 1))], h=float(rng.choice([4, 4.5, 7, 7.5])), s=int(rng.integers(0, 6)), t=[1, .97, .92], house=1))
mesh('plots', V, F, soil('plots', False), C, UV); mesh('rows', VR, FR, soil('rows', True), CR, UR)
# ── buildings: modelled façades, one mesh per façade; roofs
PAL = [(1.30, 1.12, .86), (1.34, 1.20, .98), (1.22, .98, .68), (1.24, .90, .72), (1.36, 1.26, 1.08), (1.16, .86, .60), (1.28, 1.02, .82), (1.20, 1.08, .92)]; PAL = [(1.42, 1.32, 1.16), (1.46, 1.38, 1.24), (1.38, 1.24, 1.02), (1.34, 1.24, 1.12), (1.44, 1.30, 1.06), (1.30, 1.10, .84), (1.26, .98, .78), (1.22, .86, .68), (1.34, 1.16, .84), (1.40, 1.34, 1.26)] if VC else PAL; warm = lambda e: (lambda c, g: [e * (g + (v - g) * .62) * rng.uniform(.96, 1.04) for v in c])(*(lambda c: (c, sum(c) / 3 * 1.02))(PAL[int(rng.integers(len(PAL)))]))
VS = [[[], [], [], []] for _ in range(6)]; RV, RFc, RC = [], [], []
onroof = lambda x, z, w, P: all(inpoly((x + i * w * 1.15, z + j * w * 1.15), P) for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1), (0, 0)))   # a tank or a stair head stands whole on its roof, or is not there
def block(P, h, s, tint):
    area = sum(a[0] * q[1] - q[0] * a[1] for a, q in zip(P, P[1:] + P[:1])); P = P if area > 0 else P[::-1]; v, f, cc, uu = VS[s]; u, v0 = rng.integers(0, 6) / 6, rng.integers(0, 4) / 4
    for a, q in zip(P, P[1:] + P[:1]): l = math.dist(a, q); k = len(v); v.extend([B(a[0], 0, a[1]), B(q[0], 0, q[1]), B(q[0], h, q[1]), B(a[0], h, a[1])]); f.append((k, k + 1, k + 2, k + 3)); cc.extend([tint] * 4); uu.extend([(u, v0), (u + l / 20.4, v0), (u + l / 20.4, v0 + h / 12.4), (u, v0 + h / 12.4)]); u += l / 20.4
    k = len(RV); g = rng.uniform(.20, .46); rc = (g, g * .82, g * .64) if rng.random() < .7 else (g * 1.1, g * .66, g * .46); RV.extend([B(x, h, z) for x, z in P]); RFc.append(tuple(range(k, k + len(P)))); RC.extend([rc] * len(P)); cx, cz = np.mean(P, 0)
    if VC and h > 6 and math.hypot(cx, cz) < 2600:                                                      # parapet: a thin pale edge and a darker floor inside
        k = len(RV); n_ = len(P); q = [(cx + (x - cx) * (1 - .55 / max(1, math.dist((x, z), (cx, cz)))), cz + (z - cz) * (1 - .55 / max(1, math.dist((x, z), (cx, cz))))) for x, z in P]; RV.extend([B(x, h, z) for x, z in P] + [B(x, h + 1, z) for x, z in P] + [B(x, h + 1, z) for x, z in q] + [B(x, h, z) for x, z in q]); RC.extend([(.50, .45, .37)] * (4 * n_))
        for i in range(n_): j = (i + 1) % n_; RFc.extend([(k + i, k + j, k + n_ + j, k + n_ + i), (k + n_ + i, k + n_ + j, k + 2 * n_ + j, k + 2 * n_ + i), (k + 2 * n_ + i, k + 2 * n_ + j, k + 3 * n_ + j, k + 3 * n_ + i)])
    if VC and h > 6 and math.hypot(cx, cz) < 2600:                                                      # water tanks, chimneys, boilers
        for _ in range(int(rng.integers(3, 9))):
            a_, b2 = P[int(rng.integers(len(P)))], P[int(rng.integers(len(P)))]; u1 = rng.random(); x, z = (a_[0] * u1 + b2[0] * (1 - u1)) * .8 + cx * .2, (a_[1] * u1 + b2[1] * (1 - u1)) * .8 + cz * .2; w_ = rng.uniform(.4, 1.0); hh = h + rng.uniform(.9, 2.2)
            if not onroof(x, z, w_, P): continue
            k = len(RV); q = [(x - w_, z - w_), (x + w_, z - w_), (x + w_, z + w_), (x - w_, z + w_)]; RV.extend([B(a, h, b_) for a, b_ in q] + [B(a, hh, b_) for a, b_ in q]); RFc.extend([(k + 4, k + 5, k + 6, k + 7)] + [(k + i, k + (i + 1) % 4, k + 4 + (i + 1) % 4, k + 4 + i) for i in range(4)]); RC.extend([(.55, .53, .50) if rng.random() < .6 else (.16, .17, .19)] * 8)
    if h > 9:
        for _ in range(3 + int(h > 40)):
            w_ = rng.uniform(1.3, 3.4); x, z = cx + rng.normal(0, 4.4), cz + rng.normal(0, 4.4)
            if not onroof(x, z, w_, P): continue
            k = len(RV); hh = h + rng.uniform(1.8, 3); q = [(x - w_, z - w_), (x + w_, z - w_), (x + w_, z + w_), (x - w_, z + w_)]; RV.extend([B(a, h, b_) for a, b_ in q] + [B(a, hh, b_) for a, b_ in q]); RFc.extend([(k + 4, k + 5, k + 6, k + 7)] + [(k + i, k + (i + 1) % 4, k + 4 + (i + 1) % 4, k + 4 + i) for i in range(4)]); RC.extend([tuple(np.array((.56, .47, .35)) * rng.uniform(.7, 1.15))] * 8)
for b_ in site['buildings'][NEAR:] + site['far']:
    e = 1 if b_.get('house') else rng.uniform(.70, .96); w_ = rng.normal(0, .035); block([tuple(q) for q in b_['p']], b_['h'], b_['s'], warm(e * .92) if not (b_['h'] > 40) else [e * v * k_ for v, k_ in zip(b_['t'], (1.05, 1.02, .97))])
n0 = 0
for gx in range(-150, 151):                                                                 # ESTIMATED town beyond the map: streets on a grid, blocks of 3–8 floors, denser towards the centre (photo 11 gives direction and density only)
    for gz in range(-190, 191):
        x, z = gx * 27 + rng.normal(0, 3.5), gz * 21 + rng.normal(0, 3); r = math.hypot(x, z); a = math.degrees(math.atan2(z, x))
        if not 900 < r < 5200 or water(x, z) or water(x * 1.03, z * 1.03) or gx % 6 == 0 or gz % 9 == 0 or busy(x, z): continue
        d = city(a) * (1.02 - r / 9000)
        if rng.random() > d: continue
        w_, dp, o = rng.uniform(6, 13), rng.uniform(5.5, 10), math.radians(18 + 8 * math.sin(gx * .13) + 6 * math.cos(gz * .09)); h = float(rng.choice([6.5, 9.5, 12.5, 15.5, 18.5, 21.5, 24.5], p=[.12, .17, .20, .19, .16, .11, .05])) if rng.random() > .02 else rng.uniform(28, 38); e = rng.uniform(.62, .98); ww = rng.normal(0, .05); block([(x + math.cos(o) * i * w_ - math.sin(o) * j * dp, z + math.sin(o) * i * w_ + math.cos(o) * j * dp) for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))], h, int(rng.integers(0, 6)), warm(e)); n0 += 1
        if rng.random() < .42: [tree(int(rng.choice([0, 1, 4])), x + 13 + rng.normal(0, 4), z + 11 + rng.normal(0, 4), rng.uniform(7, 14), .9) for _ in range(2)]
for s in range(6):
    v, f, cc, uu = VS[s]
    if not f: continue
    m, t, b = nodes(f'fac{s}'); L = t.links.new; b.inputs['Roughness'].default_value = .9; uv = t.nodes.new('ShaderNodeUVMap'); uv.uv_map = 'u'; im = t.nodes.new('ShaderNodeTexImage'); im.image = bpy.data.images.load(f'{WK}/fac/facade{s}.png'); mx = t.nodes.new('ShaderNodeVectorMath'); mx.operation = 'MULTIPLY'; L(uv.outputs[0], im.inputs[0]); L(im.outputs[0], mx.inputs[0]); L(attr(t), mx.inputs[1]); L(mx.outputs[0], b.inputs['Base Color'])
    if night:
        def M(op, *a):
            q = t.nodes.new('ShaderNodeMath'); q.operation = op
            for i, v_ in enumerate(a): (setattr(q.inputs[i], 'default_value', v_) if isinstance(v_, (int, float)) else L(v_, q.inputs[i]))
            return q.outputs[0]
        sx = t.nodes.new('ShaderNodeSeparateXYZ'); L(uv.outputs[0], sx.inputs[0]); a_, b2 = M('MULTIPLY', sx.outputs[0], 6), M('MULTIPLY', sx.outputs[1], 4); fa, fb = M('FRACT', a_), M('FRACT', b2); w = M('MULTIPLY', M('MULTIPLY', M('GREATER_THAN', fa, .32), M('LESS_THAN', fa, .68)), M('MULTIPLY', M('GREATER_THAN', fb, .35), M('LESS_THAN', fb, .78))); wn = t.nodes.new('ShaderNodeTexWhiteNoise'); cb = t.nodes.new('ShaderNodeCombineXYZ'); L(M('FLOOR', a_), cb.inputs[0]); L(M('FLOOR', b2), cb.inputs[1]); ob = t.nodes.new('ShaderNodeNewGeometry'); se = t.nodes.new('ShaderNodeSeparateXYZ'); L(ob.outputs['Position'], se.inputs[0]); L(M('FLOOR', M('DIVIDE', se.outputs[0], 40)), cb.inputs[2]); L(cb.outputs[0], wn.inputs['Vector']); r_ = wn.outputs['Value']; b.inputs['Emission Color'].default_value = (1, .66, .36, 1); L(M('MULTIPLY', M('MULTIPLY', w, M('GREATER_THAN', r_, .84)), M('MULTIPLY', M('SUBTRACT', r_, .78), 1.15)), b.inputs['Emission Strength'])
    mesh(f'walls{s}', v, f, m, cc, uu)
m, t, b = nodes('roof'); b.inputs['Roughness'].default_value = .95; t.links.new(attr(t), b.inputs['Base Color']); me = bpy.data.meshes.new('roofs'); me.from_pydata(RV, [], RFc); a = me.color_attributes.new('cc', 'FLOAT_COLOR', 'POINT'); a.data.foreach_set('color', np.c_[np.array(RC, np.float32), np.ones(len(RC), np.float32)].ravel()); me.materials.append(m); sc.collection.objects.link(bpy.data.objects.new('roofs', me))
# ── roads
V, F, C = [], [], []; rk = 0
def strip(P, w, y=.30):
    global rk; rk += 1; y += .03 * (rk % 9)
    for a, q in zip(P, P[1:]): dx, dz = q[0] - a[0], q[1] - a[1]; l = math.hypot(dx, dz) or 1; nx, nz = -dz / l * w, dx / l * w; k = len(V); y += .012; V.extend([B(a[0] - nx, y, a[1] - nz), B(q[0] - nx, y, q[1] - nz), B(q[0] + nx, y, q[1] + nz), B(a[0] + nx, y, a[1] + nz)]); F.append((k, k + 1, k + 2, k + 3))
osm = json.load(open(H + '/../../../v4-source/osm-2km-compact.json')); an = math.radians(10); T = lambda p: (-math.sin(an) * p[0] + math.cos(an) * p[1] - 7.4, math.cos(an) * p[0] + math.sin(an) * p[1] + 17.9); wd = dict(secondary=6, tertiary=4.5, residential=3.8, unclassified=3.8, primary=8)
RD = [([T(p) for p in w['points']], wd[w['tags']['highway']]) for w in osm if w['tags'].get('highway') in wd]; FAR = [[(900, 500), (1500, 1500), (1500, 2600), (900, 4200)], [(500, 900), (700, 2200), (600, 4500)], [(1100, -900), (2200, -1300), (3300, -2300)], [(300, -900), (900, -2000), (1700, -3300)], [(-300, 900), (-500, 2300), (-300, 4500)]]
for P, w in RD: strip(P, w)
for P in FAR: strip(P, 5)
TRK = []
if VC:
    for _ in range(170):
        a_, r_ = rng.uniform(0, 6.283), rng.uniform(520, 3600); x, z, d_ = r_ * math.cos(a_), r_ * math.sin(a_), rng.choice([.30, .30 + math.pi / 2]) + rng.normal(0, .10); P = [(x, z)]
        for _ in range(int(rng.integers(4, 12))): d_ += rng.normal(0, .13); x += 55 * math.cos(d_); z += 55 * math.sin(d_); P.append((x, z))
        if all(math.hypot(*q) > 470 and not water(*q) and not busy(*q) for q in P): TRK.append(P)
    keep_, V, F = (V, F), [], []
    for P in TRK: strip(P, 1.7, .22)
    mt, tt_, bt = nodes('track'); bt.inputs['Base Color'].default_value = (.36, .27, .165, 1); mesh('tracks', V, F, mt); V, F = keep_
m, t, b = nodes('road'); b.inputs['Base Color'].default_value = (.120, .100, .078, 1); mesh('roads', V, F, m)
rp = np.array([[a[0] + (q[0] - a[0]) * s, a[1] + (q[1] - a[1]) * s] for P in [p for p, _ in RD] + FAR for a, q in zip(P, P[1:]) for s in np.linspace(0, 1, max(2, int(math.dist(a, q) / 8)))])
# ── trees: cards facing the eye, painted with our plants
TR = json.load(open(WK + '/veg/trees.json')); first, views = [0, 3, 6, 8, 10, 13, 14], [3, 3, 2, 2, 3, 1, 1]; kp = np.array([(a, b_, r) for a, b_, r in KEEP]); from collections import defaultdict; G = defaultdict(lambda: [[], [], [], []]); ncell = defaultdict(set)
for x, z in rp: ncell[int(x // 12), int(z // 12)].add(1)
nt = 0
for s, x, z, h, g in trees:
    if math.hypot(x, z) < 455 or water(x, z) or (int(x // 12), int(z // 12)) in ncell or np.any((abs(kp[:, 0] - x) < kp[:, 2]) & (abs(kp[:, 1] - z) < kp[:, 2])): continue
    c_ = first[s] + int(rng.integers(views[s])); w_ = TR[c_]['size'] / TR[c_]['h'] * h if TR[c_]['h'] else h; dx, dz = x - EYE[0], z - EYE[2]; l = math.hypot(dx, dz); nx, nz = -dz / l * w_ / 2, dx / l * w_ / 2; v, f, cc, uu = G[c_]; k = len(v); y0 = -.02 * h; fl = rng.random() < .5; v.extend([B(x - nx, y0, z - nz), B(x + nx, y0, z + nz), B(x + nx, y0 + w_, z + nz), B(x - nx, y0 + w_, z - nz)]); f.append((k, k + 1, k + 2, k + 3)); dry = rng.random(); cc.extend([(g * (.62 + .16 * dry), g * (.60 + .05 * dry), g * (.48 - .10 * dry))] * 4); uu.extend([(1, 0), (0, 0), (0, 1), (1, 1)] if fl else [(0, 0), (1, 0), (1, 1), (0, 1)]); nt += 1
for c_, (v, f, cc, uu) in G.items():
    m, t, b = nodes(f'veg{c_}'); L = t.links.new; uv = t.nodes.new('ShaderNodeUVMap'); uv.uv_map = 'u'; im = t.nodes.new('ShaderNodeTexImage'); im.image = bpy.data.images.load(f'{WK}/veg/tree{c_:02d}-c.png'); im.extension = 'CLIP'; mx = t.nodes.new('ShaderNodeVectorMath'); mx.operation = 'MULTIPLY'; L(uv.outputs[0], im.inputs[0]); L(im.outputs[0], mx.inputs[0]); L(attr(t), mx.inputs[1]); df = t.nodes.new('ShaderNodeBsdfDiffuse'); tl = t.nodes.new('ShaderNodeBsdfTranslucent'); ad = t.nodes.new('ShaderNodeMixShader'); ad.inputs[0].default_value = .5; no = t.nodes.new('ShaderNodeCombineXYZ'); no.inputs[2].default_value = 1
    L(mx.outputs[0], df.inputs[0]); L(mx.outputs[0], tl.inputs[0]); L(df.outputs[0], ad.inputs[1]); L(tl.outputs[0], ad.inputs[2]); tp = t.nodes.new('ShaderNodeBsdfTransparent'); fi = t.nodes.new('ShaderNodeMixShader'); L(im.outputs['Alpha'], fi.inputs[0]); L(tp.outputs[0], fi.inputs[1]); L(ad.outputs[0], fi.inputs[2]); L(fi.outputs[0], t.nodes['Material Output'].inputs['Surface']); mesh(f'trees{c_}', v, f, m, cc, uu)
print('alberi', nt, 'edifici', len(site['buildings']) - NEAR + len(site['far']), 'citta', n0)
# ── hills
V, F = [], []; n = 720
for i in range(n + 1): a = math.radians(-75 + 215 * i / n); h = (190 + 90 * math.sin(a * 5 + 1) + 45 * math.sin(a * 13) + 22 * math.sin(a * 37)) * math.sin(math.pi * i / n) ** .6; V += [B(17000 * math.cos(a), -5, 17000 * math.sin(a)), B(24000 * math.cos(a), max(5, h), 24000 * math.sin(a))]
mm, tt, bb = nodes('hill'); bb.inputs['Base Color'].default_value = (.070, .076, .070, 1); mesh('hills', V, [(2 * i, 2 * i + 2, 2 * i + 3, 2 * i + 1) for i in range(n)], mm)
if night:
    V, F, k = [], [], 0; S = np.array([(1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0), (0, 0, 1), (0, 0, -1)]) * .34; Gf = np.array([(0, 2, 4), (2, 1, 4), (1, 3, 4), (3, 0, 4), (2, 0, 5), (1, 2, 5), (3, 1, 5), (0, 3, 5)])
    for i, (x, z) in enumerate(rp[::4]):
        r = math.hypot(x, z)
        if r > 455: V.append(S * (1 + r / 1300) + B(x, 8.5, z)); F.append(Gf + k); k += 6
    m, t, b = nodes('lamp'); b.inputs['Emission Color'].default_value = (1, .62, .30, 1); b.inputs['Emission Strength'].default_value = 3.2; mesh('lamps', np.concatenate(V), np.concatenate(F), m)
# ── light, camera, two passes (colour, distance)
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; bg = w.node_tree.nodes['Background']; bg.inputs['Color'].default_value = {'day': (.52, .62, .78, 1), 'golden': (.40, .42, .52, 1), 'night': (.035, .05, .11, 1)}[TOD]; bg.inputs['Strength'].default_value = {'day': .80 if VC else .62, 'golden': .50, 'night': .8}[TOD]
if SUN: s = bpy.data.lights.new('s', 'SUN'); s.energy = (6.0 if VC else 5.6) if TOD == 'day' else 3.7; s.color = (1, .90, .74) if TOD == 'day' else (1, .69, .44); s.angle = .012; o = bpy.data.objects.new('s', s); sc.collection.objects.link(o); o.rotation_euler = mathutils.Vector(B(*SUN)).to_track_quat('Z', 'Y').to_euler()
cam = bpy.data.cameras.new('c'); cam.type = 'PANO'; cam.clip_end = 90000; cc = cam.cycles if hasattr(cam, 'cycles') and hasattr(cam.cycles, 'panorama_type') else cam; cc.panorama_type = 'EQUIRECTANGULAR'; cc.latitude_min, cc.latitude_max = math.radians(-233 * .03867), math.radians(103 * .03867); cc.longitude_min, cc.longitude_max = -math.pi, math.pi; o = bpy.data.objects.new('c', cam); sc.collection.objects.link(o); o.location = B(*EYE); d = math.radians(225); o.rotation_euler = mathutils.Vector(B(math.cos(d), 0, math.sin(d))).to_track_quat('-Z', 'Y').to_euler(); sc.camera = o
def render(n): sc.render.filepath = f'{OUT}/{n}.exr'; bpy.ops.render.render(write_still=True); im = bpy.data.images.load(sc.render.filepath); im.colorspace_settings.name = 'Non-Color'; a = np.empty(W * HT * 4, np.float32); im.pixels.foreach_get(a); return a.reshape(HT, W, 4)[::-1]
a = render('h-' + TOD); c.samples = 12
for m in list(bpy.data.materials):
    if not m.use_nodes: continue
    t = m.node_tree; cd = t.nodes.new('ShaderNodeCameraData'); em = t.nodes.new('ShaderNodeEmission'); t.links.new(cd.outputs['View Distance'], em.inputs['Strength']); out = next(q for q in t.nodes if q.type == 'OUTPUT_MATERIAL'); al = next((q for q in t.nodes if q.type == 'TEX_IMAGE' and m.name.startswith('veg')), None)
    if al: tp = t.nodes.new('ShaderNodeBsdfTransparent'); mx = t.nodes.new('ShaderNodeMixShader'); t.links.new(al.outputs['Alpha'], mx.inputs[0]); t.links.new(tp.outputs[0], mx.inputs[1]); t.links.new(em.outputs[0], mx.inputs[2]); t.links.new(mx.outputs[0], out.inputs['Surface'])
    else: t.links.new(em.outputs[0], out.inputs['Surface'])
z = render('hd-' + TOD); np.savez_compressed(f'{OUT}/h-{TOD}.npz', rgba=a.astype(np.float16), dist=z[..., 0].astype(np.float32)); print('OK', a.shape, float(a[..., :3].mean()), float(z[..., 0].max()))
