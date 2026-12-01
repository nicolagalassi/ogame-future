# Orion, simulatore: giocatore in attacco, anomalia in difesa (0.3.209)

- `waveSimPrefill`: lato 0 il giocatore (ricerche, classe, bonus come per la posta; navi da aggiungere nel
  simulatore), lato 1 l'anomalia con navi, difese, ricerche e bonus del JSON dell'ondata.
- Difese: `defenses` letto come mappa (id → {amount} o numero) o come lista ({technologyId|id, amount}); id ≥ 400
  trovati tra le navi vanno nelle difese. Finora visto solo `[]`: **da verificare** su un'ondata con difese.
- Testo del pulsante aggiornato in 4 lingue.
