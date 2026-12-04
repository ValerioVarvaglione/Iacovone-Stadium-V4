#!/bin/zsh
# Fast rebuild of the tail of the pipeline on the current outputs/iacovone-v4-professional.blend: <stages...> then stage8 (categories), export, optimise.
# usage: ./rebuild_tail.sh stage9_pitch_v7.py [stageN.py ...]
set -e
cd "$(dirname "$0")"
B=/Applications/Blender.app/Contents/MacOS/Blender
for s in "$@"; do $B -b --python $s | grep -E "^JSON|Error|Traceback" || true; done
$B -b --python stage8_semantic_categories.py | grep -E "^JSON|Error|Traceback" || true
$B -b --python stage3_export.py | grep -E 'EXPORTED|Error|Traceback' || true
(cd ../iacovone-viewer && node scripts/optimize-v4.mjs ../iacovone-v4-professional.glb ../iacovone-v4-professional-web.glb | tail -1)
