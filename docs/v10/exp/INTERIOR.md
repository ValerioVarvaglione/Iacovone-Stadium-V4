# V10 esperimento — campione «visuale dal posto» (interno)

Stato: 2026-12-11 · Agente: Blender technical artist · Build: `outputs/v10-experiment/build.sh exp-int stage20_interior_v10` → `public/v10/exp-int-web.glb` (solo dev, `?glb=exp-int`). La baseline V9 e `iacovone-v4-professional.blend` non sono toccati. Nessun fotogramma o foto è riprodotto: solo render del NOSTRO modello e descrizioni a parole.
Classi: **OSS** osservato nelle reference · **VER** regola verificabile (IFAB Law 1 / FIGC) · **STI** stima · **PLC** provvisorio · **IGN** ignoto.

## 1. File
- `outputs/v10-experiment/stages/stage20_interior_v10.py` (stage; oggetti nuovi `V10I_*`), `tools/make_textures_v10.py` (texture deterministiche in `tex/`), `tools/render_seat_v10.py` (render Blender a bassa risoluzione; i seggiolini sono istanziati **solo nel render**, mai esportati).
- Viewer (solo con `?int=v10`, dev/LAN): `src/interior-v10.js` + 3 righe in `scene-3d.js` (`INT_V10?.tuneModel`, `INT_V10?.widenSeats`, import dinamico). Catture: `scripts/v10/capture-seat-views.mjs` (verifica che la pagina mostri davvero il GLB richiesto: conta gli oggetti `V10I_*`), `poses-interior.json`.
- Immagini in `docs/v10/exp/interior/`: `blender__{base,int}-{west,upper-west,roof-up,goal}.png` (Eevee, 960×600) e `threejs__{v9,int,intw}-{west,north,east,upper-west}.jpg` (1440×900); `int` = GLB nuovo, `intw` = GLB nuovo + `?int=v10` (seggiolini allargati). Pose libere: `threejs__{v9,int}-{pitch-edge-roof,goal-close,corner-close,roof-up}.jpg`.

