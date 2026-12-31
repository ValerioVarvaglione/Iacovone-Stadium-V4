#!/usr/bin/env bash
# Reproduces every number in docs/v10/exp/PAYLOAD_PLAN.md. Static analysis only (no browser). Read-only on production files; writes COPIES to work/v10/exp/payload/.
# Requires: node (viewer node_modules: @gltf-transform, meshoptimizer, sharp), python3 with PIL+numpy, avifenc/avifdec. Run heavy steps one at a time (M1 8 GB).
set -euo pipefail
R=/Users/valerio/Desktop/Iacovone/01-Repository/Iacovone-Stadium-V4; V=$R/outputs/iacovone-viewer; H=$R/outputs/v10-experiment/payload; W=$R/work/v10/exp/payload; D=$H/data
mkdir -p "$W/snap" "$D"; cd "$H"
PROD=$V/public/iacovone-v4-professional-web.glb
# 1. inventory of the published build + GLB breakdown
node inventory-dist.mjs "$V/dist-pages" "$D/dist-pages-inventory.json" > /dev/null
node glb-audit.mjs "$PROD" "$D/prod-audit.json" > /dev/null
node glb-transfer.mjs "$PROD"
node attr-usage.mjs "$PROD" "$D/prod-attr-usage.json"
node split-analysis.mjs "$PROD" "$D/prod-split.json"
# 2. snapshot of the (moving) experimental GLBs, then audit each
cp -p "$V"/public/v10/*-web.glb "$W/snap/"
for f in "$W"/snap/*-web.glb; do n=$(basename "$f" -web.glb); node glb-audit.mjs "$f" "$D/$n-audit.json" > /dev/null; node attr-usage.mjs "$f" "$D/$n-attr-usage.json" > /dev/null; done
# 3. experiments on copies
node extract-textures.mjs "$PROD" "$W/tex-orig"
python3 -I tex-experiment.py "$W/tex-orig" "$W/tex-tmp" "$D/tex-experiment.json"        # slow (AVIF on 2560x1700): ~6 min, run in background
python3 -I tex-downscale.py "$W/tex-orig" "$D/tex-downscale.json"
python3 -I hdr-experiment.py "$V/public/hdri/sky_day_1k.hdr" "$W/hdr" "$D/hdr-experiment.json"
for c in "23 23" "16 23" "15 17" "14 23" "16 18" "14 14"; do node geom-quant-experiment.mjs "$PROD" "$W/geom" $c; done | tee "$D/geom-quant-experiment.log"
node apply-recompress.mjs "$PROD" "$W/E1_png2jpeg92.glb" "$W/img-q92" --png2jpeg=92 | tee "$D/apply-E1.log"
python3 -I tex-measure.py "$W/tex-orig" "$W/img-q92" "$D/tex-measure-q92.json"
node apply-recompress.mjs "$PROD" "$W/E123_combined.glb" "$W/img-q92b" --png2jpeg=92 --pos=15 --uv=17 | tee -a "$D/apply-E1.log"
node glb-diff.mjs "$PROD" "$W/E123_combined.glb" > "$D/glb-diff-E123.json"
( cd "$V/lab" && node validate-glb.mjs "$W/E123_combined.glb" | grep -E '"(errors|warnings)"' )
# 4. JS attribution per module (scratch build outside dist-*)
PAYLOAD_OUT=/private/tmp/claude-501/s/742971646183/scratchpad/jsbuild "$V/node_modules/.bin/vite" build --config "$H/vite.payload.config.mjs" > /dev/null && node js-modules.mjs /private/tmp/claude-501/s/742971646183/scratchpad/jsbuild > "$D/js-modules.txt"
