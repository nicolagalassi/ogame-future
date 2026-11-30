# Orion: livelli del Centro controllo (0.3.202)

- Id 4001–4007 e costi presi da `OrionAddonsForOGLight.user.js` (repo `ogame-userscripts`, MANUAL_FORMULAS).
- `tech-table` + `gen-tech-table.mjs` (EXTRA), `techKind` → building, `queueKindOf` → null.
- `main.ts`: osservatore sulla pagina Orion per le tessere che arrivano con la scheda; `syncTechList` estratto da `watchTechPages`, opzione `late`.
- Dashboard → Impianti → vista «Orion» (Scanner + 7 edifici), livelli da `tech.seen` via `withSeenLevels`.
- Test: tech.test.ts (costi verificati), dashboard.test.ts (helper e vista).
- Da verificare in gioco: markup delle tessere nella scheda Centro controllo.