## 2. Che cosa è stato fatto
| # | Elemento | Realizzazione | Evidenza |
|---|---|---|---|
| 1 | Porte | `V10I_goal_frames`: pali e traversa tondi Ø 12 cm, luce 7,32 × 2,44 m, bordo esterno dei pali a filo della linea di porta; sostegni posteriori e barre a terra (Ø 5 cm). Sostituisce `GOAL_*` (archiviati nella copia) | misure **VER** (IFAB Law 1); profondità 0,9 m sopra / 2,0 m a terra **STI**; porte con rete **OSS** (filmato 13 t007) |
| 2 | Rete | `V10I_goal_nets`: 8 facce (tetto, fondo, 2 fianchi per porta) con tile RGBA a maglia quadra (cella 0,30 m/2, filo ≈12 %), glTF `BLEND`, doppia faccia; in viewer `depthWrite=false` (ganci `tuneModel`) | **OSS** presenza; maglia **STI** |
| 3 | Linee | `V10I_pitch_lines`: 542 tri, tutte le marcature a 12 cm (perimetro, mediana, cerchio r 9,15 + punto Ø 22 cm, aree 16,5×40,32 e 5,5×18,32, dischetti a 11 m, archi di rigore, archi d'angolo r 1 m), a +3 cm sul prato. Le linee sono tolte dall'atlante `pitch_color` | **VER** (lo script V7 le aveva già regolamentari ma a 2,8 px di larghezza) |
| 4 | Prato | nuovo `pitch_color.jpg` (stessa dimensione) senza linee, contrasto delle strisce ≈60 % del V7, grana di rasatura longitudinale. Il viewer aggiunge già il dettaglio dei fili vicino alla camera (`patchPitch`): invariato | strisce morbide **OSS** (13); resto **STI** |
| 5 | Muretto/parapetto | `V10I_front_wall` (cemento bianco-grigio, alto 1,5 m sul prato, cappello, fessura d'ombra alla base `V10I_front_wall_shadow`) al posto di `ARCH_pitch_parapet` (blu, archiviato); vuoti per tunnel e panchine. `V10I_apron`: fascia sintetica blu tra prato e muro | muro bianco e fascia blu **OSS** (13 t004/t007); altezza **STI** 1,2–2,3 m; **lo stato «13» (blu) è una scelta da confermare**: il 14 mostra sabbia (materiale `V10I_apron_blue`) |
| 6 | Gradinate | `V10I_aisle_steps` (1856 tri): gradini grigio-calcestruzzo nei vuoti reali di `aisleAt()` (x = 0, ±20, ±40 sui lati lunghi; z = 0, ±15 nelle testate), tutte le file dei due anelli. **Vomitori: non fatti** (collocazione non dimostrata dalle reference, vedi limiti). Riempimento visivo dei seggiolini: `interior-v10.js` allarga le geometrie condivise dei 3 LOD in x (×1,2 / ×1,7 / ×1,78 → 0,6 / 0,85 / 0,89 m su passo 0,9 m); posizioni, ID, istanze e picking invariati | posti contigui **OSS/STI** (V10_INTERIOR_ANALYSIS); fattori **STI** (compensazione visiva, non larghezza reale) |
| 7 | Reticolari | `V10I_truss_main/secondary/masts` al posto di `TRUSS_V6_*`: 64 campate (≈8,8 m, passo dei piloni), profondità 4,5 → 1,4 m con corrente inferiore curvo, 10 pannelli, +piano secondario denso tra campate (arcarecci + X nel piano del tetto, traversi + K nel piano inferiore), travi di bordo; `V10I_back_screen` banda scura dietro le radici; `V10I_lip_projectors` 99 proiettori sul labbro (≈5 m) | campata, profondità, fittezza **STI ±30 %** (V10_INTERIOR_ANALYSIS); proiettori **OSS** (13 t007/t016); dimensioni dei membri **IGN** |
| 8 | Intradosso | `V10I_roof_underside`: guscio antracite (albedo ≈0,05) 4,5 cm sotto `ROOF_V51_panels` (non modificato) | antracite **OSS** (13); l'ocra del 14 è grading |
Altro: `V10I_corner_posts` (aste nere Ø 2,5 cm, 1,55 m, senza bandierina, **OSS** 14 s34–36; sostituisce `DETAIL_corner_flags`). Non toccati: posti, settori, anelli, aree, `FACADE_*`, `ROOF_V51_*`, `ROOF_outer_fascia`, `STRUCT_outer_*`, `BASE_*`; i gruppi `v6_group` sono copiati (`pitch`, `trusses`, `roof`, `accesses`) quindi lo stage 8 assegna le categorie esistenti (i reticolari e il tetto continuano a sparire con la copertura).

## 3. Numeri (misurati qui, M1 reale, Chrome headless; mobile NON misurato)
| | V9 | stessa pipeline senza stage (`exp-base`) | `exp-int` | `exp-int` + `?int=v10` |
|---|---|---|---|---|
| GLB web | 9.406.488 B | 9.438.032 B | **9.365.008 B** (−73 KB vs exp-base) | uguale |
| tri aggiunti / tolti | | | +79.346 / ≈ −52.000 (stima da conteggio poligoni) → netto ≈ +27.800 (renderer.info: 870.784 → 898.538 in vista dal posto) | uguale |
| draw call (vista posto ovest) | 72 | 72 | 93 | 93 |
| ms/frame, 1440×900, dpr 1 (media di 20 frame, sincronizzato) | 9,42 | 9,51 | 9,70 | 9,70 |
| ms/frame, 2880×1800, dpr 2 | 18,2 | 18,25 | 19,0 | 20,35 |
Costo in vista dal posto: ≈ +0,2 ms a dpr 1 e +0,8…2,1 ms a dpr 2 (rumore di misura ≈ ±0,3 ms): non sensibile su M1. Il GLB scende perché il vecchio traliccio (36k tri) pesava più dei nuovi gruppi e l'atlante senza linee comprime meglio. Materiali nuovi: 16 (`V10I_*`).

## 4. Prima / dopo (immagini: stessa camera, V9 vs nuovo)
- **Vista posto Tribuna Ovest** (`threejs__v9-west` → `threejs__int-west` → `threejs__intw-west`): il tetto passa da lamiera azzurra e pochi montanti bianchi a intradosso scuro con reticolo fitto e proiettori sul labbro; il muro blu diventa bianco con fascia blu; porte con rete e linee nette; con `?int=v10` il mosaico TARANTO si legge come lettere (prima punti su fondo scuro).
- Altri punti: Curva Nord (`north`), Tribuna Est (`east`), anello superiore (`upper-west`); render Blender corrispondenti per ovest, anello superiore, tetto e porta.
- **Perdita nell'export** (confronto visivo, non misurato pixel per pixel): geometria e colori d'insieme coincidono tra Blender (Eevee, luce solare + cielo semplici) e Three.js; cambiano esposizione, cielo e ombre (gestiti dal viewer), e i seggiolini in primo piano (in Blender sono scatole stand-in solo per il render). La rete resta leggibile in entrambi a pochi metri; a 50–70 m (vista dal posto) è quasi invisibile in Three.js (alpha-blend + mip): non verificato se sia un limite o un pregio. Nessuna perdita geometrica rilevata.

## 5. Giudizio onesto: il salto c'è?
**Parziale.** Il salto più grande in vista dal posto viene da due cose: (a) intradosso scuro + traliccio denso (la parte alta dell'inquadratura smette di sembrare un modello a fil di ferro chiaro), (b) seggiolini più larghi (il mosaico ricompare). Porte, linee, muro e gradini sono miglioramenti reali ma piccoli nell'immagine intera. Non si raggiunge il «fotorealismo commerciale»: i limiti sono, in ordine,
1. **Materiali/luce**: acciaio e cemento sono tinte unite senza texture né AO cotto; il realismo delle reference (fotogrammi 13) viene soprattutto da luce diffusa, ombre sui reticolari e variazione di superficie (agente Material & Lighting).
2. **Seggiolini** (codice del viewer, LOD): allargare le geometrie è una compensazione; il vero seggiolino contiguo (passo ≈0,5 m) richiederebbe nuove posizioni/ID: fuori incarico.
3. **Reference insufficienti**: scala verticale e dimensioni dei membri IGN; collocazione dei vomitori non dimostrata; stato «13» (blu) vs «14» (sabbia) da decidere.
4. **Geometria**: reticolari a sezione quadra senza nodi, rete come tile alpha, nessuna panchina/tettoia tecnica (visibili in 13 t004), nessun pannello LED/bandiere.
5. **Prestazioni**: non limitanti (vedi §3).
Non fatto: vomitori, panchine, LED, cartelloni, sistema di luce, test su telefono reale, confronto QA indipendente. Proposte per il Lead: se il blu è confermato, bloccare il colore nel materiale; integrare `interior-v10.js` solo dopo test sul picking dei posti (nessun test equivalente eseguito qui); valutare un atlante AO cotto per i reticolari.
