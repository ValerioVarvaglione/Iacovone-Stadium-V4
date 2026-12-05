"""Stage 10 (V7 · C) — real PBR for the ground surfaces and the stand concrete, replacing the 128 px "baked" placeholder bitmaps of V4 and the viewer-side overrides.
 URB_ground (open terrain)      ambientCG Ground102  CC0 · tile 3.2 m · neutral tint
 URB_asphalt / URB_parking      ambientCG Asphalt031 CC0 · tile 2.4 m (parking lighter)
 M_Asphalt.001 (forecourt)      ambientCG Asphalt031 CC0 · tile 3.0 m, darker
 URB_walk (pavements)           ambientCG PavingStones136 CC0 · tile 2.0 m
 URB_field (Campo B turf)       ambientCG Grass005 CC0 · tile 2.0 m, lighter tint
 M_Concrete.004 (lower rake, plinth, dugout bases)  ambientCG Concrete034 CC0 · tile 2.0 m (the stand concrete of V6)
UVs: world-axis box projection in metres / tile (real-world scale, no stretching). Maps: pbr/*.jpg from prepare_pbr.py.
Run: blender -b --python stage10_surfaces_v7.py   (after stage9)"""
import bpy, json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from pbrlib import make_pbr, box_uv
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..')); P = ROOT + '/outputs/iacovone-v4-professional.blend'
bpy.ops.wm.open_mainfile(filepath=P)
PLAN = {  # material -> (pbr set, tint, tile m, normal strength)
    'URB_ground': ('ground', (0.90, 0.92, 0.78), 3.2, 0.8),
    'URB_asphalt': ('asphalt', (0.60, 0.60, 0.62), 2.4, 1.0),
    'URB_parking': ('asphalt', (0.82, 0.82, 0.84), 2.4, 1.0),
    'M_Asphalt.001': ('asphalt', (0.50, 0.50, 0.52), 3.0, 1.0),
    'URB_walk': ('paving', (0.80, 0.82, 0.87), 2.0, 1.0),
    'URB_field': ('grass_field', (0.70, 0.82, 0.50), 2.0, 0.8),
    'M_Concrete.004': ('concrete', (0.92, 0.92, 0.93), 2.0, 1.0),
}
done, projected = {}, 0
for name, (prefix, tint, tile, ns) in PLAN.items():
    m = bpy.data.materials.get(name)
    if not m: continue
    make_pbr(m, prefix, tint=tint, normal_strength=ns); m['v7_tile_m'] = tile; done[name] = prefix
    for o in bpy.data.objects:
        if o.type == 'MESH' and any(s.material is m for s in o.material_slots) and not any(c.name.startswith('ARCHIVE') for c in o.users_collection):
            box_uv(o, tile); projected += 1
bpy.ops.wm.save_as_mainfile(filepath=P)
print('JSON' + json.dumps({'materials': done, 'objects_projected': projected}))
