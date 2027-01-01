"""NX-4.5 · elevations of the near buildings: modelled here, covered with CC0 scans (scripts/nx45/materials.py), light of the open sky baked by Cycles. Blender -b --python scripts/nx45/facades.py -- <out dir> <scans> <grime.png> [layers, e.g. 0,6]
Layers 0-5: the six types of NX-4.3 (same openings, so parallax, balconies and lit windows still fit); 6-11: a second version of each, so that neighbours differ. A second picture of each tile says where the glass is.
Each tile = 4 storeys × 6 bays (20.4 × 12.4 m), orthographic, repeats in both directions. Types read on photographs 1-5, 9: see docs/nx3-4/AMBIENTE.md"""
import bpy, sys, math, random
ARG = sys.argv[sys.argv.index('--') + 1:]; OUT, SCAN, GRIME = ARG[:3]; WHICH = [int(q) for q in ARG[3].split(',')] if len(ARG) > 3 else range(12); BW, FH, NB, NF = 3.4, 3.1, 6, 4
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.samples = 72; sc.cycles.use_denoising = True; sc.view_settings.view_transform = 'Standard'; sc.render.resolution_x, sc.render.resolution_y = 1024, 704
try: p = bpy.context.preferences.addons['cycles'].preferences; p.compute_device_type = 'METAL'; p.get_devices(); [setattr(d, 'use', d.type == 'METAL') for d in p.devices]; sc.cycles.device = 'GPU'
except Exception as e: print(e)
# scan, size in metres, strength, grime: what each surface is covered with
SKIN = {**{k: ('white_plaster_02', 3.4, 3.1, .70, .42) for k in ('white', 'cream', 'pink', 'ochre', 'brownr', 'red', 'dark')}, 'grey': ('dirty_concrete', 3.4, 3.1, .6, .40), 'slab': ('dirty_concrete', 3.4, 3.1, .9, .75), 'para': ('white_plaster_02', 3.4, 3.1, .8, .85)}
def photo(m, mx, b, k):
    t = m.node_tree; N = t.nodes; L = t.links; scan, w, h, f, g = k; tc = N.new('ShaderNodeTexCoord')
    def im(path, sx, sz, cs='sRGB', ox=0):
        mp = N.new('ShaderNodeMapping'); mp.inputs['Rotation'].default_value = (-math.pi / 2, 0, 0); mp.inputs['Scale'].default_value = (1 / sx, 1 / sz, 1 / sz); mp.inputs['Location'].default_value = (ox, 0, 0); L.new(tc.outputs['Object'], mp.inputs[0]); i = N.new('ShaderNodeTexImage'); i.image = bpy.data.images.load(path, check_existing=True); i.image.colorspace_settings.name = cs; L.new(mp.outputs[0], i.inputs[0]); return i
    a = im(f'{SCAN}/{scan}_diff_1k.jpg', w, h); bw = N.new('ShaderNodeRGBToBW'); L.new(a.outputs[0], bw.inputs[0]); r = N.new('ShaderNodeMapRange'); mean = .245 if scan[0] == 'w' else .225; r.inputs['From Max'].default_value = mean * 2; r.inputs['To Min'].default_value = 1 - f; r.inputs['To Max'].default_value = 1 + f; r.clamp = False; L.new(bw.outputs[0], r.inputs[0])
    gr = im(GRIME, BW * NB, FH * NF, 'Non-Color'); mu = N.new('ShaderNodeMath'); mu.operation = 'MULTIPLY'; mu.inputs[1].default_value = g; L.new(gr.outputs[0], mu.inputs[0])
    m1 = N.new('ShaderNodeMix'); m1.data_type = 'RGBA'; m1.blend_type = 'MULTIPLY'; m1.inputs['Factor'].default_value = 1; L.new(mx.outputs[2], m1.inputs[6]); L.new(r.outputs[0], m1.inputs[7]); m2 = N.new('ShaderNodeMix'); m2.data_type = 'RGBA'; m2.inputs[7].default_value = (.150, .120, .088, 1); L.new(mu.outputs[0], m2.inputs['Factor']); L.new(m1.outputs[2], m2.inputs[6]); L.new(m2.outputs[2], b.inputs['Base Color'])
    bp = N.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = .5; bp.inputs['Distance'].default_value = .02; L.new(bw.outputs[0], bp.inputs['Height']); L.new(bp.outputs[0], b.inputs['Normal']); return m
