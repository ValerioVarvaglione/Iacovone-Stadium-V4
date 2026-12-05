"""Dump the 2D ground data of the current Blender source (roads recovered as centre-lines, building footprints, parking, forecourt) for the V9 geometry rebuild."""
import bpy, json, os, re
from mathutils import Vector
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
out = {'roads': [], 'footways': [], 'buildings': [], 'parking': [], 'forecourt': [], 'campoB_area': [], 'terrain_z': None}
active = lambda o: not any(c.name.startswith('ARCHIVE') for c in o.users_collection)
for o in bpy.data.objects:
    if o.type != 'MESH' or not active(o): continue
    W = o.matrix_world; me = o.data
    if o.name.startswith('URB_road_'):
        pts = []; widths = []
        for p in me.polygons:
            if len(p.vertices) != 4: continue
            s0, s1, s2, s3 = [W @ me.vertices[i].co for i in sorted(p.vertices)]
            a = (s0 + s1) / 2; b = (s2 + s3) / 2; widths.append((s0 - s1).length)
            if not pts or (pts[-1] - a).length > 0.08: pts.append(a)
            pts.append(b)
        if not pts: continue
        quads = [[Vector((pts[0].x, pts[0].y, pts[0].z))] * 4]
        rec = {'id': o.name[9:], 'width': round(sum(widths) / len(widths), 2), 'pts': [[round(p.x, 2), round(p.y, 2)] for p in pts], 'z': round(quads[0][0].z, 3)}
        kind = 'footways' if any(c.name == 'SIDEWALKS' for c in o.users_collection) else 'roads'
        out[kind].append(rec)
    elif o.name.startswith('URB_building_'):
        polys = []
        for p in me.polygons:
            n = (W.to_3x3() @ p.normal)
            if abs(n.z) > 0.95: polys.append([[round((W @ me.vertices[i].co).x, 2), round((W @ me.vertices[i].co).y, 2)] for i in p.vertices])
        zs = [(W @ v.co).z for v in me.vertices]
        out['buildings'].append({'id': o.name[13:], 'polys': polys, 'zmax': round(max(zs), 2), 'zmin': round(min(zs), 2), 'zone': o.get('zone')})
    elif o.name.startswith('URB_parking_'):
        out['parking'].append({'id': o.name[12:], 'pts': [[round((W @ me.vertices[i].co).x, 2), round((W @ me.vertices[i].co).y, 2)] for i in me.polygons[0].vertices]})
    elif o.name == 'ENV_asphalt_forecourt':
        out['forecourt'] = [[[round((W @ me.vertices[i].co).x, 2), round((W @ me.vertices[i].co).y, 2)] for i in p.vertices] for p in me.polygons if (W.to_3x3() @ p.normal).z > 0.9]
    elif o.name.startswith('URB_campoB_area_') or o.name.startswith('URB_campoB_fence_'):
        pass
t = bpy.data.objects.get('URB_terrain')
if t: ws = [t.matrix_world @ v.co for v in t.data.vertices]; out['terrain_z'] = [round(min(w.z for w in ws), 3), round(max(w.z for w in ws), 3), round(max(w.x for w in ws)), round(max(w.y for w in ws))]
campo = [o for o in bpy.data.objects if o.name.startswith('URB_campoB_') and o.type == 'MESH']
xs = [(o.matrix_world @ v.co) for o in campo for v in o.data.vertices]
out['campoB_bbox'] = [min(p.x for p in xs), min(p.y for p in xs), max(p.x for p in xs), max(p.y for p in xs)] if xs else None
os.makedirs(ROOT + '/outputs/v4-blender-source/v9_data', exist_ok=True)
json.dump(out, open(ROOT + '/outputs/v4-blender-source/v9_data/ground_input.json', 'w'))
print('JSON' + json.dumps({k: (len(v) if isinstance(v, list) else v) for k, v in out.items()}))
