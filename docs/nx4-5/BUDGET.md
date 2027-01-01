# NX-4.5 · Budget dei tre profili (fissato prima della grafica, 1/1/2027)

Un solo programma, tre profili interni. Una tecnica entra solo se sta nel budget del profilo in cui viene usata; **Lite e Balanced si misurano a ogni passo**, non alla fine.

| | Lite | Balanced | Ultra |
|---|---|---|---|
| A chi è destinato | telefoni economici, grafica del processore | telefoni medi e buoni, tablet | computer |
| Fluidità durante il movimento | 30 fotogrammi stabili | 45–60 | 60 |
| Dati scaricati fino allo stadio pronto | ≤ 3,0 MiB | ≤ 3,0 MiB | ≤ 4,0 MiB |
| Memoria texture stimata | ≤ 60 MB | ≤ 75 MB | ≤ 165 MB (C: 180) |
| Triangoli, panorama | ≤ 450 mila | ≤ 720 mila | ≤ 1,05 milioni |
| Triangoli, da un posto | ≤ 250 mila | ≤ 400 mila | ≤ 650 mila |
| Chiamate di disegno, panorama | ≤ 60 | ≤ 70 | ≤ 85 |

## Parte riservata ai palazzi vicini (dentro i totali)

| | Lite | Balanced | Ultra |
|---|---|---|---|
| Dati in più | ≤ 120 KB | ≤ 200 KB | ≤ 600 KB |
| Texture in più | ≤ 4 MB | ≤ 8 MB | ≤ 20 MB |
| Triangoli in più | 0 | ≤ 15 mila | ≤ 40 mila |
| Tempo in più per fotogramma, panorama | ≤ 5 % | ≤ 5 % | ≤ 8 % |

Ciò che si aggiunge ai palazzi va tolto da elementi che non si vedono: nessun profilo può pesare più della NX-4.3.1 nel complesso.

## Ordine delle rinunce quando il dispositivo rallenta
1. ciò che non si vede; 2. città lontana; 3. vegetazione lontana; 4. texture ambientali; 5. risoluzione durante il movimento. Lo stadio non cambia mai aspetto.

I numeri su questo Mac confrontano le versioni tra loro: **non certificano alcun telefono**.

## Checkpoint D2 (commit 0471c72, 1 gennaio 2027)

MacBook Air M1 a corrente, un browser alla volta. Balanced e Lite sono emulati: nessun telefono vero misurato.

| | Obiettivo | D1 | D2 |
|---|---|---|---|
| Dati per partire, telefono | 3,0 MiB | 3,3 | 2,7 |
| Dati per partire, Ultra | 4,0 MiB | 4,1 | 4,0 |
| Immagini in memoria Lite / Balanced / Ultra | 60 / 75 / 165 MB | 74 / 74 / 192 | 60,4 / 60,4 / 164,6 |
| Triangoli dal posto Lite / Balanced / Ultra | 250 / 400 / 650 mila | 650 / 812 / 1069 | 452 / 526 / 705 |
| Triangoli fuori Lite | 450 mila | 556 | 556 |
| Chiamate di disegno, interno Lite / Ultra | 60 / 85 | 123 / 114 | 123 / 114 |

Città nascosta dai posti: griglia misurata da 2331 posti. Verifica su 300 controlli di altri posti e profili, 900 viste: al massimo 19 punti diversi su 518.400.
Scartato: togliere dallo stadio i triangoli mai visti (solo 13% in meno, non vale la complessità).

## Candidata RC (commit fd76119, 1 gennaio 2027)

Stesso Mac, a corrente, mediana di tre prove. Finestra verticale 390 × 844 per Lite e Balanced, 1440 × 810 per Ultra. Nessun telefono vero misurato.

| | Obiettivo | D | RC |
|---|---|---|---|
| Triangoli dal posto Lite / Balanced / Ultra | 250 / 400 / 650 mila | 452 / 526 / 705 | 159 / 177 / 401 |
| Chiamate dal posto Lite / Balanced / Ultra | circa 60 in Lite | 66 / 68 / 136 | 29 / 29 / 43 |
| Chiamate interno Lite / Balanced / Ultra | circa 60 in Lite | 123 / 125 / 114 | 46 / 48 / 55 |
| Dati per partire, telefono | 3 MiB | 2,63 | 2,69 |
| Immagini in memoria Lite / Ultra | 60 / 165 MB | 60,4 / 164,6 | 60,7 / 166,0 |
| Triangoli fuori Lite | 450 mila | 556 | 556 |

Il posto di riferimento non vede la città. I posti che la vedono (circa 3 su 10) costano di più. In orizzontale il posto di riferimento in Lite sale a 307 mila triangoli e 47 chiamate.
Compromesso accettato: fuori in Lite restano 556 mila triangoli, perché scendere toglierebbe alberi e dettaglio ai palazzi appena approvati.
