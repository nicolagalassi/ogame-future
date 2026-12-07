# 2026-12-07 — Fleetsave in una scheda sua nelle Impostazioni (1.15.0)

Richiesta di Nicola: le impostazioni del fleetsave finivano nella scheda Riserve, un po' nascoste; da portare fuori o in un altro menu.

## Cosa è cambiato
- Impostazioni: nuova scheda «Fleetsave» subito dopo «Flotta».
  - Stessa lista di corpi di Riserve (Pianeti / Lune), con colonne Destinazione, Missione, Velocità, Navi e Risorse lasciate a casa.
  - Un corpo senza nessun fleetsave mostra un solo «da impostare» su tutta la riga, non una fila di trattini.
  - Un tocco apre il corpo: solo il riquadro Fleetsave, già aperto, con «Copia su…».
- Riserve: senza la colonna e il riquadro del fleetsave; restano navi, risorse, portale e la tabella «Dove valgono le riserve».
- `fleet/index.ts`:
  - `bodyRulesPanel` e `reserveEditor` prendono `kind: 'reserves' | 'fleetsave'`.
  - Ogni editor salva solo la sua parte del profilo, sul profilo riletto al momento. Con le due schede aperte nella stessa finestra, una non cancella i valori dell'altra.
- Il tasto Fleetsave della barra flotta, senza un fleetsave impostato, apre la nuova scheda. Lo fa anche il passo «fleetsave» della Guida.
  - «Regole» della barra e la riserva del portale aprono ancora Riserve.
- Testi aggiornati in quattro lingue:
  - titoli dell'editor;
  - errore «nessun fleetsave»;
  - suggerimento di Regole;
  - passi del tour flotta 2 e 10;
  - suggerimento del passo fleetsave.

## Verifiche
- Test nuovi:
  - lista della scheda Fleetsave: colonne, corpo senza destinazione, riga vuota;
  - editor con il solo riquadro Fleetsave;
  - salvataggio incrociato: una riserva cambiata non tocca il fleetsave, e il contrario.
- Il test della lista Riserve è aggiornato alle colonne nuove: trailer `Behavior-Changed`.
- `npm run check` verde.
- Chrome dev chiuso: le Impostazioni sono state montate in una pagina di prova con dati finti e fotografate in Chrome headless a 1400 e 390px (lista Fleetsave, corpo aperto, Riserve).
