"""Stage 11 (V7 · D/F/16) — baked ambient occlusion in vertex colours for the static architecture (stand rakes, concourse, back walls, wedges, plinth, glazing, podium).
Method (deterministic, no Cycles needed): each mesh is subdivided so that no edge is longer than ~2.5 m (more vertices exactly where the shading changes), then every
vertex casts 56 cosine-weighted rays (Fibonacci hemisphere, fixed rotation) against a BVH of the OPEN-SKY occluders — structure, stands, concourse, podium, parapet,
pillars, seat-row slabs, pitch slab, forecourt. Roof, trusses, floodlights and the façade skin are NOT occluders: the baked term is the occlusion of the architecture
itself, so it stays correct when the roof fades in sector mode; the shade under the roof is the job of the dynamic sun shadow and the sky light.
Occlusion with falloff over 16 m is stored as COLOR_0 (linear, R=G=B=ao); the viewer applies it to the indirect (sky/environment) light and a fraction of the direct light,
never to the albedo. Day/night stay separate: this is geometry-only information.
Run: blender -b --python stage11_ao_vertex_v7.py   (after stage10, before stage8)"""
import bpy, bmesh, json, math, os, time
from mathutils import Vector
from mathutils.bvhtree import BVHTree
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..')); P = ROOT + '/outputs/iacovone-v4-professional.blend'
bpy.ops.wm.open_mainfile(filepath=P)
BAKE_GROUPS = {'structure', 'lower_stand', 'upper_stand', 'envelope_base', 'foundation'}
OCCLUDER = lambda o: (o.get('v6_group') in BAKE_GROUPS | {'pillars'}) or o.name in ('ARCH_pitch_parapet', 'PITCH_base', 'ENV_asphalt_forecourt') 
RAYS, MAXD, K = 56, 16.0, 1.15
def fib(n):
    out = []
    for i in range(n):
        u = (i + 0.5) / n; r = math.sqrt(u); th = i * 2.399963229728653          # cosine-weighted hemisphere (z up)
        out.append(Vector((r * math.cos(th), r * math.sin(th), math.sqrt(1 - u))))
    return out
DIRS = fib(RAYS)
live = [o for o in bpy.data.objects if o.type == 'MESH' and not any(c.name.startswith('ARCHIVE') for c in o.users_collection)]
targets = [o for o in live if o.get('v6_group') in BAKE_GROUPS and o.name not in ('STRUCT_outer_piers',)]
def subdivide(o, max_len=2.5):
    bm = bmesh.new(); bm.from_mesh(o.data)
    for _ in range(5):
        long_edges = [e for e in bm.edges if e.calc_length() > max_len]
        if not long_edges: break
        bmesh.ops.subdivide_edges(bm, edges=long_edges, cuts=1, use_grid_fill=True)
    bm.normal_update(); bm.to_mesh(o.data); bm.free(); o.data.update()
t0 = time.time(); before = {o.name: len(o.data.polygons) for o in targets}
for o in targets: subdivide(o)
# BVH of the occluders in world space (built after subdividing)
dg = bpy.context.evaluated_depsgraph_get(); verts, tris = [], []
for o in live:
    if not OCCLUDER(o): continue
    me = o.data; base = len(verts); M = o.matrix_world; verts += [M @ v.co for v in me.vertices]
    me.calc_loop_triangles(); tris += [tuple(base + i for i in t.vertices) for t in me.loop_triangles]
bvh = BVHTree.FromPolygons(verts, tris)
report = {}
for o in targets:
    me = o.data; M = o.matrix_world; N3 = M.to_3x3().inverted().transposed()
    attr = me.color_attributes.get('AO') or me.color_attributes.new('AO', 'FLOAT_COLOR', 'POINT')
    vals = []
    for v in me.vertices:
        p0 = M @ v.co; n0 = (N3 @ v.normal).normalized(); sides = []
        for n in (n0, -n0):        # the procedural rings have no consistent normal orientation: the side with more open sky is the exposed one
            p = p0 + n * 0.3
            up = Vector((0, 0, 1)) if abs(n.z) < 0.9 else Vector((1, 0, 0)); t = n.cross(up).normalized(); b = n.cross(t)
            occ = 0.0
            for d in DIRS:
                w = t * d.x + b * d.y + n * d.z; hit = bvh.ray_cast(p, w, MAXD)
                if hit[0] is not None: occ += 1.0 - (hit[3] / MAXD) * 0.8      # near hits count fully, far hits less
            sides.append(max(0.22, 1.0 - K * occ / RAYS))
        vals.append(max(sides))
    for i, a in enumerate(vals): attr.data[i].color = (a, a, a, 1.0)
    me.color_attributes.active_color = attr; me.color_attributes.render_color_index = list(me.color_attributes.keys()).index('AO')
    report[o.name] = {'polys': f"{before[o.name]}->{len(me.polygons)}", 'ao_min': round(min(vals), 2), 'ao_mean': round(sum(vals) / len(vals), 2)}
bpy.ops.wm.save_as_mainfile(filepath=P)
print('JSON' + json.dumps({'seconds': round(time.time() - t0, 1), 'rays': RAYS, 'objects': report}))
