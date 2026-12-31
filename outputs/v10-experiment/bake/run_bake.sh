#!/bin/zsh
# R2 BAKING SAMPLE: Cycles bake under the shared Blender lock. Usage: run_bake.sh [normal|ao|col|orm|lm|hp|all ...]
R=$HOME/Desktop/Iacovone/01-Repository/Iacovone-Stadium-V4; B=/Applications/Blender.app/Contents/MacOS/Blender; LOCK=/private/tmp/claude-501/blender.lock
mkdir -p /private/tmp/claude-501 $R/work/v10/exp/bake
until mkdir $LOCK 2>/dev/null; do sleep 3; done; trap 'rmdir $LOCK 2>/dev/null' EXIT INT TERM
$B -b --python $R/outputs/v10-experiment/bake/bake_sample.py -- "${@:-all}" 2>&1 | grep -E "^JSON|^saved|^EXPORTED|Error|Traceback|File |line |rror" 
