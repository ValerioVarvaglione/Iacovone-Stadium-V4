# Iacovone Next Experience — ricognizione tecnica ed economica

Data: 2026-12-13. Baseline: V10 R3 (`v10-r3-preview` → `e0ba197`, Pages `pages-v10-r3` → `678bfb5`). Nessun credito speso, nessuna generazione confermata, nessuna reference privata caricata, modello e sito invariati.
Classi di evidenza: **VERIFICATO** (tool/preventivo/pagina ufficiale letti oggi), **INFERENZA**, **IGNOTO**.

## 1. DevAssistant — stato verificato
- MCP `devassistant` registrato (`claude mcp add … --scope user`), OAuth completato dal proprietario, tool disponibili e funzionanti (VERIFICATO).
- Workspace «Valerio Varvaglione's Workspace»: piano **Free**, **90 crediti** una tantum, 1 generazione alla volta, nessun asset, nessun job. Free: render video 720p con filigrana (non risulta per immagini/3D: da verificare alla prima generazione), upload max 10 MB, nessun pacchetto crediti acquistabile senza piano a pagamento.
- Piani (pagina prezzi + docs): Starter $19,99/mese 360 crediti (4 gen. in parallelo); Pro $49,99/mese 1.050 (10); Agency $99,99/mese da 2.250 a 18.000 (20, −10 % sui crediti Studio). Crediti mensili non cumulabili, acquistati non scadono. Rinnovo automatico. Listino dentro al workspace: **non verificabile via MCP** (`get_account` espone solo piano/saldo, e l'app web richiede il tuo login); fanno fede la pagina prezzi pubblica e la guida «Plans and credits».
- Costo per credito: Starter $0,0555 · Pro $0,0476 · Agency $0,0444 ($0,0400 con lo sconto 10 %).
- Modelli 3D: **Tripo H3.1** (HD texture), **Hunyuan 3D 3.1 Pro** (1–4 viste), **Meshy 7.1** (quad, rig). Output **GLB** con PBR; da testo o da 1–4 immagini; il retro dell'oggetto è «indovinato». Editor: «nuovo look» (texture da testo/immagine) a pagamento, salvataggio copia gratuito. Upload di GLB esterni fino a 100 MB. Importazione in Blender/Three.js: via GLB (nessun plugin necessario); tool `run_code` (Python/Node/ffmpeg, no rete) a pagamento (≈0,2 crediti/min).
- Immagini: 26 modelli (Nano Banana Pro/2.1, GPT Image 2.6, Seedream 5, FLUX 3, Z-Image Turbo, …). Non producono mappe PBR (normal/roughness) né texture sicuramente tileable.

## 2. Preventivi reali (cost card, NON confermati) — 2026-12-13
| Operazione | Crediti | ≈ $ (Pro) |
|---|---|---|
| Tripo H3.1, testo→3D, 40K tri, PBR | 13,34 | 0,64 |
| Tripo H3.1, 25K tri, PBR **HD** | 20,01 | 0,95 |
| Tripo H3.1, 3K tri, solo colore | 13,34 (prezzo fisso, scalare i poligoni non risparmia) | 0,64 |
| Hunyuan 3.1 Pro, 40K tri, PBR | 45,02 | 2,14 |
| Meshy 7.1, 3K tri, colore | 80,04 | 3,81 |
| Immagine Z-Image Turbo 1K | 0,25 | 0,01 |
| Immagine Seedream 5 Lite 2K | 1,75 | 0,08 |
| Immagine Nano Banana 2 16:9 1K | 4 | 0,19 |
| Immagine GPT Image 2.6 Sunburst 2K | 4,5 | 0,21 |
| Immagine Nano Banana Pro 1K | 7,5 | 0,36 |
| Immagine FLUX 3 2K | 12 | 0,57 |
Non preventivati: image→3D (richiede un file in My Assets), nuovo look, video, site builder (addebito a consuntivo, nessun prezzo anticipato).
Conclusione economica: i crediti **non** sono il collo di bottiglia. 90 crediti ≈ 6 prop 3D oppure ≈ 50 immagini 2K. Il vero costo è il lavoro di integrazione.

## 3. Privacy e diritti (da chiudere PRIMA di generare)
- Privacy policy (VERIFICATO): immagini e video creati **da solo prompt di testo** in Studio dal 2026-11-08 possono essere mostrati pubblicamente agli altri utenti (senza prompt/nome/workspace). Si disattiva per file o per l'intero workspace in «Privacy & data» (solo web). Il 3D non è citato. Nessun addestramento di modelli di terzi sui contenuti del cliente (dichiarazione della policy).
- **Non verificabile da me**: lo stato dell'impostazione (nessun tool MCP la espone; il browser integrato non è loggato). **Gate: il proprietario la imposta su «non condividere» per tutto il workspace e lo conferma.**
- Termini: il cliente conserva la proprietà dei contenuti; nessuna garanzia di unicità/protezione/non violazione; il cliente verifica prima di distribuire; template/marketplace non rivendibili né estraibili. Nessuna clausola specifica sul piano Free trovata → serve revisione prima di un uso commerciale.
- Regole nostre: prompt generici (niente stemma/marchi/persone reali), nessuna reference privata, nessuna dipendenza runtime: gli asset esportati vivono nel repository, la build resta statica su GitHub Pages.

## 4. DevAssistant vs Higgsfield (connettore già presente)
- Higgsfield: account **separato**, saldo **0 crediti**, piano free. Piani: Plus €49/mese (1.000 crediti; €29/mese con fatturazione annuale), Ultra €129/mese (3.000; primo mese €89; €59/mese annuale). Esiste una prova 3 giorni che richiede carta e si rinnova da sola: **da non attivare**. Promozioni «unlimited» in scadenza il 2026-12-14: nessuna urgenza reale per noi.
- Modelli 3D Higgsfield: Rodin Gen-2/2.5 (anche quad, fino a 2M tri), Hunyuan 3D v3/3.1, Tripo H3.1/P2, Meshy 6, SAM 3D; **nessuno strumento di preventivo per il 3D** → costo non verificabile senza generare. Immagini: stima GPT Image 2.6 = 1 credito (parametri di default, non confrontabile 1:1 con 4,5 crediti a 2K).
- Condividono modelli? **Sì, a monte** (stessi fornitori: Tripo H3.1, Hunyuan 3.1, Meshy, Nano Banana, GPT Image 2.6, Seedream, FLUX, Kling, Seedance, Wan). Stessa infrastruttura/proprietà? **IGNOTO**: nessuna menzione di Higgsfield in termini/privacy/prezzi di DevAssistant, account, saldi, fatturazione e schemi dei tool distinti. Categoria molto simile (MCP con immagini/video/audio/3D/siti, programma referral).
- Più conveniente per noi: **DevAssistant ora** (90 crediti reali, preventivi 3D verificabili, GLB PBR, nessuna carta). Higgsfield solo come confronto futuro, e solo se i costi 3D diventano misurabili.

## 5. Il benchmark e il creator
- Video «The future of ticketing», @Jerrythewebdev, pubblicato 2026-12-10, 17 s, ≈24 mila visualizzazioni. Descrizione: «Built on devassistant.io - template available there as well» (VERIFICATO). Il canale si presenta come «Creating with DevAssistant's AI Studio»; DevAssistant ha un programma referral da $500 → contesto promozionale probabile (INFERENZA).
- Mostra (2 fotogrammi visti, schermo di un portatile): stadio **fittizio e stilizzato**, notturno, emissivo/bloom, insegne «City / First Division», orbita fluida fino ai blocchi di posti. Non è un locale reale né fotorealistico.
- Spiegazioni pubbliche del processo: **nessuna trovata** (2 ricerche web). Il template è nella libreria DevAssistant, non consultabile senza accesso al sito. INFERENZA: scena web (classe Three.js) assemblata dall'agente del site builder con geometria procedurale; la qualità percepita viene da art direction, luce notturna, post-processing e camera, non da mesh generate dall'AI.
- Riprodurre il suo metodo ci legherebbe a hosting/builder di terzi (vietato come dipendenza runtime): solo come studio di riferimento.

## 6. I tre approcci
| | **A. Asset AI nel modello esistente** | **B. Nuovo strato grafico/UX su geometria e logica verificate** | **C. Metodo del creator** |
|---|---|---|---|
| Fattibilità | Alta per prop/texture; nulla per architettura | Alta, lavoro ingegneristico | Parziale: processo interno ignoto |
| Costo crediti | 0–$50 (Free + eventuale Starter 1 mese) | < $20 di crediti (solo concept, texture, sfondi) | Ignoto (builder a consuntivo) |
| Costo lavoro | Basso-medio | **Alto** (giorni) | Medio, ma poco riusabile |
| Vantaggi | Rischio minimo, preserva tutto | Tetto qualitativo più alto; UX diretta sui seggiolini; ottimizzazione mobile | Chiarisce cosa fa colpo nel benchmark |
| Svantaggi/limiti | GLB singoli ~25–40K tri, stile/scala/UV incoerenti, retro inventato, licenze incerte, texture non PBR complete | Richiede nuovo percorso di rendering e test | Stadio fittizio; dipendenza dal builder |
| Qualità raggiungibile | Miglioramento marginale (contorno/arredi) | Alta, comparabile al benchmark come impatto; non «fotorealismo» | Quella del benchmark, ma non Iacovone |
**Raccomandazione:** B come strada principale, A solo mirato (sfondi, texture, 1–2 prop) e C come studio a costo zero se il proprietario apre il template dal suo account. Il salto non verrà dagli asset AI ma da luce, post-processing, camera e UX.

## 7. Scenari economici (sul costo reale)
- **Starter $19,99** (360 crediti): ≈10 prop Tripo (133) + 100 immagini Seedream 2K (175) + riserva. Sufficiente per A.
- **Pro $49,99** (1.050 crediti): ≈30 prop + 250 immagini + riserva 200; copre A e le texture di B. Mensile, senza vincolo annuale.
- **Agency $99,99** (2.250+; −10 %): solo se B/C richiedessero molto video/3D; non giustificato oggi.
**Piano consigliato:** nessun abbonamento ora. Esperimento nel Free (90 crediti). Decisione su Starter/Pro solo dopo aver misurato qualità e crediti reali per asset utilizzabile.

## 8. Come usare i 90 crediti (≤ 43 spesi, ≥ 47 di riserva)
Prerequisito: privacy impostata e confermata. Nuovi preventivi (quelli di oggi scadono in 30 min).
1. **Sonda stile (≈9 cr):** 4 × Z-Image Turbo (1) + 2 × Seedream 5 Lite 2K (3,5) + 1 × GPT Image 2.6 2K (4,5): sfondo notturno ultra-wide, texture cemento, riferimenti di art direction. Verifica anche presenza di filigrana e visibilità pubblica.
2. **Pipeline end-to-end (≈33 cr):** 1 prop Tripo std (13,34) + 1 Tripo HD (20,01) di un oggetto generico (es. torre faro, pannello LED), poi glTF-Transform/meshopt, import Three.js, misura peso/draw call/qualità.
3. **Riserva (≈47 cr):** un solo confronto Hunyuan (45,02) *solo* se Tripo delude; altrimenti non spesa.
Non si genera nulla di Iacovone reale, nessun logo, nessuna persona.

## 9. Nuova UX/UI (ambiente sperimentale, invariata la versione pubblica)
- **Flusso unico**: Esplora → zoom progressivo → settore → seggiolini, senza passi obbligatori; i seggiolini diventano selezionabili sotto una soglia di distanza (LOD: puntini/impostori da lontano, istanze reali da vicino).
- **Picking**: `InstancedMesh` con ID per istanza; picking GPU a colore-ID in una piccola regione, con griglia spaziale per settore come fallback CPU. Contorni/hover via attributo colore per istanza.
- **Navigazione spaziale e gesture mobile**: un dito orbita, due dita pan/zoom, doppio tap zoom sul gruppo, tap seleziona, pressione lunga = anteprima vista; transizioni camera interrompibili da qualsiasi input (riuso di `director.js`).
- **Bottom sheet minimale** a 3 stati (peek con conteggio, prezzo e azione; metà; pieno), mappa sempre visibile.
- **Selezione multipla**: tap cumulativo, lazo a schermo, suggerimento «N posti vicini».
- **Visuale dal posto fedele**: posizione reale dell'occhio; nelle ultime due file mostrare «vista parzialmente coperta» invece di spostare l'occhio (chiude la criticità R3).
- **Fallback 2D accessibile**: stesso inventario, mappa SVG + elenco tastiera/screen reader, `prefers-reduced-motion`, nessun WebGL2.
- **Mobile-first**: shell < 1,5 MB, GLB a caricamento progressivo, DPR ≤ 1,5–2, target ≥ 30 fps su telefono.

## 10. Primo esperimento da approvare
**«Next Experience — blocco di 400 posti»**, ramo isolato `experiment/next-experience` da `v10-r3-preview`, entrata separata, solo dev/LAN, **nessun deploy**. Un blocco reale (≈400 ID esistenti, coordinate e inventario invariati) con: selezione 3D diretta, zoom progressivo, bottom sheet, multi-selezione, vista dal posto, fallback 2D, stile notturno cinematografico. Metriche: selezione < 100 ms, 100 % di picking corretto a 3 livelli di zoom, ≥ 30 fps su emulazione mobile, tutte le transizioni interrompibili. Crediti: 0 (solo la fase 1–2 del §8 se approvata).

## 11. Non fatto / aperto
Stato privacy da confermare dal proprietario; image→3D non preventivata; costi builder/video non preventivati; costo 3D Higgsfield non verificabile; template del creator non esaminato; test su telefono fisico assenti.
