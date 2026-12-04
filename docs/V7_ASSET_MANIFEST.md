# V7 — Manifest degli asset

Tutti gli asset scaricati sono **CC0 1.0** (ambientCG, Poly Haven). Nessun acquisto. «Scaricato» ≠ «integrato»: la colonna *Stato* dice cosa è davvero nel modello/viewer e come è stato verificato nel browser.
Preparazione: `outputs/v4-blender-source/pbr/prepare_pbr.py`, `prepare_pitch.py`, `prepare_hdri.py` (deterministici). Dimensioni dopo l'ottimizzatore (`optimize-v4.mjs`): le mappe ORM sono 512 px, le altre 1024 px, JPEG mozjpeg q78.

| Asset | Fonte / licenza | Risoluzione | Materiale associato | Applicazione in Blender | Export | Verifica browser |
|---|---|---|---|---|---|---|
| Concrete034 | ambientCG, CC0 | 1K | `V6_concrete`, `V6_concrete_dark`, `M_Concrete.004` (struttura, tribune, fondazioni, marciapiedi) | stage6 / stage10 (UV a scala reale 1 UV = 2 m) | GLB: `concrete_{color,normal,orm}` | pilota A/B, hero |
| Metal049A | ambientCG, CC0 | 1K | acciaio zincato: capriate, tralicci, riflettori | stage6/7 | GLB: `galvanized_steel_*` | pilota B, dettaglio capriate |
| Asphalt031 | ambientCG, CC0 | 1K | `URB_asphalt`, `URB_parking`, `M_Asphalt.001` | stage10 (box UV) | GLB: `asphalt_*` | pilota A, vista urbana |
| PavingStones136 | ambientCG, CC0 | 1K | `URB_walk` (marciapiedi) | stage10 | GLB: `paving_*` | vista urbana |
| Ground102 | ambientCG, CC0 | 1K, saturazione al 42 % | `URB_ground` (terreno) | stage10 | GLB: `ground_*` | hero, pilota A |
| Grass005 | ambientCG, CC0 | 1K → 512 (dettaglio) | `URB_field` (Campo B, come `grass_field_*`); dettaglio vicino del campo principale | stage10; viewer `patchPitch` | GLB: `grass_field_*`; `public/textures/grass_detail_*.jpg` | pilota C, vista Campo B |
| Plastic017A | ambientCG, CC0 | 1K → 512 (normal) | seggiolini (grana) | viewer `patchSeatMaterial` v3 | `public/textures/seat_plastic_normal.jpg` | vista dal posto |
| kloofendal_43d_clear_puresky | Poly Haven, CC0 | 1K HDR | cielo diurno + IBL | `prepare_hdri.py` (sole ruotato, disco solare limitato a 6) | `public/hdri/sky_day_1k.hdr` | tutti i pilot diurni |
| Atlante del campo (generato) | prodotto del progetto | 2560×1700 + ORM 512 | `V7_pitch` | `prepare_pitch.py` + `stage9_pitch_v7.py` (AO Cycles) | GLB: `pitch_{color,orm}` | pilota C |
| CorrugatedSteel009 | ambientCG, CC0 | 1K | lamiera nervata del tetto | preparato, **non applicato** | – | – |
| Plaster003 | ambientCG, CC0 | 1K | intonaci delle facciate urbane | preparato, **non applicato** (restano gli atlanti V6) | – | – |

**Scartati** (provati e rimossi): SheetMetal001/004 (lamiera stirata reale: pattern non coerente con il rivestimento del Iacovone), Grass008 e Ground109 (tinta e ripetizione peggiori), dikhololo_night (HDRI notturno con alberi e orizzonte al tramonto).

Attribuzioni: pannello «Info e crediti» (ambientCG, Poly Haven HDRI, OSM ODbL, Inter OFL). Vecchio manifest V6: `outputs/ASSET_LICENSE_MANIFEST.md`.
