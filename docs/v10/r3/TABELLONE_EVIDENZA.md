# R3 — Tabellone: evidenza dalle reference (AR) · 2026-12-12

Nessun fotogramma è riprodotto in questo file: solo descrizioni, nomi file e timestamp. Fotogrammi in `private/references/iacovone/video-frames/r3-scoreboard/` (gitignorato), tavola di confronto in `private/references/iacovone/comparisons/r3/confronto-tabellone.jpg`. Classi: OSSERVATO / STIMATO / IGNOTO (nessuna fonte pubblica VERIFICATA: due ricerche web non trovano nulla sui maxischermi dello stadio).

Il ciclo R2 va considerato **superato** su: numero (1), lato (nord), quota (bordo inferiore 17,6 m), dimensioni (12 × 6,75 m), orientamento. Ricontrollato tutto da zero.

## 1. Fonti e timestamp
Cartella `~/Desktop/Iacovone/03-Reference/reference-reali-iacovone`: 12 foto + 2 video, data file 5 dic, **nessun file nuovo**. Entrambi i video sono registrazioni dello schermo di un telefono (1206 × 2622, 60 fps; il video vero occupa la fascia centrale, ~9:16).

| File | Contenuto | Esito |
|---|---|---|
| `reference-iacovone13.MP4` (27,3 s) | camera a mano a livello campo, panoramica continua | **il video corretto**: tabellone ben visibile a 8,0–10,9 s e 16,0–18,2 s |
| `reference-iacovone14.MP4` (77,7 s) | drone / riprese dall'alto (colore alterato) | tabellone parzialmente visibile a ≈59,5–62 s (angolo sud-est, con gru) |
| `reference-iacovone8.JPG` | panoramica notturna dalla tribuna ovest, cantiere | nessuno schermo montato, ma **due baie aperte con ponteggio**, una per estremità della Tribuna Est |
| foto 1–7, 9–12 | esterni, droni | nessun tabellone |

Estratti: 1 fotogramma/s di entrambi i video (`v13_1fps_*`, `v14_1fps_*`), fotogrammi ravvicinati a 0,2–0,5 s dove serve (`v13_t8.0…t18.0`, `v13_t9.8_full`, `v13_t17.0_screen`, `v14_t59.5…61.5_rotL_full`), fogli di contatto in `sheets/`. Nel video 14 il contenuto è ruotato di 90°: per leggerlo si ruota di 90° antiorario.

## 2. Settore e numero: DUE tabelloni (OSSERVATO)
- Settore: la **Tribuna Est** (VERIFICATA dalla stampa in `sector-evidence.js`) è quella col mosaico TARANTO, vista da camera sul lato opposto (ovest). Con camera rivolta a est, sinistra = nord, destra = sud; la scritta si legge T…O da sinistra a destra, quindi la **T è a nord (+x)**, la **O a sud (−x)** (coerente con `seat-paint.js`; nel nadir del drone 14 a ≈17 s il mosaico è centrato sul centrocampo, scarto ≈ +3 ± 4 m).
- **Tabellone Sud-Est**: `reference-iacovone13.MP4` 8,0–10,9 s. La panoramica gira verso sinistra (nord): lo schermo entra da sinistra a 8 s, scorre a destra e a 10,5 s è al bordo destro; a sinistra compare la lettera **O** (ultima lettera), poi N, T, A, R, A nei secondi successivi (12–16 s). Lo schermo è quindi subito a sud della O, all'estremità sud della tribuna, nell'angolo con la Curva Sud (si vede la porta sud accanto).
- **Tabellone Nord-Est**: stesso video 16,0–18,2 s. La panoramica non inverte mai il senso e tra 11 s e 16 s mostra tutto il mosaico (O a 12 s, … T a ≈15–16 s): uno schermo che rientra da sinistra dopo la T **non può essere lo stesso** del primo. Si trova a nord della T, nell'angolo con la Curva Nord (porta nord a sinistra).
- Foto 8: ai due estremi della Tribuna Est c'è una **baia aperta senza anello superiore**, con ponteggio bianco a traliccio; stessa configurazione degli schermi. Le due baie sono simmetriche rispetto al mosaico. Nessuno schermo montato in quella foto (precedente al video).
- Drone 14 ≈59,5–62 s: schermo scuro nell'angolo sud-est, parzialmente coperto da una gru verde. Nord-est non verificato nel 14 (il 13 basta).
- IGNOTO: se i due schermi hanno contenuto/dimensioni identici (vedi §4); altri schermi su altri lati (nessun fotogramma li mostra).

