# NX-4.1: preloader, 4G, interruzione e ripresa verticale

30 dicembre 2026. Pubblicata la sera stessa su richiesta del committente: [PUBBLICAZIONE.md](PUBBLICAZIONE.md). Crediti AI spesi: 0. File scaricati: 0.

Pagina di confronto: http://127.0.0.1:5495/

## Correzione ai dati di prima

I tempi su 4G e 3G del rapporto precedente erano **troppo buoni**. Il rallentamento simulato dal browser non toccava alcuni file grossi, scaricati a parte. Anche il peso dichiarato, 3,45 MB, era sbagliato: erano 5,55 MB. Di conseguenza **su 4G il film non partiva mai**.

Ora la rete è rallentata nel server, per tutti i file. Vecchia e nuova versione sono state misurate allo stesso modo.

## Prima visita, memoria vuota

Prima → adesso.

| | Computer, rete veloce | Computer, 4G | Computer, 3G | Telefono*, veloce | Telefono*, 4G | Telefono*, 3G |
|---|---|---|---|---|---|---|
| Si vede la foto | 0,05 → 0,03 s | 0,7 → 0,6 s | 2,8 → 2,6 s | 0,05 → 0,04 s | 0,5 → 0,5 s | 1,6 → 1,4 s |
| Il 3D è pronto | 1,0 → 0,8 s | **6,9 → 4,0 s** | 33,6 → 18,8 s | 0,8 → 0,7 s | **5,6 → 3,5 s** | 26,5 → 16,0 s |
| Parte il film | 1,2 → 0,8 s | **mai → 4,0 s** | mai → mai | 1,0 → 0,7 s | **mai → 3,5 s** | mai → mai |
| Il negozio arriva da solo, senza film | – | 4,6 s → non serve | 4,6 → 3,1 s | – | 4,6 s → non serve | 4,6 → 3,6 s |
| Peso | 5,55 → 3,33 MB | | | 4,53 → 2,82 MB | | |

\* Schermo di telefono imitato da questo Mac. 4G: 9 Mbit/s, 60 ms. 3G: 1,6 Mbit/s, 150 ms. Mediana di 2 o 3 visite.

Chi preme subito «Scegli i biglietti» aspetta quanto prima: su 3G 3,0 s contro 2,95 (tre prove alternate).

Cosa è cambiato:

- luce precalcolata compressa, identica byte per byte: da 1.062 a 607 KB;
- la luce dell'altra metà della giornata arriva solo se richiesta;
- la vegetazione a piena definizione, 785 KB su computer, arriva dopo il film, a camera ferma;
- maschera del terreno da 352 a 104 KB;
- i file del 3D partono tutti insieme, subito dopo foto e negozio: prima si aspettavano in fila;
- su rete lenta si capisce dai primi file che il 3D tarderà, e il negozio arriva subito.

## Tre preloader

La richiesta precedente sui tre preloader non si trova né in questa conversazione né nelle altre del progetto: queste sono proposte nostre, dentro le regole già date.

| | Cosa si vede | Peso | Giudizio |
|---|---|---|---|
| A · Insegna | l'insegna si accende lettera per lettera, resta accesa nel 3D e si spegne durante il film; di notte la luce ripassa | 6–31 KB | scenografico, resta provabile |
| B · Filo di luce | una linea sul profilo vero della copertura, lunga quanto è arrivato davvero | 0 | il più informativo, il più vicino a una barra |
| **C · Ripresa** | la foto si avvicina e il film parte da quel punto esatto | 0 | **scelto dal committente il 30/12/2026, attivo**: il più discreto, su rete lenta può sembrare fermo |

Si provano con `?loader=a`, `b`, `c`. Tutti a 60 fotogrammi al secondo durante il caricamento, senza attese aggiunte. Con «movimento ridotto» non compaiono.

## Interruzione

Tocco, trascinamento, rotella o Esc fermano il film nello stesso istante. Lo stesso gesto gira già lo stadio. Il negozio è visibile in circa 170 ms. Il tocco che ferma non sceglie una tribuna. Vale anche sulla fotografia, prima del 3D.

## Attese tolte

200 ms prima del film, 300 ms fermi all'inizio, 90 ms simulati sulla disponibilità, 500 ms dopo un cambio posto, 320 ms in «Rivedi intro», 4,5 s fissi su rete lenta. Restano solo le durate delle animazioni.

## Ripresa verticale

L'insegna riempie circa il 90 % della larghezza. La camera la segue, passa sopra la copertura, scopre il campo, legge TARANTO per intero e arretra fino alla camera principale. Rotazione massima 56 gradi al secondo, nessun passaggio dentro le strutture.

Foto e 3D del telefono ora mostrano lo stesso dettaglio del rivestimento: scarto medio da 1,1 a 1,6 su 255, scarto di posizione entro un punto dello schermo.

## 60 fotogrammi al secondo, Mac in carica

Tre luci, tre visite ciascuna, tutto il film compreso l'ingresso del negozio: **5.417 intervalli, 2 fuori ritmo**. 99 % entro 16,8 ms, sia con lo schermo del computer sia con quello del telefono. È un Mac M1: non dice nulla di un iPhone.

## Verifiche

- **326 controlli su 326 nel browser**, 19 gruppi. Due sono visite intere, su computer e telefono imitato: primo caricamento su 4G, film interrotto trascinando lo stadio, scelta, vista, ricarica, conferma dimostrativa.
- **354 test automatici superati**, nessuno fallito, 3 saltati come prima.
- Oggetti sospesi: 0 in 214 viste su computer e 214 su telefono.
- Viste dai posti identiche alla versione precedente, tre luci, differenza 0. Dall'alto cambiano solo i bordi del terreno, in media 0,2 su 255.
- NX-4 pubblicata: risponde, nessun file toccato.

## Aperto

- Prova su un iPhone vero.
- Su 3G il film non parte: il 3D arriva dopo 16–19 secondi e nel frattempo si compra dalla pianta.
- Autorizzazioni per nome e stemma; aspetto e lato dell'insegna.
