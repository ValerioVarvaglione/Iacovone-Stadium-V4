# NX · Risultati del primo checkpoint (2026-12-13)

Macchina: Apple M1 8 GB, Chrome headless su GPU reale (ANGLE/Metal), rAF non limitato, 3 sessioni a freddo + a caldo per configurazione, load average 3–6 (macchina non idle: i numeri sono confrontabili tra loro, non assoluti).
**Mobile = viewport 414×896@2 emulato su M1: non è un telefono.** Nessuna misura su iPhone reale (NON MISURATO). Dati grezzi: `nx0/` (R3), `nx2/`, `nx4/`.

## 1. Prima / dopo (mediane; R3 = `nx0/`, NX = `nx4/`)

| Metrica (desktop 1440×900@1) | R3 | NX | Esito |
|---|---|---|---|
| Byte trasferiti a freddo (totale) | 8,13 MB | 7,60 MB | quasi invariato: il GLB è ancora 92 % |
| **Byte prima della prima interazione** | 8,13 MB (serve tutto il GLB) | **2,46 MB** (parte «core»; truss 0,92 MB e urbano 4,2 MB in coda) | **obiettivo 3–5 MB raggiunto sul percorso critico**; non sul totale |
| Primo posto selezionabile (locale, senza latenza di rete) | 1,50 s | **0,28 s** | −81 % (su 4G il tempo scala con i 2,46 MB: STIMATO ≈ 3 s) |
| Modello completo | 1,50 s | 0,78 s | |
| Primo draw WebGL | 283 ms | 223 ms | |
| FCP | 156 ms | 376 ms | **peggiore** (interfaccia più pesante e font/CSS prima del primo paint) |
| Long task massimo | 819 ms | 315 ms | |
| Stalli >200 ms nei 6 test di fase | 18 su 3 sessioni | **0** | |
| Costo frame sincrono in movimento (GPU+CPU): panorama / settore / vista posto / ritorno | 17,2 / 8,8 / 8,5 / 14,5 ms | **11,0 / 7,5 / 9,7 / 7,2 ms** | vista posto leggermente peggiore |
| Orbita panoramica, intervallo frame p50 / p95 | 13,2 / 21 ms | 14,2 / **29,4 ms** | **p95 peggiore; target 16,7 ms NON raggiunto nel panorama** |
| Frame con MSAA ×4 (frame a riposo) | — | panorama 17,2 · settore 11,8 · vista posto 14,5 ms | l'AA pieno costa 4–7 ms; si applica solo al frame fermo |
| Programmi shader | 113→127 | 31 | |
| Heap JS | 70–92 MB | 36–46 MB | |
| Stima memoria GPU (modello) | 169 MB | 190 MB | leggermente maggiore (STIMATO) |
| Triangoli panorama / settore / vista posto | 404k / 168k / 385k | 393k / 875k / 1,66 M | NX disegna più dettaglio-posto (sedili 36 tri a 78 m) |
| Picking p50 / p95 | 0,6–0,9 / 1–3 ms | **0,1 / 0,2–1,0 ms** (con test d'occlusione) | |

| Mobile emulato 414×896@2 | R3 | NX |
|---|---|---|
| Costo frame sincrono panorama / settore / vista posto / ritorno | 17,6 / 12,3 / 12,2 / 15,9 ms | **8,8 / 7,4 / 7,6 / 7,3 ms** |
| Intervalli frame p95 (stessa sequenza) | 18,7 / 35,3 / 24,3 / 15,4 ms | **9,8 / 9,3 / 8,1 / 7,8 ms** |
| Stalli >200 ms | 9 su 3 sessioni | 0 |
| DPR | 2 | 1,5 adattivo, senza MSAA |

Dove è andato il guadagno (mappa dei costi NX, `nx4/cost-map-nx-desktop.json`): catena di post-processing (MSAA ×4 half-float + bloom + output) 7–8 ms su 1440×900 → MSAA solo sul frame fermo (due catene vive: scambiarle costa ~0, ricrearle bloccava ~300 ms); stalli di R3 (compilazione 113 programmi, popolamento LOD) eliminati da shader unico dei posti + chunk con buffer condivisi.
**Confronto a pari qualità (correzione dopo QA):** il «costo in movimento» di NX è senza MSAA e a DPR adattivo, R3 usava antialias nativo; a riposo, con MSAA ×4 come R3, NX costa 17,2 / 11,8 / 14,5 / 12,4 ms (panorama / settore / vista posto / ritorno) contro 17,2 / 8,8 / 8,5 / 14,5 di R3: **pari sul panorama, peggio su settore e vista posto, meglio solo sul ritorno**. Su mobile emulato NX gira a DPR 1,5 senza MSAA, R3 a DPR 2: il vantaggio è in parte una scelta di qualità, non solo di motore.
Dove NX non migliora: orbita panoramica p95, settore e vista posto a pari qualità, triangoli in vista posto, FCP. Prossime leve misurate: bloom meno costoso (1,5–4 ms), fusione dei 316 mesh urbani per materiale (474 draw call nel panorama contro 151 di R3), LOD sedile più aggressivo, texture KTX2.

## 2. Picking (nx2/stress-pick.json, Node/V8 su M1; funzione pura, nessuna lettura GPU)

p95 per chiamata, 300 puntatori × 4 pose, brute vs griglia (0 discrepanze su tutte le pose):

| Posti | brute | griglia | `THREE.Raycaster` (R3-style, senza BVH, 12 tri/posto = favorevole al baseline) |
|---|---|---|---|
| 15.512 (reale) | 0,17–0,21 ms | **0,04–0,06 ms** | 1,6–1,8 ms |
| 20.000 | 0,28–0,34 | 0,06–0,11 | 1,6–2,2 |
| 40.000 | 0,55–0,68 | 0,10–0,16 | 2,0–3,2 |
| 60.000 | 0,77–1,01 | **0,13–0,21** | non misurato (cresce linearmente) |

Marquee 300×200 px e costruzione griglia nel JSON. **Il picking GPU a ID non è giustificato** (nessuna lettura sincrona da evitare, nessun collo di bottiglia fino a 60k). Nessuna mesh o nodo DOM per posto. Limite: su telefono reale la CPU è 3–5× più lenta (STIMATO) → ancora < 1 ms a 15k.

## 3. Interazione e camera

- 400 posti (`?seats=400`) e 15.512: tap → selezione, hover con descrizione, tocco su posto minuscolo = zoom progressivo (non selezione), marquee Shift+trascina, aggiungi accanto, vista dal posto, cambio posto, uscita inversa. Screenshot in `nx1/`, `nx2/seats400/`; video in `nx5/` (locali, non in git).
- Camera (`nx2/camera-test.json`, campione a ogni frame): salto massimo di posizione 6 m/frame a 360 m/s di picco (nessun teletrasporto), variazione di velocità ≤ 22 m/s per frame, 0 campioni entro 35 cm da superfici solide su 7 percorsi, reindirizzamento a metà volo senza salto di velocità (268 → 253 m/s; 255 → 235 m/s).
- Posto che cambia/ritorno: selezione mantenuta durante i voli (test `capture-nx`).

## 4. Vista fedele dal posto (nx2/view-audit.json, 6.150 posti campionati: 1 ogni 8 + ultime 4 file di ogni settore/anello)

| Caso | Esito | Natura |
|---|---|---|
| Ultime due file dell'anello inferiore (file **16–17** nell'interfaccia = indici 15–16) negli estremi di tribuna (≈900 posti campionati) e, per la penultima, solo il 15 % (18/122) nei settori curvi | occhio dentro/dietro `STRUCT_lower_stand_body` (ostacolo < 3 m) | **errore di modellazione** (massa di cemento Blender più alta del layout dei posti): causa geometrica confermata. **Dopo il QA:** NX non sposta l'occhio, nasconde *solo per l'anteprima* la massa errata, mostra la vista ricostruita e dichiara «errore di modellazione, in correzione; la vista reale non è garantita» (prima: parete nera) |
| Anello superiore, file 6–11 (SE/NE) | 163 posti campionati con ≥1 raggio su 15 coperto dalla struttura del tabellone (`V10SB_structure_*`); 111 vendibili | **ostruzione reale stimata** dal modello (tabelloni negli angoli); l'avviso ora riporta la percentuale di raggi coperti (15 raggi invece di 5; prima «1/5» sottostimava) |
| 44 posti non vendibili dietro i tabelloni | `BLOCKED`, id invariati (SE 22 + NE 22) | **correzione: erano indicati 34** |
| Segnaposti in vista posto | nessuno | NX non disegna marker in vista dal posto |

