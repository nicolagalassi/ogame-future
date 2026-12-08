# 2026-12-08 — Salta questo corpo: dove vale, Salta nella barra in basso, tasto Flotta (non pubblicato)

Richieste di Nicola (2026-12-08):
- su un corpo senza navi, la striscia con Salta stava in cima alla pagina e non dove sta la flotta;
- da telefono, Salta nella barra in basso;
- «Salta questo corpo» valeva solo per le spedizioni: va scelto come per le riserve, tra spedizioni, fleetsave e Accentra;
- da telefono, sulla panoramica, un tasto per andare alla flotta;
- non era chiaro a cosa servisse il mirino.

## Cosa è cambiato
- Corpo senza navi: la striscia ora sta subito sopra il riquadro «Impossibile inviare la flotta» (`#warning`), dove di solito c'è l'elenco delle navi.
  - Se il riquadro manca, resta in cima come prima.
- «Dove vale Salta questo corpo», in Impostazioni → Riserve, sotto «Dove valgono le riserve».
  - Un interruttore per Spedizioni (acceso di default), Fleetsave e Accentra (trasporto e schieramento).
  - Il dato è `FleetSettings.skipIn`; senza valore salvato vale `['expedition']`, quindi non serve migrare niente.
  - `engines/fleet.ts roundSkips(mode, settings)` dà i corpi da saltare per quel giro; i quattro punti di `fleet/index.ts` passano tutti da lì.
  - `repeat.ts nextInRound` va avanti un corpo alla volta: un giro finisce sul primo corpo anche se quel corpo è segnato da saltare, e non gira all'infinito.
  - Il fleetsave ora ha Salta (`SKIPPABLE`); prima un giro di fleetsave su un corpo vuoto non poteva andare avanti.
- Barra in basso:
  - Salta ha un nome e compare solo quando il giro ha un corpo successivo: `registerActions` accetta `null` per togliere un'azione, e `drawSkip` la registra ogni volta che ridisegna.
  - Salta è il primo dei tasti flotta, così su un telefono si vede senza scorrere.
  - Bersagli non compare nella pagina flotta (apre la galassia, e lì rubava spazio).
  - Nuovo tasto «Flotta» (`page.fleet`, lettera F) su tutte le pagine tranne quella della flotta; il mirino ora si chiama «Bersagli».
- Testi in quattro lingue: suggerimento e nome dell'interruttore, testo del corpo vuoto, suggerimento di Salta sul corpo vuoto, tabella nuova, nomi dei tasti.

## Verifiche
- Test:
  - giro con corpi da saltare in Accentra e fleetsave, primo corpo segnato, `roundSkips`;
  - tabella del salto nella scheda Riserve;
  - striscia subito prima di `#warning`;
  - barra touch con Salta tolto da `null`, Flotta e Bersagli;
  - `fleetPageUrl`.
- Due test cambiati: `Behavior-Changed`.
- Nel gioco, Chrome dev:
  - luna vuota in un giro di spedizioni, su PC e telefono (390 px);
  - barra della panoramica: ← → Flotta | Bersagli;
  - barra della flotta in un giro: Salta per primo, l'ultimo tasto (Fleetsave) si vede a metà e la barra scorre;
  - tabella nella scheda Riserve, su PC e telefono.
- Niente inviato: solo pagine aperte e moduli preparati.
