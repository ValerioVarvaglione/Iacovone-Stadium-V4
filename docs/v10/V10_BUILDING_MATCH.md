# V10 — Verifica dell'edificio della foto 1: è l'OSM way 397712292?

Stato: 2026-12-10 · Autore: architectural researcher (sola lettura; nessun file di modello o di scena toccato; nessuna consultazione di rete). Nessuna fotografia è riprodotta: le immagini stanno in `private/references/iacovone/`.
Classi: **OSS** osservato · **VER** verificato (qui = dato del repository, non fonte esterna) · **STI** stimato · **IGN** non determinabile.

## 1. Conclusione (calibrata)
**POSSIBILE (tendente a PROBABILE), NON CONFERMATO.**
- L'impronta 397712292 è **compatibile** con il blocco in primo piano a destra nella foto 1 su tutte le verifiche che si possono fare senza georeferenziazione: tipologia (L con braccio lungo e ala corta), posizione relativa (davanti allo stadio, estremo vicino all'angolo), distanza (≈ 15–20 m dalla pelle), chiralità dell'L (ala a sinistra-in-primo-piano, braccio lungo che arretra a destra), esistenza di una posa di camera coerente con tutto il quadro.
- Ma **non è discriminante**: un adattamento 2D con camera libera funziona anche per altri L vicini (397709786 a 58 m, 397712252 a 62 m, altri), e **due dei tre blocchi della foto 1 (i due a sinistra) non hanno una controparte certa nel set di 66 impronte del modello**. Non si può presentare l'identità come verificata. In particolare, **l'altezza del modello (15,55 m) non è un'evidenza**: è un valore del generatore, senza tag OSM (`stage1_urban.py`, `height_evidence: estimated`; `docs/URBAN_REFERENCE_AUDIT.md`: nessun `height` né `building:levels`). Nella foto 1 il blocco ha **4 livelli** (piano terra con zoccolo rosso/bianco + 3 piani balconati: OSS), non 5.
- Sposta a **PROBABILE** una qualsiasi di queste prove (§6): foto con metadati GPS e quota, il cantone degli edifici (numero civico/«edificio a L» del Comune), un confronto con un'altra ripresa che mostri insieme il blocco e il Campo B, o una vista da strada.

## 2. Dati dell'impronta (VERIFICATI nel repository, `v9_data/footprints.json`, sistema Blender)
Anello (Blender x, y) → scena three (x = nord, z = est = −y):
| Vertice | Blender (x, y) | Three (x, z) | Distanza dalla pelle del modello (a = 94) |
|---|---|---|---|
| P0 | (123,78; −63,62) | (123,8; 63,6) | 31,6 m |
| P1 | (113,53; −56,05) | (113,5; 56,1) | 20,0 m |
| P2 | (75,90; −106,54) | (75,9; 106,5) | 34,7 m |
| P3 | (102,06; −125,92) | (102,1; 125,9) | 59,6 m |
| P4 | (109,60; −115,86) | (109,6; 115,9) | 53,8 m |
| P5–P7 | piccola rientranza di 1,7–2,3 m (vano scale) | ≈ (92–95; 105–107) | 37–39 m |
- **Forma**: L. Braccio lungo **63,0 m × ≈ 12,7 m** (lato esterno P1–P2, che *guarda lo stadio*; lato opposto P7–P0 = 52 m), ala **32,6 m × 12,6 m** (P2–P3, P3–P4) attaccata all'estremo P2 e diretta **verso nord-est, cioè lontano dallo stadio**. Il vano scale è la rientranza P5–P7 all'angolo interno. Cortile interno minuscolo (anello 2 di 1,6 × 0,14 m: ignorabile).
- **Orientamento**: asse lungo a **rilevamento 126,7°/306,7° (SE–NO)**, cioè a **53,3° dall'asse N–S dello stadio**; ala a 36,5°. Non è parallelo né ortogonale all'asse dello stadio, ma **parallelo alla strada diagonale OSM 477069378** (NO–SE) che passa tra il blocco e lo stadio. Nello stesso reticolo (stessi 53,3°/143,3°) stanno 397709786, 397711233, 397712252, 397710289, 397710401.
- **Distanza dallo stadio**: «dist» del generatore = 17,2 m (dall'involucro che include tetto/fondazioni). Dalla sola pelle V9 (anello a = 94, r = 22) il lato P1–P2 sta a **20 m** in P1, minimo **≈ 14,9 m** a ≈ 35–40 % della lunghezza, poi diverge a 34,7 m in P2. L'estremo P1 sta davanti all'**angolo nord-est** della pelle. (VER come numero, **STI** come distanza reale: l'anello a = 94 è un adattamento, ±5 m.)
- **Altezza 15,55 m** = 5 livelli del generatore (STI, non evidenza). Il pilota V10 usa 4 livelli (≈ 12 m), coerente con la foto.
- **Orientamento del modello**: la corrispondenza OSM → modello è verificata con la sola rotazione (RMS 9,6 m su 66 edifici; `docs/V6_ORIENTATION_CORRECTION.md`); nord = +x, est = +z; Campo B a est (z = +82…+152, x = −91…+16). **Non si ribalta nulla.**

