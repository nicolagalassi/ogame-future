# Invio flotta: risorse allineate, «Tutto» a icona, navi mancanti in rosso — 1.19.6 su `fixes` (2026-12-08)

- Risorse su due colonne: metallo e cristallo, sotto deuterio e i tasti «Tutto» (icona `all`, tre strati nei colori delle risorse, larga quanto il simbolo) e gomma.
- Nave da carico assente: mostra in rosso quante ne servirebbero (`cargoMix(...).missing` da sola), suggerimento `fleet.send.cargoNone` in 4 lingue. Test in tests/fleet.test.ts.
- `input.fut-fin`: la regola del gioco `input[type=text]` (20px content-box) vinceva su `.fut-fin`; sul telefono i campi ora sono 40px come i tasti. `input.fut-fin:focus` tiene lo sfondo scuro (il gioco lo faceva quasi bianco: testo bianco su bianco).
- Verificato nel browser dev: PC e telefono simulato (390px, pointer coarse), foto ritagliate sul pannello.
- Main congelato: PR verso `fixes`.
