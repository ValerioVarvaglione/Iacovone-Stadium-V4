# R2 / ML - Notte (P0)

Segnalazione: "L'attuale illuminazione esterna appare concentrata in una singola chiazza luminosa davanti allo stadio" + "fascia blu durante la notte".
Classi: OBSERVED / VERIFIED / ESTIMATED / PLACEHOLDER / UNKNOWN. Configurazione riprodotta: V10 pubblicata (`?nc=1`) e dev `?glb=exp-all&clad=P&env=v10&lp=low&int=v10&cam=fast`. Catture canvas 1440x900 in `night/` (`threejs__before-*` / `threejs__after-*`, tabelloni `board__*.jpg`), isolamenti in `night/iso/n00..n08`.
Attivazione nuova notte: `?sky=B&night=r2` (anche A/C). `night=r2` da solo e' sconsigliato (vedi limiti). Solo dev/preview: i moduli sono creati da `lighting-v10.js`, che a sua volta e' caricato solo con `env=v10` (DEV o `VITE_PILOT_PREVIEW=1`).

## 1. Diagnosi (riprodotta nella configurazione pubblicata)

| Difetto | Causa | Prova |
|---|---|---|
| "chiazza luminosa davanti allo stadio" | 2 `PointLight` senza ombra a (0,24,+-45), range 105, intensita 520: la luce attraversa il guscio e disegna un'unica pozza sul piazzale | n03 (fieldLights off): la chiazza sparisce e si scuriscono gli spalti (OBSERVED); `board__night-hero.jpg` sinistra |
| unica sorgente esterna | non esistono sorgenti esterne distribuite: strade, piazzale, edifici sono solo "luna + hemi + IBL" | n04 (luna off) -> quasi nero; n05 env off |
| lavaggio blu piatto | luna 0x8fb2ff 1.1 + hemi + IBL notturna a x1.0 danno un fill blu uniforme su tutto | n04/n05/n07 |
| "fascia blu" all'orizzonte | preset V9 `SKY_PRESETS.night` ha orizzonte `#203556` PIU' chiaro dello zenit; in piu' il colore nebbia raw e' ~8x piu' chiaro della cupola (tone mapping Neutral applicato alla cupola ma non alla nebbia) | n01 (nebbia tone-mapped), n02 (nebbia off), n06 (solo cupola) |
| salto a tod~0.49 | scambio materiale cupola V10->V9 a w=0.002: -9% luminanza in un passo (PERF_R2) | tod-sweep pubblicata: 10.5 di salto, 9.2x mediano a 0.49 |

Verifiche (VERIFIED salvo diversa indicazione):
- Transizione giorno->notte e notte->giorno: 9 frame per verso (`board__transition-day-to-night.jpg`, `board__transition-night-to-day-after.jpg`); sweep di luminanza a passo 0.01 senza picchi isolati (B/C 1.4-1.8x il passo mediano; vedi ATMOSFERA.md par. 4).
- Aggiornamento env map: una sola mappa per tutto il ciclo (la bake non cambia); cambia solo `environmentIntensity` (lerp con smoothstep 0.08-0.9): niente swap di PMREM. Effetto sul colore dell'IBL: UNKNOWN oltre le catture.
- Compilazione shader: nessun programma nuovo al cambio di tod (programmi stabili 51 su explore/settore/posti, giorno e notte, in `night/path/`). I 2 programmi in piu' per `+win`/`+atm` si compilano al primo frame.
- Ombre: la shadow map resta la luce del sole/luna esistente; i 4 spot sono senza ombra (costo). Frame pacing: non misurato in modo continuo sulla transizione (UNKNOWN); ms/frame statici sotto.

## 2. Distribuzione luci (progetto, riferimenti: foto 1,3,4,5,7,9,11 e video 13; mai 14 per il colore)
I riferimenti non vengono riprodotti; da essi si ricava solo la logica (ESTIMATED): stadio con campo illuminato dalle torri/anello del tetto, piazzale illuminato da pali stradali a sodio caldo con qualche LED bianco, vetrate del concourse calde, pelle riflettente con LED colorati ai bordi, finestre degli edifici accese a campione. Tutti i numeri sotto sono PLACEHOLDER di tuning, non misure.

