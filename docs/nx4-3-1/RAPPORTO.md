# NX-4.3.1 · Rapporto

Concept visivo non ufficiale, nessuna vendita reale. Ramo `release/nx4-3-1`, sito in `/nx4-3-1/`, revisione con filmati e confronti in `/nx4-3-1/revisione/`.

Versione candidata, pronta per la tua approvazione visiva. La grafica 3D è quella della NX-4.3: qui sono cambiati apertura, percorso d’acquisto, telefono, sicurezza e affidabilità. **La pagina principale non è stata toccata.**

## Percorso dei tifosi

Otto visitatori tipo, provati a macchina sulla pagina pubblica. Si contano i tocchi. **Il tempo di una persona non è stato misurato**: servono persone vere.

| Visitatore | Tocchi | Esito |
|---|---|---|
| Occasionale, due biglietti | 4 fino al riepilogo, 6 fino alla conferma | due posti davvero vicini, totale con commissioni scritte a parte |
| Abbonato | 9 | vede il proprio posto, capisce che cosa vale e per la coppa trova altri posti |
| Coppia che sceglie dal blocco | 8 fino al riepilogo | posti vicini |
| Famiglia di quattro | 6 fino al riepilogo | quattro posti di fila, uno si può togliere |
| Persona anziana, solo elenchi | 8 fino al riepilogo | nulla esce dallo schermo |
| Chi guarda la visuale | 12 | due viste affiancate, poi la scelta |
| Posto accessibile | 6 fino al riepilogo | il posto accessibile è indicato nella proposta e nel riepilogo |
| Solo tastiera | nessuno | dall’apertura alla conferma |

## Prove

| Prova | Esito |
|---|---|
| Unitarie | 339 superate, nessuna caduta, 3 saltate |
| Percorso completo, Chromium su Mac | 321 su 321 sulla versione pubblicata |
| Dieci visite complete di seguito, telefono | nessun problema, memoria stabile a 20 MB |
| Dieci visite complete di seguito, computer | nessun problema, memoria stabile a 22 MB |
| Chromium e Firefox su Linux | tutte riuscite, pagina pubblica compresa |
| Chrome su Android emulato | 28 su 28, sia con Chrome normale sia con il suo guardiano della grafica spento |
| WebKit su Mac | tutte riuscite, pagina pubblica compresa |
| Safari su iPhone simulato | riuscito |
| Safari su Mac | 25 su 26 su una versione precedente, non ripetuta sulla finale perché GitHub non aveva Mac liberi. La macchina di prova non manda davvero Safari in secondo piano |
| Grafica identica alla 4.3 | 18 confronti con la stessa camera: scarto massimo 2 su 255. Stesse chiamate, triangoli e texture |

Nessuna soglia è stata abbassata. Le attese sono cambiate solo dove il comportamento è stato cambiato su richiesta: il film a ogni ingresso e i comandi 3D visibili nella prima schermata del telefono.

## Prestazioni

MacBook Air M1 in carica, valore centrale di tre aperture. Le righe del telefono sono emulate.

| Situazione | Primo contenuto | Elemento più grande (LCP) | Pulsanti | Film | Negozio dopo il film | Scaricato | Risposta peggiore a un tocco |
|---|---|---|---|---|---|---|---|
| Computer | 0,1 s | 0,2 s | 0,2 s | 1,2 s | 5,2 s | 3,4 MB | 48 ms |
| Telefono | 0,1 s | 0,1 s | 0,2 s | 1,0 s | 4,4 s | 2,9 MB | 64 ms |
| Telefono, 4G | 0,4 s | 0,5 s | 0,5 s | 3,8 s | 7,2 s | 2,9 MB | 64 ms |
| Telefono, 3G | 1,1 s | 1,1 s | 1,1 s | saltato | 4,5 s | 1,5 MB | 120 ms |
| Telefono, processore 4 volte più lento, 4G | 0,5 s | 0,5 s | 0,5 s | 4,2 s | 7,6 s | 2,9 MB | 80 ms |
| Telefono, seconda visita, 4G | 0,1 s | 0,1 s | 0,1 s | 0,9 s | 4,3 s | nulla, tutto in memoria | 64 ms |

Movimento a 60 immagini al secondo su computer e telefono emulato; 95 immagini su 100 entro 16,8 ms. Computer: 70 chiamate, 930.699 triangoli, 163 MB di texture. Telefono: 66, 718.743 e 70 MB. **Lighthouse** su GitHub: accessibilità 100, buone pratiche 100, SEO 100, spostamenti della pagina 0. Il voto sulla velocità, 60 su computer e 50 su telefono, non è rappresentativo: quella macchina non ha una scheda grafica e disegna il 3D con il processore.