Da fare in Blender (non in questo checkpoint): abbassare/riprofilare `STRUCT_lower_stand_body` per le file 15–16; verificare con foto di riferimento.

## 5. Look notturno (primo passaggio)

Esposizione ACES 1,18, nebbia esponenziale, cupola con stelle, emisferica + luna + 4 fari senza ombre dinamiche, env PMREM procedurale, tetto/facciata metallici riflettenti (**correzione di un difetto R3**: i materiali omonimi venivano deduplicati per nome e uno dei due restava scuro), bloom selettivo a soglia 1,0, bake luce posti procedurale (sostituto del lightmap Blender). Limiti: nessun lightmap reale, tribuna con ombreggiatura piatta, parcheggi e urbano a colore uniforme, nessun giorno.

## 6. Correzioni dopo il QA indipendente (`NX_QA.md`)

Vista nera file 16–17 (anteprima ricostruita + avviso onesto), zoom che finiva nell'abbaglio dei fari (zone di esclusione + attenuazione emissiva per distanza; truss nascosto nelle viste di avvicinamento), selezione ora persistente alla ricarica, numero posto unificato a R3 (`Posto = index`, 3D e 2D), maniglia/riepilogo mobile apribili (area 32 px + tocco sul riepilogo, elenco scorrevole con azioni sempre raggiungibili), legenda coerente (libero = colori sociali, abbonati, non vendibile; stati più distinguibili), tasto Indietro del browser, avviso ostruzione senza nomi interni. Verifica automatica: `scripts/next/regress-nx.mjs` (12 controlli).

