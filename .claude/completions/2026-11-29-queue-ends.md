# Ora di fine nei box di produzione (2026-11-29)

- Richiesta: come OGLight, giorno e ora di fine accanto alla durata nei box costruzione/ricerca/forme di vita.
- `src/modules/queue-ends/index.ts`: legge `[id^=productionbox][id$=component] time.countdown[data-end]` (secondi, orologio server), toglie `clockOffset`, scrive `→ formatEnd(...)` dopo il `<time>` (mai dentro: il gioco riscrive il testo ogni secondo). MutationObserver sui box per ridisegnare se cambia `data-end`.
- Montato in `src/main.ts` accanto a `showPing`; chiave i18n `queue.endsAt`.
- Test `tests/queue-ends.test.ts`; provato su s808 (panoramica e Strutture). PR #177, versione 0.3.194.
- Note: con durate lunghe ("1g 4o 49m") l'etichetta può andare a capo intera (nowrap) nella cella di ~139px.
