# Velocità al 5% per il Generale — v0.3.193

**Richiesta (Nicola):** «da general bisogna prevedere anche le opzioni di fleet 5% 15% etc.»

## Cosa cambia
- `engines/fleet.ts`: `GENERAL_CLASS`, `speedSteps(half)` (10..100 o 5..100) e `nearestSpeed(percent, half)`.
- `data/fleet-dispatcher.ts`: `useHalfSteps` nel tipo del dispatcher e `halfSpeedSteps(doc, fd?)`: usa il flag del gioco sulla pagina flotta, altrove il meta `ogame-player-characterclass-id` (2 = Generale).
- `modules/fleet/actions.ts`: `setSpeedBar` imposta mezzi passi (1.5 = 15%) per il Generale e arrotonda al 10% per le altre classi (un 15% salvato diventa 20%).
- Menu velocità di Trasporto/Schiera (Impostazioni → Flotta) e del Fleetsave (regole del corpo): 20 voci per il Generale.
- `futspeed` del giro fleetsave accetta i multipli di 5.

## Prova
- Gioco (s808-en, account Generale): `useHalfSteps: true`, passi della barra 0.5…10; `setValue(1.5)` sulla barra del gioco → step 1.5 selezionato; entrambi i menu mostrano 20 voci (5%, 10%, 15%…).
- Test: `tests/fleet.test.ts` (passi, arrotondamento, rilevamento classe, deploy al 15%, URL del giro). `npm run check` ok; bundle 1 251 721 / 1 300 000 byte.
