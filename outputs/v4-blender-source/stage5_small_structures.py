"""Stage 5 (V6) — evidence-based correction of the small urban structures (the "unknown buildings" around Campo B) + per-object provenance registry.

Problem found in V5: the procedural typology of stage 1 gave every OSM `building=yes` a residential look (balconies, rails, windows) and a height of 6–19 m
regardless of its footprint: a 17 m² footprint became a 15.5 m tower with balconies, a 50 m² electrical substation a 15 m block.
What the sources actually say (OSM snapshot 2026-12-03 + Esri World Imagery orthophoto, viewed for reference only, not stored):
  * the structures south of Campo B are tiny footprints (17, 17, 18 m²) tagged only building=yes (last OSM edit 2016-02-13, not a survey date);
  * the orthophoto shows low, single-storey, flat-roofed volumes there (no balconies, no storeys).
Rule applied here: any active building with a footprint < 150 m² and no residential tag becomes a plain extruded footprint with a flat roof:
  height 3.0 m (shed) · 3.5 m (substation) · 4.0 m (commercial amenity) · 3.2 m (otherwise), no balconies/rails/residential windows, one door.
Heights remain ESTIMATED (nadir imagery gives no height); footprints remain VERIFIED (OSM). Nothing is added: the same objects, the same positions.
Run: blender -b --python stage5_small_structures.py   (after stage4, before stage3)"""
import bpy, bmesh, json, math, os
from mathutils import Vector
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..')); HERE = os.path.dirname(os.path.abspath(__file__))
P = ROOT + '/outputs/iacovone-v4-professional.blend'
bpy.ops.wm.open_mainfile(filepath=P)
GEO = json.load(open(ROOT + '/outputs/iacovone-osm-context-v4.geojson'))
LAT0 = math.radians(40.4663); MX = 111320 * math.cos(LAT0); MY = 110540
feat = {str(f.get('id')).replace('way/', ''): f for f in GEO['features'] if 'id' in f}
def ring(f): return f['geometry']['coordinates'][0] if f['geometry']['type'] == 'Polygon' else f['geometry']['coordinates']
def enu(p): return (p[0] * MX, p[1] * MY)
def area(f):
    P_ = [enu(p) for p in ring(f)]; return abs(sum(P_[i][0] * P_[(i + 1) % len(P_)][1] - P_[(i + 1) % len(P_)][0] * P_[i][1] for i in range(len(P_)))) / 2
def centroid(f): r = ring(f); return (sum(p[0] for p in r) / len(r), sum(p[1] for p in r) / len(r))
def dist_to_poly(pt, poly):
    best = 1e9
    for i in range(len(poly)):
        a, b = poly[i], poly[(i + 1) % len(poly)]; dx, dy = b[0] - a[0], b[1] - a[1]; l2 = dx * dx + dy * dy
        t = max(0, min(1, ((pt[0] - a[0]) * dx + (pt[1] - a[1]) * dy) / l2)) if l2 else 0
        best = min(best, math.hypot(pt[0] - a[0] - t * dx, pt[1] - a[1] - t * dy))
    return best
campo_b = [enu(p) for p in ring(feat['85729793'])]
old_stadium = [[enu(p) for p in ring(f)] for f in GEO['features'] if f['properties'].get('building') == 'grandstand' or f['id'] == 'way/298330262']

def hull2(pts):
    pts = sorted(set(pts)); cr = lambda o, a, b: (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])
    lo = []
    for p in pts:
        while len(lo) >= 2 and cr(lo[-2], lo[-1], p) <= 0: lo.pop()
        lo.append(p)
    up = []
    for p in reversed(pts):
        while len(up) >= 2 and cr(up[-2], up[-1], p) <= 0: up.pop()
        up.append(p)
    return lo[:-1] + up[:-1]
