"""Stage 8 (V7) — semantic category of every exported mesh, written in Blender (custom property `v7_category` → glTF extras).

V6 had `v6_group` (13 fine groups). V7 adds the explicit semantic layer that drives the per-mode visibility matrix:
  FOUNDATION · STRUCTURE · FACADE · ROOF · ROOF_TRUSSES · ROOF_ATTACHMENTS · GRANDSTANDS · SEATS · SIGNAGE · SCOREBOARD · FLOODLIGHTS · PITCH · URBAN_CONTEXT
and, for everything that hangs from something else, the category of its host (`v7_host`): the viewer shows a hung object exactly when its host is shown
(no geometric/height threshold is involved: V6 regression "LED screen floating in sector mode" came from a missing host, not from a height).
Run: blender -b --python stage8_semantic_categories.py   (last stage before the export)"""
import bpy, json, os, re
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..')); P = os.environ.get('IAC_BLEND', ROOT + '/outputs/iacovone-v4-professional.blend')   # V10: IAC_BLEND lets a pilot run on a copy
bpy.ops.wm.open_mainfile(filepath=P)

# fine group (v6_group, written by stage4/stage7) → semantic category. envelope_base (ground-floor plinth, glazing, reveal) is load-bearing envelope: STRUCTURE.
BY_GROUP = {'foundation': 'FOUNDATION', 'structure': 'STRUCTURE', 'pillars': 'STRUCTURE', 'envelope_base': 'STRUCTURE', 'lower_stand': 'GRANDSTANDS', 'upper_stand': 'GRANDSTANDS',
            'accesses': 'GRANDSTANDS', 'facade_skin': 'FACADE', 'roof': 'ROOF', 'trusses': 'ROOF_TRUSSES', 'seats': 'SEATS', 'pitch': 'PITCH', 'urban': 'URBAN_CONTEXT'}
# name overrides for the hung elements (they were lumped with the roof or the skin in V6)
OVERRIDES = [(r'^LIGHT_V4_floodlight', 'FLOODLIGHTS'), (r'^SIGN_screen', 'SCOREBOARD'), (r'^SIGN', 'SIGNAGE'), (r'^ROOF_V7_', 'ROOF_ATTACHMENTS')]
HOST = {'ROOF_TRUSSES': 'ROOF', 'ROOF_ATTACHMENTS': 'ROOF', 'FLOODLIGHTS': 'ROOF', 'SCOREBOARD': 'ROOF', 'SIGNAGE': 'FACADE'}
counts, missing = {}, []
for o in bpy.data.objects:
    if o.type != 'MESH' or any(c.name.startswith('ARCHIVE') for c in o.users_collection): continue
    cat = next((c for rx, c in OVERRIDES if re.match(rx, o.name)), None) or BY_GROUP.get(o.get('v6_group'))
    if not cat: missing.append(o.name); continue
    o['v7_category'] = cat; o['v7_host'] = HOST.get(cat, cat); counts[cat] = counts.get(cat, 0) + 1
bpy.ops.wm.save_as_mainfile(filepath=P)
print('JSON' + json.dumps({'categories': counts, 'unclassified': missing[:20], 'unclassified_n': len(missing)}))
