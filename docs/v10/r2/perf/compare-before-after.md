Prima: `before-published` (2 run, desktop 1440x900 DPR1, qualita AUTO, 2026-12-12) · Dopo: `after-r2all-run1` (2 run, desktop 1440x900 DPR1, qualita AUTO, 2026-12-12). GPU: ANGLE (Apple, ANGLE Metal Renderer: Apple M1, Unspecified Version) / ANGLE (Apple, ANGLE Metal Renderer: Apple M1, Unspecified Version).

| Posa | ms/frame prima | ms/frame dopo | draw call | triangoli | programmi | geometrie | texture |
|---|---|---|---|---|---|---|---|
| hero | 15 | 18.10 (+21%) | 131 → 136 (+4%) | 375064 → 405730 (+8%) | 45 → 111 (+147%) | 117 → 140 (+20%) | 58 → 67 (+16%) |
| facade-close | 14.80 | 12 (-19%) | 127 → 135 (+6%) | 370371 → 402497 (+9%) | 45 → 113 (+151%) | 119 → 143 (+20%) | 58 → 67 (+16%) |
| tabellone | 12.80 | 12.10 (-5%) | 122 → 133 (+9%) | 371883 → 401763 (+8%) | 45 → 113 (+151%) | 122 → 143 (+17%) | 58 → 67 (+16%) |
| seat | 16.10 | 17.20 (+7%) | 93 → 102 (+10%) | 958969 → 1004679 (+5%) | 47 → 115 (+145%) | 125 → 143 (+14%) | 59 → 67 (+14%) |
| sky-horizon | 8.10 | 5.40 (-33%) | 3 → 6 (+100%) | 27348 → 47332 (+73%) | 47 → 115 (+145%) | 125 → 143 (+14%) | 59 → 67 (+14%) |

| Voce | Prima | Dopo |
|---|---|---|
| Payload trasferito a regime (KB) | 7110 | 15698 (+121%) |
| di cui GLB (KB) | 5857 | 9712 |
| Tempo a "loaded" (ms) | 19538 | 1533 |
| Heap JS dopo GC (MB) | 37.1 | 44.5 |
| Programmi shader a fine prova | 47 | 115 |

_ms/frame = render() + readPixels(1 px), mediana di 15 render × serie, ombra non rigenerata (costo a regime). Il tempo di caricamento dipende da rete/server (dev server vs GitHub Pages). Differenze sotto ~1 ms o ~10 % sono nel rumore del campione._
