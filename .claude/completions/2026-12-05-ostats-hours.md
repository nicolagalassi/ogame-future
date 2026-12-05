# OStats: orari di attività nella scheda giocatore (1.9.0)

- `data/ostats-sync`:
  - `osyncHours` chiede `ingest/team-streams`, che dà gli id dei team; li tiene un'ora in `ostatsSync.teams` e li cancella allo scollegamento.
  - Poi chiede `userscript/intel/teams/{team}/players/{id}/activity-matrix` per ogni team, al massimo tre, e somma le ore. La stessa osservazione arrivata da più team conta una volta sola.
  - `parseOsyncMatrix` mette ogni osservazione nella sua ora e ogni attività nell'ora in cui è avvenuta (minuto meno `activityMinutes`).
- Guard: `GET ingest/team-streams` più la sola forma esatta della matrice (`OSYNC_MATRIX_PATH`); la chiamata parte solo dal clic (`user-sync`).
- Scheda:
  - Pulsante «Orari» con icona orologio, nuova in `core/icons`. Pannello con «Tutti» e i 7 giorni, nei nomi della lingua.
  - Barre condivise con PTRE (`activityBars`); la tinta dice quanto un'ora è stata osservata.
- Consenso aggiornato nelle 4 lingue: id del giocatore, giorno, fuso orario.
- Formato verificato dal vivo (s808-en, team di Nicola): API-NOTES › OStats Sync.
- Prova:
  - Test: ostats-sync (guard, parser con la risposta vera, team in memoria, 401) e ostats-sheet (clic, 24 barre, giorno).
  - In gioco: PC e telefono emulato (390x844).
