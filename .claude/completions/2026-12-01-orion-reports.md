# Orion: riscatti dai rapporti (0.3.220)

Nicola: le ricompense delle anomalie non si salvavano bene (il riscatto con MO non era previsto); usare i report,
così passano anche da un PC all'altro; registrare riscatto, flotte perse, detriti riciclati.

- `data/messages.ts`: messaggio 76 → `kind: 'anomaly'` (coordinate dal primo link, importi da aria-description,
  navi da `techIdOfTag` in `data/tech-icons.ts`, il resto in `other`).
- `engines/orion.ts`: `archive.rewards` per id del messaggio, `noteReward`; `orionEvents` conta i rapporti e li
  accoppia alle note del clic (`note: true` da `settle`) entro `PAIR_WINDOW` 15 min, una nota per rapporto; le note
  senza rapporto aspettano; le raccolte vecchie contano come erano; rapporti di anomalie mai viste con entry ''.
  `syncArchive`: «riscossa» anche con il solo rapporto. `noteBattle`: luogo `anomaly` conta anche senza l'anomalia.
  `orionTotals`: navi da `c.ships`. `loadArchive`/`emptyArchive`/`importLegacy`/`mergeArchive`: `rewards`.
- `modules/messages`: riga «Anomalia» sul rapporto, salvataggio nell'archivio; Diario › Orion non vuoto con soli rapporti.
- Test: `tests/orion-reports.test.ts` (11). Fixture anonimizzata.
- Aperto: detriti riciclati (serve un rapporto di riciclaggio all'anomalia); finestra di 15 min da verificare in gioco.

## Stato in tabella (0.3.221)

Diario › Orion: un'anomalia «scaduta» con un riscatto (rapporto letto dopo che era uscita dalla lista) si mostra
«riscattata» subito (`shownStatus` in engines/orion), senza aspettare la pagina di Orion. Segnalato da Nicola con schermata.
