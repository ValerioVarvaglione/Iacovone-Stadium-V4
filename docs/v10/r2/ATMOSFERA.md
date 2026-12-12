# R2 / ML - Cielo, orizzonte, nebbia (P0)

Segnalazione del proprietario: "L'attuale orizzonte presenta un effetto innaturale, simile a una tempesta di sabbia durante il giorno e a una fascia blu durante la notte."
Classi: OBSERVED = visto nelle catture; VERIFIED = misura riproducibile con gli script citati; ESTIMATED = interpretazione; UNKNOWN = non verificato.
Baseline "before" = V10 pubblicata (`?nc=1`) / dev con `?glb=exp-all&clad=P&env=v10&lp=low&int=v10&cam=fast` senza `sky=`. Tutte le catture: canvas Three.js 1440x900 (`toDataURL`, senza UI), M1 reale via ANGLE/Metal. Strumenti: `outputs/iacovone-viewer/scripts/v10r2-ml/` (`iso.mjs`, `shoot.mjs`, `tod-sweep.mjs`, `poses2.json`).

## 1. Causa, componente per componente (isolamento)

Catture: `atmosphere/iso/cNN-*__{hero,orbit-low-sw,free-low-horizon-sun}.jpg`. Colore medio (RGB 0-255) della banda alta (cielo, 0-150 px) e bassa (terreno, 700-900 px), hero.

| Caso | Alto | Basso | Esito (OBSERVED) |
|---|---|---|---|
| c00 baseline | 228,221,208 | 140,114,86 | cielo crema, terreno ocra, parete di foschia crema sul terzo alto |
| c01 nebbia densita 0 | 225,217,204 | 138,113,84 | quasi identico: la nebbia NON e' la causa principale del colore crema, accentua solo la perdita di contrasto |
| c02 nebbia magenta | 245,57,238 | 140,111,86 | mostra dove agisce: copre il terzo alto del frame e la fascia lontana |
| c03 solo cielo | 232,226,212 | 232,226,212 | **la cupola stessa e' crema fino a ~25 gradi di elevazione** (orizzonte `#d9d3c8 x1.15`, poi blu in soli 8 gradi): e' la "tempesta di sabbia" |
| c04 senza terreno | 229,223,209 | 221,213,197 | sotto l'orizzonte la cupola prosegue crema: non c'e' stacco cielo/terreno ma un muro uniforme |
| c05 senza backdrop | 230,224,211 | 140,114,86 | il backdrop urbano non e' la causa |
| c06 senza tone mapping | 228,221,209 | 145,123,100 | NON e' la causa; ma il mismatch resta documentato (sotto) |
| c07 senza env (IBL) | 227,220,206 | 121,85,33 | senza IBL il terreno diventa marrone saturo: **l'IBL (la stessa cupola crema, cotta in PMREM) desatura tutto** e da' il tono sabbia ai materiali |
| c08 cupola rossa | 233,168,159 | 140,114,86 | la banda alta e' la cupola, non la nebbia |
| c09 fade terreno 420-900 off | 228,221,208 | 140,114,86 | differenza nulla a quota hero; visibile solo a bassa quota (bordo del terreno) |
| c10 fade backdrop 300-800 off | 228,221,208 | 140,114,86 | idem |
| c11 nebbia + fade off | 225,217,204 | 138,113,84 | il cielo resta crema: conferma che la causa e' la cupola/IBL |

Cause (VERIFIED dalla tabella e dalle catture):
1. **Cupola V10**: orizzonte crema piatto fino a ~25 gradi; non c'e' gradiente atmosferico. Per `lighting-v10.js` l'HDRI NON e' usato in V10 (la cupola V10 sostituisce quella V9 quando w>0.002).
2. **IBL cotta dalla stessa funzione cielo**: riflessi e fill crema su tutto (e metallo del rivestimento "caldo/crema").
3. **Mondo chiuso a 900 m**: terreno piatto 1.8 km (`URB_terrain`, +-900, y=0) + due fade hardcoded in `scene-3d.js` (`smoothstep(420,900,vFogDepth)` sul terreno, `smoothstep(300,800,vFogDepth)*0.78` sul backdrop) + `FogExp2` con esponente 3: a ~900 m il terreno e' completamente colore nebbia. Il bordo del terreno incontra il muro crema in una linea netta (OBSERVED, `free-low-horizon-sun`).
4. **Mismatch tone mapping**: `fog_fragment` gira DOPO tone mapping/colorspace, la cupola ci passa dentro. Il colore nebbia raw e' quindi +0.04 lineare di giorno (Neutral sottrae 0.04) e ~8x troppo chiaro di notte (curva `x-6.25x^2`): nebbia e cupola non coincidono mai (VERIFIED con n01/n02 notte). Fix in `lighting-v10.js`: `neutralTone()` CPU sul colore nebbia.
5. **Colore terreno ocra uniforme**: dominio ENV, non toccato (resta contributo alla sensazione "sabbia", vedi limiti).

