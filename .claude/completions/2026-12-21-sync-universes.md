# 2026-12-21: sincronizzazione, universi scelti (1.32.0, 1.32.1)

- **#400, `blocca`:** il dispositivo che si collega ora legge e invia nello stesso clic (`runSync` a giri, al massimo 3). Il bug sul telefono di Nicola resta `da verificare` sui suoi dispositivi.
- **Scelta degli account:** sta in `future:synced.accounts` (un campo per `universo:giocatore`).
  - Un account escluso non viene mai letto come cancellato: `baseFor` lo toglie dalla base.
  - Un account aggiunto viene riletto da `since` 0.
  - L'account aperto entra nella scelta durante il collegamento e al caricamento della pagina, salvo che sia stato escluso.
- **Impostazioni › Dati:** `forgetAccount` toglie l'account dalla scelta e poi cancella i suoi dati solo qui.
- **Nomi degli universi:** stanno in `future:synced.names`, perché per i server chiusi il nome non è più leggibile dalla pagina.
- **Cassetta vera di Nicola:** creata con la 1.31.x, quindi senza scelta degli universi. Gli universi vecchi restano sul server finché non si fa «Cancella dal server» e si crea un codice nuovo. Il browser di sviluppo vi aveva inviato 4 valori, poi è stato scollegato.
