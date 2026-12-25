# Revisione delle impostazioni (1.46.0, 2026-12-25)

- **Test permanente:** `tests/settings-map.test.ts` preme ogni controllo di ogni scheda: salvato, rimostrato, nel backup, dimenticato da «Azzera». Un'impostazione nuova che manca da `CARRY_COPY` lo fa fallire.
- **Errori corretti:** chiavi mancanti in «Azzera» (`dock.journal`, `spy.highlight`, `spy.sendTo`, `orion.sort`, `dash.scrapStore`); scelte vecchie riscritte dopo «Azzera» o un import (`settingsAgain` in main); fuoco della tastiera perso a ogni scelta; clic perso dopo una soglia scritta; «Riepilogo sopra i pianeti» attivo a riepilogo spento.
- **Ordine:** nuova scheda `journal` («Diario e promemoria»); Bersagli in `galaxy`; Aspetto con il menu pianeti sotto «Schermo».
- **Anteprime:** `cardPreview` (planet-menu) disegna la scheda vera di un pianeta; riepilogo accanto alla sua scelta (`withPic`).
- **Non fatto:** anteprima delle righe dei pianeti (dipendono dagli stili del gioco, una copia nella finestra non sarebbe fedele). «Riserve» resta a 2,04 schermate: è la tabella per pianeta e luna. Sul telefono «Menu pianeti» è a 2,9 schermate.
