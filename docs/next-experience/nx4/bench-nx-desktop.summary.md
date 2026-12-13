### desktop-1440x900@1 — 3 sessioni

cold fcpMs: 376 [324–456]
cold firstDrawMs: 223 [186–256]
cold nxFirstFrameAtMs: 159 [152–204]
cold nxReadyAtMs: 282 [280–406]
cold nxFullyLoadedMs: 783 [765–936]
cold sceneLoadedMs: 733 [677–879]
cold longTasks: 4 [4–4]
cold longTaskMax: 315 [310–323]
warm fcpMs: 264 [264–268]
warm firstDrawMs: 139 [139–153]
warm nxFirstFrameAtMs: 221 [220–228]
warm nxReadyAtMs: 304 [301–314]
warm nxFullyLoadedMs: 715 [699–720]
warm sceneLoadedMs: 622 [613–625]
warm longTasks: 4 [4–4]
warm longTaskMax: 279 [278–284]
byte necessari prima della prima interazione (freddo) MB: 2.46 [0.25–2.46]
trasferito freddo MB: 7.6 [7.6–7.6] · decodificato: 8.25 [8.25–8.25] · frame idle in 2,5 s: 0 [0–0]

| fase | p50 | p95 | p99 | max | stalli >50/100/200 (somma) | sync movimento ms | sync fermo ms | draw | tri | programmi | heap MB | dpr |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1_panorama_orbit | 14.2 [14–16.4] | 29.4 [26.7–31] | 31.5 [29.9–37.9] | 41.2 [37.7–48.2] | 0/0/0 | 11 [10.4–11.5] | 17.2 [16.8–20.7] | 474 | 393195 | 31 | 36.4 [30.4–40.8] | 1 |
| 2_zoom_sector | 5 [4.6–5.5] | 15.1 [14–16.6] | 16.6 [14.9–18.7] | 21.9 [17.2–22.1] | 0/0/0 | 7.5 [7–10.9] | 11.8 [11.7–15.3] | 220 | 874623 | 31 | 40.1 [33.1–44.3] | 1 |
| 3_selection_seatmap | — | — | — | — | 0/0/0 | 7 [6.9–7.2] | 12.4 [11.4–12.4] | 220 | 874623 | 31 | 40.2 [36.8–47.1] | 1 |
| 4_seat_view | 4.7 [4.5–5.7] | 11.4 [11–12] | 12.5 [12.2–14.6] | 13.2 [13.2–15] | 0/0/0 | 9.7 [9.3–10] | 14.5 [14.1–16.2] | 337 | 1664176 | 31 | 45.8 [41.4–47.5] | 1 |
| 5_seat_change | 5 [4.8–5.7] | 11.4 [11.4–13.8] | 13 [12.7–14.4] | 13.8 [12.8–14.7] | 0/0/0 | 9.7 [9.1–10] | 14.9 [14.1–15] | 337 | 1664176 | 31 | 41.6 [39.9–44.9] | 1 |
| 6_return_panorama | 4.8 [4.6–4.9] | 10.2 [9.8–10.7] | 11.2 [10.7–11.4] | 11.8 [10.7–12.8] | 0/0/0 | 7.2 [6.8–7.3] | 12.4 [12–12.4] | 220 | 874623 | 31 | 38.9 [35.3–40.7] | 1 |

picking NX (ms, p50/p95):
  overview: 0.1 [0.1–0.1] / 1 [0.3–1]
  sector_map: 0.1 [0.1–0.2] / 0.4 [0.4–0.5]
  seat_view: 0.1 [0–0.1] / 0.2 [0.1–0.2]
