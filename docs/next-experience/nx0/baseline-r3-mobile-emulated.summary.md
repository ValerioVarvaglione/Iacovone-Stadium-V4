### iphone11-emulated-414x896@2 — 3 sessioni, 2026-12-13, rAF non limitato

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
| First contentful paint | 172 [144–196] | 328 [280–348] |
| Primo draw WebGL (cielo/clear, senza stadio) | 306 [230–320] | 338 [335–354] |
| Scena caricata e interattiva (stadio visibile) | 1535 [1350–1718] | 1388 [1358–1466] |
| Long task totali | 1162 [997–1347] | 904 [867–1012] |
| Long task massimo | 830 [757–922] | 742 [733–754] |
| Link shader (sync osservato) | 5.6 [5.6–6.5] | 6.3 [5.9–6.5] |

**Fasi (mediana delle sessioni)**

| fase | fps med. | p50 | p95 | p99 | max | stalli >50/100/200 | draw | triangoli | programmi | heap JS MB | GPU stim. MB | costo sync/frame ms |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1_panorama_orbit | 90.1 | 11.1 | 18.7 | 77 | 381.8 | 9/6/6 (somma 3) | 147 | 403680 | 113 | 65.5 | 170.6 | 17.6 |
| 2_zoom_sector | 56.8 | 17.6 | 35.3 | 139.4 | 364.7 | 6/6/3 (somma 3) | 97 | 199176 | 113 | 69.6 | 167.9 | 12.3 |
| 3_selection_seatmap | 256.4 | 3.9 | 16.8 | 24 | 26.9 | 0/0/0 (somma 3) | 97 | 199176 | 113 | 82 | 167.9 | 12.3 |
| 4_seat_view | 89.3 | 11.2 | 24.3 | 28.2 | 29 | 0/0/0 (somma 3) | 95 | 1003547 | 115 | 64.1 | 168 | 12.2 |
| 5_seat_change | 370.4 | 2.7 | 11.4 | 13 | 14.8 | 0/0/0 (somma 3) | 95 | 1012613 | 115 | 73.7 | 168 | 13.3 |
| 6_return_panorama | 117.6 | 8.5 | 15.4 | 26.2 | 48.2 | 1/0/0 (somma 3) | 139 | 394012 | 117 | 60.6 | 168 | 15.9 |
| 7_night | — | — | — | — | — | 0/0/0 (somma 3) | 141 | 394140 | 117 | 63.8 | 168 | 14.5 |

**Picking R3 (THREE.Raycaster su tutte le istanze visibili), ms**

| vista | mesh istanziate visibili | istanze | p50 | p95 | max |
|---|---|---|---|---|---|
| overview | 8 | 15512 | 0.7 | 2.8 | 3.3 |
| sector_map | 8 | 15512 | 1.3 | 2.1 | 2.3 |
| seat_view | 15 | 15512 | 1.4 | 2.3 | 4.5 |

Frame disegnati a riposo in 2,5 s: 0–0 (render a richiesta). Carico macchina (load average 1 min) prima/dopo: 3.25→4, 4→3.9, 3.9→3.67.
