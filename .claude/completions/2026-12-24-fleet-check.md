# Controllo completo della flotta (1.41.1)

- Issue #485–#495, tutte con test in `tests/fleet-stories.test.ts` (13 falliscono sulla 1.41.0).
- `tests/fleet-game.ts`: finto modulo flotta del gioco. `tests/fleet-stories.ts`: storie casuali con seme (150 in `npm run check`, 10.000 a mano: 0 rotture; sulla 1.41.0 112 su 1.050).
- Trasporto/Schiera (destinazione, risorse, cargo accesi) vive nella memoria della pagina (`setPageSend`), non più nelle impostazioni salvate.
- `LoadedCargo.load` è la regola del carico: si riapplica quando cambiano navi o carburante.
- Niente attesa prima di preparare: `keepAim` tiene il bersaglio, `holdWhileChecking` trattiene solo «Avanti».
- Dal vivo: 3 flotte vere (trasporto, schieramento sulla propria luna, spedizione), uguali al mostrato; riserva di 5.000.000 esatta a ogni velocità, senza invio.