## 3. Posizione (STIMATA; la posa camera non è ricavabile in modo univoco)
Metodo: (a) foto 8, vista quasi frontale: distanza laterale baia → centro mosaico divisa per la scala del mosaico (≈ 88 m per 710 px): baie a ≈ ±78–80 m dal centro; (b) video 13: separazione angolare O → schermo e scala dei sedili (0,5 m) danno ≈ 33 ± 8 m dal centro della O (x ≈ −41,5), cioè x ≈ −75…−85; (c) ricostruzione con la camera del viewer da una posa stimata (x ≈ +12, z ≈ −37, quota 1,3 m, lente ~2×): il riquadro proposto cade sullo schermo reale nel fotogramma 9,8 s. Nel fotogramma 17,0 s lo scarto verticale tra riquadro e schermo mostra che la posa camera è incerta di molte decine di metri (camera spostata o zoom cambiato tra i due passaggi): **dalla posa non si deduce alcuna misura**.

| Grandezza | Sud-Est | Nord-Est | Classe |
|---|---|---|---|
| lato / settore | estremità sud Tribuna Est (angolo Curva Sud), baia senza anello superiore | estremità nord (angolo Curva Nord) | OSSERVATO |
| centro lungo la tribuna (x three = bx) | **−78 m** ± 10 | **+78 m** ± 10 | STIMATO |
| piano dello schermo (z three) | ≈ +62 ± 6, fondo della baia, dietro la fascia blu del bordo tribuna (z lower ring 62,6) | idem | STIMATO |
| distanza dal campo | ≈ 28 m oltre la linea laterale (z 34), ≈ 25 m oltre la linea di porta (x ±52,5); dal vertice di campo più vicino ≈ 38 m | idem | STIMATO |
| quota bordo inferiore | **≈ 10,7 m** ± 2,5: poggia sulla fascia blu in cima all'anello inferiore (livello concourse; nel modello `ARCH_mid_concourse` y = 10,7) | idem | STIMATO (in 9,8 s fascia blu e schermo sono a filo) |
| quota bordo superiore | ≈ 19,1 m (10,7 + 8,4) ± 3; sotto le reticolari di copertura di ≈ 2–5 m | idem | STIMATO |
| centro verticale | ≈ 14,9 m | idem | STIMATO |
| orientamento | rivolto al campo, normale verso il centro del campo (da (∓78, 62) a (0, 0): ≈ 51° dalla normale della tribuna), tolleranza ±20°; parete diagonale d'angolo | idem | STIMATO (appare quasi frontale alla camera) |

Rispetto alle gradinate: lo schermo occupa lo spazio dove nel modello c'è l'anello superiore (y 11,8–17,8). Nelle baie reali **non c'è anello superiore**; le file ai lati terminano ai gradini laterali (video 13, 9,8 s).

## 4. Dimensioni (STIMATE ±20 %, nessun riferimento metrico certo)
Pixel (fotogramma 9,8 s, SE): 406 × 236 px, rapporto **1,72**; (17,0 s, NE): 259 × 163 px, rapporto 1,59. Metodo: passo dei sedili ≈ 12,4 px nella fila alta della sezione sotto lo schermo (9,8 s), con sedile 0,5 m (confermato dal mosaico: lettera O ≈ 20 sedili, 10–11 m, coerente con 88 m / 33 celle del drone) → ≈ 24,8 px/m → 16,4 × 9,5 m; con le ipotesi alternative di posa 13,6–16,5 m di larghezza. Valore adottato:

- **SE: 15,0 × 8,4 m** (16:9), intervallo largh. 12–18 m, alt. 6,8–10,2 m. Il 12 × 6,75 dell'R2 è l'estremo basso dell'intervallo, non il valore centrale.
- **NE: 15,0 × 8,4 m (stesso valore)**. Dal passo sedili in 17,0 s verrebbero ≈ 13 × 8 m (~20 % più piccolo): dentro l'incertezza, non dimostrato.
- Rapporto: 16:9 con scorcio ≈ 3 % (SE). Nessun oggetto di scala certo sullo schermo (le persone a bordo campo sono a profondità diversa).

## 5. Aspetto, cornice, supporti, copertura
- Display: pannello piatto rettangolare, **spento**, scuro blu-grigio (media RGB ≈ (46, 50, 60), deviazione < 1: nessuna griglia di pixel visibile); in 17,0 s lieve riflesso del cielo. OSSERVATO. Matrice LED probabile; passo e fornitore IGNOTI.
- Cornice: **nessuna cornice distinguibile**; bordo < ≈ 0,15 m (≈ 3 px, non risolvibile); nessuna cassa o aletta posteriore visibile. Spessore del cabinet IGNOTO. Colore nero/antracite.
- Supporti: **parete a traliccio d'acciaio** nella baia (montanti verticali tubolari ai lati — due a sinistra e uno a destra in 9,8 s —, correnti orizzontali e diagonali), tamponamento bianco traslucido sul fondo; il bordo inferiore poggia sulla fascia blu. IGNOTO se appeso alle reticolari di copertura o fissato al telaio della baia.
- Copertura: le reticolari scendono direttamente sopra lo schermo; nessun tirante visibile; faretti sulla gronda.
- La gru verde è presente solo nel drone (cantiere).

