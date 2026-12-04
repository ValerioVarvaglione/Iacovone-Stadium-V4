#!/bin/zsh
# Anteprima locale V7 (nessuna pubblicazione). Ricostruisce il viewer se manca la build.
cd "$(dirname "$0")/iacovone-viewer"
[ -f dist-premium/index.html ] || npm run build
python3 start_viewer_v7.py
