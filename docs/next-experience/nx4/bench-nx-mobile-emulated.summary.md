### iphone11-emulated-414x896@2 — 3 sessioni

cold fcpMs: 312 [304–344]
cold firstDrawMs: 197 [194–214]
cold nxFirstFrameAtMs: 160 [156–164]
cold nxReadyAtMs: 293 [269–313]
cold nxFullyLoadedMs: 750 [742–763]
cold sceneLoadedMs: 662 [648–704]
cold longTasks: 3 [3–3]
cold longTaskMax: 287 [284–296]
warm fcpMs: 272 [272–272]
warm firstDrawMs: 176 [175–176]
warm nxFirstFrameAtMs: 236 [234–238]
warm nxReadyAtMs: 325 [318–326]
warm nxFullyLoadedMs: 725 [725–738]
warm sceneLoadedMs: 622 [619–635]
warm longTasks: 4 [4–4]
warm longTaskMax: 270 [268–280]
byte necessari prima della prima interazione (freddo) MB: 2.46 [2.46–2.46]
trasferito freddo MB: 7.6 [7.6–7.6] · decodificato: 8.25 [8.25–8.25] · frame idle in 2,5 s: 0 [0–0]

| fase | p50 | p95 | p99 | max | stalli >50/100/200 (somma) | sync movimento ms | sync fermo ms | draw | tri | programmi | heap MB | dpr |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1_panorama_orbit | 5.6 [5.6–6] | 9.8 [9.8–9.9] | 10.8 [10.6–10.9] | 16.4 [14.8–28.6] | 0/0/0 | 8.8 [8.8–8.8] | 8.8 [8.7–9.1] | 415 | 359308 | 31 | 46.1 [36–48.8] | 1.5 |
| 2_zoom_sector | 3.9 [3.7–4] | 9.3 [8.8–9.3] | 10.5 [10.2–11.2] | 11.5 [11.3–12.1] | 0/0/0 | 7.4 [6.3–7.5] | 8.1 [6.8–9.5] | 217 | 701921 | 31 | 45 [36.9–47.9] | 1.5 |
| 3_selection_seatmap | — | — | — | — | 0/0/0 | 7.7 [7.3–7.9] | 8.4 [7.9–8.5] | 217 | 701921 | 31 | 41.9 [37.6–43.9] | 1.5 |
| 4_seat_view | 3.5 [3.5–3.6] | 8.1 [8.1–8.3] | 9 [8.9–9.1] | 9.3 [9.2–12.1] | 0/0/0 | 7.6 [7.3–8.3] | 9.2 [8.5–10.4] | 245 | 1230129 | 31 | 40 [37.3–46.2] | 1.5 |
| 5_seat_change | 3.5 [3.4–3.5] | 7.9 [7.9–8] | 8.3 [8.3–8.5] | 9.2 [8.5–9.7] | 0/0/0 | 8.2 [6.6–9.1] | 9.2 [7.8–9.9] | 244 | 1230009 | 31 | 40.2 [39.3–49.1] | 1.5 |
| 6_return_panorama | 3.5 [3.5–3.5] | 7.8 [7.6–8.1] | 8.4 [8.4–9.1] | 9.6 [9.1–9.7] | 0/0/0 | 7.3 [6.7–8.2] | 8.3 [7.7–8.5] | 217 | 705441 | 31 | 41.9 [30.4–43.3] | 1.5 |

picking NX (ms, p50/p95):
  overview: 0.1 [0.1–0.1] / 0.8 [0.7–0.9]
  sector_map: 0.1 [0.1–0.1] / 0.4 [0.4–0.5]
  seat_view: 0.1 [0.1–0.1] / 0.2 [0.2–0.2]
