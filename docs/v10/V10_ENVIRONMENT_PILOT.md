# V10 — Campione 2: edificio urbano fotografico (Checkpoint D)

Stato: **campione consegnato, in attesa di approvazione visiva.** Il GLB di produzione non è toccato; il campione vive in un GLB separato (`public/v10/pilot-web.glb`, ignorato da git, riproducibile) visibile solo nel dev server e nella build di anteprima LAN con `?glb=pilot`.

## Scelta dell'edificio
Foto 1 (e 3, 4, 9, 11): blocchi residenziali bianchi **a L**, 4 piani, balconi continui, tetti piani con scatola scala. Nel modello V9 i due blocchi a L più vicini allo stadio sono estrusioni generiche (finestre a puntini). Si è scelta l'impronta **OSM way 397712292** (L con ala di 63 m, 17 m dal piazzale, centro a x≈100, z≈91 in coordinate scena). **Impronta VERIFICATA (OSM); che sia proprio il blocco fotografato è STIMATO** (stessa tipologia e posizione relativa allo stadio; nessun rilievo, la vista delle foto non è georiferita). L'edificio non è presentato come replica.

## Cosa mostrano le foto e cosa fa il modello
| Elemento | Foto | Modello |
|---|---|---|
| Piani | terra + 3 (OSSERVATO) | 4 livelli: 3,10 m + 3×2,95 m (altezze STIMATE) |
| Intonaco | bianco/crema, lavato dal sole | tinta bianco-crema in COLOR_0 + AO d'angolo + sporco al piede |
| Zoccolo | pannelli quadrati rosso/bianco alternati (foto 1, 4) | fascia 1,35 m a moduli di 1,2 m, rosso = tinta per faccia |
| Balconi | solette bianche continue, parapetto pieno con copertina | solette 1,3 m × 0,16 m, parapetto pieno 1,0 m, interrotte dal vano scale |
| Aperture | porta-finestra bruno-rossa + finestra, avvolgibili | coppie porta/finestra, avvolgibili a metà, telai e vetro, spalle di 20 cm |
| Vano scale | striscia stretta di finestre | striscia a filo con ingresso sotto |
| Gronda | sbalzo profondo di cemento | sbalzo di 0,75 m, fascia 0,34 m (lati lunghi) |
| Tetto | membrana bianca sul corpo anteriore, bitume scuro sull'ala, scatole a gradoni, scatola scala con porta rosso-bruna, antenne | stessa suddivisione (taglio retto al 40 % dell'asse lungo), scatole, 5 split esterni sul tetto, 3 antenne |
| Dettagli | tende a strisce rosa, condizionatori | 3 tende, ~48 unità esterne |
Atlante: stesso materiale a due texture dei pilota V9 (intonaco + atlante). Aggiunte **4 celle** libere (`pilot_atlas_v10.py`): pannello rosso, porta bruna, tenda a strisce, bitume. Colori ricavati dalle foto a occhio, **STIMATI**.

## Livelli di dettaglio (stessi nomi e soglie dei pilota V9: 280 m / 520 m)
| LOD | Triangoli | Contenuto |
|---|---|---|
| LOD0 | 8.156 | geometria completa (aperture con spalle, vetri, telai, parapetti, scatole sul tetto) |
| LOD1 | 3.166 | pareti piane con decal di finestre/porte, solette, gronda, fascia rossa/bianca |
| LOD2 | 170 | blocco con tinte e tetto |
Pipeline: `stage17_building_photo_v10.py` (dopo stage16, prima di stage8) su una **copia** del `.blend` (`IAC_BLEND`), esportazione e ottimizzazione con gli stessi script di V9; `rebuild_pilot_v10.sh` ripete tutto. Nessuna modifica a mano del GLB.

## Dove si vede (richiesta del brief)
- **Blender** (Cycles, CPU): `docs/v10/pilot/blender-front.jpg`, `blender-rear.jpg`.
- **Three.js da vicino**: `urb-v10-closeFront.jpg`, `urb-v10-closeRear.jpg` (confronti V9 | V10 in `compare-V9-V10-*.jpg`).
- **Hero**: nella posa hero predefinita (camera a sud-est) l'edificio **non è visibile**: sta nel quadrante nord-est dietro lo stadio (pixel ≈785,286 su 1440×900, nascosto dalla copertura). Si vede dalla posa «foto» (camera a nord-est, `heroPhoto`), che è anche la composizione della foto 1 (case davanti, stadio dietro). Per la regia dell'hero commerciale conviene usare quella angolazione o girare l'edificio del campione verso la posa predefinita: da decidere.
- **Mobile** (emulato 390×844 @2x, GPU del Mac, **non un telefono**): `compare-mobile-emulated.jpg`.
- Confronto con le fotografie reali: **solo privato** (`private/references/iacovone/comparisons/pilot-photo-vs-model.jpg`).