## 2. Varianti (solo `?sky=A|B|C`, mai default; richiede `VITE_PILOT_PREVIEW`/dev)

Tutte: cupola continua per tutto il ciclo (nessuno swap di materiale), nebbia con colore = orizzonte cupola passato per `neutralTone`, densita ridotta, fade a 900 m sostituiti (anello terreno lontano `createFarGround` fino a 15 km, con tinta sfumata verso grigio urbano), IBL desaturata al 16% e cotta dalla stessa funzione cielo. Nessuna nebbia volumetrica; la nebbia non nasconde geometria (densita 0.00045-0.0006).
- **A**: HDRI naturale (V9 PMREM) con foschia minima fredda (`hazeCool #a9bccf`, mix 0.62).
- **B**: cielo procedurale, gradiente esponenziale continuo zenit `#5683c0` -> orizzonte `#c9d6e3`, aureola solare, cirri leggeri.
- **C**: B + skyline distante semplificata (3 strati a blocchi con prospettiva aerea, basi che si dissolvono nella foschia).

Confronti (stessa camera, canvas 1440x900) in `atmosphere/board__atm-<posa>.jpg` (BEFORE | A | B | C), pose: hero, orbit-low-sw/-ne (r=420, polar 75), orbit-high (r=470, polar 35), free-low-horizon-away (camera a 4 m), free-high-horizon, facade-close. File singoli `threejs__before__*.jpg`, `threejs__after-{A,B,C}__*.jpg`. Nota: i limiti OrbitControls (`minDistance 70, maxDistance 470, maxPolarAngle 1.3195`) tengono la camera utente a >=~117 m a 470 m; le pose `free-*` li sollevano solo per diagnosi.