mats = {m.name: m for m in bpy.data.materials}
def classify(tags, a):
    if tags.get('building') in ('apartments', 'residential', 'house'): return None
    if a >= 150: return None
    if tags.get('power') == 'substation': return 'SUBSTATION', 3.5
    if tags.get('building') == 'shed': return 'SHED', 3.0
    if tags.get('amenity'): return 'COMMERCIAL_' + tags['amenity'].upper(), 4.0
    return 'AUXILIARY_SMALL', 3.2

registry = []; changed = 0
for cn in ['BUILDINGS_ADJACENT', 'BUILDINGS_CONTEXT']:
    for o in list(bpy.data.collections[cn].objects):
        oid = o['osm_id']; f = feat[oid]; tags = {k: v for k, v in f['properties'].items() if k != 'osm_timestamp'}; a = area(f); c = centroid(f)
        d_b = dist_to_poly(enu(c), campo_b); d_old = min(dist_to_poly(enu(c), p) for p in old_stadium)
        before = {'height_m': o.get('height_m'), 'components': o.get('components')}
        verdict = classify(tags, a); action = 'KEEP (typology unchanged)'
        if verdict:
            kind, H = verdict
            # footprint = base of the wall faces only (slot 0 = body material); balconies, rails, windows and door frames use other materials
            base = sorted({(round(o.data.vertices[vi].co.x, 3), round(o.data.vertices[vi].co.y, 3)) for pl in o.data.polygons if pl.material_index == 0 for vi in pl.vertices if o.data.vertices[vi].co.z < 0.05})
            fp = hull2([(x, y) for x, y in base])
            if len(fp) >= 3:
                bm = bmesh.new(); uvl = bm.loops.layers.uv.new('UVMap')
                wall = o.data.materials[0].name if o.data.materials and o.data.materials[0] else 'URB_sand'
                # the V4 wall materials (URB_sand/gray/cream) carry a façade atlas with windows and balconies baked in: small structures get a plain plaster of the same colour
                def plain(src_name, new_name, rough=0.92):
                    if new_name in mats: return new_name
                    m = bpy.data.materials.new(new_name); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']
                    src = mats[src_name].node_tree.nodes.get('Principled BSDF') if src_name in mats and mats[src_name].use_nodes else None
                    b.inputs['Base Color'].default_value = tuple(src.inputs['Base Color'].default_value) if src else (0.55, 0.52, 0.47, 1); b.inputs['Roughness'].default_value = rough
                    mats[new_name] = m; return new_name
                names = [plain(wall, 'V6_small_' + wall.replace('URB_', '')), 'URB_gray_roof', plain('URB_gray', 'V6_small_door', 0.6)]
                mats['V6_small_door'].node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0.05, 0.06, 0.07, 1)
                bot = [bm.verts.new((x, y, 0.0)) for x, y in fp]; top = [bm.verts.new((x, y, H)) for x, y in fp]; n = len(fp); perim = [0.0]
                for i in range(n): perim.append(perim[-1] + math.hypot(fp[(i + 1) % n][0] - fp[i][0], fp[(i + 1) % n][1] - fp[i][1]))
                for i in range(n):
                    j = (i + 1) % n; fc = bm.faces.new((bot[i], bot[j], top[j], top[i])); fc.material_index = 0
                    for l, (u, v) in zip(fc.loops, [(perim[i], 0), (perim[i + 1], 0), (perim[i + 1], H), (perim[i], H)]): l[uvl].uv = (u / 4, v / 4)
                roof = bm.faces.new(top[::-1]); roof.material_index = 1
                for l in roof.loops: l[uvl].uv = (l.vert.co.x / 4, l.vert.co.y / 4)
                bm.faces.new(bot).material_index = 0
                bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
                # one door on the longest wall: a dark panel 1.0 x 2.1 m, 3 cm proud of the wall
                i = max(range(n), key=lambda k: perim[k + 1] - perim[k]); j = (i + 1) % n; A = Vector((*fp[i], 0)); B = Vector((*fp[j], 0)); w = (B - A).normalized(); L = (B - A).length
                if L > 2.5:
                    out = Vector((w.y, -w.x, 0)); mid = (A + B) / 2 + out * 0.03
                    q = [mid - w * 0.5, mid + w * 0.5, mid + w * 0.5 + Vector((0, 0, 2.1)), mid - w * 0.5 + Vector((0, 0, 2.1))]
                    df = bm.faces.new([bm.verts.new(p) for p in q]); df.material_index = 2
                    if (df.normal.dot(out)) < 0: df.normal_flip()
                    for l in df.loops: l[uvl].uv = (0, 0)
                me = bpy.data.meshes.new('tmp'); bm.to_mesh(me); bm.free()
                for nme in names: me.materials.append(mats[nme])
                old = o.data; o.data = me; me.name = old.name + '_v6'; bpy.data.meshes.remove(old)
                o['height_m'] = H; o['components'] = 'door'; o['classification'] = kind; o['osm_area_m2'] = round(a, 1)
                o['height_evidence'] = 'ESTIMATED: single-storey flat-roof volume (orthophoto near Campo B); not surveyed'
                o['detail_removed'] = 'balcony, rail, residential windows (procedural typology of V4, not supported by any source)'
                o['footprint_evidence'] = 'verified (OSM way/' + oid + '), last edit ' + (f['properties'].get('osm_timestamp', '')[:10])
                changed += 1; action = 'CORRECTED -> %s %.1f m, flat roof, no balconies' % (kind, H)
        registry.append({'osm_id': oid, 'zone': o.get('zone'), 'lat': round(c[1], 6), 'lon': round(c[0], 6), 'footprint_m2': round(a), 'osm_tags': tags, 'osm_last_edit': f['properties'].get('osm_timestamp', '')[:10],
                         'dist_to_new_stadium_m': o.get('dist_to_stadium_m'), 'dist_to_campo_b_m': round(d_b, 1), 'dist_to_old_stadium_features_m': round(d_old, 1),
                         'before': before, 'height_m': o.get('height_m'), 'height_evidence': 'ESTIMATED', 'footprint_evidence': 'VERIFIED (OSM)', 'decision': action,
                         'old_sports_complex': 'PROBABLE (<=40 m from Campo B or the old stands; function unknown)' if min(d_b, d_old) <= 40 else 'NOT ESTABLISHED'})
