# «Non più suoi» piegato quando OStats ha tutti i pianeti (1.7.2)

- `marks/side.ts`: se l'ultima risposta OStats (`ostatsSync.pulls`, HTTP 200) ha almeno tanti pianeti quanti ne
  elenca l'API, «Non più suoi» diventa un `<details>` chiuso, aperto con un clic (`goneOpen`, resta aperto ai
  ridisegni). Altrimenti resta com'era.
- Il CSS del telefono nascondeva il primo span di `.cols`: ora vale solo per la tabella dei pianeti.
- Test in `tests/ostats-sheet.test.ts`.
