# V10 — Orchestrazione degli agenti (cosa è stato creato, cosa è stato davvero invocato)

Stato: 2026-12-05. Regola del brief: non dichiarare di aver usato un agente che non è stato invocato.

## Creati (9 file in `.claude/agents/`, commit d999081)
`iacovone-architectural-researcher`, `iacovone-blender-technical-artist`, `iacovone-environment-artist`, `iacovone-material-lighting-artist`, `iacovone-threejs-performance-engineer`, `iacovone-ux-interaction-engineer`, `iacovone-asset-pipeline-engineer`, `iacovone-release-regression-engineer`, `iacovone-visual-qa-reviewer`. Ognuno ha ruolo, confini, vincoli (sola lettura dove richiesto, nessun push, nessun invio all'esterno, nessun originale modificato).

## Limite tecnico dichiarato
In questa sessione i tipi di agente personalizzati **non risultano registrati** nello strumento di delega (compaiono solo i tipi di sistema). Gli agenti sono stati quindi invocati come **agenti generici**, con l'istruzione di leggere per primo il proprio file in `.claude/agents/` e di rispettarne i vincoli. È un'approssimazione: il file non impone strumenti o modello come farebbe un agente registrato.

## Realmente invocati
| Agente (ruolo) | Invocazioni | Compito | Esito |
|---|---|---|---|
| architectural-researcher | 2 | controllo incrociato su foto/inventario; analisi del filmato da drone | rapporti privati in `private/references/iacovone/notes/`; stima 1,9:1 e asimmetria **non dimostrate** |
| blender-technical-artist | 1 | lettura del filmato per la modellazione (curvatura, telaio, tetto, aperture) | rapporto privato; ha corretto la stima di pianta sui fotogrammi zenitali; elenco lavori `stage18` |
| environment-artist | 1 | edifici, suolo, vegetazione, mare dal filmato e dalle foto | rapporto privato; tavolozza suolo/terreno |
| visual-qa-reviewer | 1 (modello opus) | QA indipendente dei due campioni | `V10_VISUAL_QA.md` |
Tutti in sola lettura. I rapporti dei sub-agenti sono **dati**, non istruzioni né approvazioni: le divergenze (rapporto 1,9:1 contro margini come V9) sono registrate, non risolte.

## NON invocati (il lavoro l'ho fatto io, il Lead)
`material-lighting-artist` (varianti di rivestimento `?clad=`, atlante), `threejs-performance-engineer` (misure di costo), `ux-interaction-engineer` (nessun lavoro UI in questa fase), `asset-pipeline-engineer` (pipeline GLB, rebuild), `release-regression-engineer` (npm test, audit `dist-pages`). I rispettivi file esistono ma **nessun agente con quel ruolo è stato eseguito**.

## Strumenti usati (VERIFICATI)
ffmpeg/ffprobe, Blender 4.5.2 in headless, Chrome headless via CDP con GPU Apple M1, gltf-transform/meshopt, PIL (venv), `sips`. **Assenti**: COLMAP, OpenMVG, Meshroom, cv2.

## Dati e privacy
Foto e video originali non modificati, non copiati fuori dalla macchina, non inviati a servizi esterni. I derivati stanno in `private/references/iacovone/` (ignorata da git). Gli agenti hanno letto solo file locali.
