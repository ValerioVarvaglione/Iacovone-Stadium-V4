# RC.2 · Prove dopo le ultime correzioni (GitHub, 2 gennaio 2027)

Commit 181fa29. La pagina è identica a quella del commit 5ca0f0c: tra i due cambiano solo le prove.

| Ambiente | Esito |
|---|---|
| Prove unitarie | 357 superate, 0 fallite, 3 saltate |
| Chromium, Firefox, WebKit: pagina pubblica | 25 su 25 e, per le proposte da 1 a 4 biglietti (`proposta.py`), 81 su 81 in ognuno |
| Chromium, Firefox, WebKit: tutti gli altri gruppi | superati |
| Safari su iPhone simulato | superato su 5ca0f0c; su 181fa29 annullato da GitHub, senza partire, per mancanza di Mac liberi |
| Safari su Mac | 25 su 26: la macchina non manda Safari in secondo piano, come nella rc.1 e nella NX-4.3.1 |
| Chrome su Android emulato, guardiano spento | superato |
| Chrome su Android emulato, com'è | fallito: il 3D non parte («grafica»), come nella rc.1 e quasi sempre nella NX-4.3.1 |
| Lighthouse | instabile: superato una volta (e9899ac), caduto nelle altre con «Target closed» o «Internal error» |

**Lighthouse, confronto sulle stesse macchine** (`probe/nx4-5-firefox`, 24 misure per versione): cadute 11 su 24 la rc.1, 13 su 24 la rc.2. Punteggio prestazioni senza scheda grafica, cellulare: 27-34 la rc.1, 31-33 la rc.2. Le correzioni non lo peggiorano. La causa della chiusura della scheda non è stata trovata; la NX-4.3.1 non è stata misurata in questo confronto.

**Firefox, ricarica:** `reload()` di Playwright apre la pagina da capo («navigate») e perde la voce di cronologia; `location.reload()` la conserva. Le prove ora usano la seconda. Nessun telefono vero è stato ancora misurato.

# RC · Prove su tutti i browser (GitHub, 2 gennaio 2027)

Ramo `release/nx4-5`. I file del sito sono identici byte per byte a quelli del commit fd76119: dopo sono cambiati solo due collegamenti interni del codice e le prove.

| Ambiente | Esito |
|---|---|
| Prove unitarie, tutta la cartella `test/` | 344 superate, 0 fallite, 3 saltate |
| Chromium, Firefox, WebKit: pagina pubblica e tutti i gruppi | superati |
| Safari su iPhone simulato | superato, tre giri su tre |
| Safari su Mac | 25 su 26, come la NX-4.3.1: la macchina non manda Safari in secondo piano |
| Chrome su Android emulato, guardiano spento | 27 su 28 in due giri (secondo piano); nel terzo il secondo piano passa, ma il tempo (1700 s) finisce durante la sessione lunga, superata nei due giri prima |
| Chrome su Android emulato, com'è | 9 su 17 nel primo giro (il 3D non parte), 23 su 26 nell'ultimo. Anche la NX-4.3.1 falliva quasi sempre |
| Sicurezza, file pubblici, Lighthouse | superati; accessibilità, buone pratiche e SEO 100 |

## Corretto
- Due dipendenze fuori regola (`near-walls.js`, lettura dell'indirizzo in `stage.js`). In locale si eseguiva solo `test/nx4`: usare `node --test test/`.
- Prova «texture illeggibile»: rovinava `facades-m`, che la RC non chiede più. Ora `facades2-m`, e cade se il file non viene chiesto.
- Prova «secondo piano»: il tempo fuori segue la velocità della macchina.
- Prova «all'avvio solo fotografia, nome e due pulsanti»: il nome compare dopo i pulsanti, ora viene aspettato. Stesso comportamento nella NX-4.3.1.

## Costo senza scheda grafica
Android emulato con guardiano spento: 719 s la NX-4.3.1, 1173 e 1667 s la RC; le macchine non sono uguali tra loro. In locale, disegno col processore, esterno: circa 1,0 s contro 1,2-1,4 s per immagine. Pesa il terreno nuovo. Saltare l'erba coperta da asfalto e cemento non dà guadagno: provato e tolto. **Va misurato su un telefono economico vero.**
