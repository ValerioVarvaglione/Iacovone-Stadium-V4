# V10 — Luce naturale e suolo (pilota `?env=v10`)

Stato: 2026-12-10. **Pilota, spento di default, nessuna approvazione.** Codice: `src/environment-v10.js` (nuovo) + 4 righe di gancio in `src/scene-3d.js` (`ENV_V10_MODULE`, `envV10?.update(tod)`). Il modulo si importa dinamicamente **solo** nel dev server e nella build LAN (`VITE_PILOT_PREVIEW=1`): non entra nella build pubblica. Senza `?env=v10` il comportamento è identico (153+ test verdi, vedi sotto).

## Da dove vengono suolo e strade (VERIFICATO con `scripts/v10/dump-ground.mjs`, JSON in `docs/v10/refine/perf/`)
| Oggetto nel GLB | Materiale | Note |
|---|---|---|
| `ENV_asphalt_forecourt` (246 x 192 m, y -0,3) | `M_Asphalt.001` | il «piazzale» scuro attorno allo stadio |
| `URB_ground_asphalt` | `URB_asphalt` | strade |
| `URB_ground_walk`, `URB_ground_footways` | `URB_walk` | marciapiedi |
| `URB_parking_*` (21) | `URB_parking` | parcheggi |
| `URB_terrain` (1,8 km di lato, 9.025 vertici) | `URB_ground` | terreno; `COLOR_0` crema quasi uniforme x texture erba 1024² |
| `URB_sand` (8), `URB_curb`, `URB_field` (Campo B, **non toccato**) | | |
Tutti hanno texture con `metalness 1` nel GLB (azzerata/impostata dal viewer: roughness 0,93); le luci sono già gestite da `updateContextTint`.

## Cosa fa
- **Suolo, senza geometria nuova**: nel fragment shader dei materiali sopra, tinta di base + **variazione cromatica a bassa frequenza** (rumore a ~180, ~50 e ~13 m: ocra ↔ paglia, chiazze di macchia secca, terreno scuro; sul cemento deriva leggera, macchie calde, giunti da 6 m velatissimi sul piazzale sfumati per derivata) che **mantiene il dettaglio della texture** (luminanza relativa alla media della mappa) e il fade di nebbia/orizzonte esistente (la catena `onBeforeCompile` di `softenDistantDetail` è preservata). Peso 1 di giorno, 0 di notte (stessa curva dell'IBL: tod 0,05 → 0,5).
- **Alberi**: il modulo cerca materiali a colori di vertice su oggetti `tree/crown`, ma **nella scena caricata non esiste alcun oggetto con quel nome** (verificato con un dump a runtime: 0 corrispondenze; le chiome sono state sostituite/fuse dal batching): la tinta dei pini **non ha effetto** e la vegetazione mediterranea **non è trattata**. Da fare con il Lead (serve conoscere dove finiscono le chiome dopo `batchUrban`).
- **Sole**: quota 33° (invece di 43°), azimut invariato (SO), colore 0xffe0b4, intensità 3,0 (era 2,8); l'ombra si aggiorna con `setShadowFocus()`.
- **Emisfero** cielo 0xbdd2ee / terreno 0xb59b70 (rimbalzo caldo del suolo), **ambiente IBL** generato (cielo azzurro, orizzonte caldo dal lato del sole, bagliore del sole ritagliato, suolo ocra) → riflessione del cielo sulla pelle con lato caldo (verso il sole) e freddo (in ombra). Lo scambio con l'IBL notturno avviene dove già avveniva (tod 0,5): nessun salto nuovo.
Colori ricavati **a occhio** dalle foto 1, 3, 4, 5, 7, 9, 11, **non da misure colorimetriche**: ESTIMATED. Piazzale 0xc9c1b0, strade 0x8b8c8e (grigie, non nere), marciapiedi 0xcdc7ba, sabbia 0xd8c596, terreno ocra 0xa98a58 / paglia 0xc3a96f / terra 0x8b6d47 / macchia 0x667242. Nessun colore dal filmato (grading verde-acqua/arancio).

## Costo (VERIFICATO, stesso metodo di `V10_MATERIAL_PILOT.md`, rumore ±0,5 ms)
`?clad=U` 9,5 / 10,1 ms; `?clad=U&env=v10` 12,2 / 11,1 ms con la prima versione (rumore a 3 ottave e `sin`), **10,2 / 10,4 ms dopo l'ottimizzazione** (2 ottave, hash senza `sin`). Programmi 38 → 40 (+2: materiali con e senza mappa), draw call e triangoli identici. Non misurato su telefono.

## Evidenza (`docs/v10/refine/material/`)
`U__<posa>.jpg` (env spento) contro `UenvV10__<posa>.jpg` (env acceso) per `hero`, `hero-34`, `hill-low`, `facade-near`, `facade-close`, `roof-hero`, `roof-mid`, `roof-close`; più `sample*__` per il campione del Lead.

## Limiti dichiarati
- Il piazzale resta una lastra rettangolare piatta (geometria originale) e il rilievo/cantiere reali non ci sono: è colore, non forma.
- Foto di riferimento: la sera ha cielo arancio; qui il cielo è un azzurro caldo generico e la nebbia (V9) resta bluastra: l'orizzonte non assomiglia alle foto.
- La pelle resta molto chiara: riflette cielo e orizzonte quasi bianchi; non ho tarato su un campione fotografico di argento.
- Nessuna vegetazione nuova né tinta delle chiome (vedi sopra); le macchie di «macchia mediterranea» sul terreno sono rumore di colore, non oggetti.
- `FACADE_V10_skin` senza `?clad` conserva le mappe ORM del GLB (nessun trattamento V9 sul campione): decisione del Lead se serve.
