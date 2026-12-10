# V10 — Analisi dell'interno dello stadio (reticolari, gradinate, intradosso, bordo campo)

Stato: 2026-12-10 · Autore: architectural researcher (sola lettura sul modello; nessun file di modello toccato). Il documento **descrive** le immagini: nessuna fotografia, fotogramma o derivato è riprodotto qui. Le immagini stanno in `private/references/iacovone/` (gitignorata).

Classi: **OSS** (osservato direttamente), **STI** (stima, con metodo e incertezza), **IGN** (non determinabile). Nessuna affermazione è VERIFICATA da fonte esterna (nessuna consultazione di rete).

## 0. Fonti, tempi e avvertenze (da leggere prima)
- **Filmato 14 (drone, `reference-iacovone14`)**: schermo registrato, *grading verde-acqua/arancio*. Usato **solo per forma e proporzioni**. I tempi sono **secondi reali** del filmato; il file 1 fps `v14_1fps/tNNN.jpg` corrisponde al secondo NNN−1 e i file `v14_cat/*_tNNN.jpg` seguono lo stesso indice (es. `C_..._t058` = 57 s). Frame interni analizzati: 0 s, 23–30 s, 32–36 s, 54–61 s (lo 0 s è un'inquadratura bassa con interfaccia del lettore).
- **Filmato 13 (`reference-iacovone13`)**: ripresa a mano a livello campo (iPhone), cielo coperto, **senza il grading del 14**. Mostra lo stadio in uno **stato molto più avanzato** (gradinate pulite, tabelloni blu sul parapetto, panchine coperte, grande schermo LED in un angolo, fascia perimetrale di **sintetico blu** attorno al campo). Fotogrammi `v13_t001…t025` (secondi ≈ 1, 4, 7, 10, 13, 16, 19, 22, 25). Colori **plausibilmente più attendibili** di quelli del 14 ma **non verificati** (compressione, esposizione automatica): li uso solo come indicazione (IGN per valori assoluti).
- Il 14 mostra il **cantiere** (sacchi, ponteggi, gru, ghiaia); il 13 mostra il **quasi finito**. La data dei due stati è IGN. Tutto ciò che è temporaneo (gru, ponteggi, sacchi, cestelli, vetri provvisori, sedute nere provvisorie a bordo campo) va escluso dal modello.
- **Segnalazione di indice (correzione all'inventario)**: il file `G_topdown_proportions_t037.jpg` **non** è zenitale: è la vista bassa dalla bandierina (36 s). Lo zenitale a 37 s è `v14_1fps/t038.jpg`; il quasi-zenitale citato come «17 s» (`G_..._t017`, 16 s) è obliquo di circa 15–35° (cerchio di centrocampo ≈1,04:1 in larghezza/altezza, ma trapezio evidente: lato lungo lontano ≈1208 px, vicino ≈1455 px).
- **Scala**: nessun riferimento dimensionale certo. Riferimenti usati, tutti ASSUNTI (STI): seggiolino largo/passo ≈ 0,45–0,50 m (nel modello `SEAT.width` = 0,5 m); cerchio di centrocampo Ø 18,3 m; campo 105 m; linee ≈ 12 cm. Ogni misura qui sotto ha incertezza dichiarata. **Nessuna misura è «da rilievo»**.

## 1. Come lo fa oggi il modello (parametri letti dal codice)
| Parametro V9 | Valore | Origine |
|---|---|---|
| Anello inferiore | 17 file, passo radiale 1,32 m, alzata 0,39 m, quota di partenza 1,7 m, cima ≈ 8,5 m, pendenza ≈ 16,5° | `seat-layout.js` `TIERS.L` |
| Anello superiore | 12 file, passo 1,30 m, alzata 0,52 m, partenza 11,8 m, cima ≈ 18,2 m, pendenza ≈ 22° | `TIERS.U` |
| Seggiolino | larghezza 0,5 m **posato ogni 0,9 m** (`createSeatLayout(spacing=.9)`), profondità seduta 0,46 m | `seat-geometry.js` `SEAT`, `seat-layout.js` |
| Corridoi radiali | larghezza ≈ 1,36 m, a ±0, ±20, ±40 m (lati lunghi) / 0, ±15 m (testate) | `aisleAt()` |
| Struttura | soletta del ballatoio a quota 9,3–10,6 m (a = 77–79,2), parete posteriore a 17,0 m, corpo inferiore con rake 1,0→7,9 m | `stage4_structure.py` |
| Reticolari | 64 campate (≈ 8,8 m), sezione triangolare (1 corrente sup., 2 inf.), profondità 3,2 m alla radice → 1,4 m in punta, 8 pannelli, correnti 0,34–0,5 m, diagonali 0,2–0,3 m, montante 0,9×1,0 m da 17,0 m alla radice; intradosso del tetto 24,65 m (a = 94) → 30,2 m (bordo interno, a = 75,7); bordo interno del tetto a 55,3 m dall'asse corto (21 m dalla linea laterale) | `stage7_roof_trusses.py` |

## 2. (a) Reticolari del tetto

**OSSERVATO** (23–30 s, 36 s, 54–61 s nel 14; t004, t010, t016 nel 13):
- Le campate principali sono **travi a sbalzo tubolari con correnti inclinati e *incurvati*** (profilo ad arco che scende verso la parete posteriore: 57 s, banda superiore del fotogramma), con **traliccio secondario fitto triangolato (X e K)** tra le travi e **correnti longitudinali** che collegano le campate: dal campo l'intradosso si legge come una **griglia tridimensionale densa**, non come una fila di travi staccate (36 s, 54–56 s; 13: t004, t016).
- La zona tra la parete posteriore dell'anello alto e l'intradosso è occupata da traliccio e da una **fascia scura a maglia fine** (rete/schermo) in cui si intravede il cielo (57 s; 13: t010 mostra un traliccio chiaro a parete dietro il grande schermo LED).
- Ai **cantonali** compaiono **torri a traliccio verticali** dalla testata dell'anello al tetto (59 s) e il tetto presenta un **taglio diagonale** nel vano d'angolo (13: t004, cielo visibile nella smussatura dell'apertura).
- Sul **bordo interno** (labbro) sono montati **proiettori** a passo regolare (36 s, 54–56 s; 13: t016).
- **Ombra a denti** sul campo (36 s, 54–56 s; 13): il bordo dell'ombra del tetto ha una dentatura periodica, cioè le punte delle travi/i proiettori proiettano ognuno la propria ombra.
- **Colore dell'intradosso — correzione al registro precedente**: nel 14 appare ocra/oliva (sole radente + grading), nel 13 (cielo coperto, senza grading) appare **molto scuro, grigio-antracite con dominante blu** (valori medi misurati su un campione di pixel: sRGB ≈ 25–50, quindi *albedo molto bassa*), con i correnti e la fascia dei traversi più chiari (sRGB ≈ 35–55 sul campione). Quindi «intradosso ocra» (riga 13 della matrice delle discrepanze) **non è sostenuto**: l'ocra è con alta probabilità un effetto di grading e di luce riflessa dal prato. **STI**: intradosso e correnti in grigio scuro neutro-caldo, riflettanza bassa; i membri secondari più chiari. **IGN** il valore assoluto (esposizione automatica del telefono).

**STIME** (metodo → valore ± incertezza):
- *Passo delle campate principali*: nel fotogramma 57 s i telai principali distano ≈ 330 px nell'immagine; il passo-seggiolino del primo anello (distanza simile, il tetto è ≈ 15–25 % più lontano) è ≈ 15,5 px → 330 / (15,5/1,2) ≈ 25,5 passi ≈ **11–13 m**; la dentatura dell'ombra (54–56 s) dà un passo di ≈ 75 px su un cerchio di centrocampo di 300 px (18,3 m) ⇒ **≈ 4,5–5,5 m** (un dente per ½ campata). Sintesi: **campata ≈ 9–13 m (centro ≈ 11 m), ±30 %**; proiettori o denti ≈ 2 per campata. V9: 8,8 m → il passo è nello stesso ordine; il problema non è la spaziatura.
- *Altezza complessiva della zona strutturale* tra la parete posteriore e l'intradosso (travi + schermo): ≈ **10–14 m, ±35 %** (13: t016, rapporto con l'anello inferiore di 17 file, assumendo alzata 0,4 m → 7 m ≈ 70 px). V9: 17,0 → 24,65 m = **7,6 m** di cui il montante 4,6 m è un pilastro isolato. Quindi la lettura «rada» di V9 viene da profondità minore **e** dal vuoto sotto la trave (solo montanti), non da una spaziatura sbagliata.
- *Profondità della trave alla radice*: IGN con precisione migliore di «≈ 3–6 m»; la stima precedente di 4,5–5 m resta plausibile ma non verificabile.
- *Sbalzo e bordo interno*: il bordo interno del tetto, confrontato con le altezze degli anelli (13: t016, rapporti angolari base-parete → cima anello inferiore → cima anello superiore → labbro = 90 : 58 : 147 px, cioè 100 : 64 : 163), risulta **più basso di quanto darebbe V9 per un osservatore a livello campo** (V9 darebbe ≈ 100 : 84 : 240 con osservatore al centro e 100 : 98 : 210 a bordo lato lungo): il labbro è circa il **25–30 % più basso** (STI, molto debole: la posizione dell'osservatore è IGN). Se confermato, l'intradosso al labbro sarebbe ≈ **23–27 m** (V9: 30,2 m), cioè il tetto sarebbe quasi piano/lievemente inclinato, in accordo con la voce 9 della matrice («quasi piano»). Non agire senza una seconda misura (v. §7).

**Differenze rispetto a V9** (immagini `v9-interior-pitch-corner/east/seat-wide`): trave corta e lineare, solo labbro a sbalzo con cuscinetto chiaro azzurro, intradosso piatto e buio, nessuna rete secondaria tra le campate, nessun proiettore a passo regolare sul labbro, nessun traliccio d'angolo.

**Raccomandazioni di modellazione (reticolari)** — solo `stage7_roof_trusses.py` (gruppo `trusses`, nascosto nei viste di settore; nessun id di posto toccato):
1. Aumentare la **profondità alla radice** a 4,5 m (range 4–6) mantenendo 1,4 m in punta, e **incurvare** il corrente inferiore (freccia ≈ 0,6–1,0 m, STI) verso la parete posteriore.
2. Aggiungere un **piano di traliccio secondario** tra campate adiacenti a livello del corrente inferiore (correnti longitudinali ogni ≈ 2,5–3 m + diagonali a K): è l'elemento che crea la griglia densa osservata. Costo stimato +10–18k triangoli con sezioni quadre a 4 facce senza tappi (già usate); **preferire l'unione in una sola mesh e due soli materiali**; 0 draw call in più.
3. Sostituire il montante isolato da 4,6 m con una **colonna a traliccio** più il **bordo scuro a maglia** (banda di 3–4 m con alpha-test o texture) tra radice e parete.
4. **Intradosso**: materiale grigio-antracite (riflettanza ≈ 0,05–0,10, STI), **non ocra**; membri secondari 20–30 % più chiari; nessuna emissione.
5. **Proiettori sul labbro**: piccole scatole (≈ 0,5×0,4×0,3 m, STI) ogni ≈ 5 m, istanziate; opzionale emissivo solo di notte.
6. **Angolo**: due torri a traliccio verticali alle estremità dell'apertura e smussatura diagonale dell'angolo dell'apertura (già voce 6).

## 3. (b) Gradinate

**OSSERVATO** (23–36 s, 54–61 s; 13):
- **Ordine dal campo**: fascia di terreno/sabbia chiara (≈ 5–8 m lato lungo, ≈ 9–13 m dietro le testate) → **muro frontale bianco in calcestruzzo** (liscio, con un «labbro» e una fessura d'ombra alla base) → anello inferiore con mosaico → **ballatoio/corridoio bianco con parapetto e corrimano** → anello superiore **più scuro (rosso amaranto/bordeaux)** → **parete posteriore chiara** → struttura del tetto.
- **Spezzatura in blocchi**: scalette radiali bianche tra blocchi di posti; nel 57 s i blocchi dell'anello inferiore contano ≈ 14–35 posti.
- **Bocche scure (vomitori)** nel muro frontale dell'anello inferiore, con cornice bianca (57 s; 13: t004, t010, t016) e **cabine/riquadri scuri** alla base dell'anello superiore (57 s). Nel 13 il **tunnel** centrale ha una cornice bianca a «ponte».
- **Posti**: blocchi di colore pieno (rosso/blu) senza spazi visibili tra un seggiolino e l'altro; il mosaico si legge come pixel-art perché i posti sono **contigui**. Seggiolino con schienale alto, doppio colore (guscio e seduta) (13: t022, t025).
- **Testate**: anello inferiore con poche file (≈ 7–10 visibili) e **anello superiore piccolo** (≈ 4–6 file) (36 s sinistra; 59 s; 13: t010); non l'anello uniforme 17+12 di V9.
- **Parapetto frontale**: nel 13 una fascia blu pubblicitaria corre sul muro; nel 14 il muro è nudo.

**STIME**:
| Voce | Valore (metodo) | Incertezza |
|---|---|---|
| File anello inferiore (lato Est) | **16–17** (conteggio riga per riga su zoom del 57 s, sul blocco senza lettere) | ±1 |
| File anello superiore (lato Est) | **8–10** (conteggio su zoom del 57 s; coerente con il rapporto d'altezza 48:90 px × 16 file ≈ 8,5 file nel 13: t016) | ±2 |
| Larghezza dei corridoi radiali | ≈ 1,0–1,3 m (banda bianca ≈ 1,6–2,4 passi-seggiolino) | ±30 % |
| **Interasse dei corridoi** | ≈ **11–14 m** (≈ 6 scalette su 2139 px a ≈ 31 px/m) | ±30 % |
| Altezza del muro frontale + labbro | ≈ **1,5–2,3 m** (zona bianca sotto la prima fila, 70 px a ≈ 31 px/m) | ±35 % |
| Larghezza dei vomitori inferiori | ≈ 3,5–5 m, ogni ≈ 25–30 m | ±30 % |
| Altezza visibile del ballatoio bianco + parapetto | ≈ 2–2,5 m (non è la larghezza in pianta; IGN la larghezza) | ±40 % |
| Passo di fila e alzata | **IGN**: il rapporto altezza apparente/larghezza del seggiolino (≈ 0,9) e l'elevazione di ripresa (5–12°) suggeriscono passo ≈ 0,75–0,9 m e alzata ≈ 0,35–0,45 m | ±30 % |

**Differenze con V9**:
- **Densità del seggiolino**: V9 posa un seggiolino da 0,5 m **ogni 0,9 m**, cioè riempie il ≈ 55 % della riga; la realtà è ≈ 100 % (posti contigui, passo ≈ 0,5 m): è la causa principale dell'effetto «punti su fondo scuro» nelle viste interne e del mosaico che si legge male. Il numero di posti non è dimostrabile da qui, ma la geometria visibile è sparsa.
- **Profondità di fila**: 1,32 m (V9) contro ≈ 0,8 m stimati: l'anello inferiore di V9 è ≈ 22 m in pianta contro ≈ 13–15 m (STI, debole). La sagoma esterna è però calibrata sull'OSM: probabilmente nella realtà c'è più spazio per ballatoio/corridoi.
- **Rapporto d'altezza**: V9 anello superiore alto 6,2 m su 12 file; il rapporto inferiore:superiore reale è ≈ 1 : 0,6 (OSS), V9 1 : 0,94.
- **Corridoi**: V9 ogni 20 m (±0, ±20, ±40), reali ogni ≈ 11–14 m.
- **Muro frontale**: V9 ha un parapetto **blu** (`ARCH_pitch_parapet`); reale bianco/crema, più basso della fascia blu.
- **Bocche scure**: assenti in V9.
- **Testate**: V9 identiche ai lati lunghi.

**Raccomandazioni (senza toccare id, posizioni, picking dei posti)**:
1. **Riempire visivamente la fila** senza muovere i posti: allargare la geometria del seggiolino (solo vista) a ≈ 0,8–0,85 m **oppure** aggiungere sotto ogni fila una fascia continua del colore della zona (tinta dei posti) — richiede un test equivalente sul picking (nessun cambio di id). Impatto visivo alto, costo di triangoli ≈ 0.
2. **Muro frontale**: ricolorare `ARCH_pitch_parapet` bianco-crema calcestruzzo e togliere il blu in default; aggiungere una fessura d'ombra alla base.
3. **Vomitori come decalcomanie/aperture scure sul muro** (non tagliano file): 1 ogni ≈ 25–30 m, 3,5–4,5 m × 2–2,5 m, con cornice bianca. Gli id dei posti non cambiano. Se invece si volessero come aperture vere vanno testate le file tagliate (rinviato in matrice, voce 10).
4. **Ballatoio**: fascia chiara con parapetto/corrimano continuo (la soletta c'è già: `STRUCT_mezzanine_slab`).
5. **Parete posteriore** chiara, non scura; l'ombra del tetto la scurisce da sola.
6. **Corridoi**: non spostare (determinano i posti saltati); eventuale solo finitura delle scalette in bianco.
7. **Anello superiore**: tinta amaranto più scura dell'inferiore (13: t010, t016; 14: 57 s dopo correzione del grading: la differenza di luminosità è reale perché è in ombra).

## 4. (c) Intradosso del tetto e bordo

**OSSERVATO**:
- Il **labbro interno** è un bordo sottile (fascia chiara, spessore apparente ≈ 1–1,5 m, STI ±50 %) con leggera risalita verso il campo e **proiettori** a passo regolare; non ha il «cuscino» del bordo esterno. Dentro, il tetto è un **piano di lamiera** con nervature, visto dal basso come superficie scura piatta con la griglia di travi sopra/sotto.
- **Apertura del cielo**: grande, con angoli smussati (13: t004 mostra il taglio diagonale), vedi 22 s (obliquo dall'alto): la fascia d'ombra del tetto sull'interno è larga e continua; il rapporto cielo/tetto alle testate non è misurabile (IGN).
- **Attacco tetto-gradinata**: il tetto copre l'anello superiore e il ballatoio e arriva **sopra la parte alta dell'anello inferiore**; la parete posteriore dell'anello alto è chiara e il tetto vi poggia tramite tralicci verticali e il pacchetto di maglia fine.
- **Ombra a terra** (36 s, 54–56 s): bordo netto e dentato; nel 14 l'ombra del tetto del lato opposto copre il prato fino a ≈ metà campo con il sole basso.

**STI/IGN**:
- Distanza dal labbro dell'asse corto: ≈ 55 m (V9) — non smentita dall'altro agente sul piano (margini 19–21 m, STI); da questo audit **nessun dato nuovo** (IGN).
- Altezza dell'intradosso al labbro ≈ 23–27 m (STI, §2, molto debole) contro 30,2 m di V9.

**Raccomandazioni**:
1. Non cambiare l'apertura in pianta (matrice 6, 8).
2. Labbro: aggiungere una fascia di 1–1,5 m di spessore con i proiettori; mantenere il bordo scuro sotto.
3. **Attendere una seconda misura** prima di abbassare il tetto (§7).

## 5. (d) Bordo campo

**OSSERVATO** (32–36 s, 54–61 s, 16 s zenitale quasi; 13):
- **Prato** con bordo netto, bande di rasatura appena visibili; **arco d'angolo ≈ 1 m**, asta **nera sottile** senza bandierina (34–36 s). Nel 13 è presente una **porta con rete** e le linee sono più larghe e soffici; **nessun cartellone** pubblicitario sul bordo nel 14.
- **Fascia di terreno chiaro** tra prato e muro: nel 14 è **terra/sabbia stabilizzata beige** (parte è area di cantiere); nel 13 è **sintetico blu** ≈ 4–5 m (STI) con **panchine coperte** (struttura con tetto trasparente e seduta rossa/nera) incassate nel muro e bordata di bianco.
- **Testate**: la fascia di terreno è molto più larga che sui lati lunghi.

**STIME** (fotogramma 16 s, quasi zenitale, scala = lato lungo 105 m ≈ 1208 px, cerchio di centrocampo Ø 228 px):
| Punto | Valore | Incertezza |
|---|---|---|
| Fascia lato lungo (lato Est) | **≈ 6–8 m** | ±30 % (prospettiva trapezoidale) |
| Fascia dietro le testate | **≈ 9–13 m** | ±20 % |
| V9 | 6,5 m lati lunghi, 7 m testate | — |
| Raggio arco d'angolo | ≈ 1 m (arco ≈ 8× la larghezza della linea) | ±30 % |
| Larghezza linee | ≈ 12 cm (assunta) | — |

**Differenze con V9**: parapetto blu anziché muro bianco; prato a strisce ad alto contrasto, asta bianca con bandierina dorata; nessuna fascia di terreno distinta; nessun sintetico blu (stato finito); porte presenti (nel 13 sì, nel 14 no).
**Raccomandazioni**: (i) tavolozza sabbia-beige **per il 14**/blu per il 13: **scegliere lo stato da rappresentare** (decisione del Lead) — il 13 è più «commerciale»; (ii) strisce del prato meno contrastate; (iii) asta nera sottile, nessuna bandierina dorata; (iv) fascia dietro le testate: non modificare le dimensioni (legate al raggio dell'anello a = 58,5, ID dei posti) ma poter coprire con un decalcomanie di terreno; (v) niente cartelloni inventati.

## 6. Riepilogo delle priorità per impatto visivo nelle viste interne
| # | Intervento | Impatto | Rischio ID | Costo | Classe |
|---|---|---|---|---|---|
| 1 | Seggiolini contigui (fascia o larghezza vista) | alto | basso con test | ≈ 0 tri | OSS+STI |
| 2 | Intradosso scuro neutro + traliccio secondario denso | alto | nullo | +10–18k tri | OSS/STI |
| 3 | Muro frontale bianco al posto del parapetto blu | medio | nullo | ≈ 0 | OSS |
| 4 | Vomitori come aperture scure su muro | medio | nullo (decal) | ≈ 0 | OSS |
| 5 | Tinta anello superiore più scura e ballatoio chiaro | medio | nullo | ≈ 0 | OSS |
| 6 | Proiettori sul labbro | basso/medio | nullo | ≈ 0,5k tri istanziati | OSS |
| 7 | Altezza del labbro | incerta | nullo | ≈ 0 | **STI molto debole** |
| 8 | Fascia di terreno/sintetico blu | medio | nullo | ≈ 0 | OSS (stato IGN) |

## 7. Cosa manca e come chiuderlo
1. **Scala verticale reale**: un solo fotogramma con un'altezza nota (porta 2,44 m, panchina, parapetto) nel piano del labbro: il 13 t007 mostra una porta con rete; con essa si potrebbero calibrare altezze (anello inferiore, labbro) a ±10 %. Non fatto qui (richiede selezione manuale del fotogramma a piena risoluzione).
2. **Passo di fila reale**: un fotogramma frontale a livello dell'anello (13) con riga di seggiolini e muro; oppure una fonte tecnica (progetto) — non reperita (nessuna ricerca in rete in questo compito).
3. **Colore dell'intradosso**: uno scatto a luce coperta ad alta qualità. Fino ad allora usare grigio scuro neutro.
4. **Stato da rappresentare** (cantiere/pre-finito): decisione del Lead; il 13 non contiene il grading.
