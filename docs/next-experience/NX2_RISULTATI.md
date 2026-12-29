# NX-2 — Qualità visiva e stabilità: risultati

Stato: **checkpoint locale, non pubblicato.** V10 R3 (Pages) non è stato toccato. Branch `milestone/next-experience`, tag di partenza `nx1-checkpoint-a/b/c` invariati. Nota di onestà: tutte le misure di frame sono Chrome headless sulla GPU reale Apple M1 (desktop reale); «mobile» = viewport/DPR/touch **emulati**, **non** un telefono. Nessun test su telefono fisico, nessun test VoiceOver.

## 1. P0 Geometria: righe 16–17 dell'anello inferiore

**Oggetto responsabile:** `STRUCT_lower_stand_body` (`outputs/v4-blender-source/stage4_structure.py`, funzione `dims(a)`).
**Causa:** il corpo della gradinata inferiore usava un contorno con semi-asse corto `b = a − 19 − (a−58,5)/12` e raggio d'angolo `12 + (a−58,5)·0,278`, mentre i posti (`src/seat-layout.js`: tier L, 17 file, semi-lunghezza fila k = 59,5 + (k+0,5)·1,32, semi-larghezza A−19, raggio 12 + k·0,13) usano un offset **costante**. Il divario cresce con la distanza: il muro posteriore (a 81,2–81,8, quota 10,1) cadeva sui lati corti a z≈60,3–60,9, cioè **davanti** alla fila 16 (z 62,28) e attraverso la 15; sui lati lunghi a x 81,2 contro un centro fila 16 a 81,28 (occhio dentro il muro). Agli angoli lo scarto era ~4 m.
**Correzione (nel sorgente Blender):** `stage20_nx2_lower_stand_fix.py` ricostruisce solo quell'oggetto con la stessa parametrizzazione dei posti (`b = a−19`, raggio come i posti), muro anteriore a a=82,2, posteriore 82,8, quota 10,8, pendenza della gradinata 0,30 (7,96 m al muro). Nessuna struttura reale cancellata; ID dei posti, orientamento (nord=+x, est=+z) e posizione dell'occhio (pavimento + 1,18 m) invariati.
**Verifica:** audit a 15 raggi su 6.150 posti campionati → **file 15–16 dell'anello inferiore: 0 ostruite in tutti i settori** (prima 912 quasi-bloccate). `seat-integrity.mjs`: **0 posti sepolti su 15.512** (occhio/corpo dentro un solido chiuso), dati in `nx2-seat-integrity-nx2.json`. Regressione `regress-nx.mjs`: L-16-0030, occhio non spostato, 0/15 raggi bloccati. **Correzione dopo il secondo QA (2026-12-17):** l'affermazione «il test di occlusione CPU scarta i posti nascosti» era FALSA nel checkpoint consegnato: `nx-main.js` passava all'interazione un array `occluders` vuoto creato prima del caricamento del modello (il test era codice morto). Ora l'interazione riceve la lista **viva** (`() => occluders`) e anche il marquee filtra per occlusione e visibilità del chunk (nearest-first, tetto di 120 ms; se l'area è troppo grande il messaggio lo dice invece di «Nessun posto libero»). Verifica (solo sulle viste campionate, non è una garanzia generale) con `scripts/next/pick-audit.mjs` (da QA): posti visibili 15/15 a desktop e touch emulato, **posti nascosti selezionati 0/15 (×3 prove desktop, ×3 mobile)**, marquee dall'hero 0 posti nascosti (prima 6 su 1.381 nascosti).
**Tabelloni (P0 del QA, rivisto dopo il terzo QA):** l'avviso contava 15 punti del campo, non l'inquadratura. `viewCover()` lancia 135 raggi sul **frustum reale** della vista dal posto e misura la quota dell'inquadratura coperta da tabellone o struttura a quota occhio entro 5 m. Il **terzo QA ha scoperto che nel commit 90636f0 l'avviso era ancora sbagliato**: i raggi vedevano solo `V10SB_structure_*` e non i pannelli `V10SB_display_*`/`V10SB_cabinet_*` (la parte grande del tabellone), quindi mostrava 1–35 % dove il valore reale era 13–100 %. **Ora** i pannelli sono nelle linee di vista e nelle strutture che occludono. Misura sugli stessi 24 posti campione del QA (`qa3-checks/sbcov3.mjs`): scarto mediano 3 punti, massimo 12 (prima mediana 32, massimo 94). Soglie: ≥40 % «Visuale molto limitata … circa N %», 12–40 % «parzialmente coperta»; selezionando un posto libero con copertura ≥25 % compare un avviso anche fuori dalla vista dal posto (5 casi su 5 sui posti liberi con ≥45 %; 0 avvisi sui 40 posti buoni campionati). I posti sotto il secondo anello (copertura sopra la testa, campo visibile) hanno una dicitura propria. Restano acquistabili (decisione commerciale del proprietario: vendita con visuale limitata dichiarata).
**Costo dei raggi (P0 del terzo QA):** `viewCover` e il test di occlusione facevano scansioni lineari dei triangoli: ogni ingresso nella vista dal posto o selezione bloccava il thread 0,5–0,9 s, il marquee dall'hero 8 s (e non selezionava nulla perché il budget di 700 raggi finiva sui posti nascosti più vicini). Ora le 26 mesh occluditrici (109 mila triangoli) hanno un BVH (`three-mesh-bvh`, MIT, indice di rendering intatto, costruzione 45 ms in tempo morto). Misurato con gli script del QA: ingresso/cambio posto 8–23 ms (era 550–720), selezione con tocco ≤16 ms (era 490–660), marquee 4–125 ms (dall'hero a schermo intero: 200 posti visibili in 125 ms, prima 8 s e 0 posti), `pick()` p50 0,2 ms (QA3 aveva 8–11 ms), `view-audit` 19 s (era 3.057 s). Dopo la correzione: stessa correttezza del picking (posti nascosti selezionati 0; visibili 1.647/1.647 sulle viste del QA, nessuna regressione rispetto al picking senza occlusione).
**Dopo il quarto QA (2026-12-29, corretti, NON ancora riverificati da un QA indipendente):** piloni, travature e tunnel entrano nel calcolo della visuale; l’avviso resta sul posto scelto (riepilogo e conferma); la selezione non si blocca più dopo un trascinamento rilasciato fuori dal canvas; un volo interrotto si completa nel posto. Verifica indipendente dai raggi dell’app (`scripts/next/warn-truth.mjs`, pixel di campo nascosti, desktop, tutti i 15.512 posti): 684 posti perdono ≥20 % del campo inquadrato (388 liberi: **0 senza avviso**), errore della stima mediana 0,2 punti, p95 4,6, massimo 17,2.

