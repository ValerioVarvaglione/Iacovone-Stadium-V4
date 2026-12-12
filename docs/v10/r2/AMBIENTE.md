# V10 R2 — Ambiente: primo campione di vegetazione contestualizzata (ENV, 2026-12-12)

Stato: **non approvato** (l'accettazione spetta al Lead e al QA indipendente). Classi: **OSS** osservato · **VER** verificato · **STI** stimato · **IGN** non determinabile. Nessuna fotografia è riprodotta: le foto restano in `private/references/iacovone/`; qui ci sono solo render del NOSTRO modello e descrizioni a parole. Il drone (14) è usato solo per forma/posizioni, mai per il colore (grading verde-acqua/arancio); i video 13 sono interni al campo (nessuna informazione sull'ambiente).

## 1. Che cosa è stato fatto
- **Quartiere NON ampliato.** Stessa finestra di ≈ 98 × 120 m del campione R1 attorno al blocco pilota (OSM 397712292, associazione alla foto 1 ancora *POSSIBILE, non confermata*). Nessun edificio nuovo, nessuna strada nuova, niente fuori finestra.
- **Vegetazione spostata dal GLB al runtime** (`src/vegetation-v10.js`, attiva con `?env=v10`, spegnibile con `&veg=off`): InstancedMesh, foglie come *carte incrociate alpha-test* su volume low-poly, LOD a 3 livelli, impostor, tinta/scala/rotazione per istanza, nessuna animazione (niente vento: render on demand), nessun cast d'ombra. Le posizioni escono da `stage21_env_sample_v10.py` → `src/vegetation-v10-sites.json` (10,7 KB, 4,8 KB gzip).
- **Terreno / piazzale / marciapiede / muro**: più variazione cromatica cotta nei colori di vertice (strisce di paglia, ciuffi di terra battuta, ghiaia, bordo polveroso lungo la strada OSM 477069378, rattoppi di calce nel muro con colature, lastre rifatte e macchie sul marciapiede) **e** un passo nuovo nello shader di `environment-v10.js`: prima il grading ocra sostituiva la tinta dei vertici (sopravviveva solo la luminanza); ora la *crominanza relativa* dei vertici dei soli `V10U_*` sopravvive (contrasto volutamente amplificato, dissolvenza di 15 m al bordo finestra, materiale clonato solo per queste mesh).
- Nessun hook in `src/scene-3d.js`: la vegetazione si aggancia a `scene.onBeforeRender` (concatenato). File toccati: `src/vegetation-v10.js` (nuovo), `src/vegetation-v10-sites.json` (nuovo, generato), `src/environment-v10.js`, `stages/stage21_env_sample_v10.py`, `scripts/v10r2-env/capture-measure.mjs` (nuovo). `src/vegetation.js` (corone V9) **non modificato**; `sky.js` e blocco atmosfera non toccati.

