# Schede per gli store

Testi pronti da incollare: Chrome Web Store, AMO (Firefox), Greasy Fork, OpenUserJS. Chrome Web Store e AMO si
caricano **insieme alla richiesta di toleration** (un ToolDev, 2026-12-08: docs/PUBLISHING.md); Greasy Fork e
OpenUserJS dopo la toleration. Stato al 2026-12-08 (1.17.1).

## Comune a tutti

- **Nome:** Future for OGame
- **Riassunto** (max 132 caratteri, = `description` del manifest):
  Plan and grow your OGame account inside the game's pages: plan, ROI, board, planet menu, fleet, journal, Orion.
- **Licenza:** MIT (LICENSE, terze parti in NOTICE)
- **Sito:** https://github.com/nicolagalassi/ogame-future
- **Supporto:** https://github.com/nicolagalassi/ogame-future/issues
- **Informativa privacy:** https://github.com/nicolagalassi/ogame-future/blob/main/docs/PRIVACY.md
- **Icona:** `src/extension/icons/icon-128.png` (già nel pacchetto)
- **Schermate (da fare in gioco):** 1280×800, angoli vivi, senza bordi; da 1 a 5. Proposta: plancia, piano/ROI, menu
  pianeti con lune, flotta con i pulsanti, diario spedizioni. Tile promozionale piccola 440×280 (facoltativa, ma
  senza le schede escono dopo): dal banner `docs/brand/future-banner.png`.

### Descrizione lunga (inglese)

> Future adds the planning and overview tools a serious OGame player needs, right inside the game's own pages.
>
> • Plan and ROI: a construction plan for each planet, the cheapest next investments, payback times and values in MSU.
> • Board: production, storage, queues, mines, facilities, lifeforms, ships and defences across all planets and moons.
> • Planet menu: each planet next to its moon, with resources, construction timers and fleets in flight.
> • Fleet: cargo, reserves, fleetsave and transport buttons that fill in the game's own form. You always press Send yourself.
> • Inbox and journal: report summaries, a spy table, an expedition and raid journal with daily totals.
> • Galaxy and targets: system summary, player marks, a target list and a player card.
> • Project Orion: anomaly profitability, lithium planning and an archive.
> • Italian, English, French and German; a touch bar for phones.
>
> Built to the OGame team's tool rules: no automation (one click is at most one game action), no polling, no
> automatic alerts, nothing hidden or covered in the game's ads, Merchant or Shop. Your data stays in your browser;
> optional team services (PTRE) receive data only after you turn them on.
>
> Free, open source (MIT) and readable: https://github.com/nicolagalassi/ogame-future
> Future is not made, run or endorsed by Gameforge or the OGame team.

### Descrizione lunga (italiano)

> Future aggiunge gli strumenti di pianificazione e di sintesi che servono a chi gioca a OGame sul serio, dentro le
> pagine del gioco.
>
> • Piano e ROI: un piano di costruzione per ogni pianeta, gli investimenti più convenienti, i tempi di rientro e i valori in MSU.
> • Plancia: produzione, depositi, code, miniere, strutture, forme di vita, navi e difese di tutti i pianeti e le lune.
> • Menu pianeti: ogni pianeta accanto alla sua luna, con risorse, timer delle costruzioni e flotte in volo.
> • Flotta: carico, riserve, fleetsave e pulsanti di trasporto che compilano il modulo del gioco. L'invio lo premi sempre tu.
> • Posta e diario: riassunti dei rapporti, tabella spiate, diario di spedizioni e razzie con i totali del giorno.
> • Galassia e bersagli: sintesi del sistema, segni sui giocatori, lista dei bersagli e scheda giocatore.
> • Progetto Orion: redditività delle anomalie, piano del litio e archivio.
> • Italiano, inglese, francese e tedesco; barra touch per il telefono.
>
> Rispetta le regole del team OGame per gli strumenti: niente automazione (un clic è al massimo un'azione di gioco),
> niente richieste periodiche, niente avvisi automatici, nulla di nascosto o coperto tra pubblicità, Mercante e Shop.
> I dati restano nel browser; i servizi di team facoltativi (PTRE) ricevono dati solo dopo che li attivi.
>
> Gratis, open source (MIT) e leggibile: https://github.com/nicolagalassi/ogame-future
> Future non è realizzato, gestito o approvato da Gameforge o dal team OGame.

## Chrome Web Store

Account: https://chrome.google.com/webstore/devconsole (registrazione una tantum a pagamento: verificato. Da verificare
nella console: verifica dell'identità e, per l'UE, dichiarazione di commerciante o non commerciante. La dichiarazione è
tua: Future è gratis, ma il link Ko-fi delle donazioni va tenuto presente quando rispondi).

- **Pacchetto:** `dist/future-for-ogame-<versione>.zip` (`npm run package:extension`).
- **Categoria:** Giochi, o la più vicina nell'elenco della console (nome non verificato). **Lingua:** inglese, con la scheda italiana in più.
- **Scopo unico:** «Adds planning and overview tools for the browser game OGame inside the game's own pages.»
- **Giustificazione dei permessi:**
  - `storage`: «Keeps the player's plans, journal and settings, and the game data Future has read, locally.»
  - `unlimitedStorage`: «The expedition journal and the galaxy positions seen grow over months past the 10 MB default.»
  - Accesso agli host (`https://*.ogame.gameforge.com/game/*`, solo come content script): «Future runs only on OGame's game pages, where it adds its tools.»
