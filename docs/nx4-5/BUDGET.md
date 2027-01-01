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
