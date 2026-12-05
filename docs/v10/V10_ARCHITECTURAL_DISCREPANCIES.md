# V10 — Matrice delle discrepanze architettoniche (reference reali vs modello V9)

Stato: 2026-12-05. Fonti: audit fotografico (`V10_PHOTOGRAPHIC_AUDIT.md`), tre revisioni di agenti di sola lettura sul filmato da drone (researcher, Blender technical artist, environment artist) e controllo incrociato precedente. Priorità: **P1** alto effetto visivo e basso rischio · **P2** medio · **P3** rinviato o non giustificato. Classe evidenza: OSS osservato · STI stimato · IGN ignoto. «Fatto» = presente nei campioni consegnati; nulla è stato esteso al resto del modello.

Regola di sicurezza (invariata): **nessuna voce può cambiare gli ID dei posti, il picking, i raggi dei settori né l'orientamento** (nord = +x, est = +z). Le voci che toccano gli anelli (`dims()` condivisa con i posti) sono marcate a rischio ALTO.

## A. Stadio
| # | Elemento | Realtà (evidenza) | V9 | Correzione proposta | Cl. | Rischio / sforzo | Priorità | Stato |
|---|---|---|---|---|---|---|---|---|
| 1 | Pelle della facciata | alluminio pieno, micro-rilievo, giunti verticali curvi, deriva tra pannelli (foto 3, 5, 7; drone 3–8, 71–77 s) | lamiera stirata forata con vetro scuro dietro: dominante blu-grigia, moiré | `?clad=A|B|C` | OSS | basso / M | P1 | **Fatto (campione, default invariato)** |
| 2 | Tetto: nervature e giunti | nervature fini, 2–3 giunti trasversali per lato (≈70 m), ventaglio radiale agli angoli (drone 10, 21, 66 s) | pannelli ogni ≈9 m con righe scure | giunti più rari + ventaglio angolare (testura/shader o geometria `ROOF_V51_panels`, il costruttore non è in stage2/4/7: IGN) | OSS | basso / M | P1 | **Fatto in parte** (nervature `applyRoofSeams` nei campioni; giunti e ventaglio non fatti) |
| 3 | Raccordo tetto/parete | rullo convesso di gronda (≈3–5 m, sporge ≈1,5–2 m) senza spigolo (drone 3, 8, 72, 76 s) | spigolo vivo su pelle piana inclinata | nuovo sweep `ROOF_v10_eave_roll` (~1k tri) + raccordo con `FACADE_skin` | OSS (misure STI) | basso / M | **P1** | Non fatto (il guadagno di silhouette maggiore) |
| 4 | Sotto la pelle | telaio d'acciaio scuro aperto, colonne snelle ogni ≈8–10 m, **nessuno zoccolo bianco** (3, 8, 72, 76 s; foto 5) | pilastri bianchi 3,2×1,7×4,35 m + architrave | colonne scure ≈0,7 m arretrate ≈3 m (stesso nome e gruppo `pillars`), architrave come fessura d'ombra | OSS | basso (non sono posti) / M | P1 | Non fatto |
| 5 | Reticolari (struttura del tetto) | traliccio spaziale tubolare denso a vista, telai ogni ≈9–10 m con maglia secondaria, altezza alla radice ≈4,5–5 m (STI) | 64 campate (≈8,8 m), profilo a scatola 3,2→1,4 m, lettura rada | profondità, secondo piano di maglia, membri tondi (+15–20k triangoli: impatto sul budget) | OSS/STI | basso / M–L | P2 | Non fatto |
| 6 | Apertura del tetto | angoli smussati con gambe ≈8–12 m (OSS), dimensioni come V9 (margini ≈19–21 m, STI) | arco liscio r ≈16,8 m | spostare anello interno, righe pannelli e trave (`in_s`, `ring_beam(A_IN)`) | OSS | basso (solo roof/trusses, nascosti nel settore) / M | P2 | Non fatto |
| 7 | Pianta esterna | angoli ben arrotondati ≈14–18 m (STI) | r = 22 m a a = 94 | −4…−6 m | STI | **ALTO** (`dims()` è condivisa con gli anelli dei posti) / L | P3 | **Non giustificato** (entro l'errore di misura) |
| 8 | Rapporto d'aspetto e asimmetria della copertura | researcher: ≈1,9:1 e anello asimmetrico (30 % / 8 %); Blender TA, solo con fotogrammi zenitali: margini ≈19–21 m, come V9 | ≈1,35:1, simmetrica | nessuna prima di una sovrapposizione OSM/zenitale | **IGN (agenti in disaccordo)** | ALTO / L | — | **Aperto: da verificare** |
| 9 | Pendenza del tetto | «quasi piano» a occhio; non misurabile (viste oblique) | ≈17° (sale 5,9 m verso l'interno) | nessuna | IGN | — | P3 | Non giustificato |
| 10 | Gradinate: tagli | anello inferiore + corridoio bianco ≈3 m + anello superiore più stretto; rapporto ≈0,64 come V9; bocche (vomitori) scure | proporzioni già vicine; niente vomitori | nessuna geometria; vomitori **rinviati** (tagliano file di posti) | OSS | ALTO / — | P3 | Rinviato |
| 11 | Zona buia dietro le gradinate | è ombra del tetto, non una parete scura | — | nessuna | OSS | — | P3 | Non giustificato |
| 12 | Palette dei seggiolini | blu brillante e rosso vivo con mosaico pixel-art «TARANTO» (foto 8, 9; drone) | cremisi/blu navy a zone | ritaratura colore (non ID) | OSS | basso / S | P2 | Non fatto |
| 13 | Interno: intradosso e luce | intradosso ocra, traliccio chiaro e aperto | intradosso scuro e piatto | materiale/luce (Checkpoint F) | OSS | basso / M | P2 | Non fatto |
| 14 | Bordo campo | sabbia ≈6 m sul lato lungo (V9 5,5 m); dietro la linea di fondo ≈10–14 m (STI, in parte cantiere); bandierina: asta nera sottile senza bandierina; bande di rasatura appena visibili; nessuna porta né cartellone nel filmato | muretto blu, strisce ad alto contrasto, asta bianca/bandierina dorata | strisce meno contrastate, nessun cartellone inventato; fascia dietro le porte legata agli ID (non toccare) | OSS | basso / S | P2 | Non fatto |
| 15 | Insegna sul fianco | assente in tutti i fotogrammi | scritta 3D blu «IACOVONE STADIUM» | tenere come PLACEHOLDER dichiarato; non presentarla come reale | OSS | — | P2 | Invariato |
| 16 | Notte | facciata illuminata (blu/magenta) in evento, proiettori sull'anello alto, lampioni caldi, prato saturo (foto 8, 10) | scena notturna senza finestre emissive | Checkpoint G | OSS | medio / M | P2 | Non iniziato |

## B. Ambiente (strati A/B/C) e edifici
| # | Elemento | Realtà | V9 | Correzione | Cl. | Rischio / sforzo | Priorità | Stato |
|---|---|---|---|---|---|---|---|---|
| 17 | Suolo vicino allo stadio | cemento/sabbia chiari, non finito (foto 9, 11; drone 44, 69 s) | piazzale carbone scuro | tavolozza sabbia-cemento chiaro | OSS | basso / S | **P1** (maggiore effetto a distanza hero) | Non fatto |
| 18 | Terreno | erba secca ocra, sabbia, sentieri | prato oliva a colline | tavolozza paglia/ocra | OSS | basso / S | **P1** | Non fatto |
| 19 | Albedo degli edifici | bianco caldo/crema/sabbia con accenti salmone e mattone | grigio-blu a «puntini» | tinte calde nell'atlante condiviso | OSS | basso / M | P1 | **Fatto solo per il pilota** |
| 20 | Blocchi adiacenti (4–5 piani, balconi continui, zoccolo rosso/bianco, scatola scala, tetti bianchi/bitume) | foto 1, 3, 4, 9 | blocchi estrusi con finestre a griglia (8 pilota V9 più curati ma ancora «stimati») | estendere il tipo del pilota ai blocchi vicini (solo dopo approvazione) | OSS | basso / L | P1 | **Fatto per 1 edificio (397712292)** |
| 21 | Vegetazione | pini scuri in gruppi tra i blocchi e lo stadio, fila lungo la circonvallazione e il campo B | assente | masse istanziate, solo dove le foto le mostrano | OSS | basso / M | P2 | Non fatto |
| 22 | Campo B / campi | sintetico verde scuro, fari, piccola tribuna grigia a gradoni; campi blu da gioco accanto | verde lime vivo | scurire, linee a basso contrasto, fari, tribuna | OSS | basso / S | P2 | Non fatto |
| 23 | Circonvallazione | una carreggiata larga curva con muretto/rete e fascia di pini; segnaletica e corsie IGN | rete V9 corretta in pianta | nessuna segnaletica inventata | OSS/IGN | — | P3 | Invariato |
| 24 | Grande platea a est del campo B | pavimentata senza stalli (foto 9) | — | solo pavimento chiaro, nessun parcheggio inventato | OSS | basso / S | P3 | Non fatto |
| 25 | Tessuto urbano vicino (150–600 m) | file di 5–8 piani crema/bianco/sabbia, accenti salmone/mattone, 15–20 % di tetti a falde in coppi (STI), rare torri 12–16 piani (STI) | scatole di sfondo pallide nella nebbia | sfondo più caldo, chiaro e denso, senza skyline finto | OSS/STI | basso / M | P2 | Non fatto |
| 26 | Città lontana e mare | tappeto continuo fino all'orizzonte, mare/laguna su un lato (1,5–3 km IGN) | nessun mare | striscia di mare sul lato corretto (verificare con OSM, **non** dal filmato) | OSS/IGN | basso / S | P2 | Non fatto |
| 27 | Elementi da escludere | gru, ponteggi, container, baracche, tensostrutture bianche, cumuli, recinzioni arancio/blu, veicoli, filigrane, interfaccia del lettore | — | restano fuori dal modello | OSS | — | — | Rispettato |

## C. Interfaccia e regia (non geometria)
| # | Elemento | Evidenza / stato |
|---|---|---|
| 28 | Hero | Due ricette brevi (3–4 s) proposte in `V10_PHOTOGRAPHIC_AUDIT.md`; l'hero predefinito non mostra l'edificio pilota (sta dietro lo stadio); non implementate. |
| 29 | Geometria di selezione | **OBBLIGATORIA e non ancora fatta**: verificare in V9 il contorno dell'anello inferiore della Curva Nord (attraversa le file in diagonale) e correggerlo con test di regressione per tutte le curve, tribune, anelli e aree. Non è stata verificata in questa sessione. |
| 30 | Favicon 404; coerenza del numero di passi tra intestazione e pannello | note aperte da V9, non toccate |

## Come leggere le priorità
La sequenza con miglior rapporto tra effetto e rischio, **dopo** l'approvazione dei campioni, è: suolo/terreno (17, 18) → raccordo di gronda (3) → colonne sotto la pelle (4) → tinte e blocchi vicini (19, 20) → giunti del tetto (2) → seggiolini (12) → reticolari (5). Le voci 7, 9, 10, 11 non sono giustificate dalle reference e non vanno fatte.
