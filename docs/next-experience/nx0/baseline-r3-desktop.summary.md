### desktop-1440x900@1 — 3 sessioni, 2026-12-13, rAF non limitato

GPU: ANGLE (Apple, ANGLE Metal Renderer: Apple M1, Unspecified Version)

**Peso (decodificato / trasferito con gzip stile Pages)**

| voce | decodificato | trasferito |
|---|---|---|
| glb | 7.45 MB | 7.45 MB |
| js | 1.09 MB | 0.32 MB |
| css | 0.03 MB | 0.01 MB |
| texture | 0.20 MB | 0.20 MB |
| font | 0.14 MB | 0.14 MB |
| **totale** | 8.91 MB | 8.13 MB (cache fredda) · 0.00 MB (calda) |

**Avvio (mediana [min–max]) ms**

| metrica | freddo | caldo |
|---|---|---|
| First contentful paint | 156 [132–168] | 392 [384–408] |
| Primo draw WebGL (cielo/clear, senza stadio) | 283 [242–315] | 450 [443–463] |
| Scena caricata e interattiva (stadio visibile) | 1495 [1443–1584] | 1436 [1369–1494] |
| Long task totali | 1112 [1106–1213] | 849 [770–922] |
| Long task massimo | 819 [759–847] | 689 [672–766] |
| Link shader (sync osservato) | 6 [5.6–6.5] | 5.5 [5.5–6] |

**Fasi (mediana delle sessioni)**

| fase | fps med. | p50 | p95 | p99 | max | stalli >50/100/200 | draw | triangoli | programmi | heap JS MB | GPU stim. MB | costo sync/frame ms |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1_panorama_orbit | 75.8 | 13.2 | 21 | 23.8 | 485.8 | 6/6/6 (somma 3) | 151 | 404472 | 113 | 91.8 | 169.2 | 17.2 |
| 2_zoom_sector | 169.5 | 5.9 | 32.9 | 36.9 | 157.2 | 3/3/0 (somma 3) | 63 | 168443 | 113 | 71.1 | 169.2 | 8.8 |
| 3_selection_seatmap | — | — | — | — | — | 0/0/0 (somma 3) | 63 | 168443 | 113 | 77.1 | 169.2 | 8.4 |
| 4_seat_view | 555.6 | 1.8 | 14.7 | 27.7 | 471.4 | 9/9/9 (somma 3) | 104 | 384541 | 126 | 79.6 | 169.2 | 8.5 |
| 5_seat_change | 370.4 | 2.7 | 8.9 | 9.2 | 9.9 | 0/0/0 (somma 3) | 104 | 383817 | 126 | 74.6 | 169.2 | 9.8 |
| 6_return_panorama | 270.3 | 3.7 | 14.8 | 21 | 297.4 | 3/3/3 (somma 3) | 246 | 332068 | 127 | 74.1 | 169.2 | 14.5 |
| 7_night | — | — | — | — | — | 0/0/0 (somma 3) | 248 | 332196 | 127 | 77.3 | 169.2 | 14.6 |

**Picking R3 (THREE.Raycaster su tutte le istanze visibili), ms**

| vista | mesh istanziate visibili | istanze | p50 | p95 | max |
|---|---|---|---|---|---|
| overview | 0 | 0 | 0 | 0 | 0.1 |
| sector_map | 8 | 8703 | 0.6 | 0.9 | 1.7 |
| seat_view | 10 | 9539 | 0.9 | 1 | 1.1 |

Frame disegnati a riposo in 2,5 s: 0–0 (render a richiesta). Carico macchina (load average 1 min) prima/dopo: 2.98→3.18, 3.08→3.94, 3.94→3.25.
