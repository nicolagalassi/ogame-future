# OStats Sync, alternativa a PTRE (1.4.0)

- `src/data/ostats-sync.ts`: collegamento (codice → token, poi game-identity), scollegamento, pianeti di un
  giocatore (all'apertura della scheda, al massimo ogni ora), invio di una spiata (pulsante della tabella).
- `core/guard.ts`: `OSTATS_SYNC_CALLS` (metodo + percorso), `gmTransport` (GM_xmlhttpRequest, anonymous),
  header `@grant GM_xmlhttpRequest` e `@connect sync.ostats.eu`. Nell'estensione la funzione non c'è.
- Impostazioni › OStats: consenso, Collega (popup + postMessage) o codice incollato, Scollega, e la scelta
  PTRE/OStats per il pulsante della tabella spiate (`spy.sendTo`).
- I rapporti salvano navi e difese per id (`data-raw-fleet` e `data-raw-defense`) da inviare a OStats.
- Token in `SECRETS` (fuori dai backup), mai nel log. Nessun `client` nell'exchange.
- Test: `tests/ostats-sync.test.ts`, settings, messages, raids.
- 1.11.2: nella riga «OStats Sync» della scheda giocatore, link a sync.ostats.eu (nuova scheda, nessuna richiesta di Future), visibile solo col collegamento attivo. Non tra le azioni: con sette voci «Classifica» non ci stava.
