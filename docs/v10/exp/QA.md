# V10 RESET — Parere QA indipendente (agente `iacovone-visual-qa-reviewer`, sola lettura)

Trascritto dal Lead senza modifiche di sostanza; l'agente non può scrivere file. **È un parere, non un'approvazione.** Immagini: `docs/v10/exp/compare/` (Three.js, stesse camere, V9 a sinistra); render Blender tenuti separati (`blender__*`). Foto reali usate: 1, 4 e 7 (private, mai copiate nel repo).

| Area | Esito | Sintesi |
|---|---|---|
| 1. Hero / involucro | **PARTIAL** | Ora un unico guscio metallico arrotondato, non più la griglia azzurra di V9; la lettura «a cuscino» è plausibile. Ma il guscio appare come una fascia sottile su un **sottopelle nero/marrone uniforme** (~metà altezza); nelle foto 1 e 4 il rivestimento scende quasi a terra, con sotto solo una base bassa e pilastri. Copertura liscia con sfumatura rosa/crema: nella realtà grigio chiaro con lamiera grecata e giunti visibili. |
| 2. Facciata vs realtà | **FAIL** | Metallo con texture a blocchi rumorosi (aspetto di compressione), senza la trama di pannelli curvi romboidali della foto 7. **Dominante calda/gialla** dovuta alla luce, non al materiale (le foto: alluminio neutro freddo, salvo luce radente di tramonto). Sottopelle color cioccolato piatto. Nella posa `stadium-and-bldg-low` riflessi a incidenza radente: parte alta sbiancata rosa, parte bassa grigio-blu scuro, cesura netta: «plastica cromata». |
| 3. Interno dal posto | **PARTIAL, marginale** | Campo più saturo, striping più deciso, «TARANTO» più leggibile. **Tetto interno troppo scuro** (massa bruna, travature meno leggibili di V9). Seggiolini in primo piano uguali a V9, aspetto plastico. Nessun salto rispetto a V9. |
| 4. Ambiente urbano | **PARTIAL** | L'edificio campione (persiane rosse, attico, impianti) è credibile ed è il progresso più netto. Alberi low-poly da cartone, terreno ocra uniforme, foschia a blocchi, resto della città in stile V9: due linguaggi nel quadro. |

**Render Blender:** `envelope/blender__env-hero-34-sw.png` è sovraesposto con dominante crema e terreno senza texture: non dimostra una qualità superiore, quindi *non* è vero che «Blender è buono e l'export lo rovina».

## Domanda decisiva
Salto **percepibile come cambio di identità** («finalmente è quello stadio»), **non** come fotorealismo commerciale. Rispetto alla realtà in alcuni punti è peggiorato (proporzione del rivestimento, colore, sottopelle).

## Limiti reali, per peso (parere QA)
1. **Geometria:** l'altezza del rivestimento rispetto al podio è sbagliata; la copertura non ha articolazione.
2. **Luce e tonemapping:** dominante calda, contrasto eccessivo dei riflessi radenti, interno scuro.
3. **Materiali:** manca una normal map coerente con i pannelli; la texture metallica ha artefatti.
Le reference sono sufficienti (foto 1, 4, 7 bastano per proporzioni e materiale); non riconducibile a motore o prestazioni.

## Raccomandazione QA
Non fermarsi, ma niente altri ritocchi di materiale. In ordine: **(a)** correggere la sezione dell'involucro misurandola sulle foto 1 e 4; **(b)** luce neutra, meno esposizione, niente dominante; **(c)** materiale a pannelli con normal map vera; **(d)** schiarire il tetto interno. Se dopo (a) e (b) l'hero non regge il confronto affiancato con la foto 1, il limite è la modellazione e conviene fermarsi.

## Lettura del Lead (non è un secondo parere indipendente)
- Concordo sul punto (a): lo stage 19 ha tenuto la **quota di partenza della pelle di V9 (z 12,35 m)** e ha scurito sotto; non ho misurato dalle foto dove il rivestimento reale termina. È l'errore di metodo principale dell'involucro: la pelle va allungata verso il basso e il podio abbassato/ridotto, non solo ingrossata.
- Il difetto della macchia bianca nel GLB combinato (pelle estesa verso l'edificio pilota) era un mio errore di filtro dello stage 19 (scambiava il blocco pilota per struttura dello stadio), corretto prima delle catture finali.
- Il salto più visibile non viene dal «metodo» ma da due scelte: pelle continua + luce/colore. Queste due componenti hanno anche i difetti peggiori (dominante calda, sottopelle).
