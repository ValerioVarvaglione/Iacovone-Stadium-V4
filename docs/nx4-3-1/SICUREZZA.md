# NX-4.3.1 · Sicurezza

Verifica difensiva del codice, dei file pubblici e del deposito. Nessuna prova invasiva su servizi esterni.

## Che cosa espone la pagina

La pagina è fatta di file fermi su GitHub Pages. Non ha server, account, pagamenti, moduli, cookie, statistiche o servizi di terzi, e non chiede dati personali.
Nel browser resta una sola voce, `iacovone-nx431-cart`: partita, numeri dei posti e scadenza.

| Area | Esito |
|---|---|
| Chiavi, password, dati personali, percorsi del computer | nessuno nei file del deposito e nella versione pubblica (`scripts/nx4/segreti.mjs`, eseguito anche a ogni salvataggio su GitHub) |
| Mappe del codice sorgente | non pubblicate |
| Indirizzo della pagina | si accettano solo partita, settore, blocco e posto esistenti; il resto porta all'inizio. Le opzioni di prova non esistono nella versione pubblica |
| Testi inseriti nella pagina | passano da una funzione che neutralizza i caratteri speciali |
| Memoria del browser | un carrello rovinato o scaduto viene scartato |
| Regole della pagina (CSP) | niente codice esterno, niente codice scritto nella pagina salvo due blocchi riconosciuti dalla loro impronta, connessioni solo verso lo stesso sito, nessun modulo, nessun oggetto incorporato |
| Terze parti | nessuna richiesta fuori dal sito. I collegamenti a OpenStreetMap si aprono solo se toccati e non comunicano la provenienza |
| GitHub Actions | permesso di sola lettura, azioni fissate a una versione esatta, credenziali non conservate. Nessun flusso pubblica il sito |
| Segreti su GitHub | ricerca attiva, nessun avviso |

## Limiti di GitHub Pages

- Le regole viaggiano dentro la pagina e non nelle intestazioni. Non si può quindi impedire che un altro sito la mostri in una cornice (`frame-ancestors`), né impostare `X-Content-Type-Options` o `Permissions-Policy`. Qui il rischio è basso, perché non c'è nulla da pagare o da firmare.
- Gli stili scritti negli elementi restano permessi (`unsafe-inline` solo per gli stili): servono alle posizioni calcolate.
- Tutte le versioni del sito condividono lo stesso indirizzo di base, e quindi la stessa memoria del browser. Per questo la chiave porta il numero della versione.
- Gli avvisi automatici sulle dipendenze (Dependabot) sono spenti nel deposito. Consiglio di accenderli: è un'impostazione del proprietario.

## Garanzie che richiedono un vero server

La dimostrazione non può darle. Prima di una vendita reale servono:

1. disponibilità e prezzo decisi dal server, mai dal browser;
2. blocco del posto in un'unica operazione, con scadenza sul server, per non venderlo due volte;
3. pagamento presso un operatore certificato, con importo ricalcolato e conferma verificata;
4. biglietti firmati e non copiabili, nominativi dove la legge lo richiede;
5. diritti degli abbonati verificati sul loro account;
6. limiti alle richieste automatiche e all'accaparramento;
7. registro delle operazioni, informativa sui dati e tempi di conservazione;
8. intestazioni di sicurezza complete e prova di intrusione di terzi.

## Dipendenze

| Verifica | Esito |
|---|---|
| Vulnerabilità note in ciò che riceve chi visita il sito | 0 |
| Vulnerabilità note negli strumenti di costruzione | 2 di gravità media, in `glob` e `minimatch`. Lavorano solo sul computer che costruisce il sito e non arrivano al pubblico |
| Firme dei pacchetti | 198 verificate |
| Versioni bloccate | `package-lock.json`, installazione con `npm ci` |
| Versioni non aggiornate di proposito | three 0.181.2 (ultima 0.188.0) e vite 7.3.8 (ultima 8.4.6). Il motore grafico in questa versione è fermo per richiesta, e nessuna delle due ha avvisi di sicurezza aperti |

Controllo ripetuto su GitHub a ogni salvataggio (`nx4-audit.yml`).

## Corretti in questa versione

- Un indirizzo con un `%` spezzato, o con parole come `constructor`, poteva fermare la pagina. Ora porta all'inizio.
- Firefox rifiutava il caricamento anticipato di un file del 3D e lo scriveva tra gli errori. Il file veniva comunque scaricato dopo. Ora la richiesta è in una forma ammessa dalle regole della pagina, che non sono state allentate.
