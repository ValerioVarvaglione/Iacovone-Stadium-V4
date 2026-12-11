# V10 EXPERIMENT — Campione ambientale coerente (edificio pilota + marciapiede + strada + terreno + vegetazione)

Stato: 2026-12-11 · Autore: environment artist · **Non approvato**: l'accettazione è del Lead e del QA indipendente.
Classi: **OSS** osservato · **VER** verificato · **STI** stimato · **IGN** non determinabile. Nessuna fotografia è riprodotta: le foto restano in `private/references/iacovone/`; qui ci sono solo render del NOSTRO modello e descrizioni a parole.

## Che cosa è
Una finestra di ≈ 98 × 120 m attorno all'edificio pilota di stage17 (OSM 397712292, scena three x≈100, z≈91; l'associazione con la foto 1 resta *POSSIBILE, non confermata*, `V10_BUILDING_MATCH.md`). **Un solo edificio, nessun altro blocco ritoccato, nessuna estensione del quartiere.** Lo stadio, i posti, le strade V9 fuori dalla finestra e il blend di base non sono toccati.
- Stage: `outputs/v10-experiment/stages/stage21_env_sample_v10.py` (indipendente; primo stage consigliato `stage17_building_photo_v10`). Build: `build.sh exp-urb stage17_building_photo_v10 stage21_env_sample_v10` → `public/v10/exp-urb-web.glb` (`?glb=exp-urb`, solo dev server).
- Nuovi oggetti, tutti `V10U_*` nella collezione `V10U_ENV_SAMPLE`, `v6_group = urban` (stage8 li classifica `URBAN_CONTEXT`): `V10U_ground_dry`, `V10U_apron_pad`, `V10U_apron_walk`, `V10U_wall_front`, `V10U_vegetation`. **Nessun oggetto esistente è modificato o cancellato**: le nuove mesh stanno 8–10 cm sopra il terreno V9 (−0,45 m → −0,35 m) e sopra il piazzale V9 (−0,28 m → −0,19 m).
- Materiali: **solo esistenti** (`URB_ground`, `URB_walk`, `URB_curb`) più `V10U_foliage` (senza texture). Così il grading dell'agente Material&Lighting (`?env=v10`, per nome di materiale) passa anche sul campione. Tutta la variazione (macchie, usura, polvere, terra battuta, aghi di pino, occlusione di contatto) è **cotta nei colori di vertice**.

