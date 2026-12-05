"""Stage 14 (V9) — rebuilt ground surfaces: carriageway, pavements, kerbs, footways and centre-line dashes as a clean, non-overlapping surface set.
Input: work/v9/ground_polys.json written by ground_geometry_v9.py (shapely: one road region, junction fillets, pavements cut by buildings/forecourt/parking).
Replaces: every URB_road_* strip, URB_sidewalks and URB_curbs (V4/V7 per-way strips + piecewise pavements: the cause of the fragmented kerbs and stray triangles).
Heights (m): terrain top -0.45 · carriageway -0.09 · centre dashes +6 cm over it · kerb/pavement top +0.14 over the carriageway (kerb = the 18 cm light band at the edge; the pavement skirt is the kerb face) · skirt down to the terrain.
No two surfaces share a coplanar area: the pavement region excludes the carriageway by construction, the kerb sits between them, dashes are 6 cm above.
Evidence: ESTIMATED widths per OSM class (no width/sidewalk tags); footprints VERIFIED (OSM ways via the V4 registration).
Run: blender -b --python stage14_ground_v9.py   (after stage13, before stage8; stage10 PBR is re-applied here for the new objects)"""
import bpy, bmesh, json, os, sys
from mathutils import Vector, geometry
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from pbrlib import make_pbr, box_uv
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..')); P = ROOT + '/outputs/iacovone-v4-professional.blend'
polys = json.load(open(ROOT + '/work/v9/ground_polys.json'))
bpy.ops.wm.open_mainfile(filepath=P)
Z_ROAD, Z_TOP, Z_BOTTOM, Z_MARK = -0.09, 0.05, -0.5, -0.03


# ---- forecourt: drop the detached sliver left by the V4.1 trim (a 77 m² triangle at the north-east corner, the "stray triangle" of the live build) ----------------
fc = bpy.data.objects.get('ENV_asphalt_forecourt'); dropped_fc = 0
if fc:
    bm = bmesh.new(); bm.from_mesh(fc.data); bm.faces.ensure_lookup_table(); seen = set(); comps = []
    for f in bm.faces:
        if f.index in seen: continue
        stack, comp = [f], []; seen.add(f.index)
        while stack:
            cur = stack.pop(); comp.append(cur)
            for e in cur.edges:
                for nb in e.link_faces:
                    if nb.index not in seen: seen.add(nb.index); stack.append(nb)
        comps.append(comp)
    main = max(comps, key=lambda c: sum(f.calc_area() for f in c))
    for comp in comps:
        if comp is not main and sum(f.calc_area() for f in comp) < 500.0:
            bmesh.ops.delete(bm, geom=[f for f in comp], context='FACES'); dropped_fc += 1
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS')
    bm.to_mesh(fc.data); bm.free(); fc.data.update()

# ---- remove the old road/pavement objects ------------------------------------------------------------------------------------------------
removed = 0
for o in list(bpy.data.objects):
    if o.type == 'MESH' and (o.name.startswith('URB_road_') or o.name in ('URB_sidewalks', 'URB_curbs') or o.name.startswith('URB_ground_')):
        bpy.data.objects.remove(o, do_unlink=True); removed += 1
for m in [m for m in bpy.data.meshes if m.users == 0]: bpy.data.meshes.remove(m)

def build(name, layer, z_top, z_skirt, mat, group, material_note, side_walls=True, up_only=False):
    """One mesh per surface set: triangulated top (polygon with holes) + vertical walls on every ring down to z_skirt."""
    bm = bmesh.new(); tris = 0
    for p in layer:
        rings = [p['ext']] + p['holes']
        flat = [[Vector((x, y, z_top)) for x, y in ring] for ring in rings]
        try: tess = geometry.tessellate_polygon(flat)
        except Exception: continue
        verts = [bm.verts.new(v) for ring in flat for v in ring]
        for a, b, c in tess:
            try: f = bm.faces.new((verts[a], verts[b], verts[c]))
            except ValueError: continue
            tris += 1
        if side_walls:
            base = 0
            for ri, ring in enumerate(flat):
                n = len(ring)
                for i in range(n):
                    va, vb = verts[base + i], verts[base + (i + 1) % n]
                    lo_a = bm.verts.new((va.co.x, va.co.y, z_skirt)); lo_b = bm.verts.new((vb.co.x, vb.co.y, z_skirt))
                    try: bm.faces.new((va, lo_a, lo_b, vb) if ri == 0 else (va, vb, lo_b, lo_a))
                    except ValueError: pass
                base += n
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    # tops must face +z: fix polygons whose normal came out negative after triangulation of a clockwise ring
    for f in bm.faces:
        if abs(f.normal.z) > 0.99 and f.normal.z < 0: f.normal_flip()
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); me.materials.append(mat)
    ob = bpy.data.objects.new(name, me)
    coll = bpy.data.collections['ROADS' if group in ('carriageway', 'marking') else 'SIDEWALKS']; coll.objects.link(ob)
    ob['v6_group'] = 'urban'; ob['evidence'] = 'estimated'; ob['v7_layer'] = 'A'; ob['v9_ground'] = group
    ob['footprint_evidence'] = 'verified: OSM ways (V4 registration)'; ob['width_evidence'] = material_note
    for p in me.polygons: p.use_smooth = False
    return ob

def mat_of(name, color=None, rough=0.85):
    m = bpy.data.materials.get(name)
    if m is None:
        m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear()
        out = nt.nodes.new('ShaderNodeOutputMaterial'); bs = nt.nodes.new('ShaderNodeBsdfPrincipled'); nt.links.new(bs.outputs['BSDF'], out.inputs['Surface'])
        bs.inputs['Base Color'].default_value = (*color, 1); bs.inputs['Roughness'].default_value = rough
    return m
asphalt, walk, kerb, foot, mark = (bpy.data.materials.get('URB_asphalt'), bpy.data.materials.get('URB_walk'), mat_of('URB_curb', (0.64, 0.63, 0.60)),
                                   bpy.data.materials.get('URB_walk'), mat_of('URB_marking', (0.86, 0.86, 0.82), 0.7))
note = 'class-typical, ESTIMATED (OSM has no width tags)'
objs = [build('URB_ground_asphalt', polys['asphalt'], Z_ROAD, -0.45, asphalt, 'carriageway', note),
        build('URB_ground_walk', polys['walk'], Z_ROAD + 0.14, -0.45, walk, 'pavement', note),
        build('URB_ground_kerb', polys['kerb'], Z_ROAD + 0.14, Z_ROAD, kerb, 'kerb', note, side_walls=False),   # same level as the pavement: the pavement skirt is the kerb face
        build('URB_ground_footways', polys['footway'], Z_ROAD + 0.05, -0.45, foot, 'footway', 'OSM footway, 2.5 m'),
        build('URB_ground_markings', polys['marking'], Z_ROAD + 0.06, Z_ROAD + 0.06, mark, 'marking', 'ESTIMATED: centre dashes on tertiary roads', side_walls=False)]
for ob, tile in zip(objs, (2.4, 2.0, 2.0, 2.0, 2.0)): box_uv(ob, tile)
for ob in objs:
    me = ob.data; me.update(); me.validate()
stats = {ob.name: len(ob.data.polygons) for ob in objs}
bpy.ops.wm.save_as_mainfile(filepath=P)
print('JSON' + json.dumps({'forecourt_slivers_dropped': dropped_fc, 'removed_old': removed, 'triangles': stats, 'total': sum(stats.values())}))
