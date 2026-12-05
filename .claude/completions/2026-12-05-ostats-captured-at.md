# OStats: risposta vera dei pianeti e richiesta a ogni apertura (1.7.1)

- Impostazioni › OStats ha mostrato la risposta vera: 15 righe, 0 lette. Campi `coords, captured_at, planet_name,
  has_moon, position, galaxy, system, activity_min, moon_activity_min, debris`, senza `player_id`.
  `parseOsyncPlanets` legge `captured_at`.
- Nicola non vuole il limite orario: `PLANETS_EVERY` = 2 minuti. `openSide` chiede a ogni apertura della scheda
  (`change.player`), mai a un ridisegno.
- Test: forma vera in `tests/ostats-sync.test.ts`, riapertura in `tests/ostats-sheet.test.ts`.
