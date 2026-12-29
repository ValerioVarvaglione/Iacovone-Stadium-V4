# Iacovone 3D — sintesi del progetto e guida alla revisione (2026-12-29)

## Che cos'è
Viewer web 3D dello stadio Erasmo Iacovone di Taranto con scelta del posto e anteprima della visuale. **Concept visivo non ufficiale**: prezzi e disponibilità sono dimostrativi, nessun pagamento. Interfaccia in italiano.

## Due linee
| Linea | Dove | Stato |
|---|---|---|
| Versione online (V10 R3) | ramo `milestone/v10-photographic-commercial-showcase`, sito servito da `gh-pages` | pubblicata, non toccata da questo ramo |
| «Next Experience» (NX-2) | ramo `milestone/next-experience`, ingresso `index-next.html`, codice in `src/next/` | prototipo, anteprima pubblicata in https://valeriovarvaglione.github.io/Iacovone-Stadium-V4/next/ (cartella `next/` di `gh-pages`; la radice del sito resta la V10 R3) |

Percorso: V2–V6 modello, contorno e copertura; V7–V9 resa, prestazioni e compatibilità; V10 fedeltà alle reference, camera e telefono; NX riscrittura del motore dei posti, dell'interazione e dell'interfaccia.

## Motori e librerie
| Ambito | Strumento |
|---|---|
| Rendering 3D | Three.js 0.181.2 (WebGL2): OrbitControls, GLTFLoader, EffectComposer con UnrealBloomPass e MSAA |
| Raggi e occlusioni | three-mesh-bvh 0.10.1 |
| Build e server di sviluppo | Vite 7.3.8, JavaScript ES2022 senza framework UI |
| Modello 3D | Blender 4.5.2 LTS, con script Python |
| Asset | glTF-Transform 4.5.1, meshoptimizer 1.3.0 (`EXT_meshopt_compression`, `KHR_mesh_quantization`) |
| Font | Inter (`inter-ui`, licenza OFL) |
| Dati e materiali di terzi | OpenStreetMap (© contributori, ODbL) per il contorno urbano; ambientCG e Poly Haven (CC0) |
| Test | `node --test`; script di misura su Chrome headless via DevTools Protocol |

## Come è fatto il viewer NX
- **Posti:** 15.512, con gli identificativi di R3; dati in array paralleli (`core/seat-store.js`), griglia spaziale, selezione calcolata dalla CPU sullo schermo (`core/pick-cpu.js`).
- **Disegno:** sedute istanziate a blocchi con 3 livelli di dettaglio (`render/seat-instances.js`); si disegna solo quando qualcosa cambia.
- **Caricamento:** tre parti GLB progressive (struttura, travature, città), circa 7,6 MB.
- **Camera:** voli interrompibili, ritorno alla posa precedente, vista dal posto (`camera/nx-camera.js`).
- **Visuale:** raggi su geometria opaca per dire quanto campo è coperto e da cosa (`render/sight.js`, `core/view-note.js`); l'avviso resta nel riepilogo e nella conferma.
- **Interazione:** tocco, passaggio del mouse, selezione ad area, massimo 6 posti (`render/interaction.js`).
- **Accessibilità:** pianta 2D con elenco e tastiera (`ui/fallback-2d.js`).

## Ultime implementazioni
1. Corretto il corpo in cemento dell'anello inferiore che murava le file 15–16.
2. Posti nascosti non più selezionabili al tocco; l'occlusione segue ciò che è disegnato.
3. Correzioni dopo i QA: avvisi con la causa, gesti interrotti, camera durante l'ingresso al posto, messaggi della selezione ad area (tabella in `NX_QA.md`).
4. Sostegni del tetto spostati dietro l'ultima fila: nelle reference reali non ce n'è nessuno fra i posti. Posti con almeno il 20 % di campo coperto: **684 → 312** (254 per i tabelloni, 58 per il tunnel).

## Cosa resta aperto
- **Manca la modalità giorno.** La versione online si apre di giorno e passa alla notte con un pulsante; NX ha solo l'aspetto notturno (`render/night-look.js` è predisposto per aggiungerne uno diurno in `LOOKS`).
- L'anello superiore del modello è troppo profondo: sui lati lunghi la rete di fondo passa davanti all'ultima fila.
- Negli angoli l'anello superiore reale sembra interrotto, il modello lo fa continuo. Secondo tabellone e posizione del tunnel da verificare.
- Nella vista dal posto la copertura è quasi trasparente (3 %).
- Mai provato su un telefono reale: «mobile» significa emulazione su Mac M1.
- Le ultime correzioni non sono state riviste da un QA indipendente; restano punti P2 aperti.
- `vite.next.config.js` autorizza il server di sviluppo a leggere una cartella locale assoluta, e gli script in `scripts/next/qa3-checks/` importano percorsi assoluti: entrambi da ripulire.

## Guida per la revisione
Differenze rispetto al ramo online:
https://github.com/ValerioVarvaglione/Iacovone-Stadium-V4/compare/milestone/v10-photographic-commercial-showcase...milestone/next-experience

```bash
cd outputs/iacovone-viewer
npm install
npm test            # su una copia pulita: 242 test, 239 superati, 3 saltati
npm run build:next
```

**File del modello:** `public/nx2/` non è nel ramo sorgente, ma le tre parti pubblicate sono nel ramo `gh-pages`. Per avviare la scena 3D in locale:

```bash
git fetch origin gh-pages
mkdir -p public/nx2 && for p in core truss urban; do git show origin/gh-pages:next/nx2/nx-$p.glb > public/nx2/nx-$p.glb; done
npm run dev:next    # http://127.0.0.1:5440/index-next.html
```

Restano fuori dal repository il modello unico R3 usato da `?model=single`, i sorgenti Blender intermedi e le reference reali (private). L'anteprima online si ricostruisce con `scripts/next/build-pages-next.mjs`.

Punti da guardare per primi: `src/next/nx-main.js`, `src/next/render/sight.js`, `src/next/render/interaction.js`, `src/next/camera/nx-camera.js`, `src/next/render/seat-instances.js`, `scripts/next/move-masts.mjs`.

Numeri e prove: `NX2_RISULTATI.md`, `NX_QA.md`, `NX_REFERENZE_COPERTURA.md` (i benchmark dei fotogrammi sono precedenti allo spostamento dei sostegni).
