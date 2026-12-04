# V6 · Correzione critica: orientamento reale e mappatura ufficiale dei settori

Branch `milestone/v6-professional-technical-art`, commit dedicato. **Non pubblicato** (la pubblicazione attende il via dell'utente).
Screenshot: `docs/v6-screenshots/ORIENT_*`, `Z_*`, `M_*`. Dati: `docs/v6-orientation-anchors.json` (script `scripts/orientation-anchors.mjs`). Test: `test/orientation-v6.test.js` (6 nuovi, 78 totali verdi).

## 1. Fonti analizzate e cosa hanno dato
| Fonte | Esito | Cosa stabilisce |
|---|---|---|
| **Mappa ufficiale Taranto 2026 / Antenna Sud** (PNG, 02.09.2026) | letta | Nord in alto: **Curva Nord** sopra, **Curva Sud** sotto, **Tribuna Ovest** a sinistra (lato via Ancona), **Tribuna Est** a destra (Tangenziale Sud); Check Point 1 su via Lago Maggiore (sud), Check Point 2 su via Ancona (nord-ovest); area verde a sud-est |
| **ta2026.com**, accessi cerimonia di chiusura | letta | Check Point Nord = via Maestri del Lavoro; Check Point Sud = via Lago Maggiore; fermate navetta via Ancona / via Lago Maggiore; stesso testo del PDF del Comune già in V6-C |
| **MondoRossoBlù**, scritta TARANTO | letta | «nel settore inferiore della **Gradinata (la nuova "Tribuna Est")**»: mosaico in Tribuna Est, anello inferiore |
| **Antenna Sud 18.05.2026**, scritta TARANTO | letta (testo + foto) | «settore inferiore della Gradinata»; due foto di cantiere (da campo, anello inferiore con la scritta, copertura reticolare dietro) |
| **Antenna Sud, cantiere** | letta | «fari … partendo dalla Gradinata» = «tribuna est»; sala media in «Tribuna» |
| **RaiNews/ANSA 09.10.2026** | letta | lavori al settore ospiti conclusi; «la scritta "Iacovone Stadium" sulla facciata esterna, illuminata sul **lato della tribuna Ovest**» tra gli interventi **programmati** (non risulta ancora realizzata) |
| **FIGC, Italia–Finlandia 05.12.2026** | letta | settori in vendita: Tribuna d'Onore (con Casa Azzurre) 35 €, Tribuna Ovest 14 €, Tribuna Est 5 €, Curva Nord 1 € (+ ridotti). Nessuna Curva Sud, nessun anello/blocco |
| Cronaca locale (Giornale RossoBlu, Blunote, Corriere di Taranto) | lette tramite ricerca | listini Vivaticket di Taranto–Novoli/Taurisano: Curva Nord, Tribuna Est, Tribuna Ovest, **Curva Sud = settore ospiti**; biglietti ospiti non vendibili ai residenti |
| **ticketing.figc.it** (home e pagina partita) | **non leggibili**: HTTP 500 sia da fetch sia dal browser | nessuna piantina interattiva, nessun codice di blocco |
| Altre piantine pubbliche del nuovo stadio | **non trovate** | la sola piantina pubblica trovata è del vecchio impianto (non usata) |

## 2. Analisi della causa radice
Non è un'inversione globale. Il quadro di riferimento del modello è **corretto** e l'errore stava in due elementi che avevo piazzato io per stima (V3–V5) senza fonte.

| Ipotesi | Verifica | Esito |
|---|---|---|
| Orientamento complessivo dello stadio | asse lungo N–S (nord = +x entro ±12°) | **corretto** |
| Contesto urbano specchiato | registrazione OSM→modello con sola rotazione: 66 edifici, RMS 9,6 m (con riflessione: 325 m) | **corretto** (fix V5 confermato) |
| Trasformazioni Blender | `stage1b` riflette il solo contesto una volta (1078 mesh, idempotente da `run_all.sh`); la scritta era una copia di vertici three→Blender | **corrette**; la scritta stava sul lato sbagliato per scelta |
| Conversione Blender/glTF/Three.js | (x, y, z)_Blender → (x, z, −y): rotazione propria; il nodo `URB_campoB_turf` cade a z = +117 come l'impronta OSM | **corretta** |
| Mapping dei settori (chiavi/etichette) | `north=+x, south=−x, east=+z, west=−z`; tre indicatori indipendenti (sotto) | **corretto** |
| Coordinate dei camera anchor | ancore per bussola (`west` z<0 …), nessun anchor legato a mosaico/scritta | **corrette** |
| **Posizione della segnaletica esterna** | scritta su +z (Est, lato Campo B) da V3; la fonte la dà sul lato Ovest | **ERRORE** → spostata a −z |
| **Posizione del mosaico** | `branding.mosaic.sector = 'west'` per stima (la foto di cantiere non dice la tribuna) | **ERRORE** → `east` (Gradinata) |
| Matrice cromatica dei seggiolini | `speckle` indipendente dal settore (rosso/blu per tier); solo il mosaico dipende dalla tribuna | nessun errore; il rosso di fondo del mosaico non cambia |
| Mondo «da riflettere di nuovo» | nessuna evidenza | **non riflesso** |

Cause concrete: (1) `branding.mosaic.sector: 'west'` scelto perché in V3 la tribuna «Tribuna» del vecchio OSM era a ovest — un riferimento al vecchio stadio; (2) `sign.sides: ['east']` + vertici cotti in `sign_world_three.json` sul lato +z, vicino a Campo B, per comodità di composizione dell'hero.

### Tre (anzi quattro) punti geografici indipendenti dal vecchio stadio
Registrati sul modello con la sola rotazione (`test/orientation-v6.test.js`):
| Punto | Posizione OSM rispetto al centro del campo | Lato nel modello | Fonte del lato |
|---|---|---|---|
| Via Maestri del Lavoro d'Italia (Check Point Nord) | nord | +x ✔ | ta2026.com |
| Via Lago Maggiore (Check Point Sud) | sud (N −234 m) | −x ✔ | ta2026.com, mappa |
| Via Ancona (navetta Nord, tribuna ovest) | ovest (E −178 m) | −z ✔ | mappa |
| Via Lago Alimini Grande / Campo B | est (E +122 m, N −17 m) | +z ✔ | OSM, mappa (area verde a sud-est) |

Confronto visivo con la mappa ufficiale (solo per validazione interna: l'immagine originale di Antenna Sud non è conservata nel repository, resta il confronto ridotto): `ORIENT_ufficiale_vs_modello.jpg` (stessa topologia: via Ancona a ovest, via Lago Maggiore a sud che gira a sud-ovest, tangenziale/via Alimini a est, Campo B a est/sud-est).

## 3. Tabella di mapping (prima → corretto → fonte)
| Elemento | Prima (V6-G pubblicata) | Corretto | Fonte | Stato |
|---|---|---|---|---|
| Curva Nord | +x | invariato | mappa ufficiale, ta2026 (Check Point Nord, via Maestri del Lavoro) | VERIFICATO |
| Curva Sud | −x | invariato | mappa ufficiale, ta2026 (Check Point Sud, via Lago Maggiore) | VERIFICATO |
| Tribuna Est | +z | invariato; **alias «Gradinata»** | mappa; MondoRossoBlù, Antenna Sud; FIGC/listini | VERIFICATO |
| Tribuna Ovest | −z | invariato; Tribuna d'Onore dal lato Ovest | mappa; FIGC (prezzi, Casa Azzurre) | VERIFICATO (la Tribuna d'Onore come blocco: INDICATIVO) |
| **Mosaico TARANTO** | Ovest (−z), anello inferiore | **Est / Gradinata (+z), anello inferiore**, letto dalla Tribuna Ovest | MondoRossoBlù, Antenna Sud | **VERIFICATO** (stand), estensione e griglia dei glifi STIMATE |
| **Scritta IACOVONE STADIUM** | facciata Est (+z), lato Campo B | **facciata Ovest (−z)**, opposta a Campo B | RaiNews/ANSA 09.10.2026 | lato **VERIFICATO**; lavoro *programmato* a quella data; testo, colore, dimensioni INDICATIVI |
| Campo B | +z (est) | invariato; ora sul lato **opposto** alla scritta | OSM way 85729793; mappa | VERIFICATO |
| Settore ospiti | «in Curva Sud» (esistenza) | invariato: **Curva Sud**; perimetro **non individuabile** | Comune, RaiNews, listini | tribuna VERIFICATA; blocchi/file **SCONOSCIUTI**, nessun posto marcato |
| Anelli | 1° = inferiore (assunzione) | invariato | Comune, foto di cantiere | ordine ASSUNTO |
| Blocchi, sottosettori, numerazione, accessi permanenti | indicativi | invariato | nessuna fonte pubblica (biglietteria non leggibile) | SCONOSCIUTI |
| Tunnel giocatori | lato Est (+z, davanti al mosaico) | **non toccato** | nessuna fonte sul lato | NON VERIFICATO |

## 4. Modifiche
- `src/branding.js`: `mosaic.sector = 'east'`, `sign.sides = ['west']` (fonti nei commenti).
- `v4-blender-source/stage2_stadium.py`: la scritta cotta viene ruotata di 180° attorno alla verticale (rotazione propria: il testo resta leggibile da fuori); `SIGN_SIDE='west'`. Piano dello stadio simmetrico per rotazione di 180°: scarto della facciata verificato a vista (`ORIENT_prima_dopo_hero.jpg`) e tramite il test (scritta a z = −75, centrata).
- `src/main-premium.js`: hero, volo introduttivo e posizione iniziale ruotati di 180° con la scritta; **luce solare ruotata di 180°** (ora a sud-ovest, un sole pomeridiano plausibile a Taranto, che illumina la facciata Ovest; prima veniva da nord-est) e luna opposta. Camera Engine non toccato.
- `src/sector-evidence.js`, `index.html` (nota nel pannello): alias Gradinata = Tribuna Est, stato delle voci aggiornato, nuove fonti.
- Test: `orientation-v6.test.js` (nuovo), `seat-paint.test.js` e `sector-evidence.test.js` aggiornati.
- **ID dei posti invariati: nessuna migrazione.** Il mosaico agisce solo sul colore per-istanza; cambia quali posti sono dipinti, non i loro ID.

## 5. Validazione
- Vista zenitale, nord in alto, con nomi dei settori, strade OSM, Campo B, scritta, mosaico e nota sul settore ospiti: `Z_stadium.jpg` (stadio) e `Z_context.jpg` (contesto), confronto con la mappa ufficiale `ORIENT_ufficiale_vs_modello.jpg`; prima/dopo `ORIENT_prima_dopo_zenit.jpg`, `ORIENT_prima_dopo_hero.jpg`.
- Il mosaico si legge TARANTO dalla Tribuna Ovest (`M_mosaic_from_west.jpg`).
- Camera: 24 voli (3 modalità × 4 settori) senza intersezioni, quota minima 1,18 m.
- Prestazioni invariate: esplora 206 k tri / 112 draw, settore 253 k / 75, posto 858 k / 97 (stesse misure di V6-G; la geometria è la stessa, ruotata).
- Test Node: 78/78.

## 6. Limiti dichiarati
- La **biglietteria** FIGC/Vivaticket non si è lasciata leggere (HTTP 500): anelli, blocchi, numerazione e perimetro del settore ospiti restano sconosciuti e **non sono marcati sul modello**.
- La scritta «Iacovone Stadium» era un lavoro *programmato* il 09.10.2026: nel viewer resta una proposta, solo il **lato** è verificato.
- Il lato del tunnel giocatori (e delle panchine) non è documentato: non modificato.
- Il mosaico: il lato e l'anello sono verificati; la griglia delle lettere e i colori sono ricostruiti a mano dalle foto.
- La mappa ufficiale è schematica (non in scala): serve per l'ordine dei lati, non per le distanze.
