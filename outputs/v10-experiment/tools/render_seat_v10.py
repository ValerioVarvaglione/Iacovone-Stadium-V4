"""V10 experiment: low-resolution Blender render from a seat (or any pose) of a .blend, for the 'blender__' comparison images.
Env: IAC_BLEND (file), IAC_OUT (png), IAC_POSE = 'x,y,z,tx,ty,tz,fov' in THREE coordinates (three = (bx, bz, -by)), IAC_ENGINE=EEVEE|CYCLES, IAC_RES='960x600'.
Blender is run with a sun (winter-afternoon like the viewer's day), a sky world, AgX view transform. Urban context is hidden for speed (the seat view never shows more than a skyline)."""
import bpy, os, math
from mathutils import Vector
P = os.environ['IAC_BLEND']; OUT = os.environ['IAC_OUT']
x, y, z, tx, ty, tz, fov = [float(v) for v in os.environ.get('IAC_POSE', '-10.4,6.6,-53,-10.4,2,0,62').split(',')]
W, H = [int(v) for v in os.environ.get('IAC_RES', '960x600').split('x')]
bpy.ops.wm.open_mainfile(filepath=P)
b = lambda p: Vector((p[0], -p[2], p[1]))            # three -> blender
for o in bpy.data.objects:
    if o.type == 'MESH' and (o.name.startswith('URB_') or o.name.startswith('ENV_')): o.hide_render = True
    if o.type == 'MESH' and o.name in os.environ.get('IAC_HIDE', '').split(','): o.hide_render = True
