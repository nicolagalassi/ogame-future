# Menu pianeti: riepilogo nuovo, grandezza, contrasto (1.37.0, 2026-12-24)

- `planet-menu/summary.ts`: quattro forme degli stessi dati (barra predefinita, tessere, nastro, tabella di prima); anteprima nelle impostazioni.
- Grandezza normale / +20% / +40%: `--fut-zoom` su body, `zoom` CSS su lista, barra, riepilogo e schede; il banner si sposta di altrettanto
  (zona grigia, scelta di Nicola; dichiarata in docs/PUBLISHING.md).
- Interruttori nuovi: riepilogo sopra i pianeti, alto contrasto, colonna del piano.
- Con le scelte iniziali le righe dei pianeti sono identiche alla 1.36.5, pixel per pixel.
- Prova: `bench.mjs menu` (4.096 combinazioni di interruttori, tutte le forme e grandezze, clic e tocco anche a +40%).
