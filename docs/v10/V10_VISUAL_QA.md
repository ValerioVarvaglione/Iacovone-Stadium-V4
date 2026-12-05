# V10 — Visual QA indipendente dei due campioni

Stato: 2026-12-05. Revisione eseguita da un agente di sola lettura (modello opus, ruolo `iacovone-visual-qa-reviewer`, invocato come agente generico con l'ordine di leggere prima il file dell'agente: vedi `V10_AGENT_ORCHESTRATION.md`). Ha letto la documentazione e osservato le immagini dei campioni e le reference private (foto 1, 3, 5, 7, 9 e il confronto foto/modello). **Non ha scritto nulla.** Il testo sotto è il suo giudizio, con le mie note (etichetta «Lead»). Il giudizio dell'agente non è l'approvazione del proprietario: i campioni restano **in attesa di approvazione visiva**.

Legenda: OBS = visto nell'immagine dal revisore · EST = interpretazione del revisore.

## Esito per categoria
| Categoria | Esito |
|---|---|
| Rivestimento, distanza hero | **PARTIAL** |
| Rivestimento, da vicino | **FAIL** |
| Edificio pilota, da vicino | **PARTIAL** |
| Edificio pilota, distanza media | **PARTIAL** |
| Edificio pilota, hero | **FAIL** (non visibile) |
| Edificio pilota, coerenza con il quartiere | **FAIL** |
| Onestà della documentazione | **PARTIAL** |
Verdetto del revisore: **non pronto per essere mostrato ai club.** Direzione del rivestimento da approvare: A o B meglio di V9. Edificio: non approvare per la presentazione.

