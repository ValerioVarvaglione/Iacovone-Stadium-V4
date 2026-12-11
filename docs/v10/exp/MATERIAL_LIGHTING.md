# V10 esperimento — Materiale (alluminio) e illuminazione, ciclo 3

Stato: 2026-12-11. Autore: agente Material & Lighting. **Nulla qui è approvato**: il giudizio spetta al Lead, al QA indipendente e al proprietario. Classi: OSSERVATO / VERIFICATO / STIMATO / IGNOTO.
Codice: `src/cladding-v10.js` (varianti `?clad=P|Q`, riferimento `U`), `src/lighting-v10.js` (nuovo), `src/environment-v10.js` (suolo + collegamento). Tutto sperimentale, dietro `?env=v10` (solo dev server / build LAN, import dinamico: non entra nella build pubblica). Default invariato.
Catture (1440×900, canvas Three.js, nessuna post-elaborazione, solo etichette sulle tavole) in `docs/v10/exp/material/`: `threejs_<variante>_<luce>__<posa>.jpg`, `light__v9__<posa>.jpg` / `light__rev__<posa>.jpg`, tavole `board__*.jpg`. GLB: `?glb=exp-env`.

## 1. Cause (diagnosi, non ipotesi)
| Sintomo | Causa trovata | Evidenza |
|---|---|---|
| pelle bianco-plastica | (a) metalness 0.78–0.9 → 10–20 % di diffuso bianco; (b) l'IBL V9/pilota è quasi uniforme e chiaro (orizzonte e «suolo» a 0.5–0.8 lineare), quindi un metallo non ha niente di scuro da riflettere; (c) le variazioni di tono erano **moltiplicate nell'albedo** (strisce, giunti) e non nate dalla riflessione | catture U in `board__skin-U-vs-P-vs-Q.jpg` (riga U: bianco-crema, nessun gradiente di riflesso) |
| riflessi insufficienti | idem (b); roughness 0.42 su un ambiente piatto = grigio uniforme | idem |
| foschia blu | `scene.fog.color` = colore dell'orizzonte del dome (azzurro-bianco) con FogExp2 quasi trasparente vicino e comunque «lattiginoso» | V9 in `light__v9__hero.jpg` |
| orizzonte artificiale | FogExp2 0.00036: a 900 m copre solo il 10 %, quindi il bordo del terreno (1,8 km) e della sfera cielo (R 900) restano leggibili | stesso file |
| terreno «mimetico» | `environment-v10` rev. 2 mescolava 4 colori piatti con `smoothstep` fra rumori a 20–180 m di lunghezza d'onda: macchie a bordo netto | cattura del ciclo 2 (QA) |
| ombre «a cartone» | PCF-soft di Three r181 = 9 tap ≈ 1,5 texel (≈ 20 cm) di penombra, uguale ovunque; nessun contatto/sfumatura con la distanza dall'occlusore | codice `shadowmap_pars_fragment` |

