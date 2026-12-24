# Diario completo rifatto (1.41.0)

Bozza B scelta da Nicola: risultato a sinistra, dettagli a destra, uguale per le cinque schede.

- `journal-parts.ts`: i pezzi comuni (risultato, righe, grafico piccolo, navi, tabelle, disegni delle fonti).
- `journal-view.ts` e `orion-view.ts`: ogni scheda restituisce `{ side, main, wide? }`, solo dati.
- `journal-style.ts`: lo stile della finestra, tolto da `style.ts`.
- Finestra alta 680 px su PC; scorre solo il foglio, e ridisegnando tiene posizione e tastiera.
- Tutto in un'ora o in un giorno: una riga al posto del grafico, tranne in «Tutto» (il grafico copre solo 30 giorni).
- Inventario: numeri di prima e di dopo confrontati su 75 viste; 2.400 viste misurate in 4 lingue e 4 temi.
- Da fare: la guida del sito mostra ancora il Diario vecchio.
