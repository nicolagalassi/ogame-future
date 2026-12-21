# Sito di presentazione (future.ovalue.net) — 2026-12-08

Branch `claude/site` da `fixes`, PR #287 (bozza, verso `fixes`). Non pubblicato.

- `site/`: build senza dipendenze (`npm run site:build` → `site/dist`), EN `/`, IT `/it/`, guida `/guide/` e `/it/guida/`.
- Home: capitoli per funzione con le schermate di Nicola, sezione dei quattro temi (catture dal browser di prova a 2x), regole, privacy, installazione, domande, firma «Dalinar».
- Guida: legge i testi `tour.*` di `src/i18n` alla build; `PATCH` in `site/build.mjs` corregge solo le righe che indicano un elemento acceso nel gioco e ferma la build se il testo del tool cambia.
- Worker `site/wrangler.jsonc` (dominio future.ovalue.net), online dal 2026-12-09 su decisione di Nicola; dopo ogni modifica al sito: build e `npx wrangler deploy -c site/wrangler.jsonc`.
- Revisione impeccable: verdetto finale «ship». Aperti: sfocatura dei nomi di altri giocatori nelle schermate, token navy in DESIGN.md, aggiornare la domanda sulla toleration e i link degli store dopo l'ok.
- Catture headless del browser di prova: chiamare `Page.bringToFront` prima, altrimenti le finestre escono semitrasparenti.

## Guida interattiva (2026-12-08 → 2026-12-09)

- `site/scenes.mjs` + `site/capture.mjs`: fotografa nel browser di prova (CDP 9224, estensione 1.19.5) e misura i punti; `scans.json` + `public/img/scan-*.webp` (provenienza in `.webp.json`). Solo navigare, aprire finestre, piegare/aprire riquadri, passare il mouse: mai scrivere nelle impostazioni di Future né premere missioni/Avanti/Invia.
- 21 scene: plancia, scheda pianeta, Bersagli, Promemoria, Dashboard (+ rottamatore, miniere, forme di vita), Piano, Flotta (+ Riserve, regole del corpo, Fleetsave per corpo, editor fleetsave), Diario, Orion (+ diario Orion), Galassia (+ scheda giocatore), edifici, Impostazioni.
- Funzioni solo di Future (richiesta di Nicola 2026-12-09): riserve per pianeta/luna, fleetsave per corpo, livelli in coda tenuti da parte nel Piano, velocità proposta nel giro di fleetsave. Gli ultimi due sono punti `optional` senza numero finché l'account non ha quello stato.
- Altri giocatori sfocati (nomi, classifiche, coordinate, pianeti); i dati di Dalinar restano visibili (s808 è un server di prova, Nicola 2026-12-09).
- Viewer (`public/site.js`): la scheda accanto alle schermate strette, mai sopra l'elemento acceso; numeri sopra gli elementi piccoli o accanto (`mark: 'left'|'right'`). Controlli automatici usati: schede su ogni punto a 1440/780 px, sovrapposizione dei numeri a 1440/780/390 px, axe-core su tutte le pagine (0 violazioni).
- Impeccable doctor (2026-12-09): DESIGN.md compattato (originale in `.impeccable/design-full.md`), percorsi e schede delle superfici corretti. Restano: sidecar `design.json` da rigenerare con `document`; avviso colori navy del sito fuori da DESIGN.md.
- Attenzione: con la finestra del browser di prova rimpicciolita (626×274 la notte del 2026-12-09) le pagine che scorrono (Galassia, edifici) escono scattate nel posto sbagliato e alcuni punti si spostano. Prima di rifare le catture, finestra a 1280×900; dopo, disegnare i punti sulle immagini e guardarle: un rettangolo per punto da `scans.json` su ogni immagine, a grandezza piena, accanto alla versione precedente. Notte 2026-12-09: tenute le nuove Flotta (con riserva del portale), Dashboard e sue schede, Piano, Riserve, Fleetsave, Promemoria, Diario Orion, Impostazioni; tornate alle precedenti plancia, scheda pianeta, Diario (era uscito su Orion), Galassia, edifici, Orion, Bersagli, scheda giocatore.