## Costi (VERIFICATI su Chrome headless con GPU Apple M1; non un telefono) — `docs/v10/perf/pilot-*.json`
| | V9 | V9 + pilota |
|---|---|---|
| draw call alla posa hero | 108 | 107 |
| triangoli alla posa hero | 289.460 | 286.814 (il LOD2 da 170 sostituisce l'estruso) |
| frame fermo mediano, desktop | 9,5 / 17,7 (disturbato) / 9,3 ms | 12,4 / 16,5 (disturbato) / 9,5 ms |
| frame fermo mediano, mobile emulato | 8,4 ms | 8,2 ms (build LAN: 8,8 ms) |
| programmi shader | 36 | 36 |
Due serie desktop su quattro sono state disturbate da processi concorrenti (rumore ±5 ms); nella serie quieta la differenza è 0,2 ms. **Il costo a runtime è neutro entro la precisione; il costo di dimensione no:** il GLB passa da 9.406.488 a 9.702.044 B (**+295.556 B**, +3,1 %): atlante +31 KB, tre livelli di geometria ≈ +250 KB compressi. Il tetto di 9.437.184 B (test di budget) è superato di 264.860 B, perciò il campione **non può sostituire il GLB di produzione** senza il lavoro sulla pipeline degli asset (`V10_ASSET_PIPELINE.md`).

## Verifica indipendente
Revisione dell'agente «visual QA» (opus, sola lettura) in `V10_VISUAL_QA.md`. Una revisione parallela dell'agente «environment artist» (sola lettura) osserva, tra l'altro, che nel confronto a distanza la facciata appare blu-grigia mentre i blocchi reali sono bianco-crema in luce calda: **verificato e spiegato** — la facciata inquadrata in `zoomHill` è quella in ombra (il sole di scena è a sud-ovest) e l'illuminazione fredda del giorno non ha ancora la luce calda delle foto (Checkpoint F); nelle viste con facciata al sole (`closeFront`) il bianco-crema si legge. Non concordo invece su un punto: porte rosso-brune ai piani **esistono** nelle foto (foto 1, 4: porte-finestra con serrande ai piani balconati), non solo al piano terra.

## Difetti noti (non nascosti)
1. Il resto del quartiere resta V9 (blocchi grigi): una sola casa dettagliata in mezzo a scatole generiche si nota come «campione».
2. Il piazzale e il terreno sono ancora di colore sbagliato rispetto alle foto (sabbia/cemento chiaro e erba secca, non asfalto scuro e prato oliva): è la correzione di maggior effetto a distanza hero, non fatta (fuori campione).
3. Nessuna vegetazione (pini) né muretto perimetrale.
4. La verifica di «ID di posti invariati» e dei test di selezione non è rilevante qui: il campione non tocca stadio, posti né selezione. `npm test`: 153/153 con il ramo V10.
5. Controllo dei winding: lo script riporta 1.321 facce di parete «verso l'interno» su 3.306, ma il conteggio include spalle, parapetti interni e facce laterali che sono legittimamente rivolti verso il centro; il controllo reale è visivo (nessuna faccia mancante nelle viste a ogni distanza). Non è una verifica formale.

---

# Ciclo di rifinitura 2 (2026-12-10) — edificio pilota

**Associazione con l'impronta OSM 397712292: POSSIBILE (tendente a PROBABILE), NON CONFERMATA** (analisi dell'architectural researcher, `V10_BUILDING_MATCH.md`). L'impronta è coerente per tipologia (L da 63 + 32,6 m), chiralità e distanza dalla pelle (≈ 15–20 m); ma l'adattamento 2D funziona anche per altri L vicini e due dei tre blocchi a sinistra della foto 1 non hanno controparte nelle impronte. L'altezza del modello (15,55 m) è del generatore, non un dato OSM; la foto mostra 4 livelli e il pilota ne usa 4. Il testo pubblico continua a dire «ispirato alle foto», non «replica».

Rifinitura (stage 17, VERIFICATA nel GLB): balconi più profondi (1,65 m, soletta 0,26 m), parapetti 1,08 m con gocciolatoio, gronda sporgente 1,05 m, riseghe e telai delle finestre (8×11 cm), davanzali in cemento, cassonetti delle tapparelle con guide e stecche abbassate variabili, intonaci con variazione di tono per pannello e colature, ombre di contatto (AO) più marcate sotto gronda e parapetto, basamento in cemento, sul tetto: soletta del vano scale sporgente, 2 serbatoi cilindrici e 3 cappe di ventilazione. LOD0 10.180 triangoli (prima del ciclo: vedi `V10_ENVIRONMENT_PILOT.md` sopra), LOD1 3.182, LOD2 186.

**Inquadratura**: l'edificio **non è stato spostato** e non compare nell'hero predefinito. Per vederlo insieme allo stadio la posa suggerita dalla ricerca è camera (155, 45, 232), target (0, 8, 0), fov 36° (rilevamento ≈ 56° dal centro, tolleranza ±10°): tavola `refine/boards/compare-photo1-pose.jpg` (V9 | iniziale | revisionato). Altre pose: `bldg-close`, `bldg-mid`, `stadium-and-bldg` nelle stesse tavole.

Giudizio del QA indipendente: PARTIAL (`V10_VISUAL_QA_CYCLE2.md`): il ciclo 2 aggiunge soprattutto tapparelle e davanzali; la tinta è grigio-azzurra più che bianca.
