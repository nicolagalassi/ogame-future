# Orion: ordinamenti, totale missioni, grafica (0.3.236)

- Richiesta di Nicola: un totale MSU stimato nella Panoramica missioni (metallo, cristallo, deuterio, manufatti, esperienza, navi). Righe delle anomalie escluse e dati tecnici con la grafica di Future. Altri ordinamenti oltre a MSU/h.
- Decisioni di Nicola: «preferisci X» = quantità per ora di produzione di litio, chi non ce l'ha in fondo; il totale riguarda le missioni intere.
- Codice: `engines/orion.ts` (`rankMetric`, `byRank`, `missionsTotal`, `Span`, campi `ships`/`artifacts`/`experience`/`rest` in `Rewards`), `data/orion.ts` (`rewardWords`, `parseSpan`, `readRewards` con le parole), `modules/orion/index.ts` (menu, riquadro somma, righe, CSS tessere).
- Visto in gioco su s808 (PC e telefono emulato via CDP, `scratchpad/phone-shot.mjs`). Manufatti ed esperienza non erano visibili: il riconoscimento per nome è da confermare.
- Corretto anche: l'osservatore Orion usa un timer dove `requestAnimationFrame` manca (pagina che si chiude, test).

## 0.3.237: schede compatte
- Richieste di Nicola:
  - la tendina si chiudeva subito;
  - togliere «Conta» dalle missioni e compattarle;
  - niente interruttori nella Panoramica;
  - sullo scanner niente doppioni di risorse e litio.
- La causa della tendina: con anomalie in attesa (`PENDING_KEY`/`discovered`), `outOfDate()` è sempre vero e ogni tick dei conti alla rovescia ridisegnava la scheda. Ora il ridisegno aspetta il blur del menu (test in `tests/orion-sort.test.ts`).
