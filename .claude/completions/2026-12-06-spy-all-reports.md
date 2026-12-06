# Tabella spiate: una riga per spiata (1.13.0)

- Nicola (2026-12-06): «non è una lista dei bersagli, è una lista delle spiate: me le devi mostrare tutte». Prima
  la tabella teneva solo l'ultima spiata per pianeta o luna: tre spiate della stessa luna davano una riga.
- `engines/raids.ts`: la tabella è per id del rapporto (`byReport` richiave al volo quelle salvate per bersaglio,
  senza migrazione). `targetRows` segna `latest` sull'ultima spiata di ogni bersaglio.
- Tabella: ogni spiata ha la sua riga; quelle superate da una più recente dello stesso bersaglio sono attenuate
  (`.old`, tooltip «C'è una spiata più recente…») e il bottino in testa e in fondo conta solo le ultime.
- Cestino: toglie quella spiata (`spy.dismissed` per id del rapporto); le rimozioni salvate per bersaglio prima
  di oggi valgono ancora come allora.
- Provato sull'account di Nicola (s284-it): le tre spiate della luna 2:12:8 sono tutte in tabella.
