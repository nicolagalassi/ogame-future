# Sovrapposizioni: pulsante del gioco nel dettaglio, «Completa l'invio» nel Piano (1.9.2)

- Dettaglio ricerca/edificio (`src/modules/tech/style.ts`):
  - Il pannello di Future lascia 138px a destra, ma il pulsante del gioco («Ricerca», circa 143px) copriva la colonna «Mancano».
  - Ora `.build-it_wrap` è scalato a 0.8 (origine in basso a destra), e il pulsante con MO a 0.9 dentro, così resta a 0.72 come prima.
  - Le unità non cambiano: il loro pannello lascia già 158px.
  - Misura in gioco: prima il pulsante iniziava a 920px col pannello che finiva a 933px; ora inizia a 949px.
- Piano di costruzione:
  - Etichetta corta `plan.completeShort` («Completa / Complete / Compléter / Ergänzen»).
  - `plan.complete` resta per i suggerimenti, e il title del pulsante ha sempre l'etichetta intera.
  - Colonna azioni da 158 a 172px (`.group.body` e `.sec`). Il pulsante non esce dalla colonna (`min-width: 0`, ellissi sullo span).
  - Restano con «…» solo «Bring 12 picked», «Apporter 12 choisis» e «12 gewählte bringen».
- Da fare (c'era già prima): da telefono le righe del Piano non hanno una disposizione stretta, e i chip si sovrappongono alle cifre.
