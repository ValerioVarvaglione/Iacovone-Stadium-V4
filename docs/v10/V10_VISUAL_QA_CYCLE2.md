# V10 — QA visiva indipendente, ciclo di rifinitura 2

Stato: 2026-12-10. Revisore: agente `iacovone-visual-qa-reviewer` (tipo registrato, sola lettura; il suo file gli vieta di scrivere, quindi **questo documento lo ha trascritto il Lead dal suo rapporto**, con le verifiche del Lead segnalate come tali). Il revisore **non approva a nome del proprietario**; l'approvazione resta del proprietario. I test automatici (164, 163 passati, 1 saltato) non dicono nulla sulla qualità artistica.

## Esito per categoria
| Categoria | Verdetto | Motivo (sintesi) |
|---|---|---|
| Rivestimento | PARTIAL | dentro i due tratti sparite linee verdi, trattini rosso/blu e fessure; restano pannelli con bordi ondulati («piumino») e, nella variante B, una riga scura sulla fila bassa; pelle bianco-plastica più che argento |
| Gronda e raccordo con il tetto | PARTIAL | rullo e bombatura presenti ma **troppo grandi** rispetto alle foto 5 e 7 (misure stimate); bordi dei tratti a gomito con gradino di circa 1 m e tettoia V9 tagliata |
| Struttura inferiore | PARTIAL | colonne scure e tetto continuo meglio dei pilastri bianchi, ma il muro basso pieno è un'invenzione |
| Tetto | PARTIAL | nervature fini e continue meglio di V9; fuori dai tratti restano le fessure |
| Edificio pilota | PARTIAL | rispetto al ciclo 1 aggiungono sostanzialmente tapparelle e davanzali; tinta grigio-azzurra; non è nell'hero (lasciato dov'era: composizione onesta) |
| Suolo e luce (`?env=v10`) | PARTIAL | suolo più caldo, ma chiazze «mimetiche» artificiali; la nebbia resta blu |
| Selezione | PASS | la corda diagonale è sparita nelle catture prima/dopo |
| Onestà delle tavole | PARTIAL (poi corretta) | vedi sotto |

## Che cosa il proprietario deve sapere che NON è risolto
- **Il 71 % dello stadio resta V9, con i suoi difetti** (linee verdi, trattini rosso/blu, faccettatura, pilastri bianchi, fessure del tetto) — solo 56 moduli su 192 sono toccati.
- I bordi dei due tratti si leggono come una **toppa** nella vista hero a tre quarti (`refine/boards/compare-hero-34-sw.jpg`).
- Tutte le misure (gronda, bombatura, colonne, rombi) sono **STIMATE**.
- Il colore della pelle non è argento tarato su misure.
- Il GLB del campione è +5 % rispetto a V9, oltre il budget del test.

## Osservazioni del revisore e verifiche del Lead
- *Tavole, seat-view*: il revisore ha notato che nella colonna «revisionata» i sedili erano 3D e nelle altre piatti. **Verificato dal Lead:** differenza media di luminanza rispetto a V9 pari a 20,0 (rev) contro 2,2 (iniziale): le tre catture non erano nello stesso stato di caricamento dei sedili. **Ricatturate** le tre immagini con lo stesso script e la stessa attesa (differenza 2,2 e 2,5) e ricomposta la tavola.
- *Parametri URL non documentati*: ora elencati qui sotto.
- *Bombatura*: dopo il revisore il Lead ha portato lo scarto della pelle a 1,05 m per eliminare la linea scura causata dalla soletta della terrazza che toccava la pelle: **la bombatura è quindi ancora maggiore**; il revisore ha giudicato la versione precedente già troppo grande. È un compromesso dichiarato, non una scelta estetica.

## Come sono state prodotte le tavole (tutte da Three.js, 1440×900, stessa camera per colonna, nessuna post-elaborazione; solo etichette)
| Colonna | URL del viewer (dev server) |
|---|---|
| V9 | `/?intro=0` |
| V10 campione iniziale (ciclo 1) | `/?glb=pilot&clad=B` (edificio pilota ciclo 1 + variante B sulla geometria V9) |
| V10 campione revisionato (ciclo 2) | `/?glb=sample&clad=U` |
Pose: `outputs/iacovone-viewer/scripts/v10/poses-refine.json`; script di cattura `capture-model-views.mjs`, composizione `compose-refine.py`. Le tavole con la fotografia reale (punto di vista diverso, solo per confronto architettonico) restano private in `private/references/iacovone/comparisons/refine/`.