## 3. Cosa mostrano le foto (OSS, descritto a parole)
- **Foto 1** (sera, luce calda, tele da posizione elevata): stadio con lato lungo quasi frontale; a sinistra una porzione di testata/angolo curvo; **tre blocchi bianchi** davanti: *A* (estrema sinistra, 4 piani + piano terra, balconi continui), *B* (centro-sinistra, dietro un muretto, 4 piani) e *C* (destra) = **L** con volume anteriore (4 campate frontali, tetto chiaro in membrana con scatola scala) e braccio lungo con tetto scuro a tre scatole che **arretra verso destra e verso lo stadio**, con l'**estremo lontano quasi a contatto con la pelle** sotto l'angolo arrotondato destro. Tra i blocchi e lo stadio: pini; a destra dello stadio: gradonata color sabbia, rampa/strada curva e area recintata con pali di illuminazione; a sinistra dello stadio: un palo di proiettori.
- **Foto 4 e 3** (tele sul blocco C e sull'angolo): conferma lo spazio tra l'estremo del braccio lungo e i pilastri dello stadio (≈ 1–1,5 volte lo spessore dell'edificio, **STI** 12–25 m), il vano scale in striscia stretta all'attacco tra il volume anteriore e il braccio, tende a strisce rosa.
- **Foto 9** (drone da lato opposto, osservatore a ovest che guarda a est, STI: è la Gradinata Est con il mosaico sul lato lontano e il Campo B a destra del fondo): **due complessi a L** bianchi dietro l'angolo lontano; il più vicino alla pelle ha un cortile con auto e pini a ≈ 15–25 m dal bordo del tetto. **Il secondo complesso, più grande, ha l'ala attaccata all'estremo sinistro del corpo lungo, cioè chiralità opposta**: non può essere il 397712292 (ma potrebbe essere 397709786).
- **Foto 11** (drone da sud-sud-est che guarda a nord-nord-ovest): lo stadio, il Campo B in primo piano a destra e i blocchi bianchi lungo la strada a destra/dietro.

## 4. Metodo
1. **Orientamento rispetto allo stadio.** Dalla geometria della foto 1 (stadio visto di lato, con la testata a sinistra) la ripresa avviene dal lato est/nord-est e guarda verso ovest-sud-ovest.
2. **Posizione relativa.** Misurando in foto scala e spostamento laterale: stadio (centro a x ≈ 950 px) e blocco C (centro a ≈ 1395 px); scala ≈ 9,5 px/m al piano dello stadio e ≈ 9–13 px/m sul blocco → scostamento laterale ≈ 33–47 m al piano del blocco ⇒ rilevamento della direzione di ripresa ≈ 237–243° (STI ±25°), cioè **camera a ≈ 55–65° (NE–ENE) dal centro dello stadio**.
3. **Adattamento completo (script in scratch, non nel repository).** Modello a foro stenopeico con camera puntata al centro dello stadio; vincoli (OSS, in px sulla foto 1920×1440): estensione orizzontale della pelle dello stadio 45–1860; centro del blocco C ≈ (1395, 1100); larghezza ≈ 650 px; altezza apparente della pelle ≈ 170 px. Griglia su rilevamento 0–360°, distanza, quota. Miglior soluzione per 397712292: **rilevamento 60° dal centro dello stadio**, centro del blocco ≈ (1340–1370, 1050–1120), **estensione orizzontale del blocco ≈ 1076–1697 px contro 1070–1720 osservati**, pelle ≈ 34–1849 px.
4. **Verifica di discriminazione.** Lo stesso adattamento è stato ripetuto per altri candidati (397709786, 397712252, 397710289, 397710161, 397710526, …): **ognuno trova una camera con errore simile** → il solo adattamento 2D **non identifica** l'edificio. Contano le prove indipendenti (§5).

## 5. Verifiche ed esito
| # | Prova | Esito | Valore probatorio |
|---|---|---|---|
| 1 | L con braccio lungo ≫ ala (63:32,6) e profondità ≈ 12,6 m (≈ 4 campate da ≈ 3,15 m) | **coerente** (4 campate frontali OSS) | medio (tipologia diffusa) |
| 2 | Chiralità: con camera a NE–ENE l'ala sta **a sinistra, in primo piano**, il braccio lungo **a destra, in fuga**, il vano scale tra i due | **coerente** (nel modello e in foto 1) | medio (50 % per caso) |
| 3 | Estremo del braccio lungo a contatto con l'angolo dello stadio, distanza 15–20 m | **coerente solo per 397712292** tra gli L (gli altri L stanno a 58–62 m) | **alto** se l'estremo lontano in foto è proprio quello |
| 4 | Dietro/a destra del blocco non compaiono altri blocchi: il 397711233 (slab 38,5×12,6, a 35 m) cadrebbe a ≈ 63 m a destra, **fuori campo** | coerente | basso |
| 5 | Palo di proiettori a sinistra dello stadio = Campo B (a est-sud-est, «davanti a sinistra» da NE) | **coerente** | basso–medio |
| 6 | Pini tra blocchi e stadio | coerente (non verificabile col modello: vegetazione assente) | nullo |
| 7 | Numero di livelli: modello 5 (generatore), foto 4 | **non confrontabile** (altezza non è un dato OSM) | nullo |
| 8 | Blocchi *A* e *B* a sinistra: a ≈ 35–80 m a sinistra e 20–40 m dietro/davanti al C | **nessuna controparte chiara** nelle impronte (a 0289, 0401: *più vicini* alla camera di B; la posizione di B ricade su suolo libero) | **debole contro**: o impronte mancanti/demolite, o pose/prospettiva sbagliate di ±30 m |
| 9 | Foto 9: complesso a L più vicino alla pelle, cortile con pini a 15–25 m | coerente con 397712292 | medio |
| 10 | Foto 9: secondo complesso con chiralità opposta | coerente con un altro L del gruppo (probabile 397709786) | medio (esclude l'ambiguità tra i due) |

Nessuna prova è contraddittoria in modo netto; la prova 8 è il punto debole. Nessuna prova è «forte» da sola (assenza di geo-riferimento). Da qui la valutazione **POSSIBILE (tendente a PROBABILE)**.

## 6. Prove che deciderebbero
1. Metadati della foto 1 (GPS/quota/orientamento/focale): **IGN, non presenti** nei file in nostro possesso (nessun EXIF utile).
2. Un secondo punto di vista dello stesso blocco (foto 3, 4 sono dalla stessa posizione) con un riferimento dimensionale (autovettura nota, larghezza della strada).
3. Il conteggio delle campate della facciata lunga (≈ 20 per 63 m) in una ripresa meno scorciata: non disponibile.
4. Fonte esterna (catasto/Comune/Street View): richiesta di rete, non eseguita in questo compito.
5. Verifica degli altri tre blocchi del gruppo con le stesse prove (se A e B si identificano, anche C è confermato per esclusione).

## 7. Camera consigliata (coordinate di mondo three) — **senza spostare l'edificio**
Convenzione: x = nord, y = alto, z = est; origine = centro del campo; angoli dal centro dello stadio. L'edificio sta a (99,4; 92,1) e non si tocca.
| Posa | Posizione (x, y, z) | Target | fov verticale (aspect 4:3, 1440 px) | Nota |
|---|---|---|---|---|
| **Pratica (fov di default 36°)** | **(155, 45, 232)** (rilevamento ≈ 56°, distanza orizzontale ≈ 280 m dal centro, quota ≈ 45 m) | (0, 8, 0) | **36°** | usa il `PerspectiveCamera(36)` esistente; blocco C nel quadro a ≈ x 1330–1500, y ≈ 1110 px su 1920×1440; pelle ≈ 70–1830 px |
| Più fedele al tele della foto | (250, 80, 433) (rilevamento 60°, distanza 500 m, quota 80 m) | (0, 10, 0) | 19,7° | prospettiva più compressa; centro C ≈ (1371, 1049); estensione C 1087–1751 |
| Molto tele | (325, 150, 563) (rilevamento 60°, 650 m, 150 m) | (0, 10, 0) | 15° | richiede limiti di camera ampi; centro C ≈ (1338, 1122); estensione 1076–1697 |
- Tolleranza di rilevamento: **±10°** (da 50° a 70° il blocco resta a destra dello stadio e davanti ad esso). Con aspetto 16:10 il campo orizzontale è ≈ 1,2× più largo, il blocco resta nel quadro.
- La posa «foto» (`heroPhoto`) già descritta in `V10_ENVIRONMENT_PILOT.md` (camera a nord-est) è **nella stessa direzione**: la scelta del rilevamento è coerente. La camera ha `far = 2400`, quindi le tre pose sono entro il limite.
- Le quote sono **sul piano del campo** (y = 0); il terreno nel punto di ripresa è IGN (il modello usa una piana di base: `terrain_z`), quindi la camera non collide.

## 8. Riserve e rischi
- Le cifre dell'adattamento (rilevamenti, quote, fov) sono **STIME** (camera libera, 4 gradi di libertà contro ≈ 5 vincoli misurati a occhio, ±30–50 px).
- Il ribaltamento dello stadio non è ammesso: tutte le deduzioni sopra assumono nord = +x, est = +z (verificati in V6).
- Non presentare nel prodotto «l'edificio reale» finché non è chiuso il §6: il testo pubblico del pilota dice già che è un edificio **ispirato alle foto**, non una replica.