## 7. Limiti dichiarati

1. Nessuna misura su telefono fisico; mobile = emulazione su M1.
2. Orbita panoramica desktop p95 29 ms > obiettivo 16,7 ms; vista posto 1,66 M triangoli.
3. Payload totale ancora 7,6 MB (il critico è 2,46 MB); KTX2/atlanti non applicati perché le texture pesano 0,20 MB: nessun guadagno misurabile.
4. 400 posti = fetta dell'inventario reale (non un secondo dataset); i prezzi e gli stati sono quelli demo di R3.
5. Fallback 2D: verificato in Chrome, non con VoiceOver né su iPhone reale; pinch non provato con due dita reali.
6. Percorsi camera provati solo da L-10-0030: non coprono anello superiore e curve (il difetto del zoom nel U-08-0011 è emerso dal QA, non dai test).
7. Il picking può restituire un posto nascosto dentro la massa errata del modello (file 16–17): da risolvere con la correzione Blender.
8. «Byte prima della prima interazione»: mediana 2,46 MB, una sessione ha dato 0,25 MB (disallineamento fra `readyAt` e resource timing): metrica da rendere robusta.
9. I test automatici non provano la qualità percepita: serve il QA visivo indipendente (vedi `NX_QA.md`).

Nota: i benchmark di NX_RISULTATI.md sono stati eseguiti prima delle correzioni post-QA (attenuazione fari, truss nascosto, 15 raggi): non rimisurati.