## (a) Rivestimento
- **Progresso reale (OBS):** le tre varianti eliminano la rete a rombi blu scuro di V9; la pelle appare argento chiaro pieno, più vicina alle foto 1 e 9; nessun moiré.
- **Giunture (OBS):** linee **verdi** lungo i giunti verticali e trattini **rosso/blu** sulla fascia bassa, presenti in tutte le varianti **e in V9**; sembrano un errore. *Lead: non ancora verificato da me; da identificare (probabile materiale/mappa di altri gruppi, non della pelle V10) prima di qualsiasi fase successiva.*
- **Deriva di tono (OBS):** nelle viste vicine appare come piccoli blocchi quadrati «pixelati»; nelle foto 3 e 5 varia su strisce verticali lunghe e curve.
- **Rilievo B e C (OBS):** griglia di puntini fine uniforme, che legge «schermo forato / tessuto», proprio ciò che il brief voleva evitare; nella foto 7 si vede una trapuntatura a rombi grossa anche da lontano. La scala 7,5 cm (EST) è troppo fine.
- **Variante A (OBS):** da vicino mostra una griglia quadrata dritta dentro ogni pannello, effetto «piastrellato».
- **Forma (non materiale):** il guscio è facettato con spigoli duri tra pannelli piatti; il reale è una forma liscia a doppia curvatura «a cuscino». Limita tutte le varianti.
- **Nervature del tetto (OBS):** non visibili in nessuna cattura; la vista «roof-closeup» è in realtà a media distanza, quindi la funzione di C non è mai mostrata.
- **B contro C:** indistinguibili nelle viste confrontate.
- **Scelte (EST):** hero → **A** (uguale a B e C, la più economica); vicino → **B**, condizionata (nessuna variante supera il confronto con la foto 7; C aggiunge costo senza guadagno visibile); mobile → **A**.
- **Difetti del metodo dei tabelloni (OBS):** i due tabelloni materiali non hanno etichette; `compare-near-A-B-C-v9` mescola due camere (la riga alta è `facade-near`, la bassa un'altra posa), quindi non tutte le tessere hanno la stessa camera come dichiarato. *Lead: confermo il difetto da correggere; i tabelloni vanno rifatti con etichette e una sola camera.*

## (b) Edificio pilota
- **Coerente con le foto (OBS):** piano terra + 3, pianta a L, fascia rossa/bianca, tetto bianco sul corpo anteriore e scuro sull'ala, scatole sul tetto con porta rosso-bruna, porte-finestra bruno-rosse: un passo chiaro oltre l'estrusione a puntini di V9.
- **Balconi e gronda (OBS):** nelle foto le solette sono profonde con parapetti pieni e ombre orizzontali forti; in Three.js e in Blender-front appaiono come linee sottili; la gronda è una striscia sottile; lo zoccolo ha un gradiente arancio-rosso, non pannelli piatti.
- **Distanza media (OBS):** la facciata principale è blu-grigia (in ombra) e i balconi scompaiono: resta vicino al V9 con puntini rossi. *Lead: la spiegazione (facciata in ombra, luce fredda) è documentata, ma resta un difetto di leggibilità finché la luce naturale non cambia.*
- **Hero (OBS):** nessuna differenza visibile (lo dice anche il documento).
- **Coerenza (OBS):** nelle pose `heroPhoto` e `aerial` un L bianco brillante sta tra scatole grigio-blu puntinate; nella foto 1 i vicini hanno la stessa tipologia bianca, quindi il mix sembra una toppa, non un miglioramento.
- **Mobile (emulato):** l'edificio si riconosce solo in closeFront, closeRear, aerial; le etichette coprono la barra superiore; il bottom sheet occupa ≈40 % dell'altezza e taglia il testo («Gira attorno… per»).

## (c) Onestà
Documenti per lo più sinceri: dicono che il default non cambia, che il pilota è solo dev/LAN con `?glb=pilot`, che il mobile è emulato, che i tempi sono VERIFICATI/STIMATI, che il GLB pilota è +295.556 B e oltre il budget. Rilievi del revisore e correzioni fatte:
1. Tabelloni hero/heroPhoto intitolati «pilota fotografico» quando la posa hero non mostra nulla di nuovo → *titoli/descrizioni da ridimensionare*.
2. «nessuna post-elaborazione esterna» su tabelloni che aggiungono sovrapposizioni (etichette) → *le immagini di cattura sono grezze; i tabelloni hanno etichette/montaggio: il testo deve dirlo*.
3. «`?clad=` in produzione» → *corretto in `V10_MATERIAL_PILOT.md`: il codice delle varianti è nel bundle di produzione dietro un parametro URL; la pelle predefinita non cambia*.
4. Nessuna immagine mostra insieme la nuova pelle e il pilota (tutti i render del pilota usano la pelle V9) → *dichiarato qui*.
5. `V10_ENVIRONMENT_PILOT.md` citava questa revisione come già fatta → *ora esiste; è comunque un parere di un agente, non l'approvazione del proprietario*.

## (d) I cinque difetti da correggere prima che i club lo vedano (ordine del revisore)
1. Eliminare le linee verdi e i trattini rosso/blu sulla facciata (tutte le viste, V9 inclusa).
2. Rifare la deriva di tono in strisce verticali lunghe e curve e ingrandire il rilievo a trapuntatura grossa.
3. Rendere visibili le nervature del tetto e provarle con una vera camera di primo piano del tetto.
4. Portare i blocchi bianchi a L adiacenti alla stessa tipologia, oppure tenere il pilota fuori dalle viste destinate ai club.
5. Approfondire solette dei balconi, parapetti e gronda perché reggano a media distanza; poi un solo tabellone con pelle e pilota insieme, nella posa hero reale, tessere etichettate e stessa camera.

## Dove la revisione limita questa relazione
Non è stata fatta una verifica nel browser da parte del revisore (ha letto le immagini già prodotte); non si è misurato nulla di nuovo; il revisore non ha osservato un telefono. I difetti 1 e 3 della sezione (a) dipendono dalle immagini prodotte e **non sono ancora riprodotti né diagnosticati da me**: va fatto prima di dichiarare la causa.
