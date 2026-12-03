# Iacovone V3 — contesto immediato

3 dicembre 2026. Branch `milestone/stadium-surroundings-v3`. La scena 3D Jutsu esistente è stata estesa senza modificare la geometria dello stadio V2. Modello finale: revisione 8.

## Lettura delle reference

La fotografia diurna mostra un altro campo sportivo vicino allo stadio, in primo piano a destra, una viabilità perimetrale e blocchi edilizi dietro la copertura. La vista notturna mostra edifici residenziali più vicini nel primo piano e una massa urbana sullo sfondo. Le prospettive non forniscono quote, distanze, orientamento cartografico o facciate complete. Il campo V3 è quindi collocato per riprodurre **la relazione visiva**, non una posizione topografica certificata.

La gerarchia di dettaglio è: HERO per campo, recinzione, accessi e piazzale; MID per edifici prossimi, strade, parcheggi e alberature; LOW per le masse di sfondo. Tutti gli oggetti `CTX_*` nel `.blend` e nel GLB hanno le proprietà `detail_level` ed `evidence`.

| Etichetta | Significato | Oggetti V3 |
|---|---|---|
| `verified` | Presenza e tipo leggibili nella reference; **non** dimensioni o posizione esatte | 2: base e superficie del campo limitrofo |
| `estimated` | Forma, posizione o dimensione inferita dalla fotografia | 93: recinzione, percorsi, strade, 9 edifici prossimi, alberi e altri elementi |
| `placeholder` | Massa o dettaglio scenico senza identità verificabile | 39: 24 volumi lontani, accessi secondari, marcature e altri dettagli |

**Nessun edificio è dichiarato ricostruzione fedele.** I nove edifici MID sono volumetrie indicative, con altezze e prospetti semplificati; i 24 LOW sono solo masse urbane. Anche geometria, segnatura e recinzione del campo vicino sono stimate. I parametri sono in `build_iacovone_v3.py` (`P` per lo stadio e `S` per il contesto).

## Verifica delle viste

La camera `CAM_context_field` mostra per intero lo stadio e il campo vicino. La camera `CAM_context_urban` guarda lo stadio con una fascia di edifici sullo sfondo. Entrambe sono conservate nel `.blend` e nel GLB; nel viewer corrispondono ai pulsanti “Stadio e campo” e “Stadio e quartiere”. Sono state prodotte due immagini Blender 960 × 600, controllate visivamente e corrette dopo una prima inquadratura che tagliava il campo.

![Stadio e campo vicino](../outputs/iacovone-v3-field.png)

![Stadio e quartiere](../outputs/iacovone-v3-urban.png)

## Budget e interazione

Il GLB V3 ottimizzato misura 323.680 byte (V2: 283.948 byte, +14,0%). Contiene 83 mesh riutilizzabili, 8.480 triangoli e sei camere. Il contesto aggiunge 132 oggetti Blender ma usa 15 mesh datablock condivisi. Nel viewer, 29 batch statici totali comprendono il contesto; le colonne restano istanziate. Il test browser a 1280 × 800, DAY, AUTO/MEDIUM ha letto 187 draw call e 11.500 triangoli in OVERVIEW. In LOW: 184 draw call, 11.212 triangoli e tre batch LOW nascosti. In BOOKING: 157 draw call, contesto nascosto. In SEAT: 158 draw call a transizione assestata. Non sono misure sul Mac M1 dell'utente; FPS del browser integrato non è un benchmark trasferibile.

`gltf-transform validate` ha trovato zero errori; segnala solo che non convalida internamente l'estensione `EXT_meshopt_compression`, che il viewer decodifica. La pipeline controlla anche la conservazione di 102 nodi protetti, le matrici camera e i bounds. Errori massimi misurati dopo ottimizzazione: scena 0,0014 m, gradinate 0,0070 m, camere 0.

## Limiti visivi

Il quartiere rimane schematico. I blocchi non replicano facciate, coperture, numero di piani o impronte reali. Il campo limitrofo è riconoscibile ma non è una planimetria verificata; alberature e posti auto sono indicativi. La vista esterna è più ambientata della V2, ma non sostituisce un rilievo urbano o un modello georeferenziato.
