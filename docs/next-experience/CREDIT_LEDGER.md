# Registro crediti — Iacovone Next Experience

Regole: una riga per generazione; nessuna riga passa a `EXECUTED` senza (1) privacy confermata dal proprietario, (2) preventivo fresco, (3) approvazione esplicita della singola riga. I crediti reali si leggono con `get_account` prima e dopo. Gli asset generati si salvano in `outputs/next-experience/assets/` con questa riga come provenienza. Nessuna reference privata, nessuno stemma.

Budget: Free 90 crediti (saldo 2026-12-13: 90,00). Tetto di spesa pianificata 33,3; riserva minima 30 prima di valutare lo Starter. Starter ($19,99/360 crediti) solo se i gate della sezione sotto scattano e il proprietario approva.

| ID | Stato | Strumento / modello | Scopo (asset finale) | Prompt (sintesi, generico) | Preventivo | Costo reale | Risultato | Riutilizzabilità | Saldo dopo | Approvato da / data |
|---|---|---|---|---|---|---|---|---|---|---|
| G1 | PLANNED | create_image · Seedream 5 Lite 2K, 2:1 | Panorama notturno (cielo+bagliore) per lo sfondo | notte serena, orizzonte urbano lontano, tono blu-viola, nessun testo | 1,75 | — | — | Alta: sfondo di tutte le viste; formato 2:1 | — | — |
| G2 | PLANNED | create_image · Seedream 5 Lite 2K, 1:1 | Texture asfalto/parcheggio dall'alto, ripetibile | asfalto asciutto visto dall'alto, segni stradali sbiaditi, uniforme | 1,75 | — | — | Alta: parcheggi e viali | — | — |
| G3 | PLANNED | create_image · Seedream 5 Lite 2K, 1:1 | Texture cemento/acciaio ripetibile | cemento prefabbricato leggermente sporco, giunti, uniforme | 1,75 | — | — | Alta: gradinate, passerelle | — | — |
| G4 | PLANNED | create_3d_model · Tripo H3.1, prop 3K tri | Auto a basso numero di poligoni per parcheggi istanziati | utilitaria generica a 4 porte, colore neutro, senza marchi | 13,34 | — | — | Alta se la geometria regge: ×N istanze, tinte per istanza | — | — |
| G5 | PLANNED | create_image · GPT Image 2.6 (flare/sunburst), sfondo trasparente | Sagome di tifosi per i posti occupati | sagome frontali di spettatori seduti, colori sobri, trasparente | 4,5–9 | — | — | Media: sprite o texture atlas | — | — |
| R1–R2 | RESERVE | stessi strumenti | Ripetizioni se un asset non è utilizzabile | — | ≤ 20 | — | — | — | — | — |

Totale pianificato G1–G5: G1–G3 = 5,25 + G4 = 13,34 + G5 = 4,5–9 ⇒ **≈ 23–28 crediti**; con una ripetizione di G1–G3 (+5,25) **≤ 33**. I prezzi sono preventivi di 2026-12-13 su prompt analoghi (non ancora per i prompt finali).

## Gate per valutare lo Starter (tutti da approvare dal proprietario)
1. Riserva scesa sotto 15 crediti **e** almeno un asset G1–G5 ancora non utilizzabile; oppure
2. Serve un asset non preventivabile con la riserva (es. un secondo prop 3D HD), con costo già quotato.
Senza gate: nessun abbonamento. Nessun uso del website builder (addebito a consumo senza prezzo anticipato).


## Valutazione di necessità al checkpoint NX (2026-12-13) — nessun credito speso, saldo 90,00

Esito: **nessuna generazione è indispensabile per il primo checkpoint** (grafica notturna, selezione e prestazioni dipendono da dati, shader e geometria, non da texture AI). Righe ancora PLANNED restano senza approvazione, senza conferma privacy e senza preventivo fresco; nessun acquisto/abbonamento.

