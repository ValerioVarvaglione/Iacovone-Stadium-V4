# NX-4.1 · Pubblicazione e ritorno indietro

Pubblicata il 30 dicembre 2026 su richiesta esplicita del committente.

| Indirizzo | Versione |
|---|---|
| https://valeriovarvaglione.github.io/Iacovone-Stadium-V4/ | NX-4.1 |
| https://valeriovarvaglione.github.io/Iacovone-Stadium-V4/nx4-v1/ | NX-4, versione precedente |
| https://valeriovarvaglione.github.io/Iacovone-Stadium-V4/v10-r3/ | V10 R3 |
| https://valeriovarvaglione.github.io/Iacovone-Stadium-V4/next/ | NX-2 |

Pages pubblica la radice del ramo `gh-pages`. È online solo il sito costruito con `NX_PUBLIC=1`; il codice di NX-4.1 resta nel ramo locale `milestone/nx4-1-premium-ux`.

## Resta fuori dal sito

Tema con i colori del club, stemma ufficiale, orizzonte fotografico di NX-3.4 (Kie.ai), orizzonte B, pagina di confronto, diagnosi, reference private.

## Tornare a NX-4

Il sito com'era è il commit `fe179a7`, tag locale `pages-before-nx4-1`. Il ritorno è un commit nuovo: nessun force push, nulla da cancellare dalla storia.

    git fetch origin
    git worktree add -b pages/ritorno-nx4 ../ritorno-nx4 origin/gh-pages
    cd ../ritorno-nx4
    git rm -rq . && git checkout fe179a7 -- .
    git commit -m "Restore NX-4 at the root"
    git push origin HEAD:gh-pages

I programmi di NX-4 restano anche in `assets/`, per chi aveva la vecchia pagina in memoria. Si possono togliere alla prossima pubblicazione.

## Correzione dello stesso giorno: 3D assente su iPhone

Segnalato dal committente con un telefono vero, pochi minuti dopo la pubblicazione. **Il difetto c'era già in NX-4**: su Safari il 3D non partiva.

- Causa: la geometria si ricostruisce sul telefono e deve combaciare con la luce precalcolata. Una facciata di 52 m esatti di un edificio vicino veniva divisa in 7 tratti da Chrome e in 6 da Safari, per l'ultima cifra decimale di `Math.hypot`.
- Correzione: lunghezze calcolate con operazioni uguali in ogni browser (`span` in `src/lab/e/site-e.js`). Geometria invariata, stadio e posti non toccati.
- Perché non era emerso: tutte le prove usavano Chrome. Ora ci sono `test/nx4/engines.test.js` e `scripts/nx4/webkit.js`.
- NX-4 in `nx4-v1/` conserva il difetto: su iPhone resta senza 3D. Vale anche in caso di ritorno a NX-4.

## Verifica sul sito pubblico, 30/12/2026, versione `nx4.1-v1.0.1`

| Controllo | Esito |
|---|---|
| File online uguali alla build | 149 su 149 |
| Visite intere in Chrome, computer e telefono imitato | 45 su 45 |
| Percorso fino alla conferma nel motore di Safari, giorno e notte | completato, nessun errore |
| Cartelle private o di lavoro | non raggiungibili (404) |
| `nx4-v1/`, `v10-r3/`, `next/` in Chrome | si aprono, nessun errore |

**Non verificato:** iPhone e Android veri dopo la correzione.
