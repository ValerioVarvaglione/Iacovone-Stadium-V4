# V9 — Advanced Graphics, Performance Engineering & Professional Environment: report finale

Branch `milestone/v9-advanced-graphics-performance` (da 7b49ba5, tag `v9-baseline-premium-mobile`). **Pubblicato su GitHub Pages in chiusura di milestone** (tag `v9-stable`; dettagli in [V9_INTEGRATION_AND_DEPLOY.md](V9_INTEGRATION_AND_DEPLOY.md)). La build online precedente (gh-pages f7433d8) è il riferimento «prima» di tutti i confronti. Il testo sotto descrive i risultati del lavoro V9; le sezioni 8–9 aggiornano ciò che è cambiato nella fase finale.
Documenti collegati: [prestazioni](V9_PERFORMANCE_BASELINE.md) · [confronto renderer](V9_RENDERER_COMPARISON.md) · [pipeline asset](V9_ASSET_PIPELINE.md) · [ambiente](V9_ENVIRONMENT_PILOT.md) · [mobile](V9_MOBILE_COMPATIBILITY.md) · [dipendenze](V9_DEPENDENCY_AUDIT.md) · [intro cinematografica](V9_CINEMATIC_INTRO.md) · [integrazione e pubblicazione](V9_INTEGRATION_AND_DEPLOY.md).

## 1. Risposta breve
| Domanda | Esito |
|---|---|
| Il salto visivo rispetto alla build online è percepibile? | **Sì, soprattutto a distanza ravvicinata** (strade, marciapiedi, terreno, 8 edifici, 18 strutture piccole); dall'hero lontano è più sobrio. Confronti: `docs/v9/before` / `after-ground`, `hero-before` / `hero-after`, `pilot/cmp-*`, `small/`. |
| Più veloce? | **No, pari** (frame fermo +0,5…+1,9 ms nelle viste esterne; +10…17 % di triangoli, +17 % di payload gzip). Nessuna fase sotto 60 fps su M1; telefono non misurato. |
| WebGPU / Babylon? | **Non adottati.** Alla pari su questa scena (WebGL2 7,3 ms · WebGPU 7,5 ms · Babylon 10,3 ms, hero), con numeri indicativi e non a qualità identica. |
| KTX2? | **Valutato, non adottato** (ETC1S: −0,6 MB di file ma +decoder 0,6 MB e perdita di qualità; UASTC +4,6 MB). |
| Memoria | **0 geometrie / texture / programmi** di variazione in 20 cicli completi, heap +0,06 MB. |
| Telefono reale | **Non verificato.** |

## 2. Che cosa è stato fatto (per blocchi di lavoro)
1. **Misura prima di cambiare** — `scripts/v9/perf-baseline.mjs` registra per 10 fasi (esterno, orbita, scelta settore, settore, mappa posti, volo, immersivo, notte, ritorno) P50/P95/P99, costo del frame fermo, draw call, triangoli, DPR, geometrie, texture, heap, long task. Riferimento online misurato con lo stesso script.
2. **Terreno e strade ricostruiti alla radice** — una sola regione stradale con raccordi agli incroci, marciapiedi/cordoli derivati dalla stessa regione (niente più strisce sovrapposte), scheggia triangolare del piazzale eliminata, terreno graduato con colore macro cotto, nebbia ridotta *senza* usarla per nascondere errori.
3. **Hero** — solver di inquadratura (proiezione dei 8 angoli del volume, margine 0,94, UI inclusa) verificato su 8 viewport: lo stadio è intero.
4. **Pilota edificio professionale in Blender** — 1 pilota PBR con atlante, balconi, serrande, AO cotta, LOD0/1/2, + 7 estensioni (LOD1/2). Etichettato **STIMATO**. Estensione decisa dopo il confronto nel browser; non ulteriormente allargata (regola: 5–10 edifici solo se il miglioramento è significativo: lo è da vicino, non dal hero).
5. **Strutture piccole** — 18 volumi bassi con zoccolo, porta, finestra/griglia, gocciolatoio, unità di servizio, senza draw call aggiuntive.
6. **Pipeline asset** — `KHR_mesh_quantization` dichiarata, validatore Khronos da 400+ errori a **0**; tangenti rimosse dove inutili; colori vertice a 8 bit; confronto KTX2 con numeri.
7. **Adattamento qualità** — profili LOW/MEDIUM/HIGH/ULTRA/AUTO; governor con isteresi (DPR prima del profilo), niente cambi durante voli o a scheda nascosta; diagnostica nel pannello `?debug=1` con «Copia report JSON» (**non viene inviato nulla**).
8. **Adattatore del renderer** — `?renderer=auto|webgl|webgpu`; non dichiara mai WebGPU se il backend è WebGL; gestione della perdita del contesto con ripristino o modalità piatta.
9. **Laboratorio isolato** — three WebGL/WebGPU/WebGPU-su-WebGL2, Babylon WebGPU, prototipo TSL del suolo, KTX2, validatore. Non entra nel bundle (test di isolamento).
10. **Render a richiesta e memoria** — verificati: 0 frame a camera ferma in tutti i passi; 20 cicli senza crescita di risorse.
11. **Notte** — rivista: accettabile; nessuna finestra illuminata (richiede una maschera di emissività per finestra: lavoro futuro dichiarato).
12. **Launcher macOS** — `outputs/Avvia-Iacovone-V9.command` (installa se serve, `npm run build`, server su 8767) e `Avvia-Iacovone-V9-Laboratorio.command`.

