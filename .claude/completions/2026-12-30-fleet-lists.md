# Riepilogo flotte e flotte in volo (1.63.0)

- `src/modules/movement/lists.ts`: veste `#eventContent` e `#movementcomponent`; opzione `fleet.shortExpeditions` (Impostazioni, Aspetto), interruttore `fleet.compactList` sulla pagina, filtri solo in memoria.
- Il gioco riscrive `className` delle righe del riepilogo (righe alterne): lo stato sta in `data-fut` e `data-fut-gone`, mai in una classe.
- Fine esplorazione = riga di andata con id N, propria, missione 15, con la riga di ritorno N+1 della stessa flotta. Nel dubbio resta.
- Sosta = `.fleet_icon_forward_end`; ritorno = `data-return-flight` non vuoto.
- Misure: 73 → 38 px per flotta; 42 flotte, caso peggiore 33 ms a CPU 6 volte più lenta; contrasto ≥ 4,5:1 nei 4 temi.
- Peso: +17,8 KB (obiettivo 12, non raggiunto).
