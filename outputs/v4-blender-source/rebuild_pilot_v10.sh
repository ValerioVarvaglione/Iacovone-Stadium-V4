#!/bin/zsh
# V10 pilot rebuild on a COPY of the blend: stage17 -> stage8 -> export -> optimise -> public/v10 (dev only). Usage: work/v10/rebuild.sh
set -e
R=$HOME/Desktop/Iacovone/01-Repository/Iacovone-Stadium-V4; W=$R/work/v10; B=/Applications/Blender.app/Contents/MacOS/Blender
cp $R/outputs/iacovone-v4-professional.blend $W/pilot.blend
export IAC_BLEND=$W/pilot.blend IAC_GLB=$W/pilot.glb
cd $R/outputs/v4-blender-source
$B -b --python stage17_building_photo_v10.py 2>&1 | grep -E "^JSON|Error|Traceback|File " || true
$B -b --python stage8_semantic_categories.py 2>&1 | grep -E "Error|Traceback" || true
$B -b --python stage3_export.py 2>&1 | grep -E 'EXPORTED|Error|Traceback' || true
cd $R/outputs/iacovone-viewer && node scripts/optimize-v4.mjs $W/pilot.glb $W/pilot-web.glb | tail -1 | cut -c1-200
rm -f public/pilot-web.glb; cp $W/pilot-web.glb public/v10/pilot-web.glb; ls -l public/v10/pilot-web.glb      # optimize-v4.mjs also copies its output into public/: that stray copy is removed first
