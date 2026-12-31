# NX-4.3.1 · Accessibilità (riferimento WCAG 2.2, livello AA)

Le verifiche automatiche non equivalgono a una prova con persone. Qui sono separate.

## Verificato in automatico

| Requisito | Verifica | Esito |
|---|---|---|
| Acquisto con la sola tastiera | dall'apertura alla conferma, contorno di selezione sempre visibile (`persone.mjs`, visitatore «tastiera») | riuscito |
| Contrasto dei testi | 17,6 testo; 7,9 testo secondario; 5,6 note; 8,1 pulsante principale; 5,1 blocchi liberi; 8,1 posti scelti. Minimo richiesto 4,5 | rispettato |
| Bersagli da toccare | almeno 44 × 44 punti su dieci misure di schermo e nove schermate. Il minimo richiesto è 24 | rispettato |
| Nomi per i lettori di schermo | ogni pulsante ha un nome | rispettato |
| Testo al 200% | le dimensioni ora seguono l'impostazione di chi legge: prima erano fisse. A 390 punti nessuna sovrapposizione, pulsante principale in vista | corretto in questa versione |
| Schermo stretto, 320 punti | nessuno scorrimento orizzontale | rispettato |
| Movimento ridotto | l'apertura non parte e la camera non vola | rispettato |
| Senza trascinare | elenchi e pianta fanno tutto ciò che si fa girando lo stadio | rispettato |
| Senza 3D | acquisto completo dalla pianta | rispettato |
| Posti accessibili | si cercano dalle Preferenze; il posto accessibile e quello dell'accompagnatore sono indicati nella proposta e nel riepilogo | corretto in questa versione |
| Colore mai da solo | visuale con barre e parola, posti con simboli attivabili | rispettato |

## Limite noto

Il tempo dei posti si può prolungare un numero limitato di volte, per non bloccarli agli altri. È l'eccezione prevista per le operazioni in tempo reale; in una vendita vera va confermata con chi gestisce la biglietteria.

## Da provare con persone reali

Nessuna di queste prove è stata fatta.

1. VoiceOver su iPhone e TalkBack su Android, dall'apertura alla conferma.
2. Persone anziane o poco pratiche: capiscono da sole quale pulsante toccare?
3. Persone ipovedenti, con testo ingrandito dal telefono e con lo zoom.
4. Persone in sedia a rotelle: le informazioni sul posto accessibile bastano per decidere?
5. Comandi vocali e pulsanti esterni.

## Tempi

L'obiettivo di arrivare al riepilogo di due posti vicini entro 30 secondi è misurato solo a macchina: 4 tocchi. Il tempo di una persona non è stato misurato.
