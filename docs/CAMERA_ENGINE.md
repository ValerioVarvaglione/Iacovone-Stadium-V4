# Motore camera — transizioni (fase 3)

**Un solo controller per ogni volo: `outputs/iacovone-viewer/src/director.js`.** `OrbitControls` gestisce solo l'orbita/zoom dell'utente *tra* i voli e non viene aggiornato mentre un volo è in corso (niente doppio controllo).

## Cosa fa il director
| Requisito | Come è risolto |
|---|---|
| Curva 3D continua | posizione su `CatmullRomCurve3` centripeta, campionata per lunghezza d'arco |
| Easing | profilo di Hermite cubico (parte da fermo, arriva fermo); `inOutQuart` opzionale per la discesa al posto |
| Orientamento in quaternioni | `slerp` geodetico dall'orientamento di partenza a quello di arrivo, con ritmo proprio |
| Look-at coerente | un *soggetto* (centro campo) richiama dolcemente lo sguardo a metà volo (peso `sin(π·s)`, nullo agli estremi e vicino al soggetto): nessuna inquadratura sul vuoto |
| Continuità di velocità | interrompendo un volo, il nuovo parte con la velocità lineare **e angolare** correnti (pendenza di Hermite ereditata, punto di stacco lungo la tangente, tempo di partenza = ultimo fotogramma). Nessuno stop, nessun salto |
| Inversione / interruzione sicura | ogni `go()` ripianifica dalla posa attuale; l'inversione diventa una virata dolce |
| Sguardo finale al posto | il pivot di `OrbitControls` è a 0,3 m ma il director mira a un punto lontano sullo stesso raggio: niente rotazioni brusche all'arrivo |
| Durata indipendente dal frame rate | voli a tempo (testato a 8, 16 e 66 ms/frame) |
| Collisioni | `__iacovone.checkPath()` campiona il percorso con raycast contro tribune/concourse |

## Misure (Chrome headless, 1280×800, ~59 fps; rig in `outputs/iacovone-viewer/scripts/camera-probe/`)
Sequenza con tre interruzioni (settore → posto → ritorno → altro settore):

| Metrica | Prima | Dopo |
|---|---|---|
| Fotogramma fermo dopo interruzione | 1 (velocità 0) | 0 |
| Massima rotazione per fotogramma | 109° | 2,8° |
| Picco velocità angolare | 6 538 °/s (arrivo al posto) | 166 °/s (subito dopo un'inversione a 330 m/s) |
| Velocità subito prima/dopo l'interruzione | 335 → 0 → 38 m/s | 331 → 320 → 312 m/s |

Percorsi pianificati (raycast, 160 campioni): **0 intersezioni** per esterno→settore (est, nord), settore→anteprima, mappa→anteprima, anteprima→mappa, anteprima→esterno (est e nord); quota minima sopra la superficie ≥ 1,26 m (il posto stesso, occhi a 1,18 m dal gradino).

Controllo visivo: fotogrammi intermedi di esterno→settore, settore→posto e posto→esterno inquadrano sempre stadio o campo (prima alcuni fotogrammi puntavano su terreno/edifici).

**Limiti dichiarati:** misure su Chrome headless con rendering software, senza input reale; non verificati schermi a 120 Hz né touch su dispositivo fisico.

## camera-controls: valutazione
`camera-controls` (MIT, 3.1.2) offre `colliderMeshes`, `smoothTime`, `setLookAt` animati e `dollyToCursor`. **Non migrato**: (1) il director personalizzato soddisfa già i requisiti sopra con velocità continua e collisioni verificate; (2) `colliderMeshes` usa 4 raycaster per frame, costo da evitare sulla geometria completa su M1/8 GB; (3) sostituire l'unico controller ora aggiungerebbe rischio senza beneficio misurabile. Resta candidato se serviranno pan/zoom-al-cursore sul 3D.
