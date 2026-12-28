# Sito e guide riallineati a Future di oggi (1.55.0, 2026-12-28)

- Guide nuove: Project Orion, Bersagli, Sincronizza (`modules/guide`, `tour.*`). «?» nella lista Bersagli; in Impostazioni › Sincronizza il «?» apre la sua.
- `startWhenReady` aspetta la superficie intera (4 s al massimo): in galassia la guida partiva sulla sola barra, 1 passo su 5.
- Impostazioni su telefono: il «?» torna alla lista prima della guida. Velo fino al bordo dello schermo, senza sfocatura sui touch.
- Controlli contro le foto e i passi vecchi:
  - `tests/site-points.test.ts` (in `npm run check`): ogni nome indicato da guide, foto e video è scritto nel codice.
  - `npm run site:fresh`: impronta del codice di ogni finestra fotografata (`site/taken.json`); 0 prima di andare online. Fuori da `check`, o fermerebbe ogni rilascio.
  - `node site/tours.mjs`: percorre ogni guida su PC e telefono.
- Il browser di prova apre solo Singularity (`scripts/dev-browser.mjs`, `site/browser.mjs`); niente riprese con un attacco in arrivo.
- Dati: Diario e tipi di anomalia vengono dagli account precedenti di Nicola su Singularity, ancora in quel browser (`fillJournal`). Le card di Orion con le anomalie non si vedono: serve una scansione, che costa litio e la fa il giocatore.
- Il sito non è pubblicato: descrive anche guide che su main non ci sono.
