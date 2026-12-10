# V10 — Audit fotografico (12 foto + 2 video, con priorità al filmato da drone)

Stato: 2026-12-05. Metodo: osservazione diretta di ogni foto e di 78 fotogrammi a 1 fps del filmato 14 (+ fotogrammi a piena risoluzione per categoria), confronto con render V9 a camera simile (`docs/v10/audit/v9-*.jpg`), e **controllo incrociato indipendente** da agenti di sola lettura (vedi `V10_AGENT_ORCHESTRATION.md`). Ogni affermazione è classificata: OSSERVATO (si vede nelle reference), STIMATO (misura/ipotesi da immagini senza riferimento dimensionale), IGNOTO. Nessuna è VERIFICATA con una fonte primaria: **non è stato fatto alcun rilievo né consultata fonte esterna**. I dati sono in `V10_REFERENCE_INVENTORY.md`.

## Limiti delle reference (da leggere prima dei risultati)
1. I due video sono **registrazioni dello schermo** di clip social, ricodificate due volte, con **grading verde-acqua/arancio** molto forte: forma e proporzioni sì, **colori mai**. I colori vengono solo da foto 1, 3, 4, 7, 9, 11.
2. Le inquadrature sono brevi (≈2,8 s), ripetute, ruotate di 90°; fuoco e focale ignoti.
3. Le foto da drone (9, 11, 12) sono prospettiche e senza scala: ogni misura è STIMATA.
4. L'**orientamento rispetto al nord non è ricavabile** dai fotogrammi. Non si inverte lo stadio (regola del progetto); l'orientamento si controlla con OSM, non con le immagini.
5. Il cantiere è visibile ovunque (gru, ponteggi, container, stoccaggi, tensostrutture): è **temporaneo**, va escluso dal modello.

## Filmato da drone (priorità alta) — risultati per tema
Proporzioni di pianta (fotogrammi zenitali 15–22 s e 37–39 s; foto 9, 11):
- **Due agenti indipendenti non concordano, e la discrepanza è registrata, non risolta.** L'«architectural researcher» (da fotogrammi obliqui) stima un ingombro ≈1,9:1 (V9 ≈1,35:1) e una copertura asimmetrica (lato lungo profondo ≈30 %, opposto ≈8 %, campo spostato verso il lato stretto). Il «Blender technical artist» ha controllato i fotogrammi: **solo 17 s e 37 s sono davvero zenitali** (cerchio di centrocampo ≈1,05:1, precisione ≈±3 m); 10 s e 21 s sono obliqui (cerchio ≈1,55:1, quindi lunghezze trasversali accorciate); con le sole viste zenitali il margine tra bordo del tetto e linea di porta è ≈19–21 m e a bordo laterale ≥20 m, **in linea con V9** (23 m e 21 m). Giudizio: **l'asimmetria e il rapporto 1,9:1 NON sono dimostrati** (probabile effetto prospettico), le dimensioni di V9 restano non smentite. Prima di toccare la pianta serve una sovrapposizione OSM/fotogramma zenitale.
- Il campo ha proporzioni compatibili con 105×68 m (rapporto ≈1,6–1,75).
Rivestimento (3–8 s, 71–77 s; foto 3, 5, 7): una **pelle continua d'argento** si raccorda al tetto con un **grosso rullo convesso di gronda** (fascia ≈3–5 m che sporge ≈1,5–2 m, con nervature fini perpendicolari al bordo; STIMATO) senza spigolo netto tra tetto e parete (V9: spigolo vivo su pelle piana inclinata); la parte bassa è ancora in cantiere, con carpenteria e ponteggi a vista (71–73 s). **Non si vede** lo zoccolo bianco a pilastri né la fascia scura né la scritta «IACOVONE STADIUM» come in V9.
Tetto (9–14 s, 65–70 s; foto 2, 3): grandi falde con nervature fini lungo l'asse maggiore, **solo ≈2–3 giunti trasversali per lato lungo (≈70 m)** e un ventaglio radiale di giunti verso gli angoli con colmo diagonale (OSSERVATO). La pendenza **non è misurabile** da viste oblique (V9: ≈17° verso l'interno; il filmato sembra quasi piano: IGNOTA).
Struttura e reticolari (24–36 s, 54–61 s; foto 2): **traliccio spaziale tubolare denso a vista** dietro e sopra l'anello superiore, telai a «rastrelliera» ogni ≈9–10 m con maglia secondaria, visibile come una parete dal campo; intradosso ocra. Altezza alla radice stimata ≈4,5–5 m (V9: 3,2→1,4 m, lettura rada). Sotto la pelle: **telaio d'acciaio scuro aperto con colonne snelle ogni ≈8–10 m e nessuno zoccolo bianco** (3, 8, 72, 76 s). Valori STIMATI.
Gradinate (0 s, 23–30 s, 48–61 s; foto 8): dal campo verso l'esterno — fascia di sabbia, muretto basso con portali incorniciati di bianco, anello inferiore con mosaico, corridoio bianco ≈3 m, anello superiore più stretto e scuro, camminamento, reticolari. Mosaico pixel-art blu/rosso/bianco con lettere (TARANTO leggibile). La curva (testata) è piccola, ≈8 file, dietro un'ampia fascia di sabbia.
Bordo campo (32–36 s, 51–53 s, 62–64 s): arco d'angolo ≈1 m, asta sottile inclinata senza bandierina, **bande di rasatura** appena percettibili; **nessuna porta e nessun cartellone** nel filmato; sabbia di sicurezza ≈4–5 m sul lato lungo, ≈11–12 m dietro le linee di fondo (STIMATE; la sabbia è in parte cantiere).
Contesto (9–14 s, 43–47 s, 65–70 s; foto 1, 9, 11, 12): vedi `V10_ENVIRONMENT_PILOT.md` e sotto.
Rapporto interno/esterno: dalla mensola reticolare e dal cielo aperto sopra le gradinate (36 s, 57–59 s) si ricavano altezza e inclinazione del tetto.

