# 2026-11-29 — Portale: via i campi «restano», il pulsante apre le Regole della luna

- `src/modules/fleet/jumpgate.ts`: tolta la modalità di modifica (campo per nave nel dialogo del salto). Restano la barra «Restano qui N navi», l'interruttore e il «−N» sotto le navi trattenute.
- Il secondo pulsante apre Impostazioni › Pianeti e lune sulla luna corrente (`openFutureSettings('bodies')` passato da main.ts), dove la sezione Portale imposta la riserva. Scelta di Nicola: un solo posto per le riserve.
- i18n: `fleet.jumpgateEdit` riscritto, `fleet.jumpgateStay` rimosso.
- Verifica: npm run check; in gioco (luna di Roshar): dialogo senza campi, «−50.000» sul Cargo leggero, pulsante apre le Regole con Portale. Un valore cambiato nelle Regole vale alla prossima apertura del portale.
