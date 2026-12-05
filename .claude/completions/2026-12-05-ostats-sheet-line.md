# OStats nella scheda giocatore (1.7.0)

- Domanda di Nicola: i pianeti si aggiornano a ogni apertura o solo una volta l'ora? Una volta l'ora per giocatore;
  ora la scheda lo dice e ha «Aggiorna» (clic → `user-sync`, il guard lo permette per `GET ingest/player-planets`).
- `data/ostats-sync.ts`: `osyncPlayerPlanets(deps, id, byClick)`, annota ogni risposta (`ostatsSync.pulls` per
  giocatore, `ostatsSync.last` con i nomi dei campi), `osyncNextAsk`.
- `marks/side.ts`: `pullOstats` e `osyncLine` (riga sotto la lista pianeti, solo se collegato). L'attività dei
  pianeti arrivati da OStats è «?» come per PTRE.
- Impostazioni › OStats: «Ultima risposta di OStats sui pianeti».
- Test: `tests/ostats-sheet.test.ts` (nuovo), ostats-sync, settings.
