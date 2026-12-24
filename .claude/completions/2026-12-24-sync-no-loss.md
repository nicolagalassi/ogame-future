# Sincronizza: nessuna perdita (1.40.2, 2026-12-24)

Issue #477 (dato sparito letto come cancellazione) e #478 (pagina chiusa a metà, invii bloccati, scelta più vecchia che vince).

- `engines/erased.ts`: registro sincronizzato di ciò che il giocatore cancella (`synced.erased`). Solo quello si cancella altrove; il resto torna. `sync.emptied` dice se lo svuotamento è di questo dispositivo.
- `sync-plan.ts`: `vanished` riconosce un dato sparito, `settleRecords` unisce diario, storico e Orion. Base con `at` (accordo) e `t` (ora della scrittura).
- `device-sync.ts`: segno JOINING, inbox tolta solo dopo lo stato, chiave con un valore in attesa mai letta, rifiuto senza risposta = rilettura da capo, copie `sync.kept` da rimettere in Impostazioni.
- Il server non cambia. La 1.36.1 trasporta il registro senza capirlo; un suo «Svuota» torna indietro dai dispositivi nuovi.
- `tests/sync-sim.test.ts`: storie casuali con seme. A lungo: `SYNC_SIM_RUNS=10000 npx vitest run tests/sync-sim.test.ts`; misto: `SYNC_SIM_OLD=<cartella con src e sync di una versione vecchia>`. Esito: 0 su 13.000, 0 su 2.000 miste; con il codice di main 228 su 1.000.

Prossimo passo, da approvare: record separati. Oggi una spedizione nuova manda circa 348 kB con 6.000 rapporti; da sola, cifrata, 0,2 kB.
