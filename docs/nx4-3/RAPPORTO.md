# NX-4.3 · Rapporto

Concept visivo non ufficiale, nessuna vendita reale. Ramo `release/nx4-3`, sito in `/nx4-3/`, confronto in `/nx4-3/confronto/`.
La pagina principale resta la NX-4.1.1; la NX-4.2 resta in `/nx4-2/`.

**Lo screenshot citato nella richiesta non è arrivato: il messaggio conteneva solo testo.** Il prima e dopo usa la zona che gli somiglia di più, la fila di auto accanto al Campo B.

## Difetti trovati e interventi

| Punto | Difetto vero | Intervento |
|---|---|---|
| Auto | 144 auto in strada a meno di 2 m dalla successiva, file dello stesso modello | 323 auto, distanza minima misurata 7,8 m, modelli e colori alternati, nessuna su incroci, strisce o marciapiedi. Prove in `cars.test.js` |
| Dislivelli e fondale | oltre 640 m c'era una fotografia, giusta da un solo punto. Girando scivolava: contenuto fuori posto da 6 a 463 m, scala da 0,6 a 1,5 secondo l'altezza della camera, ultima riga di pixel ripetuta sotto i 9° | fotografia tolta. Suolo, case, alberi, colline e mare sono geometria fino a 30 km. Foschia e libertà della camera non sono state usate per nascondere il problema |
| Edifici | facciate piatte, tetti a falde con il colmo storto, coperture lisce | cornicioni, tende, pluviali, ingressi, torrini scala, tetti a falde rifatti dalla pianta, guaine con giunti e rappezzi |
| Vegetazione | alberi senza contatto a terra, incolto uniforme | impronta scura a terra, pini, olivi, cipressi e arbusti secchi a densità variabile |
| Stadio | vetrate nere, fessure bianche sotto le tribune, ombre troppo blu, giunti del tetto a puntini | vetrate che riflettono, pavimento sotto le tribune, ombre neutre, giunti continui, muri gettati, sedili e pannelli rifiniti |

Sulle macchine lente le immagini ordinate alla scheda grafica si accumulavano: ora ne restano in attesa al massimo tre.

Trovati dalle prove di questa versione e corretti: 1.636 alberi lontani dentro le case; tende su pareti senza finestre (78 facce di tende nella prova).

## Vetro, tribuna per tribuna

| Lato | Che cosa mostrano video e foto | Scelta |
|---|---|---|
| Ovest | vetro lungo tutto il bordo | confermato |
| Angoli ovest | vetro | aggiunto |
| Est | muretto pieno, nessun vetro | nessun vetro |
| Curve | nessun vetro continuo; una fascia chiara in un tratto della curva sud, non sufficiente | nessun vetro |

La variante con il vetro sui quattro lati è separata: si apre solo aggiungendo `?vetri=progetto` all'indirizzo e non ha pulsanti.

## Invariati

I 15.512 posti: codici, coordinate, orientamento, prezzi e viste dal sedile. L'impronta di riferimento della geometria (`test/nx4/engines/reference.json`) è stata aggiornata per una sola forma, il vetro degli angoli ovest, perché l'estensione era richiesta. Non sono cambiati intro, precaricamento, selezione, Cinema, carrello, abbonamenti dimostrativi, pianta 2D, diagnostica e ripristino dagli errori grafici.

## Prestazioni

MacBook Air M1, linea 4G simulata, vista di apertura, browser senza finestra, macchina libera. Le righe del telefono sono emulate: su un telefono vero i tempi cambiano. Mediana di quattro aperture (tre per il massimo), le due versioni alternate.

| Versione e livello | 3D pronto (4G) | Scaricato | Fotogrammi al secondo | Chiamate | Triangoli | Texture |
|---|---|---|---|---|---|---|
| 4.2, computer | 4,52 s | 3,3 MB | 60 | 63 | 634.759 | 152 MB |
| 4.3, computer | 4,66 s | 3,3 MB | 60 | 70 | 930.699 | 163 MB |
| 4.2, massimo | 4,67 s | 3,3 MB | 60 | 258 | 708.447 | 197 MB |
| 4.3, massimo | 4,83 s | 3,3 MB | 60 | 266 | 1.186.487 | 208 MB |
| 4.2, telefono | 3,62 s | 2,8 MB | 60 | 58 | 610.373 | 68 MB |
| 4.3, telefono | 3,74 s | 2,9 MB | 60 | 66 | 718.743 | 70 MB |
| 4.2, leggero | 3,78 s | 2,8 MB | 60 | 56 | 490.785 | 68 MB |
| 4.3, leggero | 3,88 s | 2,9 MB | 60 | 64 | 556.471 | 70 MB |

Camera sempre in movimento, millisecondi. I tre numeri sono metà delle immagini, 95 su 100 e 99 su 100. Processore e scheda grafica lavorano insieme: per questo nella 4.2 un’immagine poteva costare 18,5 ms e uscirne comunque 60 al secondo. A massimo dettaglio, con tutto lo stadio in giro continuo, entrambe le versioni scendono a 30 al secondo; trascinando a mano restano a 60.

