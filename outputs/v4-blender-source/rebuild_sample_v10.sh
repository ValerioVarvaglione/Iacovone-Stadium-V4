#!/bin/zsh
# V10 refinement sample rebuild on a COPY of the blend: stage17 (photo building) -> stage18 (architecture sample) -> stage8 -> export -> optimise -> public/v10/sample-web.glb (dev / LAN preview only, ?glb=sample).
set -e
R=$HOME/Desktop/Iacovone/01-Repository/Iacovone-Stadium-V4; W=$R/work/v10; B=/Applications/Blender.app/Contents/MacOS/Blender
cp $R/outputs/iacovone-v4-professional.blend $W/sample.blend
export IAC_BLEND=$W/sample.blend IAC_GLB=$W/sample.glb
cd $R/outputs/v4-blender-source
$B -b --python stage17_building_photo_v10.py 2>&1 | grep -E "^JSON|Error|Traceback|File " || true
$B -b --python stage18_architecture_sample_v10.py 2>&1 | grep -E "^JSON|Error|Traceback|File |line " || true
$B -b --python stage8_semantic_categories.py 2>&1 | grep -E "Error|Traceback" || true
$B -b --python stage3_export.py 2>&1 | grep -E 'EXPORTED|Error|Traceback' || true
cd $R/outputs/iacovone-viewer && node scripts/optimize-v4.mjs $W/sample.glb $W/sample-web.glb | tail -1 | cut -c1-200
rm -f public/sample-web.glb; cp $W/sample-web.glb public/v10/sample-web.glb; ls -l public/v10/sample-web.glb
