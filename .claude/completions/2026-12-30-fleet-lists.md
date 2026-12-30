# Riepilogo flotte e flotte in volo (1.63.0)

- `src/modules/movement/lists.ts`: veste `#eventContent` e `#movementcomponent`; opzione `fleet.shortExpeditions` (Impostazioni, Aspetto), interruttore `fleet.compactList` sulla pagina, filtri solo in memoria.
- Il gioco riscrive `className` delle righe del riepilogo (righe alterne): lo stato sta in `data-fut` e `data-fut-gone`, mai in una classe.
- Fine esplorazione = riga di andata con id N, propria, missione 15, con la riga di ritorno N+1 della stessa flotta. Nel dubbio resta.
- Sosta = `.fleet_icon_forward_end`; ritorno = `data-return-flight` non vuoto.
- Misure: 73 → 38 px per flotta; 42 flotte, caso peggiore 33 ms a CPU 6 volte più lenta; contrasto ≥ 4,5:1 nei 4 temi.
- Caratteri: quelli del gioco (1.63.1, Nicola: lo stretto a 12 px si leggeva peggio). La larghezza dipende dal computer: provare anche con un font largo come Verdana.
- Peso: +17,8 KB (obiettivo 12, non raggiunto).
- 1.63.2: nomi interi dal tooltip del gioco, colonne fisse, icona di volo del gioco, «(R)» tolto dove c'è già «Ritorno», avvisi dei promemoria in un solo riquadro. Lo sfondo delle celle non va azzerato: è l'icona di volo.
