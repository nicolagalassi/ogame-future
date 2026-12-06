# Coda ricerche letta di nuovo (1.13.1)

Su Veritate (s277-it), da 6:270:8 «Su luna» diceva «Nessuna risorsa da trasportare oltre la riserva».
Causa: la ricerca in corso adesso arriva in un riquadro a sé (`.planetQueues.research`, nome in `.researchName`,
«Livello: 26»), non in `.productionDetails`. `parseProductionQueue` la leggeva senza nome e senza livello.
Per questo `releaseQueued` non riconosceva Astrofisica 26 già avviata e ne teneva da parte il costo
(4,7G/9,5G/4,7G) per dieci giorni.
Correzione: il lettore usa anche `.planetQueues` e `.researchName`. Test in tests/queues-tools.test.ts con l'HTML
vero, compreso il rilascio. Provato sul browser dev: coda «Astrofisica 26», plan.queued vuoto.
