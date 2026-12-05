#!/bin/zsh
# Anteprima locale della UI premium mobile + brand SS Taranto Calcio (nessuna pubblicazione). Ricostruisce il viewer se manca la build.
cd "$(dirname "$0")/iacovone-viewer"
[ -f dist-premium/index.html ] || npm run build
python3 start_viewer_premium_brand.py
