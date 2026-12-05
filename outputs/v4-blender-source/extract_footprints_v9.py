"""Ordered OSM footprint ring + height of every active building (Blender, run on the V7 .blend). Output: v9_data/footprints.json
The ring is chained from the bottom edges of the body mesh (z < 0.1 m); holes (courtyards) are returned as extra rings."""
import bpy, bmesh, json, os, re, collections
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
out = {}
for o in bpy.data.objects:
    if o.type != 'MESH' or not re.match(r'^URB_building_\d+$', o.name) or any(c.name.startswith('ARCHIVE') for c in o.users_collection): continue
    W = o.matrix_world; me = o.data
    pts = {v.index: (round((W @ v.co).x, 3), round((W @ v.co).y, 3)) for v in me.vertices if (W @ v.co).z < 0.1}
    zmax = max((W @ v.co).z for v in me.vertices)
    adj = collections.defaultdict(set)
    for e in me.edges:
        a, b = e.vertices
        if a in pts and b in pts and pts[a] != pts[b]: adj[pts[a]].add(pts[b]); adj[pts[b]].add(pts[a])
    rings, used = [], set()
    for start in list(adj):
        if start in used: continue
        ring, cur, prev = [start], start, None; used.add(start)
        while True:
            nxt = [n for n in adj[cur] if n != prev and n not in used]
            if not nxt: break
            prev, cur = cur, nxt[0]; ring.append(cur); used.add(cur)
        if len(ring) >= 3: rings.append(ring)
    rings.sort(key=lambda r: -abs(sum(r[i][0] * r[(i + 1) % len(r)][1] - r[(i + 1) % len(r)][0] * r[i][1] for i in range(len(r)))))
    out[o.name[13:]] = {'rings': rings, 'zmax': round(zmax, 2), 'zone': o.get('zone'), 'dist': o.get('dist_to_stadium_m')}
json.dump(out, open(ROOT + '/outputs/v4-blender-source/v9_data/footprints.json', 'w'))
print('JSON' + json.dumps({'buildings': len(out), 'multi_ring': sum(1 for v in out.values() if len(v['rings']) > 1), 'no_ring': [k for k, v in out.items() if not v['rings']]}))
