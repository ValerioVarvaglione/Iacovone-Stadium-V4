# V7 — Confronto prestazioni con la V6

## Cosa è stato misurato (e cosa no)
Misure su **Chrome headless con rendering software (SwiftShader/ANGLE), un solo Mac di sviluppo, DPR 1, 1280×800**, 10 frame per punto, sincronizzati con `readPixels` (hook `__iacovone.bench`). Sono tempi **relativi V6 ↔ V7 sullo stesso software**, NON frame-rate di una GPU reale.
**Non misurati**: iPhone 11, Mac M1 8 GB, GPU reali, telefono reale. L'emulazione mobile (390×844 @2x) è stata usata solo per controllo visivo. Nessun valore qui va letto come «30 FPS su mobile» o «60 FPS su desktop».

| Passo (DPR 1) | V6 ms/frame | V7 ms/frame | V6 draw / tri | V7 draw / tri |
|---|---|---|---|---|
| Esplora (giorno) | 8,79 | 6,12 | 112 / 206.298 | 105 / 230.846 |
| Esplora (notte) | 4,68 | 5,69 | 113 / 206.300 | 106 / 230.848 |
| Settore | 4,76 | 5,22 | 73 / 253.274 | 66 / 277.822 |
| Vista dal posto (giorno) | 7,35 | 9,08 | 96 / 839.973 | 89 / 864.521 |
| Vista dal posto (notte) | 7,15 | 8,43 | 96 / 839.973 | 89 / 864.521 |

I tempi del software GL variano di ±1 ms tra le esecuzioni: le differenze di 0,5 ms non sono significative; il costo in più della vista dal posto (≈ +1,7 ms) è plausibilmente il campo con dettaglio dell'erba e i ~25 k triangoli di AO/capriate.

## Payload
| | V6 | V7 |
|---|---|---|
| GLB web | 6,7 MB | 7,7 MB (ottimizzatore: texture 6,6 → 3,2 MB; da 12,3 MB della prima versione V7) |
| Draw call (esplora) | 112 | 105 (−15 mesh di strisce/linee del campo, più batching) |
| Triangoli (esplora) | 206 k | 231 k (+25 k: subdivisione a 6 m per l'AO per-vertice + dettaglio) |

**Giudizio onesto**: la V7 è visivamente più ricca con un costo di CPU/draw invariato e di triangoli e payload leggermente superiore (+12 % GLB, +12 % triangoli). **L'obiettivo «più leggera della V6» non è raggiunto sul payload e sui triangoli**; è raggiunto solo sulle draw call. Margini non sfruttati: KTX2/Basis (non eseguito), LOD più aggressivo dei sedili, profilo LOW distinto per mobile (invariato rispetto alla V6).

## Riproduzione
```bash
cd outputs/iacovone-viewer && npx vite --host 127.0.0.1 --port 5199 &
node --experimental-websocket <shot.mjs> '{"url":"http://127.0.0.1:5199/?intro=0","steps":[{"js":"…__iacovone.bench({k:10,dprs:[1],steps:[\"explore\",\"sector\",\"seat\"]})…"}]}'
```
