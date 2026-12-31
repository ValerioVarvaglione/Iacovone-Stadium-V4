# NX-4.3.1 · Anomalie intermittenti: cause e riproducibilità

Nessuna soglia e nessuna aspettativa delle prove è stata abbassata. Dove una prova è cambiata, è scritto come e perché.

## Firefox, sessione lunga ferma (era aperta dalla 4.3)

**Causa trovata, riproducibile sempre.** Si ferma lo strumento di prova, non la pagina. Playwright chiede a Firefox di cambiare le misure della finestra mentre la pagina si sta ancora aprendo, e Firefox non risponde più a quel comando.

| Condizione | Fermi |
|---|---|
| la nostra pagina, misure cambiate dallo strumento durante l'apertura (con e senza 3D, ogni densità, touch o no) | 16 su 16 |
| la nostra pagina, misure cambiate dallo strumento a pagina aperta | 0 |
| una pagina di tre righe non nostra, durante e dopo l'apertura | 0 su 6 |
| la nostra pagina, finestra ridimensionata dal sistema durante l'apertura, come fa una persona | 0 su 6 |

L'ultima riga è quella che conta per chi usa il sito: il blocco non è comparso.
Che cosa, dentro lo strumento, faccia perdere la risposta con la nostra pagina non è stato accertato.
La prova ora attende l'apertura della pagina prima del primo cambio di misure, solo in Firefox. Il 3D in quel momento sta ancora caricando: la rotazione durante il caricamento resta provata.
Corse: 52969860388 (matrice) e 52971550236 (controllo).

## Android emulato, grafica interrotta passando alla notte

**Causa molto probabile: il guardiano della grafica di Chrome.** La macchina di prova non ha una scheda grafica e disegna con il processore; quando un disegno dura troppo, Chrome chiude il proprio processo grafico.

| Chrome | Corse riuscite |
|---|---|
| normale | 1 su 3 |
| con il guardiano spento | 3 su 3 |

I casi sono pochi: è un'indicazione forte, non una dimostrazione. Corsa 52968678426.

Nella prima corsa della 4.3.1 (17 controlli su 25) si è vista la catena intera: Chrome toglie la grafica passando alla notte, il 3D riparte da solo, poi Chrome la toglie ancora e **rifiuta il 3D a tutto il sito per qualche minuto**. I controlli che seguono cadono tutti con lo stesso motivo. L'acquisto arriva comunque alla conferma, dalla pianta, e più tardi il 3D torna.
La pagina ora lo spiega: «Il browser ha messo in pausa il 3D… continua dalla pianta, o riprova tra qualche minuto».
Le prove Android sono diventate due: con il guardiano spento, e devono passare tutte; con Chrome com'è, dove il risultato resta visibile ma non blocca le altre.
Prima la prova cadeva cercando di leggere uno stadio appena tolto. Ora pretende che il 3D riparta da solo, ripete la verifica dell'immagine per ogni luce e **scrive quante volte la grafica è stata tolta**: il fatto resta visibile nel risultato.
Su un telefono vero la scheda grafica c'è, ma nessuna prova su un telefono vero è stata fatta.

## Safari su Mac, secondo piano

La macchina di prova di GitHub non manda davvero Safari in secondo piano, quindi il controllo «il browser è andato davvero in secondo piano» cade. I controlli che seguono, cioè stadio vivo e posti intatti, passano. La prova resta com'era e continua a segnalarlo. Va fatta a mano su un Mac.

## Luci sul telefono diverse dal riferimento

Trovate su Chrome e Firefox alla prima corsa della 4.3.1, con scarti identici: 46 e 52 su 255, contro 30 ammessi.
**La grafica non è cambiata, è cambiata l'inquadratura.** Nella lista delle partite i comandi 3D ora sono visibili e la camera lascia loro lo spazio.
Verifica: stessa camera e stessa luce sulla 4.3 e sulla 4.3.1, tre posizioni per tre luci, computer e telefono (`grafica-ferma.mjs`). Scarto massimo 2 su 255, nessun valore oltre 6.
Solo dopo questa verifica il riferimento è stato rifatto con la nuova inquadratura. Le soglie sono le stesse.

## Tocco lento ignorato sullo stadio

Una prova dell'acquisto dal telefono è caduta una volta su otto: il posto toccato non rispondeva. Con il computer molto occupato tra appoggio e rilascio del dito passavano più di 600 ms, e la pagina non lo contava come tocco.
Che sia stata proprio questa la causa di quella caduta non è dimostrato: in sei ripetizioni non è tornata. Il difetto però c'era, e colpiva **chi preme con calma**.
Ora con il dito valgono pressioni fino a 1,8 secondi. La prova tiene il dito fermo 1,1 secondi e pretende la risposta.

## Dieci visite di seguito

Alla prima corsa tre giri su venti cadevano su «Salta intro». Lo script interrompeva l'apertura sempre più tardi, fino a quando il film era già finito e il pulsante giustamente sparito. Ora i momenti dell'interruzione stanno dentro la durata del film.

## Pagina pubblica, telefono

Sulla macchina lenta di GitHub la prova cercava i comandi dopo un secondo esatto, mentre stavano ancora comparendo; la fotografia della pagina scattata subito dopo li mostra tutti. Ora attende fino a 15 secondi e scrive quanto ha atteso.
