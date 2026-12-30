# NX-4.1: ambiente e apertura

30 dicembre 2026. Versione locale, **non pubblicata**. NX-4 resta online senza modifiche. Crediti AI spesi: 0.

> **Superato in parte.** Tempi su 4G e 3G, peso del sito, fluidità e ripresa verticale di questa pagina sono sostituiti da [PRELOADER_E_4G.md](PRELOADER_E_4G.md): le misure di rete erano troppo ottimistiche.

Pagina unica di confronto: `node scripts/nx4/confronto.mjs`, poi http://127.0.0.1:5495/

## Ambiente

| | Cos'è | Esito |
|---|---|---|
| A | fotografia di NX-3.4, contesto E2 | solo riferimento locale: licenza Kie.ai non chiara |
| B | orizzonte Blender di prima, con i colori del posto | pubblicabile, meno ricco |
| **C** | Blender con boschi più fitti, pinete, tetti con parapetti e serbatoi, tratturi, terreno rotto da una texture CC0, sole più netto | **scelto** |

C si avvicina ad A senza le sue torri sospese sugli alberi. A resta più naturale nella vegetazione lontana: è una fotografia sintetica, C è un calcolo.

**Generazione a pagamento: non serve ora.** Se voleste provarla, solo Higgsfield ha termini compatibili, con un piano a pagamento. Dettagli in `LICENZE.md`.

## Apertura

1. Subito la foto dello stadio, con «Scegli i biglietti» e «Salta intro».
2. Appena il 3D è pronto, la foto lascia il posto al modello nello stesso punto e parte il film, 5 secondi.
3. L'interfaccia entra a gruppi mentre la camera si assesta.

Se il 3D tarda oltre 4,5 secondi, o 6,5 quando manca poco, arriva il negozio sopra la foto e il film non parte più. Chi preferisce meno movimento vede direttamente la camera principale. Il film non si ripete da solo; «Rivedi intro» resta.

Passaggio dalla foto al 3D, 14 casi: differenza media da 1,0 a 2,5 su 255, luminosità entro 0,5, spostamento da 0 a 2 pixel.

### Tempi, memoria vuota

| | Computer veloce | 4G | 3G | Telefono* veloce | 4G | 3G |
|---|---|---|---|---|---|---|
| Si vede la foto | 0,03 s | 0,5 s | 2,2 s | 0,03 s | 0,3 s | 1,1 s |
| Si può premere «Scegli i biglietti» | 0,1 s | 0,5 s | 2,2 s | 0,1 s | 0,3 s | 1,1 s |
| Parte il film | 1,3 s | 5,4 s | non parte | 0,9 s | 3,2 s | non parte |
| Si gira lo stadio in 3D, col film | 6,4 s | 10,5 s | 19,3 s | 6,0 s | 8,3 s | 14,1 s |

\* Schermo di telefono imitato da questo Mac. 4G: 9 Mbit/s. 3G: 1,6 Mbit/s.

### Fluidità del film

Costo di ogni fotogramma sul Mac M1 (bastano 16,7 ms per 60 al secondo): 99 % entro 13,4 ms su computer, 10,4 ms con lo schermo di telefono. Uno su 903 supera la soglia, di notte.

Il ritmo reale misurato oggi è di 30 al secondo, regolare e senza salti: il Mac era a batteria sotto il 20 % e il browser si dimezza da solo, anche su una pagina ferma e con NX-4. **I 60 al secondo a schermo vanno riconfermati con il Mac in carica.**

### In tempo reale o filmato già pronto

| | Tempo reale (scelto) | Filmato dalla stessa scena |
|---|---|---|
| Peso in più | nessuno | 5,6 MB in AV1, per una sola luce e un solo formato; tutto il sito ne pesava 5,55 (qui era scritto 3,45, per errore), ora 3,33 |
| Formati | si adatta a ogni schermo | uno per ogni composizione |
| Arrivo | la camera finale è già quella vera | serve una giuntura |
| Interruzione | in ogni momento | richiede comunque il 3D pronto |

Il filmato provato esce dal nostro modello a 1920×1080, 60 al secondo, con sfocatura di movimento; non è stato ricalcolato con il motore di Blender.

### Quale luce

**Consiglio A, giorno**, per chi entra dalla pagina iniziale: TARANTO si legge meglio, la prima partita è di giorno e non si scarica una seconda luce. Chi arriva da una partita serale vede già l'apertura notturna, C, che è la più forte. B è bella sulla facciata ma lascia l'interno in ombra.

## Verifiche

- 351 test automatici superati, nessuno fallito, 3 saltati come prima.
- Tutti i gruppi di prove nel browser superati, compresi 33 controlli sull'apertura.
- Oggetti sospesi: 0 in 214 viste su computer e 214 su telefono, film compreso. La prova falsata apposta li trova.
- Stadio e viste dai posti identici a NX-4: 18 immagini, differenza massima 0,001 su 255, a parità di orizzonte.

## Aperto

- Prova su un iPhone vero: tutti i dati «telefono» sono imitati.
- Autorizzazioni per nome e stemma; aspetto e lato dell'insegna.
