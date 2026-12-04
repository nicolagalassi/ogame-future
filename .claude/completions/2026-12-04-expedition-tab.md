# Scheda Spedizioni e nave da carico fissa (0.3.246)

Richiesta (Nicola): una pagina delle impostazioni solo per le spedizioni; nave da carico Cargo Pesante di base, con scelta Cargo leggero o Pathfinder; «automatico non ha senso».

Fatto:
- `src/engines/fleet.ts`: `EXPEDITION_SHIPS = [203, 202, 219]`, `DEFAULT_SETTINGS.expeditionShip = 203`; `settingsFrom` porta ogni valore fuori elenco (il vecchio 0 = migliore) a 203; `expeditionFleet` non sceglie più da sé: se il corpo non ha la nave scelta, parte solo il resto (grande, sonda, pathfinder).
- `src/modules/settings/index.ts`: sezione `expedition` («Spedizioni») dopo Flotta, con nave (tre tasti), valore, nave grande, sonda e pathfinder, sistema casuale, divisione tra gli slot, «Spedizioni dallo stesso pianeta». In Flotta resta l'interruttore Ripeti.
- i18n it/en/fr/de: `settings.section.expedition`, `settings.expShipHint`, `fleet.tip.expedition`, `settings.expStayHint` (rimanda a Flotta per Ripeti); tolta `fleet.bestShip`.
- Test: engine (nave fissa, nessun sostituto, migrazione 0 → 203) e scheda (righe divise tra Flotta e Spedizioni, scelta salvata).

Verificato: npm run check (527 test). In gioco non si è potuto: la sessione del profilo copiato era scaduta e il login dalla lobby va fatto a mano. Provata la finestra delle impostazioni con lo stesso codice in una pagina locale (Chrome headless), su PC 1400 e telefono 390.