## 6. Il tabellone attuale (V10SB_, R2) è sbagliato
Attuale: centro x = +38, z = +62, quote 17,6–24,35, rivolto a ovest, 12 × 6,75, **uno solo**, sopra il retro dell'anello superiore.
- Errore orizzontale: ≈ 40 m dal tabellone NE e ≈ 116 m dal SE (+38 non corrisponde ad alcuno schermo).
- Errore verticale: bordo inferiore ≈ 7 m troppo alto (17,6 contro ≈ 10,7); superiore ≈ 5 m troppo alto.
- Numero: 1 invece di 2. Dimensioni: −20 % larghezza, −17 % altezza rispetto al valore centrale. Orientamento: ≈ 50° da correggere.
- Struttura R2 (3 montanti + passerella + 4 tiranti + cassa 1 m + 11 alette): non osservata.

## 7. Conflitto da decidere (Lead): anello superiore
Alla quota reale (10,7–19,1) gli schermi si sovrappongono ai sedili dell'anello superiore delle estremità della Tribuna Est (il modello ha l'anello continuo, la realtà no). Opzioni: (A) nascondere nel modello le sedute superiori delle due baie (cambia i conteggi della demo, non gli ID); (B) tenere i sedili e arretrare lo schermo (fedele in pianta, non in quota). Non deciso qui.

## 8. Altra discrepanza osservata (fuori incarico P0)
Video 13 a 1–6 s: panchine/area tecnica sul lato opposto al mosaico, cioè **ovest**; nel modello `V10I_bench_*` e il tunnel dei giocatori sono a z = +36…42 (est). Da verificare con il Lead (OSSERVATO nel video).

## 9. Tavola privata (`comparisons/r3/confronto-tabellone.jpg`)
Sei pannelli, 2448 × 1854: (1) fotogramma 13 a 9,8 s; (2) modello, posa camera stimata (x +12, z −37, quota 1,3 m, FOV verticale 39°) con riquadro SE proposto; (3) fotogramma 13 a 17,0 s; (4) modello con riquadro NE (stessa posizione camera: il disallineamento verticale è l'incertezza di posa); (5) panoramica del modello: tabellone R2 attuale (arancio, x +38) e due riquadri proposti (magenta, x ∓78); (6) proporzioni: schermo reale 1,72, R2 1,78 (12 × 6,75), proposta 1,78 (15 × 8,44).

## 10. Scheda per il Blender Technical Artist
- Numero: **2 schermi identici** (SE e NE); nessun terzo.
- Dimensioni schermo visibile: 15,0 × 8,44 m (16:9), ±20 %; parametrizzare la larghezza.
- Centro SE: three (−78, 14,9, 62) → Blender (−78, −62, 14,9). Centro NE: three (+78, 14,9, 62) → Blender (+78, −62, 14,9). Incertezza ±10 m lungo la tribuna, ±6 m in profondità, ±2,5–3 m in quota.
- Quote (Blender z): bordo inferiore 10,7 m, superiore 19,1 m; reticolari sopra a ≈ 2–5 m.
- Orientamento: normale (three) verso il campo, SE: (+0,78, 0, −0,62), NE: (−0,78, 0, −0,62); rotazione Y three ≈ +128,5° (SE) e −128,5° (NE) per un box con normale locale +z; tolleranza ±20°.
- Struttura: telaio/traliccio d'acciaio scuro con 3–4 montanti tubolari verticali, correnti orizzontali, diagonali, pannelli bianchi traslucidi di tamponamento sul fondo (parete della baia); lo schermo poggia sulla fascia blu in cima all'anello inferiore. Niente tiranti, passerella, alette posteriori (non osservati).
- Cornice: sottilissima (≤ 0,1–0,15 m), stesso nero del pannello; nessuna cassa profonda.
- Materiale: nero/antracite (RGB ≈ 46, 50, 60 compresso), spento di default, superficie liscia con lieve riflesso; il contenuto acceso è scelta artistica (non osservata).
- Da non fare: tabellone a +38, scatola 10 × 4,2 sul lato ovest, terzo schermo.

## 11. Non verificabile
Dimensioni metriche assolute (nessun riferimento certo); posa camera unica per i due passaggi; spessore cornice/cabinet; aggancio alla copertura; contenuto e luminosità; se NE e SE sono identici; stato precedente al cantiere. Lo schermo SE nel drone è parziale, non misurabile.
