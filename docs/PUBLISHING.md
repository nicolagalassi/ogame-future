# Pubblicazione di Future for OGame

Stato al 2026-12-08 (1.19.2). Decisioni di Nicola: nome pubblico **Future for OGame**; tetto di `dist` a 1 800 000 byte (alzato il 2026-12-21)
(`scripts/constraints.json`); licenza **MIT** (2026-12-08: `LICENSE` col testo standard, così GitHub e gli store la
riconoscono; OGLight e i tre font in `NOTICE`). Testi delle schede, permessi e note per i revisori: `docs/STORE-LISTING.md`.
Informativa privacy: `docs/PRIVACY.md`.

## Nome

- Logo (Nicola, 2026-12-05, sostituisce quello del 2026-12-01): F gialla con orbita su blu notte, piatto, nei colori del tema (oro `#F2D04A`, avorio `#ECE6D6`, fondo `#0F141B`). In `docs/brand/`: `future-logo.png` (icona 1254×1254), `future-logo-320.png`, `future-wordmark.png` (simbolo + scritta, nel README), `future-banner.png` (1280×640 con «for OGame», per l'anteprima social del repository: si carica a mano da Settings → Social preview). Il benvenuto nello script usa `src/assets/logo-mark.png`, l'icona ridotta a 128 (2026-12-08: prima era ancora il primo logo, la F argentata).

- Pubblico: «Future for OGame» (README, descrizioni in quattro lingue nell'intestazione, scheda del forum).
- `@name Future` e `@namespace` (URL del repo) **non cambiano**: sono l'identità dello script in Tampermonkey. Cambiarli
  può rompere gli aggiornamenti o lasciare indietro i dati salvati (segnalazioni su Greasy Fork, nessuna conferma
  ufficiale). Se un giorno si vuole cambiare `@name`: prima un backup dalle Impostazioni, poi una prova su un profilo pulito.
- Dentro l'interfaccia il marchio resta «Future» (`app.name`).

## Passi, in ordine

1. **API pubblica (§6): conferma scritta, non bloccante.** Future chiama `players.xml`, `highscore.xml`,
   `serverData.xml` e `playerData.xml` direttamente sul server dell'universo (`src/data/universe-players.ts`,
   `universe-ranks.ts`, `server-data.ts`, `player-api.ts`), senza cookie e in cache: come li indica §6 («swap the
   `sX-XX` part») e come fa OGLight. Il proxy `https://ogapi.faw-kes.de/` «serve» per rapporti e statistiche; non
   pubblica il formato degli indirizzi (2026-12-01: homepage senza documentazione, percorsi di doc 404). Si chiede
   comunque conferma al ToolDev nella richiesta. Se chiedesse il proxy: formato e CORS dal gestore
   (`ogapi@faw-kes.de`), poi guard + livello data + tabella dati del README in una modifica sola.
2. **Aree grigie: approvazione scritta di un ToolDev** (§3), una per una, elenco sotto.
3. **Richiesta di toleration** (§5) sul forum OGame Origin («Tool Submission Guidelines»), con la dichiarazione di
   conformità: il modulo è sotto. **Insieme** si caricano l'estensione su Chrome Web Store e AMO (decisione di
   Nicola, 2026-12-08): le revisioni degli store corrono durante l'attesa. È un'eccezione ad AGENTS.md §5 per
   Future; se la toleration viene negata, le schede si ritirano.
   **2026-12-08: 1.19.2 inviata in revisione su Chrome Web Store (pubblicazione automatica spenta) e su AMO.**
   **2026-12-11: approvata su AMO** (https://addons.mozilla.org/addon/future-for-ogame/). **Pubblicata anche sul Chrome
   Web Store** (https://chromewebstore.google.com/detail/future-for-ogame/lmaadejcnechlnfbbbdfckbgbagcijdn; confermato da Nicola il 2026-12-21).
   **2026-12-08: lo userscript è anche su Greasy Fork** (https://greasyfork.org/scripts/609808-future, decisione di
   Nicola, prima della richiesta sul forum; Greasy Fork riscrive `@updateURL`/`@downloadURL` verso sé).
   La richiesta sul forum: col modulo sotto, alla 1.19.5. **Da quel momento main è congelato** (sezione sotto).
   **2026-12-21: il thread è andato perso** con un aggiornamento del forum (anche gli ultimi messaggi di Nicola). La
   richiesta si rifà da capo alla versione di `fixes` portata su main (1.30.1), con il modulo sotto già aggiornato.
4. **Prova in gioco completa** con il browser di sviluppo (`npm run dev`): la lista pagina per pagina, su PC e telefono,
   è in `docs/RELEASE.md`.
5. **Dopo la toleration:** release su GitHub con changelog, schermate, scheda su Greasy Fork (che riscrive
   `@updateURL`/`@downloadURL` verso sé; OpenUserJS è una scelta aperta, `docs/STORE-LISTING.md`), stato aggiornato
   nel README; l'estensione negli store è già partita al passo 3.

Gli account (Chrome Web Store, AMO, Greasy Fork) si possono aprire subito: aprirli non pubblica niente.

## Estensione per Chrome e Firefox

Stesso codice dello userscript: `npm run build:extension` scrive `dist/extension/` (non versionata) con
`future.js` (= `dist/future.user.js`, stessi controlli), `bridge.js`, `manifest.json` (MV3, una cartella per
tutti e due i browser), le licenze (`LICENSE`, `NOTICE`, i tre testi OFL dei font) e le icone (`src/extension/icons/`, ritagliate dal logo `docs/brand/future-logo.png`: 128 e 48 con
l'icona intera, 32 e 16 un po' più strette sul simbolo perché si legga). Lo userscript mostra la 48 in Tampermonkey (`@icon`).

- **Come gira.** Future nel mondo della pagina (`"world": "MAIN"`), come lo userscript: chiama le funzioni del
  gioco. Lì `chrome.storage` non c'è, quindi un ponte nel mondo dell'estensione (`src/extension/bridge.ts`) tiene
  i dati; i due si parlano con eventi DOM (`src/extension/channel.ts`). Il ponte sa solo caricare, scrivere e
  cancellare le chiavi di Future, niente rete.
- **Dati.** All'avvio tutto in memoria, letture sincrone come `GM_getValue`; le scritture di altre schede arrivano
  con `storage.onChanged`. Permesso `unlimitedStorage` (Chrome si ferma a 10 MB). I dati di Tampermonkey e
  dell'estensione sono separati: chi passa fa Impostazioni › Backup e poi ripristina.
- **Una sola copia.** Con userscript ed estensione insieme, parte solo il primo (`data-future` sulla pagina).
- **Nella pagina.** Diversamente dallo userscript (Tampermonkey tiene i dati fuori dalla pagina), uno script della
  pagina può leggere i dati di Future (compresa la team key PTRE) e scriverli tramite il ponte. Va detto
  nell'informativa.
- **Versioni minime.** Chrome 111, Firefox 140 (desktop) e 142 (Android): `world: "MAIN"` da Chrome 111 / Firefox
  128 (MDN browser-compat-data), `data_collection_permissions` da Firefox 140 / 142.
- **Prova a mano** (disattivare prima la copia di Tampermonkey): Chrome › `chrome://extensions` › Modalità
  sviluppatore › «Carica estensione non pacchettizzata» › `dist/extension`. Firefox › `about:debugging` › Questo
  Firefox › «Carica componente aggiuntivo temporaneo» › `dist/extension/manifest.json`. Controllare: menu pianeti,
  plancia, flotta (Ripeti, jumpgate), M in galassia, Orion, una modifica salvata che si vede in un'altra scheda,
  console senza `[Future] no storage`.
  **Provato in Chrome 158 il 2026-12-08 (1.19.2)**, su un universo di prova: Future parte dall'estensione (profilo
  senza Tampermonkey), nessun errore `[Future]` su panoramica, flotta e galassia, plancia, investimenti e diario con
  i dati. Non provati: la modifica vista da un'altra scheda, Firefox, Android. Per una prova guidata da riga di comando:
  `npx web-ext run -s dist/extension -t chromium --chromium-profile <cartella> --keep-profile-changes --arg=--remote-debugging-port=9224`
  (Chrome dalla 137 non accetta più `--load-extension`; web-ext lo carica lo stesso), poi il login a mano.
- **Controllo.** `npx web-ext lint -s dist/extension`: 0 errori; 43 avvisi `innerHTML` in `future.js` (2026-12-08) (il
  revisore AMO può chiedere come sono protetti i valori).
- **Zip.** Dopo il commit: `npm run build:extension && npm run package:extension` scrive in `dist/` (non versionati)
  `future-for-ogame-<versione>.zip` (lo stesso per tutti e due gli store) e `future-for-ogame-<versione>-source.zip`
  (`git archive HEAD`, il sorgente per AMO). Con modifiche non committate si ferma.

**Prima di caricare negli store (insieme alla richiesta di toleration, passo 3):**

1. **Deciso (Nicola, 2026-12-08): obbligatorio, `required: ["websiteContent", "authenticationInfo"]`** (la team
   key è una credenziale che parte verso PTRE). Le strade valutate erano queste.
   **PTRE in `data_collection_permissions`.** Prima era `required: ["none"]`, ma con la team key Future invia a
   PTRE rapporti e galassia (categoria Firefox `websiteContent`). Strade:
   - `required: ["websiteContent"]`: una riga nel manifest; Firefox lo mostra all'installazione a tutti, anche a
     chi non userà mai PTRE.
   - `optional: ["websiteContent"]` (con `required: ["none"]`): il consenso si chiede quando il giocatore salva la
     key. `permissions.request` però non esiste negli script di contenuto (MDN, «Content scripts»): servono uno
     script di background e un messaggio dal ponte, o una pagina dell'estensione con il pulsante. Lavoro vero.
   - Niente PTRE con team key nell'estensione (come già per OStats Sync): resta `none`; la classifica pubblica
     resta, perché non porta dati del giocatore.
   Chrome non ha l'equivalente nel manifest: lo dichiara la scheda «Uso dei dati» (`docs/STORE-LISTING.md`).
2. **Chrome Web Store:** account sviluppatore (registrazione una tantum a pagamento, dichiarazione commerciante UE),
   informativa privacy pubblica (`docs/PRIVACY.md`), scheda d'uso dei dati, schermate 1280×800, icona 128: tutto in
   `docs/STORE-LISTING.md`, tranne le schermate da fare in gioco.
3. **AMO (Firefox):** gratis; `gecko.id` già nel manifest; il pacchetto è generato da esbuild, quindi va caricato
   anche il sorgente (`-source.zip`) con le istruzioni di build (note per il revisore in `docs/STORE-LISTING.md`:
   `npm ci && npm run build:extension`, Node e npm usati, `package-lock.json`); il revisore ricostruisce e confronta.
4. Firefox per Android: dichiarato nel manifest (`gecko_android`), **mai provato**.
5. Aggiornamenti: dagli store (nuova versione caricata a mano), non da `@updateURL`.

## Firefox in automatico (AMO)

Dal 2026-12-12 (decisione di Nicola: «non dover pubblicare manualmente su Firefox ogni volta»): ogni versione nuova
su main va su AMO da sola, con `.github/workflows/firefox.yml`. Finché main è congelato non parte niente.

- **Su ogni PR verso `fixes` o main** il workflow fa il controllo completo, gli zip (`npm run build:extension`,
  `npm run package:extension`), le note per AMO e `web-ext lint`. Non invia niente: gli zip restano scaricabili dalla
  pagina del run per 30 giorni.
- **Su un push su main che cambia `version`** carica la versione su AMO, canale pubblico (`web-ext sign --channel
  listed`), con il sorgente per il revisore. Non aspetta l'approvazione: la revisione di AMO continua da sola.
- **Cosa arriva ad AMO:**
  - le note di rilascio: la sezione «Note di rilascio» di `docs/RELEASE.md`, in italiano (la lingua principale della
    scheda AMO) e in inglese (il blocco «English (stores)»), lette da `scripts/amo-metadata.mjs`. Prima del merge su
    main vanno aggiornate: sono quelle che vedono i giocatori. AMO ne accetta al massimo 3000 caratteri per lingua:
    oltre, lo script le taglia a una riga intera e chiude con il link alle note complete su GitHub (issue 389);
  - le note per il revisore: il blocco di `docs/STORE-LISTING.md`, con la versione di Node e npm della build
    (Node è fissato in `.node-version`, che va anche nel sorgente).
  Non si toccano la descrizione né le altre parti della scheda.
- **Interruttore.** Il caricamento parte solo se la variabile del repository `AMO_PUBLISH` vale `true`. Spenta, il
  run si ferma dopo gli zip, senza errori.
- **Chiave AMO.** In un ambiente GitHub `amo`, limitato al branch main, così una PR non la vede mai. Si crea su
  https://addons.mozilla.org/developers/addon/api/key/ (JWT issuer e JWT secret) e si salva con
  `gh secret set AMO_API_KEY --env amo` e `gh secret set AMO_API_SECRET --env amo`: il comando chiede il valore
  senza mostrarlo e senza lasciarlo nella cronologia.
- **Se il caricamento fallisce dopo l'invio:** AMO non accetta mai due volte lo stesso numero di versione. Non si
  rilancia il run: si corregge e si esce con una versione nuova.
- **A mano, se serve:** «Run workflow» sulla pagina Actions, sul branch main, carica la versione di main anche
  senza un cambio di numero (sempre con l'interruttore acceso).

## Chrome in automatico (Chrome Web Store)

Dal 2026-12-21 (Nicola: «automatizzare la pubblicazione su firefox e chrome quando aggiorno»): stesso workflow, job
`chrome`, stesse condizioni di AMO (push su main che cambia `version`, oppure «Run workflow»).

- **Cosa fa** (`scripts/cws-publish.mjs`, API v2 del Chrome Web Store): carica lo stesso zip di Firefox nella scheda
  che esiste già e chiede la pubblicazione. Google lo rivede e lo pubblica da solo appena lo approva, con la
  visibilità di sempre. Il Chrome Web Store rifiuta una versione che non cresce.
- **Interruttore.** Variabile del repository `CWS_PUBLISH`: parte solo se vale `true`.
- **Accesso.** Un service account di Google Cloud (progetto con la «Chrome Web Store API» attiva, nessun ruolo),
  aggiunto nella sezione **Account** della dashboard sviluppatore (uno solo per publisher). La sua chiave JSON sta
  nell'ambiente GitHub `chrome`, limitato a main:
  `gh secret set CWS_SERVICE_ACCOUNT --env chrome < chiave.json`. Il file non va nel repository né in chat.
- **ID** (non segreti, scritti nel workflow): publisher `7d1dfcee-be3a-49c7-9e4e-15ad1e125140`, estensione
  `lmaadejcnechlnfbbbdfckbgbagcijdn`.
- **Requisiti di Google:** verifica in due passaggi sull'account sviluppatore. Se la visibilità della scheda si cambia
  a mano nella dashboard, l'API non pubblica finché non si pubblica una volta a mano con la visibilità nuova.
- **Un solo store:** «Run workflow» ha la scelta `both`, `firefox` o `chrome`.

## Aree grigie da far approvare

L'eccezione «se OGLight lo fa, è permesso» è una regola interna di Nicola: i ToolDev giudicano da soli. Va detto
apertamente nella richiesta, con il precedente di OGLight dove c'è.

| # | Cosa | Dove | Precedente |
|---|---|---|---|
| 1 | Banner verticale spostato a destra della larghezza in più del menu pianeti (mai nascosto né coperto) | `planet-menu/style.ts` | OGLight (margin-left sul banner) |
| 2 | Etichetta «Mercante» colorata finché l'offerta del giorno è da usare | `merchant/index.ts` | OGLight, **non verificato** |
| 3 | «Ripeti»: dopo l'invio del giocatore apre il corpo successivo con lo stesso pulsante già applicato; l'invio resta un clic | `fleet/repeat.ts` | OGLight (raccolta / spedizione / fleetsave) |
| 4 | Tabella spiate: un clic toglie la riga e cancella il rapporto nel gioco | `messages/spy-table.ts` | nessuno |
| 5 | Pagina flotta: un clic su un corpo del menu pianeti lo imposta come destinazione | `fleet/index.ts` (`watchPlanetPick`) | non verificato (missione di default sì) |
| 6 | Elenco eventi letto con una richiesta al caricamento (non prima di 10 s dalla precedente) | `data/events.ts` | OGLight, **non verificato** |
| 7 | Scheda giocatore al posto del tooltip del gioco sul nome in galassia (azioni del gioco copiate) | `player-card`, `galaxy` | OGLight (sostituisce il contenuto) |
| 8 | PTRE con team key: invii su clic, «Invii mentre giochi» spento di default | `data/ptre.ts`, `docs/PTRE.md` | tabella di compatibilità PTRE di OGLight |
| 9 | OStats Sync (solo userscript), dopo che il giocatore collega il suo account OStats: rapporti su clic, pianeti di un giocatore all'apertura della scheda (non prima di 2 minuti), note e ore su clic | `data/ostats-sync.ts`, `core/guard.ts` | OGLight si collega allo stesso servizio (dal commento in `guard.ts`), **non verificato** |
| 10 | Galassia: un clic sul valore del campo detriti preme il «Ricicla» del gioco nella sua scheda, senza aprirla; un clic, un invio delle riciclatrici del gioco. **Nata dopo la richiesta (1.19.20, su `fixes`)**: va presentata ai ToolDev prima di unire su main (`docs/RELEASE.md`) | `galaxy/index.ts` (`value` in `decorate`) | OGLight 5.4.2 (`updateDebris`, verificato; regola 18 in `docs/OGLIGHT-RULES.md`) |

## Autoverifica §7

| Punto | Esito | Prova |
|---|---|---|
| Un clic = una azione | sì | nessun invio senza clic; `docs/OGLIGHT-RULES.md` regola 3 |
| Niente programmazione, auto-refresh, polling | sì | `constraints.mjs src`: nessun `setInterval` fuori da `planet-menu` (età dei dati, nessuna rete) |
| Chiamate di background solo al caricamento | sì | `core/guard.ts`: finestra 'page-load' chiusa dopo il caricamento; poi solo 'user-sync' (clic), 'user-view' (API pubblica / ranking PTRE da ciò che il giocatore apre), 'user-browse' (PTRE, interruttore) |
| `accountInfo` una volta per sessione, niente `cp=` in background | sì | `data/account-info.ts`; regola `cp=` in `constraints.mjs` |
| Niente allarmi automatici | sì | `Notification` solo nei promemoria manuali (regola in `constraints.mjs`) |
| Niente probe fuori da galassia/posta | sì | AGENTS.md §1.5.1, nessuna chiamata `miniFleet` |
| Niente UI alternativa o scorciatoie di flusso | da approvare | aree grigie 3, 5, 7, 10 |
| Niente imitazione premium | sì | nessuna coda di costruzione |
| Monetizzazione intatta | da approvare | aree grigie 1, 2 |
| Niente costi né pubblicità | sì | solo il link facoltativo a Ko-fi (§1.8: «an optional donation button» è permesso), nel benvenuto e in Impostazioni › Guida |
| Nessun dato esce senza consenso | sì | tabella «Your data» del README; PTRE con dati del giocatore solo con chiave |
| API pubbliche dal server dell'universo, in cache | sì, conferma chiesta | passo 1; proxy solo per rapporti/statistiche |
| Sorgente leggibile, commenti di conformità | sì | `build.mjs` `minify: false`; `constraints.mjs dist` |
| Aree grigie segnate | sì | `// GRAY AREA` nel codice, tabella sopra |
| Toleration | **non ancora chiesta** | passo 3 |

## Main congelato durante la revisione

Dalla richiesta sul forum (1.19.5, 2026-12-08) il codice su main resta quello inviato ai ToolDev: è la versione che
ricevono gli utenti da GitHub e da Greasy Fork. Niente merge su main. Le correzioni vanno sul branch `fixes` (PR verso
`fixes`, versione alzata lì); su main arrivano solo quando Nicola lo dice, dopo la risposta dei ToolDev o, per un
bug grave, avvisando nel thread. Gli store ricevono versioni nuove solo da main. Il passaggio da `fixes` a main
(decisioni, prove a mano, note di rilascio) segue `docs/RELEASE.md`.

**Canale di prova per i tester** (Nicola, 2026-12-09): la build scrive anche `dist/future-test.user.js`, lo stesso
script con `@updateURL`/`@downloadURL` verso il branch `fixes`. Link da dare ai tester:
`https://raw.githubusercontent.com/nicolagalassi/ogame-future/fixes/dist/future-test.user.js`. Stesso `@name` e
`@namespace`: installato sopra la versione normale tiene i dati salvati, e da lì si aggiorna a ogni versione alzata su
`fixes`. Per tornare al canale normale si reinstalla `dist/future.user.js` da main (Tampermonkey lo accetta solo quando
la versione di main supera quella installata, oppure dopo aver tolto lo script).

## Richiesta di toleration (modulo del forum OGame Origin)

Titolo: `Future for OGame – all-in-one tool (userscript + extension)`. Allegati: le cinque schermate 1280×800.

```text
TOOL INFORMATION
Tool Name: Future for OGame
Current Version: 1.30.1
Author / Team: Nicola Galassi
Website / Repository: https://github.com/nicolagalassi/ogame-future
Support / Contact: https://github.com/nicolagalassi/ogame-future/issues
License: MIT
Download Link: https://greasyfork.org/scripts/609808-future (userscript). Browser extension: Chrome Web Store https://chromewebstore.google.com/detail/future-for-ogame/lmaadejcnechlnfbbbdfckbgbagcijdn and Firefox https://addons.mozilla.org/addon/future-for-ogame/.

TOOL CLASSIFICATION
Userscript and Browser Extension (same source code).

BROWSER / PLATFORM COMPATIBILITY
Supported: userscript in Tampermonkey; extension for Chrome and Firefox (desktop).
Minimum: extension Chrome 111, Firefox 140.

SUPPORTED OGAME LANGUAGES / COMMUNITIES
All communities. Future reads numbers, ids, data attributes and the game's JSON exports, not UI text; names of ships and buildings are learned from the pages in the player's own language. Tested on EN and IT servers. Interface: English, Italian, French, German.

TOOL DESCRIPTION
Planning and overview tools inside the game's own pages: a construction plan with ROI, an account dashboard, a planet menu with moons, fleet helpers that fill in the game's form (the player always presses Send), inbox summaries and an expedition journal, galaxy helpers, Project Orion tools.

COMPLETE FEATURE LIST
- Planet menu: each planet next to its moon, with resources, construction timers and fleets in flight; production total in MSU.
- Dashboard: production, storage, queues, mines, facilities, lifeforms, ships, defences; best investments by payback; history; scrap merchant values.
- Construction plan: "Plan" button on buildings and research; per-planet list of what is missing, with a button that prepares a transport of the missing resources.
- Fleet page: Transport / Deploy / Expedition / Fleetsave / Collect buttons that fill in the game's form; cargo and reserves; jump gate helper; "Repeat" (see gray areas). The player always presses Send.
- Inbox: report summaries, spy table (with delete, see gray areas), expedition and raid journal with daily totals and an in-depth page per outcome.
- Galaxy: system summary, player marks, a player card on player names, target list, debris field contents (see gray areas).
- Project Orion: anomaly value per lithium spent, how rare each anomaly type is (learned from the player's own scanner offers), lithium planning, archive.
- Diagnostics: Future's latest errors kept on the device, copied by the player for a bug report; nothing is sent.
- Settings, backup/restore to a file, a guided tour, a touch bar for phones, themes.
- Optional, off by default: PTRE (with the player's team key) and OStats Sync (userscript only, after the player connects their OStats account).

API USAGE
Yes.
- Public API on the universe's own server: players.xml, highscore.xml, serverData.xml, playerData.xml. On page load or when the player opens a player's card; results are cached; no cookies. Question: should these go through ogapi.faw-kes.de instead?
- In-game endpoints, on page load only: externaldataexport accountInfo (once per session), externaldataexport speciesBonuses and importExportInfo, eventList (not within 10 s of the previous), productionqueue.
- No timers, polling or auto-refresh; no cp= in background requests. Everything else only on a player's click.

UI MODIFICATIONS
Planet menu widened on the right (the vertical banner is moved, never hidden or covered); dashboard, plan and journal as windows over the page; extra buttons on the fleet page; summaries and a spy table in the inbox; marks and a player card in the galaxy; a small journal box under the left menu. Screenshots attached.

SCREENSHOTS / DEMO
Attached: dashboard, investments, expedition journal, galaxy, fleet page. Demo: install the userscript from the link above.

INSTALLATION INSTRUCTIONS
Install Tampermonkey, open https://greasyfork.org/scripts/609808-future and click Install. Future appears on the next game page; a short guided tour explains each part.

DATA HANDLING / PRIVACY
- Stores user data locally: yes, in the browser (Tampermonkey's or the extension's storage).
- Sends data to external servers: only if the player turns on PTRE (team key) or OStats Sync. No server of our own.
  (Da 1.31.0 su `fixes`: sincronizzazione tra dispositivi su un server di Future, future-sync.ovalue.net, dati cifrati sul
  dispositivo. Da dichiarare nella richiesta di toleration e qui prima che arrivi su main: Nicola, 2026-12-21.)
- Analytics / telemetry: none.
Privacy policy: https://github.com/nicolagalassi/ogame-future/blob/main/docs/PRIVACY.md

SOURCE AVAILABILITY
Open source (MIT). The published file is bundled but not minified; full source on GitHub.

GRAY AREAS (for your approval)
1. Vertical banner moved right by the planet menu's extra width (never hidden).
2. "Merchant" label coloured while the daily offer is unused.
3. Fleet "Repeat": after the player sends, the next body opens with the same button applied; one click per send.
4. Spy table: one click removes the row and deletes the report with the game's own delete button.
5. Fleet page: a click on a body in the planet menu sets it as destination.
6. Event list read once on page load.
7. Player card replaces the game's tooltip on names in the galaxy (game actions kept).
8. PTRE with team key; "Send while you play" off by default.
9. OStats Sync after the player connects their account.
10. Galaxy: a click on the debris field's value presses the game's own "Recycle" link of that tooltip without opening it; one click, one send of the game's recyclers (OGLight does the same).

CHANGELOG
Version 1.30.1. A first request was posted at 1.19.5 (2026-12-08); that thread was lost in a forum update, so this request replaces it with the current version. Changes since 1.19.5: new message cards, expedition journal by rarity with an in-depth page, Orion anomaly values and rarity learned from the player's scanner, fleet page layout, debris field in the galaxy (gray area 10), a local error log in Settings. Full list: https://github.com/nicolagalassi/ogame-future/blob/main/docs/RELEASE.md

COMPLIANCE DECLARATION
I confirm that this tool:
- Does not automate gameplay
- Does not provide forbidden functionality
- Does not exceed permitted API usage (pending your answer on the API question above)
- Complies with all current OGame Origin tool guidelines (gray areas listed above for your approval)
- Is my own work, written from scratch. I used OGLight (MIT) as a reference to compare behaviour and for the data format PTRE expects; no code was copied. Some game data and formulas come from it (cost constants, expedition limits and item bonuses, jump gate recharge time), credited in NOTICE.

CODE FREEZE DURING REVIEW
From this submission on, the code on the main branch stays unchanged, so the version you review (1.30.1) is the one users get, from GitHub and Greasy Fork. Any bug fixes will be made on a separate branch.
```

### Sincronizzazione tra dispositivi: cosa dichiarare (1.31.0, su `fixes`)

Nicola, 2026-12-21: la sincronizzazione si costruisce su `fixes` e si dichiara dopo. Prima che arrivi su main, la richiesta
sopra cambia così (testo in inglese, da incollare nel thread):

```
API USAGE (add)
- Future's own sync server, future-sync.ovalue.net (Cloudflare Worker), only after the player makes or enters a sync code in
  Settings › Sync: started by a page load at most every 5 minutes (it may finish after the page is drawn: one request
  chain to the sync server only, never to the game, no timer), or when the player presses "Sync now". Nothing else is ever sent there.

DATA HANDLING / PRIVACY (replace the second line)
- Sends data to external servers: PTRE (team key) or OStats Sync if the player turns them on; and, if the player turns on sync
  between devices, Future's own sync server. What goes there (expeditions, Orion data, marks, plans, settings, only for the universes the player
  chooses) is encrypted on
  the device with a key made from the sync code, which never leaves the player's devices: the server stores unreadable data
  with no name, email or game login. PTRE keys, OStats tokens and game cookies are never synced. "Delete from the server"
  removes everything at once; a vault unused for a year is deleted by itself.

GRAY AREAS (add)
11. Sync between devices on Future's own server, off until the player makes a sync code; data encrypted on the device.
```

Da aggiornare nello stesso momento, perché oggi dicono «nessun server» o «i dati restano nel browser»: `README.md`
(sezione dati), `docs/STORE-LISTING.md` (descrizioni e dichiarazione privacy), `site/content.mjs` («Your data stays in your
browser», «I tuoi dati restano nel browser»), il testo `welcome.intro` in quattro lingue, e le dichiarazioni sui dati negli
store (Chrome, Firefox, Greasy Fork). L'estensione non ha permessi di rete: la chiamata parte dalla pagina del gioco come le
altre, il server risponde solo alle origini `https://s*-*.ogame.gameforge.com`.
