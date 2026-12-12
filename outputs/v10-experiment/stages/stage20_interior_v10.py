"""Stage 20 (V10 experiment) — INTERIOR / seat-view sample. Runs on a COPY of the blend (IAC_BLEND, set by v10-experiment/build.sh), independent of every other V10 stage.
Touches ONLY interior objects; new objects are named V10I_*. Seat meshes, ids, sectors, rings, areas, FACADE_*, ROOF_V51_panels, ROOF_V51_ribs, ROOF_outer_fascia, STRUCT_outer_*, BASE_* are untouched.

Evidence classes (see docs/v10/exp/INTERIOR.md): OSS observed in the private references, VER verifiable rule (IFAB/FIGC), STI estimate, PLC placeholder.
 1. V10I_goal_*   goals: round posts/crossbar 12 cm, inner 7.32 x 2.44 m (VER, IFAB Law 1), outer edge of the posts flush with the goal line (VER); net depth 0.9 m top / 2.0 m ground, back stanchions (STI, from video 13 frame t007);
                  net = alpha-blended square-mesh tile (OSS: nets present in video 13). Replaces GOAL_* (archived in the copy).
 2. V10I_pitch_lines   all markings as 12 cm geometry (VER: IFAB Law 1; FIGC: same dimensions): outline, halfway, centre circle r 9.15 + spot, penalty areas 16.5 x 40.32, goal areas 5.5 x 18.32,
                       penalty spots (11 m) and arcs r 9.15, corner arcs r 1 m. The pitch atlas loses its baked lines and gets softer stripes (OSS video 13).
 3. V10I_corner_posts  thin black poles 1.5 m, no flag (OSS drone frame 36 s, 34-36 s). Replaces DETAIL_corner_flags.
 4. V10I_front_wall / V10I_apron   white concrete front wall (top 1.5 m over the pitch, STI 1.2-2.3) with a shadow gap at the base and a cap; ARCH_pitch_parapet (blue board) archived;
                                   blue synthetic apron between the pitch atlas and the wall (OSS video 13 t004/t007; state «13» chosen: the Lead can swap the material V10I_apron_blue).
 5. V10I_aisle_steps   white-grey concrete steps in the real seat gaps (aisleAt() of seat-layout.js: x = 0, ±20, ±40 on the long sides, z = 0, ±15 on the heads). No seat is moved.
 6. V10I_roof_underside  anthracite deck just below ROOF_V51_panels (OSS video 13: dark grey-blue, sRGB 25-50), V10I_back_screen dark band behind the truss roots.
 7. V10I_truss_*       trusses rebuilt (replaces TRUSS_V6_main/nodes/masts): 64 bays, root depth 4.5 m -> 1.4 m, curved lower chords, 10 panels, plus a dense secondary lattice between bays
                       (purlins + X braces in the roof plane, ties + K braces in the lower plane) and ring beams. STI from V10_INTERIOR_ANALYSIS.md (span 9-13 m, root 4.5 m, dense secondary lattice).
 8. V10I_lip_projectors  floodlight boxes on the inner lip every ≈5 m (OSS video 13 t007/t016).
Run via: outputs/v10-experiment/build.sh exp-int stage20_interior_v10"""
import bpy, bmesh, math, json, os, subprocess, sys
from mathutils import Vector

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..'))
P = os.environ.get('IAC_BLEND', ROOT + '/outputs/iacovone-v4-professional.blend')
TEX = ROOT + '/outputs/v10-experiment/tex'
subprocess.run(['python3', '-I', ROOT + '/outputs/v10-experiment/tools/make_textures_v10.py', TEX], check=True, stdout=subprocess.DEVNULL)
bpy.ops.wm.open_mainfile(filepath=P)
ARCH = bpy.data.collections['ARCHIVE_NOT_EXPORTED']
REPORT = {}

# ───────────────────────────── helpers ─────────────────────────────
def tpl(name): return bpy.data.objects[name]
def archive(name_or_prefix, prefix=False):
    n = 0
    for o in list(bpy.data.objects):
        if (o.name.startswith(name_or_prefix) if prefix else o.name == name_or_prefix):
            for c in list(o.users_collection): c.objects.unlink(o)
            ARCH.objects.link(o); o['archived'] = True; o['archive_reason'] = 'V10 interior experiment (stage20): replaced by V10I_* objects'; n += 1
    return n