## 2. Rilievo dalle reference (foto 1, 3, 4, 5, 7, 9, 11; fotogrammi drone 14; video 13 = solo interno)
| Elemento | Evidenza | Classe | Posizione / uso nel campione |
|---|---|---|---|
| **Pini** (chioma tonda scura verde-bluastra, parte alta più chiara, tronchi sottili) in gruppi tra i blocchi e lo stadio | p1 (gruppo di 5-7 a destra, tra blocco e stadio), p3, p4, p5, p9 | **OSS** (specie: pino d'Aleppo/domestico, **non determinabile con certezza**: IGN) | 10 pini; posizioni **STI** (7 R1 + 3 nel cortile a L); distanza dallo stadio ≈ 60-110 m, lato blocchi |
| Una chioma **bruno-ruggine** dentro il gruppo | p1 (centro), p3 (in basso) | **OSS** | 1 pino con tinta ruggine, posizione **STI** |
| **Cipressi** colonnari scuri | p1 (sx, vicino al blocco), p7 (primo piano) | **OSS** altrove | 2, posizione **STI** (non georiferita) |
| **Palme** | p1 (due piccole a sx), p5 (3-4 dietro il fianco dello stadio, davanti ai grattacieli) | **OSS** | **NON inserite**: non vicine al blocco del campione; sarebbero un'invenzione di posizione |
| **Allineamenti di alberi lungo strada** (anello viario / Campo B) | p9 (destra), p11, t044 | **OSS** | **NON inseriti**: sono sull'anello viario, fuori campione. Sulla strada OSM 477069378 il marciapiede V9 dista 2,5-2,9 m dal blocco (nessuna banchina) e il lato opposto è il piazzale: nessuna foto vi mostra alberi → **nessun albero stradale inventato** |
| **Arbusti tondi** / siepe alla base del muro | p1 | **OSS** | 2 arbusti + siepe di 7 elementi al muro (**STI**), specie **IGN** (non dichiarati oleandri) |
| **Cespugli secchi grigio-verdi** sparsi sul pendio | p1 (primo piano) | **OSS** | 15 cespugli **STI** (flag «scrub», più bassi, tinta olivastra) |
| **Ciuffi di erba secca** paglia/ocra, terra battuta, tracciati diagonali | p1, p9, t044, t047 | **OSS** (esistenza) | 360 ciuffi, densità guidata da rumore (più radi lungo il tracciato) — distribuzione **STI** |
| Terreno arido ocra con chiazze scure, polvere chiara, ghiaia | p1, p9, p11 | **OSS** | colore/tipo **OSS**, distribuzione **STI** |
| Facciate vicine: intonaco bianco/crema, balconate continue bianche, porte rosso-bruno, tende a righe, climatizzatori, zoccolo rosso-bianco | p1, p3, p4, p5 | **OSS** | già nel pilota (stage17, **non mio**): non toccato; vedi §6 |
| Piazzale chiaro (cemento/sabbia) intorno allo stadio, lastre rattoppate | p9, t044, p1 | **OSS** | sovrapposizione R1 + macchie/rattoppi (**STI**) |
| Parcheggi: auto sotto gli alberi a bordo strada (p3 in basso), auto davanti ai garage (p1) | p1, p3 | **OSS** (auto = temporanee) | **nulla inserito**: nessun posto/stallo/segnaletica documentati; veicoli esclusi |
| Segnaletica orizzontale, ingressi, recinzioni, lampioni, tombini | — | **IGN** | non inseriti |
| Gru, container, cantieri, recinzioni arancio | p9, p11, t044 | OSS ma **temporanei** | esclusi |

## 3. Tecnica (vegetazione)
- **Pino**: tronco curvo (42 triangoli) + 8 lobi ellissoidali (80 tri, volume scuro interno) + 340 carte *needle-spray* alpha-test = ≈ 1.360 tri per albero (L0). **Cipresso** ≈ 110 carte su 6 lobi · **arbusto** 4 lobi + 40 carte · **ciuffo** 3 piani incrociati (6 tri).
- **Atlante procedurale** 512×512 generato al caricamento (greyscale + alpha; il colore viene dai vertici × tinta d'istanza): nessun asset fotografico, nessun file in più nel payload.
- **LOD (isteresi ±8 %)**: pino L0 mesh < 230 m → L1 *impostor* (2 quad verticali + 1 orizzontale, texture rese una volta dalla L0, HalfFloat con MSAA) < 520 m → L2 niente; cipresso < 420 m; arbusti < 170 m; ciuffi < 110 m. Aggiornamento dei bucket solo quando la camera si muove > 0,5 m.
- **Draw call**: pino L0, pino L1 (×2 mesh: laterale + cima), cipresso, arbusti, ciuffi = al massimo 6 mesh, mai tutte insieme.
- Colori **STI a occhio dalle foto** (pino scuro blu-verde, olivastro, ruggine, cipresso quasi nero, paglia/ocra); materiale MeshPhysical con `specularIntensity 0` (il Fresnel dei tronchi cilindrici in vista radente li tingeva di beige).

## 4. Misure (VER: `scripts/v10r2-env/capture-measure.mjs`; Chrome headless su **Apple M1** (ANGLE/Metal), 1440×900 DPR1, dev server, macchina condivisa con altri agenti)
Differenze tra stesso GLB con gruppo vegetazione ON/OFF (stessa pagina), draw call e triangoli da `renderer.info`:
| Posa | Δ draw call | Δ triangoli | Δ frame (render+readback, mediana di 5×60) |
|---|---|---|---|
| 01 hero (sopra il campione, ≈ 160 m) | **+3** | **+21.820** | +0,7 ms |
| 02 foto-1 (155,45,232 → 0,8,0) | +3 | +24.620 | −0,1 ms |
| 03 livello strada | +4 | +26.582 | +0,6 ms |
| 04 dall'alto | +3 | +24.620 | +0,7 ms |
| 05 vegetazione in primo piano | +4 | +26.306 | +0,3 ms |
| 06 lontano (LOD impostor) | +4 | +2.816 | −0,1 ms |
Obiettivo (≤ +6 draw call, ≤ +60k triangoli in hero): **raggiunto** (+3 / +21,8k; massimo +4 / +26,6k). I Δ in ms sono **dentro il rumore** (±1 ms, ~9-14 ms l'intera scena con readback sincrono): non dimostrano un costo nullo. Il costo della ombra/estensione al mobile reale è **non misurato**. Mobile solo **emulato** (390×844 DPR2 touch sulla stessa GPU desktop; stessi Δ draw call/triangoli, nessun profilo ridotto per la vegetazione): `threejs__after-mobile-emulated-metrics.json`.
Rispetto al campione R1 (vegetazione cotta nel GLB, stessi poses, `?glb=r2-env-ref&veg=off`): hero 83→85 draw call, 340.144→349.030 triangoli; strada 112→115, 372.352→392.386; primo piano 51→54, 272.258→286.038 (R1 = 1 draw call e 12,8k triangoli, ma geometria «a palloncino»).

**GLB (VER, byte)**: `r2-env` (stage17+21+19) **9.942.600** · stessa build senza campione (`r2-env-none`) 9.839.884 → il campione pesa **+102.716 B** · campione R1 (`r2-env-ref`, stessa pipeline) 10.047.720 → **−105.120 B (−50 %)** rispetto a R1. Triangoli `V10U_*` in Blender: 7.473 (R1: 20.260). Resta sopra il budget 9.437.184 B (+505.416 B), ma +402.700 B di questo sono il pilota/envelope, non il campione. Per ridurre ancora: terreno e piazzale a celle da 4-5 m (≈ −40 KB, perdita di dettaglio cotto); la colorazione di vertice più ricca ha un costo (+112 KB rispetto alla prima versione monotona).

## 5. Catture (`docs/v10/r2/environment/`, canvas Three.js 1440×900, UI nascosta; pose in `poses-env-r2.json`)
`threejs__before-published-*` = V10 pubblicata (GitHub Pages, `?glb=exp-all&clad=P&env=v10&lp=low&int=v10&cam=fast`), `threejs__after-*` = `?glb=r2-env…` sul dev server, tavola `threejs__compare-before-after.jpg`; pose: 01 hero, 02 foto-1, 03 livello strada, 04 dall'alto, 05 vegetazione in primo piano, 06 lontano (impostor). Metriche: `threejs__after-metrics.json`, `threejs__before-published-metrics.json`, `threejs__before-sameglbpipeline-metrics.json`, `threejs__after-mobile-emulated-metrics.json`.

## 6. Giudizio onesto e limiti
- **Salto reale ma non fotografico.** Le chiome non sono più palloni lisci ma masse piumate con bordi irregolari, tronchi scuri, una chioma ruggine, arbusti e ciuffi secchi che rompono il terreno a livello strada; a distanza gli impostor sostituiscono le mesh senza saltare in modo vistoso. Da vicino (< 15 m) il volume interno liscio dei lobi si intravede tra le carte; le carte sono sprite procedurali, non fotografie di aghi.
- **Il terreno resta il punto più debole**: la variazione è ora visibile da vicino (macchie scure/chiare, ghiaia, polvere lungo la strada) ma dal hero il campo resta un ocra abbastanza uniforme; manca una texture di terreno propria con normali. Il piazzale mostra macchie che a volte sembrano «camouflage».
- **Facciate, balconi, intonaci del blocco pilota**: sono in `stage17_building_photo_v10.py` (non mio). Variazione attuale = tono per pannello 0,965±0,05. **Proposta al Lead**: assegnare a chi possiede stage17 (a) 3-4 toni d'intonaco (bianco, crema, sabbia, salmone) per bay, (b) tende a righe su più balconi (p3/p4), (c) macchie di colatura sotto i bordi dei balconi. Non l'ho fatto per non toccare un file altrui.
- Le **posizioni** di pini, cipressi, arbusti e ciuffi sono **STIMATE** (nessun rilievo, nessuna camera calibrata); nessuna palma e nessun albero stradale inseriti per mancanza di evidenza locale. I ciuffi/cespugli non sono nella distribuzione reale.
- Nessuna ombra proiettata (il terreno del viewer non riceve ombre) né vento; nessuna integrazione con il sistema `URB_` (niente attenuazione nel modo «settore» né ombre).
- Il frame time è un'indicazione, non una garanzia; mobile non verificato su dispositivo.
- Un riavvio HMR da modifiche di altri agenti ha interrotto alcune catture: lo script le ripete se rileva il ricaricamento.

## 7. Come riprodurre
`outputs/v10-experiment/build.sh r2-env stage17_building_photo_v10 stage21_env_sample_v10 stage19_envelope_v10` → `?glb=r2-env&clad=P&env=v10&lp=low&int=v10&cam=fast` (aggiungere `&veg=off` per escludere la vegetazione). Misure: `node --experimental-websocket scripts/v10r2-env/capture-measure.mjs <url> <outDir> <prefisso> docs/v10/r2/environment/poses-env-r2.json V10U --shots`.
