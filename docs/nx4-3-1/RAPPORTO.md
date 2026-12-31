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
| WebKit su Mac | schermi e durata riuscite sulla versione finale; luci, acquisto e pagina pubblica sulla penultima; errori e recupero sulla terzultima. GitHub non aveva altri Mac liberi |
| Safari su iPhone simulato | riuscito sulla penultima versione |
| Safari su Mac | 25 su 26 su una versione precedente: la macchina di prova non manda davvero Safari in secondo piano |
| Grafica identica alla 4.3 | 18 confronti con la stessa camera: scarto massimo 2 su 255. Stesse chiamate, triangoli e texture |

La penultima versione differisce dalla finale per una sola riga di stile. Nessuna soglia è stata abbassata. Le attese sono cambiate solo dove il comportamento è stato cambiato su richiesta: il film a ogni ingresso e i comandi 3D visibili nella prima schermata del telefono.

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

- Il film partiva solo alla prima visita: ora a ogni ingresso dalla pagina principale, mai su un link diretto o con posti nel carrello.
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