## 3. LOD dei sedili
Esistono quattro livelli (già presenti prima di V9, qui verificati ed esposti in diagnostica): **LOD0** < 14 m dal punto di destinazione, sedile ergonomico con supporti (~700 triangoli); **LOD1** < 70 m, due lastre + piedistallo (36 triangoli); **LOD2** oltre, due quad (4 triangoli), usato per tutto il catino nella vista esterna; **LOD3** = le file dipinte su lastre del GLB, usate quando i sedili istanziati non sono disegnati (esterno lontano). La scelta è **per passo di camera** (si ricalcola quando la destinazione cambia, non per frame): per questo non serve isteresi sui sedili e non c'è «popping» durante il movimento. Una geometria condivisa per livello, un `InstancedMesh` per (settore, anello, livello). Id dei sedili, istanze, mosaico TARANTO, picking, multi-selezione ed esclusione abbonati **non sono stati toccati**. I livelli attivi sono esposti nella diagnostica (`seatLevels`). Per gli **edifici** del pilota il LOD è per distanza con isteresi ±7 %.

## 4. Test e verifiche
- `npm test`: **153/153** verdi (nuovi: `v9-pilot`, `v9-adaptive`, `v9-renderer`, `v9-memory`, `v9-ground`, `v9-intro`). Una soglia di un test V7 è stata **ripuntata**, non indebolita (oggetti per-via sostituiti da `URB_ground_walk/kerb`: motivo nel commento del test); i test di orientamento/orfani accettano `URB_pilot_<id>_LOD2` come edificio.
- Orientamento invariato: nord = +x, est = +z, Gradinata Est, Curve Nord/Sud, Tribuna Ovest, mosaico TARANTO, insegne, bussola. **L'audit sull'ingresso resta aperto: lo stadio non è stato invertito.**
- `npm audit --omit=dev`: 0; dev: 4 moderate in tool a riga di comando (non applicate le correzioni con rotture).
- Il GLB è 9.406.488 B (budget 9.437.184 B): margine di ~30 KB.

## 5. Correzioni di precedenti affermazioni
- **«SwiftShader»**: le prime misure e due messaggi di commit dei checkpoint A/B dicevano che Chrome headless usava SwiftShader. Verificato: usa **la GPU Apple M1 reale (ANGLE/Metal, adapter WebGPU `metal-3`)**. I numeri non cambiano, la descrizione sì. Il commento in `scripts/v9/cdp.mjs` è aggiornato.
- **«Mobile»** = emulazione di viewport, DPR e touch su quella stessa GPU: non è un telefono.
- Un primo giro di Babylon (4 ms) era invalido (mancavano `beginFrame/endFrame`): corretto e dichiarato.
- Il primo baseline conteneva un picco P99 spurio causato da processi concorrenti: rifatto in sequenza.
- «181 frame a riposo» nei JSON di fase è l'auto-rotazione dell'hero; il riposo vero è 0 (`idle-*.json`).

