# V10 — Prestazioni (stato dei campioni)

Stato: **parziale**. Riguarda solo i due campioni (rivestimento, edificio) e l'anteprima LAN. Mancano: ciclo completo a 20 giri con i campioni attivi, prove con luce/notte V10, misure su telefono reale. Tutti i numeri sono VERIFICATI sulla macchina che li ha prodotti salvo dove scritto «STIMATO».

## Che cosa significano le misure (distinzione richiesta)
| Ambiente | Cos'è | Dove è stato usato |
|---|---|---|
| GPU reale | Chrome headless su Apple M1 via ANGLE/Metal | tutte le misure qui sotto |
| Software (SwiftShader) | non usato | — |
| Desktop | viewport 1440×900, DPR 1 | misure «desktop» |
| Mobile **emulato** | viewport 390×844, DPR 2, touch emulato, **stessa GPU del Mac** | misure «mobile emulato» |
| Telefono fisico (iPhone 11) | **mai misurato** | — (vedi `V10_COMMERCIAL_READINESS.md` quando esisterà, e la sezione LAN sotto) |
Non si dichiara compatibilità o velocità su telefono.

## Rivestimento (`?clad=A|B|C`)
Posa hero, mediana di 15 render: V9 9,4 ms · A 9,8 · B 9,8 · C 9,2; draw call 108 per tutte; triangoli 289.460; programmi 36/35/38/38; heap 68/62/66/64 MB (`docs/v10/perf/clad-*.json`). Una sola serie per variante: differenze entro ±0,5 ms = rumore. Costo non dimostrato su telefono.

## Edificio pilota
Vedi tabella in `V10_ENVIRONMENT_PILOT.md`: draw call 108 → 107, triangoli 289.460 → 286.814, frame fermo desktop 9,3 → 9,5 ms (serie quieta; due serie su quattro disturbate da carico concorrente: 17,7/16,5 ms), mobile emulato 8,4 → 8,2 ms, build LAN 8,8 ms. Programmi shader 36 → 36.

## Dimensione (la voce che **non** è neutra)
| | Byte |
|---|---|
| GLB di produzione V9 | 9.406.488 |
| GLB con il pilota | 9.702.044 (+295.556, +3,1 %) |
| Tetto di budget del test | 9.437.184 |
Il campione supera il tetto di 264.860 B. Per questo vive in un GLB separato fuori dalla build pubblica: audit `dist-pages` `ok: true`, un solo GLB, il codice `?glb=` non è nel bundle pubblico (`docs/v10/dist-audit.json`).

## Test
`npm test`: 153/153 sul ramo V10 (2026-12-05, 1,6 s). Nessun test è stato indebolito. Il test `v9-pilot` (otto edifici) legge il GLB di produzione, quindi non è toccato; **dovrà essere aggiornato con motivazione** quando il pilota sostituirà il GLB.

## Anteprima LAN per il telefono (iPhone 11 dell'utente)
Preparata ma **non provata su un telefono fisico**. Istruzioni:
1. Mac e telefono sulla stessa Wi-Fi.
2. Nella cartella `outputs/iacovone-viewer`: `node scripts/v10/build-lan-preview.mjs` (una volta) poi `python3 scripts/v10/serve-lan.py dist-lan-v10 8780`. L'IP del Mac stampato dal server è, ora, 192.168.1.100 (cambia con la rete).
3. Su Safari dell'iPhone aprire `http://<IP>:8780/?debug=1` (stadio con la pelle V9) oppure `…/?debug=1&glb=pilot&clad=B` (edificio pilota + rivestimento B). macOS può chiedere di consentire le connessioni in ingresso a Python: consentire.
4. Il pannello `?debug=1` ha «Copia report JSON»: incollarlo al Mac per avere FPS, memoria e tempi **del telefono vero**. Senza quel report nessuna affermazione sul telefono è ammessa.
La build LAN usa lo scudo neutro e nessun file privato; non va pubblicata. Il server è in sola lettura, in ascolto su 0.0.0.0 finché non si preme Ctrl+C.

## Da fare
Ciclo di 20 giri (Esterno→Settore→Anello→Area→Posti→Anteprima→Esterno) con la variante approvata; misura notte; prova su iPhone 11 reale; governor qualità con la nuova pelle.

## Ciclo 2 (2026-12-10) — costo del campione rivisto
Misure VERIFICATE (headless Chrome, GPU Apple M1 reale, posa hero, due serie, rumore ±0,5 ms; **non** un telefono): V9 9,8 / 10,4 ms; campione + `?clad=U` 9,7 / 9,0 ms; draw call 108 → 110; triangoli 289.460 → 308.819 (+6,7 %); programmi shader 36 → 41. Varianti di materiale su geometria V9: tutte entro il rumore (vedi `V10_MATERIAL_PILOT.md`, Revisione 2). Peso GLB campione 9.874.484 B contro 9.406.488 di V9 (+4,98 %). Non misurati: costo da vicino, notte, telefono (la prova su iPhone 11 reale resta da fare), memoria su sessioni lunghe. Il default pubblico non cambia.