**Residuo reale (difetto del modello, NON risolto):** (1) **piloni del tetto** (`V10I_truss_masts`): 386 posti perdono ≥20 % del campo per un pilone; ora sono avvisati, ma **che i piloni reali siano in quella posizione è UNKNOWN**: va deciso se spostarli nel modello, togliere i posti dalla vendita o lasciarli con avviso. (2) **tunnel giocatori**: 58 posti ≥20 % (posizione e altezza reali UNKNOWN). (3) **tabelloni**: 240 posti ≥20 %. (4) Nella vista dal posto la copertura è quasi trasparente (opacità 3 %): l’utente non vede il tetto che avrebbe sopra. **Incertezza dichiarata (ESTIMATED):** le file 15–16 dell’anello inferiore sono realmente sotto il bordo del secondo anello (soletta del mezzanino a 77–79,2, intradosso 9,4→12,4) con libero visivo ≈0,17–0,19 m sotto il mezzanino; le fotografie di riferimento non mostrano il retro dell’anello inferiore, quindi la quota esatta non è verificabile.
**44 posti non vendibili:** sono `scoreboardBaySeats()` (`src/scoreboard-bays.js`): le due baie terminali della tribuna est senza anello superiore, tabelloni a x=±78, z=62. Evidenza: filmato di riferimento 13 + foto 8, **coerente ma non verificabile al dettaglio alla risoluzione disponibile** (ESTIMATED). ID preservati. Il numero 593 di stato «blocked» nello store è l'inventario demo (blocchi casuali), non i 44.

## 2. P0 Perché 1,66 M triangoli nella vista dal posto (NX-1) e cosa è cambiato

