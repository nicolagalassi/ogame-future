# Orion: ordinamenti, totale missioni, grafica (0.3.236)

- Richiesta di Nicola: un totale MSU stimato nella Panoramica missioni (metallo, cristallo, deuterio, manufatti, esperienza, navi). Righe delle anomalie escluse e dati tecnici con la grafica di Future. Altri ordinamenti oltre a MSU/h.
- Decisioni di Nicola: «preferisci X» = quantità per ora di produzione di litio, chi non ce l'ha in fondo; il totale riguarda le missioni intere.
- Codice: `engines/orion.ts` (`rankMetric`, `byRank`, `missionsTotal`, `Span`, campi `ships`/`artifacts`/`experience`/`rest` in `Rewards`), `data/orion.ts` (`rewardWords`, `parseSpan`, `readRewards` con le parole), `modules/orion/index.ts` (menu, riquadro somma, righe, CSS tessere).
- Visto in gioco su s808 (PC e telefono emulato via CDP, `scratchpad/phone-shot.mjs`). Manufatti ed esperienza non erano visibili: il riconoscimento per nome è da confermare.
- Corretto anche: l'osservatore Orion usa un timer dove `requestAnimationFrame` manca (pagina che si chiude, test).
