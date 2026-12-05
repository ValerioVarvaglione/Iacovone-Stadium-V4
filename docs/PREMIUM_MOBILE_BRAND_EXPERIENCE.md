# Esperienza premium mobile-first — SS Taranto Calcio × Stadio Iacovone

Branch `milestone/premium-mobile-brand-experience` (da `milestone/v7-photorealism-technical-art`). Data: 2026-12-05.
Avvio locale: **`outputs/Avvia-Iacovone-Premium-Brand.command`** (HTTP locale su `127.0.0.1:8768`, nessuna pubblicazione, nessun pagamento reale).
Non toccati: modello Blender/GLB, logica di biglietteria e inventario, contesto urbano, Camera Engine (solo inquadrature per telefono verticale), orientamento (nord = +x, est = +z, Gradinata = Tribuna Est).

Documenti collegati: [audit UX concorrenti](COMPETITOR_UX_AUDIT.md) · [audit brand del club](CLUB_BRAND_AUDIT.md) · [font e licenze](FONT_MANIFEST.md) · screenshot in `docs/premium/screens/` · controlli di comportamento in `docs/premium/feature-check.json`.

## 1. Cosa cambia per l'utente

Il percorso ora ha **quattro passi** (settore → anello → area → posti), in un'interfaccia da biglietteria sportiva, non un pannello tecnico sopra un modello 3D:

1. **Esplora lo stadio** — il modello è protagonista; un solo pulsante pieno "Scegli il settore". *(Passo 1 di 4)*
2. **Scegli il settore e l'anello** — toccando la tribuna sul modello (etichette leggibili, impronta evidenziata, bussola, "reimposta vista") o dall'elenco, poi anello inferiore/superiore. Gradinata = Tribuna Est; nessun sotto-settore ufficiale inventato. *(Passo 2 di 4)*
3. **Scegli l'area** — il settore non apre più una mappa con centinaia di posti: l'anello è diviso in **3–6 aree indicative** (fasce laterali contigue, numerate da sinistra a destra guardando il campo, con i posti liberi di ciascuna). L'area scelta è evidenziata sul modello 3D. *(Passo 3 di 4)*
4. **Scegli i posti** — la mappa mostra **solo l'area scelta**, con "Cambia area" per tornare indietro; mappa SVG con zoom a pizzico, trascinamento, selezione multipla, ricerca di posti adiacenti, riepilogo sempre visibile e CTA persistente. L'anteprima della visuale è facoltativa e immersiva (nessun fascio, anello o marcatore 3D) con "Torna alla mappa".

### Le aree sono indicative, non blocchi ufficiali

Il club non pubblica una suddivisione in blocchi: le aree sono ricavate **solo dalla disposizione dei posti** del modello (`src/areas.js`, funzione pura e testata). Per ogni anello i posti sono ordinati lungo la fila (da sinistra a destra, visti dal campo) e divisi in `n = clamp(ceil(posti / 350), 3, 6)` fasce contigue con lo stesso numero di posti (±1). Nomi neutri: "Area 1 · sinistra" … "Area 6 · destra"; nessun nome ufficiale inventato. L'interfaccia lo dice: *"Le aree sono suddivisioni indicative del settore, ricavate dalla disposizione dei posti: non sono blocchi ufficiali."*

**Limite dichiarato:** gli anelli del modello hanno 1.606–2.342 posti (12–17 file), quindi con 3–6 aree ogni area contiene **circa 270–390 posti**, non "qualche decina–150". La mappa si apre comunque già ingrandita sulla migliore proposta di posti adiacenti nell'area (alla scala di tocco comoda si vedono circa 50–80 posti), e prima di scegliere l'area non viene disegnata nessuna mappa. Per avere ≤ 150 posti per area servirebbero ~16 aree o una suddivisione anche per file: è una costante (`SEATS_PER_AREA_TARGET`, `MAX_AREAS` in `src/areas.js`) da decidere con il prodotto, non un limite tecnico.

Navigazione reversibile: freccia indietro mappa → area → anello → settore, "Cambia area" nella mappa, anello modificabile anche nel passo area (si resta nella stessa zona della fila), Esc come freccia. **La selezione dei posti non viene mai azzerata** cambiando area, anello o settore (i posti scelti restano nei chip del footer e nel riepilogo; le card delle aree mostrano un badge con i posti scelti); anche l'ultima area di ogni anello viene ricordata. Etichette per tecnologie assistive: ogni card dice "Area 3 · centro, Tribuna Ovest, anello inferiore: 154 posti liberi su 390, file 1–17", la mappa è nominata con l'area ("Mappa dei posti, Area 3 · centro, …"), il nome dell'area scelta è in una regione `aria-live`.