Causa: **sedute 1,35 M = 82 %**. Il LOD0 costa 1.032 tri/posto ed era scelto **per chunk da 20 m**: 1.249 posti per chunk tutti a LOD0 anche se a 20 m dall'occhio. Il resto: traliccio 78,7 k, gradinate 30,5 k, copertura 14,8 k, urbano + facciata ~190 k visibili **ma coperti** dalla propria struttura nelle viste da posto.

Interventi (misurati a parità di camera, risoluzione e qualità percepita; `scripts/next/tri-breakdown.mjs`, dati `nx2-tri-breakdown-desktop.json`):
- 4 livelli di posto (LOD0 completo 1.032 → *medio* 8 box ≈ 96 → 36 → quad), **raggi 7/24/78 m** invece del chunk intero;
- chunk fini da 8 m (culling per gruppi spaziali) + insieme grossolano da 32 m per le viste lontane;
- urbano/facciata/insegne nascosti nelle viste da posto (non contribuiscono ai pixel);
- il picking usa la visibilità del chunk reale (`visibleSeat`).

| vista (desktop) | NX-1 tri / draw | NX-2 tri / draw |
|---|---|---|
| hero | 384 k / 424 | 384 k / **377** |
| settore | 1,03 M | **309 k** |
| dal posto (anello inf.) | 1,65 M | **446 k / 406** |
| dal posto (anello sup.) | 1,86 M | **478 k / 423** |

Non fatto (dichiarato): LOD dei tralicci, ombre, precompilazione shader dedicata (i programmi restano 32–39, il link sincrono totale ≈20–34 ms su 38 chiamate); non servivano per i bersagli misurati.

## 3. P1 Grafica: due configurazioni originali confrontate nel viewer

Parametro `?look=` (default `a`). Nessun codice, asset o shader di template di terzi: look scritto da zero, riferimenti = le foto reali di progetto (interno notturno foto 8, esterno notturno foto 10).
- **A «Cinematic steel»** (dinamico): rivestimento argento con LED perimetrale blu→magenta (shader in `look-cinematic.js`), sottotetto e tralicci bianchi illuminati dai proiettori, calcestruzzo/campo con emissivo moderato, esposizione 1,24, bloom 0,7, nebbia 0,0008.
- **B «Terrazze cotte»** (`stage21_nx2_bake_vertex.py`, Cycles 64 sample, 18 s, 129 k tri dedicati): luce dei proiettori + cielo cotta nei **vertici** di gradinate, mezzanino, sottotetto e campo; nel viewer queste mesh sono **MeshBasic (unlit)**: albedo × luce cotta, quindi nessuna luce dinamica/ibrida/emissiva si somma alla stessa superficie (**niente doppio conteggio**). Le luci dinamiche restano su sedili, tralicci, rivestimento. Codifica `colore = sqrt(luce/p99)`, `luce = colore²·gain` (gain 2,2). Costo: +0,8 MB di trasferimento, +1 programma.
- **Look B rimosso dal viewer dopo il QA** (campo slavato giallo-verde, +150 mila triangoli nell'hero, caricamento 1,37 s contro 0,73 s: non accettabile nemmeno come opzione). Restano come esperimento documentato gli script Blender `stage21_nx2_bake_vertex.py` e `docs/next-experience/rejected/look-baked.js.txt`. Giudizio originale: **B** dà ombre di contatto vere sotto il secondo anello e un campo più coerente col sottotetto, ma i vertici cotti a ≤1,1 m mostrano una grana leggera da vicino e il guadagno si legge soprattutto in settore/bacino; **A** resta più nitido e vivo. **Default = A**; Immagini: `nx6/` e griglie in `docs/next-experience/nx6`.
- Limite dichiarato: non è un video cinematografico; è un primo passo sul percorso (riflessi, AO a schermo, bloom selettivo per mappa emissiva restano da fare).

## 4. P0 UX/UI (revisione desktop + mobile)

Fatto in NX-2: legenda **comprimibile su telefono** (un solo chip «Legenda»), chip «dove sono» (Tribuna · Anello) quando si è vicini, suggerimento che svanisce, **vista hero in verticale** lungo l'asse lungo (lo stadio usa l'altezza), posti bianchi del mosaico smorzati per non saturare il bloom, sheet con riepilogo e «Vedi dal posto/Conferma», Indietro del browser, selezione persistente. Nessun percorso obbligato settore→anello→area.
Dopo il QA: **vista dal posto con sguardo libero** (trascinamento = guardare intorno, pinch/rotella = campo visivo; prima non era collegato), **mosaico TARANTO leggibile** (abbonati = tinta viola sul disegno, non più colore pieno; bianchi smorzati solo del 15 %), soffitto del secondo anello con nervature e file di corpi illuminanti, legenda con «Trattenuto» e «Venduto» (come la pianta 2D), maniglia 44 px, disclaimer 12 px, toast sopra il foglio su telefono.
Aperto: niente test con persone e con lettore schermo; la densità di informazione della scheda posto su telefono da validare su dispositivo fisico.