## 2. Metodo (cambio rispetto ai cicli A/B/C/U)
Il fotorealismo non viene cercato aggiungendo texture o geometria, ma **facendo nascere i gradienti dalla fisica**:
1. **Alluminio P/Q** (`applyAluminium`): metalness 1.0 (F0 dell'alluminio, nessun diffuso), albedo ≈ 0xe6eaed. Ogni pannello porta un piccolo campo di normali *liscio* (inclinazione del pannello, «oil-canning» a piatto, ondulazione di 1–3 m): il contrasto fra pannelli, file e lato sole/ombra viene dal riflesso, non da un moltiplicatore di colore. Rilievo a losanghe (cella 0,24 m, STIMATA), giunti 1,6 cm con smusso a V, rigature da laminazione, «buccia d'arancia» solo da vicino: **tutto analitico per pixel**, senza texture, senza UV della mesh, senza tangenti del GLB (frame T/B dal contorno del guscio). Tutto ciò che scende sotto il pixel diventa **roughness** (varianza di pendenza, `clLostRel`), mai variazione di tono → niente moiré. P = rilievo/warp moderati, Q = più forti + buccia visibile.
2. **Tetto P/Q** (`applyRoofPhysical`): alluminio verniciato blu-grigio (metalness 0.4, roughness 0.46), nervature trapezoidali come pendenza, giunti di lamiera 12 cm, lap trasversali, ogni lamiera con tono e inclinazione propri; nervature sub-pixel → roughness.
3. **Cielo/IBL unico** (`lighting-v10.js`): una sola funzione di cielo analitica (gradiente, alone caldo lato sole, fascia di foschia, rimbalzo del suolo più scuro del cielo, anello orizzonte/alberi debole) disegna il dome **e** viene cotta nel PMREM: ciò che il metallo riflette è ciò che si vede. Preset `?lp=low|noon|overcast` (default `low`), notte = meccanica V9 (tod).
4. **Foschia**: grigio-caldo neutro (foto 1, 3, 5, 7, 11: l'orizzonte non è blu), curva `1-exp(-(ρd)^3)` con ρ = 0,00104: pulita entro ~500 m, chiusa a ~1,3 km → il bordo del terreno si dissolve nel colore del dome.
5. **Ombre**: PCSS (ricerca occlusore + PCF a disco di Poisson ruotato per pixel; raggio solare ×3 per credibilità, STIMATO). `?pcss=0` lo spegne.
6. **Suolo**: un tono dominante per superficie, deriva frattale a basso contrasto (±8 %), ottave fini attenuate dall'impronta del pixel, macchie di sterpaglia rare; pavimentazioni con deriva ±4 % e grana; scurimento di contatto analitico presso il basamento (sostituto dell'AO del suolo, dichiarato).
7. **Notte**: la luce delle lampade a terra è un termine emissivo che dipende dalla normale *perturbata* (il rilievo la intercetta), caldo, decrescente con l'altezza; metalness torna ai valori V9.

Colori/dimensioni: tutti STIMATI a occhio dalle foto 1, 3, 5, 7, 9, 11, 12 (mai dal filmato). Misure effettive dalle foto (regioni, OSSERVATO): pelle illuminata ≈ sRGB 200,178,150; pelle in ombra ≈ 60–110 grigio freddo; cielo foto 1 ≈ 165,166,168 neutro; tetto foto 3 ≈ 174,177,181, foto 7 ≈ 103,113,119.

## 3. Prove (stesse pose, stesso GLB `exp-env`)
- `board__skin-U-vs-P-vs-Q.jpg`: U (riferimento) vs P vs Q a hero / 30 m / 5 m / tetto.
- `board__lighting-conditions-P.jpg`: sole basso caldo / mezzogiorno / cielo velato × hero, 30 m, 5 m, tetto, angolo.
- `board__night-P-vs-U.jpg`: notte (proiettori + lampade).
- `board__lighting-v9-vs-rev.jpg` + `light__v9__*.jpg` / `light__rev__*.jpg`: **illuminazione V9 vs rivista a parità di GLB e di materiale (P)**: hero, 3/4, facciata vicina, ombra (NE), vista dal posto. (Il V9 non ha ombre sulla pelle visibili da NE: la posa «shadow-ne» mostra l'ombra dello stadio sul piazzale.)
- Quattro condizioni: sole basso, mezzogiorno, velato, notte; tre distanze: hero (~400 m), 30 m, 5 m.

## 4. Costi (desktop, Apple M1 reale via ANGLE/Metal in Chrome headless, 1440×900 DPR 1; NON telefono)
File: `cost.json`, `cost-2.json`, `cost-3.json` (script `scripts/v10/cost-material.mjs`). Mediana di 15 frame (render + readPixels). **Misure rumorose: load average 22–23 per altri agenti in parallelo** (affidabilità: BASSA; stessi numeri, scarto fra due serie fino a ±5 ms).
| Configurazione | hero | 30 m | 5 m | vista dal posto |
|---|---|---|---|---|
| V9 luce + P (`exp-env`) | 11,3–11,4 | 9,3–11,3 | 9,4 | 11,7–31 (rumore) |
| U (senza env) | 12,3–13,9 | 8,1–8,5 | 8,2–9,6 | 13,6–16,4 |
| P + `env=v10` | 14,7–18 | 8,8–11 | 8,3–14 | 16–19 |
| Q + `env=v10` | 16–19 | 7–9 | 8,6–9,8 | 15–17 |
Stima onesta: P/Q + env costano circa **+3 ms** all'hero (il terreno occupa gran parte del frame: dopo l'ottimizzazione che salta le ottave non risolvibili si è passati da ~16,6 a ~14,7 ms), **~0–1 ms** a 5–30 m; PCSS non è distinguibile dal rumore (`pcss=0` uguale). Draw call/triangoli/programmi invariati (103/96/83/67 chiamate): nessuna geometria, nessuna texture nuova. Mobile: NON misurato, nessuna compatibilità dichiarata.

## 5. Cosa NON funziona / limiti
- **La pelle rimane lo strato debole se la geometria è piatta**: su `exp-env` la superficie è liscia e il metallo funziona; sul GLB V9 a moduli piani il riflesso salta fra le facce (sfaccettatura) e P non la nasconde (solo i giunti analitici funzionano; le normali dei moduli sono per faccia). Non provato a smussarle in shader.
- Anisotropia/clearcoat/sheen **non provati**: richiedono `MeshPhysicalMaterial` (l'hook in `scene-3d.js` riceve MeshStandard e ignora il valore di ritorno): sarebbe una modifica a `scene-3d.js` (non mia).
- La striscia scura sotto la pelle (nicchia del muro posteriore) è nera in tutte le luci: è materiale/geometria del Blender, non illuminazione; l'IBL non la solleva perché il suo materiale è quasi speculare scuro.
- Il suolo è ancora un piano: nessun rilievo, nessuna ombra di edifici lontani (frustum ombre ±150 m), erba/terra solo come colore; da vicino (ground-near nei test) è credibile come «paglia secca» ma uniforme in direzione.
- Terreno e fogliame restano colori STIMATI, senza calibrazione colorimetrica; il rosso-arancio del terreno nel preset `low` dipende dal sole basso caldo e può essere eccessivo rispetto alla foto 9 (più spenta).
- La notte usa ancora l'IBL notturno V9 (blu uniforme); non ridisegnata. Illuminazione interna (riflettori, intradosso, vista dal posto): **non lavorata oltre il cielo/sole comuni**; `exp-int` è caricabile con `?glb=exp-int&env=v10` ma i proiettori non sono stati ritoccati.
- Il rilievo a losanghe (cella 0,24 m) e la dimensione delle strisce sono STIMATI: nessuna misura sul rivestimento reale.
- Cambia anche l'esposizione per preset (1.08 sole basso): confronti col V9 non sono a esposizione identica per scelta.

## 6. Limite effettivo
Il salto sulla **pelle e sulla luce** è percepibile (tavola U/P/Q: dal bianco-crema al metallo con gradienti di riflesso, rilievo e giunti). Il salto sul **contesto** (terreno piatto, edifici a scatola, sagome) è limitato dalla geometria: la luce migliora, non sostituisce i modelli. Il giudizio finale sull'aspetto spetta al proprietario e al QA.

**Lettura onesta della tavola V9 vs rivista (stessa geometria e stesso materiale P):** gran parte del salto sul metallo viene dal *materiale* P (anche con la luce V9 la pelle resta metallica). La luce rivista aggiunge: foschia grigio-calda senza bordo del terreno, ombra con penombra sul piazzale (posa NE), suolo non mimetico, contrasto caldo/freddo. In compenso, nella posa «facciata vicina» la pelle risulta **più scura e più bronzea** che con l'IBL V9 (sole basso sul lato ovest + ambiente meno luminoso), e nella 3/4 la fascia di foschia in alto è una fascia crema piatta, più «artificiale» di quanto vorrei. Non l'ho risolto: serve decidere il preset (sole basso vs mezzogiorno) e rialzare il guadagno dell'IBL lato ombra.

## 7. Come riprodurre
`?glb=exp-env&clad=P&env=v10&lp=low|noon|overcast` (`&pcss=0`), notte con `__iacovone.setTod(1)`; script: `scripts/v10/capture-material.mjs <out> <pose,...> --json=scripts/v10/poses-material-exp.json <tag>=<query> …` (verifica che la pagina sia quella giusta), `compose-material-board.py`, `cost-material.mjs`, `dump-material-errors.mjs`. Dev handle: `window.__lightV10.setPreset('noon')` poi `__iacovone.setTod(0)`.
