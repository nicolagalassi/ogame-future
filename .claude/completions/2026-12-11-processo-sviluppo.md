# 2026-12-11 — Come lavora un programmatore: sei punti (PR #327, #329, #330, #332)

- **1. Issue con priorità (#327).** Modelli «Bug» e «Idea», etichette `blocca` / `fastidio` / `estetica` / `da verificare` /
  `manutenzione`. Issue aperte da verificare in gioco: #321 (link Ogotcha), #322 (campanelle), #328 (Diagnostica in
  Tampermonkey ed estensione).
- **4. Regola in CLAUDE.md (#327):** prima l'issue, poi un test che fallisce, poi la correzione.
- **2. Diagnostica (#323): parcheggiata.** È sul branch locale `claude/diagnostics` (1.22.0, sopra `fixes` 1.21.6, 680 test).
  Supera il tetto di `dist` di 3.075 byte e non si pubblica finché Nicola non sceglie una delle due strade scritte nella #323.
  I commit erano finiti per errore su `claude/bug-workflow` in locale; spostati.
- **3. Pagine vere come banco di prova (#329).** `npm run dev:fixture` e `tests/real-pages.test.ts`. Quattro pagine di s808
  anonimizzate; lo strumento non scrive se resta un nome o un id vero.
- **6. Flotta divisa (#330, 1.21.5).** `index.ts` → `index.ts` + `rules.ts` + `common.ts`, solo spostamento; script pubblicato
  uguale salvo due commenti. Il revisore ha trovato un import inutile e codice morto (già morto prima).
- **5. Lista di rilascio e note (#332, 1.21.6):** `docs/RELEASE.md`. Trovata un'area grigia nata dopo la 1.19.5 (clic sui
  detriti in galassia) senza il segno standard, ora corretto (#331); va mostrata ai ToolDev prima di unire su main.
- **Note.** `Closes #N` non chiude le issue sulle PR verso `fixes`: chiuse a mano. GitHub legge i modelli delle issue solo da
  main. esbuild toglie i commenti del JavaScript dallo script pubblicato: i `GRAY AREA` contano nel sorgente.
