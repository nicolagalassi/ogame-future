# Orion: rarità e riquadro compatto delle missioni (2026-12-11)

## Richieste di Nicola

- «MSU per h di missione» nel menu Ordina e «se esce basso» da togliere («non è mai successo»).
- La rarità dei tipi di missione dai dati di OGame Utilities («Simulazione scansioni»), con i crediti e il link allo
  strumento, che è di un amico.
- «Un bel redesign compatto» del riquadro di Future sotto le missioni in corso. Scelta: tre righe.

## Fatto

- **1.23.0 (PR #338).** Rarità comune / rara / rarissima e «1 su N» su ogni scheda, scelta «Rarità» nel menu,
  crediti sotto il riquadro del litio. Tolti l'ordine per ora di missione e tutto il tiro basso (`rollOf`, `LOW_ROLL`,
  `roll`). Dati in `src/data/orion-rarity.ts`.
- **1.23.1.** Riquadro delle missioni in tre righe:
  - in alto il valore, il totale e la rarità a destra;
  - «Intera»: ricompense previste e costo in litio, con le ore di produzione accanto (al netto del litio reso, come
    dice il suggerimento);
  - «Ora»: MSU, litio e navi pronte come immagini del gioco con il numero.
  La stima delle altre ricompense passa nel suggerimento del totale.

## Limiti

- **Nomi delle missioni.** La rarità si trova dal nome: tutti in italiano, quattro in inglese, nessuno in tedesco e
  francese. Una missione rinominata non ha rarità.
- **Prova del riquadro delle missioni.** Fatta solo su schede costruite a mano: in inglese nel browser di prova, con i
  dati Orion dell'account salvati e poi rimessi identici, e in italiano con una pagina HTML generata dal codice.
  Nessuna missione vera era in corso.
- **Telefono.** Il nome delle navi e la stima delle altre ricompense si vedono solo nei suggerimenti, che sul telefono
  non si aprono.
