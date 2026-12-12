# Prova su iPhone 11 in rete locale (R3) — procedura

Scopo: vedere sul telefono **esattamente** la build che verrebbe pubblicata (indirizzo pulito, configurazione di release) e raccogliere un report tecnico se il 3D non parte.
**Stato:** questa procedura non è stata eseguita su un iPhone reale (non ne ho uno): ho verificato solo lato Mac (server, build, indirizzi, QR, report JSON in Chrome headless). Safari iOS reale = **non verificato**.

## 1. Prima di cominciare
- Mac e iPhone sulla **stessa rete Wi-Fi** (non «ospiti», non con «isolamento client»); sull'iPhone Wi-Fi attivo. Dati mobili possono restare accesi: l'indirizzo è locale.
- Annota la versione di iOS (Impostazioni → Generali → Info → Versione software). WebGL2 in Safari richiede iOS 15 o successivo.
- Controlla due impostazioni che disattivano parti del 3D: **Impostazioni → Privacy e sicurezza → Modalità isolamento** (se attiva, WebAssembly e WebGL possono essere bloccati: prova a escludere il sito o a disattivarla per il test) e **Modalità risparmio energetico** (limita a 30 fps, prova con e senza).

## 2. Sul Mac (dalla cartella `outputs/iacovone-viewer`)
```bash
node scripts/v10/build-lan-preview.mjs           # build di release in dist-lan-v10 + controllo dei riferimenti (deve finire con "ok": true)
python3 scripts/v10/serve-lan.py dist-lan-v10 --qr   # server in rete locale, stampa gli indirizzi e (se c'è il modulo python `qrcode`) un QR
```
Se macOS chiede «Consentire connessioni in entrata per Python?» → **Consenti**. Il terminale stampa, ad esempio:
```
on the phone: http://192.168.1.55:8780/            (indirizzo pulito = quello che vedranno i visitatori)
              http://192.168.1.55:8780/?debug=1     (diagnostica + "Copia report JSON")
or by name  : http://<nome-del-mac>.local:8780/?debug=1
```
Il server elenca **solo le richieste fallite** (404/5xx): una risorsa mancante si vede subito. Opzione `--pages-cache` per simulare la cache di GitHub Pages (10 minuti) nelle prove di seconda visita; senza, ogni ricarica rivalida i file. Interrompi con Ctrl+C a fine prova.

## 3. Sull'iPhone (Safari)
1. Chiudi tutte le schede Safari del sito (prima visita senza cache; per una vera prima visita anche Impostazioni → Safari → Cancella dati siti web e cronologia, se non ti serve altro).
2. Apri `http://<IP>:8780/` (scrivi l'indirizzo o inquadra il QR con la Fotocamera). **L'indirizzo nella barra non deve cambiare** (nessun `?glb=…` aggiunto).
3. Osserva il caricamento: la barra avanza, dopo ~6 s compare «Sto scaricando il modello 3D (circa 10 MB)»; il pulsante «Continua senza 3D» compare solo dopo 20 s. Annota dopo quanti secondi appare lo stadio.
4. Se lo stadio è 3D: tocca «Scegli il settore», un settore, un anello, un'area, due posti, «Anteprima» (visuale dal posto), poi il pulsante luna/sole (notte). Verifica che i posti scelti restino.
5. Ripeti con `http://<IP>:8780/?debug=1` (pannello scuro in alto a sinistra: GPU, fps, programmi, memoria JS non disponibile su iOS) e con `?debug=1&recovery=1` / `&recovery=2` per vedere il 3D alleggerito.
6. **Seconda visita**: ricarica la pagina (con `--pages-cache` sul server): deve essere quasi istantanea.
7. Prova anche aprendo il link dall'interno di un'app (WhatsApp, Instagram, Mail): i browser incorporati hanno limiti diversi da Safari. Annota quale app.
8. Se compare il **2D** («Vista 2D attiva · Riprova 3D»): non toccare altro. Apri `?debug=1` e raccogli il report (punto 4). Poi tocca **Riprova 3D**: i posti scelti devono restare.

## 4. Copiare il report JSON (con `?debug=1`)
1. Tocca **«Copia report JSON»** (pannello in alto a sinistra, visibile anche in 2D).
2. Su `http://` iOS non permette la copia automatica: il pulsante mostra un riquadro con il testo: tocca dentro, **Seleziona tutto → Copia**. Se compare «Copiato ✓» hai già il testo negli appunti.
3. Incolla in **Note** o in un messaggio a te stesso/in una email e inviami il testo (o lo screenshot del pannello). Il report contiene: versione della build, browser e iOS (senza stringa user agent), GPU e limiti WebGL, motivo esatto del 2D, asset caricati/falliti con i tempi, errori. **Non** contiene IP, cookie o dati personali (l'indirizzo locale è mascherato).

## 5. Log completi con il Web Inspector (iPhone → Mac via cavo)
1. iPhone: Impostazioni → Safari → Avanzate → **Web Inspector** attivo.
2. Mac: Safari → Impostazioni → Avanzate → «Mostra funzioni per sviluppatori».
3. Collega l'iPhone al Mac con il cavo e sblocca l'iPhone («Autorizza questo computer»).
4. Mac, Safari, menu **Sviluppo → [nome iPhone] → la pagina aperta**: si apre l'Inspector.
   - **Console**: errori in rosso. Per il report completo scrivi `JSON.stringify(__r3.report(), null, 2)` e invio.
   - **Rete**: ogni richiesta con stato; cerca 404 o richieste rimaste «in sospeso».
   - **Archiviazione → Session Storage → `iacovone.recovery`**: livello di recupero, tentativi, cause.
5. Per ripetere la prima visita senza cancellare i dati: Inspector → Archiviazione → svuota; oppure Safari → Sviluppo → «Svuota cache».

## 6. Cosa controllare e annotare
| Voce | Atteso (release) | Se diverso |
|---|---|---|
| Indirizzo | invariato | segnala |
| Tempo al 3D (Wi-Fi) | pochi secondi | annota i secondi |
| `report.webgl.webgl2`, `unmaskedRenderer`, `maxTextureSize`, `maxTextureUnits` | `true`, «Apple GPU», ≥ 4096, 16 | se `false` → 2D inevitabile (causa `no-webgl2`) |
| `report.webgl.wasm` | `true` | se `false` → 2D inevitabile (`no-wasm`) |
| `report.mode3d.fallback2D` | `null` | la causa dice tutto: `no-webgl2`, `no-wasm`, `import`, `asset-missing`, `glb`, `onModel`, `context-lost`, `processing-timeout`, `tab-crash`, `voluntary` |
| `report.config.recovery` | 0 | 1 o 2 = il telefono ha richiesto il 3D alleggerito: indica anche la causa in `mode3d.recovery` |
| `report.assets.failed` | vuoto | un modulo V10 fallito = 3D senza il look V10 |
| `report.errors.shader` | vuoto | errori di compilazione: incolla il testo |
| Memoria | — | se la scheda si ricarica da sola durante il caricamento: segnalalo (il codice lo tratta come arresto per memoria e passa al livello successivo) |

## 7. Cosa mi serve
Versione iOS e modello (iPhone 11), browser (Safari/Chrome/app), rete, il JSON del report (con e senza `?debug=1` se diverso), cosa hai visto (3D, 3D leggero, 2D) e dopo quanto tempo, e se «Riprova 3D» ha conservato i posti. **Non dichiarerò superati i test su telefono finché non esiste almeno un report di un telefono reale.**
