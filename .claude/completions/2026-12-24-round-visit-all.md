# Giro di tutti: visita ogni pianeta (1.36.3, 2026-12-24)

Nicola: il giro non deve saltare i pianeti visti da poco. Le tappe ora sono «giocatore + sistema» (`engines/round.ts`): un sistema condiviso tocca a ognuno, uno aperto a mano tiene il suo turno, opzione «visti da meno di» tolta. Se il sistema del giocatore dopo è già a schermo, M sposta solo la lista. Un giro iniziato con la 1.36.2 riparte da zero. Issue #461.

Verifiche sostituite in `tests/round.test.ts` e `tests/marks.test.ts`: descrivevano il salto dei sistemi condivisi o visti da poco (riga `Behavior-Changed` nel commit).
