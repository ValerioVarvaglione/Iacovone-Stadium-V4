# V10 R2 — Interni: realismo della visuale dal posto (BT-B)

Stato: 2026-12-12 · Build di prova: `outputs/v10-experiment/build.sh r2-int stage17_building_photo_v10 stage20_interior_v10 stage19_envelope_v10` → `public/v10/r2-int-web.glb` (dev: `?glb=r2-int&clad=P&env=v10&lp=low&int=v10&cam=fast`). Nessun fotogramma/foto riprodotto: solo render del NOSTRO modello. Non committato, non pubblicato.
Classi: **OSS** osservato (foto 2, 6, 8; video 13 t004/t007/t013/t022 = fotogrammi in `private/references/iacovone/video-frames/`) · **VER** regola IFAB/FIGC · **STI** stima · **IGN** ignoto. Il drone (14) non è stato usato per i colori.

## File
`outputs/v10-experiment/stages/stage20_interior_v10.py` (esteso), `tools/make_textures_v10.py` (+`roof_under_normal.png`, prato ritoccato), `src/interior-v10.js` (+ shader calcestruzzo, rete, vetro), `scripts/v10/capture-interior-r2.mjs` + `poses-interior-r2.json` (catture robuste ai reload del dev server). Nessun hook nuovo in `scene-3d.js` (restano i due già esistenti `tuneModel`/`widenSeats`).

## Confronto elemento per elemento (reference → modello)
| Elemento | OSSERVATO nelle reference | Stato prima | Intervento R2 |
|---|---|---|---|
| Porte | telaio bianco, rete bianca a maglia fine con tetto inclinato e montanti posteriori (video 13 t007) | V10I_goal_frames 7,32×2,44 m (VER), rete tile alpha-blend quasi invisibile oltre 40 m | invariata la geometria; la rete usa ora **alpha-to-coverage** (nessun ordinamento, visibile anche a distanza); **non verificato** il rendering su GPU non-M1 |
| Pali/traversa | tondi bianchi | Ø 12 cm | invariati |
| Prato | verde opaco/olivastro, strisce morbide, sRGB ≈ (67–100, 102–137, 37–55) (t007/t013) | strisce già smorzate | atlante `pitch_color` leggermente desaturato (base 80,122,47 / 93,140,54) — ritocco STI, non una ricostruzione |
| Linee | bianche, sottili, irregolari | geometria 12 cm (VER) | invariate |
| Bordo campo | striscia sintetica blu sRGB ≈ (32,93,190) (t022), poi cemento bianco | blu troppo spento | `V10I_apron_blue` → lineare (0.006,0.085,0.48) |
| Muro/parapetto | muro basso grigio-chiaro (sRGB ≈ 166,166,171) alto circa al petto delle persone (t007) + balaustra in **vetro** con montanti sottili (foto 8 sx, t022) | muro opaco 1,5 m, beige in luce calda | muro **1,2 m** (STI 1,0–1,3), grigio freddo; nuovo `V10I_glass_rail`: vetro 0,95 m + corrente e montanti (acciaio chiaro), 972 facce, BLEND senza depth-write |
| Panchine | pensilina curva traslucida, trave rossa, sedute nero/rosso su piedistallo, piazzola bianca (t022/t004/t019) | scatola di cemento + vetro fumé (`PITCH_bench_*`, ora archiviati) | nuovo `V10I_bench` ×2 (x = ±20, lato est come prima): 12 sedute (passo 0,66 m STI), volta in vetro con 5 centine, trave rossa, piazzola; 1088 facce, 4 materiali. Il blocco grigio di grandi dimensioni visibile da Tribuna Est è il **tunnel dei calciatori** (JS, `addStadiumDetails`): non è mio, resta |
| Sedute | rosso/blu, plastica; nere in costruzione (foto 8) | shader del viewer già con grana/AO | **non modificato** (codice `seat-geometry.js`/`seats.js` non mio); colori da `branding.js` |
| Cemento gradinate | tinta unita | `terraces.js` ha già texture+bump; muro/gradini/piazzola/rake piani | patch shader in `interior-v10.js`: rumore tileable 128 px generato a runtime (nessun asset, +0 KB), albedo ±22 %, bump 4 mm con dissolvenza per distanza (fwidth), su `V10I_wall_concrete`, `V10I_aisle_concrete`, `V10I_tech_pad`, `M_Concrete.004` |
| Reticolari | nero, tubolari, grandi capriate a ~9–10 m + secondario rado (t007, foto 2) | invariati (QA ciclo scorso: «blocchi» di rumore) | **non modificati**: il rumore dipende dalla densità del piano secondario (13k tri); lasciato per non rifare la modellazione; proposta sotto |
| Intradosso | scuro, sRGB 31–60 (t022, t007) | albedo 0,05: troppo scuro | albedo 0,085–0,105, rugosità 0,7, **normal map** lamiera grecata 128 px (19 KB), UV dal perimetro, **vertex-AO** (0,55 alla radice → 1,0 al labbro, COLOR_0) |
| Scritta TARANTO | vedi sotto | | analisi, nessuna modifica (non è mio) |