`src/night-v10.js` (nuovo):
1. **Campo/gradinate**: 4 `SpotLight` senza ombra a (+-62, 27, +-48), puntati al centro, 0xe6efff, distanza 125, angolo 42 gradi, penombra 0.7, intensita 1000*on. Sostituiscono i 2 PointLight che bucavano il guscio. Peso: `on = smoothstep(tod,.30,.85)`.
2. **Piazzale e strade**: fino a 64 lampioni (18 sul perimetro del piazzale 246x192 m + punti campionati sui vertici dell'asfalto OSM, spaziatura 36 m, seed fisso). Un solo `InstancedMesh` di pozze additive (raggio 12-16 m, 72% sodio / 28% LED bianco) e un `Points` per le teste (y=8.6). Nessuna luce dinamica per lampione: 2 draw call totali.
3. **Finestre**: ~28% dei pannelli `URB_glass` (2312 su 40 mesh) emissivi, tonalita calde/fredde varie, hash stabile per pannello; attributo `aWin` + `onBeforeCompile`, nessun materiale nuovo.
4. **Concourse**: vetrate `FACADE_dark_glazing|glass_reveal` emissive calde (0xffdcae, 0.26).
5. **Pelle**: lavaggio LED nel fragment del rivestimento P/Q (`uNightLed`), fascia bassa sotto ~18 m, fase colore lungo il perimetro; a `uNightLed=0` il comportamento e' identico a prima.
6. **Cielo/nebbia**: orizzonte notturno piu' scuro dello zenit (`#0a111f`), luna come disco, nebbia tone-mapped uguale alla cupola; luna x0.5, hemi x0.9, env notturna 0.08.
Niente filtro blu sulla scena diurna: tutto pesato su `smoothstep(tod)`, a tod=0 i contributi sono 0.

## 3. Percorso d'acquisto (Esterno -> Settore -> Posti mappa -> Anteprima posto, giorno e notte)
`night/path/` (catture) e `scripts/v10r2-ml/path.mjs`. Luma media (0-255) del canvas, default | B+night=r2:

| tod, passo | default | B+night |
|---|---|---|
| 0 esterno | 144.6 | 141.4 |
| 0 settore | 92.0 | 107.6 |
| 0 posti anteprima | 85.0 | 85.2 |
| 1 esterno | 51.9 | 24.9 |
| 1 settore | 81.5 | 50.0 |
| 1 posti anteprima | 78.7 | 47.1 |

Notte: la mia notte e' piu' scura dell'attuale nei passi interni (campo ben illuminato, gradinate e sottotetto solo leggibili: OBSERVED in `night/path/B-tod1-*`). Le passate di ritorno tod 1->0 non lasciano programmi o stato residui (programmi 51 -> 51). I passi "Anello" e "Area" non sono step distinti di `seek()` (solo explore/sector/seats-map/preview): UNKNOWN se esistono come sub-viste.

## 4. Costi
Notte a tod=1, hero: 134 draw call vs 131 giorno (+2 pozze/teste, +1 anello lontano); 4 SpotLight senza ombra aumentano il costo per fragment del materiale lit (non misurato isolatamente: UNKNOWN). ms/frame giorno: vedi ATMOSFERA.md par. 3. Mobile solo emulato.

## 5. Limiti e rischi
- Gradinate e sottotetto interni restano scuri rispetto al campo: manca un fill dedicato (ESTIMATED: serve una luce area/lightmap precalcolata; non fatta).
- Errori shader visti in dev sulla cartella condivisa (`M_Concrete.004` 'cH' undeclared, `URB_ground` 'vEnvW' redefinition) NON vengono dai miei moduli: non si riproducono su uno snapshot `HEAD` + i miei 5 file; derivano dalle modifiche concorrenti non committate (ESTIMATED: `interior-v10.js` righe 67-68 dichiara `cH` in una replace e lo usa in un'altra; `environment-v10.js` ridefinisce `vEnvW`). Da segnalare ai rispettivi proprietari.
- `night=r2` senza `sky=` e' sostenuto ma il dome V10 non e' prefigurato per la notte come B/C.
- Lampioni e finestre sono PLACEHOLDER di posizione (nessun dato reale sui pali).
- BT-A: i LED strip `LIGHT_facade_strip_*` sono stati rimossi nelle build r2 e la pelle e' scesa da 12.35 a ~7.5 m: il lavaggio LED (punto 5) e' tarato sulla build `exp-all`, NON ricontrollato su `r2-all` (non disponibile a me).

## 6. Secondo passaggio su r2-all (BT-A, interni R2, vegetazione, scoreboard)
Catture `night/r2all/` (`threejs__before-pass2-night__*`, `threejs__after-pass2-*`, boards `board__pass2-*.jpg`) e `night/path-r2all/` (percorso). Classi come sopra.
- **Fill gradinate e campo**: i 4 spot (sempre quelli, nessuna luce in piu') ora a cono largo: 1200, 58 gradi, distanza 180, penombra 0.9, puntati a (0,5,0) invece di (0,0,0) (parametri tarabili: `window.__nightTune={I,angle,dist,y,pen}` poi `setTod`); hemi x0.9, env notte 0.08. Stesso numero di luci dinamiche; niente luci puntiformi nuove.
- **Luminanza percorso (luma media canvas)**, esterno/panoramica/settore/posti-mappa/anteprima: notte 37 / 68 / 86 / 86 / 93 (prima del fill 22-25 / 38 / 48 / 48 / 47; pubblicata 52 / - / 81 / 81 / 79). Giorno 144 / 123 / 107 / 107 / 84. Programmi stabili (109) al ritorno 1->0, nessuna ricompilazione al cambio di tod. L'esterno resta piu' scuro della pubblicata per scelta: niente chiazza davanti allo stadio. Passi "Anello" e "Area" non sono camera step di `seek()` (sono viste UI dentro `drawer`): coperti da `seats-map` (UNKNOWN per eventuali sotto-viste).
- **Lavaggio LED**: la foto 10 (OBSERVED) mostra la pelle illuminata con una tinta satura blu/ciano con zone magenta-rosse e verdi, su un edificio con la pelle che arriva al suolo; non e' provato che sia permanente ne' l'ordine dei colori lungo l'anello (ESTIMATED, evidenza = 1 foto di notte singola). Reso piu' sobrio: boost x1.5 (era 2.4), mix col bianco 55% (era 62%), ancora confinato sotto ~18 m.
- **Transizione**: 8 frame tod 0.2-1.0 in `board__pass2-transition.jpg`; lo sweep (ATMOSFERA.md par. 6) non mostra salti con le patch PERF B/C. Frame pacing non misurato in continuo: UNKNOWN.
- **Errori shader residui (non miei)**: `M_Concrete.004` 'cH' undeclared. CAUSA VERIFICATA nel codice: `vertex-ao.js` sostituisce `#include <color_fragment>` con un commento; se il suo wrapper (`onBeforeCompile`) gira PRIMA di quello di `interior-v10.js` (righe 67-68), la replace che dichiara `float cH` non trova il token e `cH` resta non dichiarato. Fix proposto, in `interior-v10.js`: dichiarare `float cH = 0.0;` fuori dalla replace di `color_fragment` e assegnarlo li' (oppure fare la replace anche sul commento `// vertex colour = baked AO, not albedo`). Il materiale non compila: calcestruzzo senza rilievo/AO in r2-all.

## 7. Terzo passaggio (rilievi QA)
- Pali: `NIGHT_lamp_poles`, 1 InstancedMesh (palo + braccio, 64 istanze), visibili anche di giorno, ancorano pozze e teste.
- Anteprima dal posto: spot 750 (era 1200), mira y=9: campo medio 120/255 (era 137), nessun pixel saturo; gradinate mantenute (luma ~37).
- LED: `?led=off|soft|event`. Default `soft` = chroma 0.40, boost 1.2 (ESTIMATED, intermedio); `event` = saturazione tipo foto 10 (0.85, 2.4); `off` = pelle calda. Una sola foto notturna: non reso permanente.
- Catture: `atmosphere/r2all3/{day,night}-*.jpg`, `board__pass3.jpg`.
