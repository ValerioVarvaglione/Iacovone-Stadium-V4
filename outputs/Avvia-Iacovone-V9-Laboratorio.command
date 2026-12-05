#!/bin/zsh
# Laboratorio di rendering V9 (isolato dal viewer di produzione): confronto three WebGL / WebGPU / Babylon e test KTX2.
# Apre http://127.0.0.1:5301/?lib=three-webgl  (altri: three-webgpu, three-webgpu-webgl2, babylon-webgpu; &glb=etc1s-all.glb; &tsl=1)
cd "$(dirname "$0")/iacovone-viewer/lab"
[ -d node_modules ] || npm install
[ -f out/plain.glb ] || node make-plain.mjs
open "http://127.0.0.1:5301/?lib=three-webgl"
npx vite --config vite.config.js