## 6. Cosa non è stato fatto o non è dimostrato
- Nessuna misura su telefono reale (GPU, termica, iOS, rete).
- Nessun passaggio a WebGPU in produzione e nessun KTX2: decisione basata su numeri, riapribile con dati da dispositivo.
- Le facciate e le altezze del pilota sono **stime**, non rilievi.
- Nessuna finestra illuminata di notte.
- Rendering ibrido: solo ricerca preesistente (`docs/HYBRID_RENDERING.md`), nessuna implementazione.
- Edifici oltre gli 8 e contesto urbano: **non ampliati** (richiesta esplicita).
- **Stemma ufficiale**: la build online (f7433d8) mostra lo stemma ufficiale nell'intestazione, aggiunto da un ramo sorgente che **non fa parte di questo ramo V9** (V9 parte da 7b49ba5 e conserva lo scudo generico). Confronto finale in `docs/v9/final/v9final-desktop-1440x900-hero.jpg` contro `docs/v9/before/live-desktop-1440x900-hero.jpg`. **Aggiornamento:** il sorgente online (46a8873) è già antenato di V9, quindi lo stemma è nel codice; la build *pubblica* lo sostituisce con lo scudo neutro perché manca l'autorizzazione scritta del club (`crestSource` in `src/theme/theme.js`). Lo stemma ufficiale resta nella preview privata locale.
- Confronto hero finale (stessa camera): il suolo è più ordinato (carreggiate continue, marciapiedi non frammentati, terreno graduato, stadio intero e meno velato) ma il salto dall'alto è **moderato**; è molto più netto a quota strada (`docs/v9/final/*street-level*`, `*junction*`, `docs/v9/pilot/cmp-*`).
- Nessun asset acquistato; nessun carattere o stemma privo di autorizzazione nel build pubblico (la build pubblicata mostra lo stemma ufficiale per scelta esplicita del proprietario, senza autorizzazione scritta del club: vedi V9_INTEGRATION_AND_DEPLOY.md §2).

## 7. Come riprodurre
```bash
cd outputs/iacovone-viewer && npm install && npm test && npm run build
python3 start_viewer_v9.py                         # http://127.0.0.1:8767/ (o doppio clic su outputs/Avvia-Iacovone-V9.command)
node --experimental-websocket scripts/v9/perf-baseline.mjs http://127.0.0.1:8767/ ../../docs/v9/perf/mia.json
node --experimental-websocket scripts/v9/memory-cycles.mjs http://127.0.0.1:8767/ ../../docs/v9/perf/mem.json --cycles 20
node --experimental-websocket scripts/v9/idle-check.mjs http://127.0.0.1:8767/ ../../docs/v9/perf/idle.json
node scripts/v9/perf-tables.mjs ../../docs/v9/perf/baseline-v9-desktop.json ../../docs/v9/perf/live-desktop.json
```
`?debug=1` mostra il pannello diagnostico; «Copia report JSON» copia negli appunti il report (nessun invio).

## 8. Fase finale: introduzione cinematografica
L'introduzione (partenza ~650 m + 7 s di rotazione automatica) è sostituita da **un unico movimento di 3,8 s (desktop) / 3,0 s (telefono)**, interrompibile, senza replay, che si ferma sulla hero e passa al render a richiesta. Dettagli e misure: [V9_CINEMATIC_INTRO.md](V9_CINEMATIC_INTRO.md). Nelle tabelle di [V9_PERFORMANCE_BASELINE.md](V9_PERFORMANCE_BASELINE.md) i «7 s di auto-rotazione» sono la misura storica pre-intro: la rotazione non esiste più.

## 9. Fase finale: giorno/notte e pubblicazione
Salto di luminanza a tod 0,5 (−27/255) eliminato (≤ 4,3) e passata ombre per frame rimossa; la «discontinuità del cielo» segnalata corrispondeva a quel salto, non a una cucitura della cupola. Cielo notturno senza stelle e finestre non illuminate restano per la V10. Audit asset, decisione sullo stemma, procedura di pubblicazione e diagnostica `?debug=1`: [V9_INTEGRATION_AND_DEPLOY.md](V9_INTEGRATION_AND_DEPLOY.md).
