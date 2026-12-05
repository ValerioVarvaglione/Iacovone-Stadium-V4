#!/bin/zsh
# Anteprima locale V9 (nessuna pubblicazione su GitHub Pages). Ricostruisce il viewer a ogni avvio, così la build non è mai vecchia.
# Parametri utili nell'URL: ?debug=1 (diagnostica + "Copia report JSON") · ?quality=LOW|MEDIUM|HIGH|ULTRA · ?renderer=webgl · ?intro=0
cd "$(dirname "$0")/iacovone-viewer"
[ -d node_modules ] || npm install
npm run build
python3 start_viewer_v9.py
