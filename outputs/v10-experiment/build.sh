#!/bin/zsh
# V10 EXPERIMENT build (isolated from the V9/V10 baseline). Usage: build.sh <name> <stage> [<stage> ...]
#   Copies outputs/iacovone-v4-professional.blend to work/v10/exp/<name>.blend (the baseline file is never written), runs the listed stage scripts
#   (looked up in outputs/v10-experiment/stages/ first, then outputs/v4-blender-source/), then stage8 + stage3 export + optimise
#   -> public/v10/<name>-web.glb (dev server / LAN preview only: ?glb=<name>).  Example:  build.sh exp-env stage17_building_photo_v10 stage19_envelope_v10
# Blender and heavy GPU jobs are serialised with a directory lock (8 GB machine): the build waits for the lock.
set -e
R=$HOME/Desktop/Iacovone/01-Repository/Iacovone-Stadium-V4; W=$R/work/v10/exp; B=/Applications/Blender.app/Contents/MacOS/Blender; N=$1; shift
LOCK=/private/tmp/claude-501/blender.lock; mkdir -p /private/tmp/claude-501
until mkdir $LOCK 2>/dev/null; do sleep 3; done; trap 'rmdir $LOCK 2>/dev/null' EXIT INT TERM
cp $R/outputs/iacovone-v4-professional.blend $W/$N.blend
export IAC_BLEND=$W/$N.blend IAC_GLB=$W/$N.glb IAC_EXP=1
for S in "$@"; do
  F=$R/outputs/v10-experiment/stages/$S.py; [ -f $F ] || F=$R/outputs/v4-blender-source/$S.py
  echo "== $S"; (cd $R/outputs/v4-blender-source && $B -b --python $F 2>&1 | grep -E "^JSON|Error|Traceback|File |line |^EXP" || true)
done
cd $R/outputs/v4-blender-source
$B -b --python stage8_semantic_categories.py 2>&1 | grep -E "Error|Traceback" || true
$B -b --python stage3_export.py 2>&1 | grep -E 'EXPORTED|Error|Traceback' || true
cd $R/outputs/iacovone-viewer && node scripts/optimize-v4.mjs $W/$N.glb $W/$N-web.glb | tail -1 | cut -c1-200
rm -f public/$N-web.glb; cp $W/$N-web.glb public/v10/$N-web.glb; ls -l public/v10/$N-web.glb
