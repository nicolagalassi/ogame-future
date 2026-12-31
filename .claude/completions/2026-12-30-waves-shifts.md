# 1.62.0: Simula ondate a turni, «Simulato e reale», detriti delle anomalie in Orion

- **Turni** (`engines/wave-sim.ts`: `schedule`, `play`, `divide`): tutte le divisioni delle ondate pesate, una flotta per turno, orari di invio e richiamo. Spenti di base: la ricerca senza turni dà gli stessi risultati di prima.
- **Confronto** (`engines/flights.ts`, chiave `orion.flights`): previsione salvata a «Prepara la flotta», navi e deuterio veri all'invio, perdite dai rapporti. Voto da 20 ondate in su, e verdetto sugli scafi.
- **Detriti** (issue 576, `engines/orion.ts` `splitHarvests`): deciso in lettura, vale per lo storico. I casi dubbi restano nei raid con il pulsante per spostarli.
- **Misure:** 197 casi contro la ricerca completa su griglia: 185 pari o migliori, peggiore +8,5% (un piano non sicuro, dove vinceva la flotta unica). 10 ondate: 7 s, 10,8 s a 1/6 di CPU.
- **Peso:** +33 KB contro i 20 fissati; restano circa 3 KB sotto il tetto.
- **Da verificare in gioco:** rimborso del deuterio al richiamo (ora conta zero), scafi fra le ondate.
