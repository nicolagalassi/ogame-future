# Sito: guida con video, foto rifatte (2026-12-23)

- 9 video (18 file, PC e telefono) girati dentro il gioco: giro di tutti, scheda, Dashboard, Piano, Flotta, riserve, fleetsave, Orion, temi. Nessun invio: `film.mjs` rifiuta i clic sui pulsanti del gioco.
- Foto della guida e della pagina iniziale rifatte; nuova foto «Sincronizza». I punti sulle foto si presentano da soli una volta.
- Restano vecchie: diario e campanelle (account di prova senza spedizioni né eventi), quindi niente video del Diario.
- Sfocatura da 5 a 9 px: a 5 px i nomi si indovinavano. `LOOK` in `browser.mjs` ora pretende almeno 8 px.
- Un comando: `npm run site:shoot` (poi `site:build`, `site/check.mjs`). Vedi `.claude/QUICK_START.md`.
- `site/check.mjs`: 0 difetti; axe WCAG 2.2 AA: 0 violazioni; prima apertura della guida 480 KB.
- Ogni deploy del sito resta un passo a parte, dopo l'ok di Nicola.

## Pubblicazione (2026-12-23, ok di Nicola)

- Online su future.ovalue.net. Primo deploy: la cache di Cloudflare serviva per un giorno file vecchi e 404. Ora `build.mjs` mette l'impronta di ogni file nell'indirizzo (`?v=…`).
- Gli asset statici ignorano `Range` e Safari non riproduce i video: `site/worker.mjs` risponde 206, solo per `/film/*`.
