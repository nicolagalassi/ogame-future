# Sito di presentazione (future.ovalue.net) — 2026-12-08

Branch `claude/site` da `fixes`, PR #287 (bozza, verso `fixes`). Non pubblicato.

- `site/`: build senza dipendenze (`npm run site:build` → `site/dist`), EN `/`, IT `/it/`, guida `/guide/` e `/it/guida/`.
- Home: capitoli per funzione con le schermate di Nicola, sezione dei quattro temi (catture dal browser di prova a 2x), regole, privacy, installazione, domande, firma «Dalinar».
- Guida: legge i testi `tour.*` di `src/i18n` alla build; `PATCH` in `site/build.mjs` corregge solo le righe che indicano un elemento acceso nel gioco e ferma la build se il testo del tool cambia.
- Worker `site/wrangler.jsonc` (dominio future.ovalue.net), da pubblicare solo dopo la risposta dei ToolDev.
- Revisione impeccable: verdetto finale «ship». Aperti: sfocatura dei nomi di altri giocatori nelle schermate, token navy in DESIGN.md, aggiornare la domanda sulla toleration e i link degli store dopo l'ok.
- Catture headless del browser di prova: chiamare `Page.bringToFront` prima, altrimenti le finestre escono semitrasparenti.
