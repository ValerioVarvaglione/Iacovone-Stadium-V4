# Next Experience (NX) — come si avvia, cosa contiene

Branch `milestone/next-experience` (worktree `~/Desktop/Iacovone/02-Worktrees/Iacovone-Next`). Non tocca il viewer pubblicato: ingresso separato `index-next.html`, codice in `src/next/`.

```bash
cd outputs/iacovone-viewer
npm run dev:next                 # http://127.0.0.1:5440/index-next.html   (?seats=400 = fetta di 400 posti reali · ?model=single = GLB unico R3 · ?profile=mobile)
npm run build:next               # dist-next/ (mai pubblicato; il GLB R3 resta in public/v10, le parti NX in public/nx)
node --test test/next/           # test NX (core + fallback 2D)
```

## Struttura

| Cartella | Ruolo |
|---|---|
| `src/next/core/` | `seat-store` (struct-of-arrays, id R3 invariati), `spatial-grid`, `pick-cpu` (picking a schermo), `selection-store`, `stadium-config` (config white-label: settori, anelli, prezzi demo, modello) |
| `src/next/render/` | `seat-instances` (chunk istanziati, LOD, flag per istanza), `stadium-scene` (GLB a parti), `night-look` (look notturno), `interaction` (hover/tap/marquee) |
| `src/next/camera/` | `nx-camera` (voli interrompibili, pila di pose, ritorno inverso) sopra il `director` R3 |
| `src/next/ui/` | `shell` (UI mobile-first), `fallback-2d` (pianta accessibile, caricata on demand) |
| `scripts/next/` | misure: `baseline-r3`, `bench-nx`, `micro/`, `cost-map*`, `stress-pick`, `view-audit`, `camera-check`, `regress-nx`, `capture-nx`, `record-nx`, `glb-split-experiment` |
| `docs/next-experience/nx0…nx5` | risultati grezzi (JSON), screenshot, video |

## Cosa è dato, cosa è runtime

- Id posto, ordine, coordinate e stati vengono da R3 (`seat-layout.js`, `inventory.js`): nessuna modifica all'inventario. I 44 posti dietro i tabelloni restano `BLOCKED` con lo stesso id.
- Il «bake» luce dei posti è un sostituto procedurale (`bakeSeatLight`), da rimpiazzare con il lightmap Blender; l'attributo per istanza è già pronto.
- Le parti GLB (`public/nx/*.glb`) si rigenerano con `scripts/next/glb-split-experiment.mjs public/v10/r3-all-web.glb public/nx` (stessi nodi del GLB R3, nessuna geometria modificata).

## Hook di test

`window.__nx` (solo per script e benchmark; l'app non lo richiede): `store`, `selection`, `nxCam`, `enterSeat`, `exitSeat`, `seatStep`, `tapSeat`, `focusSeat`, `project(i)`, `info()`, `analyzeView(i)`, `frameStats()`, `rec` (registratore frame), `dbg`.

## Sostegni del tetto (NX-2)
`public/nx2` è locale (non in git). Dopo ogni rigenerazione delle parti eseguire `node scripts/next/move-masts.mjs` (vedi `NX_REFERENZE_COPERTURA.md`).