## Fotografie — risultati per tema
- **Facciata** (foto 3, 5, 7, 4): alluminio argentato pieno con micro-rilievo, giunti verticali curvi, deriva forte tra pannelli, sbalzo del tetto sulla pelle; luce radente: scintillio per pannello. → campione materiale, `V10_MATERIAL_PILOT.md`.
- **Tetto** (2, 3, 5, 9): lamiera chiara a nervature e giunti; chiaro con alone azzurro; lato destro (9) quasi bianco.
- **Colore e luce** (1, 3, 5, 7): sera, luce calda radente; l'argento prende arancio dal lato sole e blu freddo dall'ombra.
- **Notte** (8, 10): proiettori sull'anello alto, facciata illuminata in blu/magenta (evento), prato molto saturo, lampioni caldi; seggiolini neri temporanei a bordo campo.
- **Seggiolini** (8, 9, filmato): blu e rosso (blu brillante/rosso vivo) con mosaico; non la palette cremisi/blu navy a zone di V9.
- **Edifici adiacenti** (1, 3, 4, 6, 9): blocchi 4–5 piani bianchi/crema, balconi continui, zoccolo rosso/bianco, scatole scala bianche con porta rossa, tetti piani bianchi o bitume, pini tra i blocchi e lo stadio; tensostrutture bianche temporanee (6).
- **Città e mare** (1, 9, 11, 12): tappeto continuo di blocchi di 5–8 piani, rare torri di 12–16, laguna/mare su un lato (stima 1,5–3 km, IGNOTA).
- **Suolo**: cemento/sabbia chiari intorno allo stadio, campo B verde scuro, erba secca ocra nei lotti vuoti (foto 1, 9, 11); non asfalto scuro e prato oliva come in V9.

## Fotogrammi selezionati per categoria (privati)
`private/references/iacovone/video-frames/v14_cat/`: A panorama/copertura (10, 21, 41, 66 s) · B curvatura (3, 6, 72, 76 s) · C struttura (56, 58, 60 s) · D gradinate (0, 24, 48 s) · E bordo campo (34, 36, 52, 63 s) · F contesto (44, 47, 69 s) · G pianta (17, 37 s). Estrazione completa 1 fps in `v14_1fps/`. Tagli e mappa dei tempi: `V10_REFERENCE_INVENTORY.md`.