Stati dei posti (mai solo colore): **Libero** (blu), **Scelto** (rosso + spunta), **Abbonati** (blu scuro + tratteggio, non selezionabili), **Venduto** (grigio + ×), **Trattenuto** (ambra + punto), **Non vendibile** (tratteggio). L'inventario è dichiarato **dimostrativo** ("Demo") in ogni passo: nessun prezzo, nessun pagamento.

### Wireframe mobile (390 × 844)

```
┌──────────────────────────────┐   barra app 52 px: stemma, club, stadio, giorno/notte, info
│ ◻ SS Taranto Calcio     ☀  ⓘ │
│   STADIO IACOVONE            │
├──────────────────────────────┤
│                              │
│      scena 3D (canvas)       │   la scena è centrata nell'area libera sopra il foglio
│   [Tribuna Ovest]            │   marcatori ≥ 44 px, sempre dentro lo schermo
│ [Curva Sud]   [Curva Nord]   │
│   [Tribuna Est]       (N)(↺) │   bussola + reimposta (44 px)
├──────────────────────────────┤
│ ───  maniglia (snap 0/1/2)   │   foglio: compatto · intermedio · esteso
│ PASSO 3 DI 4 · TRIB. OVEST   │
│ SCEGLI L'AREA        [Demo]  │   titolo in carattere condensato (solo titoli)
│ ▬▬▬ ▬▬▬ ▬▬▬ ▬▬▬              │   avanzamento a 4 passi (rosso = accento di identità)
│ [aree 1–6 / mappa SVG]       │   corpo con scorrimento interno
├──────────────────────────────┤
│ [F10·444 ×] [F10·445 ×]      │   chip dei posti scelti (rimovibili)
│ [Visuale] [Rivedi (2)]       │   footer persistente: CTA primaria blu piena, secondaria più stretta
└──────────────────────────────┘   padding inferiore = safe area iOS
```

Desktop (≥ 900 px): barra compatta con stepper, pannello informativo a sinistra (stesso componente del foglio), stadio al centro dell'area libera, barra di anteprima in basso a sinistra.

## 2. Design token e tema white-label

Tre livelli in `src/theme/tokens.css`:

| Livello | Cosa | Chi lo imposta |
|---|---|---|
| 1 · tema | `--color-primary/secondary/accent/bg/surface/on-surface/muted`, `--font-heading/body`, `--heading-*`, `--cta-*`, `--radius-*`, `--seat-*` | `applyTheme()` da un oggetto-dati in `src/theme/themes/` |
| 2 · semantici | `--surface`, `--on-surface-muted`, `--line`, `--tint`, `--cta-hover/press`, `--focus`, `--disabled-*` | derivati dal livello 1 (`color-mix`) |
| 3 · scala | spaziature, tipi (`--text-body` 18 px, `--text-small` 13 px minimo), `--tap` 44 px / `--tap-cta` 52 px, movimento, z-index | fissi per tutti i temi |

Un tema è **solo dati**: nome club e stadio, stemma (con regole di autorizzazione), colori primario/secondario/accento/sfondo, caratteri titoli/testo, trattamento CTA, schema chiaro/scuro, colori dei posti, avviso. **Non contiene geometria né inventario** (stanno in `seat-layout.js` / `inventory.js`): cambiare club o stadio significa aggiungere un file accanto a `taranto.js`. Prova: `themes/neutral.js` (altro nome, schema scuro, verde) cambia l'intera interfaccia con `?theme=neutral` senza toccare altro; un test verifica che i due temi espongano le stesse variabili.

Valori Taranto (misurati sul sito del club, vedi audit): **primario `#2569b2` = blu istituzionale (tutte le CTA primarie, a tinta unita)**, **identità `#980719` = rosso solo come accento** (segmenti di avanzamento, selezione, piccoli badge: mai fondo di un pulsante primario; token `--color-identity`), secondario `#122f4e` (barra app, titoli, pulsanti compatti), sfondo `#0e263e`. Caricamento: un solo gradiente lineare sobrio `#122f4e → #0e263e`, senza alone, blur o ombra pesante. Angoli: 4 px sui controlli (il sito usa 0 px; 4 px migliora il bersaglio visivo al tocco), 16 px sul foglio. Pulsanti a tinta unita, nessun gradiente.

