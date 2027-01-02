# NX-4.5 rc.2 · Ultime correzioni prima del rilascio

Nessun cambiamento grafico: il programma dello stadio (`stage-*.js`) e tutti i file 3D sono identici alla rc.1, salvo il nome del file che richiama.

## 1. Proposta multipla dopo la ricarica
**Causa:** la proposta viveva solo nella memoria della pagina; l'indirizzo dice un posto solo.
**Ora:** `src/nx4/core/session.js` la scrive nella voce di cronologia del browser (`history.state`). Resta con ricarica, indietro e avanti; non viaggia con l'indirizzo, quindi un collegamento condiviso resta un posto solo.
- Si conservano solo nomi di posti, quantità, proposta aperta e confronto. Mai prezzi, totali o disponibilità: si ricalcolano sempre.
- Quello che torna viene controllato: posti inesistenti, doppi, troppi o dati rovinati si ignorano.
- Se un posto del gruppo è stato venduto intanto, la pagina lo dice e mostra il prezzo di uno solo. Nulla viene tenuto o prenotato.

## 2. Pannello del posto sui telefoni
Accanto, Confronta, Accanto in una riga. Il pannello si alza quanto basta perché tutto fino ai comandi sia sopra la barra del prezzo, area sicura di iOS compresa, fino al 62% dello schermo. «Schermo intero»: 148 × 44 px invece di 174 × 52, con le stesse parole.

## 3. Collegamento a un posto
Niente film: si arriva al posto appena il 3D è pronto. Lo stesso per proposte e confronto ritrovati con la ricarica. L'ingresso normale non cambia.

## Prove
`scripts/nx4/proposta.py` (pagina pubblica, 1, 2, 3 e 4 biglietti, voci alterate, vicino venduto, confronto, sette misure di telefono) e `test/nx4/session.test.js` (da 1 a 6 biglietti). La prima fallisce sulla rc.1. Gira anche su GitHub con Chromium, Firefox e WebKit.
Cambiata una sola attesa esistente: la prova senza 3D cercava «m dalla linea», ora accetta anche «m dal campo», la frase più corta usata sul telefono.