Risultato (OBSERVED): scompare la parete crema; orizzonte con gradiente continuo, edifici lontani leggibili ma desaturati/secondari; nessuna linea orizzontale netta cielo/terreno nelle pose raggiungibili. Riflessi del tetto piu' freddi e coerenti col cielo. A ha lo zenit piu' scuro/acciaio e un leggero alone; B e' il piu' pulito; C aggiunge la skyline (leggibile, molto tenue, a blocchi: onesta ma "plausibile", **PLACEHOLDER**: non e' una skyline reale di Taranto).

**Raccomandazione (ESTIMATED): B** come cielo diurno; C solo se si vuole una skyline e a patto di sostituirla con dati reali. A ha senso solo se si vuole mantenere il percorso HDRI.

## 3. Costi (VERIFIED, `scripts/v10r2/bench-r2.mjs` e conteggi `renderer.info`; M1 reale, dev server; rumore +-1-2 ms)

| Config | ms/frame seat / sky-horizon | programmi shader | draw calls hero |
|---|---|---|---|
| default | 15.2 / 4.5 | 45-47 | 131 |
| A | 17.0 / 5.2 | 49-51 | 132 |
| B | 17.4 / 5.1 | 49-51 | 132 |
| C | 18.8 / 5.7 | 49-51 | 132 |

Costo: +1 draw call (anello lontano), +4 programmi (cupola, anello, wrapper `+atm`), +1.8..3.6 ms in seat (ESTIMATED: oltre il rumore solo per C; skyline = 3 strati nel fragment shader della cupola). Mobile solo emulato: non misurato.
File JSON: `atmosphere/bench-ml-{default,A,B,C}.json`.

## 4. Continuita' sul ciclo tod (nessun "pop")

`tod-sweep.mjs`: luminanza media (80x50) per tod 0..1 passo 0.01; confronto del massimo salto con il salto mediano. Pubblicata: salto 10.5 (orbit-low-sw) a **tod 0.49**, rapporto 9.2x il mediano (scambio cupola V10->V9, PERF_R2). Con le modifiche (default senza `sky=`, cupola con crossfade `uOp`): rapporto 1.9-2.6x (nessun picco localizzato); B/C: 1.4-1.8x; A: 1.8-3.3x (salto a tod~0.97, fine tramonto). Dati: `atmosphere/tod-sweep-*.json`.

## 5. Limiti dichiarati / non risolvibili qui
- Terreno ocra uniforme e bordo geometrico a 900 m: il terreno e' piatto e finito; l'anello lontano e la nebbia nascondono il taglio nelle pose raggiungibili, ma NON e' una topografia reale (UNKNOWN: DEM/orografia). Il colore terreno e' di ENV.
- Il tetto resta con riflesso blu-cromo a camera bassa: materiale (TASK 3, non fatto).
- `scene-3d.js`: i due fade 420/900 e 300/800 sono hardcoded; li sostituisco a runtime con una sostituzione di stringa (`retuneFades` in `atmosphere-v10.js`). Fix pulito proposto: esporli come uniform in `scene-3d.js`.

## 6. Secondo passaggio su build combinata r2-all (`?glb=r2-all&clad=P&env=v10&lp=low&int=v10&cam=fast&sb=v10&sky=B&night=r2`, dev 5199)
Catture: `atmosphere/r2all/` (`threejs__before-pass2-day__*`, `threejs__after-pass2-day__*`, boards `board__pass2-day-*.jpg`; before = stato a inizio passaggio, solo 4 pose). Classi come sopra.

**Terreno / orizzonte (`environment-v10.js`, ground grade, ora mio).**
- Fix: `vEnvW redefinition` su `URB_ground` (OBSERVED, errore shader): il clone privato dei campioni V10U_* ereditava un `onBeforeCompile` gia' graduato e lo ripatchava; ora la patch e' idempotente (VERIFIED: errore sparito).
- Variazione a larga scala (ESTIMATED dai riferimenti 1, 9, 11, 12): chiazze verde-oliva, radure polverose chiare, tagli bruno-ruggine, sterrati (cresta di rumore sottile) + modulazione di rugosita. L'ampiezza decade tra 350 e 900 m (`vFogDepth`) cosi' il grade si fonde con l'anello lontano senza salto. Nessuna nebbia aggiuntiva.
- Limite onesto: resta un terreno piatto e finito; la variazione e' procedurale, NON una mappa reale dell'area (UNKNOWN: ortofoto/DEM non disponibili). Le chiazze verdi sono poco visibili in hero (OBSERVED), sterrati e radure si'.
- Gradiente verso l'orizzonte: invariato rispetto a sky=B (nebbia tone-mapped + anello lontano); bordo piu' morbido gia' dal passaggio 1.

**Rivestimento (`cladding-v10.js`, TASK 3).**
- Tinta crema/gialla (causa VERIFIED: il bounce del suolo ocra nella IBL): sotto l'orizzonte la IBL cotta e' desaturata fino al 50% (era 16%) e l'albedo e' neutro-freddo (`#f0f3f6`). Facade-close: dominante da oliva-giallastra a grigio-argento neutro.
- Micro-rigature: capelli lunghi e graffi incrociati come aumento di rugosita (nessun cambio di tono), svaniscono con il footprint del pixel (no shimmer), tilt di normale solo in campo vicinissimo.
- Riflessi radenti "cromo-plastica": rugosita sale con (1-N.V)^3 (+0.07 in R^4): a camera bassa lo sheen e' satinato. `envMapIntensity` 1.3 per compensare il buio. Resta piu' scuro delle foto 1, 3, 4, 5 sul lato in ombra (ESTIMATED: manca il bounce di cielo diffuso sull'involucro).
- Nicchia sotto la pelle: albedo del recesso x1.45, vetri meno specchio (metalness <= 0.38, x1.15). Resta scura ma con colonne leggibili (foto 4, 5). Il colore dell'involucro non e' stato verificato con un colorimetro: confronto solo visivo.

**Costi** (`scripts/v10r2/bench-r2.mjs`, r2-all, M1 reale, rumore +-3 ms visto nei run ripetuti; `atmosphere/bench-ml2-*.json`): default hero 17.8 / seat 26.0 ms, programmi 97 -> 101; sky=B+night hero 26.9 (primo campione freddo) / facade 16.0 / seat 19.0 ms, programmi 105 -> 109, draw call hero 132-133 invariati. Effetti terreno (2 evF + 1 tracce, solo sul terreno) non separabili dal rumore: UNKNOWN. Sweep tod con patch PERF B/C attive (r2-all, sky=B, passo 0.01): salto massimo 1.8 (hero, tod 0.31), 2.4 (orbit-low-sw, 0.75), rapporto 1.4-1.7x il mediano (`tod-sweep-r2all-pass2.json`): nessun picco isolato.

## 7. Terzo passaggio (rilievi QA)
- Venature bianche: erano gli sterrati (cresta di rumore) e radure troppo contrastate: sterrati rimossi, radure ridotte a variazione di tinta morbida (0.30, soglie larghe). VERIFIED nelle catture `atmosphere/r2all3/day-*`.
- Bordo del terreno: il quadrato 1.8 km ora sfuma in alpha negli ultimi ~200 m (`environment-v10.js`, `transparent` solo sul terreno) sull'anello lontano, che parte da 640 m (era 898): nessuna linea in giorno ne' in notte (OBSERVED: `day-high-horizon`, `night-low-horizon-sun`). Nessuna nebbia in piu'.
- Costo: pass 3 hero 138 draw call giorno / 140 notte, programmi 112 (+1 draw call dei pali; il resto da altri agenti). Sweep tod: salto max 1.8-2.4, 1.4-1.7x il mediano.
