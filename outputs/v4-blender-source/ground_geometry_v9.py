"""V9 ground reconstruction — 2D geometry (shapely), run OUTSIDE Blender with the build venv:  work/venv-geo/bin/python ground_geometry_v9.py
Root-cause fix for the live-build ground defects (fragmented pavements, overlapping kerbs at junctions, stray triangles, roads ending abruptly):
the V7 pavement was derived piece by piece from independent road strips (one quad chain per OSM way, no junction logic), so every junction was an overlap of
rectangles and every cut left a fragment. Here the road network is treated as ONE region:
   carriageway  = union of every way buffered to its class width (flat caps, round joins) -> morphological closing (r = 4.5 m) which gives real junction fillets
                  and removes slivers between near-parallel ways -> minus the stadium forecourt and the parking lots (they have their own surface)
   pavement     = (carriageway buffered by the walk width) - carriageway, only along classes that normally have one, minus buildings (+0.6 m), forecourt, parking, other roads
   kerb         = thin ring (0.18 m) on the carriageway edge, only where there is a pavement
   markings     = dashed centre line on tertiary roads, away from junctions (ESTIMATED: OSM carries no marking data)
   footways     = OSM footway/path/pedestrian strips, minus carriageways and buildings
Nothing is invented about where roads or buildings are: only OSM ways (via the V4 registration) and class-typical widths (ESTIMATED).
Input : v9_data/ground_input.json (extract_ground_v9.py inside Blender, frozen from the V7 .blend) + v9_data/road_tags.json (OSM highway class per way)     Output: work/v9/ground_polys.json (+ preview png)"""
import json, math, os, sys
from shapely.geometry import LineString, Polygon, MultiPolygon, Point, box
from shapely.ops import unary_union
from shapely import set_precision

HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.abspath(os.path.join(HERE, '..', '..')); W = ROOT + '/work/v9/'; os.makedirs(W, exist_ok=True)
g = json.load(open(HERE + '/v9_data/ground_input.json')); tags = json.load(open(HERE + '/v9_data/road_tags.json'))     # frozen inputs (extract_ground_v9.py, read from the V7 .blend)

# class -> (carriageway width m, pavement width m or 0) — typical Italian urban values, ESTIMATED (no width/sidewalk tags in the OSM extract)
CLASS = {'tertiary': (9.0, 2.6), 'secondary': (10.0, 2.8), 'residential': (7.0, 2.2), 'unclassified': (6.5, 1.8), 'service': (4.5, 0.0), 'track': (3.5, 0.0)}
CLOSE_R, KERB_W, MARK_SKIP, SEG, SIMPLIFY = 4.5, 0.18, 10.0, 6.0, 0.14      # SIMPLIFY: max 14 cm chord error on the fillet arcs (keeps the triangle budget)

def polys(geom):
    if geom.is_empty: return []
    if isinstance(geom, Polygon): return [geom]
    return [p for p in getattr(geom, 'geoms', []) for p in polys(p)]

roads = []
for r in g['roads']:
    cls = tags.get(r['id'], {}).get('highway', 'residential')
    wd, wk = CLASS.get(cls, CLASS['residential'])
    roads.append((r['id'], cls, wd, wk, LineString(r['pts'])))

buildings = unary_union([Polygon(p).buffer(0) for b in g['buildings'] for p in b['polys'] if len(p) >= 3]).buffer(0.6)
forecourt = unary_union([Polygon(p).buffer(0) for p in g['forecourt'] if len(p) >= 3])
parking = unary_union([Polygon(p['pts']).buffer(0) for p in g['parking'] if len(p['pts']) >= 3])
# the field of play / Campo B keep their own surface
cb = g.get('campoB_bbox'); campoB = box(cb[0] - 12, cb[1] - 14, cb[2] + 12, cb[3] + 14) if cb else Polygon()
exclusion = unary_union([forecourt.buffer(0.5), parking, campoB])

# --- carriageway: one region, closed to give junction fillets ---------------------------------------------------------------------------
raw = unary_union([ls.buffer(wd / 2, cap_style='flat', join_style='round', quad_segs=8) for _, _, wd, _, ls in roads])
closed = raw.buffer(CLOSE_R, quad_segs=10).buffer(-CLOSE_R, quad_segs=10)
asphalt = closed.difference(exclusion).buffer(0).simplify(SIMPLIFY)
asphalt = unary_union([p for p in polys(asphalt) if p.area > 6.0])          # no fragments

# --- pavements ---------------------------------------------------------------------------------------------------------------------------
walks = []
for _, cls, wd, wk, ls in roads:
    if wk <= 0: continue
    walks.append(ls.buffer(wd / 2 + KERB_W + wk, cap_style='flat', join_style='round', quad_segs=8))
