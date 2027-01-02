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
