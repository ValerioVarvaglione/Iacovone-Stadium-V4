# V10 R2 — «Visual Refinement, Atmosphere & Stadium Details» — rapporto finale (2026-12-12)

Ramo `milestone/v10-photographic-commercial-showcase`. Build sperimentale combinata `r2-all` (GLB web 9,94 MB). Tutto il confronto «prima» = V10 pubblicata il 2026-12-11; «dopo» = R2. Catture dal canvas Three.js (desktop 1440×900, Apple M1 reale). Mobile **solo emulato**: nessuno smartphone reale è stato usato.

## Cosa è stato fatto (per area)
| Area | Esito | Documento |
|---|---|---|
| P0 Cielo/nebbia/orizzonte | Causa isolata: cupola V10 crema piatta fino a ~25° + stessa funzione cotta nell'IBL (desatura tutto) + mondo chiuso a 900 m con due fade fissi + nebbia grezza ≠ cupola tone-mapped. Varianti `?sky=A\|B\|C` (dev/anteprima); raccomandata **B** (procedurale continuo); bordo terreno ora in alpha su ~200 m | `ATMOSFERA.md` |
| P0 Notte | Salto di luminanza a tod≈0,49 (scambio cupola) eliminato (9,2× → 1,4–1,7× il mediano); chiazza singola = 2 PointLight che bucavano il guscio → 4 spot senza ombra sul campo + 64 lampioni istanziati con pali + finestre emissive (~28 % pannelli) + vetrate; `?led=off\|soft\|event` (stima, una sola foto) | `NOTTE.md` |
| P0 Marker anteprima | Causa: anello `SEAT_selection_eye` (Lead, ciclo precedente; torus senza depth test). Rimosso; selezione multipla conservata, indicatori ripristinati all'uscita; 4 test dedicati | `test/v10-seat-preview-markers.test.js` |
| P1 Tabellone | 1 schermo LED osservato (video 13); posizione/dimensioni STIMATE (12×6,75 m ±35 %); asset `V10SB_*` 1066 tri, CanvasTexture 640×360 disegnata solo al cambio di contenuto, `SCOREBOARD_CONFIG`/`setContent`, visibile solo con la copertura | `TABELLONE.md` |
| P1 Interni | Panchine nuove, muro 1,2 m + balaustra vetro, intradosso più chiaro con normal map, rete alpha-to-coverage, cemento procedurale runtime (+83 KB GLB). Reticolari e sedute NON rifatti. TARANTO: il 5,2 % dei pixel di lettera cade sui corridoi (proposta `gapCells` 2, non applicata) | `INTERNI.md` |
| P1 Esterno | Pelle da ~7,5 m (STIMATA da foto 4,5,9; prima 12,35 m non misurati), orlo ripiegato, gronda +0,30 m agli angoli, 56 cavalletti in acciaio, strisce LED fuori pelle rimosse; micro-rigature come rugosità | `ESTERNO.md` |
| P1 Ambiente | Vegetazione runtime (`vegetation-v10.js`, istanze + impostor): 10 pini, 2 cipressi, 24 arbusti, 360 ciuffi; +3/+4 draw call, +22/27 k tri; posizioni stimate, specie osservate; quartiere non ampliato | `AMBIENTE.md` |
| Baking | Campione skin+gradinata: normal bake solo per dettagli hero; AO come canale ORM; lightmap NO; sonda riflessi solo dove serve; atlante SÌ | `BAKING.md` |
| UX | Header 3→4 passi come il pannello; contorni 3D con altezza per vertice (fuori contorno ≤1,1 %); `?cam=fast` 0,4–1 s; posti selezionabili senza attendere asset secondari; 10 test nuovi | `UX.md` |
| Perf/QA | Diagnosi notte, 4 video del pubblicato + 4 di R2, banco `bench-r2.mjs`; correzioni PERF B/C applicate (warm-up notturno, precompile senza ombre, governor fermo durante la transizione) | `PERF_R2.md`, `QA_R2.md` |

## Misure (dev server, M1 desktop, DPR1, MEDIUM; rumore fra run fino al 40 %)
| Posa | ms prima → dopo | draw call | triangoli | programmi shader |
|---|---|---|---|---|
| hero | 15,0 → 18,1 | 131 → 136 | 375 k → 406 k | 45 → 111 |
| facciata | 14,8 → 12,0 | 127 → 135 | 370 k → 402 k | 45 → 113 |
| tabellone | 12,8 → 12,1 | 122 → 133 | 372 k → 402 k | 45 → 113 |
| dal posto | 16,1 → 17,2 | 93 → 102 | 959 k → 1,00 M | 47 → 115 |
| cielo | 8,1 → 5,4 | 3 → 6 | 27 k → 47 k | 47 → 115 |
GLB 9,86 → 9,94 MB; heap dopo GC 37 → 44,5 MB. Transizione giorno↔notte R2: frame p50 16,7 ms, nessun hitch > 33 ms in notte→giorno, 1 frame da 55 ms in giorno→notte; percorso d'acquisto con hitch fino a 196 ms (macchina sotto carico, screencast incluso). Il numero di **programmi shader è più che raddoppiato**: è il rischio principale per i telefoni (compilazione lenta o fallita su GPU mobili) e **non è verificato su smartphone reale**.

## Verdetto QA indipendente (opinione, non approvazione)
Miglioramento incrementale solido, non salto: PASS porte/reti/panchine e UX; PARTIAL hero giorno/notte, cielo, facciata, tabellone, posto, vegetazione, transizioni; nessun FAIL. Limiti in ordine: contesto urbano e terreno vuoto → materiali (normal map a pannelli, lamiera grecata) → sorgenti notturne. Difetti trovati (venature, bordo terreno, luci senza pali, campo sovraesposto) corretti nel terzo passaggio ML.

## Non fatto / non verificato
Smartphone reale; GPU diverse da M1; ombre di contatto a terra; AO sulla pelle; reticolari e sedute; fill sul sottotetto notturno; contesto urbano nuovo; colorimetria dell'involucro; skyline reale (variante C = segnaposto); video di transizione dopo il terzo passaggio ML.

## Incidente di lavorazione (Lead)
Durante una stima della memoria GPU ho passato per errore ai miei script tre GLB come file di output: `iacovone-v4-professional-web.glb` (ripristinato da git), `public/v10/exp-all-web.glb` e `r2-all-web.glb` (ripristinati dalle copie in `work/v10/exp`, byte identici). Suite ritestata dopo il ripristino: 187 test, 186 verdi, 0 falliti, 1 saltato.
