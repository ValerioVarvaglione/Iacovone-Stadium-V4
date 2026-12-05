# V9 — Compatibilità e prestazioni mobile

## Stato onesto
**Nessun telefono reale è stato misurato in V9.** Tutto ciò che segue è ottenuto con Chrome headless su **Apple M1 (GPU reale, ANGLE/Metal)** con viewport 390×844, DPR 2 e touch emulati. Misura il *carico di lavoro* (draw call, triangoli, risoluzione di rendering, memoria delle risorse), non la velocità di un telefono: GPU mobile, banda di memoria, temperatura e Safari iOS possono comportarsi in modo diverso. Una versione precedente di questa documentazione e dei messaggi dei primi commit V9 parlava di «SwiftShader»: **era errato**, il renderer è la GPU M1 reale.

## UX mobile
Invariata (richiesto). Nessun file di interfaccia consolidata è stato riscritto: bottom sheet, selezione settore/area/posti, anteprima immersiva, bussola, giorno/notte, Camera Engine. L'unico intervento di layout è il **solver dell'inquadratura hero**, che ora tiene conto di pannello e bottom sheet.

## Inquadratura hero (Esplora) su 8 viewport
`scripts/v9/hero-fit.mjs` proietta gli 8 angoli del volume dello stadio con la camera reale e verifica che stiano dentro l'inquadratura con margine 0,94 (screenshot in `docs/v9/hero-after/`): 390×844, 430×932, 768×1024, 800×600, 1024×768, 1280×720, 1440×900, 1920×1080. **Lo stadio è intero in tutti e 8**; sul 390×844 sta intero fra l'intestazione e il bottom sheet, con l'edificio più vicino dell'intorno che entra in primo piano.

## Carico di lavoro mobile emulato (390×844 @2, DPR effettivo 1,5)
| Misura | V9 | build online |
|---|---|---|
| Frame hero fermo | 6,8 ms | 7,1 ms |
| Draw call hero | 108 | 105 |
| Triangoli hero | 281k | 247k |
| Mappa posti (draw / tri) | 72 / 157k | 71 / 126k |
| Anteprima immersiva (draw / tri) | 49 / 828k | 49 / 811k |
| P95 movimento (worst) | 18,4 ms | 18,5 ms |
| Frame a camera ferma in 3 s | **0** | — |
| Heap JS a fine percorso | 39 MB | 45 MB |
| Cicli di memoria (20) | **0** geometrie / texture / programmi di variazione, heap +0,11 MB | — |
Tabella completa: `V9_PERFORMANCE_BASELINE.md`.

## Regole di profilo iniziale (`src/adaptive-quality.js`)
- `deviceMemory ≤ 4` oppure `hardwareConcurrency ≤ 4` → **LOW**.
- puntatore grossolano, lato corto < 500 px e `deviceMemory ≤ 6` → **LOW**.
- altrimenti **MEDIUM**. `AUTO` non supera mai HIGH (ULTRA solo scelto a mano).
- Limite di DPR: LOW 1, MEDIUM 1,5, HIGH 2, ULTRA 2,5. Il governor in AUTO riduce **prima il DPR**, poi il profilo, con finestra di 90 frame, soglie P95 > 30 ms (peggiora) / < 15 ms (migliora) per 2 finestre, attesa 8 s, nessun cambio durante i voli o con scheda nascosta.
- `deviceMemory` non esiste in Safari/Firefox: in quei browser il valore predefinito 8 non fa scattare LOW per memoria; resta solo la regola per core/puntatore.
- Selezione manuale: `?quality=LOW|MEDIUM|HIGH|ULTRA|AUTO`; il menu qualità esistente è invariato.

## Rete e payload
GLB V9: 9,41 MB non compresso, **5,75 MB con gzip -9** (online: ≈ 4,92 MB trasferiti): **+≈17 %** a carico dell'utente su rete mobile. Il loader istituzionale e il caricamento progressivo restano come in V8; il budget di test è ≤ 9 MiB e il margine residuo è ~30 KB. KTX2 (−75 % di memoria GPU stimata) è stato **valutato e non adottato** (vedi `V9_ASSET_PIPELINE.md`) perché la pressione di memoria su telefono reale non è dimostrata.

## Perdita del contesto WebGL
Gestita (`watchContext`): pausa, ridisegno al ripristino, passaggio alla modalità piatta dopo 4 s senza ripristino. Test con canvas finto; **non provata** con una vera perdita di contesto su telefono (tipica con la scheda in background su iOS).

## Cosa non è verificato (da fare con un dispositivo)
1. Frame time reali su un telefono Android di fascia media e su iPhone (Safari), con report `?debug=1` → «Copia report JSON» (non viene inviato nulla).
2. Temperatura e throttling dopo 5–10 minuti di uso.
3. Tempo di avvio a freddo su 4G.
4. Pressione di memoria (crash/ricarica scheda) con il GLB da 9,4 MB: se compare, riaprire la valutazione KTX2.
5. Il comportamento del governor su hardware realmente lento (osservato solo nei test unitari, non sul campo).