def mat(name, color, rough=0.6, metal=0.0, emit=None, emit_k=0.0, double=False, alpha_tex=None, alpha=None, normal_tex=None, normal_k=1.0):
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputMaterial'); b = nt.nodes.new('ShaderNodeBsdfPrincipled'); nt.links.new(b.outputs['BSDF'], out.inputs['Surface'])
    b.inputs['Base Color'].default_value = (*color, 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    if emit: b.inputs['Emission Color'].default_value = (*emit, 1); b.inputs['Emission Strength'].default_value = emit_k
    if alpha_tex:
        t = nt.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(alpha_tex, check_existing=True); t.interpolation = 'Linear'; t.extension = 'REPEAT'
        nt.links.new(t.outputs['Color'], b.inputs['Base Color']); nt.links.new(t.outputs['Alpha'], b.inputs['Alpha'])
        try: m.surface_render_method = 'BLENDED'
        except Exception: pass
    if alpha is not None:
        b.inputs['Alpha'].default_value = alpha
        try: m.surface_render_method = 'BLENDED'
        except Exception: pass
    if normal_tex:
        t = nt.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(normal_tex, check_existing=True); t.image.colorspace_settings.name = 'Non-Color'; t.extension = 'REPEAT'
        nm = nt.nodes.new('ShaderNodeNormalMap'); nm.inputs['Strength'].default_value = normal_k
        nt.links.new(t.outputs['Color'], nm.inputs['Color']); nt.links.new(nm.outputs['Normal'], b.inputs['Normal'])
    m.use_backface_culling = not double
    m['v10_interior'] = True
    return m

class M:
    """Tiny mesh accumulator (vertices, faces with material index, optional UV per face corner)."""
    def __init__(s): s.v = []; s.f = []; s.mi = []; s.uv = []; s.vc = {}
    def vert(s, p, c=None):
        s.v.append((p[0], p[1], p[2]))
        if c is not None: s.vc[len(s.v) - 1] = c
        return len(s.v) - 1
    def face(s, idx, mi=0, uv=None): s.f.append(tuple(idx)); s.mi.append(mi); s.uv.append(uv)
    def quad(s, a, b, c, d, mi=0, uv=None, cols=None):
        cc = cols or (None,) * 4; s.face([s.vert(a, cc[0]), s.vert(b, cc[1]), s.vert(c, cc[2]), s.vert(d, cc[3])], mi, uv)
    def quad_dir(s, a, b, c, d, want, mi=0, uv=None, cols=None):
        a, b, c, d = Vector(a), Vector(b), Vector(c), Vector(d); n = (b - a).cross(d - a)
        if n.dot(want) < 0: a, b, c, d = a, d, c, b; uv = [uv[0], uv[3], uv[2], uv[1]] if uv else None; cols = [cols[0], cols[3], cols[2], cols[1]] if cols else None
        s.quad(a, b, c, d, mi, uv, cols)
    def tri_dir(s, a, b, c, want, mi=0):
        a, b, c = Vector(a), Vector(b), Vector(c)
        if (b - a).cross(c - a).dot(want) < 0: b, c = c, b
        s.face([s.vert(a), s.vert(b), s.vert(c)], mi)
    def beam(s, p0, p1, w, h=None, mi=0, up=Vector((0, 0, 1)), caps=False):
        """Square-section member p0->p1. Side faces only (ends are buried in nodes) unless caps. Winding is outward by construction."""
        p0, p1 = Vector(p0), Vector(p1); d = p1 - p0; L = d.length
        if L < 1e-5: return
        z = d / L; x = up.cross(z)
        if x.length < 1e-4: x = Vector((1, 0, 0)).cross(z)
        x.normalize(); y = z.cross(x); h = h or w
        ring = [(1, 1), (-1, 1), (-1, -1), (1, -1)]
        r0 = [s.vert(p0 + x * a * w / 2 + y * b * h / 2) for a, b in ring]; r1 = [s.vert(p1 + x * a * w / 2 + y * b * h / 2) for a, b in ring]
        for i in range(4): s.face([r0[i], r0[(i + 1) % 4], r1[(i + 1) % 4], r1[i]], mi)
        if caps: s.face([r0[3], r0[2], r0[1], r0[0]], mi); s.face(r1, mi)
    def tube(s, p0, p1, r, n=8, mi=0, caps=True):
        p0, p1 = Vector(p0), Vector(p1); d = p1 - p0; L = d.length
        z = d / L; x = Vector((0, 0, 1)).cross(z)
        if x.length < 1e-4: x = Vector((1, 0, 0))
        x.normalize(); y = z.cross(x)
        r0 = [s.vert(p0 + (x * math.cos(2 * math.pi * k / n) + y * math.sin(2 * math.pi * k / n)) * r) for k in range(n)]
        r1 = [s.vert(p1 + (x * math.cos(2 * math.pi * k / n) + y * math.sin(2 * math.pi * k / n)) * r) for k in range(n)]
        for k in range(n): s.face([r0[k], r0[(k + 1) % n], r1[(k + 1) % n], r1[k]], mi)
        if caps: s.face(list(reversed(r0)), mi); s.face(r1, mi)
    def box(s, c, sx, sy, sz, mi=0, bottom=True):
        c = Vector(c); X, Y, Z = sx / 2, sy / 2, sz / 2
        v = {(a, b, d): s.vert(c + Vector((a * X, b * Y, d * Z))) for a in (-1, 1) for b in (-1, 1) for d in (-1, 1)}
        for q in [((1, -1, -1), (1, 1, -1), (1, 1, 1), (1, -1, 1)), ((-1, 1, -1), (-1, -1, -1), (-1, -1, 1), (-1, 1, 1)), ((1, 1, -1), (-1, 1, -1), (-1, 1, 1), (1, 1, 1)),
                  ((-1, -1, -1), (1, -1, -1), (1, -1, 1), (-1, -1, 1)), ((-1, -1, 1), (1, -1, 1), (1, 1, 1), (-1, 1, 1))] + ([((-1, 1, -1), (1, 1, -1), (1, -1, -1), (-1, -1, -1))] if bottom else []):
            s.face([v[k] for k in q], mi)
    def build(s, name, mats, group, template, smooth=False, props=None):
        me = bpy.data.meshes.new(name); me.from_pydata(s.v, [], s.f); me.update()
        for m in mats: me.materials.append(m)
        me.polygons.foreach_set('material_index', s.mi); me.polygons.foreach_set('use_smooth', [smooth] * len(s.f))
        if any(u for u in s.uv):
            uvl = me.uv_layers.new(name='UVMap')
            for p, u in zip(me.polygons, s.uv):
                for k, li in enumerate(p.loop_indices): uvl.data[li].uv = u[k] if u else (0, 0)
        if s.vc:
            ca = me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT')
            for i in range(len(s.v)): c = s.vc.get(i, (1, 1, 1)); ca.data[i].color = (c[0], c[1], c[2], 1.0)
            me.color_attributes.active_color = ca; me.color_attributes.render_color_index = list(me.color_attributes.keys()).index('Col')
        ob = bpy.data.objects.new(name, me)
        for c in tpl(template).users_collection: c.objects.link(ob)
        ob['v6_group'] = group
        ob['v10_interior'] = True
        for k, v in (props or {}).items(): ob[k] = v
        REPORT[name] = {'tris': sum(len(f) - 2 for f in s.f), 'faces': len(s.f)}
        return ob

# stadium ring geometry (copied from stage7_roof_trusses.py: same dims() so trusses/roof/deck stay concentric)
def dims(a): return a - 19.0 - (a - 58.5) / 12.0, 12.0 + (a - 58.5) * 0.278
def loop(a, z, n=12):
    b, r = dims(a); pts = []
    for ci, (sx, sy) in enumerate([(1, 1), (-1, 1), (-1, -1), (1, -1)]):
        cx, cy = sx * (a - r), sy * (b - r)
        for k in range(n + 1):
            t = math.radians(90 * ci + 90 * k / n); pts.append(Vector((cx + r * math.cos(t), cy + r * math.sin(t), z)))
    return pts
def perimeter_samples(a, count):
    pts = loop(a, 0.0, 24); poly = [Vector((a, 0, 0))] + pts + [Vector((a, 0, 0))]
    seg = [(poly[i + 1] - poly[i]) for i in range(len(poly) - 1)]; total = sum(s.length for s in seg); out = []
    for k in range(count):
        s = total * (k + 0.5) / count; acc = 0.0
        for i, d in enumerate(seg):
            if acc + d.length >= s or i == len(seg) - 1:
                t = d.normalized(); p = poly[i] + t * (s - acc); out.append((p, t, Vector((t.y, -t.x, 0)))); break
            acc += d.length
    return out
def ring_length(a): pts = loop(a, 0, 24); return sum((pts[(i + 1) % len(pts)] - pts[i]).length for i in range(len(pts)))
def roof_bottom(a): return 24.87 + (95.0 - a) * 0.2949          # underside of ROOF_V51_panels (measured: 24.87 m at a = 95, 30.65 m at a = 75.4)

# ───────────────────────────── materials ─────────────────────────────
M_WHITE = mat('V10I_goal_white', (0.82, 0.83, 0.80), 0.42, 0.0)
M_NET = mat('V10I_goal_net', (0.9, 0.9, 0.9), 0.9, 0.0, double=True, alpha_tex=TEX + '/goal_net.png')
M_LINE = mat('V10I_line_paint', (0.74, 0.75, 0.71), 0.85, 0.0)
M_BLACK = mat('V10I_pole_black', (0.015, 0.015, 0.015), 0.5, 0.0)
M_WALL = mat('V10I_wall_concrete', (0.64, 0.65, 0.66), 0.88, 0.0)            # R2: cooler light-grey concrete (OSS video 13 t007/t013: sRGB ~166,166,171, no yellow cast)
M_WALL_DARK = mat('V10I_wall_shadow', (0.12, 0.12, 0.12), 0.9, 0.0)
M_APRON = mat('V10I_apron_blue', (0.006, 0.085, 0.48), 0.86, 0.0)            # R2: OSS video 13 t022: sRGB ~(32,93,190) -> linear (0.014,0.11,0.51), slightly darker for the shaded surface
M_STEP = mat('V10I_aisle_concrete', (0.50, 0.50, 0.48), 0.9, 0.0)
M_UNDER = mat('V10I_roof_underside', (0.085, 0.092, 0.105), 0.7, 0.15, double=True, normal_tex=TEX + '/roof_under_normal.png', normal_k=0.8)      # R2: lifted from 0.05 (QA: roof interior too dark; OSS video 13 ceiling sRGB 31-60), trapezoidal-sheet normal map
M_STEEL = mat('V10I_truss_steel', (0.12, 0.125, 0.135), 0.5, 0.35)
M_STEEL2 = mat('V10I_truss_secondary', (0.17, 0.175, 0.185), 0.52, 0.3)
M_SCREEN = mat('V10I_back_screen', (0.03, 0.033, 0.038), 0.85, 0.1)
M_PROJ = mat('V10I_projector_body', (0.16, 0.17, 0.18), 0.5, 0.6)
M_GLASS = mat('V10I_glass', (0.72, 0.86, 0.9), 0.05, 0.0, double=True, alpha=0.16)
M_RAIL = mat('V10I_rail_steel', (0.55, 0.57, 0.6), 0.35, 0.8)
M_PAD = mat('V10I_tech_pad', (0.70, 0.71, 0.72), 0.9, 0.0)
M_BRED = mat('V10I_bench_red', (0.42, 0.015, 0.05), 0.45, 0.0)
M_LENS = mat('V10I_projector_lens', (0.85, 0.88, 0.9), 0.2, 0.0, emit=(0.9, 0.93, 1.0), emit_k=0.6)

# ───────────────────────────── 1. goals ─────────────────────────────
archive('GOAL_', prefix=True)
PITCH_Z = 0.09                                           # PITCH_base top (measured)
def goal(sign):
    g = M(); n = M()
    pw = 0.12; r = pw / 2; yo = 3.66 + r; zb = 2.44 + r      # post centres, crossbar centre
    X0 = 52.5 * sign; D = lambda d: X0 + sign * d            # outward depth d -> x
    for sy in (-1, 1):
        g.tube((X0, sy * yo, PITCH_Z - 0.05), (X0, sy * yo, zb + r), r, 12)                              # posts
    g.tube((X0, -yo - r, zb), (X0, yo + r, zb), r, 12)                                                    # crossbar
    DT, DG, rs = 0.9, 2.0, 0.025
    for sy in (-1, 1):
        y = sy * yo
        g.tube((X0, y, zb - r), (D(DT), y, 2.44), rs * 1.6, 6)                                              # top side bars
        g.tube((D(DT), y, 2.44), (D(DG), y, PITCH_Z + 0.03), rs * 1.6, 6)                                   # back stanchions (inclined)
        g.tube((X0, y, PITCH_Z + 0.03), (D(DG), y, PITCH_Z + 0.03), rs * 1.6, 6)                            # ground bars
    g.tube((D(DT), -yo, 2.44), (D(DT), yo, 2.44), rs * 1.3, 6)                                            # top rear bar
    g.tube((D(DG), -yo, PITCH_Z + 0.03), (D(DG), yo, PITCH_Z + 0.03), rs * 1.3, 6)                        # ground rear bar
    # net panels (UV in metres / cell, cell = 0.30 m for a 2 x 2 tile -> 0.15 m mesh)
    cell = 0.60
    def panel(pts, want):
        a, b, c, d = [Vector(p) for p in pts]
        n.quad_dir(a, b, c, d, want, 0, [((a - a).length, 0), ((b - a).length / cell, 0), ((c - a).length / cell, (d - a).length / cell), (0, (d - a).length / cell)])
    yi = 3.66; zt = 2.44; z0 = PITCH_Z + 0.03
    panel([(D(0), -yi, zt), (D(0), yi, zt), (D(DT), yi, zt), (D(DT), -yi, zt)], Vector((0, 0, 1)))        # roof of the net
    panel([(D(DT), -yi, zt), (D(DT), yi, zt), (D(DG), yi, z0), (D(DG), -yi, z0)], Vector((sign, 0, 0)))   # back
    for sy in (-1, 1):                                                                                        # sides (trapezoids)
        panel([(D(0), sy * yi, z0), (D(0), sy * yi, zt), (D(DT), sy * yi, zt), (D(DG), sy * yi, z0)], Vector((0, sy, 0)))
    return g, n
gg = M(); nn = M()
for s_ in (1, -1):
    g, n = goal(s_)
    for src, dst in ((g, gg), (n, nn)):
        base = len(dst.v); dst.v += src.v; dst.f += [tuple(i + base for i in f) for f in src.f]; dst.mi += src.mi; dst.uv += src.uv
gg.build('V10I_goal_frames', [M_WHITE], 'pitch', 'PITCH_base', smooth=True, props={'evidence': 'VER IFAB Law 1 (12 cm posts, 7.32 x 2.44 m); OSS video 13 (white frames, nets); depths STI'})
nn.build('V10I_goal_nets', [M_NET], 'pitch', 'PITCH_base', props={'evidence': 'OSS video 13 t007; net depth 0.9 m top / 2.0 m ground STI'})

# ───────────────────────────── 3. corner posts ─────────────────────────────
archive('DETAIL_corner_flags')
cp = M()
for sx in (-1, 1):
    for sy in (-1, 1):
        base = Vector((52.5 * sx, 34.0 * sy, PITCH_Z)); lean = Vector((-sx, -sy, 0)).normalized() * 0.12      # leans slightly towards the pitch
        cp.tube(base, base + lean + Vector((0, 0, 1.55)), 0.0125, 8)
cp.build('V10I_corner_posts', [M_BLACK], 'pitch', 'PITCH_base', smooth=True, props={'evidence': 'OSS drone 34-36 s: thin black pole, no flag; 1.5 m minimum (VER IFAB Law 1)'})

# ───────────────────────────── 2. pitch lines ─────────────────────────────
LW = 0.12; LZ = PITCH_Z + 0.03
lines = M()
def strip(p0, p1, w=LW, ext=True):
    p0 = Vector((p0[0], p0[1], 0)); p1 = Vector((p1[0], p1[1], 0)); d = (p1 - p0).normalized(); nrm = Vector((-d.y, d.x, 0)) * w / 2
    if ext: p0 = p0 - d * w / 2; p1 = p1 + d * w / 2
    lines.quad_dir(p0 - nrm + Vector((0, 0, LZ)), p1 - nrm + Vector((0, 0, LZ)), p1 + nrm + Vector((0, 0, LZ)), p0 + nrm + Vector((0, 0, LZ)), Vector((0, 0, 1)))
def arc(cx, cy, rad, a0, a1, segs=48, w=LW):
    pts = [(cx + rad * math.cos(a0 + (a1 - a0) * k / segs), cy + rad * math.sin(a0 + (a1 - a0) * k / segs)) for k in range(segs + 1)]
    for k in range(segs):
        (x0, y0), (x1, y1) = pts[k], pts[k + 1]
        p0 = Vector((x0, y0, 0)); p1 = Vector((x1, y1, 0)); c = Vector((cx, cy, 0)); n0 = (p0 - c).normalized() * w / 2; n1 = (p1 - c).normalized() * w / 2
        lines.quad_dir(p0 - n0 + Vector((0, 0, LZ)), p1 - n1 + Vector((0, 0, LZ)), p1 + n1 + Vector((0, 0, LZ)), p0 + n0 + Vector((0, 0, LZ)), Vector((0, 0, 1)))
def disc(cx, cy, rad, segs=16):
    c = lines.vert((cx, cy, LZ)); ring = [lines.vert((cx + rad * math.cos(2 * math.pi * k / segs), cy + rad * math.sin(2 * math.pi * k / segs), LZ)) for k in range(segs)]
    for k in range(segs): lines.face([c, ring[k], ring[(k + 1) % segs]], 0)
    # orientation: counter-clockwise seen from +z -> normal up
HL, HW = 52.5, 34.0
for sy in (-1, 1): strip((-HL, sy * (HW - LW / 2)), (HL, sy * (HW - LW / 2)), ext=False)                       # touchlines (12 cm inside the boundary: the lines belong to the area they enclose)
for sx in (-1, 1): strip((sx * (HL - LW / 2), -HW + LW), (sx * (HL - LW / 2), HW - LW), ext=False)               # goal lines
strip((0, -HW + LW), (0, HW - LW), ext=False)                                                                    # halfway line
arc(0, 0, 9.15 - LW / 2, 0, 2 * math.pi, 96); disc(0, 0, 0.11, 20)                                              # centre circle (radius to the OUTER edge 9.15) + spot Ø 22 cm
for s_ in (-1, 1):
    gx = s_ * HL
    for w_, d_ in ((20.16, 16.5), (9.16, 5.5)):                                                                  # penalty area 40.32 x 16.5, goal area 18.32 x 5.5 (outer edges on the nominal distances)
        xi = gx - s_ * (d_ - LW / 2)
        strip((xi, -w_ + LW / 2), (xi, w_ - LW / 2))
        for sy in (-1, 1): strip((gx - s_ * LW, sy * (w_ - LW / 2)), (xi, sy * (w_ - LW / 2)), ext=False)
    sp = gx - s_ * 11.0; disc(sp, 0, 0.11, 20)                                                                   # penalty spot
    # penalty arc: r 9.15 about the spot, only outside the penalty area
    xa = gx - s_ * 16.5; ang = math.acos(min(1.0, abs((xa - sp) / 9.15)))
    if s_ == 1: arc(sp, 0, 9.15 - LW / 2, math.pi - ang, math.pi + ang, 40)                                      # arc opens towards the centre of the pitch
    else: arc(sp, 0, 9.15 - LW / 2, -ang, ang, 40)
    for sy in (-1, 1):                                                                                           # corner arcs r 1 m (quarter circle inside the pitch)
        cx_, cy_ = gx, sy * HW
        quarter = {(1, 1): (math.pi, 1.5 * math.pi), (1, -1): (0.5 * math.pi, math.pi), (-1, 1): (1.5 * math.pi, 2 * math.pi), (-1, -1): (0, 0.5 * math.pi)}[(s_, sy)]
        arc(cx_, cy_, 1.0 - LW / 2, quarter[0], quarter[1], 12)
lines.build('V10I_pitch_lines', [M_LINE], 'pitch', 'PITCH_base', props={'evidence': 'VER IFAB Law 1 / FIGC: line width <= 12 cm, areas 16.5 x 40.32 / 5.5 x 18.32, circle 9.15, spot 11 m, corner arc 1 m'})

# the baked markings leave the atlas: swap the colour image of V7_pitch (same material name: the viewer patches it by name)
pm = bpy.data.materials['V7_pitch']
for nd in pm.node_tree.nodes:
    if nd.type == 'TEX_IMAGE' and nd.image and 'pitch_color' in nd.image.name:
        old = nd.image; im = bpy.data.images.load(TEX + '/pitch_color.jpg', check_existing=False); im.colorspace_settings.name = 'sRGB'; im.name = 'pitch_color_v10'; nd.image = im
        REPORT['pitch_atlas'] = 'replaced ' + old.name

# ───────────────────────────── 4. front wall, apron ─────────────────────────────
rake = tpl('ARCH_lower_rake'); W_ = rake.matrix_world
ring_pts = sorted({(round((W_ @ v.co).x, 3), round((W_ @ v.co).y, 3)) for v in rake.data.vertices if abs((W_ @ v.co).z - 1.0) < 0.02}, key=lambda p: math.atan2(p[1], p[0]))
ring = [Vector((x, y, 0)) for x, y in ring_pts]; NR = len(ring)
def ring_normal(i):                                                  # outward (away from the pitch) normal of the closed ring at vertex i
    t = ring[(i + 1) % NR] - ring[(i - 1) % NR]; return Vector((t.y, -t.x, 0)).normalized()
WALL_TOP = PITCH_Z + 1.20; WOFF = 0.06; WT = 0.16            # R2: 1.2 m (was 1.5): OSS video 13 t007 the wall reaches the chest of the people near the goal; STI 1.0-1.3 m                      # wall plane sits 6 cm in front of the rake edge, 16 cm thick
# R3: the technical areas are on the WEST side (OSS footage 13, first ~6 s: the dugouts stand in front of the red-seat stand opposite the TARANTO stand, the camera then pans 180° to the east stand). BENCH_Y_SIGN = +1 -> blender y > 0 (three z < 0). The player tunnel stays east (side not documented).
BENCH_Y_SIGN = 1                     # +1: bench side is blender y > 0 (west); -1 would be the old east side
def in_gap(p):
    if p.y < 0 and abs(p.x) < 3.0: return True                       # player tunnel (DETAIL_player_tunnel)
    if p.y * BENCH_Y_SIGN > 0 and 15.9 < abs(p.x) < 24.1 and abs(p.y) > 38: return True        # technical-area benches (R3: WEST side, blender y > 0)
    return False
wall = M(); wcap = M(); gap_strip = M()
for i in range(NR):
    j = (i + 1) % NR; p0 = ring[i] - ring_normal(i) * WOFF; p1 = ring[j] - ring_normal(j) * WOFF
    if in_gap((p0 + p1) / 2): continue
    n0, n1 = ring_normal(i), ring_normal(j); nm = (n0 + n1).normalized()
    inn0 = p0 - n0 * 0.0; inn1 = p1 - n1 * 0.0; bk0 = p0 + n0 * WT; bk1 = p1 + n1 * WT
    Z = lambda p, z: Vector((p.x, p.y, z))
    wall.quad_dir(Z(inn0, PITCH_Z + 0.14), Z(inn1, PITCH_Z + 0.14), Z(inn1, WALL_TOP), Z(inn0, WALL_TOP), -nm, 0)           # front face (towards the pitch)
    gap_strip.quad_dir(Z(inn0 - n0 * 0.02, PITCH_Z), Z(inn1 - n1 * 0.02, PITCH_Z), Z(inn1 - n1 * 0.02, PITCH_Z + 0.14), Z(inn0 - n0 * 0.02, PITCH_Z + 0.14), -nm, 0)      # shadow gap at the base
    wcap.quad_dir(Z(inn0 - n0 * 0.03, WALL_TOP + 0.05), Z(inn1 - n1 * 0.03, WALL_TOP + 0.05), Z(bk1, WALL_TOP + 0.05), Z(bk0, WALL_TOP + 0.05), Vector((0, 0, 1)), 0)  # top
    wcap.quad_dir(Z(inn0 - n0 * 0.03, WALL_TOP), Z(inn1 - n1 * 0.03, WALL_TOP), Z(inn1 - n1 * 0.03, WALL_TOP + 0.05), Z(inn0 - n0 * 0.03, WALL_TOP + 0.05), -nm, 0)          # cap lip
    wcap.quad_dir(Z(bk0, WALL_TOP), Z(bk1, WALL_TOP), Z(bk1, WALL_TOP + 0.05), Z(bk0, WALL_TOP + 0.05), nm, 0)                                                          # back lip
for src in (wcap,):
    base = len(wall.v); wall.v += src.v; wall.f += [tuple(i + base for i in f) for f in src.f]; wall.mi += src.mi; wall.uv += src.uv
wall.build('V10I_front_wall', [M_WALL], 'pitch', 'ARCH_pitch_parapet', props={'evidence': 'OSS video 13 t007/t004: white-grey concrete wall; height 1.5 m STI (range 1.2-2.3)'})
gap_strip.build('V10I_front_wall_shadow', [M_WALL_DARK], 'pitch', 'ARCH_pitch_parapet')
# R2: glass balustrade on the wall (OSS photo 8 left, video 13 t022: clear glass panels with slim posts and a steel top rail above the low concrete wall)
gl = M(); GH = 0.95
for i in range(NR):
    j = (i + 1) % NR; p0 = ring[i] - ring_normal(i) * WOFF; p1 = ring[j] - ring_normal(j) * WOFF
    if in_gap((p0 + p1) / 2): continue
    n0, n1 = ring_normal(i), ring_normal(j); nm = (n0 + n1).normalized(); q0 = p0 + n0 * 0.10; q1 = p1 + n1 * 0.10; z0 = WALL_TOP + 0.05
    Zq = lambda p, z: Vector((p.x, p.y, z))
    gl.quad_dir(Zq(q0, z0), Zq(q1, z0), Zq(q1, z0 + GH), Zq(q0, z0 + GH), -nm, 0)
    gl.beam(Zq(q0, z0 + GH), Zq(q1, z0 + GH), 0.05, 0.05, 1)                                                   # top rail
    gl.beam(Zq(q0, z0), Zq(q0, z0 + GH), 0.05, 0.05, 1)                                                        # post
gl.build('V10I_glass_rail', [M_GLASS, M_RAIL], 'pitch', 'ARCH_pitch_parapet', props={'evidence': 'OSS photo 8 / video 13 t022: glass balustrade on the pitch-side wall; height 0.95 m STI'})
archive('ARCH_pitch_parapet')
# apron: ring between the pitch atlas edge (|x| 55, |y| 36.5) and the wall, a short bevel then flat
apron = M(); AZ = 0.215                                                                       # FOUND_podium_slab top is 0.2
def box_ring(hx, hy, rad, z):                                                                 # rounded rectangle ring as a list of points, ccw, matching `ring` ordering by angle
    pts = []
    for cx, cy, a0 in [(hx - rad, hy - rad, 0), (-hx + rad, hy - rad, 90), (-hx + rad, -hy + rad, 180), (hx - rad, -hy + rad, 270)]:
        for k in range(7): t = math.radians(a0 + 90 * k / 6); pts.append(Vector((cx + rad * math.cos(t), cy + rad * math.sin(t), z)))
    return pts
inner = [Vector((x, y, AZ)) for x, y in [(-55, -36.5), (55, -36.5), (55, 36.5), (-55, 36.5)]]
outer = [r_ - ring_normal(i) * (WOFF + 0.02) for i, r_ in enumerate(ring)]
# annulus between the rectangle |x|<=55,|y|<=36.5 and `outer`, swept by rays from the centre (star-shaped); the four rectangle corner angles are inserted so the inner edge follows the rectangle exactly
def ray_rect(angle, hx=55.0, hy=36.5):
    c, s = math.cos(angle), math.sin(angle); t = min(hx / abs(c) if abs(c) > 1e-9 else 1e9, hy / abs(s) if abs(s) > 1e-9 else 1e9); return Vector((c * t, s * t, 0))
def ray_poly(angle):                                                                          # intersection of the ray with the closed polygon `outer`
    d = Vector((math.cos(angle), math.sin(angle), 0)); best = None
    for i in range(NR):
        p, q = outer[i], outer[(i + 1) % NR]; e = q - p; den = d.x * e.y - d.y * e.x
        if abs(den) < 1e-9: continue
        t = (p.x * e.y - p.y * e.x) / den; u = (p.x * d.y - p.y * d.x) / den
        if t > 0 and -1e-6 <= u <= 1 + 1e-6 and (best is None or t < best): best = t
    return d * best
cang = [math.atan2(36.5, 55), math.pi - math.atan2(36.5, 55), math.pi + math.atan2(36.5, 55), 2 * math.pi - math.atan2(36.5, 55)]
angles = sorted({math.atan2(o.y, o.x) % (2 * math.pi) for o in outer} | set(cang))
for k in range(len(angles)):
    a0, a1 = angles[k], angles[(k + 1) % len(angles)] + (2 * math.pi if k == len(angles) - 1 else 0)
    i0, i1 = ray_rect(a0), ray_rect(a1); o0, o1 = ray_poly(a0), ray_poly(a1)
    m0 = i0 + (o0 - i0).normalized() * 0.25; m1 = i1 + (o1 - i1).normalized() * 0.25
    apron.quad_dir((i0.x, i0.y, PITCH_Z + 0.005), (i1.x, i1.y, PITCH_Z + 0.005), (m1.x, m1.y, AZ), (m0.x, m0.y, AZ), Vector((0, 0, 1)), 0)        # bevel
    apron.quad_dir((m0.x, m0.y, AZ), (m1.x, m1.y, AZ), (o1.x, o1.y, AZ), (o0.x, o0.y, AZ), Vector((0, 0, 1)), 0)
apron.build('V10I_apron', [M_APRON], 'pitch', 'PITCH_base', props={'evidence': 'OSS video 13 t004/t007: blue synthetic apron; colour/state is a Lead decision (14 shows sand)'})


# ───────────────────────────── 4b. technical areas (R2) ─────────────────────────────
# OSS video 13 t022 / t004 / t019: long bench under a curved translucent hood with a red top beam, black bucket seats with red inner panel on a single pedestal, white concrete pad, blue synthetic strip in front.
# Dimensions STI (seat pitch 0.66 m, 12 seats; hood height 2.3-2.6 m). The two benches keep the footprints of the old PITCH_bench_* (x = +-20, blender y < 0).
archive('PITCH_bench_', prefix=True)
def ring_y_at(x):                                                                       # blender y of the wall plane at x on the bench side (R3: y > 0 = west)
    for i in range(NR):
        a, b = ring[i], ring[(i + 1) % NR]
        if a.y * BENCH_Y_SIGN > 0 and b.y * BENCH_Y_SIGN > 0 and (a.x - x) * (b.x - x) <= 0 and abs(a.x - b.x) > 1e-6: return a.y + (b.y - a.y) * (x - a.x) / (b.x - a.x)
    return 39.5 * BENCH_Y_SIGN
bn = M(); NS = 12; SP = 0.66; LEN = NS * SP
for cxb in (-20.0, 20.0):
    yb = ring_y_at(cxb) - BENCH_Y_SIGN * (WOFF + 0.02); BZ = AZ; SGB = -BENCH_Y_SIGN                  # d = 0 at the (cut) wall plane, towards the pitch = SGB * y (+y on the old east side)
    P_ = lambda lx, d, z: Vector((cxb + lx, yb + SGB * d, z))
    bn.box(P_(0, 1.55, BZ + 0.035), LEN + 1.6, 3.1, 0.07, 0, bottom=False)                                 # white concrete pad
    prof = [(0.05, 0.30), (0.05, 1.25), (0.14, 1.95), (0.50, 2.38), (1.05, 2.56), (1.62, 2.50), (2.12, 2.28)]     # hood profile (d, z): curved back, shallow canopy
    for k in range(len(prof) - 1):
        (d0, z0), (d1, z1) = prof[k], prof[k + 1]
        bn.quad_dir(P_(-LEN / 2 - 0.2, d0, BZ + z0), P_(LEN / 2 + 0.2, d0, BZ + z0), P_(LEN / 2 + 0.2, d1, BZ + z1), P_(-LEN / 2 - 0.2, d1, BZ + z1), Vector((0, SGB, 0)), 1)
    for rx in [-LEN / 2 - 0.2 + k * (LEN + 0.4) / 4 for k in range(5)]:                                    # hood ribs
        for k in range(len(prof) - 1):
            (d0, z0), (d1, z1) = prof[k], prof[k + 1]; bn.beam(P_(rx, d0, BZ + z0), P_(rx, d1, BZ + z1), 0.05, 0.05, 2)
    bn.box(P_(0, 2.12, BZ + 2.18), LEN + 0.4, 0.12, 0.30, 3, bottom=False)                               # red front beam
    for k in range(NS):                                                                                  # seats
        lx = -LEN / 2 + SP * (k + 0.5)
        bn.box(P_(lx, 0.54, BZ + 0.70), 0.50, 0.09, 0.62, 2)                                              # black backrest shell
        bn.box(P_(lx, 0.585, BZ + 0.74), 0.38, 0.012, 0.44, 3, bottom=False)                              # red insert on the front face
        bn.box(P_(lx, 0.80, BZ + 0.43), 0.50, 0.44, 0.07, 2)                                              # black seat shell
        bn.box(P_(lx, 0.82, BZ + 0.472), 0.38, 0.32, 0.014, 3, bottom=False)                              # red cushion
        bn.box(P_(lx, 0.72, BZ + 0.22), 0.09, 0.09, 0.38, 2)                                              # pedestal
        bn.box(P_(lx, 0.72, BZ + 0.015), 0.34, 0.30, 0.03, 2)                                             # foot plate
bn.build('V10I_bench', [M_PAD, M_GLASS, M_BLACK, M_BRED], 'pitch', 'PITCH_base', props={'evidence': 'OSS video 13 t022/t004/t019: technical-area bench (hood, red beam, black/red seats); sizes and seat count STI'})

# ───────────────────────────── 5. aisle steps ─────────────────────────────
TIERS = [dict(code='L', rows=17, length=119, width=81, rise=.39, startY=1.7, step=1.32), dict(code='U', rows=12, length=158, width=118, rise=.52, startY=11.8, step=1.30)]
st = M(); AW = 1.22
for t in TIERS:
    for r in range(t['rows']):
        hw = (t['width'] + (2 * r + 1) * t['step']) / 2; hl = (t['length'] + (2 * r + 1) * t['step']) / 2; ty = t['startY'] + r * t['rise'] + 0.2; hs = t['step'] / 2 - 0.02
        sites = []
        for a in (-40, -20, 0, 20, 40):
            for sg in (-1, 1): sites.append((a, sg * hw, 0, sg))             # long sides: along x, offset radially in z (three) -> blender y = -z
        for b in (-15, 0, 15):
            for sg in (-1, 1): sites.append((sg * hl, b, sg, 0))              # heads
        for x3, z3, rx, rz in sites:
            if rx == 0:      # long side: radial direction = z3 sign
                cx, cy = x3, -z3; rad = Vector((0, -1 if z3 > 0 else 1, 0)); tan = Vector((1, 0, 0))
            else:
                cx, cy = x3, -z3; rad = Vector((1 if x3 > 0 else -1, 0, 0)); tan = Vector((0, 1, 0))
            c = Vector((cx, cy, 0)); i0 = c - rad * hs; o0 = c + rad * hs
            A = lambda p, z, k: Vector((p.x, p.y, z)) + tan * k * AW / 2
            st.quad_dir(A(i0, ty, -1), A(o0, ty, -1), A(o0, ty, 1), A(i0, ty, 1), Vector((0, 0, 1)), 0)                              # tread
            st.quad_dir(A(i0, ty - t['rise'], -1), A(i0, ty - t['rise'], 1), A(i0, ty, 1), A(i0, ty, -1), -rad, 0)                    # riser (towards the pitch)
st.build('V10I_aisle_steps', [M_STEP], 'accesses', 'ARCH_mid_concourse', props={'evidence': 'aisles at the seat gaps of seat-layout.js aisleAt(); no seat moved'})
REPORT['wall_ring_pts'] = NR

# ───────────────────────────── 6/7/8. roof underside, trusses, projectors ─────────────────────────────
N = 64; A_OUT, A_IN = 94.0, 75.7; PANELS = 10
under = M(); LOOPN = 12
levels = [95.0 - (95.0 - 75.5) * k / 8 for k in range(9)]
rings_ = [loop(a, roof_bottom(a) - 0.045, LOOPN) for a in levels]
def arcs(pts):
    acc = [0.0]
    for i in range(len(pts)): acc.append(acc[-1] + (pts[(i + 1) % len(pts)] - pts[i]).length)
    return acc
arc_ = [arcs(r_) for r_ in rings_]; rad_ = [0.0]
for k in range(8): rad_.append(rad_[-1] + (rings_[k + 1][0] - rings_[k][0]).length)
AO_IN = [0.55 + 0.45 * (k / 8) ** 0.8 for k in range(9)]                      # vertex AO (COLOR_0): darker at the root where the trusses crowd, lighter at the lip (STI)
for k in range(8):
    for i in range(len(rings_[0])):
        j = (i + 1) % len(rings_[0])
        uvq = [(arc_[k][i] / 1.8, rad_[k] / 4.0), (arc_[k][i + 1] / 1.8, rad_[k] / 4.0), (arc_[k + 1][i + 1] / 1.8, rad_[k + 1] / 4.0), (arc_[k + 1][i] / 1.8, rad_[k + 1] / 4.0)]
        cq = [(AO_IN[k],) * 3, (AO_IN[k],) * 3, (AO_IN[k + 1],) * 3, (AO_IN[k + 1],) * 3]
        under.quad_dir(rings_[k][i], rings_[k][j], rings_[k + 1][j], rings_[k + 1][i], Vector((0, 0, -1)), 0, uvq, cq)
under.build('V10I_roof_underside', [M_UNDER], 'roof', 'ROOF_V51_panels', props={'evidence': 'OSS video 13: intrados dark anthracite (sRGB 25-50); drone 14 ochre = grading'})

scr = M(); a_s = 94.75; pts_ = loop(a_s, 0, LOOPN)
for i in range(len(pts_)):
    j = (i + 1) % len(pts_); p, q = pts_[i], pts_[j]
    scr.quad_dir((p.x, p.y, 17.0), (q.x, q.y, 17.0), (q.x, q.y, roof_bottom(a_s) - 0.1), (p.x, p.y, roof_bottom(a_s) - 0.1), Vector((-p.x, -p.y, 0)), 0)
scr.build('V10I_back_screen', [M_SCREEN], 'trusses', 'TRUSS_V51_spatial', props={'evidence': 'OSS drone 57 s / video 13 t004: dark mesh band behind the truss roots (fully opaque here: PLC)'})

archive('TRUSS_V6_main'); archive('TRUSS_V6_nodes'); archive('TRUSS_V6_masts')
out_s = perimeter_samples(A_OUT, N); in_s = perimeter_samples(A_IN, N); mast_s = perimeter_samples(92.9, N)
truss = M(); sec = M(); mast = M()
def top(i, t):
    po, to, no = out_s[i]; pi_, ti, ni = in_s[i]; a = A_OUT + (A_IN - A_OUT) * t; p = po.lerp(pi_, t); return Vector((p.x, p.y, roof_bottom(a) - 0.28))
def depth(t): return 1.4 + 3.1 * (1 - t) ** 1.45                      # 4.5 m at the root -> 1.4 m at the tip, concave (curved lower chord)
def side(i, t, s):
    to = out_s[i][1]; ti = in_s[i][1]; tan = to.lerp(ti, t).normalized(); tp = top(i, t)
    return tp - Vector((0, 0, depth(t))) + tan * s * 1.15 * (1.0 - 0.45 * t)
ts = [k / PANELS for k in range(PANELS + 1)]
members = 0
for i in range(N):
    for k in range(PANELS):
        a, b = ts[k], ts[k + 1]
        truss.beam(top(i, a), top(i, b), 0.46 - 0.12 * a, 0.40 - 0.1 * a); members += 1
        for s in (-1, 1):
            truss.beam(side(i, a, s), side(i, b, s), 0.34, 0.34); members += 1
            if k % 2 == 0: truss.beam(top(i, a), side(i, b, s), 0.26, 0.26)
            else: truss.beam(side(i, a, s), top(i, b), 0.26, 0.26)
            members += 1
        if k % 2 == 0: truss.beam(side(i, a, -1), side(i, b, 1), 0.2, 0.2)
        else: truss.beam(side(i, a, 1), side(i, b, -1), 0.2, 0.2)
        members += 1
    for k in range(PANELS + 1):
        t = ts[k]; mid = (side(i, t, -1) + side(i, t, 1)) / 2
        truss.beam(top(i, t), mid, 0.28, 0.28); truss.beam(side(i, t, -1), side(i, t, 1), 0.22, 0.22); members += 2
    root_bottom = top(i, 0.0).z - depth(0.0); mp = mast_s[i][0]
    mast.beam(Vector((mp.x, mp.y, 17.0)), Vector((mp.x, mp.y, root_bottom + 0.3)), 0.9, 1.0, 0, up=Vector((1, 0, 0)), caps=True); members += 1
for i in range(N):
    j = (i + 1) % N
    for k in range(PANELS + 1):                                        # roof plane: purlin per node + X braces per panel
        sec.beam(top(i, ts[k]), top(j, ts[k]), 0.2, 0.2); members += 1
        if k < PANELS:
            sec.beam(top(i, ts[k]), top(j, ts[k + 1]), 0.14, 0.14); sec.beam(top(i, ts[k + 1]), top(j, ts[k]), 0.14, 0.14); members += 2
    for k in range(PANELS + 1):                                        # lower plane: tie between the facing bottom chords + K braces every other panel
        sec.beam(side(i, ts[k], 1), side(j, ts[k], -1), 0.18, 0.18); members += 1
        if k < PANELS and k % 2 == 0:
            sec.beam(side(i, ts[k], 1), side(j, ts[k + 1], -1), 0.13, 0.13); sec.beam(side(i, ts[k + 1], 1), side(j, ts[k], -1), 0.13, 0.13); members += 2
def ring_beam(a, zf, w, h, M_=truss):
    pts = loop(a, 0.0, 24); n = len(pts)
    for j in range(n):
        p, q = pts[j], pts[(j + 1) % n]; M_.beam(Vector((p.x, p.y, zf(a))), Vector((q.x, q.y, zf(a))), w, h, caps=True)
ring_beam(A_IN, lambda a: roof_bottom(a) - 1.2, 0.5, 0.8)                # inner edge beam (hangs the projectors)
ring_beam(A_OUT - 0.2, lambda a: roof_bottom(a) - 4.6, 0.5, 0.7)         # root ring (at the bottom of the root depth)
ev = 'STI (V10_INTERIOR_ANALYSIS.md): bay ~8.8 m (9-13 m +-30 %), root depth 4.5 m, dense secondary lattice; member sizes not surveyed'
truss.build('V10I_truss_main', [M_STEEL], 'trusses', 'TRUSS_V51_spatial', props={'evidence': ev, 'members': members})
sec.build('V10I_truss_secondary', [M_STEEL2], 'trusses', 'TRUSS_V51_spatial', props={'evidence': ev})
mast.build('V10I_truss_masts', [M_STEEL], 'trusses', 'TRUSS_V51_spatial', props={'evidence': ev})

pr = M(); NP = int(round(ring_length(A_IN - 0.35) / 5.0)); proj = perimeter_samples(A_IN - 0.35, NP)
for p, t, n in proj:
    c = Vector((p.x, p.y, roof_bottom(A_IN) - 1.15)); inward = -n                                  # n = outward normal -> inward points to the pitch
    pitch_dir = (inward * 0.8 + Vector((0, 0, -0.6))).normalized()
    x = t; y = pitch_dir.cross(x).normalized(); x = y.cross(pitch_dir).normalized()
    def Pt(a, b, d): return c + x * a + y * b + pitch_dir * d
    hx, hy, hd = 0.30, 0.22, 0.16
    corners = {(sa, sb, sd): Pt(sa * hx, sb * hy, sd * hd) for sa in (-1, 1) for sb in (-1, 1) for sd in (-1, 1)}
    body = [((1, -1, -1), (1, 1, -1), (1, 1, 1), (1, -1, 1)), ((-1, 1, -1), (-1, -1, -1), (-1, -1, 1), (-1, 1, 1)), ((1, 1, -1), (-1, 1, -1), (-1, 1, 1), (1, 1, 1)),
            ((-1, -1, -1), (1, -1, -1), (1, -1, 1), (-1, -1, 1)), ((-1, -1, -1), (-1, 1, -1), (1, 1, -1), (1, -1, -1))]
    for q in body:
        vv = [corners[k] for k in q]; pr.quad_dir(*vv, (sum((v - c for v in vv), Vector()) / 4), 0)
    vv = [corners[k] for k in ((-1, -1, 1), (1, -1, 1), (1, 1, 1), (-1, 1, 1))]
    f0 = len(pr.f); pr.quad_dir(*[v + pitch_dir * 0.005 for v in vv], pitch_dir, 1)
    pr.beam(c - pitch_dir * hd + Vector((0, 0, 0.0)), c + Vector((0, 0, 0.55)) - pitch_dir * 0.1 - inward * 0.0, 0.06, 0.06, 0)      # hanger to the lip beam
pr.build('V10I_lip_projectors', [M_PROJ, M_LENS], 'trusses', 'TRUSS_V51_spatial', props={'evidence': 'OSS video 13 t007/t016: floodlights on the inner lip at ~5 m; box sizes STI', 'count': NP})
REPORT['projectors'] = NP

bpy.ops.wm.save_as_mainfile(filepath=P)
print('EXP ' + json.dumps(REPORT))
