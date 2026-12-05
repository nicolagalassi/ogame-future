# Impostazioni più snelle (1.9.1)

- 34 descrizioni ridotte a una riga, nelle 4 lingue (`src/i18n/*`); quelle già brevi restano.
- Tolti dai testi dell'interfaccia i riferimenti ad altri tool (OGLight, InfoCompte, OGameOne, Infinity, AGR, OGame Tracker).
  Restano «Da OGLight», il file «Export data», il passo Dati della guida e il link a Ogotcha.
- Scheda «Team» (`Section 'team'`) al posto di PTRE e OStats, con i titoli di gruppo PTRE / OStats Sync.
  `OLD_TABS` porta lì le schede salvate prima; OStats ha la sua riga di stato (`osyncStatus`).
- `fold()` crea un `<details class="fut-fold">` (non `.fold`: quella classe è del pannello Flotta, che la ruota di 90°). Piegati:
  - consenso PTRE con la key salvata;
  - consenso OStats da collegati;
  - «Cosa parte mentre giochi», aperto se l'invio automatico è spento;
  - errori PTRE (col conteggio) e diagnostica OStats.
- Prova:
  - Test settings: scheda Team, scheda salvata, pieghe, nessun «OGLight» nella scheda.
  - In gioco: Menu, Posta, Flotta, Spedizioni, Riserve, Dati e Team su PC; Team su telefono.
