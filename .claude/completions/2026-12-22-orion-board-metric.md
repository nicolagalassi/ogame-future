# Classifica di Orion: la barra mostra il valore dell'ordine (1.35.10, #434)

- `boardBox` disegnava sempre `BoardRow.x` (MSU per litio). Ora usa `metric` (rankMetric) quando l'ordine non è MSU per litio o rarità.
- MSU/h di missione: «27,5M/h» nella barra, ×N piccolo in fondo. Ricompense: simbolo e ×N di quella risorsa, navi e simili «/1M» di litio. Chi non ce l'ha: «–», senza barra.
- Il colore resta il giudizio per litio. Il suggerimento della riga porta entrambi i valori.

| Before | After | Why |
| --- | --- | --- |
| Barra ×N con qualunque ordine | Barra del valore scelto | L'ordine si deve poter leggere |
| Riempimento minimo 46px | 66px per le cifre orarie | La cifra non sborda dal riempimento |
| Trattino nel colore del giudizio | Grigio | Un dato mancante non è un giudizio |
