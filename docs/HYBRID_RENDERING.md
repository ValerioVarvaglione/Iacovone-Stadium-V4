# Rendering ibrido — ricerca (non implementato)

Idea: affiancare al modello interattivo viste pre-renderizzate (panorami Cycles/Blender) per i posti, per ottenere una qualità fotografica nell'anteprima.

## Principi
1. **Indipendente dal motore di selezione.** La selezione resta su ID del modello 3D e inventario; il panorama è solo un'immagine associata a un ID o a un gruppo di posti.
2. **Vista rappresentativa ≠ vista esatta.** Un panorama per ogni posto (15.512) non è realistico; ogni panorama copre un gruppo (settore · anello · gruppo di file · tratto). L'interfaccia deve dire se la vista è «rappresentativa» o «esatta» (già presente per l'anteprima 3D).
3. **Non sostituisce il modello interattivo**: è un livello opzionale con ricaduta sul 3D.

## Stima
- Griglia grezza: 4 settori × 2 anelli × 3 fasce di file × 4 tratti ≈ 96 panorami; a 4096×2048 JPEG/WebP ~ 0,5–1 MB ciascuno → 50–100 MB totali (lazy-loading per settore).
- Render Cycles su M1: da minuti a decine di minuti per panorama (non misurato qui); Blender 4.5.2 è presente in locale.
- Sovrapposizione al viewer: visualizzazione come sfera con camera ferma al posto, con la stessa altezza occhi (1,18 m).

## Rischi
Coerenza visiva con il 3D, peso di download, aggiornamento a ogni modifica del modello (ricalcolo), mancanza di dati ufficiali del impianto: le immagini non devono sembrare foto reali del posto.

Stato: solo ricerca; nessun panorama prodotto in questa passata.