sc = bpy.context.scene
def add_seats(width_scale):
    """Render-only stand-in for the viewer's instanced seats (seat-layout.js, spacing 0.9 m, speckle red/blue). width_scale widens the shell (the V10 viewer hook)."""
    import random
    random.seed(5); TIERS = [dict(code='L', rows=17, length=119, width=81, radius=12, rise=.39, startY=1.7, step=1.32, blue=.5), dict(code='U', rows=12, length=158, width=118, radius=18, rise=.52, startY=11.8, step=1.30, blue=.3)]
    verts = []; faces = []; cols = []
    def box(c, sx, sy, sz, yaw, col):
        ca, sa = math.cos(yaw), math.sin(yaw); base = len(verts)
        for dx in (-1, 1):
            for dy in (-1, 1):
                for dz in (0, 1):
                    lx, ly = dx * sx / 2, dy * sy / 2; verts.append((c[0] + lx * ca - ly * sa, c[1] + lx * sa + ly * ca, c[2] + dz * sz))
        for q in [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]: faces.append([base + i for i in q]); cols.append(col)
    for t in TIERS:
        for r in range(t['rows']):
            L = t['length'] + (2 * r + 1) * t['step']; Wd = t['width'] + (2 * r + 1) * t['step']; rad = t['radius'] + r * .13
            pts = []
            for cx, cz, st in [(L / 2 - rad, Wd / 2 - rad, 0), (-L / 2 + rad, Wd / 2 - rad, 90), (-L / 2 + rad, -Wd / 2 + rad, 180), (L / 2 - rad, -Wd / 2 + rad, 270)]:
                for i in range(11): a = math.radians(st + i * 9); pts.append((cx + rad * math.cos(a), cz + rad * math.sin(a)))
            floor = t['startY'] + r * t['rise'] + .2
            for e in range(len(pts)):
                (ax, az), (bx_, bz) = pts[e], pts[(e + 1) % len(pts)]; dist = math.hypot(bx_ - ax, bz - az); cnt = max(1, int(dist // .9))
                for i in range(cnt):
                    tt = (i + .5) / cnt; x = ax + (bx_ - ax) * tt; z = az + (bz - az) * tt
                    sec = ('north' if x > 0 else 'south') if abs(x) / (L / 2) > abs(z) / (Wd / 2) else ('east' if z > 0 else 'west')
                    aisle = (abs(x) < .68 or abs(abs(x) - 20) < .68 or abs(abs(x) - 40) < .68) if sec in ('west', 'east') else (abs(z) < .68 or abs(abs(z) - 15) < .68)
                    if aisle: continue
                    nx, nz = -(bz - az), bx_ - ax; nl = math.hypot(nx, nz); nx /= nl; nz /= nl
                    if nx * x + nz * z < 0: nx, nz = -nx, -nz
                    col = 1 if random.random() < t['blue'] else 0
                    yaw = math.atan2(-nz, nx)                  # blender: (bx, by) = (x, -z); the seat faces the pitch (-normal): back towards +normal
                    bxy = (x, -z)
                    # pan 0.46 deep toward the pitch, back 0.1 thick behind it
                    dirx, diry = nx, -nz                         # outward direction in blender
                    ang = math.atan2(diry, dirx)
                    box((bxy[0] - dirx * .0, bxy[1] - diry * .0, floor + .0), .46, .5 * width_scale, .44, ang, col)         # pedestal + pan
                    box((bxy[0] + dirx * .19, bxy[1] + diry * .19, floor + .44), .09, .5 * width_scale, .48, ang, col)       # back
    me = bpy.data.meshes.new('seats_render'); me.from_pydata(verts, [], faces); me.update()
    ob = bpy.data.objects.new('seats_render', me); sc.collection.objects.link(ob)
    red = bpy.data.materials.new('r'); red.diffuse_color = (.35, .02, .05, 1); blue = bpy.data.materials.new('b'); blue.diffuse_color = (.03, .10, .45, 1)
    for m_, c in ((red, (.38, .025, .06, 1)), (blue, (.04, .12, .5, 1))): m_.use_nodes = True; m_.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = c; m_.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = .45
    me.materials.append(red); me.materials.append(blue)
    me.polygons.foreach_set('material_index', cols)
    # the V9 row slabs are the far-LOD stand-in: hide them when real seats are drawn
    for o in bpy.data.objects:
        if '_ROW_' in o.name: o.hide_render = True
if os.environ.get('IAC_SEATS'): add_seats(float(os.environ['IAC_SEATS']))
for m_ in bpy.data.materials: m_.use_backface_culling = False if os.environ.get('IAC_NOCULL') else m_.use_backface_culling
cam = bpy.data.objects.new('cam_v10', bpy.data.cameras.new('cam_v10')); sc.collection.objects.link(cam); sc.camera = cam
cam.location = b((x, y, z)); d = b((tx, ty, tz)) - cam.location
cam.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
cam.data.sensor_fit = 'VERTICAL'; cam.data.angle_y = math.radians(fov); cam.data.clip_start = 0.1; cam.data.clip_end = 2000
sun = bpy.data.objects.new('sun_v10', bpy.data.lights.new('sun_v10', 'SUN')); sc.collection.objects.link(sun)
sun.data.energy = 3.2; sun.data.angle = math.radians(1.5); sun.rotation_euler = (math.radians(52), math.radians(8), math.radians(-35))
wd = bpy.data.worlds.new('w_v10'); wd.use_nodes = True; bg = wd.node_tree.nodes['Background']; bg.inputs['Color'].default_value = (0.42, 0.55, 0.78, 1); bg.inputs['Strength'].default_value = 1.1; sc.world = wd
sc.render.resolution_x, sc.render.resolution_y = W, H; sc.render.filepath = OUT; sc.render.image_settings.file_format = 'PNG'
sc.view_settings.view_transform = 'AgX'
eng = os.environ.get('IAC_ENGINE', 'EEVEE')
if eng == 'CYCLES':
    sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = int(os.environ.get('IAC_SAMPLES', '48')); sc.cycles.use_denoising = True
else:
    sc.render.engine = 'BLENDER_EEVEE_NEXT' if 'BLENDER_EEVEE_NEXT' in bpy.types.RenderSettings.bl_rna.properties['engine'].enum_items else 'BLENDER_EEVEE'
    try: sc.eevee.taa_render_samples = 32
    except Exception: pass
bpy.ops.render.render(write_still=True)
print('EXP rendered', OUT, sc.render.engine)
