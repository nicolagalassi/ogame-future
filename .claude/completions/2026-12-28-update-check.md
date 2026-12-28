# «Verifica aggiornamenti» in Impostazioni › Dati (1.57.0, issue 554)

- `src/data/updates.ts`: al clic legge `version` da `api.greasyfork.org/en/scripts/609808.json`. Mai da solo (AGENTS.md §1.3).
- Guard: `SCRIPT_INFO_URL`, solo GET, solo `user-sync`, solo quell'indirizzo esatto; niente cookie né referrer.
- Se è più nuova, «Aggiorna» apre `update.greasyfork.org/…/Future.user.js`: installa il gestore di script, dopo conferma.
- Estensione (nessun `GM_info`): niente pulsante, aggiorna lo store.
- Chi ha installato da GitHub o dal canale di prova e preme «Aggiorna» passa agli aggiornamenti di Greasy Fork.
- Spazio: `build.mjs` toglie i segni `/* @__PURE__ */` di esbuild (1,9 KB). I testi `osync.save*` sembrano inutilizzati ma il nome si compone al volo: non toglierli.
