# Bersagli per chi attacca, «Giro di tutti» (1.36.0)

- Lista: una riga per giocatore (stato, flotta stimata, pianeti, visto). Niente detriti. Ordine: flotta, da rivedere, nome, classifica.
- Scheda: flotta, difese, spiato, visto; tabella pianeti; punti e classifiche in `details.fold`. Detriti accesi solo se cambiati (`Seen.was`).
- `engines/round.ts`: giro puro, giocatore per giocatore nell'ordine della lista, ogni sistema una volta. Stato in `marks.round`, solo su questo dispositivo. Chi è in vacanza o bannato non conta mai (se saltato) e la barra dice quanti sono.
- Telefono: `fitSide` mette la barra sotto la galassia, a grandezza leggibile, sopra la barra touch (`onTouchBar`).
- `players.xml`: chiesto una volta per pagina anche se la risposta manca (prima a ogni ridisegno).
- Prove: `node scripts/bench.mjs targets <dir>` (576 viste, circa un minuto); dal vivo su s808: 6 pressioni, 6 sistemi, 1 richiesta ciascuna.
- Limiti: spiate tenute 72 ore; i pianeti di chi non ha mai avuto la scheda aperta sono solo quelli visti in galassia.
- `site/scenes.mjs` aggiornato, sito non rigenerato.
