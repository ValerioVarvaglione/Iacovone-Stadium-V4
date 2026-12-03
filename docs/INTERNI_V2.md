# Interni dello stadio — passata V2

Obiettivo: far sembrare gli interni uno stadio vero senza ricostruire il modello né toccare ID e posizioni dei posti.
Tutto è procedurale, generato dagli stessi parametri di `src/seat-layout.js`; **non sono rilievi ufficiali** dell'impianto (le quote sono stime di progetto).

## Cosa è stato fatto
| Elemento | Implementazione | File |
|---|---|---|
| Sedile ergonomico | Seduta incavata a bordi arrotondati, schienale curvo e reclinato (normali corrette dopo la deformazione), due montanti in acciaio, piastre di fissaggio con bulloni. Seduta a 0,44 m dal gradino, occhi seduti a 1,18 m | `src/seat-geometry.js` |
| 3 livelli di dettaglio | LOD0 (< 14 m, ~700 triangoli) · LOD1 (< 70 m, 36) · LOD2 (silhouette, 24). Una geometria condivisa per livello, un `InstancedMesh` per (settore, anello, livello); gli ID per istanza sono mantenuti per il picking | `src/seats.js` |
| Materiali | Una sola `MeshStandardMaterial` per colore; maschera acciaio (metalness/roughness) e AO cotto per vertice via `onBeforeCompile`; plastica rugosità 0,52 | `src/seat-geometry.js` |
| Ombre di contatto | Una quad istanziata sotto ogni posto dei livelli 0 e 1 (gradiente radiale) | `src/seats.js` |
| Gradinate | Pedate orizzontali, alzate verticali, gradini dei passaggi più chiari, AO di vertice, calcestruzzo procedurale (albedo + bump), corrimano con montanti lungo i 16 passaggi per anello. Sostituiscono le lastre dipinte del GLB solo quando i posti sono visibili | `src/terraces.js` |
| Prato | Variazione cromatica a macro-scala in coordinate mondo, secondo strato di fili d'erba che sfuma con la distanza, bump, media delle tessere lontane (niente moiré) | `patchGrass()` in `main-premium.js` |
| Ombre | Frustum del sole ristretto attorno al posto in anteprima: ~4,6 cm/texel invece di ~15 cm | `setShadowFocus()` |
| Posto rappresentativo | Fila 10, ~10 m dall'asse: non guarda il tunnel centrale né il corrimano | `src/seat-layout.js` |
| Pre-compilazione | Shader e buffer di istanze preparati durante l'intro: il primo volo non scatta più di 330 ms (ora ≤ 100 ms) | `prewarmInteriors()` |

## Esperienza dal posto (20 posti: 5 per settore, anelli L e U, file diverse)
Occhi 1,18 m sopra la pedata in tutti i casi; sguardo verso il campo (prodotto scalare ≥ 0,99); nessuna struttura (ARCH, gradinate, tabellone, panchine, pali) lungo lo sguardo né verso il centro campo.
FOV 64° desktop / 82° mobile, rotazione limitata (`applyConstraints('eye')`), rotazione a trascinamento anche da touch.

## Prestazioni misurate (Apple M1, Chrome headless con GPU reale, 1440×900)
| Fase | Mediana | p95 | Max | Triangoli | Draw call |
|---|---|---|---|---|---|
| Esterno fermo | 16,7 ms | 16,7 | 16,8 | 116 k | 199 |
| Volo esterno → settore | 16,7 | 16,8 | 99,9 (1 frame) | 506 k | 74 |
| Settore fermo | 16,7 | 16,8 | 16,8 | 506 k | 74 |
| Volo settore → posto | 16,7 | 16,8 | 16,8 | 886 k | 75 |
| Anteprima posto ferma | 16,7 | 16,7 | 16,8 | 879 k | 71 |
| Volo posto → esterno | 16,7 | 16,7 | 16,8 | 116 k | 199 |

Il frame è bloccato a 16,7 ms perché il vsync è a 60 Hz: il costo reale è inferiore (benchmark isolato: 8–9 ms con sedili LOD1 su tutta la scena, `benchmark/README.md`).
**Non** è stato misurato su dispositivi reali meno potenti, né su 8 GB sotto carico di altre app; il frame da ~100 ms al primo volo è l'ultimo hitch noto (riempimento dei buffer di 15.512 istanze).

## Non fatto / differenze rispetto al brief
- **Pipeline Blender / Higgsfield 3D Jutsu / Blender MCP**: non usata. Blender 4.5.2 è presente in locale, ma la geometria parametrica in Three.js mantiene gli ID e i parametri editabili e non richiede risorse a pagamento; i modelli generati da servizi esterni non sono stati richiesti.
- **Foto reali** (`work/v4-research/site-photo-*.jpeg`): non usate per tarare gli interni in questa passata.
- **Texture compression (KTX2) e atlas**: non applicati; le texture procedurali sono 256–512 px.
- **AO su schermo (GTAO/N8AO)**: valutato nel benchmark, non attivato (+60–90% di costo per un guadagno visivo modesto con questa geometria).
- **Tunnel dei giocatori (`ARCH_player_tunnel_void`)**: è un blocco scuro che sporge dal fronte della tribuna; è parte del GLB e non è stato modificato.
- **Scritta «IACOVONE STADIUM»** del contesto urbano: letta da dietro risulta speculare; elemento del GLB, non toccato.
- Bandierine d'angolo, striscioni, schermi interni e panchine a sedile separato: non aggiunti.