walk_zone = unary_union(walks).buffer(CLOSE_R * 0.6, quad_segs=8).buffer(-CLOSE_R * 0.6, quad_segs=8)
walk = walk_zone.difference(asphalt.buffer(KERB_W)).difference(exclusion).difference(buildings).buffer(0).simplify(SIMPLIFY)
walk = unary_union([p for p in polys(walk) if p.area > 4.0 and p.length / max(p.area, 0.1) < 3.0 * 2.0])    # drop slivers / hairline remnants
kerb = asphalt.buffer(KERB_W, quad_segs=6).difference(asphalt).intersection(walk.buffer(0.02)).buffer(0)
kerb = unary_union([p for p in polys(kerb) if p.area > 0.15])

# --- footways ----------------------------------------------------------------------------------------------------------------------------
foot = unary_union([LineString(f['pts']).buffer(f['width'] / 2, cap_style='flat', join_style='round') for f in g['footways']])
foot = foot.difference(asphalt.buffer(0.1)).difference(buildings).difference(walk.buffer(0.05)).difference(exclusion).buffer(0)
foot = unary_union([p for p in polys(foot) if p.area > 2.0])

# --- centre-line dashes on tertiary roads, never inside a junction -------------------------------------------------------------------------
junction = unary_union([Point(p).buffer(MARK_SKIP) for _, _, _, _, ls in roads for p in ls.coords[:1] + ls.coords[-1:]]) if roads else Polygon()
# interior intersections between different ways (vertices shared with another way)
from collections import Counter
cnt = Counter((round(p[0], 1), round(p[1], 1)) for _, _, _, _, ls in roads for p in ls.coords)
shared = [Point(k).buffer(MARK_SKIP + 3) for k, v in cnt.items() if v > 1]
junction = unary_union([junction] + shared) if shared else junction
marks = []
for rid, cls, wd, wk, ls in roads:
    if cls != 'tertiary': continue
    L = ls.length; s = SEG
    while s + 3.0 < L - SEG:
        a, b = ls.interpolate(s), ls.interpolate(s + 3.0)
        seg = LineString([a, b]).buffer(0.08, cap_style='flat')
        if not seg.intersects(junction) and seg.within(asphalt): marks.append(seg)
        s += 9.0

def enc(geom, z=None):
    out = []
    for p in polys(geom):
        p = Polygon(p.exterior.coords, [h.coords for h in p.interiors])
        out.append({'ext': [[round(x, 3), round(y, 3)] for x, y in p.exterior.coords[:-1]], 'holes': [[[round(x, 3), round(y, 3)] for x, y in h.coords[:-1]] for h in p.interiors]})
    return out

res = {'asphalt': enc(asphalt), 'walk': enc(walk), 'kerb': enc(kerb), 'footway': enc(foot), 'marking': enc(unary_union(marks)) if marks else [],
       'params': {'class': CLASS, 'close_r': CLOSE_R, 'kerb_w': KERB_W}}
stats = {k: {'polys': len(v), 'verts': sum(len(p['ext']) + sum(len(h) for h in p['holes']) for p in v), 'area_m2': round({'asphalt': asphalt, 'walk': walk, 'kerb': kerb, 'footway': foot}.get(k, Polygon()).area, 1)} for k, v in res.items() if k != 'params'}
json.dump(res, open(W + 'ground_polys.json', 'w'))
print('STATS', json.dumps(stats))

# --- preview (PIL): plan view 760 x 760 m around the stadium -------------------------------------------------------------------------------
try:
    from PIL import Image, ImageDraw
    S, R = 1.4, 380; N = int(2 * R * S); im = Image.new('RGB', (N, N), (112, 104, 82)); d = ImageDraw.Draw(im)
    tx = lambda p: ((p[0] + R) * S, (R - p[1]) * S)
    def fill(layer, col):
        for p in layer:
            d.polygon([tx(q) for q in p['ext']], fill=col)
            for h in p['holes']: d.polygon([tx(q) for q in h], fill=(112, 104, 82))
    fill(res['asphalt'], (52, 54, 58)); fill(res['walk'], (176, 170, 158)); fill(res['kerb'], (225, 222, 214)); fill(res['footway'], (190, 180, 150)); fill(res['marking'], (240, 240, 235))
    for b in g['buildings']:
        for p in b['polys']: d.polygon([tx(q) for q in p], fill=(150, 110, 100))
    for p in g['forecourt']: d.polygon([tx(q) for q in p], fill=(70, 72, 76))
    im.save(W + 'ground_preview.png'); print('preview', W + 'ground_preview.png')
except Exception as e:
    print('no preview', e)
