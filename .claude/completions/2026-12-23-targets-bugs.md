# Bersagli: letture nel sistema sbagliato, stato vecchio (1.35.17)

- `readGalaxy` prende il sistema dalle righe (`tableSystem`: tooltip e link del gioco), non dalle caselle, che il gioco riempie prima della risposta. `proven: false` = si disegna ma non si salva e non si manda a PTRE.
- `positions.sure`: da quando le letture sono affidabili. Quelle precedenti che toglievano un pianeta lo rimettono nel giro (`recheck`), finché la galassia non lo rivede.
- `player.status` (engines/player-status): stato visto in galassia, contro `players.xml` con la sua data (`updated`). Vince il più recente.
- Un giocatore segnato dopo il disegno della tabella viene registrato subito (`rememberShown`), con l'ora del disegno.
- Il salto di pianeti con M oltre i 3 secondi (sospettato in #450) non si riproduce: il gioco non manda una seconda richiesta mentre carica.
- Prove: `tests/targets-race.test.ts`, 10.000 mosse casuali con semi fissi; sul codice di prima falliva quasi ogni sequenza.