def mat(n, col, rough=.85, noise=.12, scale=1.2, metal=0, streak=.0):
    m = bpy.data.materials.new(n); m.use_nodes = True; t = m.node_tree; b = t.nodes['Principled BSDF']; b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    tc = t.nodes.new('ShaderNodeTexCoord'); mp = t.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (scale * (.55 if streak else 1), scale, scale * (.13 if streak else 1)); no = t.nodes.new('ShaderNodeTexNoise'); no.inputs['Detail'].default_value = 8; t.links.new(tc.outputs['Object'], mp.inputs[0]); t.links.new(mp.outputs[0], no.inputs['Vector']); r = t.nodes.new('ShaderNodeMapRange'); r.inputs['From Min'].default_value = .3; r.inputs['From Max'].default_value = .7; r.inputs['To Min'].default_value = 1 - noise * 1.15; r.inputs['To Max'].default_value = 1 + noise * .5; t.links.new(no.outputs['Fac'], r.inputs['Value'])
    mx = t.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.blend_type = 'MULTIPLY'; mx.inputs['Factor'].default_value = 1; mx.inputs[6].default_value = (*col, 1); t.links.new(r.outputs[0], mx.inputs[7]); t.links.new(mx.outputs[2], b.inputs['Base Color']); return photo(m, mx, b, SKIN[n]) if n in SKIN else m
boxes = {}
def box(m, x, y, z, w, d, h): boxes.setdefault(m, []).append((x, y, z, w, d, h))       # x along the wall, y towards the viewer (negative = out), z up; centres
def flush():
    for m, L in boxes.items():
        V, F = [], []
        for x, y, z, w, d, h in L:
            n = len(V); V += [(x + a * w / 2, y + b * d / 2, z + c * h / 2) for a in (-1, 1) for b in (-1, 1) for c in (-1, 1)]; F += [tuple(n + i for i in f) for f in ((0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3))]
        me = bpy.data.meshes.new('m'); me.from_pydata(V, [], F); me.materials.append(MT[m]); sc.collection.objects.link(bpy.data.objects.new(m, me))
    boxes.clear()
MT = dict(para=mat('para', (.76, .74, .69), noise=0), white=mat('white', (.79, .765, .715), noise=0, streak=1), cream=mat('cream', (.72, .65, .52), noise=0, streak=1), pink=mat('pink', (.66, .455, .36), noise=0, streak=1), ochre=mat('ochre', (.60, .40, .235), noise=0, streak=1), grey=mat('grey', (.50, .49, .47), noise=0, streak=1), dark=mat('dark', (.27, .26, .26), noise=0, streak=1), red=mat('red', (.165, .036, .030), noise=0, streak=1), brownr=mat('brownr', (.35, .245, .19), noise=0, streak=1),
    slab=mat('slab', (.64, .62, .575), noise=0), shB=mat('shB', (.17, .075, .042), .6), shG=mat('shG', (.40, .43, .40), .6), shW=mat('shW', (.68, .67, .63), .6), shO=mat('shO', (.25, .14, .075), .6), shR=mat('shR', (.155, .034, .027), .6), curt=mat('curt', (.62, .60, .55), .9), dish=mat('dish', (.60, .60, .59), .5), pipe=mat('pipe', (.34, .31, .28), .6), lamp=mat('lamp', (.5, .47, .4), .5), glass=mat('glass', (.040, .048, .055), .12, 0), room=mat('room', (.07, .065, .06)), frame=mat('frame', (.68, .67, .64), .5), rail=mat('rail', (.42, .42, .42), .5), awnR=mat('awnR', (.36, .085, .070), .9), awnW=mat('awnW', (.60, .57, .51), .9), awnC=mat('awnC', (.44, .36, .22), .9), awnG=mat('awnG', (.09, .19, .12), .9), ac=mat('ac', (.68, .68, .66), .5), cloth=mat('cloth', (.45, .47, .55)), pot=mat('pot', (.12, .20, .06)))
W, H = BW * NB, FH * NF
def window(x, z, w, h, sh, rng, depth=.24, door=False):
    z0 = z + (.05 if door else 1.0); box('room', x, .9, z0 + h / 2, w, .05, h); box('glass', x, depth - .02, z0 + h / 2, w - .06, .02, h - .06)
    for s in (-1, 1): box('frame', x + s * (w / 2 - .035), depth - .05, z0 + h / 2, .07, .05, h)
    box('frame', x, depth - .05, z0 + h / 2, .06, .05, h); box('frame', x, depth - .05, z0 + h - .035, w, .05, .07); k = rng.choice([0, .15, .25, .35, .5, .7, 1, 1])
    if k: hh = h * k; box(sh, x, depth - .09, z0 + h - hh / 2, w - .1, .03, hh); [box(sh, x, depth - .11, z0 + h - hh + j * .12 + .04, w - .1, .02, .045) for j in range(int(hh / .12))]
    if rng.random() < .55: q = rng.uniform(.3, .9) * w / 2; box('curt', x + rng.choice([-1, 1]) * (w / 2 - q / 2 - .05), depth - .035, z0 + h / 2, q, .008, h - .1)
    if not door: box('slab', x, -.06, z0 - .04, w + .22, .22, .06)
    box('slab', x, -.01, z0 + h + .03, w + .14, .05, .06)
