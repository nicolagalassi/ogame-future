# Schede per gli store

Testi pronti da incollare: Chrome Web Store, AMO (Firefox), Greasy Fork, OpenUserJS. I blocchi `text` si copiano così
come sono (niente `>` né a capo forzati). Chrome Web Store e AMO si caricano **insieme alla richiesta di toleration**
(decisione di Nicola, 2026-12-08: docs/PUBLISHING.md). Greasy Fork: pubblicato il 2026-12-08 (decisione di Nicola), id
609808, https://greasyfork.org/scripts/609808-future. OpenUserJS: scelta aperta, consigliato saltarlo.

**Stato (2026-12-08):** 1.19.2 inviata in revisione su Chrome Web Store (senza pubblicazione automatica: dopo
l'approvazione si pubblica a mano dalla console) e su AMO (con il sorgente). Ogni versione nuova va ricaricata a mano
in tutti e due: `npm run build:extension && npm run package:extension` dopo il commit.
**2026-12-11:** approvata su AMO, https://addons.mozilla.org/addon/future-for-ogame/ (già nel README e sul sito).
**2026-12-21:** pubblicata sul Chrome Web Store, https://chromewebstore.google.com/detail/future-for-ogame/lmaadejcnechlnfbbbdfckbgbagcijdn
(nel README e sul sito). Da qui AMO riceve da solo ogni versione nuova su main (`AMO_PUBLISH` acceso,
`docs/PUBLISHING.md`, «Firefox in automatico»); Chrome lo stesso dal job `chrome` («Chrome in automatico»), acceso con `CWS_PUBLISH`.

## Comune a tutti

- **Nome:** Future for OGame
- **Riassunto** (max 132 caratteri, = `description` del manifest):
  Plan and grow your OGame account inside the game's pages: plan, ROI, board, planet menu, fleet, journal, Orion.
- **Licenza:** MIT (LICENSE, terze parti in NOTICE)
- **Sito:** https://github.com/nicolagalassi/ogame-future
- **Supporto:** https://github.com/nicolagalassi/ogame-future/issues
- **Informativa privacy:** https://github.com/nicolagalassi/ogame-future/blob/main/docs/PRIVACY.md
- **Immagini** (fuori dal repository, in `~/Immagini/future-store-1.19.2/`): cinque schermate 1280×800 fatte
  sull'universo di prova (plancia, investimenti, diario, galassia, flotta), l'icona dello store `store-icon-128.png`
  (logo a 96×96 con 16 px di margine trasparente, come chiede Chrome; nel pacchetto resta `src/extension/icons/`) e la
  tile promozionale `promo-tile-440x280.png` (ritagliata dal banner ad alta risoluzione).

### Descrizione lunga (inglese)

```text
Future adds the planning and overview tools a serious OGame player needs, right inside the game's own pages.

• Plan and ROI: a construction plan for each planet, the cheapest next investments, payback times and values in MSU.
• Board: production, storage, queues, mines, facilities, lifeforms, ships and defences across all planets and moons.
• Planet menu: each planet next to its moon, with resources, construction timers and fleets in flight.
• Fleet: cargo, reserves, fleetsave and transport buttons that fill in the game's own form. You always press Send yourself.
• Inbox and journal: report summaries, a spy table, an expedition and raid journal with daily totals.
• Galaxy and targets: system summary, player marks, a target list and a player card.
• Project Orion: anomaly profitability, lithium planning and an archive.
• Italian, English, French and German; a touch bar for phones.

Built to the OGame team's tool rules: no automation (one click is at most one game action), no polling, no automatic alerts, nothing hidden or covered in the game's ads, Merchant or Shop. Your data stays in your browser unless you turn on a team service (PTRE) or sync between your devices, which is encrypted before it leaves.

Free, open source (MIT) and readable: https://github.com/nicolagalassi/ogame-future
Future is not made, run or endorsed by Gameforge or the OGame team.
```

### Descrizione lunga (italiano)

```text
Future aggiunge gli strumenti di pianificazione e di sintesi che servono a chi gioca a OGame sul serio, dentro le pagine del gioco.

• Piano e ROI: un piano di costruzione per ogni pianeta, gli investimenti più convenienti, i tempi di rientro e i valori in MSU.
• Plancia: produzione, depositi, code, miniere, strutture, forme di vita, navi e difese di tutti i pianeti e le lune.
• Menu pianeti: ogni pianeta accanto alla sua luna, con risorse, timer delle costruzioni e flotte in volo.
• Flotta: carico, riserve, fleetsave e pulsanti di trasporto che compilano il modulo del gioco. L'invio lo premi sempre tu.
• Posta e diario: riassunti dei rapporti, tabella spiate, diario di spedizioni e razzie con i totali del giorno.
• Galassia e bersagli: sintesi del sistema, segni sui giocatori, lista dei bersagli e scheda giocatore.
• Progetto Orion: redditività delle anomalie, piano del litio e archivio.
• Italiano, inglese, francese e tedesco; barra touch per il telefono.

Rispetta le regole del team OGame per gli strumenti: niente automazione (un clic è al massimo un'azione di gioco), niente richieste periodiche, niente avvisi automatici, nulla di nascosto o coperto tra pubblicità, Mercante e Shop. I dati restano nel browser, a meno che tu non attivi un servizio di team (PTRE) o la sincronizzazione tra i tuoi dispositivi, che parte già cifrata.

Gratis, open source (MIT) e leggibile: https://github.com/nicolagalassi/ogame-future
Future non è realizzato, gestito o approvato da Gameforge o dal team OGame.
```

## Chrome Web Store

Console: https://chrome.google.com/webstore/devconsole. Account: verifica in due passaggi sull'account Google (serve per
pubblicare), quota una tantum, pagina Account con nome dell'editore, email di contatto confermata e dichiarazione
commerciante / non commerciante (UE; la dichiarazione è di Nicola).

