# NX0 · Architettura grafica e baseline R3

Branch `milestone/next-experience` · macchina di misura: Apple M1 8 GB, Chrome headless su GPU reale (ANGLE/Metal), rAF non limitato
(`--disable-frame-rate-limit --disable-gpu-vsync`: senza, headless taglia a 30 Hz e una pagina vuota dà p50 33,3 ms — tutti i vecchi «33 ms» V9 erano questo artefatto).
Etichette: **VERIFICATO** = misurato qui · **STIMATO** = modello/estrapolazione · **NON MISURATO** = non disponibile (nessun telefono fisico).

## 1. Baseline V10 R3 (VERIFICATO, 3 sessioni, desktop 1440×900@1)

| Voce | Valore |
|---|---|
| Payload decodificato / trasferito (cold) | 8,91 MB / 8,13 MB (GLB 7,45 MB = 92 %, JS 1,09 MB → 0,32 MB gzip, font 0,14, texture 0,20) |
| Warm | 0 MB (max-age) |
| FCP · primo draw WebGL (solo cielo) · scena interattiva | 156 ms · ~283 ms · ~1,5 s cold / 1,44 s warm (locale; su 4G il solo GLB ≈ 6 s, STIMATO) |
| Long task | ≈1,1 s totali, max ≈0,82 s (parse GLB) |
| Costo frame sincrono (GPU+CPU) | panorama 17,2 ms (>16,7) · settore 8,8 · vista posto 8,5 · ritorno 14,5 · notte 14,6 |
| Stall >200 ms | ≈1 per sessione (popolamento LOD / compilazione programmi), max 486 ms |
| Draw call / triangoli / programmi | 63–248 / 168k–404k / 113→127 |
| Heap JS / GPU | 70–92 MB / ≈169 MB (STIMATO) |
| Picking `THREE.Raycaster` | p50 0,6–1,4 ms, p95 ≤3,1 ms → **il picking non è il collo di bottiglia**; il problema è precisione e UX (tap su posti piccoli, flussi settore→anello→area) |
| Mobile emulato 414×896@2 (M1, **non** un telefono) | costo frame 17,6 / 12,3 / 12,2 / 15,9 ms; vista posto 1,0 M triangoli |

Mappa dei costi (hero 15,7 ms): modello GLB 279 mesh 11,2 ms; pixel-ratio ½ → 7,5 ms (fill-bound); vista posto: sedili LOD0 della tribuna ovest bassa 5,9 ms (420k tri), modello 5,8, luci 4,6.
**Conclusione:** il costo è riempimento/materiali del modello + sedili LOD0, non overhead CPU di Three.js.

## 2. Confronto architetture (microbenchmark equivalente: stessa geometria sedile LOD1 36 tri, stesso layout reale, stessa risoluzione, stessa illuminazione «lite» per B/C)

| | A · Three.js com'è (MeshStandardMaterial) | B · Three.js specializzato (ShaderMaterial + instancing a chunk) | C · WebGL2 puro |
|---|---|---|---|
| 15.512 istanze · 558k tri · 1 draw (desktop) | 0,90–0,99 ms | **0,66–0,79 ms** | 0,79–1,11 ms |
| ×4 (62k posti · 2,23 M tri) | 3,5–3,8 ms | **2,6–3,5 ms** | 2,8–3,5 ms |
| CPU submit | 0,003–0,03 ms | idem | idem |
| Mobile emulato ×1 (hero) | 1,64 ms | **0,93 ms** | 1,49 ms |

Lettura: C non offre vantaggio su B (stessa GLSL, stessa GPU); lo shader specializzato costa ≈25–30 % in meno del PBR standard.
Babylon.js / WebGPU: già valutati nei laboratori precedenti (non ripetuti); WebGPU non è disponibile in modo affidabile su iOS Safari target → non è il renderer di produzione.
Caveat: M1 ≫ iPhone 11; il rapporto relativo è informativo, i valori assoluti no.

**Decisione (NX0): B — Three.js specializzato.** Motivi: nessuna prova sostanziale a favore di C; si mantengono GLTFLoader/Meshopt/pipeline Blender e la migrazione da R3; i guadagni stanno nei dati (chunk, LOD, flag per istanza), non nella libreria.
Camera: si **evolve** il director R3 (cinematica già C²/continua in velocità); si sostituisce la macchina a stati legata a settore→anello→area con un `nx-camera` a pila di pose (explore → zoomTo → enterSeat, ritorno inverso).

## 3. Cosa è stato costruito (src/next)

- `core/`: SeatStore struct-of-arrays (15.512 posti, id R3 invariati), griglia spaziale, picker CPU a schermo (brute e griglia), SelectionStore ordinato con persistenza, config stadio white-label (`stadium-config.js`).
- `render/`: posti istanziati a chunk (cella × anello) con LOD per distanza e isteresi, attributo per istanza `aSeat` (stato/flag/bake), shader «lite»; scena stadio; look notturno; interazione (hover, tap pulito, marquee, test d'occlusione solo sul candidato migliore).
- `camera/nx-camera.js`: voli interrompibili, continui, nessun teletrasporto; ritorno inverso posto → tribuna → stadio.
- `ui/`: shell mobile-first (bottom sheet, riepilogo, vista posto), fallback 2D accessibile (modulo caricato on demand).

## 4. Correzioni ai documenti precedenti

- I posti non vendibili dietro i tabelloni sono **44** (SE 22 + NE 22), non 34 come scritto in HANDOVER/PROGRESS: misurato da `scoreboardBaySeats`; il test `core.test.js` lo verifica. Gli id restano invariati (stato BLOCKED).
- Le cifre «frame 33 ms» dei benchmark V9 erano il limite a 30 Hz di headless, non capacità reale.