### Stemma

Lo **stemma ufficiale** (PNG RGBA 300×399, 32,6 kB, preso dall'`<img>` della testata di sstarantocalcio.it il 2026-12-05; URL e dettagli in [CLUB_BRAND_AUDIT.md](CLUB_BRAND_AUDIT.md) § Stemma) è usato **solo come anteprima privata locale, autorizzata dall'utente**: il file sta in `outputs/iacovone-viewer/private/taranto-crest.png`, **gitignored**, servito su `/private/taranto-crest.png` dal dev server e da `Avvia-Iacovone-Premium-Brand.command`. Compare in intestazione, caricamento e riepilogo com'è: nessuna ridisegnatura, ricolorazione o deformazione (`<img>` con proporzioni naturali 300:399). **Il default dei sorgenti e dei build pubblici resta il segnaposto neutro** (unica eccezione, voluta dal proprietario il 2026-12-05: l'anteprima su GitHub Pages, costruita con `VITE_PUBLISH_CREST=1`, mostra lo stemma ufficiale dal solo branch `gh-pages`; vedi CLUB_BRAND_AUDIT.md) (scudo con monogramma): `crest.authorised` è `false`, la build (`dist-premium`) non contiene il file, e se il file manca l'`<img>` ricade da solo sul segnaposto; `?crest=0` forza il segnaposto. Per pubblicare con lo stemma serve un'autorizzazione scritta del club. Resta da confermare con il club se lo stemma sul sito sia quello scelto con la votazione chiusa il 22 agosto 2025 ([comunicato](https://www.sstarantocalcio.it/news/458602483206/ss-taranto-calcio-chiusa-la-consultazione-online-ecco-il-nuovo-logo-scelto-dai-tifosi)). L'avviso "Concept visivo non ufficiale" resta ovunque (caricamento, info, riepilogo).

### Caratteri

Inter (testo, numeri, controlli) + Barlow Condensed ExtraBold (solo titoli brevi), entrambi OFL, WOFF2 self-hosted. I titoli del sito ufficiale dichiarano "Bison" ma **renderizzano Xhers** (7NTypes, non ridistribuibile): non incluso. La sonda DevTools sulla nostra UI conferma `Barlow Condensed ExtraBold (custom)` per i titoli e `Inter Variable (custom)` per tutto il resto, nessun fallback. Dettagli e tabella ufficiale-vs-nostro: [FONT_MANIFEST.md](FONT_MANIFEST.md), [CLUB_BRAND_AUDIT.md](CLUB_BRAND_AUDIT.md).

## 3. Componenti principali

| Componente | File | Note |
|---|---|---|
| Entry UI, stato dei passi, footer | `src/main-premium.js` | non importa three.js; carica la scena con `import('./scene-3d.js')` |
| Scena 3D | `src/scene-3d.js` | stessa logica di V7; riceve dall'UI layout, inquadratura e callback; WebGL2 stabile, WebGPU resta sperimentale |
| Foglio inferiore | `src/ui/sheet.js` | snap compatto/intermedio/esteso calcolati dal DOM, maniglia accessibile, `inert` sul corpo nascosto, pannello laterale ≥ 900 px |
| Piano dei settori (senza 3D) | `src/ui/sector-plan.js`, `src/sector-geometry.js` | impronte dai posti reali del layout, nord in alto |
| Mappa posti SVG | `src/seatmap.js`, `src/seat-map-model.js` | zoom a pizzico/rotella, pan, roving tabindex, bersagli ≥ 44 px |
| UI della prenotazione | `src/booking-ui.js` | selezione, ricerca adiacenti, riepilogo; nessuna chiamata alla camera |
| Tema | `src/theme/` | token, caratteri, temi, stemma |

### Foglio inferiore

- Tre snap (compatto: solo testata e footer con CTA; intermedio ≈ metà schermo; esteso: fino sotto la barra app), maniglia con `role="separator"` e `aria-valuenow/valuetext`; frecce ↑/↓, Home, End, Invio.
- Il trascinamento parte **solo** dalla maniglia e dalla testata; il corpo scorre da solo (`overscroll-behavior: contain`). La **camera non si muove mai durante il trascinamento**: l'offset di vista (`camera.setViewOffset`) si aggiorna una sola volta a foglio fermo, con interpolazione.
- CTA persistente nel footer; `padding-bottom` = safe area iOS; `#app` è `position: fixed; inset: 0` (nessun problema di `100vh` su Safari).
- Con `prefers-reduced-motion` il foglio salta senza animazione.

### Selezione del settore

Inquadratura elevata e centrata nell'area libera, ricalcolata per telefono verticale (il settore intero entra nella larghezza); impronta del settore proiettata ogni frame in un overlay SVG; etichette limitate allo schermo; feedback al tocco; bussola che segue la camera (l'ago è l'asse +x proiettato) e "reimposta vista". Scelto un settore si scelgono gli anelli (inferiore / superiore), poi "Scegli i posti". Senza 3D lo stesso passo usa un piano piatto con il nord in alto.

### Mappa dei posti

- **Bersagli:** un posto si seleziona direttamente solo se il suo passo è ≥ 40 px CSS (passo comodo 44 px, righe a 1,5× → bersaglio ≥ 44×66 px); sotto soglia il tocco **non indovina**: ingrandisce attorno al punto e il tocco successivo seleziona (messaggio "Ingrandito: ora tocca un posto libero per sceglierlo."). Con il mouse la soglia è 14 px. Risoluzione sul posto più vicino al tocco.
- Selezione multipla (fino a 6), "Trova" N posti adiacenti (con proposte alternative a ogni tocco), "Solo liberi", chip rimovibili, numeri di fila, legenda compatta, riepilogo persistente. Gli abbonati e i posti non vendibili non sono selezionabili (messaggio dedicato).
- Funziona **senza la scena 3D**: `?scene=0`, WebGL assente, errore di caricamento del GLB o "Continua senza 3D" (offerto dopo 6 s di caricamento).

### Anteprima immersiva (facoltativa)

Dalla mappa o dal riepilogo: vista dal posto dal modello 3D, nessun fascio/anello/marcatore, foglio nascosto e sostituito da una barra con posto, anello, nota ("Visuale rappresentativa dal modello 3D, non una ripresa esatta del posto") e **Torna alla mappa**; la selezione commerciale non cambia, i chip dei posti scelti permettono di passare da un posto all'altro.

**Panorami 360° futuri (non implementati).** L'anteprima è già un modulo isolato (`go('seats', {view:'preview', seat})` → una vista a schermo intero + barra). Un panorama pre-renderizzato per posto o per blocco (equirettangolare, es. 4096×2048 WebP/AVIF, caricato a richiesta) si potrebbe mostrare **al posto della camera 3D** in quella stessa vista con una semplice sfera interna o un viewer CSS/Canvas, con il rendering 3D come ripiego quando il panorama manca. Non richiede di cambiare il renderer, l'inventario o la selezione. Costo da valutare prima: ~200–400 kB per panorama, generazione offline da Blender (non fatta in questo lavoro).

## 4. Prima / dopo

Prima (V7, 12 immagini): `docs/premium/screens/before/` — pannelli diagnostici e cassetto grande sopra il modello, titoli generici, mappa posti come elemento secondario.
Dopo: `docs/premium/screens/after/` — telefono 390×844, 360×800, 430×932, tablet 820×1180, desktop 1440×900, passo per passo (01 esplora, 02 settore, 03 anello, 04 area, 05 area scelta, 06 mappa dell'area, 07–09 zoom assistito / posto / "Trova", 10 "Cambia area" con selezione mantenuta, 11 anteprima, 12 riepilogo, 13 fatto), 14 notte e flusso senza 3D (15–18). Confronto con il sito ufficiale: [`premium/brand-comparison/`](premium/brand-comparison/README.md).

| Passo | Prima (V7) | Dopo |
|---|---|---|
| Esplora | `before/mobile-esplora.jpg` | `after/iphone-390x844-01-esplora.jpg` |
| Settore | `before/mobile-settore.jpg` | `after/iphone-390x844-03-settore-curva-nord.jpg` |
| Area (nuovo) | — | `after/iphone-390x844-04-scegli-area.jpg` · `…-05-area-scelta.jpg` |
| Mappa posti | `before/mobile-mappa-posti.jpg` | `after/iphone-390x844-06-mappa-posti-area.jpg` · `…-08-posto-scelto.jpg` |
| Anteprima | `before/mobile-anteprima-posto.jpg` | `after/iphone-390x844-11-anteprima-posto.jpg` |
| Riepilogo | `before/mobile-riepilogo.jpg` | `after/iphone-390x844-12-riepilogo.jpg` |
| Desktop | `before/desktop-esplora.jpg` | `after/desktop-1440x900-01-esplora.jpg` |

**Registrazione del percorso di selezione:** `docs/premium/screens/after/selection-path-iphone-390x844.mp4` — video a passi (le 13 schermate del percorso in ordine, 1,5 s ciascuna): esplora → settore → Curva Nord → anello → **area** → mappa dell'area → zoom assistito → posto → "Trova" → "Cambia area" (selezione mantenuta) → anteprima → riepilogo → fatto. Le schermate sono prodotte con tocchi veri (`Input.synthesizeTapGesture`), non con chiamate API; **non è una registrazione dello schermo dal vivo** (uno streaming continuo di screenshot impedisce ai tocchi emulati di arrivare in questo ambiente a rendering software). Rigenerabile con `node --experimental-websocket scripts/capture-premium.mjs http://127.0.0.1:8768/ docs/premium/screens/after`.

## 5. Verifica

| Cosa | Come | Esito |
|---|---|---|
| Test unitari e di fonte | `cd outputs/iacovone-viewer && npm test` | **124 su 124** (114 + `test/areas.test.js`: 10 test sulle aree; 84 preesistenti aggiornati per la scena spostata in `scene-3d.js`, più `premium-brand.test.js`: tema white-label, politica dello stemma, font, impronte dei settori e orientamento, soglie di tocco, contratto del foglio, anteprima, selezione senza 3D, stati dei posti non solo a colore) |
| Comportamento nel browser | `node --experimental-websocket scripts/feature-check-premium.mjs <url> docs/premium/feature-check.json` | **46 controlli su 46** (i 34 precedenti + 12 sul passo area, la navigazione reversibile e la selezione mantenuta; eseguiti sulla build `dist-premium`) (dettaglio in `docs/premium/feature-check.json`) |
| Schermate e registrazione | `scripts/capture-premium.mjs` | 5 viewport × percorso completo, notte, flusso senza 3D; nessun errore in console |

Il controllo di comportamento verifica, tra l'altro: foglio compatto all'avvio con una sola CTA primaria; maniglia con ↑ / End / Home; **il trascinamento della maniglia non sposta la camera** (scarto < 0,5 m, misurato a camera ferma); etichette dei settori dentro lo schermo; un posto libero si sceglie con un tocco vero (con zoom assistito se serve) e **non muove la camera**; i posti degli abbonati non sono selezionabili; nessun pulsante visibile sotto 44×44 px; anteprima con foglio nascosto e ritorno alla mappa con selezione invariata; riepilogo e "fatto" senza prezzi né pagamenti; **nessuna richiesta del GLB né di `scene-3d` con `?scene=0`**; navigazione da tastiera nella mappa; nessun overflow orizzontale a 360, 390, 430, 820 e 1440 px; `prefers-reduced-motion`.

I controlli hanno trovato due difetti reali, corretti: i pulsanti Inferiore/Superiore erano alti 38 px (ora 44) e a 360 px il titolo "Dove vuoi sederti?" veniva troncato dal badge Demo. Hanno anche portato a due correzioni dell'inquadratura per telefono verticale (settori troppo vicini con etichette tagliate; Curva Nord non entrava nella larghezza) e a nascondere il foglio nell'anteprima immersiva (prima restava un pannello vuoto sopra la vista dal posto).

## 6. Prestazioni

**Cosa è stato fatto** (misurabile sulla build, non dipende dal dispositivo):

| | V7 (prima) | Ora |
|---|---|---|
| JavaScript necessario per mostrare l'interfaccia | 909 kB (un solo bundle con three.js) | **51,5 kB** (≈ 19 kB gzip, con il passo area) — la scena 3D (885 kB, 240 kB gzip) si scarica solo se serve |
| CSS | 22,9 kB | 29,0 kB |
| HTML | 14,5 kB | 21,0 kB (5,5 kB gzip) |
| Caratteri | Inter 99,7 kB | Inter 99,7 kB + Barlow Condensed 800 22,5 kB (WOFF2, `font-display: swap`) |
| Interfaccia senza 3D (`?scene=0`, HTML+CSS+JS+font) | — | **252 kB in 6 richieste** (incluso lo stemma privato da 32 kB; senza, ≈ 220 kB) (byte trasferiti da localhost, cache disattivata, senza gzip); nessuna richiesta del GLB né di `scene-3d` |
| Primo caricamento con 3D | — | ≈ 10,3 MB in 44 richieste: GLB 7,9 MB, HDRI 1,2 MB, `scene-3d` 0,86 MB, texture e font il resto (misurato con CDP, senza gzip) |

Altre scelte: icone SVG inline (`<symbol>`), nessun `backdrop-filter` né ombre pesanti sopra il canvas (un test lo impedisce), nessun gradiente sui pulsanti, risoluzione adattiva del canvas già presente in V7 (`AUTO`: scende di 0,25 se il 95° percentile dei frame supera 30 ms), il foglio anima solo l'altezza e rispetta `prefers-reduced-motion`, la scena non si ridisegna ad ogni frame senza motivo.

**Cosa NON è stato misurato.** Il riferimento richiesto è un iPhone 11 con obiettivo ≥ 30 FPS: **non è stato testato su alcun dispositivo reale** (né iPhone, né Android). L'unica misura del tempo di frame disponibile è quella di Chrome headless con WebGL software (SwiftShader), viewport e tocco emulati, CPU limitata 4×, vista "Esplora" ferma: mediana 16,7 ms, p95 16,8 ms (≈ 60 FPS). **Questo dato non dice nulla sulle prestazioni reali** (il rendering software e il vsync dell'emulatore non rappresentano la GPU di un telefono) ed è riportato solo perché è stato misurato. Prima di dichiarare l'obiettivo raggiunto serve una prova su iPhone 11 reale (Safari, vista settore e vista dal posto, con `__iacovone.bench()` o la scheda debug `?debug=1` / tasto `d`). Anche gli screenshot e la registrazione sono emulati.

## 7. Accessibilità

- Bersagli di tocco ≥ 44 px (token `--tap`); posti: ≥ 44 × 66 px dopo lo zoom assistito (il tocco sotto soglia non indovina).
- Stato dei posti con **forma oltre al colore** (spunta, ×, tratteggio, punto, trattino) e legenda; nome accessibile per ogni posto ("Fila 10 · Posto 444 · Libero").
- Tastiera: ordine di tabulazione coerente; maniglia del foglio con frecce/Home/End/Invio; mappa con roving tabindex e frecce; Esc chiude finestra info e anteprima; il corpo del foglio compatto è `inert`; anello di focus visibile (`--focus`).
- Contrasti calcolati (WCAG): testo bianco su CTA blu `#2569b2` 5,6:1 (la CTA rossa precedente aveva 8,8:1; il blu istituzionale resta sopra il minimo AA di 4,5:1); testo bianco su rosso d'identità `#980719` 8,8:1 (badge); testo `#0e263e` su bianco 15,4:1; testo secondario `#44556a` su bianco 7,6:1; link `#2569b2` 5,6:1; barra app 13,6:1; posto libero su bianco 5,6:1; segno × del venduto su grigio 3,8:1. Il corpo del posto venduto (`#b4bec9`) ha solo 1,9:1 su bianco: lo stato è comunque letto dal segno ×, non dal colore.
- `prefers-reduced-motion`: niente animazioni del foglio, niente rotazione automatica, spostamenti di camera istantanei.
- Non verificato: lettori di schermo reali (VoiceOver/TalkBack) — le etichette ARIA ci sono ma non sono state ascoltate; zoom del testo al 200 % su dispositivo.

## 8. Limiti noti e passi successivi

1. **Prova su dispositivi reali** (iPhone 11 e un Android medio): prestazioni, tocco, pizzico, barra di Safari, notch. Tutto ciò che è qui dichiarato come verificato lo è solo in emulazione.
2. **Stemma**: l'anteprima privata usa il file ufficiale; per una build pubblica serve l'autorizzazione scritta del club (vedi §2). **Xhers/Bison**: serve una licenza web per usarlo davvero (vedi `FONT_MANIFEST.md`).
3. **Panorami 360°** (§3): idea documentata, non implementata.
4. Il messaggio temporaneo (toast) si sovrappone alla testata del foglio per ~3 s; innocuo ma migliorabile (spostarlo sopra il footer).
4b. Le aree contengono ~270–390 posti (vedi §1): per scendere a ≤ 150 servono più aree o una suddivisione per file (decisione di prodotto).
5. Testi solo in italiano (come nelle versioni precedenti); il tema non contiene ancora le stringhe.
6. L'inventario resta dimostrativo e deterministico; nessun pagamento, prenotazione o dato reale. Nessuna pubblicazione su GitHub Pages è stata fatta o richiesta in questo lavoro.