- **Pacchetto:** `dist/future-for-ogame-<versione>.zip` (`npm run package:extension`).
- **Scheda:** descrizione inglese sopra (la scheda italiana si aggiunge come lingua), categoria Giochi o la più vicina,
  le cinque schermate, l'icona dello store e la tile promozionale.
- **Campi aggiuntivi:** home page `https://github.com/nicolagalassi/ogame-future`, assistenza
  `https://github.com/nicolagalassi/ogame-future/issues`; «URL ufficiale» vuoto (solo domini verificati in Search
  Console, GitHub non si può verificare).
- **Scopo unico:** «Adds planning and overview tools for the browser game OGame inside the game's own pages.»
- **Giustificazione dei permessi:**
  - `storage`: «Keeps the player's plans, journal and settings, and the game data Future has read, locally.»
  - `unlimitedStorage`: «The expedition journal and the galaxy positions seen grow over months past the 10 MB default.»
  - Accesso agli host (`https://*.ogame.gameforge.com/game/*`, solo come content script): «Future runs only on OGame's game pages, where it adds its tools.»
- **Codice remoto:** No. Tutto il codice è nel pacchetto; le richieste di rete leggono solo dati (XML/JSON).
- **Uso dei dati** (riquadri da spuntare): «Contenuti del sito web» (rapporti di spionaggio e sistemi della galassia
  inviati a PTRE, solo con la team key e su scelta del giocatore) e «Informazioni di autenticazione» (la team key PTRE,
  che parte verso PTRE a ogni chiamata del team, come nel manifest per Firefox); poi le tre certificazioni. Dalla 1.31.0
  «Contenuti del sito web» copre anche la sincronizzazione tra dispositivi (dati di gioco cifrati, solo con un codice).
- **Informativa privacy:** l'URL sopra.
- **Distribuzione:** gratis, pubblica, tutti i paesi; pubblicazione automatica spenta.

## AMO (Firefox)

Developer Hub: https://addons.mozilla.org/developers/ (gratis, account Mozilla).

- **Invio:** «Submit a New Add-on» › «On this site» › lo stesso zip di Chrome; piattaforme: solo Firefox (Android mai
  provato). **Sorgente:** `dist/future-for-ogame-<versione>-source.zip`. Se la procedura non lo chiede, si carica
  dalla pagina della versione (My Add-ons › Manage Status & Versions › la versione › Source code).
