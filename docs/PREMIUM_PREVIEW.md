# Premium Interactive Preview — note tecniche

> Aggiornato nel branch `milestone/premium-visual-motion-v2`: percorso di selezione (mappa posti), inventario demo, motore camera, interni e benchmark. Vedi in fondo e i documenti collegati.

Branch `milestone/premium-interactive-preview` (V1), baseline `81152bd` (tag `v5.1-stable`). Il modello 3D (`iacovone-v5-1-web.glb`)
e gli ID dei posti (`src/seat-layout.js`) non sono stati modificati. Il build V5.1 in `outputs/iacovone-viewer/dist/` è intatto.

## Avvio

- macOS: doppio clic su `outputs/Avvia-Iacovone-Premium.command` (serve `dist-premium/` su `127.0.0.1:8765`, porta casuale se occupata).
- Sviluppo: `cd outputs/iacovone-viewer && npm run dev` (porta Vite) · build: `npm run build` (produce `dist-premium/`, ~18 MB).
- Test: `npm test` (34 test: layout posti, architettura V5.1, UI premium, inventario/selezione, director, interni).
- Screenshot: `node --experimental-websocket scripts/capture-screenshots.mjs` (richiede Chrome e il viewer servito) → `docs/premium-screenshots/`.

## Percorso

1. **Esplora lo stadio** — vista esterna con città attenuata ma presente, rotazione automatica breve.
2. **Scegli il settore** — mappa dei settori, poi inquadratura del settore con tetto e facciata che si dissolvono.
3. **Scegli i posti** — mappa interattiva dei posti (zoom, pan, selezione multipla fino a 6, filtri, suggerimento di posti vicini, legenda non solo a colori), poi riepilogo; l'anteprima 3D della visuale è facoltativa e la selezione non muove mai la camera.
Il volo cinematografico avviene solo per: esterno → settore, settore → anteprima posto, anteprima → selezione, qualsiasi → esterno.

**Inventario dimostrativo** (`src/inventory.js`): stati Disponibile / Abbonato / Venduto / Trattenuto / Non vendibile, generati in modo deterministico; gli abbonati restano nella geometria e nella mappa ma sono esclusi dalla disponibilità pubblica; import abbonamenti per ID. È dichiarato «dimostrativo» nell'interfaccia: nessun pagamento, nessuna prenotazione reale, nessun backend. Il provider è sostituibile.

## Resa 3D (senza ricostruire il modello)

Cielo procedurale unico per sfondo e illuminazione d'ambiente (PMREM), tone mapping neutro, sole statico con ombre rigenerate solo
quando serve, notte con alone cremisi all'orizzonte e prato illuminato dai riflettori. I posti hanno tre livelli di dettaglio
con istanze GPU (vedi `INTERNI_V2.md`). Il contesto urbano non
viene nascosto: si sfuma verso l'orizzonte, così lo stadio non resta «sospeso» quando il tetto è nascosto.

## Prestazioni (misurate, non stimate)

- Scena in esterna: ~183–199 draw call, ~113k triangoli, 15.512 istanze posto, DPR adattivo (profilo `MEDIUM`; `LOW` solo con `deviceMemory ≤ 4`).
- Il pannello browser integrato limita `requestAnimationFrame` a ~1 fps, quindi gli FPS reali non sono verificabili lì. Con
  `__iacovone.bench()` (lettura sincrona dalla GPU) il costo GPU+invio è ~3–8 ms/frame fino a 2048×1536 su Apple M1.
- Non è stata fatta una misura su dispositivo reale a schermo intero: **non si dichiarano 60 FPS**.
- Interventi contro i 20–30 FPS osservati in precedenza (sono misure di ridimensionamento del costo, non una prova di 60 FPS): DPR adattivo, `shadowMap.autoUpdate = false`
  con rigenerazione solo quando serve, batching statico/urbano già presente, LOD dei posti.

## Verifiche di camera

`__iacovone.checkPath()` campiona ogni volo con raycast contro la geometria visibile: 20 voli, 0 intersezioni. Voli provati
a metà percorso in Chrome headless (settore, posto, ritorno): nessun attraversamento di tetto o gradinata. Durante un volo i limiti
di OrbitControls del passo precedente vengono rilasciati, e riapplicati all'arrivo.

## Movimento e accessibilità

Intro cinematografica (~5 s, cliccabile per saltarla), voli con curva Catmull-Rom e look-at in anticipo, dissolvenza del tetto.
Con `prefers-reduced-motion` i passaggi sono istantanei, senza rotazione automatica né animazioni CSS.

## Limiti noti

- Font Bison non incluso (licenza assente), vedi `BRAND_RESEARCH.md`.
- Posti e gradinate sono ora procedurali (vedi `INTERNI_V2.md`); non sono rilievi ufficiali dell'impianto. Nessun modello Blender è stato usato.
- Il Campo B non ha più una modalità di esplorazione dedicata.
- Dati urbani © OpenStreetMap contributors; concept non ufficiale.

## Documenti collegati (fase V2)
- `CAMERA_ENGINE.md` — motore camera, misure di continuità, valutazione camera-controls.
- `benchmark/README.md` — benchmark isolato WebGL / WebGL+GTAO / WebGPU.
- `INTERNI_V2.md` — sedili LOD, gradinate, prato, ombre, prestazioni misurate.
- `premium-screenshots/transizioni.mp4` — registrazione (12 s) esterno → settore → posto → esterno (`scripts/record-transitions.mjs`).
- `REPO_AUDIT.md` — audit di librerie e strumenti (licenze, versioni, usati/non usati).
- `HYBRID_RENDERING.md` — ricerca su panorami Cycles e viste ibride (non implementato).
