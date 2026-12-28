# Piano: «in coda» segue la coda vera del gioco (1.53.2)

- `productionqueue` dà per `lfresearch` il livello di partenza: visto su s284-it il 2026-12-27 (lista 11, riquadro 12). `parseProductionQueue` aggiunge 1. Per `lfbuilding` non è verificato: nessun edificio in corso da guardare.
- `src/data/queue-box.ts` legge i riquadri `#productionbox…component`; `releaseQueued({ page })` toglie quello che il gioco non elenca. Un riquadro non riconosciuto non tocca niente.
- La forma della coda con più voci non è stata vista dal vivo: si leggono i `cancel…(id, voce)` fuori dalla tabella in corso.
- `joinQueued`: unione tra dispositivi livello per livello.
- `button.buildmulti` («+5» edifici e ricerche, «+10» edifici forme di vita): `watchTechPages` tiene da parte tutti i livelli tranne quello che parte subito. Se il gioco ne accetta meno, i livelli in più escono alla pagina dopo solo quando quella tecnologia non è più in coda.