- **Controllo automatico:** 0 errori, avvisi «Unsafe assignment to innerHTML» (44 alla 1.19.2): attesi, spiegati
  nelle note per il revisore.
- **Indirizzo:** `future-for-ogame`. **Categoria:** Games & Entertainment. **Tag:** ogame, game, planner.
  **Licenza:** MIT. **Sito e supporto:** come sopra.
- **Dati dichiarati nel manifest** (obbligatori, Nicola 2026-12-08): `websiteContent` (rapporti e galassia a PTRE) e
  `authenticationInfo` (la team key PTRE). Firefox li mostra all'installazione; la scheda AMO li riprende da lì.
- Niente pubblicazione differita come su Chrome: approvata la versione, va online.

**Lingue della scheda** (sistemate da Nicola il 2026-12-12): English (US), lingua principale, ed English (UK) con i
testi inglesi; Italiano con quelli italiani. AMO mostra la lingua principale a chi ha il browser in una lingua senza
traduzione (tedesco, francese…). Le note di rilascio le manda il workflow in tutte e tre (`it`, `en-US`, `en-GB`,
`scripts/amo-metadata.mjs`): una lingua della scheda senza note cadrebbe su quella principale, o su niente.

**Riassunto** (max 250 caratteri; inglese, poi italiano):

```text
Plan and grow your OGame account inside the game's pages: plan, ROI, board, planet menu, fleet, journal, Orion. No automation: you always press Send yourself.
```

```text
Pianifica e fai crescere il tuo account OGame dentro le pagine del gioco: piano, ROI, plancia, menu pianeti, flotta, diario, Orion. Niente automazione: l'invio lo premi sempre tu.
```

**Note di versione:** dalla prima versione dopo la 1.19.2 le manda il workflow, da `docs/RELEASE.md`.

