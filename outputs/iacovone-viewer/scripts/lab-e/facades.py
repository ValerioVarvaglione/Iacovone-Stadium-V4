"""NX-3.4 · elevations of the buildings, modelled and rendered here (no photograph, no generated image): Blender -b --python scripts/lab-e/facades.py -- <out dir>
Each tile = 4 storeys × 6 bays (20.4 × 12.4 m), orthographic, repeats in both directions. Types read on photographs 1-5, 9: see docs/nx3-4/AMBIENTE.md"""
import bpy, sys, math, random
OUT = sys.argv[sys.argv.index('--') + 1]; BW, FH, NB, NF = 3.4, 3.1, 6, 4
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.samples = 96; sc.cycles.use_denoising = True; sc.view_settings.view_transform = 'Standard'; sc.render.resolution_x, sc.render.resolution_y = 1024, 704
try: p = bpy.context.preferences.addons['cycles'].preferences; p.compute_device_type = 'METAL'; p.get_devices(); [setattr(d, 'use', d.type == 'METAL') for d in p.devices]; sc.cycles.device = 'GPU'
except Exception as e: print(e)
def mat(n, col, rough=.85, noise=.12, scale=1.2, metal=0, streak=.0):
    m = bpy.data.materials.new(n); m.use_nodes = True; t = m.node_tree; b = t.nodes['Principled BSDF']; b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    tc = t.nodes.new('ShaderNodeTexCoord'); mp = t.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (scale * (.55 if streak else 1), scale, scale * (.13 if streak else 1)); no = t.nodes.new('ShaderNodeTexNoise'); no.inputs['Detail'].default_value = 8; t.links.new(tc.outputs['Object'], mp.inputs[0]); t.links.new(mp.outputs[0], no.inputs['Vector']); r = t.nodes.new('ShaderNodeMapRange'); r.inputs['From Min'].default_value = .3; r.inputs['From Max'].default_value = .7; r.inputs['To Min'].default_value = 1 - noise * 1.15; r.inputs['To Max'].default_value = 1 + noise * .5; t.links.new(no.outputs['Fac'], r.inputs['Value'])
    mx = t.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.blend_type = 'MULTIPLY'; mx.inputs['Factor'].default_value = 1; mx.inputs[6].default_value = (*col, 1); t.links.new(r.outputs[0], mx.inputs[7]); t.links.new(mx.outputs[2], b.inputs['Base Color']); return m
boxes = {}
def box(m, x, y, z, w, d, h): boxes.setdefault(m, []).append((x, y, z, w, d, h))       # x along the wall, y towards the viewer (negative = out), z up; centres
def flush():
    for m, L in boxes.items():
        V, F = [], []
        for x, y, z, w, d, h in L:
            n = len(V); V += [(x + a * w / 2, y + b * d / 2, z + c * h / 2) for a in (-1, 1) for b in (-1, 1) for c in (-1, 1)]; F += [tuple(n + i for i in f) for f in ((0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3))]
        me = bpy.data.meshes.new('m'); me.from_pydata(V, [], F); me.materials.append(MT[m]); sc.collection.objects.link(bpy.data.objects.new(m, me))
    boxes.clear()
MT = dict(white=mat('white', (.78, .765, .73), noise=.10, streak=1), cream=mat('cream', (.70, .63, .50), streak=1), pink=mat('pink', (.66, .455, .36), noise=.12, streak=1), ochre=mat('ochre', (.60, .40, .235), noise=.13, streak=1), grey=mat('grey', (.50, .49, .47), noise=.14, streak=1), dark=mat('dark', (.27, .26, .26), noise=.2, streak=1), red=mat('red', (.27, .055, .05), noise=.14, streak=1), brownr=mat('brownr', (.35, .245, .19), noise=.15, streak=1),
    slab=mat('slab', (.66, .645, .61), noise=.18), shB=mat('shB', (.27, .115, .065), .6), shG=mat('shG', (.40, .43, .40), .6), shW=mat('shW', (.68, .67, .63), .6), shO=mat('shO', (.43, .25, .13), .6), glass=mat('glass', (.045, .055, .065), .08, .3), room=mat('room', (.07, .065, .06)), frame=mat('frame', (.68, .67, .64), .5), rail=mat('rail', (.42, .42, .42), .5), awnR=mat('awnR', (.52, .15, .12), .8), awnC=mat('awnC', (.62, .56, .42), .8), awnG=mat('awnG', (.16, .30, .22), .8), ac=mat('ac', (.68, .68, .66), .5), cloth=mat('cloth', (.45, .47, .55)), pot=mat('pot', (.12, .20, .06)))
W, H = BW * NB, FH * NF
def window(x, z, w, h, sh, rng, depth=.24, door=False):
    z0 = z + (.05 if door else 1.0); box('room', x, .9, z0 + h / 2, w, .05, h); box('glass', x, depth - .02, z0 + h / 2, w - .06, .02, h - .06)
    for s in (-1, 1): box('frame', x + s * (w / 2 - .035), depth - .05, z0 + h / 2, .07, .05, h)
    box('frame', x, depth - .05, z0 + h / 2, .06, .05, h); box('frame', x, depth - .05, z0 + h - .035, w, .05, .07); k = rng.choice([0, .15, .25, .35, .5, .7, 1, 1])
    if k: hh = h * k; box(sh, x, depth - .09, z0 + h - hh / 2, w - .1, .03, hh); [box(sh, x, depth - .11, z0 + h - hh + j * .12 + .04, w - .1, .02, .045) for j in range(int(hh / .12))]
    if not door: box('slab', x, -.05, z0 - .04, w + .16, .18, .07)