## Fotogrammetria / Structure from Motion — verdetto
**Non fattibile in modo affidabile per il guscio dello stadio; il filmato resta solo riferimento di modellazione.** Motivi VERIFICATI: strumenti SfM assenti (`colmap`, OpenMVG, Meshroom non installati; nessun `cv2` Python); il materiale è una registrazione dello schermo ricodificata (nessuna EXIF/GPS, parametri ottici ignoti, rolling shutter, grading), con tagli ogni ≈2,8 s; il tetto è metallo senza texture e il campo è erba ripetitiva. Possibili usi limitati (non eseguiti): raddrizzamento in pianta dei fotogrammi quasi zenitali usando le linee del campo come scala (precisione attesa ±5–8 %, STIMATA) e, forse, 2–3 inquadrature di 2,8 s (40–42 s, 65–67 s) per il contesto a scala arbitraria. **Nessuna elaborazione pesante e nessun servizio esterno sono stati avviati**; non si installa nulla finché non c'è un uso che valga lo sforzo.

## Movimenti del drone come riferimento per la regia dell'hero
Dal filmato (tempi ± 1 s): 0–3 s sfioramento basso del prato e passata laterale lungo il bordo del tetto · 4–12 s rivelazione obliqua che sale e inclina da ≈15° a ≈60° con piccola orbita · 15–23 s deriva zenitale con discesa e poi arretramento che mostra la pianta del tetto · 23–34 s passata bassa lungo la linea laterale a ≈15–20 m con dissolvenza al nero a 31 s e spinta verso la bandierina · 37–77 s serie di colpi da ≈2,8 s (discese zenitali, passate oblique, passate basse sotto le reticolari, arretramenti con orizzonte e mare, orbita finale sul tetto). La variazione di scala per colpo è solo del 10–20 %: **il filmato funziona per ritmo corto e movimenti semplici, non per voli lunghi**. Il flusso di acquisto non deve ripetere voli lunghi.
Due ricette brevi per l'hero (3–4 s, da provare nel Camera Engine esistente senza alterarlo; **non implementate**, solo proposta):
1. *Rivelazione in salita*, 3,5 s, ease-in-out: partenza bassa su un 3/4 con bordo del tetto, orizzonte e mare; salita ≈25 m, inclinazione da −10° a −35°, imbardata ≈20°; arrivo sull'inquadratura V9 predefinita.
2. *Discesa zenitale*, 3,5 s, ease-out: partenza dall'alto (≈200 m) sull'apertura del tetto, discesa a ≈90 m con rotazione di 15° e consegna alla camera interattiva.
L'intro V9 (3,8 s/3,0 s) è già nello stesso ordine di durata.

## Cosa NON è giustificato dal filmato
Le lettere «IACOVONE STADIUM» sul fianco (assenti nei fotogrammi: il progetto le teneva come placeholder), le porte da calcio (non si vedono), i cartelloni a bordo campo (non si vedono), qualsiasi colore dal filmato.

## Cosa resta da verificare
Pianta in scala (sovrapposizione OSM vs fotogrammi zenitali), asimmetria della copertura, sezione trasversale (altezze), orientamento, colori con campioni non classificati dal grading (solo foto 1, 3, 7).


---

# Aggiornamento ciclo 2 (2026-12-10)
- **Interno e reticolari**: analisi dei fotogrammi interni del drone in `V10_INTERIOR_ANALYSIS.md` (tutte STIME ±30 %; rapporto dell'architectural researcher). Punti che cambiano il quadro: l'intradosso del tetto nel filmato 13 (colori naturali) è **antracite scuro**, non ocra (l'ocra del 14 è grading e luce: la riga 13 della matrice delle discrepanze va corretta); lo spazio vuoto tra i seggiolini è la causa dell'aspetto a punti (V9 posa seggiolini da 0,5 m ogni 0,9 m, i posti reali sono contigui); corridoi ogni ≈ 11–14 m (V9 20 m); muro frontale bianco ≈ 1,5–2,3 m; l'indice `G_t037` dell'inventario non è zenitale (lo è `v14_1fps/t038`). Nessuna di queste modifiche è stata applicata al modello in questo ciclo.
- **Benchmark 3D Digital Venue**: `V10_BENCHMARK_3DDV.md`.
- **Edificio pilota ↔ OSM 397712292**: `V10_BUILDING_MATCH.md` (POSSIBILE, non confermato).
