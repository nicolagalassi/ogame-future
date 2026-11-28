# Scheda giocatore: punti dalla classifica del gioco (v0.3.191)

- `engines/live-ranks.ts`: `recordRanks` salva per giocatore e categoria punti, posizione e ora della lettura
  (chiave `hs.ranks`, i 2000 giocatori letti più di recente); `latestScores` mette al posto dei punti
  dell'API quelli letti in classifica dopo il file dell'API (`updated`, altrimenti `at`).
- `data/highscore.ts`: `type` della classifica sullo schermo. Generale, economia, ricerca e forme di vita
  dal tasto attivo; il militare solo con `currentType === 3` della pagina (come OGLight), così le
  sottoclassifiche (costruiti, distrutti, persi, onore) non si scambiano per i punti militari.
- `modules/highscore`: a ogni tabella disegnata registra le righe e ridisegna la barra laterale aperta.
- Barra laterale (scheda giocatore) e riquadro al passaggio del mouse usano i punti uniti; la stima
  flotta/difese segue. Nella scheda la casella presa dalla classifica ha un tooltip con l'ora della lettura.
- Le navi restano quelle dell'API: la classifica non le mostra.
- Non verificato in gioco che `currentType` segua il cambio di categoria senza ricaricare la pagina.