def wallrow(m, z, holes):                                                                # wall of one storey with openings: [(x, w, z0, h)]
    xs = sorted(holes); x = 0
    for cx, w, a, h in xs: box(m, (x + cx - w / 2) / 2, .15, z + FH / 2, cx - w / 2 - x, .3, FH); box(m, cx, .15, z + a / 2, w, .3, a) if a > .02 else None; box(m, cx, .15, z + (a + h + FH) / 2, w, .3, FH - a - h); x = cx + w / 2
    box(m, (x + W) / 2, .15, z + FH / 2, W - x, .3, FH)
def balcony(x, z, w, rng, solid, sm, aw):
    box('slab', x, -.62, z + .02, w, 1.25, .16)
    if solid: box('para', x, -1.2, z + .50, w, .1, .93); box('slab', x, -1.2, z + .99, w + .05, .16, .05); [box('para', x + s * (w / 2 - .05), -.62, z + .52, .1, 1.2, .95) for s in (-1, 1)]
    else: box('rail', x, -1.2, z + 1.02, w, .05, .05); [box('rail', x - w / 2 + .06 + i * .115, -1.2, z + .55, .022, .022, .95) for i in range(int(w / .115))]
    if rng.random() < aw:                                                                # striped cloth that drops and comes out
        a = rng.choice(['awnR', 'awnR', 'awnR', 'awnC', 'awnG']); ww = w * rng.uniform(.5, .95); cx = x + rng.uniform(-1, 1) * (w - ww) / 2; k = max(4, int(ww / .2)); out = rng.uniform(.7, 1.15); dr = rng.uniform(.35, .9)
        for i in range(k):
            for j in range(6): box(a if i % 2 else 'awnW', cx - ww / 2 + (i + .5) * ww / k, -.08 - (j + .5) * out / 6, z + 2.62 - (j + .5) * dr / 6, ww / k, out / 6 + .01, dr / 6 + .03)
    if rng.random() < .22: box('dish', x + rng.uniform(-w / 3, w / 3), -1.32, z + 1.25, .62, .06, .58)
    for _ in range(rng.choice([0, 0, 1, 2, 3])): box(rng.choice(['cloth', 'shW', 'awnR', 'cloth']), x + rng.uniform(-w / 2.4, w / 2.4), -1.28 - rng.random() * .05, z + .66, rng.uniform(.3, .8), .02, rng.uniform(.4, .75))
    if rng.random() < .0: box(rng.choice(['cloth', 'shW', 'awnR']), x + rng.uniform(-w / 4, w / 4), -1.27, z + .72, rng.uniform(.5, 1.1), .03, .6)
    if rng.random() < .3: box('pot', x + rng.uniform(-w / 3, w / 3), -1.05, z + .85, .35, .3, .55)
    if rng.random() < .45: box('ac', x + rng.uniform(-w / 3, w / 3), -.1, z + rng.choice([.4, 2.35]), .8, .28, .55)
