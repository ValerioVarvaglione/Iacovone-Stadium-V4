#!/bin/zsh
# Rebuilds outputs/iacovone-v4-professional.blend / .glb / -web.glb from the untouched outputs/iacovone-v5-1.blend (Blender 4.5 headless).
set -e
cd "$(dirname "$0")"
B=/Applications/Blender.app/Contents/MacOS/Blender
$B -b --python stage1_urban.py   | grep -E '^JSON|Error|Traceback' || true
$B -b --python stage1b_geo_mirror.py | grep -E '^JSON|Error|Traceback' || true
$B -b --python stage2_stadium.py | grep -E '^JSON|Error|Traceback' || true
$B -b --python stage4_structure.py | grep -E "^JSON|Error|Traceback" || true
$B -b --python stage5_small_structures.py | grep -E "^JSON|Error|Traceback" || true
$B -b --python stage6_pbr_sample.py | grep -E "^JSON|Error|Traceback" || true
$B -b --python stage7_roof_trusses.py | grep -E "^JSON|Error|Traceback" || true
$B -b --python stage9_pitch_v7.py | grep -E "^JSON|Error|Traceback" || true
$B -b --python stage10_surfaces_v7.py | grep -E "^JSON|Error|Traceback" || true
$B -b --python stage11_ao_vertex_v7.py | grep -E "^JSON|Error|Traceback" || true
$B -b --python stage12_backdrop_v7.py | grep -E "^JSON|Error|Traceback" || true
$B -b --python stage13_ground_v7.py | grep -E "^JSON|Error|Traceback" || true
# V9: ground rebuilt at the root (needs work/venv-geo: python3 -m venv work/venv-geo && work/venv-geo/bin/pip install shapely numpy pillow)
../../work/venv-geo/bin/python ground_geometry_v9.py | grep -E "^STATS|Error|Traceback" || true
$B -b --python stage14_ground_v9.py | grep -E "^JSON|Error|Traceback" || true
../../work/venv-geo/bin/python terrain_geometry_v9.py | grep -E "^TERRAIN|Error|Traceback" || true
$B -b --python stage15_terrain_v9.py | grep -E "^JSON|Error|Traceback" || true
# V9 building pilot + extension (needs work/v9 footprints: extract_footprints_v9.py output is frozen in v9_data/footprints.json, atlas in pbr/)
$B -b --python stage16_building_pilot_v9.py | grep -E "^JSON|Error|Traceback" || true
$B -b --python stage8_semantic_categories.py | grep -E "^JSON|Error|Traceback" || true
$B -b --python stage3_export.py  | grep -E 'EXPORTED|Error|Traceback' || true
(cd ../../outputs/iacovone-viewer && node scripts/optimize-v4.mjs ../iacovone-v4-professional.glb ../iacovone-v4-professional-web.glb | tail -1)
