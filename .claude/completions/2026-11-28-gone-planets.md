# Scheda giocatore: pianeti non più suoi, astrofisica in pianeti (v0.3.190)

- `engines/positions.ts`: `gonePlanetsOf(id, api, db)` restituisce i pianeti che `planetsOf` scarta
  (l'API li dà ancora al giocatore, la galassia li ha visti vuoti o di un altro dopo l'ultimo elenco API).
  Il criterio è condiviso (`lostSince`), così le due liste non possono divergere.
- `modules/marks/side.ts`: sotto la tabella e il suo piè, lista «Non più suoi · N» con coordinate (clic =
  sistema in galassia), nome dell'API, «vuota» / «di un altro» e da quanto è stata vista così.
  Nella vista stretta il nome resta visibile.
- Piè: «Astrofisica 33 (18 pianeti)» al posto di «(17 colonie)»: pianeti totali, madre compresa.
- Limite: la lista vive finché l'API elenca ancora il pianeta; dopo il rilascio settimanale sparisce
  (la memoria delle posizioni non tiene il vecchio proprietario di una posizione vuota).
- Verifica: test di motore e di scheda, anteprima headless a 380 e 300 px. Non provato in gioco.