## 5. DevAssistant (crediti)

**Nessun credito speso, saldo 90, nessun abbonamento.** Proposte mirate (≤3, con costo/integrazione/alternativa gratuita) in `CREDIT_LEDGER.md`, sezione NX-2: N1 texture rivestimento metallico, N2 atlante sagome spettatori, N3 asfalto. Nessuna reference privata caricata.

## 6. Benchmark (stessa macchina e sessione, 2 run cold+warm, rAF non limitato)

Origine: `nx7/*.json`, `scripts/next/bench-all.sh`. R3 = misura del 2026-12-13 col metodo identico (`nx0/baseline-r3-*`; il ri-run su `dist` locale è fallito per un hook rimosso, R3 non è cambiato). I dati NX-1 «cold» di questa sessione (FCP 1,9 s) risentono del primo avvio del processo e **non vanno letti come regressione/miglioramento di NX-2**: in warm NX-1 e NX-2 sono equivalenti (≈0,62–0,70 s al caricamento completo).

| metrica | R3 desktop | NX-1 desktop | NX-2 A desktop | NX-2 B desktop | NX-2 A mobile (emul.) |
|---|---|---|---|---|---|
| trasferito a freddo | 8,13 MB | 7,60 MB | **7,56 MB** | 8,36 MB | 7,56 MB |
| primo draw / interattivo (cold) | 283 ms / 1.495 | 802 / 1.845* | **201 / 296 ms** (stadio completo 951) | 195 / 327 (1.001) | 254 / 323 |
| FCP cold | 156 ms | 1.904* | 352 | 348 | 348 |
| orbita panorama p50/p95/p99 | 13,2/21/23,8 | 13,2/26,4/29,9 | 13,7/25,8/30,8 | 13,5/25,1/29,7 | 5,6/9,6/11,2 |
| zoom settore p50/p95 | 5,9/32,9 | 4,8/13,0 | 4,6/13,2 | 4,2/13,6 | 3,8/8,8 |
| **vista dal posto p50/p95/p99** | 1,8/14,7/27,7 | 4,9/10,2/11,9 | **3,9/7,9/8,9** | **3,8/7,2/7,9** | 3,0/5,8/6,9 |
| cambio posto p50/p95 | 2,7/8,9 | 4,7/10,8 | 3,9/7,8 | 3,7/7,7 | 2,8/5,9 |
| triangoli vista posto | 385 k (1,0 M mobile) | 1,65 M | **446 k** | 446 k | — |
| picking p95 (ms) | 1,0 (Raycaster) | 0,2 | 0,2 | 0,3 | 0,3 |
| programmi shader | 126 | 37 | 32–38 | 39 | — |
| heap JS (vista posto) | 80 MB | — | 36,5 MB | — | — |

**Le colonne NX-2 A/B sopra sono state misurate PRIMA delle correzioni del secondo e terzo QA** (prima del commit 90636f0: senza `viewCover` a frustum, occlusione viva e marquee filtrato): non rappresentano il codice finale. Misura sul codice finale (commit `d3f2651`, build di produzione, stesso metodo, 2 sessioni; `nx7/nx2c-desktop.json`, `nx2c-mobile.json`):

