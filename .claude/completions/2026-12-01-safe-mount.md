# 2026-12-01 — Moduli isolati all'avvio, osservatore Orion (0.3.213)

## Fatto
- `src/core/safely.ts`: `safely(name, fn)` monta una parte della pagina da sola; un errore viene scritto in console come `[Future] <nome>` e le parti dopo partono lo stesso. Test: `tests/safely.test.ts`.
- `main.ts`: menu, tasti/portale, tecnologie (+Orion), dock, footer, ping, fine code, barra bersagli, promemoria, flotte in volo, eventi, Orion, classifica, posta, flotta, galassia e guide passano da `safely`. `bootstrap()` ha un `.catch` che scrive l'errore come Future (prima: rifiuto non gestito senza nome).
- Orion, Centro controllo: l'osservatore delle schede parte anche se la pagina si apre con la lista già presente (prima solo se mancava: i cambi di scheda dopo non si rileggevano). Una lista nuova = una prima tessera nuova (il gioco può sostituire la lista o solo le tessere). `watching` vale vero se `#technologies` c'era al caricamento, perché `watchTechPages` si è già montato: nessun ascoltatore doppio.

## Da verificare in gioco
- Pagina Orion → Centro controllo: cambiare scheda e controllare che Dashboard → Impianti → Orion mostri i livelli.
- Console pulita (nessun `[Future]`) su panoramica, flotta, galassia, posta, Orion.
