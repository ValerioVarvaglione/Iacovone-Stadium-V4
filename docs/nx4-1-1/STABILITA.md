# NX-4.1.1 · Stabilità, compatibilità, consolidamento

Nessuna modifica a geometria, materiali, luci, introduzione, preloader, inventario e prezzi. Diciotto viste (sei per ogni luce) confrontate con NX-4.1 v1.0.1: zero pixel diversi.

## Difetti trovati e corretti

I difetti da 2 a 10 sono stati riprodotti sulla versione online v1.0.1 e poi provati su quella nuova. L'1 viene da una prova con le ultime cifre mosse a caso, l'11 dal motore di Safari sul codice nuovo, il 12 dalla lettura del codice.

| # | Difetto in v1.0.1 | Correzione |
|---|---|---|
| 1 | Sei file dell'anello superiore misurano 137, 150 e 163 posti esatti: con una cifra diversa in fondo a seno o radice un browser poteva contare un posto in meno e spostare i codici. Trovato muovendo a caso le ultime cifre; non osservato in un browser vero | `src/exact.js`: seno, coseno, arcotangente e radice calcolati con sole operazioni uguali ovunque |
| 2 | Pianta 2D su telefono: la griglia non scorreva e finiva sotto il pannello. In un blocco 357 posti su 507 irraggiungibili | la griglia scorre nel suo spazio |
| 3 | Dopo un errore del 3D nessun modo per riprovare | «Riprova il 3D», con il motivo in parole semplici |
| 4 | Grafica persa durante il caricamento: 3D «pronto» ma morto | un solo tentativo alla volta, quello vecchio si annulla |
| 5 | Grafica persa più volte: ripartiva all'infinito | due riavvii in tre minuti, il secondo leggero, poi la pianta |
| 6 | Riavvio anche con il telefono in tasca | aspetta che la pagina torni in vista |
| 7 | Un file che non risponde: caricamento senza fine | dopo 45 s senza un byte si passa alla pianta |
| 8 | Due cadute di rete sullo stesso file bastavano a perdere il 3D | tre nuovi tentativi, più lontani fra loro |
| 9 | Luce cambiata senza rete: pulsante e stadio dicevano cose diverse, al tramonto restava un'immagine ferma | torna la luce vera, si può richiedere |
| 10 | File della luce tagliato accettato in silenzio; shader rifiutato: stadio bucato | controllo del peso e degli shader, poi pianta |
| 11 | Safari e Firefox ricordano come mancante un programma non arrivato, Safari anche riaprendo la pagina | due nuovi tentativi con un indirizzo diverso |
| 12 | `nx4/*` senza versione: pagina e dati di due versioni potevano incontrarsi | cartella con l'impronta del contenuto, `nx4/<impronta>/` |
| 13 | Tramonto chiesto su linea lenta o assente: una copia ferma copriva lo stadio per tutta l'attesa. Trovato da Firefox su GitHub Actions | la copia compare solo quando i file sono arrivati |
| 14 | Scheda grafica bloccata: pianta e «Riprova il 3D» aspettavano il fotogramma successivo. Trovato da Firefox su GitHub Actions | l'interfaccia si aggiorna comunque entro un quinto di secondo |
| 15 | «Copia il rapporto» restava muto se il browser non rispondeva alla richiesta degli appunti. Trovato da Chromium su GitHub Actions | dopo 1,5 s si passa alla copia tradizionale o al testo selezionato |

Carrello, partita e passo non dipendono dal 3D e restano in tutti questi casi.

## Diagnosi: `?diagnostic=1`

Pulsante «Diagnosi» sul bordo destro: versione di pagina, programma e 3D, browser, scheda grafica, tempi di avvio, fluidità a riposo e in movimento, chiamate, triangoli, memoria stimata, errori, recuperi. «Prova la fluidità» fa tre voli, «Copia il rapporto» lo mette negli appunti. Non salva e non invia nulla; senza il parametro il programma non viene nemmeno scaricato.

## Prove permanenti

| Comando (in `outputs/iacovone-viewer`) | Cosa prova |
|---|---|
| `node --test test/` | impronta di posti, prezzi e forme, anche con le ultime cifre mosse; versioni che non si mescolano |
| `python3 scripts/nx4/browsers.py chromium\|firefox\|webkit` | avvio, luci, acquisto, guasti, rete, recuperi, dieci schermi, pianta, sessione lunga, diagnosi |
| `node scripts/nx4/device.mjs --open="…"` | le stesse domande dentro un browser vero: Safari, iPhone simulato, Android emulato, un telefono sulla stessa rete con `--host=0.0.0.0` |
| `node --experimental-websocket scripts/nx4/e2e.mjs` | la suite completa di NX-4.1 |

A ogni aggiornamento di un ramo `release/nx4-*` partono da sole: `nx4-linux.yml` per Chromium, Firefox e Android, `nx4-browsers.yml` per WebKit, Safari e iPhone simulato. Leggono soltanto il codice: non pubblicano.

## Tornare indietro

Sempre con un commit nuovo, mai con un force push.

| Tornare a | Commit del sito | Tag |
|---|---|---|
| NX-4.1 v1.0.1 | `70e1b7c` | `site-nx4-1-v1.0.1`; sorgente `nx4-1-v1.0.1` |
| NX-4 (senza 3D su iPhone) | `fe179a7` | `site-nx4` |

    git fetch origin --tags
    git worktree add -b ritorno ../ritorno origin/gh-pages
    cd ../ritorno
    git rm -rq . && git checkout 70e1b7c -- .
    git commit -m "Restore NX-4.1 v1.0.1"
    git push origin HEAD:gh-pages

## Ricostruire il sito

    git clone --branch nx4-1-1-v1.0.0 https://github.com/ValerioVarvaglione/Iacovone-Stadium-V4.git
    cd Iacovone-Stadium-V4/outputs/iacovone-viewer
    npm ci && npm run build:nx4      # Node 20.19.4 → dist-nx4/, uguale a quello online
