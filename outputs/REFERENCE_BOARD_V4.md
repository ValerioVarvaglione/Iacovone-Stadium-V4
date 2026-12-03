# Iacovone V4 — reference board e verifica preliminare

Ricerca del 3 dicembre 2026. **Questa board distingue fotografie, rendering di progetto, elaborati ufficiali e dati cartografici.** Nessun rendering è trattato come prova dello stato costruito; nessuna immagine generata da AI è usata come evidenza.

## Fonti esaminate visivamente

| Fonte | Tipo e data | Osservazioni verificabili | Limite |
|---|---|---|---|
| [Vista diurna fornita dall'utente](/Users/valerio/Desktop/iacovone-6.jpg) | Immagine di riferimento, data non accertata | Apertura rettangolare raccordata, copertura chiara, Campo B in primo piano e tessuto edilizio vicino. | Orientamento e distanze non misurabili dalla sola prospettiva. |
| [Vista notturna fornita dall'utente](/Users/valerio/Desktop/777825442_122188180982650599_2376001546580180351_n.jpg) | Immagine di riferimento, data non accertata | Pelle illuminata, tetto più scuro, reticolare e edifici residenziali nel primo piano. | Non prova quote o stato costruito. |
| [Foto cantiere 1, Gaballo Engineering](https://gaballoengineering.it/wp-content/uploads/2026/09/taranto-Image-2026-09-23-at-11.21.12.jpeg) | Fotografia pubblicata dallo studio di direzione lavori, settembre 2026 | Tralicci e aste secondarie ravvicinate, file di proiettori al bordo della copertura, grande scritta TARANTO composta dalle sedute. | Lo stato del cantiere può precedere finiture definitive. |
| [Foto cantiere 2, Gaballo Engineering](https://gaballoengineering.it/wp-content/uploads/2026/09/taranto-Image-2026-09-23-at-11.21.11-1.jpeg) | Fotografia pubblicata dallo studio di direzione lavori, settembre 2026 | Due anelli di tribuna, scale e vomitori, pattern di sedute rosse/blu/bianche, struttura interna della copertura. | Non mostra la facciata esterna completa. |
| [Immagine di progetto, Cecchetto&Associati](https://www.cecchettoassociati.com/wp-content/uploads/2026/08/Stadio-Taranto-Giochi-Mediterraneo-2026.jpeg) | **Rendering**, progettista architettonico, agosto 2026 | Campo B davanti a una lunga facciata, basamento aperto su pilastri, pelle metallica argentea, pannelli del tetto a nervature parallele, volumi urbani riconoscibili. | Intento progettuale: non prova esecuzione o altezze degli edifici. |
| [Planimetria nel verbale del Commissario, p. 42](https://www.commissariogiochimediterraneo.it/wp-content/uploads/Prot_Par-0000652-del-25-07-2024-Documento-VERBALE-CONCLUSIVO-IACOVONE.PDF.compressed.pdf#page=42) | Elaborato ufficiale, 2024 | Campo A e Campo B su lati adiacenti dello stesso isolato; accessi e percorsi distribuiti lungo il perimetro. | Schema di progetto del 2024: da confrontare con stato 2026. |
| [Descrizione architettonica Cecchetto&Associati](https://www.cecchettoassociati.com/news/stadio-taranto-giochi-mediterraneo-2026/) | Fonte primaria, 2026 | Involucro a sezioni variabili; lamiera stirata/forata con tagli inclinati e trasparenza dipendente dall'angolo di vista. | Descrizione, non tavola quotata. |
| [Descrizione tecnica Gaballo Engineering](https://gaballoengineering.it/stadio-e-iacovone/) | Fonte primaria, 2026 | Primo anello ricostruito; travi reticolari spaziali a sbalzo; copertura in pannelli metallici; pelle in lamiera stirata zincata. | Nessuna dimensione puntuale. |

## Cartografia acquisita

Il [ritaglio OSM](iacovone-osm-context-v4.geojson) comprende **389 way** rilevanti (`building`, `highway`, `leisure`, `sport`), tra cui **216 impronte etichettate `building`** e **162 elementi viari**. La [mappa di controllo](osm-context-v4.svg) è orientata con il nord in alto. Il download OSM originale è conservato in `work/v4-research/osm-stadium-area.xml`; il GeoJSON riporta gli ID e la data di ciascun way. Il punto d'origine per la proiezione locale è **40.452714 N, 17.270120 E**, coordinate presenti nel [parere ARPA conservato dal Comune](https://old.comune.taranto.it/images/RISCONTRO_PARERE_CDS_ARPA_01.pdf#page=2).

| Oggetto OSM | ID way | Lettura nel piano locale, origine sopra | Confidenza |
|---|---:|---|---|
| Campo B | [85729793](https://www.openstreetmap.org/way/85729793) | Centro approssimato: 94 m est, 4 m sud; ingombro 86 × 117 m sugli assi geografici | `verified` come impronta mappata; aggiornamento 2026 da verificare |
| Campo principale | [298330262](https://www.openstreetmap.org/way/298330262) | Centro approssimato: 27 m ovest, 14 m nord | `verified` come impronta mappata |
| Area stadio | [210355609](https://www.openstreetmap.org/way/210355609) | Include Campo A e Campo B; non usare il suo perimetro come facciata nuova | `verified` per area, **non** per il nuovo involucro |

Il centro del Campo B è circa **121 m a est e 17 m a sud** del centro del Campo A nel dataset OSM. Le coordinate sono derivate dai vertici OSM con una proiezione locale approssimata; non sono un rilievo metrico ufficiale. Le impronte edilizie indicano *posizione e contorno mappati*, non altezza, facciata o stato 2026. Quattro way `building=grandstand` riproducono parti dell'impianto precedente e non vanno scambiati per la nuova geometria.

**Licenza:** © OpenStreetMap contributors, [ODbL 1.0 e condizioni di attribuzione](https://www.openstreetmap.org/copyright). Il GeoJSON derivato mantiene l'attribuzione e va distribuito con i termini ODbL applicabili; questa board non incorpora fotografie di terzi nel prodotto.

## Scarti della V3 e correzioni proposte

1. **Georeferenziazione:** V3 usa un asse e una posizione di Campo B scenici (`field_center=(162,-143)`). Sostituire con una trasformazione esplicita WGS84 → piano locale → assi Blender; ricalcolare anche strade e camere. Non trasporre direttamente latitudine e longitudine nei parametri V3.
2. **Campo B:** usare l'impronta OSM come base, poi confrontare recinzione, manto, accessi e piazzale con la planimetria e le immagini di progetto. Separare ciò che è osservato da ciò che è previsto.
3. **Edifici:** sostituire i nove blocchi MID inventati con impronte OSM nominate per ID. Altezza e aspetto restano `estimated` finché non trovano riscontro fotografico; volumi assenti dalle fonti restano `placeholder`.
4. **Stadio:** dettagliare la reticolare sotto copertura, i proiettori, la grana della lamiera stirata e le nervature del tetto. Evitare di congelare la forma della facciata uniforme V3: il progettista descrive sezioni variabili.
5. **Sedute:** ricostruire il pattern rossoblù/bianco e la scritta **TARANTO** solo nelle aree che la fotografia di cantiere permette di leggere. Tenere `IACOVONE STADIUM` come concept configurabile, mai come insegna verificata.
6. **Prestazioni:** accettare più geometria dove migliora la lettura; LOD per contesto, instancing per elementi ripetuti e caricamento progressivo per gli asset. Misurare draw call e frame time dopo ogni nuova passata.

## Stato del lavoro

La ricerca ha prodotto dati e correzioni verificabili, ma **non costituisce ancora una validazione completa del digital twin**. Mancano una foto aerea ortorettificata recente con riuso compatibile, altezze affidabili degli edifici, tavole esecutive quotate della facciata e il *master prompt V4* citato nel passaggio di consegne ma non allegato al messaggio corrente. Prima di correggere la geometria, il perimetro di V4 va fissato con quel prompt e con una specifica di trasformazione georeferenziata.
