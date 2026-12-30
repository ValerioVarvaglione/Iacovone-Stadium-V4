# NX-4.1: rapporto

30 dicembre 2026. Versione locale, **non pubblicata**. NX-4 resta online senza modifiche.

> Le tabelle qui sotto descrivono la prima NX-4.1. Ambiente e apertura, aggiunti dopo, sono in [AVVIO_E_AMBIENTE.md](AVVIO_E_AMBIENTE.md). Preloader, 4G, interruzione e prova completa: [PRELOADER_E_4G.md](PRELOADER_E_4G.md).

## Come provarla

Dalla cartella `outputs/iacovone-viewer`:

    npm run build:nx4
    node scripts/nx4/confronto.mjs

- Confronto: http://127.0.0.1:5495/
- Telefono, sulla stessa rete Wi-Fi: l'indirizzo compare in fondo alla pagina di confronto.

## Cosa è cambiato

| Prima (NX-4) | Ora |
|---|---|
| Aprendo una tribuna si accendevano tutti i posti | Tribuna, anello, blocco: aree intere sopra i sedili, col numero disegnato sugli spalti. I posti si accendono solo nel blocco scelto |
| Pannello sempre aperto | Tre modi: Acquista, Esplora (pannello chiuso), Cinema (solo stadio) |
| Prezzo senza commissioni fino al riepilogo | Prezzo finale ovunque, e limite di spesa sul prezzo finale a persona |
| «Posti liberi» senza distinguere | Liberi e coppie davvero vicine, contati separatamente |
| Pannello del telefono a due altezze | Pannello che si trascina, alto quanto serve |
| Titoli pesanti, molti riquadri | Quattro caratteri a confronto, righe sottili al posto dei riquadri |

Dentro il blocco i posti non acquistabili diventano neutri: l'unico colore forte è ciò che si può comprare. I posti fisici senza identificativo certo si vedono come «non in vendita».

## Le due proposte

**C1 Premium Guided.** Pannello chiaro con passi, elenchi e prezzi accanto allo stadio.
Vantaggi: si capisce subito, ogni scelta si può fare anche dall'elenco, prezzi sempre confrontabili. Limite: su computer il pannello occupa il 30 % della larghezza finché non lo si chiude.

**C2 Premium Immersive.** Una barra scura con una frase e un'azione; il resto è stadio.
Vantaggi: grande impatto, lo stadio occupa tutto lo schermo. Limiti: chi non pensa di toccare lo stadio deve trovare il pulsante dell'elenco; confrontare i prezzi dei blocchi richiede un tocco in più.

**Consiglio: C1 come versione pubblica, con il carattere Archivo Condensed (T1).** È la più adatta a chi compra una volta l'anno, e con Esplora e Cinema offre comunque lo stadio a tutto schermo. C2 resta selezionabile, utile per presentazioni e schermi grandi.

## Prestazioni

Mac con M1, stesso script, una versione alla volta, dopo la compilazione.

| Computer | NX-4 | C1 | C2 |
|---|---|---|---|
| Interfaccia pronta, primo avvio | 116 ms | 146 ms | 140 ms |
| Stadio pronto, primo avvio | 2,85 s | 2,92 s | 2,90 s |
| Stadio pronto, avvii seguenti | 0,65 s | 0,64 s | 0,64 s |
| Scaricamento | 3,97 MB | 3,85 MB | 3,85 MB |
| Disegno, 95 % dei fotogrammi, vista peggiore | 12,9 ms | 13,4 ms | 12,9 ms |
| Disegno, 99 % dei fotogrammi, vista peggiore | 13,5 ms | 17,2 ms | 15,9 ms |
| Texture di giorno | 170,6 MB | 138,1 MB | 138,1 MB |
| Texture al tramonto | 203,5 MB | 135,1 MB | 135,1 MB |
| Texture di notte | 203,5 MB | 135,6 MB | 135,6 MB |
| Chiamate di disegno, massimo | 102 | 122 | 120 |

- **Obiettivo computer (16,7 ms) rispettato** in tutte le viste e le luci.
- Il fotogramma più raro (99 %) è un po' più lento di NX-4: 17,2 ms nella vista peggiore di C1. Durante gli spostamenti veri il ritmo resta a 60 al secondo, con un solo fotogramma saltato su 680.
- **Texture: un terzo in meno** al tramonto e di notte, un quinto in meno di giorno. In memoria resta una sola luce per volta; il primo passaggio a un'altra luce la scarica.
- Aprire il pannello, cambiare area, scegliere un posto: risposta entro 32 ms, nessun blocco. NX-4 ne aveva tre da 50 ms scegliendo un posto.
- Dopo 92 giri completi di uso continuo: memoria e risorse stabili.
- Costano qualcosa le superfici delle aree e il pannello: fino a 20 chiamate di disegno e 30 ms in più all'avvio. Non si percepiscono.
- Resta il blocco di circa 620 ms durante il primo avvio, uguale a NX-4: è la preparazione della grafica.

**Telefono vero: non misurato.** I dati «telefono» della pagina di confronto vengono da questo Mac. Serve la prova sull'iPhone 11.

## Verifiche

- **213 controlli su 213 nel browser**: percorsi completi toccando lo stadio, tre modi in quattro punti, trascinamento, rotazione, ritorno da un'altra app, dieci misure di schermo da 320 px al tablet, contrasto, tastiera, rete lenta, assenza di 3D, perdita della grafica, posti venduti ad altri.
- **346 test automatici superati**, 3 saltati come in NX-4.
- **Stadio identico a NX-4**: 18 immagini con la stessa camera, tre luci; nessuna differenza visibile (`bench/stessa-immagine.json`).
- Inventario invariato: 15.512 posti, 354 senza posizione certa mai venduti, 717 coppie separate mai proposte come vicine.
- Due posti vicini fino al riepilogo: **3 tocchi, 0,7 s di attesa della pagina**. L'obiettivo dei 30 secondi è plausibile ma va confermato con persone vere.

## Limiti dichiarati

- Su un telefono in verticale una tribuna lunga resta una striscia sottile: i blocchi si toccano, con tolleranza, ma l'elenco è più comodo.
- Safari su iPhone di norma non concede lo schermo intero alle pagine: lì Cinema nasconde l'interfaccia ma la barra di Safari resta.
- La tastiera virtuale non entra in gioco: non c'è nessun campo di testo.
- I posti accessibili hanno una posizione dimostrativa: nessun documento dice dove siano davvero.
- I numeri dei blocchi sono nostri, non quelli ufficiali.
- Mancano prove con un lettore di schermo reale.
- Nessuno stemma ufficiale: manca l'autorizzazione. Il tema Taranto usa solo i colori, ed è tolto dalla versione pubblica (`NX_PUBLIC=1`).

Nessun credito AI consumato.