## Tabella elementi / evidenza / stima
| Elemento | Foto / fotogramma | Classe | Nota |
|---|---|---|---|
| Terreno secco paglia-ocra con chiazze di terra battuta | p1 (primo piano), p9, t044, t047, t069 | **OSS** (colore e tipo) · **STI** (distribuzione) | rimpiazza l'oliva V9 solo nella finestra; sfuma in 15 m verso il terreno V9 |
| Sentiero di terra battuta (2,4 m) sul campo davanti al muro | p1 (sentiero in basso a destra), t044/t047 (tracciati diagonali) | **OSS** (esistenza di tracciati) · **STI** (percorso inventato) | è l'unico elemento il cui tracciato non ha riscontro puntuale |
| Piazzale in calcestruzzo chiaro attorno allo stadio | p9, t044, p1 (zona a destra dello stadio) | **OSS** (chiaro, non asfalto scuro) · **STI** (estensione = poligono V9, ±5 m) | sovrapposto al piazzale V9 solo nella finestra, tagliato fuori dall'ingombro dello stadio (+1,5 m); sfuma in scuro ai due tagli rettilinei |
| Marciapiede perimetrale 1,5 m attorno al blocco | p1, p3, p4 (fascia chiara alla base) | **OSS** (esiste) · **STI** (larghezza) | cordolo basso di 45 cm fino al terreno |
| Piazzale pavimentato 7,9 m davanti alla testata (garage/auto) | p1 (zona grigia davanti ai garage, auto parcheggiata) | **OSS** · **STI** (profondità) | l'auto non è modellata (veicoli = temporanei) |
| Muretto di 1,1 m davanti alla testata (+ cappello + pilastri ogni 5 m) | p1 (muro chiaro su tutta la fronte) | **OSS** · **STI** (posizione, 46 m di lunghezza) | accorciato per restare a ≥4 m da altri edifici |
| Strada OSM 477069378 (asfalto, marciapiede, cordolo) | dati V9 (OSM) | **VER** (asse) · **STI** (larghezza 7 m + 2,2 m) | **invariata**: finisce contro il piazzale come in V9 (nel campione si vedono ≈ 30 m) |
| Pini (7), chioma scura e larga | p1 (centro, a sinistra del blocco), p3, p6, p9 (cortile) | **OSS** (pini scuri tra blocchi e stadio) · **STI** (posizioni, altezze 9–13 m) | 4 sul lato sud-ovest dell'ala, 2 nel cortile dell'L, 1 vicino al muro |
| Cipressi (2) | p1 (sinistra, vicino al blocco A), p6 (sinistra) | **OSS** altrove · **STI** qui (posizione) | |
| Arbusti tondi (2) + siepe bassa lungo il muro | p1 (due arbusti tondi contro il muro; striscia verde sul muro a sinistra) | **OSS** · **STI** (specie ignota: **non** si dichiarano oleandri) | |
| Ciuffi di cespuglio secco (15) | p1 (cespugli grigio-verdi sparsi sul pendio) | **OSS** · **STI** (posizioni) | |
| Palme | p1 (due palme piccole all'estrema sinistra, vicino al blocco A) | **OSS** altrove | **NON inserite**: nessuna palma osservata vicino al blocco del campione |
| Tombini, segnaletica orizzontale, recinzioni, lampioni, parcheggi, auto, ingressi | — | **IGN** | **non inseriti** (nessuna evidenza puntuale sul blocco/strada del campione; le strisce pedonali/frecce di p11 sono su altre strade) |
| Ombre di contatto | — | resa | AO cotta nei vertici (non direzionale: il terreno del viewer non riceve ombre): base facciata, sotto le chiome, base degli arbusti, piede del muro |

## Costi (VERIFICATI con `scripts/v10/capture-env-sample.mjs`, Chrome headless su GPU Apple M1; non un telefono)
| | V9 | `exp-urb` (edificio stage17 + campione) | differenza |
|---|---|---|---|
| Triangoli dei soli `V10U_*` (Blender) | — | 20.260: terreno 3.518 · piazzale 1.618 · marciapiede/apron 1.571 · muro 766 · vegetazione 12.787 | |
| Draw call alla posa hero (`01`) | 85 | 88 | +3 (le 5 mesh `V10U_*` non sono unite dal batching `URB_`; i LOD del pilota sostituiscono l'estruso) |
| Triangoli alla posa hero (`01`) | 261.110 | 285.237 | +24.127 (+9 %: 20k campione, il resto sono i LOD del pilota) |
| Triangoli alla posa mid-foto1 (`02`) | 294.412 | 319.187 | +24.775 |
| Peso GLB | stage17 da solo 9.795.908 B | 10.003.788 B | **+207.880 B** per il campione; rispetto al GLB di produzione V9 (9.406.488 B) il totale è +597.300 B |
Il GLB supera il budget di 9.437.184 B (+566.604 B) come già il pilota: non può sostituire il GLB di produzione senza lavoro di pipeline. **Il costo di runtime non è stato misurato come frame time** (solo conteggi `renderer.info`); si attende un campione per la vegetazione e non si dichiarano velocità.
Vegetazione = **una sola mesh, un draw call, nessuna texture**: ≈ 1.400 triangoli per pino (nucleo da 320 + 11 lobi da 80), 7 pini + 2 cipressi + arbusti e ciuffi = 12.787 triangoli. Per dimezzarla basta portare i lobi da 80 a 20 triangoli (a scapito della silhouette).

## Come si vede (Three.js, 1440×900; `?glb=exp-urb&intro=0`; V9 `?intro=0`)
File in `docs/v10/exp/environment/` (nomi: `threejs__v9-*`, `threejs__v10-sample-*`, `threejs__v10-sample-envv10-*`, tavola `threejs__compare-V9-sample-envv10.jpg`; `blender__env-sample-*` = render Cycles a 32 campioni con luce Nishita, **solo indicativi**: cosa diversa dagli screenshot, tetti neri e luce sovraesposta dovuti al materiale del pilota/alla luce di prova, non alla qualità dell'export; la valutazione è sugli screenshot Three.js). Pose in `outputs/iacovone-viewer/scripts/v10/poses-env-sample.json` (UI nascosta; il vincolo di distanza del viewer è sbloccato dal comando della posa). La cattura **verifica** che la pagina mostri il GLB giusto (presenza di `V10U_*`), dopo il difetto di porta CDP condivisa segnalato dal Lead.
1. `01-hero-distance`: camera (40,95,215) → (100,4,92), fov 28, edificio non spostato.
2. `02-mid-photo1`: camera (155,45,232) → (0,8,0), fov 36 (posa suggerita da `V10_BUILDING_MATCH.md`).
3. `03-sample-oblique`, `04-street-front` (livello strada, 1,8 m, davanti al muro), `05-street-road` (dalla strada V9), `06-pad-view` (dal piazzale), `07-courtyard-low` (cortile).

## Giudizio onesto (descrizione a parole, confronto con le foto private)
- **Meglio di V9 sul colore e sull'insieme**: da lontano il blocco non è più una scatola grigia su prato oliva, ma un edificio bianco con zoccolo rosso-bianco su terreno paglia-ocra, con un piazzale chiaro verso lo stadio, un muretto chiaro sulla fronte e masse scure di pino sul lato dell'ala (la foto 1 mostra proprio questa sequenza: pini scuri a sinistra del blocco, muro chiaro davanti, terreno secco davanti). A livello strada (`04`, `06`) il piede del muro, il marciapiede con cordolo e la terra battuta danno una lettura plausibile.
- **Non fotografico**: le chiome sono **mesh a basso poligono con colori di vertice** (cumuli arrotondati con tronchi sottili): a livello strada si leggono come alberi stilizzati, non come pini veri; il piazzale usa la texture di pavimentazione V9 (riquadri da 2 m) invece del calcestruzzo gettato a lastre; l'erba secca non ha fili né cespugli reali. Gli arbusti secchi a distanza ravvicinata sembrano sassi.
- **La luce non è mia**: il sole di scena è a sud-ovest, quindi le facce che le foto mostrano (nord-est) sono in ombra e la facciata resta azzurro-grigia; il campione sembra «più vero» soprattutto dove il blocco è controluce. Con `?env=v10` (Material&Lighting) il terreno e il piazzale prendono il grading ocra/crema e il campione si fonde col contesto; la vegetazione conserva i propri colori (nessun nome `tree`/`crown` negli oggetti: non viene ricolorata da `environment-v10.js`).
- **Salto «evidente»?** Rispetto a V9 sì sul colore dell'insieme e sulla leggibilità del blocco; **non** è un salto fotorealistico. Il limite non è la quantità di geometria: sono (1) la **vegetazione senza texture/alpha** (per pini credibili servono cluster di carte con alfa o impostor fotografici, che richiedono fotografie di alberi che non abbiamo come asset), (2) il **suolo con una sola texture di terreno V9** e nessuna normale/dettaglio propri, (3) la **luce** (nessuna ombra sul terreno; AO solo cotta), (4) le **reference**: nessuna misura, nessun georiferimento, vista sempre a distanza; muro, sentiero e posizione dei pini sono stime. L'associazione con l'OSM resta non confermata.

## Limiti e rischi dichiarati
- Il campione **non si integra col sistema `URB_`** del viewer: gli oggetti `V10U_*` non sono raggruppati (draw call separati), non seguono l'attenuazione del contesto in modalità settore e non ricevono ombre. In produzione andrebbero ribattezzati `URB_*` e il piazzale/terreno unificati.
- Bordi della finestra: il terreno sfuma in 15 m verso l'oliva V9 (visibile in `03` in alto); il piazzale sfuma in scuro ai tagli rettilinei (visibile in `01` a sinistra). Sono i confini del campione, non difetti nascosti.
- Z-fighting: sovrapposizioni di 8–10 cm con `near = 0,5` sono sicure fino a ≈ 600 m; non verificato oltre.
- Non ho misurato frame time, memoria né mobile. Nessun test automatico eseguito su questo ramo di esperimento.
