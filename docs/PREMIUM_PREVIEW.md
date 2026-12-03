# Premium Interactive Preview — note tecniche

Branch `milestone/premium-interactive-preview`, baseline `81152bd` (tag `v5.1-stable`). Il modello 3D (`iacovone-v5-1-web.glb`)
e gli ID dei posti (`src/seat-layout.js`) non sono stati modificati. Il build V5.1 in `outputs/iacovone-viewer/dist/` è intatto.

## Avvio

- macOS: doppio clic su `outputs/Avvia-Iacovone-Premium.command` (serve `dist-premium/` su `127.0.0.1:8765`, porta casuale se occupata).
- Sviluppo: `cd outputs/iacovone-viewer && npm run dev` (porta Vite) · build: `npm run build` (produce `dist-premium/`, ~18 MB).
- Test: `npm test` (13 test: layout posti, architettura V5.1, UI premium, regia della camera).
- Screenshot: `node --experimental-websocket scripts/capture-screenshots.mjs` (richiede Chrome e il viewer servito) → `docs/premium-screenshots/`.

## Percorso

1. **Esplora lo stadio** — vista esterna con città attenuata ma presente, rotazione automatica breve.
2. **Scegli il settore** — mappa dei settori, poi inquadratura del settore con tetto e facciata che si dissolvono.
3. **Scopri il tuo posto** — avvicinamento al posto (ID invariati), frecce per i posti vicini, ritorno all'esterno.
Nessun prezzo o disponibilità: l'interfaccia mostra solo settore, fila e ID del posto.

## Resa 3D (senza ricostruire il modello)

Cielo procedurale unico per sfondo e illuminazione d'ambiente (PMREM), tone mapping neutro, sole statico con ombre rigenerate solo
quando serve, notte con alone cremisi all'orizzonte e prato illuminato dai riflettori. I posti usano una geometria condivisa
(`InstancedMesh`) con LOD: sagoma leggera da lontano, profilo smussato vicino al posto selezionato. Il contesto urbano non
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
- Posti dalla vista ravvicinata ancora geometricamente semplici (scatole smussate): miglioramento possibile con un modello Blender dedicato.
- Il Campo B non ha più una modalità di esplorazione dedicata.
- Dati urbani © OpenStreetMap contributors; concept non ufficiale.