- **Codice remoto:** No. Tutto il codice è nel pacchetto; le richieste di rete leggono solo dati (XML/JSON).
- **Uso dei dati** (riquadri da spuntare): «Contenuti del sito web» (rapporti di spionaggio e sistemi della galassia
  inviati a PTRE, solo con la team key e su scelta del giocatore). Spuntare anche «Informazioni di
  autenticazione»: la team key PTRE, che parte verso PTRE a ogni chiamata del team (come nel manifest per Firefox). Spuntare le tre certificazioni (nessuna
  vendita, nessun uso estraneo allo scopo, nessun uso per credito).
- **Informativa privacy:** l'URL sopra.

## AMO (Firefox)

Account: https://addons.mozilla.org/developers/ (gratis, accesso con account Mozilla; da verificare se chiede
l'autenticazione a due fattori per pubblicare).

- **Pacchetto:** lo stesso zip di Chrome. **Sorgente:** `dist/future-for-ogame-<versione>-source.zip` (stesso comando).
- **Distribuzione:** «On this site» (elencata su AMO).
- **Categoria:** Games & Entertainment (nome non verificato). **Tag:** ogame, game, planner.
- **Dati dichiarati nel manifest** (obbligatori, Nicola 2026-12-08): `websiteContent` (rapporti e galassia a PTRE) e
  `authenticationInfo` (la team key PTRE). Firefox li mostra all'installazione; la scheda AMO li riprende da lì.
- **Note per il revisore** (campo «Notes to Reviewer»):

> future.js and bridge.js are generated by esbuild from the TypeScript sources and are not minified.
> Build: Linux, Node.js 26.13.1 and npm 12.2.3 (the versions this package was built with).
> Commands, from the root of the source zip:
>   npm ci
>   npm run build:extension
> The output folder dist/extension/ is the submitted package (manifest.json, future.js, bridge.js, icons, licences).
> future.js is also the userscript dist/future.user.js, rebuilt by the same command.
> Network: every request goes through src/core/guard.ts. The extension itself has no network permissions; future.js
> runs in the page (world MAIN) and calls only the game's own server, the universe's public API, PTRE's public
> rankings (ptre.chez.gg, with the universe's country and number only) and, if the player saves a team key, PTRE's
> team scripts. bridge.js only loads, writes and deletes Future's keys in storage.local.
> innerHTML warnings: innerHTML is used for Future's own constant SVG icons, and to parse HTML that comes from the
> game's own server or page into an inert <template> element, whose values are then read (src/data/events.ts,
> src/data/flights.ts).

## Greasy Fork (userscript)

Account: https://greasyfork.org (accesso con GitHub). Regole lette il 2026-12-08 (code rules e «rewriting»), tranne
la sincronizzazione da URL, segnata sotto:

- Codice non minificato e non offuscato: sì (`constraints.mjs dist`). Limite 2 MB: il file pesa 1,66 MB (tetto nostro 1,70 MB).
- Greasy Fork **riscrive `@updateURL` e `@downloadURL`** verso sé stesso nella copia che serve: chi installa da lì
  si aggiorna da lì. Non serve cambiare l'intestazione e lo `@updateURL` GitHub resta per chi installa dal README.
- Vietato presentare un indirizzo di download alternativo *nella scheda* con l'intento di portare gli utenti
  altrove: nella descrizione niente link al file raw di GitHub (il link al repository va bene).
- Pubblicazione: «Post a script». **Non verificato:** se si può importare e sincronizzare in automatico dall'URL
  `https://raw.githubusercontent.com/nicolagalassi/ogame-future/main/dist/future.user.js` (ed eventualmente con
  il webhook di GitHub); da controllare nella pagina di amministrazione dello script. Altrimenti ogni versione si
  carica a mano.
- Antifeature: nessuna (il link facoltativo a Ko-fi non rientra tra pubblicità, tracciamento o pagamenti).
- Descrizione: la descrizione lunga inglese sopra, più la riga di installazione «Requires a userscript manager such as Tampermonkey».

## OpenUserJS (userscript): scelta aperta

OpenUserJS vuole che `@updateURL` punti al suo `.meta.js` (`https://openuserjs.org/meta/<utente>/<script>.meta.js`).
In «lockdown» rifiuta di servire gli script che non lo fanno. Il nostro `@updateURL` punta a GitHub e non va toccato:
cambiarlo staccherebbe gli aggiornamenti di chi ha installato da GitHub. Le strade possibili:

1. **Solo Greasy Fork (consigliata):** OpenUserJS si salta.
2. Una copia per OpenUserJS con intestazione diversa, prodotta dal build: un secondo file da mantenere, e chi la
   installa resta su OpenUserJS per sempre.
3. Caricare il file così com'è: sconsigliato dal sito, e se torna il lockdown non viene servito.
