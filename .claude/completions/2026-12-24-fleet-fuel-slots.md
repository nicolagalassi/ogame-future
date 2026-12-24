# Avviso riserva di deuterio e giro fermo a slot pieni (1.42.0)

- `warnReserve` / `reserveInForce` in `src/modules/fleet/index.ts`: riga ambra a pagina 1 e 2, solo avviso; rispetta «Dove valgono le riserve», niente per le spedizioni.
- `slotsFull` / `stoppedNote`: l'ultimo slot flotta ferma il giro; il motivo passa alla pagina dopo con sessionStorage (un minuto, una volta).
- Test in `tests/fleet-stories.test.ts`; 2.000 storie senza rotture; 64 viste senza difetti.
