# Tabella spie: spiate cancellate e copie condivise (2026-12-08)

Branch `claude/spy-table-stale`. Segnalazione di Nicola: spiate cancellate ancora in tabella (il nome apre un report che va in errore) e spiata doppia quando la condivide con l'alleanza.

## Cause
- La tabella toglieva le spiate solo per età (72 h) e solo quando la pagina aveva report spia: con la scheda vuota restavano per sempre. Le cancellazioni nel gioco non venivano mai lette.
- Il Cestino del gioco tiene attiva la scheda 20: i report cancellati venivano letti come vivi.
- La copia nella scheda Condivisi (11) ha un altro id messaggio, ma lo stesso `rawHashcode` e lo stesso timestamp (visto su s284-it: 548413 e 553311).

## Correzioni
- `engines/raids.ts`: `targetRows` nasconde le righe oltre `SPY_MAX_AGE`; `dropDeleted(board, slice)` toglie, senza scartarle per sempre, le proprie spiate che la pagina mostra cancellate; `byReport` e `rememberSpies` tengono una sola copia per codice API (vince la propria).
- `modules/messages/index.ts`: `espionageSlice` (scheda 20, non Cestino, ordinata per età ascendente, la sola vista in gioco) e la pulizia solo nel passaggio in cui il gioco ha disegnato messaggi nuovi o un `.noEntry` nuovo. Il pulsante Cancella del gioco (`.msgDeleteBtn[data-message-id]`) toglie subito la riga. Nel Cestino (`#messagesTrashcanBtns button[disabled]`) niente entra nella tabella. `sharedByMe`: le copie condivise dal giocatore stesso (id nel `searchRelId` del tooltip, altrimenti il nome) non entrano.
- Testo `spy.hint` nelle 4 lingue.

## Prova
- s808: scheda Spionaggio vuota, 4 righe di 90 h → 0.
- s284 (Celestia): pagina 6/6 → le 20 spiate oltre 36 h (cancellate nel gioco) escono, le 20 delle pagine 1-5 restano; copia 553311 unita a 548413, la scheda Condivisi non la riporta.
- `npm run check`: test verdi; resta solo la versione (1.17.2, dopo la 1.17.1 degli store, quando Nicola dice di pubblicare).

## Limiti
- Con la lista ordinata per un'altra colonna, o dal più vecchio, la pulizia dalle pagine non parte (resta il pulsante Cancella e le 72 h).
- Le spiate cancellate altrove escono quando si apre la pagina che le conteneva (l'ultima per le più vecchie).