| ID | Decisione | Obiettivo | Modello AI · costo preventivato | Alternativa gratuita | Miglioramento atteso | Formato export | Costo di integrazione | Riutilizzabilità |
|---|---|---|---|---|---|---|---|---|
| G1 panorama notte | **Non necessaria**: la cupola procedurale (gradiente + stelle) regge a colpo d'occhio e non costa un byte di payload | Sfondo | Seedream 5 Lite · 1,75 | Shader procedurale (già fatto) | Basso | JPG/WebP 2K, +150–300 KB | Basso | Alta |
| G2 asfalto | **Opzionale, bassa priorità**: l'urbano è oggi colore piatto; una texture tileable darebbe realismo solo nelle viste basse | Parcheggi/viali | Seedream 5 Lite · 1,75 | Rumore procedurale in shader / texture da Blender (gratis) | Medio sul vicino, nullo sul panorama | PNG/WebP 1K tileable (≈100 KB) | Basso (UV planari) | Alta |
| G3 cemento | **Opzionale**: gradinate e passerelle sono già leggibili; vale solo con foto di riferimento dei giunti | Gradinate | Seedream 5 Lite · 1,75 | Blender (bake da noise) | Basso–medio | WebP 1K tileable | Basso | Alta |
| G4 auto | **Scartata**: un'auto low-poly si modella gratis in Blender e va istanziata (1 draw) | Parcheggi | Tripo H3.1 · 13,34 | Blender, 300–600 tri | Medio ma costoso rispetto all'alternativa | GLB Meshopt | Medio (cleanup) | Alta |
| G5 sagome tifosi | **Rinviata**: miglior rapporto qualità/costo è un atlante procedurale/dipinto in Blender; da rivalutare dopo il QA visivo | Posti occupati | GPT Image 2.6 · 4,5–9 | Atlante sagome disegnato a mano / procedurale | Alto percepito (vita nello stadio) | PNG atlante 1K, ≈60 KB | Medio (shader dei posti già pronto: attributo per istanza) | Media |

Quando ripensarci: solo dopo la revisione visiva indipendente, se il giudizio sul vicino (viste a livello posto, parcheggi) resta PARTIAL/FAIL per mancanza di dettaglio e l'alternativa gratuita non basta. Serviranno comunque: conferma privacy, preventivo fresco (scade in 30 min), approvazione riga per riga.


## NX-2 (2026-12-17) — valutazione mirata: al massimo tre generazioni, nessun credito speso, saldo 90,00

Limiti grafici **osservati** nella versione NX-2 (screenshot `nx6/`, `nx8/`) e se un asset generato li risolverebbe. Nessuna reference privata verrà caricata: i prompt sono generici e scritti da zero. Il server DevAssistant richiede di nuovo l'autenticazione (non serve ora): prima di qualunque generazione servono privacy confermata, **preventivo fresco** (i prezzi sotto sono quelli del 2026-12-13) e approvazione della singola riga.

| # | Limite visibile | Generazione proposta | Modello · costo preventivato | Risultato atteso | Integrazione | Alternativa gratuita (già possibile) | Giudizio |
|---|---|---|---|---|---|---|---|
| **N1** (ex G3, riformulata) | Facciata e tetto: dall'hero il rivestimento è liscio, mancano pannelli, giunti e striature; il look A usa la texture R3 | **Set rivestimento metallico**: una texture ripetibile 2K di pannelli in alluminio satinato con giunti a vista (solo albedo; normale e rugosità si derivano **gratis** da luminanza con uno script) | Seedream 5 Lite 2K 1:1 · **1,75** (+1,75 riserva per una ripetizione) | Alto sulla viste hero e di facciata (il punto che più separa il modello dalle foto di notte) | Script → normale/rugosità, WebP 1K (~250 KB), sostituisce `map/normalMap` di `FACADE_V10_skin` e `ROOF_V10_membrane` in Blender (UV in metri, già pronti) | Pannelli procedurali in Blender (nodo Brick/Wave + noise, bake) — gratis, ~mezza giornata | **La più utile**; da fare solo se il procedurale non convince le foto |
| **N2** (ex G5, riformulata) | I posti occupati sono seggiolini scuri vuoti: la tribuna sembra senza pubblico, anche nelle viste dal posto | **Atlante di sagome di spettatori** seduti (6–8 pose, colori sobri, sfondo trasparente) da usare come sprite instanziati sui soli posti occupati | GPT Image 2.6 · **4,5–9** | Alto come percezione di vita e di “evento”; costo di geometria ≈ 0 (billboard) | Atlante WebP RGBA 1K, 1 draw call instanziato per tier, solo vicino alla camera (LOD) | Atlante disegnato a mano / procedurale con Canvas (silhouette a 3 forme + tinte) | **Alta resa percepita**; rinviare finché il procedurale non è provato e giudicato insufficiente |
| **N3** (ex G2) | Parcheggi e viali: colore piatto, visibile nelle viste basse e nel hero a grande schermo | Asfalto/parcheggio dall'alto, ripetibile, con segni sbiaditi | Seedream 5 Lite 2K 1:1 · **1,75** | Medio, solo contesto urbano | WebP 1K tileable su `URB_asphalt`/`URB_parking` | Rumore procedurale in shader o bake da noise in Blender | **Bassa priorità** |

Totale massimo se tutte e tre venissero approvate: **8,0–12,5 crediti** (+ riserva 1,75), cioè ≤ 14, ampiamente dentro il tetto di 33,3 e senza toccare lo Starter. Scartate in questa valutazione: panorama notturno (la cupola procedurale basta), auto 3D (si modella gratis, G4), reference artistiche generate (le foto reali del progetto sono già riferimento migliore e non si caricano).

Regola mantenuta: **0 generazioni, 0 crediti, nessun abbonamento.**
