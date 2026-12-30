# NX-4 · Pubblicazione e ritorno indietro

| Indirizzo | Versione |
|---|---|
| https://valeriovarvaglione.github.io/Iacovone-Stadium-V4/ | NX-4 |
| https://valeriovarvaglione.github.io/Iacovone-Stadium-V4/v10-r3/ | V10 R3, versione precedente |
| https://valeriovarvaglione.github.io/Iacovone-Stadium-V4/next/ | NX-2 |

Pages pubblica la radice del ramo `gh-pages`. Il codice sta in `release/nx4-premium-ticketing`, tag `nx4-v1.0.0`.

## Perché un ramo di rilascio pulito
La storia locale da NX-3 in poi contiene immagini ricavate da Kie.ai, con diritti non chiari. Il ramo pubblico parte quindi da `milestone/next-experience`, già online, e aggiunge solo ciò che serve a costruire e provare NX-4. Gli script Blender che generano luce e texture restano nel ramo locale `milestone/nx4-premium-ticketing`.

## Tornare alla versione precedente
Il tag `pages-before-nx4` indica il sito com'era. Il ritorno è un commit nuovo, senza force push e senza cancellare nulla:

    git fetch origin --tags
    git switch gh-pages && git pull
    git rm -rq . && git checkout pages-before-nx4 -- .
    git commit -m "Restore the site before NX-4"
    git push origin gh-pages

La pagina si aggiorna in uno o due minuti.

## Verifica dopo la pubblicazione, 30/12/2026
| Controllo | Esito |
|---|---|
| File online uguali alla build | tutti |
| Percorsi completi sul sito: guidata 24, telefono 17, immersiva 15, senza WebGL 9, accessibilità 25, rete lenta 6 | 96 su 96 |
| Errori in console, file mancanti | nessuno |
| V10 R3 in `v10-r3/` e NX-2 in `next/` | si aprono, nessun errore |
| Cartelle private o di lavoro | non raggiungibili (404) |
| Rete lenta, 1,6 Mbit/s | interfaccia in 2,2 s, 3D in 13,6 s |

Il gruppo `faults` (posto perso, scadenza, WebGL interrotto) è stato provato solo in locale: 15 su 15. Richiede un server che simuli i guasti.
**Non verificato:** iPhone, Android e Safari veri. «Telefono» qui è Chrome su Mac in formato telefono.
