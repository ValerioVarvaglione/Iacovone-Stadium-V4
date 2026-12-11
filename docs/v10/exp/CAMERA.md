# Regia della camera — esperimento `?cam=fast` (V10, 2026-12)

Stato: SPERIMENTALE, non approvato. Senza il flag il comportamento resta quello V9 per costruzione (`plan()` esce subito in `planFast()` solo con `?cam=fast`; l'intro cinematografica V9 non è toccata: `introPlan`/`maybeFinishIntro` invariati).

## Che cosa cambia (solo con `?cam=fast`)
File: `src/scene-3d.js` (`CAM_FAST`, `FAST_MS`, `planFast()`, `glideToSeat()`, `stopFlight()`/`finishStop()`, 1 listener), `src/director.js` (due opzioni nuove di `fly()`, default = V9: `minDuration = 0.9`, `carry = 1`).
- Durate (ms, tabella `FAST_MS`): Esterno↔Settore 900; Settore↔Anello 500; Anello↔Area 400; Area↔Anteprima 800 (stessa scala per il ritorno); Esterno→Anello diretto 950; Anteprima→Esterno 1000; posto→posto 300.
- Percorsi: linea retta (nessun arco di approccio). Unica eccezione: Anteprima→Esterno con UN punto di sollevamento sopra il campo (V9: 3). Easing `inOutCubic` (monotono, nessun rimbalzo). La «trazione» verso il centro campo (`frame`) è 0 sotto i 40 m di spostamento (V9 faceva ondeggiare la vista di 50–58° in Anello↔Area senza spostare la camera) e 0,25 altrimenti.
- Posto→posto: scorrimento di 300 ms se i posti distano ≤ 45 m, altrimenti dissolvenza di ~100+90 ms (nessuna linea retta attraverso la tribuna). V9: taglio 190 ms + dissolvenza CSS 180 ms.
- Interruzione: un tocco/clic/rotellina sul 3D durante un volo lo FRENA (0,22 s lungo la direzione di marcia, partenza alla velocità attuale, vista livellata, perno orbitale davanti, limiti di OrbitControls allargati attorno alla posa per evitare scatti). Il tocco che ferma non è anche un «pick» e `pointerdown`+`touchstart` dello stesso tocco contano una volta. I pulsanti UI ed Esc reindirizzano tramite `go()` (continuità di velocità del director, `carry` 0,35: meno sovra-corsa nei voli brevi). Con `prefers-reduced-motion` `go()` usa durata 0 (nessun volo) e `switchPreviewSeat` salta il volo.
- Mappa chiavi camera → nomi UI: explore = Esterno, overview = Settore (scelta), focus = Anello, drawer = Area (la sotto-vista «Posti» non muove la camera), eye = Anteprima.

## Misure (desktop, Chrome headless 1440×900, Apple M1 reale: ANGLE/Metal)
Ambiente: build di produzione di uno snapshot del codice (HEAD + le mie modifiche) servita in statico; 3 ripetizioni (ovest/est/nord) per transizione. Carico macchina durante le prove 3–9 (altri agenti con Chrome in parallelo): OSSERVATO nei JSON (`loadAvg1min`). Dati grezzi: `docs/v10/exp/camera/*.json`; script `scripts/v10/measure-camera.mjs`.

| Transizione | pian. V9 (ms) | mis. V9 | pian. fast | mis. fast | frame V9 | frame fast | frame mean/P95 V9 (ms) | mean/P95 fast | percorso V9 → fast (m) | rotazione totale V9 → fast (°) | rotazione netta V9 → fast (°) |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Esterno → Settore (panoramica) | 2400 | 2444 | 900 | 936 | 147 | 56 | 16.7 / 16.8 | 16.7 / 16.7 | 414 → 410 | 165 → 153 | 152 → 152 |
| Settore → Anello | 1900 | 1949 | 500 | 540 | 118 | 33 | 16.7 / 16.7 | 16.7 / 16.8 | 203 → 202 | 113 → 100 | 98 → 98 |
| Anello → Area | 1000 | 1040 | 400 | 448 | 62 | 28 | 16.7 / 16.8 | 16.7 / 16.7 | 0 → 0 | 58 → 0 | 0 → 0 |
| Area → Anteprima dal posto | 3000 | 3032 | 800 | 832 | 183 | 51 | 16.6 / 16.8 | 16.7 / 16.7 | 145 → 109 | 121 → 93 | 92 → 92 |
| Posto → posto adiacente | taglio 190 + dissolvenza CSS 180 | ~370 (non misurato dal volo) | 300 | 317 | 0 (nessun volo) | 20 | 16.7 / 16.7 | 16.7 / 16.8 | 0 → 1 | 0 → 1 | 0 → 1 |
| Anteprima → Area (ritorno) | 2800 | 2821 | 800 | 844 | 170 | 51 | 16.7 / 16.7 | 16.8 / 16.8 | 126 → 107 | 118 → 94 | 92 → 92 |
| Area → Anello (indietro) | 1000 | 1044 | 400 | 444 | 63 | 27 | 16.8 / 16.8 | 16.7 / 16.8 | 26 → 26 | 50 → 0 | 0 → 0 |
| Anello → Settore (indietro) | 1800 | 1832 | 500 | 532 | 111 | 33 | 16.7 / 16.7 | 16.7 / 16.7 | 203 → 202 | 113 → 100 | 98 → 98 |
| Settore → Esterno | 2600 | 2631 | 900 | 930 | 158 | 56 | 16.7 / 16.7 | 17 / 16.7 | 479 → 476 | 167 → 154 | 152 → 152 |
| Esterno → Anello (diretto) | 2400 | 2438 | 950 | 977 | 147 | 59 | 16.7 / 16.7 | 16.7 / 16.7 | 369 → 365 | 119 → 108 | 107 → 107 |
| Anello → Anteprima (diretto) | 3000 | 3039 | 850 | 889 | 183 | 54 | 16.7 / 16.7 | 16.8 / 16.7 | 154 → 121 | 155 → 120 | 117 → 117 |
| Anteprima → Esterno | 3600 | 3618 | 1000 | 1010 | 218 | 61 | 16.7 / 16.7 | 16.7 / 16.8 | 364 → 349 | 105 → 43 | 28 → 28 |

Lettura (OSSERVATO): le durate misurate superano le pianificate di 30–50 ms (quantizzazione rAF a 60 Hz + ultimo frame); tutte rientrano nelle fasce richieste. Il tempo di frame è quello di rAF (vsync 16,7 ms): in questa macchina non discrimina V9 da fast; non misura il tempo GPU. Picchi isolati >33 ms compaiono nei JSON (`frameMaxMs`) in entrambi i modi, p.es. alla prima visita di un'area (risorse pigre) e in `go()` verso Esterno (cambio di LOD, 50–130 ms osservati sia in V9 che in fast). La rotazione NETTA è identica (le pose finali sono le stesse); la rotazione totale scende dove V9 sprecava rotazione (Anello↔Area 50–58° → 0°). Le rotazioni nette grandi (90–170°) sono inerenti alle pose di destinazione (vista dal lato opposto) e non riducibili senza cambiare le pose: NON risolto.

## Interruzioni (JSON `interrupt-*.json`, `reduced-*.json`)
Scenari: tocco a metà Esterno→Anello; rotellina poi nuovo `go()`; reindirizzo (ritorno a Esterno a metà volo); 4 reindirizzi a 110 ms ciascuno terminando in Anteprima; Esc a metà Area→Anteprima; tocco a metà Area→Anteprima; due cambi posto ravvicinati + tocco.
- fast: in tutti gli scenari stato finale coerente (`step/view/seat` attesi, `travelling` false, controlli abilitati, errore di posa finale 0,0 m rispetto alla stessa destinazione in modo istantaneo, 0 eccezioni JS). Il tocco ferma il volo entro 500 ms (frenata di 22–75 m a seconda della velocità), nessun «pick» involontario, nessun gradino di rotazione >3°/frame (prima della frenata: 3,2° in un frame dovuti all'azzeramento del rollio, ora assorbiti).
- V9: l'input sul 3D durante il volo viene ignorato (il volo termina); `go()` reindirizza con stato coerente; 0 eccezioni.
- Limite OSSERVATO: nel reindirizzo verso Esterno compare uno stallo di un frame (50 ms in V9, 133 ms in una prova fast) seguito da un recupero: è un picco CPU di `go()` (cambio di LOD), non del director; non risolto.
- reduced motion (emulato con `Emulation.setEmulatedMedia`): in entrambi i modi nessun volo attivo dopo `go()` (`travellingAfter40ms` false), posa finale istantanea.

## 10 cicli Esterno→Settore→Anello→Area→Posti→Anteprima→Esterno con voli reali (`cycles-*.json`)
V9: ~13,4 s/ciclo; fast: ~5,2 s/ciclo (il primo 11,4 s per le risorse pigre). Delta tra ciclo 4 e ciclo 10, dopo GC forzato: geometrie 0/0, texture 0/0, programmi 0/0, heap JS +0,09 MB (V9) / +0,24 MB (fast). Nessun degrado evidente in 10 cicli (OSSERVATO); non è una prova di assenza di perdite a lungo termine.

## Collisioni (`paths-*.json`, sonda `checkPath` esistente, 160 campioni)
Nessun segmento in intersezione con tribune/gallerie in nessuna delle 14 coppie provate per modo; altezza minima sopra la superficie: 1,18–2,5 m (il posto stesso, partenze e arrivi dal posto), ≥ 79 m nelle altre. Il percorso reale con interruzione (waypoint di inerzia e frenata) NON è coperto dalla sonda.

## Catture
`docs/v10/exp/camera/shots-v9/` e `shots-fast/`, nomi `threejs__camera-<modo>__<transizione>__f1..f5.jpg`: fotogrammi reali (screencast CDP in tempo reale) del nostro modello con la UI. In fast 28–59 fotogrammi catturati per volo, 5 salvati (≈12 %, 35 %, 55 %, 78 %, 95 % della durata misurata). Per V9 il passaggio tra posti è un taglio: 1 solo fotogramma.

## Non misurato / limiti
- Mobile: solo viewport emulato 390×844 (DPR 2, tocco), NON un telefono; vedi sezione sotto. Nessuna compatibilità telefono dichiarata.
- Nessun tempo GPU per frame, nessuna prova su Safari/Firefox, nessuna prova con touch reale (pinch/pan) né con tastiera diversa da Esc.
- Giudizio di naturalezza del movimento: ESTIMATED dalle catture, non valutato da persone. Voli da 0,4 s con rotazione di 90–170° (Area→Anteprima) possono risultare bruschi: da valutare.
- Interruzione durante lo scorrimento posto→posto: provata (scenario 7), il tocco dopo due cambi lascia il posto richiesto.

## Mobile (SOLO viewport emulato 390×844, DPR 2, tocco; NON un telefono)
`camera/flights-*-mobile.json`, `table-mobile.md`, `interrupt-fast-mobile.json`, `reduced-fast-mobile.json`. Durante la prova il carico della macchina era 20–22 (altri agenti): i frame sono a 33 ms (30 fps) sia in V9 che in fast, quindi i tempi di frame mobile non dicono nulla sul confronto e NON vanno letti come prestazioni di un telefono. Durate misurate fast: 975 / 575 / 472 / 875 / 324 / 877 ms (Esterno→Settore, Settore→Anello, Anello→Area, Area→Anteprima, posto→posto, ritorno) contro 2481 / 1973 / 1078 / 3059 / taglio / 2837 ms in V9 (V9 mobile, stesso modo di misura). Interruzioni in fast: stato finale coerente in tutti i 7 scenari, 0 eccezioni, il tocco ferma entro 500 ms, reduced motion = nessun volo. Il guard del pagina-propria (`location.href`) è attivo; una prova mobile precedente era stata interrotta da una navigazione estranea (la pagina è passata al server di sviluppo da sola) ed è stata scartata e rifatta.

## Come rieseguire
`node --experimental-websocket scripts/v10/measure-camera.mjs <flights|paths|shots|interrupt|reduced|cycles> <v9|fast> [--base URL] [--mobile]` e `table v9`. Test: `node --test test/v10-camera.test.js` (7 test; suite completa 172 verdi, 0 falliti).
