# Performance audit — Iacovone V1

Data: 3 dicembre 2026. Baseline Git: `ccaf5fb` (`main`). Misure browser su viewer V1 con sola strumentazione diagnostica aggiunta nel branch V2, viewport 1280 × 800, DPR 1, modalità esterna DAY, browser integrato Codex. Il test non è una misura del Mac M1 dell'utente.

## Asset e scena

| Metrica | V1 misurato | Fonte |
|---|---:|---|
| GLB | 755.140 byte | File locale |
| Nodi GLB | 302 | Parser GLB |
| Nodi mesh / mesh | 276 / 276 | Parser GLB |
| Primitive | 363 | Parser GLB |
| Vertici degli accessor POSITION | 16.644 | Parser GLB; include duplicazioni fra primitive |
| Triangoli | 8.796 | Parser GLB |
| Materiali GLB | 13 | Parser GLB |
| Texture / immagini GLB | 0 / 0 | Parser GLB |
| Luci GLB | 22 | Estensione `KHR_lights_punctual` |
| Camere GLB | 4 | Parser GLB |
| Oggetti Blender | 302 | Revisione 3 Blender MCP |
| Mesh di file di sedute | 29 | Nomi `Lower_ROW` / `Upper_ROW` |

Il modello non contiene seggiolini individuali: le 29 mesh sono fasce di gradinata. Non esiste quindi ancora un problema di migliaia di mesh di sedute, ma neppure un'istanza o un ID posto.

## Viewer V1 — modalità esterna DAY

| Metrica | Misurato |
|---|---:|
| Draw call (`renderer.info.render.calls`) | 363 |
| Triangoli renderizzati | 8.796 |
| Geometrie in memoria Three.js | 363 |
| Texture in memoria Three.js | 1 (interna al renderer; nessuna texture nel GLB) |
| FPS dal frame interval medio, ultime 120 frame | 30,5 |
| Frame interval medio | 32,78 ms |
| Frame interval p95 | 33,90 ms |
| Tempo CPU del loop JS e `renderer.render`, medio | 2,61 ms |
| Tempo CPU p95 | 4,60 ms |
| Dal caricamento JS al callback GLB | 39,7 ms, ricaricamento locale con cache |
| GPU frame time | Non disponibile: timer query GPU non esposta in questo test |
| Heap / memoria GPU | Non misurabile in modo affidabile nel browser integrato |
| Shadow maps | 0: `renderer.shadowMap.enabled` non impostato, default disattivato |

In BOOKING_MODE, durante la dissolvenza, `renderer.info` ha indicato 369 draw call e 9.628 triangoli. La trasparenza aggiunge passaggi di rendering; il valore non è il costo a riposo del modello opaco.

## Cause accertate e priorità

1. **Frammentazione delle mesh:** 363 primitive per soli 8.796 triangoli. Il costo lato draw call è alto rispetto alla complessità geometrica. La reticolare comprende 169 nodi `TRUSS` separati.
2. **Luci sovrapposte:** 22 luci punctual sono esportate nel GLB e il viewer ne crea altre 10. Alcune luci GLB restano attive anche in DAY, perché il viewer controlla solo le proprie luci.
3. **Render permanente:** `requestAnimationFrame(animate)` richiama `renderer.render` a ogni frame anche quando non cambia nulla. L'orbita automatica esterna rende comunque la scena sempre attiva finché è abilitata.
4. **Duplicazione materiale runtime:** il viewer clona il materiale per ogni mesh, anche quando il GLB usa soltanto 13 materiali. È utile per la dissolvenza locale, ma aumenta gli oggetti materiale e ostacola il batching.
5. **DPR:** il viewer usa `min(devicePixelRatio, 2)` senza profili o adattamento. Nel test il DPR effettivo è 1; un dispositivo DPR 2 renderizzerebbe quattro volte i pixel.

L'intervallo osservato di circa 33 ms è coerente con una cadenza del browser integrato di circa 30 Hz. Il tempo CPU misurato è molto inferiore all'intervallo: questa prova non dimostra un collo di bottiglia GPU. La lentezza riferita dall'utente resta un requisito da risolvere sul dispositivo di riferimento, con nuova misura dopo gli interventi.

## Scelte conseguenti

- Conservare il GLB e il `.blend` V1 come baseline.
- Ridurre prima draw call, luci e frame inattivi; aggiungere sedute solo tramite `InstancedMesh`.
- Tenere separati tetto, settori selezionabili e ancore camera.
- Misurare V2 con identico viewport, camera e browser; lasciare vuote le metriche GPU e memoria che non si possono leggere.