def build(layer):
    style = layer % 6; rng = random.Random(layer * 31 + 5)
    for f in range(NF):
        z = f * FH; holes = []
        for b in range(NB):
            x = (b + .5) * BW; bal = {0: b % 3 != 2, 1: b % 3 == 1, 2: False, 3: b in (1, 4), 4: b % 2 == 0, 5: b == 2}[style]; w = 1.36 if not bal else 1.5; h = 1.45 if not bal else 2.35; holes.append((x, w, .05 if bal else 1.0, h)); sh = {0: 'shR', 1: 'shO', 2: 'shW', 3: 'shW', 4: 'shG', 5: 'shB'}[style]; window(x, z, w, h, sh, rng, door=bal)
            if not bal and rng.random() < .30: ax, az = x + rng.choice([-1, 1]) * 1.15, z + rng.uniform(.5, 1.2); box('ac', ax, -.19, az, .78, .30, .54); box('pipe', ax - .12, -.345, az, .40, .012, .40); box('pipe', ax, -.16, az - .30, .7, .3, .03); box('pipe', ax + .3, -.03, (az + z + FH) / 2, .04, .05, z + FH - az)
            if style in (0, 3) and bal and rng.random() < .8: box('red', x + w / 2 + .32, -.03, z + 1.35, .42, .06, 2.5)
        wallrow({0: 'white', 1: 'pink', 2: 'white', 3: 'white', 4: 'grey', 5: 'ochre'}[style], z, holes)
        if style == 0:                                                                   # white four-storey blocks: long balconies with solid parapet
            for x, w in ((BW, 2 * BW - .3), (4 * BW, 2 * BW - .3)): balcony(x, z, w, rng, True, 'white', .12)
        elif style == 1: [balcony((b + .5) * BW, z, 2.9, rng, False, 'pink', .12) for b in (1, 4)]; box('cream', W / 2, -.03, z + FH - .12, W, .06, .2)
        elif style == 3: [balcony((b + .5) * BW, z, 2.9, rng, True, 'white', .10) for b in (1, 4)]
        elif style == 4: [balcony((b + .5) * BW, z, 3.0, rng, rng.random() < .5, 'slab', .10) for b in (0, 2, 4)]; box('slab', W / 2, -.02, z + .02, W, .05, .22)
        elif style == 5: balcony(2.5 * BW, z, 3.0, rng, False, 'ochre', .15); box('slab', W / 2, -.02, z + .02, W, .04, .16)
    if style == 2: [box('dark', x, -.03, H / 2, .75, .08, H) for x in (0, BW * 3)]; [box('slab', x, -.03, H / 2, .22, .1, H) for x in (BW * 1, BW * 2, BW * 4, BW * 5)]
    if style == 3: [box('red', x, -.05, H / 2, 1.5, .12, H) for x in (0, BW * 3)]
    if style == 5: [box('brownr', x, -.05, H / 2, .5, .12, H) for x in (0, BW * 2, BW * 4)]
    for m in list(boxes):                                                                # repeats: a copy on every side, so that shadows and overhangs meet at the seams
        boxes[m] = [(x + i * W, y, z + j * H, w, d, h) for x, y, z, w, d, h in boxes[m] for i in (-1, 0, 1) for j in (-1, 0, 1)]
    for zz in range(NF): box('slab', W / 2, -.012, zz * FH + .02, W * 3, .03, .18) if style in (0, 1, 2) else None
    flush()
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; t = w.node_tree; g = t.nodes.new('ShaderNodeTexCoord'); x = t.nodes.new('ShaderNodeSeparateXYZ'); c = t.nodes.new('ShaderNodeValToRGB'); mr = t.nodes.new('ShaderNodeMapRange'); mr.inputs[1].default_value = -1; t.links.new(g.outputs['Generated'], x.inputs[0]); t.links.new(x.outputs['Z'], mr.inputs[0]); t.links.new(mr.outputs[0], c.inputs[0]); e = c.color_ramp.elements; e[0].position, e[0].color = .47, (.20, .185, .165, 1); e[1].position, e[1].color = .56, (.80, .79, .775, 1); q = e.new(1.0); q.color = (1, .99, .965, 1); t.links.new(c.outputs[0], t.nodes['Background'].inputs['Color']); t.nodes['Background'].inputs['Strength'].default_value = 1.62
sun = bpy.data.lights.new('s', 'SUN')  # no sun in the bake: it is computed live, so the same picture serves day, golden hour and night
sun.energy = 0; so = bpy.data.objects.new('s', sun); sc.collection.objects.link(so); so.rotation_euler = (math.radians(48), 0, math.radians(-18)); keep = {so}
cam = bpy.data.cameras.new('c'); cam.type = 'ORTHO'; cam.ortho_scale = W; co = bpy.data.objects.new('c', cam); sc.collection.objects.link(co); co.location = (W / 2, -30, H / 2); co.rotation_euler = (math.pi / 2, 0, 0); sc.camera = co; keep.add(co); sc.render.pixel_aspect_x = 1; sc.render.pixel_aspect_y = (H / 704) / (W / 1024)
def emit(c): m = bpy.data.materials.new('e'); m.use_nodes = True; t = m.node_tree; e = t.nodes.new('ShaderNodeEmission'); e.inputs[0].default_value = (c, c, c, 1); t.links.new(e.outputs[0], t.nodes['Material Output'].inputs[0]); return m
ON, OFF = emit(1), emit(0)
for st in WHICH:
    build(st); sc.cycles.samples = 72; sc.render.filepath = f'{OUT}/facade{st:02d}.png'; bpy.ops.render.render(write_still=True)
    for o in sc.objects:                                                                 # where the glass is
        if o.type == 'MESH': o.data.materials[0] = ON if o.name.startswith('glass') else OFF
    sc.cycles.samples = 8; sc.render.filepath = f'{OUT}/glass{st:02d}.png'; bpy.ops.render.render(write_still=True)
    for o in list(sc.objects):
        if o not in keep: bpy.data.objects.remove(o, do_unlink=True)