def wallrow(m, z, holes):                                                                # wall of one storey with openings: [(x, w, z0, h)]
    xs = sorted(holes); x = 0
    for cx, w, a, h in xs: box(m, (x + cx - w / 2) / 2, .15, z + FH / 2, cx - w / 2 - x, .3, FH); box(m, cx, .15, z + a / 2, w, .3, a) if a > .02 else None; box(m, cx, .15, z + (a + h + FH) / 2, w, .3, FH - a - h); x = cx + w / 2
    box(m, (x + W) / 2, .15, z + FH / 2, W - x, .3, FH)
def balcony(x, z, w, rng, solid, sm, aw):
    box('slab', x, -.62, z + .02, w, 1.25, .16)
    if solid: box(sm, x, -1.2, z + .52, w, .1, .95); [box(sm, x + s * (w / 2 - .05), -.62, z + .52, .1, 1.2, .95) for s in (-1, 1)]
    else: box('rail', x, -1.2, z + 1.02, w, .05, .05); [box('rail', x - w / 2 + .06 + i * .115, -1.2, z + .55, .022, .022, .95) for i in range(int(w / .115))]
    if rng.random() < aw: a = rng.choice(['awnR', 'awnR', 'awnC', 'awnG']); ww = w * rng.uniform(.5, .95); [box(a, x + rng.uniform(-.05, .05), -.12 - j * .16, z + 2.62 - j * .11, ww, .19, .13) for j in range(7)]
    if rng.random() < .14: box(rng.choice(['cloth', 'shW', 'awnR']), x + rng.uniform(-w / 4, w / 4), -1.27, z + .72, rng.uniform(.5, 1.1), .03, .6)
    if rng.random() < .3: box('pot', x + rng.uniform(-w / 3, w / 3), -1.05, z + .85, .35, .3, .55)
    if rng.random() < .45: box('ac', x + rng.uniform(-w / 3, w / 3), -.1, z + rng.choice([.4, 2.35]), .8, .28, .55)
def build(style):
    rng = random.Random(style * 31 + 5)
    for f in range(NF):
        z = f * FH; holes = []
        for b in range(NB):
            x = (b + .5) * BW; bal = {0: b % 3 != 2, 1: b % 3 == 1, 2: False, 3: b in (1, 4), 4: b % 2 == 0, 5: b == 2}[style]; w = 1.36 if not bal else 1.5; h = 1.45 if not bal else 2.35; holes.append((x, w, .05 if bal else 1.0, h)); sh = {0: 'shB', 1: 'shO', 2: 'shW', 3: 'shW', 4: 'shG', 5: 'shB'}[style]; window(x, z, w, h, sh, rng, door=bal)
        wallrow({0: 'white', 1: 'pink', 2: 'white', 3: 'white', 4: 'grey', 5: 'ochre'}[style], z, holes)
        if style == 0:                                                                   # white four-storey blocks: long balconies with solid parapet
            for x, w in ((BW, 2 * BW - .3), (4 * BW, 2 * BW - .3)): balcony(x, z, w, rng, True, 'white', .38)
        elif style == 1: [balcony((b + .5) * BW, z, 2.9, rng, False, 'pink', .25) for b in (1, 4)]; box('cream', W / 2, -.03, z + FH - .12, W, .06, .2)
        elif style == 3: [balcony((b + .5) * BW, z, 2.9, rng, True, 'white', .2) for b in (1, 4)]
        elif style == 4: [balcony((b + .5) * BW, z, 3.0, rng, rng.random() < .5, 'slab', .2) for b in (0, 2, 4)]; box('slab', W / 2, -.02, z + .02, W, .05, .22)
        elif style == 5: balcony(2.5 * BW, z, 3.0, rng, False, 'ochre', .3); box('slab', W / 2, -.02, z + .02, W, .04, .16)
    if style == 2: [box('dark', x, -.03, H / 2, .75, .08, H) for x in (0, BW * 3)]; [box('slab', x, -.03, H / 2, .22, .1, H) for x in (BW * 1, BW * 2, BW * 4, BW * 5)]
    if style == 3: [box('red', x, -.05, H / 2, 1.5, .12, H) for x in (0, BW * 3)]
    if style == 5: [box('brownr', x, -.05, H / 2, .5, .12, H) for x in (0, BW * 2, BW * 4)]
    for m in list(boxes):                                                                # repeats: a copy on every side, so that shadows and overhangs meet at the seams
        boxes[m] = [(x + i * W, y, z + j * H, w, d, h) for x, y, z, w, d, h in boxes[m] for i in (-1, 0, 1) for j in (-1, 0, 1)]
    flush()
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs['Color'].default_value = (.92, .95, 1, 1); w.node_tree.nodes['Background'].inputs['Strength'].default_value = .86
sun = bpy.data.lights.new('s', 'SUN'); sun.energy = .5; sun.angle = .6; so = bpy.data.objects.new('s', sun); sc.collection.objects.link(so); so.rotation_euler = (math.radians(48), 0, math.radians(-18)); keep = {so}
cam = bpy.data.cameras.new('c'); cam.type = 'ORTHO'; cam.ortho_scale = W; co = bpy.data.objects.new('c', cam); sc.collection.objects.link(co); co.location = (W / 2, -30, H / 2); co.rotation_euler = (math.pi / 2, 0, 0); sc.camera = co; keep.add(co); sc.render.pixel_aspect_x = 1; sc.render.pixel_aspect_y = (H / 704) / (W / 1024)
for st in range(6):
    build(st); sc.render.filepath = f'{OUT}/facade{st}.png'; bpy.ops.render.render(write_still=True)
    for o in list(sc.objects):
        if o not in keep: bpy.data.objects.remove(o, do_unlink=True)
