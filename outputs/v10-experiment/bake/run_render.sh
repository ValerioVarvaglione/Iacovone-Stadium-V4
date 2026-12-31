#!/bin/zsh
# R2 BAKING: Cycles HP-vs-LP comparison renders under the shared Blender lock.
R=$HOME/Desktop/Iacovone/01-Repository/Iacovone-Stadium-V4; B=/Applications/Blender.app/Contents/MacOS/Blender; LOCK=/private/tmp/claude-501/blender.lock
until mkdir $LOCK 2>/dev/null; do sleep 3; done; trap 'rmdir $LOCK 2>/dev/null' EXIT INT TERM
$B -b --python $R/outputs/v10-experiment/bake/render_compare.py -- "$@" > $R/work/v10/exp/bake/render.full.log 2>&1; grep -E "^JSON|Error|Traceback|File |line " $R/work/v10/exp/bake/render.full.log
