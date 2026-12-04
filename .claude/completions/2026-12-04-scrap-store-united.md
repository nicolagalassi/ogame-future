# Rottamatore: deposito, flotta unita, resa al 100% (1.1.0, 2026-12-04)

- Richiesta di Nicola: un pianeta «deposito» il cui deposito si controlla anche se la flotta è altrove; la flotta unita di tutti i pianeti e lune; il 100% scritto a mano tornava al 90%.
- `src/modules/dashboard/index.ts`: `SCRAP_MAX` 90 → 100; «Da dove» con prima riga «Tutta la flotta» (somma delle navi, senza satelliti, crawler e difese); selettore «Deposito» (solo pianeti, salvato in `dash.scrapStore`; automatico = pianeta di partenza, da una luna il suo pianeta, dalla flotta unita il primo pianeta).
- `style.ts`: la tabella da sola occupa la riga alla sua larghezza; le scelte «Tutta la flotta» / «Automatico (…)» scritte come un corpo scelto.
- Test in `tests/dashboard.test.ts`. Provato in gioco (s808-en) su PC 1400 e telefono 390; revisione Emil e impeccable senza rilievi.
