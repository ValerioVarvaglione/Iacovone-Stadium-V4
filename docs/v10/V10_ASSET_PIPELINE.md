# V10 — Pipeline degli asset (stato dopo i campioni)

Stato: **parziale: solo ciò che i campioni hanno richiesto.** Gli obiettivi del brief (GLB 4–6 MB, build hero 5–8 MB, caricamento progressivo, split semantico, KTX2 solo se davvero utile) sono **OBIETTIVI, non risultati**: oggi il GLB è 9.406.488 B (V9) e 9.702.044 B con il pilota.

## Cambiamenti alla pipeline Blender (retrocompatibili)
- `stage17_building_photo_v10.py`: nuovo stadio dopo stage16; riusa gli helper di stage16 eseguendone le definizioni senza il ciclo principale (nessuna duplicazione, ma dipende dalla riga `# ---- materials` di stage16).
- `stage8_semantic_categories.py`, `stage3_export.py`: accettano `IAC_BLEND` e `IAC_GLB` (variabili d'ambiente) per lavorare su una **copia** del `.blend` (31 MB) senza toccare il file V9; senza variabili il comportamento è identico.
- `pilot_atlas_v10.py`: le celle V9 restano gli stessi pixel prima della codifica JPEG; 4 celle nuove nella riga libera. Riscrive `pbr/pilot_atlas_*.jpg` (tracciati): `color` 150.126 → 219.713 B, `normal` 84.724 → 120.716 B (la riga vuota si comprimeva molto bene). Nel GLB ottimizzato l'atlante passa da 44.734+18.532 B a 68.992+25.892 B.
- `rebuild_pilot_v10.sh`: stage17 → stage8 → export → ottimizzazione su copia → `public/v10/pilot-web.glb`. Nota: `optimize-v4.mjs` copia il suo output anche in `public/`: lo script rimuove quella copia.
- Il GLB V9 e il `.blend` V9 **non sono stati modificati**.

## Dove va il peso (pilota)
| Voce | Byte (GLB ottimizzato) |
|---|---|
| atlante (colore+normale+orm) | +31 KB |
| geometrie `URB_pilot_397712292_LOD0/1/2` (non compresse: 459+169+8 KB) | ≈ +250 KB compressi |
| totale | +295.556 B |
Riduzioni possibili (non eseguite): rumore minore nelle celle nuove dell'atlante (≈ −20 KB); LOD1 più magro (le finestre come decal sono ≈ 70 % dei triangoli); unire LOD0 e finestre ripetute con istanze; ricomprimere il LOD0 del primo pilota V9 (8.012 triangoli). Il recupero vero per arrivare a 4–6 MB è altrove (texture del terreno e PBR ≈ 3,7 MB totali, vedi `V9_ASSET_PIPELINE.md`) e va deciso a parte.

## Caricamento
Il modello di produzione resta uno solo. Il campione si carica con `?glb=<nome>` solo nel dev server o nella build LAN (`VITE_PILOT_PREVIEW=1`); nella build pubblica il codice è eliminato (audit `ok: true`, `glbReferencedInCode` solo il GLB di produzione).

## Non fatto
KTX2 (già valutato e scartato in V9 con numeri; riaprire solo con dati da telefono reale); caricamento progressivo; split semantico del GLB; budget 4–6 MB.
