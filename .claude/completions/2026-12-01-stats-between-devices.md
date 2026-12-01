# Statistiche tra dispositivi; via «Da un altro universo» (0.3.210)

- Impostazioni → Dati → «Unisci statistiche» (Importa): legge il backup di un altro dispositivo e ne scrive SOLO le
  statistiche (`isStatsKey` = chiavi di `MERGERS` in engines/merge: diario, storico, archivio/ledger/moltiplicatori/
  ignorate Orion), unite record per record (`mergeStored`). Impostazioni, piano, bandierine restano.
- «Backup dati»: ripristino completo come prima (le altre chiavi diventano quelle del file), testo chiarito.
- Un solo campo file per i due import; messaggio comune «{n} valori importati».
- Rimosso «Da un altro universo» (richiesta di Nicola): righe nelle Impostazioni, collegamento in main.ts, testi.
  Restano `engines/carry-over.ts` (costanti usate da reset.ts) e `tests/carry-over.test.ts`: il floor-guard
  blocca la cancellazione di un file di test; toglierli è una decisione di Nicola.
- Dimensione: main era a 1.299.086 / 1.300.000; con la rimozione il dist scende a ~1.289.600.
