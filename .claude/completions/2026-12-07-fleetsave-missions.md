# 2026-12-07 — Fleetsave: missione per prima, sistema +N/-N, ore di stazionamento, schieramento sui propri corpi (1.16.0)

Richiesta di Nicola sul modulo del fleetsave:
- sistema relativo (+1, -1…);
- missione da impostare per prima, con i parametri che dipendono da essa.

Missioni da offrire: Spionaggio (da togliere presto), Raccolta, Colonizzazione, Stazionamento, Schieramento.

## Cosa è cambiato
- `engines/fleet.ts`:
  - `FLEETSAVE_MISSIONS = [6, 8, 7, 5, 4]`;
  - `fleetsaveType(mission)`: Raccolta → campo detriti, Stazionamento → luna, altrimenti pianeta;
  - `parseSystem` e `systemText` per «185», «+1», «-2», vuoto;
  - `wrapSystem`, estratto da `expeditionSystem`: gira se l'universo è circolare, altrimenti si ferma ai bordi;
  - `resolveTarget(save, origin, universe)` applica `systemDelta`;
  - `FleetsaveProfile` ha i campi facoltativi `systemDelta` e `hold`, salvati solo se diversi da 0, così due fleetsave uguali restano uguali per badge e «Copia su…».
- Modulo del fleetsave (`fleet/index.ts`):
  - Ordine dei campi: missione, (selettore dei propri corpi), galassia, sistema, posizione, tipo, (ore), velocità.
  - Il tipo cambia solo quando il giocatore cambia la missione: aprendo un corpo resta quello salvato.
  - Ore di stazionamento solo per Stazionamento, da 0 a 32, predefinito 0.
  - Schieramento: `bodyPicker` dei propri pianeti e lune, il corpo modificato escluso; compila coordinate e tipo.
  - Sistema con tastiera di testo, perché il tastierino numerico del telefono non ha i segni. Un valore illeggibile è segnato (`aria-invalid`) e lascia salvato quello di prima.
  - Un corpo salvato con una missione non più offerta (Trasporto, Spedizione, Attacco) la tiene come ultima voce della sua tendina: nessun dato riscritto.
  - Lista, badge e tooltip del tasto Fleetsave mostrano la destinazione calcolata dal corpo.
- `fleet/actions.ts`: con Stazionamento, `setHoldingTime` scrive le ore sia nel dispatcher (`holdingTime`) sia nella tendina `#holdingtime` del gioco.
- Testi in quattro lingue: suggerimento del fleetsave con +1/-1 e i nomi delle missioni come li scrive il gioco, ore, «Tuo pianeta o luna».

## Verifiche
- Codice del gioco letto nel Chrome dev (s808, v13.2.1):
  - `updateHoldingTime` legge `#fleet2 #holdingtime`;
  - `getHoldingTime` vale solo per le missioni 5 e 41;
  - opzioni 0, 1, 2, 4, 8, 16, 32, predefinita 1.
- Prova in gioco: la tendina messa a 0 in pagina 1 resta 0, ed è lo stesso elemento, dopo Avanti premuto da Nicola.
  - La missione 5 non c'era perché la destinazione era una sua luna: lo Stazionamento va solo su amici e alleati.
  - Il codice del gioco ricalcola le ore da quella tendina quando la missione è valida.
- Scheda Fleetsave e Bersagli guardate in gioco con i dati veri: lista lune con «1:43:16 ☾ · Stazionamento · 40%», modulo con «Ore di stazionamento 0 h».
- Test nuovi:
  - motore: `parseSystem`, `systemText`, `wrapSystem` circolare e no, `resolveTarget` con delta, missioni e tipi;
  - modulo: missione per prima, tipo per missione, ore, sistema +1 e non valido, lista calcolata, selettore dello schieramento.
- `npm run check` verde.

## Seguito (1.16.1)
Nicola: in Schieramento il selettore «Tuo pianeta o luna» usciva dal riquadro a destra.
- Causa: la mia regola `.fut-fgrid .fut-fpickto` perdeva contro `.fut-fgrid.wide .fut-ffield`, che fissa la seconda colonna a 130px. Il pulsante, largo almeno 220px, sbordava.
- Correzione:
  - selettore più specifico;
  - pulsante largo 260px che si stringe se serve;
  - lista allineata al bordo destro;
  - su telefono etichetta sopra e pulsante su tutta la riga.
- Misura in gioco: pulsante 761–1021px dentro un riquadro di 442–1034px. Pagina di prova a 1400 e 390px.
