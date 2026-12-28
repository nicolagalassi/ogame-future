# Sincronizza: i rapporti nuovi partono appena letti (1.56.0, issue 552)

- `syncAfterReading` (`data/device-sync.ts`): da `onReport` di `modules/messages` quando Diario o archivio Orion hanno un rapporto nuovo. Manda solo Diario e Orion, `keepalive` sotto 60.000 caratteri, una alla volta; quello che si legge intanto va in un invio solo dopo. Le altre chiavi tengono il loro ritmo (`at` non cambia).
- `future:sync.read`: letture non ancora passate da una sincronizzazione; la pagina dopo parte subito. Con un errore del server torna il ritmo dei 5 minuti.
- Guard: motivo `report-read`, un permesso per lettura (`reportRead`), 20 al minuto, solo `POST vault/…/sync`.
- Zona grigia dichiarata in `docs/PUBLISHING.md` (punto 11 e chiamate); il post lo aggiorna Nicola.
- Misure: `node scripts/sync-bench.mjs [rapporti] [rallentamento CPU]`. 6.000 rapporti: 54 ms, con CPU 6 volte più lenta circa 170 ms. Chiudendo prima, parte dalla pagina successiva.
- Storie casuali: `SYNC_SIM_RUNS=350 npx vitest run tests/sync-sim.test.ts -t "as they are read"`.
- Dopo aver svuotato il Diario serve una pagina in più (era già così in background).