| metrica (NX-2 finale) | desktop | mobile (emulato 414×896@1,5) |
|---|---|---|
| trasferito a freddo | 7,58 MB | — |
| primo draw / interattivo / completo (cold) | 171–201 ms / 253–284 ms / 717–784 ms | vedi json |
| orbita panorama p50/p95/p99 | 14,4 / 25,9 / 28,0 | 5,3 / 10,0 / 10,7 |
| zoom settore p50/p95 | 4,3 / 13,3 | 3,7 / 9,3 |
| vista dal posto p50/p95/p99 | 3,7 / 8,3 / 8,9 | 2,5 / 5,7 / 6,5 |
| cambio posto p50/p95 | 2,7 / 7,7 | 2,5 / 5,5 |
| ritorno panorama p50/p95 | 4,0 / 7,9 | 2,9 / 5,6 |
| picking p95 | 0,2–0,5 ms | 0,2–0,8 ms |
| triangoli: panorama / settore / vista posto | 390 k / 291 k / 446 k | 386 k / 254 k / 404 k |
| stalli >50 ms nelle fasi misurate | 0 | 0 |
| task lunghi al caricamento | 3 (max 304 ms) | — |

Il QA ha misurato l'orbita hero a 8,3/14 ms col metodo con rAF limitato; il mio metodo (rAF libero) dà 14,4/25,9: **i due numeri non sono in contraddizione, ma la costanza a 60 fps in orbita sul panorama non è dimostrata** (p95 25,9 ms ≈ 39 fps nei frame peggiori in modalità libera). Il blocco al primo caricamento (3 task lunghi da ~300 ms) è con ogni probabilità decompressione/parsing del modello e compilazione degli shader (causa non isolata, nessuna misura su telefono).

\*valori falsati dal primo avvio. Lettura onesta:
- **Interattivo prima**: NX-2 mostra il bacino in ≈0,3 s (stadio completo ≈0,95 s) contro 1,5 s di R3 (-80 % al primo interattivo).
- **Orbita panorama**: p50 13 ms (≈75 fps) ma **p95 25 ms** → il bersaglio 60 fps costante in orbita panoramica **non è raggiunto** su desktop; è il caso peggiore (MSAA/bloom + 377 draw con urbano). Le altre viste: vista dal posto p95 8,3 ms (≈120 fps), zoom di settore p95 13,3 ms (≈75 fps): quest'ultimo **non** è a 125 fps (correzione dopo il terzo QA). Frame «mobile emulato» sono sulla GPU del Mac, **non dicono nulla sui 30 fps di uno smartphone reale**: serve un test fisico (iPhone) con il comando della sezione 7.
- Il picking non va confuso col renderer: 0,2 ms contro 1 ms del Raycaster R3.

## 7. Avvio locale e accesso da iPhone

Nella cartella `outputs/iacovone-viewer` del worktree:
```bash
cd /Users/valerio/Desktop/Iacovone-Next/outputs/iacovone-viewer && npm run preview:next-lan
```
Il comando costruisce e serve `dist-next` su `0.0.0.0:5460` e stampa gli indirizzi (es. `http://192.168.x.x:5460/`) da aprire in Safari sull'iPhone, sulla stessa Wi-Fi. Solo desktop: `npm run dev:next` → l'indirizzo stampato da Vite + `/index-next.html`.
Varianti: `?model=nx1` (`?look=b` non esiste più: ricade sul look A). Il preview non è pubblicato né raggiungibile da internet.

## 8. Che cosa NON è stato fatto
Test su telefono fisico; VoiceOver/TalkBack; verifica in dettaglio dei 44 posti non vendibili; geometria reale delle file 15–16; estensione a tutto lo stadio (non decisa: dipende dal verdetto QA); preview separata non pubblicata.

## 9. QA indipendenti
Vedi `NX_QA.md`. Secondo QA: RESPINTO. Terzo QA (commit 90636f0, 2026-12-18): **RESPINTO** — picking dei posti nascosti risolto, ma l'avviso tabelloni era ancora sbagliato (pannelli mancanti nei raggi), `viewCover` bloccava il thread 0,5–0,9 s a ogni selezione/ingresso (marquee dall'hero 8 s e vuoto), sedili bianchi con bloom, soffitto a «tenda a righe», documenti e benchmark non allineati. Le correzioni (commit `d3f2651`) sono descritte sopra e in `NX_QA.md`. **Quarto QA (2026-12-27, commit 1e7eae7): RESPINTO** (piloni e tunnel senza avviso, selezione bloccata dopo un trascinamento, vista dal posto falsa se il volo è interrotto): vedi `NX_QA.md`. Il checkpoint NON è approvato.
