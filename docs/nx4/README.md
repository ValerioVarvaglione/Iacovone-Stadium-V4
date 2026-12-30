# NX-4 · Biglietteria dimostrativa dello Stadio Iacovone

**Concept visivo non ufficiale.** Nessuna vendita, nessun pagamento, nessun dato personale. Partite, avversari, prezzi, abbonati e disponibilità sono inventati.

- Online: https://valeriovarvaglione.github.io/Iacovone-Stadium-V4/
- Interfaccia A: aggiungere `?ui=a`

## Avvio
Da `outputs/iacovone-viewer`:

    npm install
    npm run dev:nx4      # http://127.0.0.1:5482/nx4.html
    npm run build:nx4    # dist-nx4/
    node --test test/nx4/

Prove nel browser, sulla build: `node --experimental-websocket scripts/nx4/e2e.mjs [guided phone immersive faults nogl a11y slow]`.

## Opzioni nell'indirizzo
| Opzione | Valori |
|---|---|
| `ui` | `b` guidata (predefinita), `a` immersiva |
| `signage` | `planned` insegna di progetto (predefinita), `off` |
| `intro` | `1` la mostra sempre, `0` mai |
| `3d` | `0` parte dalla pianta |
| `q` | `high`, `mobile` |
| `traffico` | `0` ferma gli acquisti simulati di altri |

## Come è fatto
| Cartella | Contenuto |
|---|---|
| `src/nx4/core` | posti, blocchi, prezzi, riepilogo, ricerca, visuale. Senza grafica: provabile da solo |
| `src/nx4/core/demo-provider.js` | disponibilità simulata, da sostituire con un servizio vero |
| `src/nx4/stage` | stadio 3D, camere, insegna, intro |
| `src/nx4/ui` | contenuti e le due interfacce |
| `src/nx4/venue` | nome, colori e testi dello stadio: si cambia qui per un altro impianto |

Una vendita vera richiede un server che blocchi i posti: qui il blocco vale solo in questo browser.

## Documenti
`UX_AUDIT.md` · `CONFRONTO_UI.md` · `INVENTARIO.md` · `PRESTAZIONI.md` · `ACCESSIBILITA.md` · `LICENZE.md` · `INSEGNA.md` · `PUBBLICAZIONE.md`
