# V6 · C — Verifica dei nomi e della suddivisione dei settori

> **Aggiornamento:** le voci su «Gradinata», mosaico TARANTO e scritta esterna sono state superate da [V6_ORIENTATION_CORRECTION.md](V6_ORIENTATION_CORRECTION.md) (nuove fonti: mappa ufficiale, MondoRossoBlù, Antenna Sud, RaiNews).

Registro per voce: [`src/sector-evidence.js`](../outputs/iacovone-viewer/src/sector-evidence.js) (testato da `sector-evidence.test.js`). La correzione geografica di V5 prova **dove** stanno le tribune, non come è divisa commercialmente: qui ogni voce ha una fonte o resta «indicativa».

## Fonte nuova
**Comune di Taranto / Giochi del Mediterraneo 2026 — «Informazioni per l'accesso degli Spettatori alla Cerimonia di Chiusura – Stadio Iacovone», 01.09.2026** ([PDF](https://cloud.municipiumapp.it/s3/7152/allegati/cerimonia-di-chiusura-info.pdf), 6 pagine; testo estratto in locale). Descrive la configurazione di **un solo evento**, non una suddivisione permanente:
- Check Point **Nord**: Curva Nord · Tribuna Est · Tribuna Ovest – Lato Nord.
- Check Point **Sud**: Curva Sud (inclusa **Curva Sud – Ospiti**) · Tribuna Ovest – Lato Sud.
- 1° anello: posto assegnato; 2° anello: posto non riservato. Posti disabili: Tribuna Est (da Nord) e Tribuna Ovest (da Sud).
- Nessuna capienza per settore, nessun numero di blocco, nessuna «Gradinata».

## Esito
| Voce | Stato | Note |
|---|---|---|
| Curva Nord / Curva Sud / Tribuna Est / Tribuna Ovest | **VERIFICATO** | nomi del documento del Comune; lato coerente con la cartografia (V5) |
| «Gradinata» | **non usata** | era il nome della vecchia tribuna est in OSM; il nuovo documento non la cita |
| Due anelli | **VERIFICATO** | Comune + foto di cantiere; l'ordine 1° = inferiore è un'assunzione |
| Settore ospiti dentro la Curva Sud | **VERIFICATO** come esistenza e tribuna di appartenenza | |
| **Perimetro** del settore ospiti | **SCONOSCIUTO** | non modellato, nessun posto marcato come ospiti |
| Tribuna Ovest divisa in Lato Nord / Lato Sud | **VERIFICATO** come denominazione | il punto di divisione non è documentato; il modello ha una tribuna unica |
| Check Point Nord/Sud | **VERIFICATO** per il 01.09.2026 | non sono cancelli permanenti; non modellati |
| Blocchi e sottosettori, numerazione | **SCONOSCIUTI** | gli ID (es. `L-09-0313`) sono interni e indicativi |
| Capienza per settore | **SCONOSCIUTA** | le cifre pubbliche (16 306 StadiumDB, altre) sono discordanti e senza data |
| Posizione del mosaico TARANTO (Tribuna Ovest, anello inferiore) | **STIMATA** | la foto di cantiere mostra la scritta di posti, non dice su quale tribuna |
| Scritta esterna lato est; aperture del piano terra | **INDICATIVE** | proposte configurabili (`branding.js`); l'arcata è generica, non i veri cancelli (la p. 42 del verbale 2024 mostra accessi sul perimetro, ma è uno schema di progetto) |

## Cosa è cambiato nel prodotto
Solo la nota del pannello: «I nomi dei settori seguono il documento del Comune del 01.09.2026; blocchi, settore ospiti e accessi sono indicativi». Nessun posto, ID, geometria o inventario modificato.

## Limiti
Il documento del Comune descrive un evento; per la configurazione commerciale permanente (blocchi, ospiti, capienze, cancelli) serve la pianta di omologazione o il piano di sicurezza dello stadio: **non è stata trovata né inventata**.