## Sicurezza

- Nessuna vulnerabilità nota in ciò che riceve chi visita il sito; **due medie** negli strumenti di costruzione, che non arrivano al pubblico.
- Nessuna chiave, dato personale o percorso del computer nei file pubblici.
- Regole della pagina: solo file dello stesso sito, nessun servizio esterno, nessun modulo.
- Le opzioni di prova nell’indirizzo non fanno più nulla nella versione pubblica.
- GitHub Actions con sola lettura e azioni fissate a una versione esatta.
- Disponibilità, blocco dei posti, pagamento e biglietti hanno bisogno di un vero server: la dimostrazione non può garantirli.

## Accessibilità

- Verificato in automatico: tastiera, contrasto, bersagli da almeno 44 punti, nomi dei pulsanti, testo al 200%, schermo da 320 punti, movimento ridotto, acquisto senza 3D.
- **Non verificato con persone**: VoiceOver, TalkBack, persone anziane, ipovedenti, in sedia a rotelle.

## Difetti corretti

- Il film partiva solo alla prima visita: ora a ogni apertura del sito (vedi «Aggiornamento dell'1/1/2027»).
- Nella pagina pubblica c’erano strumenti di prova e varianti: ora stanno in una versione separata.
- Sul telefono mancavano i comandi 3D nella prima schermata.
- Riepilogo e conferma: il pulsante per proseguire finiva sotto lo schermo.
- Anteprime delle tre proposte: comparivano dopo 2,2 secondi, ora la prima dopo 0,2.
- Sui link diretti la scheda si spostava mentre la pagina si apriva.
- Il testo ingrandito dal telefono veniva ignorato.
- Chi premeva lentamente sullo stadio non otteneva risposta.
- Un link rovinato poteva fermare la pagina.
- Le scelte di prezzo erano tagliate dal pulsante sottostante.
- Se il browser sospende il 3D, ora la pagina lo spiega e l’acquisto continua dalla pianta.
- Qualità grafica automatica: nitida da ferma, risoluzione ridotta solo se il movimento rallenta, poi ripristinata.

## Limiti che restano

- **Nessuna prova su telefoni veri.** iPhone è simulato, Android è emulato.
- Su Android emulato Chrome ha interrotto la grafica in corse precedenti; nelle ultime sei corse non è successo. La causa più probabile è la macchina senza scheda grafica.
- Safari in secondo piano va provato a mano: la macchina di prova non lo manda davvero in secondo piano.
- Con una rete molto lenta il film viene saltato, per non bloccare l’acquisto.
- Biglietteria dimostrativa: partite, prezzi, disponibilità e abbonamenti sono inventati; i posti sono tenuti solo in quel browser.
- GitHub Pages non permette tutte le intestazioni di sicurezza.

## Esito

- **GO** come versione candidata dimostrativa, da mettere nella pagina principale dopo la tua approvazione visiva.
- **NO-GO** per una vendita reale: mancano server, pagamenti, diritti sul marchio e prove con telefoni e persone veri.

## Altri documenti

- [Sicurezza](SICUREZZA.md)
- [Accessibilità](ACCESSIBILITA.md)
- [Anomalie intermittenti: cause e riproducibilità](INDAGINI.md)
- Misure e risultati grezzi in `prove/`

## Tornare indietro

La pagina principale non è cambiata. Se in futuro la NX-4.3.1 la sostituirà, si torna alla situazione attuale con il tag `site-prima-di-nx4-3-1`.

## Aggiornamento dell'1/1/2027: avvio del film e comandi sul telefono

**Regola del film, decisa dal cliente.** Carrello vuoto: il film parte a ogni apertura, da qualunque indirizzo; alla fine ci si ritrova nella pagina lasciata. Biglietti nel carrello: niente film, l'acquisto riprende da dove era. Restano esclusi movimento ridotto, risparmio dati e dispositivi senza 3D.

Cause trovate per cui a volte non partiva: pagina ricaricata con una partita già scelta; scheda ripristinata dal browser; un dito sulla fotografia durante l'attesa, che valeva come «Salta intro»; rete giudicata lenta dopo 1,2 secondi; 3D sospeso dal dispositivo mentre si avviava; pagina lasciata aperta sul telefono, che non viene ricaricata (ora il film riparte dopo tre minuti di assenza, a carrello vuoto). Un blocco del dispositivo non fa più saltare una parte del film. L'attesa in più ha un tetto di quattro secondi: su un dispositivo simulato da 700 ms a fotogramma il film passa da 25 a 12 secondi.

Prova: `scripts/nx4/avvii.mjs`, pagina pubblica, un modo di aprire il sito dopo l'altro. Telefono emulato 25 su 25, computer 26 su 26. Prima della correzione la stessa prova falliva con una partita scelta, con un tocco nell'attesa e con posti nel carrello (quest'ultimo caso è ora voluto).

**Semplicità: percorso rifatto.** Contate le cose da toccare per schermata, sul telefono da 390×664 (in vista più quelle da scorrere):

| Schermata | Prima | Ora |
| --- | --- | --- |
| Partita | 11 | 8 |
| Biglietti | 21 | 17 |
| Proposte | 18 | 10 |
| Riepilogo | 15 | 7 |

- **Biglietti:** una domanda, «Quanti biglietti?», e un pulsante. Prezzo e preferenze sono chiusi; la scelta a mano della tribuna resta sotto.
- **Proposte:** una alla volta. Prima il pulsante per scegliere era fuori dallo schermo; ora prezzo e «Scegli questi 2» sono sempre in vista, con «Vedi un'altra proposta» e «Guarda da qui».
- **Riepilogo:** Vista, Cambia e Togli compaiono solo toccando «Modifica i posti».
- **Sopra lo stadio, sul telefono:** un solo comando, «Schermo intero». Luce, giro, zoom e «Torna ai biglietti» stanno lì dentro, tutti con il nome. Avvicina e Allontana compaiono anche nella scelta del singolo posto.
- **Computer:** Stadio, Pianta e Schermo intero con il nome; le tre luci; zoom solo nella scelta del posto.

Su iPhone il browser non concede lo schermo intero vero alle pagine web: lo stadio occupa tutta la pagina, ma le barre di Safari restano. Non è stata fatta una prova con persone.

Prove in locale sulla versione definitiva: percorso d'acquisto 321 su 321, storie utente 30 su 30, prove di base 98 su 98. Telefono sempre emulato.

Prove remote sulla versione c21cc25: Chromium, Firefox, WebKit, iPhone simulato, pagina pubblica e Lighthouse superate. Non superate:

- **Android emulato, Chrome normale:** il guardiano della grafica del browser interrompe il 3D; il sito passa alla pianta. Tre corse su tre. La versione precedente (d79eac0), che il 31/12 passava, rilanciata l'1/1/2027 fallisce allo stesso modo: dipende dalla macchina senza scheda grafica. Con il guardiano spento passa tutto. Resta da provare su un telefono Android vero.
- **Safari sul Mac, «secondo piano»:** la macchina di prova non riesce a mettere il browser in secondo piano; le altre prove di Safari passano.

## Pubblicazione come pagina principale (1/1/2027, sorgente 5132475)

Approvata dall'utente. Il sito contiene solo la versione corrente; gli indirizzi delle versioni precedenti portano alla pagina principale (`404.html`). Ramo `gh-pages`: 55f1951 (nuova radice), a8b95f0 (versioni precedenti tolte). Ritorno: etichette `sito-con-tutte-le-versioni` e `site-prima-della-radice-nx4-3-1` (radice NX-4.1.1).

- **Barra dello schermo intero:** sempre visibile; prima si nascondeva dopo 3,4 secondi sul computer e con un tocco sul telefono. Il giro lento finisce quando si tocca lo stadio. Prova: `scripts/nx4/barra.mjs`.
- **Tocchi persi:** all'apertura di una schermata il pannello scorreva verso la nuova altezza e un tocco immediato mancava il pulsante. Difetto presente anche nelle versioni precedenti. Ora il pannello è subito alla sua altezza e vale il pulsante su cui il dito si è appoggiato. Prova: `scripts/nx4/tocchi.mjs`, 54 percorsi su 54.
- **In locale:** avvii 25 su 25 e 26 su 26, storie utente 30 su 30, barra 14 su 14 due volte, percorso d'acquisto 119 su 119 (gruppi C1), prove di base 98 su 98.
- **Online:** 79 file su 79 uguali prima e dopo la pulizia; avvii 21 su 21 e 22 su 22; acquisto fino al riepilogo partendo da un vecchio indirizzo.
- **GitHub:** Chromium, Firefox, iPhone simulato superati. Restano non superate le due prove già descritte sopra (Android emulato con guardiano, Safari in secondo piano). Tre prove WebKit non eseguite al primo giro per mancanza di macchine, rilanciate.
