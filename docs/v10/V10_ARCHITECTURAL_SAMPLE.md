# V10 — Campione architettonico localizzato (ciclo di rifinitura C/D)

Stato: 2026-12-10. **Campione in attesa di approvazione visiva.** Il GLB di produzione non è toccato: il campione vive in `public/v10/sample-web.glb` (ignorato da git, riproducibile con `outputs/v4-blender-source/rebuild_sample_v10.sh`) ed è visibile solo con `?glb=sample` sul dev server o sulla build di anteprima LAN. Il resto dello stadio resta V9, **difetti inclusi**.

## Cosa è stato fatto (non solo materiali)
Due tratti dell'anello, scelti per essere visibili: **SO** (angolo sud-ovest, visibile dalla camera hero predefinita; moduli 44–75 su 192) e **NE** (angolo nord-est, accanto all'edificio pilota; moduli 140–163). In tutto 56 moduli su 192 (29 %). Script: `stage18_architecture_sample_v10.py`, eseguito su una **copia** del `.blend` dopo lo stage 17 e prima dello stage 8; stesso export e ottimizzazione di V9.

| Elemento | V9 | Campione | Evidenza |
|---|---|---|---|
| Pelle | 192 prismi separati con fessure aperte di ≈10 cm e nulla dietro | **superficie continua** a pannelli leggermente «a cuscino» (+5 cm), giunti chiusi (solco di 3 cm), UV continue in tasselli | foto 3, 5, 7; filmato 3–8 s, 71–77 s (OSSERVATO); misure STIMATE |
| Raccordo tetto/facciata | spigolo vivo, pelle che finisce a z = 24,85 m | **gronda convessa a rullo**: la pelle sale, sporge ≈0,95 m oltre l'anello e si raccorda tangente al tetto (stesso bordo del tetto, vertici condivisi) | filmato 3, 8, 72, 76 s (OSSERVATO); sporgenza e raggio STIMATI |
| Tetto | 5 fasce × 192 prismi con fessure | **membrana continua** (soletta con spessore 16 cm) nei due tratti | foto 2, 3, 5, 9 |
| Nervature del tetto | travi sparse ogni 4 moduli | tolte nei tratti; nervature e giunti sono in shader (`applyRoofSeams`), vedi `V10_MATERIAL_PILOT.md` | foto 7, 2 |
| Struttura inferiore | pilastri bianchi 3,2×1,7×4,35 m, architrave, zoccolo bianco, travi in cemento | **colonne in acciaio scuro ottagonali ø0,66 m ogni ≈9 m** + trave di bordo sotto la pelle; zoccolo, architrave e pilastri bianchi tolti nei tratti | filmato 3, 8, 72, 76 s; foto 5 (OSSERVATO); passo STIMATO |
| Pelle in basso | prisma a filo con tribune dietro | la pelle sporge fino a +1,05 m sotto la gronda (rastremata nei primi 3 moduli di ogni tratto e nell'ultimo metro prima del rullo) per non farsi attraversare dalle terrazze superiori (la soletta a quota 17,7 m toccava la pelle e disegnava una linea scura ad arco): **correzione geometrica**, non estetica. Misurato con raycast su 400 pixel della banda interessata: terrazza davanti alla pelle in 26/400 con 0,62 m, 5/400 con 0,85 m, **0/400 con 1,05 m**. Il valore è grande: l'effetto è una pelle più «gonfia» del reale (da valutare) | `probe-pixels.mjs`, `probe-closeup.mjs` |

Nessun posto, id, anello, settore, orientamento o camera è toccato. Il test `v9-pilot`, la selezione e il picking non sono coinvolti.

## Costi (VERIFICATI)
GLB campione 9.874.484 B contro 9.406.488 di V9 (**+467.996 B, +5,0 %**; tetto di budget del test 9.437.184, superato). Triangoli aggiunti dalla pelle: 22.400 (11.700 vertici); tetto: 6.752; colonne ≈ 17 prismi; tolti: 1.008 facce di facciata, 1.680 di tetto, 420 di nervature, ≈ 940 di altre strutture. Costo runtime (VERIFICATO, Chrome headless su GPU Apple M1 reale, posa hero, due serie, `scripts/v10/clad-cost.mjs`, JSON in `docs/v10/refine/perf/cost-sample_U-r*.json`): campione+`?clad=U` mediana 9,7 / 9,0 ms contro V9 9,8 / 10,4 ms (entro il rumore ±0,5 ms), **+2 draw call (110 contro 108), +19.359 triangoli (308.819 contro 289.460, +6,7 %), 41 programmi contro 36**. Non misurato su telefono né da vicino.

## Limiti dichiarati (non nascosti)
- **Tutte le dimensioni della gronda, della bombatura e delle colonne sono STIMATE** da immagini senza scala; nessun rilievo.
- Il raccordo con i moduli V9 ai bordi dei tratti non è perfetto (gradino di pochi cm e fessure V9 adiacenti).
- I tasselli UV sono interi per modulo e per fila: la densità del rilievo varia un po' tra file (da verificare nelle riprese ravvicinate).
- Il retro della pelle non ha uno strato scuro separato: dall'interno (viste dalla gradinata) la pelle è a vista con il materiale argento; nelle modalità settore/posto la facciata è nascosta dal viewer.
- Il difetto delle fessure (linee verdi, trattini rosso/blu) **resta fuori dai due tratti**: vedi `V10_CLADDING_DIAGNOSIS.md`.
- Le reticolari e l'apertura del tetto non sono stati modificati.
