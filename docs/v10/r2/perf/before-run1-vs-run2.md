Prima: `before-published` (1 run, desktop 1440x900 DPR1, qualita AUTO, 2026-12-12) · Dopo: `before-published` (1 run, desktop 1440x900 DPR1, qualita AUTO, 2026-12-12). GPU: ANGLE (Apple, ANGLE Metal Renderer: Apple M1, Unspecified Version) / ANGLE (Apple, ANGLE Metal Renderer: Apple M1, Unspecified Version).

| Posa | ms/frame prima | ms/frame dopo | draw call | triangoli | programmi | geometrie | texture |
|---|---|---|---|---|---|---|---|
| hero | 15 | 13.10 (-13%) | 131 → 131 (+0%) | 375064 → 375064 (+0%) | 45 → 45 (+0%) | 117 → 117 (+0%) | 58 → 58 (+0%) |
| facade-close | 14.80 | 9.30 (-37%) | 127 → 127 (+0%) | 370371 → 370371 (+0%) | 45 → 45 (+0%) | 119 → 119 (+0%) | 58 → 58 (+0%) |
| tabellone | 12.80 | 7.40 (-42%) | 122 → 122 (+0%) | 371883 → 371883 (+0%) | 45 → 45 (+0%) | 122 → 122 (+0%) | 58 → 58 (+0%) |
| seat | 16.10 | 15 (-7%) | 93 → 93 (+0%) | 958969 → 958969 (+0%) | 47 → 47 (+0%) | 125 → 125 (+0%) | 59 → 59 (+0%) |
| sky-horizon | 5.40 | 8.10 (+50%) | 3 → 3 (+0%) | 27348 → 27348 (+0%) | 47 → 47 (+0%) | 125 → 125 (+0%) | 59 → 59 (+0%) |

| Voce | Prima | Dopo |
|---|---|---|
| Payload trasferito a regime (KB) | 7110 | 7110 (-0%) |
| di cui GLB (KB) | 5857 | 5857 |
| Tempo a "loaded" (ms) | 19538 | 8385 |
| Heap JS dopo GC (MB) | 37.1 | 37.1 |
| Programmi shader a fine prova | 47 | 47 |

_ms/frame = render() + readPixels(1 px), mediana di 15 render × serie, ombra non rigenerata (costo a regime). Il tempo di caricamento dipende da rete/server (dev server vs GitHub Pages). Differenze sotto ~1 ms o ~10 % sono nel rumore del campione._
