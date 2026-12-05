"""Stage 12 (V7 · environment layer C) — distant backdrop as ONE impostor mesh.
Nothing is added to the neighbourhood: the 592 buildings of ARCHIVE_OUTSIDE_ACTIVE_RING are the OpenStreetMap footprints that the scene policy already
leaves out of the active ring (footprint VERIFIED from OSM, height ESTIMATED: no tag exists). Those between BACKDROP_MIN and BACKDROP_MAX metres from the
stadium are copied (the archive stays untouched) into a single low-poly mesh `URB_backdrop_impostors`:
  * one draw call, ~13 triangles per building, no windows, no per-object materials
  * per-building colour from a palette sampled on the aerial/drone references (docs/V7_REFERENCE_REGISTRY.md): white, cream, sand, grey, ochre, terracotta
    (deterministic, seeded by the OSM id); a gentle darkening towards the base stands in for the ground contact shadow
  * the viewer shows it only in the explore view and blends it into the fog (src/main-premium.js · applyEnvironmentLayers)
It is a silhouette that gives depth, NOT a depiction of specific buildings: the registry marks it ESTIMATED.
Run: blender -b --python stage12_backdrop_v7.py   (after stage11, before stage8)"""
import bpy, bmesh, json, os, hashlib
from mathutils import Vector
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..')); P = ROOT + '/outputs/iacovone-v4-professional.blend'
bpy.ops.wm.open_mainfile(filepath=P)
BACKDROP_MIN, BACKDROP_MAX = 330.0, 640.0
src = bpy.data.collections['ARCHIVE_OUTSIDE_ACTIVE_RING']
for o in [o for o in bpy.data.objects if o.name == 'URB_backdrop_impostors']: bpy.data.objects.remove(o, do_unlink=True)
for c in [c for c in bpy.data.collections if c.name == 'URBAN_BACKDROP']: bpy.data.collections.remove(c)
PALETTE = [  # linear-ish sRGB values tuned on the aerial references: (colour, weight)
    ((0.80, 0.79, 0.76), 5),   # white / light plaster
    ((0.74, 0.69, 0.58), 4),   # cream / sand
    ((0.62, 0.60, 0.58), 3),   # grey concrete
    ((0.70, 0.55, 0.36), 2),   # ochre
    ((0.58, 0.36, 0.27), 2),   # terracotta / brick
]
def pick(osm_id):
    h = int(hashlib.md5(str(osm_id).encode()).hexdigest()[:8], 16); total = sum(w for _, w in PALETTE); k = h % total
    for c, w in PALETTE:
        if k < w: return c, ((h >> 8) % 100) / 100.0
        k -= w
bm = bmesh.new(); cl = bm.loops.layers.color.new('Color'); n = 0
for o in src.objects:
    d = o.get('dist_to_stadium_m')
    if d is None or not (BACKDROP_MIN <= d <= BACKDROP_MAX): continue
    base, jitter = pick(o.get('osm_id', o.name))
    mul = 0.88 + 0.24 * jitter
    me = o.data; mw = o.matrix_world
    vmap = {}
    for p in me.polygons:
        vs = [bm.verts.new(mw @ me.vertices[i].co) if i not in vmap else vmap[i] for i in p.vertices]
        for i, v in zip(p.vertices, vs): vmap[i] = v
        try: f = bm.faces.new(vs)
        except ValueError: continue
        zs = [v.co.z for v in vs]
        for l in f.loops:
            k = 0.62 + 0.38 * min(1.0, max(0.0, (l.vert.co.z - min(z for z in zs)) / 6.0)) if f.normal.z < 0.5 else 1.0   # base darkening on the walls only
            l[cl] = (base[0] * mul * k, base[1] * mul * k, base[2] * mul * k, 1.0)
    n += 1
me = bpy.data.meshes.new('URB_backdrop_impostors'); bm.to_mesh(me); bm.free()
ob = bpy.data.objects.new('URB_backdrop_impostors', me)
col = bpy.data.collections.new('URBAN_BACKDROP'); bpy.context.scene.collection.children.link(col); col.objects.link(ob)
mat = bpy.data.materials.get('URB_backdrop') or bpy.data.materials.new('URB_backdrop'); mat.use_nodes = True
nt = mat.node_tree; nt.nodes.clear(); out = nt.nodes.new('ShaderNodeOutputMaterial'); b = nt.nodes.new('ShaderNodeBsdfPrincipled'); nt.links.new(b.outputs['BSDF'], out.inputs['Surface'])
vc = nt.nodes.new('ShaderNodeVertexColor'); vc.layer_name = 'Color'; nt.links.new(vc.outputs['Color'], b.inputs['Base Color']); b.inputs['Roughness'].default_value = 0.95; b.inputs['Metallic'].default_value = 0.0
me.materials.append(mat)
me.color_attributes.active_color = me.color_attributes['Color']; me.color_attributes.render_color_index = me.color_attributes.active_color_index
ob['v6_group'] = 'urban'; ob['evidence'] = 'estimated'; ob['v7_layer'] = 'C'
ob['footprint_evidence'] = 'verified (OSM)'; ob['height_evidence'] = 'estimated'; ob['buildings'] = n; ob['band_m'] = f'{BACKDROP_MIN:.0f}-{BACKDROP_MAX:.0f}'
bpy.ops.wm.save_as_mainfile(filepath=P)
print('JSON' + json.dumps({'buildings': n, 'tris': sum(len(p.vertices) - 2 for p in me.polygons), 'verts': len(me.vertices), 'band': [BACKDROP_MIN, BACKDROP_MAX]}))