for o in bpy.data.collections['ARCHIVE_OBSOLETE_2016_ANNEXES'].objects:
    oid = o['osm_id']; f = feat[oid]; c = centroid(f)
    registry.append({'osm_id': oid, 'zone': 'OBSOLETE', 'lat': round(c[1], 6), 'lon': round(c[0], 6), 'footprint_m2': round(area(f)), 'osm_tags': {k: v for k, v in f['properties'].items() if k != 'osm_timestamp'}, 'osm_last_edit': f['properties'].get('osm_timestamp', '')[:10],
                     'dist_to_new_stadium_m': o.get('dist_to_stadium_m'), 'decision': 'ARCHIVED (not exported): inside the footprint of the new stadium; belonged to the pre-renovation complex (OSM 2016)',
                     'old_sports_complex': 'PROBABLE (inside the old stadium area)'})
registry.sort(key=lambda r: (r['zone'] != 'OBSOLETE', r.get('dist_to_new_stadium_m') or 0))
json.dump({'generated_by': 'stage5_small_structures.py', 'sources': ['OpenStreetMap snapshot 2026-12-03 (ODbL)', 'Esri World Imagery orthophoto, consulted for reference only (capture date not stated by the service), not stored in the repository'],
           'notes': 'osm_last_edit is the last OSM edit, NOT a survey date. No street-level photographs were collected: function is UNKNOWN unless an OSM tag states it.', 'objects': registry},
          open(ROOT + '/outputs/urban-registry-v6.json', 'w'), indent=1, ensure_ascii=False)
bpy.ops.wm.save_as_mainfile(filepath=P)
print('JSON' + json.dumps({'corrected': changed, 'registry': len(registry)}))