| Versione e livello | Processore | Scheda grafica | Distanza tra le immagini |
|---|---|---|---|
| 4.2, computer | 0,6 / 1,0 / 3,0 | 8,6 / 9,2 / 13,5 | 16,7 / 16,8 / 16,8 |
| 4.3, computer | 0,5 / 1,0 / 1,9 | 8,8 / 9,6 / 12,4 | 16,7 / 16,7 / 16,8 |
| 4.2, massimo | 1,0 / 1,6 / 2,9 | 47,9 / 51,2 / 52,8 | 33,3 / 33,4 / 33,4 |
| 4.3, massimo | 1,3 / 1,9 / 2,6 | 44,0 / 48,1 / 51,0 | 33,3 / 33,4 / 33,4 |
| 4.2, telefono | 0,5 / 0,9 / 1,5 | 6,7 / 8,7 / 10,3 | 16,7 / 16,8 / 16,8 |
| 4.3, telefono | 0,6 / 1,1 / 1,6 | 6,2 / 8,5 / 9,0 | 16,7 / 16,8 / 16,8 |
| 4.2, leggero | 0,6 / 1,0 / 1,4 | 6,3 / 7,2 / 7,8 | 16,7 / 16,7 / 16,8 |
| 4.3, leggero | 0,6 / 1,1 / 1,3 | 6,2 / 7,5 / 8,7 | 16,7 / 16,7 / 16,8 |

Rispetto alla 4.2: avvio più lento di 0,10-0,16 s, memoria grafica circa 15 MB in più sul computer (11 di texture, 4,6 di forme) e 3 MB di texture in più sul telefono. A 60 immagini al secondo la risoluzione non viene abbassata durante il trascinamento.

**Con il Mac a batteria scarica** (16-20%) il browser ha disegnato a 30 immagini al secondo in ogni livello, nella 4.2 come nella 4.3. In quel caso il sito abbassa la risoluzione mentre si muove la camera, fino al 60%, e la ripristina da ferma. Il comportamento è identico nella 4.2. Le tabelle qui sopra sono state misurate prima, a 60; dopo l'ultima modifica, il limite di tre immagini in attesa, a 60 è stato rimisurato solo il livello computer (16,7 / 16,8 / 16,8).

Senza scheda grafica, cioè con il disegno fatto dal processore, un'immagine costa circa il 22% in più della 4.2. È il caso delle macchine di prova, non di un telefono, ma ha fatto alleggerire la terra lontana nei livelli telefono e leggero.

Dati grezzi in `bench/`.

## Prove

| Prova | Esito |
|---|---|
| Unitarie | 323 superate, nessuna caduta, 3 saltate |
| Percorso completo fino alla conferma, Chromium sul Mac | 315 su 315 sulla versione pubblicata |
| Bordi e buchi del fondale, 214 viste da computer più il telefono | nessun punto scoperto |
| Passaggio dalla fotografia al 3D, 8 formati | spostamento massimo 1 pixel |
| Confronto online | 112 file presenti, camere allineate trascinando da entrambi i lati |
| Firefox su Linux | 104 su 104 |
| Chromium su Linux | 104 su 104 sulla versione pubblicata. Nella corsa prima era caduta la copia del testo della diagnosi con gli appunti bloccati, 3 secondi non bastati alla macchina |
| WebKit su Mac | schermi e durata 34 su 34; avvio, acquisto ed errori riusciti sul commit precedente |
| Safari su Mac | 25 su 26. Caduta: la macchina di prova non manda il browser in secondo piano, come nella 4.2 |
| Safari su iPhone simulato | riuscito sul commit precedente; in uno prima la pagina non si era aperta |
| Chrome su Android emulato | 24 su 26. Il 3D si interrompe passando alla notte; acquisto e recupero riescono |

**Android emulato.** La macchina disegna con il solo processore. La stessa interruzione, nello stesso punto, era comparsa in una delle ultime tre corse della 4.2, tra due corse con il sito identico. Nella 4.3 è comparsa in tutte e tre: è quindi più frequente. Il limite alle immagini in attesa ha accorciato la corsa da 1.053 a 704 secondi ma non l'ha tolta. Serve la prova su un telefono Android vero.

WebKit e iPhone simulato sulla versione pubblicata (`27b0f47`): GitHub non aveva Mac liberi e le prove non sono partite; sono state rilanciate.

Gli altri esiti remoti sono del commit `accad66`; dopo sono cambiati solo l'avviso delle licenze e questo rapporto.

## Limiti che restano

- Nessuna prova su telefoni veri: le righe del telefono sono emulate. Su Android emulato il passaggio alla notte può interrompere il 3D.
- Le case lontane oltre la mappa sono plausibili, non rilevate una per una. Tra gli isolati ci sono meno alberi che nelle fotografie.
- Nei video le ringhiere a barre di Est e curve non si vedono; sono rimaste per non togliere un elemento di sicurezza senza prova.
- Sedili e staffe restano semplificati se guardati da pochi centimetri.
- Il livello Massimo, con tutta la scena in movimento continuo, scende a 30 immagini al secondo su M1.

## Verifiche chiuse dopo la pubblicazione (31/12/2026)

| Punto aperto nella 4.3 | Esito |
|---|---|
| Firefox, sessione lunga che si fermava | causa trovata: lo strumento di prova cambiava le misure della finestra mentre la pagina si apriva. Con la finestra ridimensionata dal sistema il blocco non compare. Dettagli in `docs/nx4-3-1/INDAGINI.md` |
| Chrome su Android emulato, grafica interrotta alla notte | causa molto probabile: il guardiano della grafica di Chrome su una macchina senza scheda grafica. Con il guardiano spento 3 corse su 3 riuscite, normale 1 su 3 |
| WebKit sulla versione pubblicata | riuscito alla ripetizione |
| Safari su iPhone simulato | riuscito alla ripetizione |
| Safari su Mac, secondo piano | resta aperto: la macchina di prova non manda davvero il browser in secondo piano. Va provato a mano |
| Fluidità con il Mac in carica | 60 immagini al secondo su computer e telefono emulato, con risoluzione piena da fermo |