**Informativa privacy** (AMO la vuole come testo; versione dell'estensione di `docs/PRIVACY.md`, da tenere allineata):

```text
Future for OGame ("Future") is a free, open-source tool by Nicola Galassi that runs inside the pages of the browser game OGame. It is not made, run or endorsed by Gameforge or the OGame team. Source: https://github.com/nicolagalassi/ogame-future

Future does not collect, sell or share your data, and it has no analytics, ads or trackers. Its one server is for sync between your devices, off until you turn it on; it only receives data encrypted on your device and cannot read it.

WHAT IT STORES
Future reads the OGame pages you open (planets, resources, buildings, fleets, messages, galaxy) and keeps what it needs to show plans, overviews and your journal, in the extension's local storage in your browser. A script running in the same OGame page can read Future's data and ask that it be changed, including a PTRE team key you saved. Backups are files you save and restore yourself.

WHAT LEAVES YOUR BROWSER
- Your universe's public OGame API (Gameforge's servers): nothing of yours; Future downloads the universe's public files, without cookies, when a page loads or when you open a player's card.
- PTRE public rankings (ptre.chez.gg): your universe's country and number, on the highscore page, at most every 6 hours.
- PTRE with your team key, only after you save a key: the key, your universe, spy reports you choose to share, the players you flag when you sync the team's target list, the id of a player whose activity you ask for. With "Send while you play" turned on (off by default), also the planets and moons the game shows you in the galaxy, the activity of players you follow and counter-espionage reports you read.
- Future's sync server (future-sync.ovalue.net), only after you make or enter a sync code: your expeditions, Orion data, marks, plans and settings of the universes you choose, encrypted in your browser with a key made from the code, which the server never gets. Never sent: the PTRE team key, the sync code, game cookies.
- Battle simulators and ostats.eu: only what a link carries, when you click it.
OStats Sync is not available in the extension.

YOUR CHOICES
Delete the PTRE team key in Settings > PTRE to stop sending; turn "Send while you play" off at any time. Settings > Sync > Disconnect stops syncing; "Delete from the server" removes everything synced. A vault unused for a year is deleted by itself. Settings > Reset settings clears Future's settings; removing the extension removes everything it stored. Data already sent to PTRE is held by PTRE: ask them to remove it.

Questions: https://github.com/nicolagalassi/ogame-future/issues
```

**Note per il revisore** (campo «Notes to Reviewer»; il workflow di Firefox le invia ad AMO con Node e npm della sua build, da `.node-version`):

```text
future.js and bridge.js are generated by esbuild from the TypeScript sources in the source zip and are not minified.
Build: Linux, Node.js 26.15.0 and npm 12.2.3. From the root of the source zip:
  npm ci
  npm run build:extension
The output folder dist/extension/ is the submitted package (manifest.json, future.js, bridge.js, icons, licences).

Network: every request goes through src/core/guard.ts. The extension has no host or network permissions; future.js runs in the page (world MAIN) and calls only the game's own server, the universe's public API, PTRE's public rankings (ptre.chez.gg, universe country and number only) if the player saves a team key, PTRE's team scripts, and, if the player turns on sync, Future's own sync server (future-sync.ovalue.net, source in sync/), which receives only data encrypted on the device. The userscript's "Check for updates" call to Greasy Fork is not offered in the extension: the stores update it. bridge.js only loads, writes and deletes Future's keys in storage.local.

Data collection: websiteContent and authenticationInfo are declared as required because, once the player saves a PTRE team key, spy reports and galaxy data are sent to PTRE together with that key. Sync between devices, off by default, sends the player's own game data encrypted. Nothing of the player's is sent before a key is saved or a sync code is made.

innerHTML warnings: innerHTML is used for Future's own constant SVG icons, and to parse HTML that comes from the game's own server or page into an inert <template> element whose values are then read (src/data/events.ts, src/data/flights.ts).

Testing: Future runs only on OGame's game pages (https://*.ogame.gameforge.com/game/*). A free Gameforge account is needed: register at https://lobby.ogame.gameforge.com, join any universe, then open Overview, Fleet and Galaxy. Future adds a planet menu on the right, a Journal box on the left, and the Production cell at the top of the planet menu opens the Dashboard.
```

## Greasy Fork (userscript)

Account: https://greasyfork.org (accesso con GitHub). Regole lette il 2026-12-08 (code rules e «rewriting»), tranne
la sincronizzazione da URL, segnata sotto:

- Codice non minificato e non offuscato: sì (`constraints.mjs dist`). Limite 2 MB: il file pesa circa 1,66 MB (tetto nostro 1,70 MB).
- Greasy Fork **riscrive `@updateURL` e `@downloadURL`** verso sé stesso nella copia che serve: chi installa da lì
  si aggiorna da lì. Non serve cambiare l'intestazione e lo `@updateURL` GitHub resta per chi installa dal README.
- Vietato presentare un indirizzo di download alternativo *nella scheda* con l'intento di portare gli utenti
  altrove: nella descrizione niente link al file raw di GitHub (il link al repository va bene).
- Pubblicazione: «Post a script». **Non verificato:** se si può importare e sincronizzare in automatico dall'URL
  `https://raw.githubusercontent.com/nicolagalassi/ogame-future/main/dist/future.user.js` (ed eventualmente con
  il webhook di GitHub); da controllare nella pagina di amministrazione dello script. Altrimenti ogni versione si
  carica a mano.
- Antifeature: nessuna (il link facoltativo a Ko-fi non rientra tra pubblicità, tracciamento o pagamenti).
- Descrizione: la descrizione lunga inglese sopra (blocco `text`), più la riga di installazione «Requires a userscript manager such as Tampermonkey».

## OpenUserJS (userscript): scelta aperta

OpenUserJS vuole che `@updateURL` punti al suo `.meta.js` (`https://openuserjs.org/meta/<utente>/<script>.meta.js`).
In «lockdown» rifiuta di servire gli script che non lo fanno. Il nostro `@updateURL` punta a GitHub e non va toccato:
cambiarlo staccherebbe gli aggiornamenti di chi ha installato da GitHub. Le strade possibili:

1. **Solo Greasy Fork (consigliata):** OpenUserJS si salta.
2. Una copia per OpenUserJS con intestazione diversa, prodotta dal build: un secondo file da mantenere, e chi la
   installa resta su OpenUserJS per sempre.
3. Caricare il file così com'è: sconsigliato dal sito, e se torna il lockdown non viene servito.
