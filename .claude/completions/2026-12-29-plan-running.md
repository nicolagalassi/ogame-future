# Piano: i livelli avviati restano fino alla fine (1.58.0, issue 560)

- `plan.queued` tiene anche i livelli in corso venuti dal piano: `planned` (pianeta del piano), `running`, `end`. Pagati: fuori da `reservedFor` e `withQueued`.
- `settlePlan` (`engines/planner.ts`) è l'unico punto che muove tra piano e corso: finito esce, sparito prima di `end` torna nel piano. Usato da `main.ts` a ogni pagina e da `syncTechList`.
- Fine nota da: casella della tecnologia (`data-end`), coda del gioco, durata del pannello al clic. Senza fine nota torna nel piano, e la pagina di costruzione lo toglie se è già fatto.
- Annullato nell'ultimo minuto conta come finito (`END_SLACK_MS`).
- `withoutCancelled`: la coda letta prima di un annullamento non lo fa ripartire.
- Non seguiti: navi e difese, edifici del centro di controllo di Orion (4001-4007, coda non nota).