## Scritta TARANTO (verifica)
- OSS: lettere blu su campo rosso con contorno bianco di 1 posto; sede = anello inferiore del lato opposto a Tribuna Ovest (foto 8; t013); le lettere sono **interrotte da scale/vomitori**, uno per lettera (t013). Il modello ha le sette lettere nella Tribuna Est inferiore (VERIFICATO da fonti stampa in `branding.js`).
- Misurato sul layout reale (`createSeatLayout` + `seatColorName`): larghezza mosaico 91,8 m; **5,2 %** dei pixel di lettera cadono su un posto assente (corridoi a x = 0, ±20, ±40): il corridoio x=0 taglia la «A» centrale e quelli a ±40 la «T» e la «O». Spostando il mosaico di ≈ +6,5 m scenderebbe al 2,4 % (richiede un parametro `offsetMetres` in `seat-paint.js`: **non fatto**, non è mio e il guadagno è piccolo).
- STI: nel riferimento i tratti sono più spessi (blocchi blu larghi) e i corridoi cadono tra le lettere (passo ≈ 14 m contro 20 m del layout). Dal posto il modello si legge «TARRHTO»/«TARANTO» solo a tratti per il font 4×7 con tratto di 3 posti. Raccomandazione per il Lead: font 5×7 a tratto più spesso o `gapCells` 2; ogni cambio non altera gli ID dei posti ma ricolora i posti.

## Numeri (M1, Chrome headless, 1440×900 dpr 1; misurati qui)
| | controllo (stage20 precedente, stessa pipeline) | r2-int |
|---|---|---|
| GLB web | 9.646.600 B | **9.732.080 B (+85.480 B ≈ +83,5 KB)** |
| draw call vista posto ovest/nord/est/sud | 89 / 91 / 88 / 95 | 93 / 95 / 94 / 99 (**+4…+6**) |
| triangoli renderizzati (stessi posti) | 950.566 … 967.244 | +4.312 (+0,45 %) |
Nuovi oggetti: `V10I_glass_rail` (972 facce, 2 materiali), `V10I_bench` (1088 facce, 4 materiali); materiali nuovi 6. Tempi per frame: **non misurati** (compito PERF). Mobile: non misurato.

## Immagini (`docs/v10/r2/interior/`, 1440×900)
before = V10 pubblicata (`glb=exp-all`), after = `r2-int`: `threejs__before-{west,north,east,south,upper-west,goal-close,roof-up,…}` / `threejs__after3-{west,north,east,south}`; pose libere `threejs__before2-*` / `threejs__after3-*`: `bench-close` (panchina/muro), `wall-glass` (muro+vetro), `goal-net` (porta e rete), `pitch-lines`, `roof-seat` (intradosso), `concrete-steps` (cemento). Render Blender: `blender__after-{west,bench,goal,roof}.png` (Eevee, 960×600; i seggiolini sono solo stand-in nel render).

## Giudizio onesto
Cambiamenti **visibili**: panchine, muro più basso con balaustra in vetro, intradosso meno nero, rete leggibile; **piccoli** a occhio nudo: cemento (rumore dissolto oltre 20 m), prato. Limiti: l'aspetto «beige» di muro e rake dipende dalla luce calda del viewer (ML), non dall'albedo; seggiolini e TARANTO dipendono da file non miei; reticolari non rifatti.

## Non fatto / non verificato
Vomitori (collocazione IGN), cartelloni LED/pubblicità, bandierine, tunnel dei calciatori, seggiolini, frame time, dispositivi reali, confronto QA indipendente, test del picking posti (nessun ID toccato: lo stage non tocca i posti). Test automatici esistenti non eseguiti per questi file (nessuno li copre).
