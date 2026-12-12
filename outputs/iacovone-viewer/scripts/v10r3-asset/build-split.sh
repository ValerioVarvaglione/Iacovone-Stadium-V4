#!/bin/zsh
# R3 ASSET: rebuild the mobile-first split of a Blender export WITHOUT Blender (the .glb export of build.sh is the input).
# Usage: scripts/v10r3-asset/build-split.sh <name> <raw-export.glb>      e.g.  build-split.sh r3 ../../work/v10/exp/r2-all.glb
# Writes (all gitignored): work/v10/exp/<name>-web.glb (single file, A/B and fallback), public/v10/<name>-web.glb (copy), public/v10/<name>-{core,ground,context}-web.glb, public/v10/<name>-manifest.json (+ manifest.json = latest)
set -e
cd "${0:A:h}/../.." ; N=$1; RAW=$2; W=../../work/v10/exp
[ -n "$N" ] && [ -f "$RAW" ] || { echo "usage: build-split.sh <name> <raw.glb>"; exit 2; }
node scripts/optimize-v4.mjs "$RAW" "$W/$N-web.glb" --split=public/v10 --no-public-copy | grep -v '^prune' | cut -c1-1200
cp "$W/$N-web.glb" public/v10/$N-web.glb
ls -l public/v10/$N-*.glb public/v10/$N-manifest.json
