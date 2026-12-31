# Pubblicazione di Future for OGame

Stato al 2026-12-08 (1.19.2). Decisioni di Nicola: nome pubblico **Future for OGame**; tetto di `dist` a 1 900 000 byte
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
   **2026-12-22: perso di nuovo.** Nicola porta `fixes` su main (1.35.12) e pubblica il modulo sotto, rifatto da capo.
   **2026-12-23:** Nicola porta su main anche la nuova lista bersagli (1.36.1); il modulo sotto è aggiornato a quella
   versione. Se la richiesta è già sul forum con la 1.35.12, nel thread va scritto che main è passato alla 1.36.1.
   **2026-12-24:** Nicola porta su main tutto `fixes` (1.44.1); il modulo è aggiornato. Se la richiesta è già sul forum
   con una versione precedente, nel thread vanno scritti il passaggio e le aree grigie 1 e 2 cambiate.
   **2026-12-26:** Nicola porta su main tutto `fixes` (1.53.1); il modulo è aggiornato. Se la richiesta è già sul forum
   con una versione precedente, nel thread vanno scritti il passaggio e l'area grigia 9 cambiata (galassia a OStats).
   **2026-12-28:** Nicola porta su main tutto `fixes` (1.57.0); il modulo è aggiornato. Se la richiesta è già sul forum
   con una versione precedente, nel thread vanno scritti il passaggio, l'area grigia 11 cambiata (i rapporti nuovi partono
   appena letti) e la chiamata a Greasy Fork dal clic su «Verifica aggiornamenti».
   **2026-12-29:** Nicola porta su main tutto `fixes` (1.61.1); il modulo è aggiornato. Se la richiesta è già sul forum
   con una versione precedente, nel thread vanno scritti il passaggio e «Simula ondate»: calcolo sul dispositivo, pulsante
   «Prepara la flotta» e sosta corretta nella pagina Flotta.
   **2026-12-31:** Nicola porta su main tutto `fixes` (1.63.2); il modulo è aggiornato. Se la richiesta è già sul forum
   con una versione precedente, nel thread vanno scritti il passaggio, i turni di «Simula ondate» (orari solo scritti,
   nessun invio o richiamo da parte di Future), «Simulato e reale» e la nuova veste di riepilogo flotte e flotte in volo.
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
| 1 | Banner verticale spostato a destra della larghezza in più del menu pianeti (mai nascosto né coperto); se il giocatore ingrandisce il menu (+10% o +20%, spento all'inizio) si sposta di altri 23 o 45 px | `planet-menu/style.ts` | OGLight (margin-left sul banner) |
| 2 | Voce «Mercante» colorata, con contorno e fondo appena tinto, finché l'offerta del giorno è da usare | `merchant/index.ts` | OGLight, **non verificato** |
| 3 | «Ripeti»: dopo l'invio del giocatore apre il corpo successivo con lo stesso pulsante già applicato; l'invio resta un clic | `fleet/repeat.ts` | OGLight (raccolta / spedizione / fleetsave) |
| 4 | Tabella spiate: un clic toglie la riga e cancella il rapporto nel gioco | `messages/spy-table.ts` | nessuno |
| 5 | Pagina flotta: un clic su un corpo del menu pianeti lo imposta come destinazione | `fleet/index.ts` (`watchPlanetPick`) | non verificato (missione di default sì) |
| 6 | Elenco eventi letto con una richiesta al caricamento (non prima di 10 s dalla precedente) | `data/events.ts` | OGLight, **non verificato** |
| 7 | Scheda giocatore al posto del tooltip del gioco sul nome in galassia (azioni del gioco copiate) | `player-card`, `galaxy` | OGLight (sostituisce il contenuto) |
| 8 | PTRE con team key: invii su clic, «Invii mentre giochi» spento di default | `data/ptre.ts`, `docs/PTRE.md` | tabella di compatibilità PTRE di OGLight |
| 9 | OStats Sync (solo userscript), dopo che il giocatore collega il suo account OStats: ogni sistema aperto in galassia, senza i suoi pianeti (dalla 1.45.0; chi era già collegato conferma una volta), rapporti su clic, pianeti di un giocatore all'apertura della scheda (non prima di 2 minuti), note e ore su clic | `data/ostats-sync.ts`, `core/guard.ts` | OGLight si collega allo stesso servizio (dal commento in `guard.ts`), **non verificato** |
| 10 | Galassia: un clic sul valore del campo detriti preme il «Ricicla» del gioco nella sua scheda, senza aprirla; un clic, un invio delle riciclatrici del gioco. Nata alla 1.19.20 | `galaxy/index.ts` (`value` in `decorate`) | OGLight 5.4.2 (`updateDebris`, verificato; regola 18 in `docs/OGLIGHT-RULES.md`) |
| 11 | Sincronizzazione tra i dispositivi del giocatore su un server di Future, spenta finché non si crea un codice, dati cifrati sul dispositivo; può finire in background dopo il caricamento che l'ha avviata; dalla 1.56.0 parte anche quando il giocatore apre rapporti nuovi per il Diario o Orion, quindi anche a pagina già caricata | `data/device-sync.ts`, `core/guard.ts` (`openSyncPass`), `sync/` | nessuno |
| 12 | Scorciatoie da tastiera e barra touch: un tasto, un'azione; nella barra touch Avanti / Invia preme il pulsante del gioco | `shortcuts/index.ts` | OGLight (barra con Invio) |
| 13 | Notifica del browser per un promemoria messo a mano, spenta di default | `reminders/index.ts` | non verificato |

## Autoverifica §7

| Punto | Esito | Prova |
|---|---|---|
| Un clic = una azione | sì | nessun invio senza clic; `docs/OGLIGHT-RULES.md` regola 3 |
| Niente programmazione, auto-refresh, polling | sì | `constraints.mjs src`: nessun `setInterval` fuori da `planet-menu` (età dei dati, nessuna rete) |
| Chiamate di background solo al caricamento | sì | `core/guard.ts`: finestra 'page-load' chiusa dopo il caricamento; poi solo 'user-sync' (clic), 'user-view' (API pubblica / ranking PTRE da ciò che il giocatore apre), 'user-browse' (PTRE, interruttore) |
| `accountInfo` una volta per sessione, niente `cp=` in background | sì | `data/account-info.ts`; regola `cp=` in `constraints.mjs` |
| Niente allarmi automatici | sì | `Notification` solo nei promemoria manuali (regola in `constraints.mjs`) |
| Niente probe fuori da galassia/posta | sì | AGENTS.md §1.5.1, nessuna chiamata `miniFleet` |
| Niente UI alternativa o scorciatoie di flusso | da approvare | aree grigie 3, 5, 7, 10, 12 |
| Niente imitazione premium | sì | nessuna coda di costruzione |
| Monetizzazione intatta | da approvare | aree grigie 1, 2 |
| Niente costi né pubblicità | sì | solo il link facoltativo a Ko-fi (§1.8: «an optional donation button» è permesso), nel benvenuto e in Impostazioni › Guida |
| Nessun dato esce senza consenso | sì | tabella «Your data» del README; PTRE con dati del giocatore solo con chiave |
| API pubbliche dal server dell'universo, in cache | sì, conferma chiesta | passo 1; proxy solo per rapporti/statistiche |
| Sorgente leggibile, commenti di conformità | sì | `build.mjs` `minify: false`; `constraints.mjs dist` |
| Aree grigie segnate | sì | `// GRAY AREA` nel codice, tabella sopra |
| Toleration | **non ancora chiesta** | passo 3 |

## Main congelato durante la revisione

Dalla richiesta sul forum (prima 1.19.5, poi 1.30.1, dal 2026-12-22 la 1.35.12, dal 2026-12-23 la 1.36.1, dal 2026-12-24 la 1.44.1, dal 2026-12-26 la 1.53.1, dal 2026-12-28 la 1.57.0, dal 2026-12-29 la 1.61.1, dal 2026-12-31 la 1.63.2) il codice su main resta quello inviato ai ToolDev: è la versione che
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

Titolo: `Future for OGame – all-in-one tool (userscript + extension)`. Allegati: le quattro schermate di `~/Immagini/future-1.35.11/forum/`.

```text
TOOL INFORMATION
Tool Name: Future for OGame
Current Version: 1.63.2
Author / Team: Nicola Galassi
Website / Repository: https://github.com/nicolagalassi/ogame-future (presentation site: https://future.ovalue.net)
Support / Contact: https://github.com/nicolagalassi/ogame-future/issues
License: MIT
Download Link: https://greasyfork.org/scripts/609808-future (userscript). Browser extension: Chrome Web Store https://chromewebstore.google.com/detail/future-for-ogame/lmaadejcnechlnfbbbdfckbgbagcijdn and Firefox https://addons.mozilla.org/addon/future-for-ogame/ (the stores review each version on their own, so they can be a few days behind).

TOOL CLASSIFICATION
Userscript and Browser Extension (same source code). One optional server part: an encrypted sync between the player's own devices (gray area 11).

BROWSER / PLATFORM COMPATIBILITY
Supported: userscript in Tampermonkey; extension for Chrome and Firefox (desktop). On phones: a mobile browser that runs Tampermonkey.
Minimum: extension Chrome 111, Firefox 140.

SUPPORTED OGAME LANGUAGES / COMMUNITIES
All communities. Future reads numbers, ids, data attributes and the game's JSON exports rather than UI text; names of ships and buildings are learned from the pages in the player's own language. The rarity of Orion anomalies is matched by name, so in some languages it starts empty and is learned from the player's own scanner. Tested on EN and IT servers. Interface: English, Italian, French, German.

TOOL DESCRIPTION
Planning and overview tools inside the game's own pages: a construction plan with ROI, an account dashboard, a planet menu with moons, fleet helpers that fill in the game's form (the player always presses Send), inbox summaries and a journal of expeditions, raids and Orion anomalies, galaxy helpers, Project Orion tools, and an optional encrypted sync between the player's own devices.

COMPLETE FEATURE LIST
- Planet menu: each planet next to its moon, with resources, construction timers and fleets in flight; production total in MSU.
- Dashboard: production, storage, queues, mines, facilities, lifeforms, ships, defences; best investments by payback; history; scrap merchant values; a page of links to calculators and guides, opened in a new tab on the player's click.
- Construction plan: "Plan" button on buildings and research; per-planet list of what is missing, with a button that prepares a transport of the missing resources.
- Building, research and shipyard panels: costs for several levels, missing resources, end times, an amount field. Enter in that field presses the game's own build button once.
- Fleet page: Transport / Deploy / Expedition / Fleetsave / Collect buttons that fill in the game's form; cargo and resource reserves; jump gate helper; "Repeat" (gray area 3). The player always presses Send.
- Keyboard shortcuts and a touch bar for phones (gray area 12). Each key or tap does one thing: previous / next planet, open the fleet page, next target, prepare one of the fleets above, the galaxy's arrows, and on the touch bar the game's own Next / Send.
- Fleet movement and event list: mission colours, return times, a simulator link for an incoming or phalanxed fleet.
- Same two lists, how they look: the rows the game drew are restyled in the game's own type and icons (ground, aligned columns, whole planet names from the row's own tooltip, outbound/holding/returning). By the player's choice only: the end-of-exploration row of their OWN expeditions is hidden (a line says how many and brings them back), fleets take two lines instead of four, and filters pick mission and direction (off again on every page). Hostile and other players' fleets are never hidden, dimmed or moved; the order is the game's; recall, message and spy stay the game's own buttons. No request, no timer, no alert.
- Reminders: only by hand, a bell the player clicks on one queue item or one fleet. The message shows on the page; a browser notification is possible only if the player turns it on (gray area 13). No sound, e-mail or webhook; nothing is ever set automatically.
- Inbox: report summaries as cards, spy table (gray area 4), journal of expeditions, raids and Orion anomalies with daily totals, and a "Future" tab with what is new in each version.
- Galaxy and highscore: system summary, player marks, a player card on player names (gray area 7), target list, debris field contents (gray area 10).
- Project Orion: value of each anomaly per lithium spent and per hour of mission, a ranking of the scanner's offers, cards sorted by the order the player picks, how rare each anomaly type is, how much lithium to hold back for the missions under way, waves fought, archive and journal. It never scans, discovers or redeems.
- Battle simulator links (Osims, OGame Simulator): opened in a new tab on the player's click.
- Diagnostics: Future's latest errors kept on the device, copied by the player for a bug report; nothing is sent.
- Settings, themes, a guided tour, backup / restore to a file, deleting the data of old universes, an optional donation link (Ko-fi).
- Optional, off by default: PTRE (with the player's team key), OStats Sync (userscript only, after the player connects their OStats account), sync between the player's own devices (after the player makes a code).

API USAGE
Yes. Every request goes through one file, src/core/guard.ts, which refuses anything not listed there.
- Public API on the universe's own server: players.xml, highscore.xml, serverData.xml, playerData.xml. On page load or when the player opens something that needs it (a player's card, the target list); cached; no cookies. Question: should these go through ogapi.faw-kes.de instead?
- In-game endpoints, on page load or when the player presses Future's Sync button: externaldataexport accountInfo (once per session), speciesBonuses and importExportInfo; eventList (not within 10 s of the previous); productionqueue.
- PTRE: the public rankings on the highscore page, at most every 6 hours; team scripts only with a team key.
- OStats Sync: only after the player connects their account. Each system the player opens in the galaxy is then sent to it, without the player's own planets (gray area 9); nothing is opened or requested from the game for this.
- Future's own sync server, future-sync.ovalue.net: only after the player makes or enters a sync code. Started by a page load, at most every 5 minutes; by the player opening expedition, raid or anomaly reports Future had not recorded yet (one call per reading, only those records, at most 20 a minute, no timer and no retry); or by "Sync now". It may start or finish after the page is drawn; it talks only to that server, never to the game.
- Greasy Fork, api.greasyfork.org (userscript only): Future's own public entry, to read the latest version, only when the player presses "Check for updates" in the settings. One call per click, never on its own. If there is a newer version, a link opens the script's page and the userscript manager asks the player to install it.
- No timers that call a server, no polling, no auto-refresh, no cp= in background requests.

UI MODIFICATIONS
- Planet menu widened on the right (the vertical banner is moved, never hidden or covered). Some of the game's own marks in that menu, such as the planet count and the construction icon, are replaced by Future's.
- Dashboard, plan, journal and settings as windows over the page; a small journal box under the left menu; the "Merchant" entry coloured and outlined (gray area 2).
- Extra buttons on the fleet page; Future's panel in place of the game's cost list and amount field on buildings, research and shipyard.
- Inbox: reports drawn as cards, a spy table, the "Future" tab. The game's API button of a report is redrawn in the card.
- Galaxy: marks, a player card, the debris value over the debris icon.
- Orion: the cards restyled, figures added and the cards reordered. The game's simulator button on a wave is replaced by one that opens the simulator the player chose. An eye button hides all of Future's figures there, and a setting turns Future's graphics on those pages off entirely.
- Orion, "Simulate waves": on the player's click, a window computes one fleet against every wave of a combat mission and tries up to 400 mixes of the ships entered, on the player's device. No request to the game or to anyone, nothing sent. A "Prepare the fleet" button opens the game's fleet page with the same link as the mission's own "Send fleet" button, plus the planet and the ships (`cp`, `am…`): one click, one page load, and the player still presses the game's own send button. On that page the hold time the game proposes is corrected to the shortest one that lasts until the anomaly ends (the game's own rule, which goes wrong when the browser is in another time zone); the player can change it. Optionally the search also divides the waves among several fleets and lists, as text, when to send and when to recall each one: Future never sends or recalls, sets no timer and gives no alert; each fleet has its own "Prepare the fleet" button. When a fleet prepared this way is sent, its ships and fuel are kept on the device and set beside the battle reports the player opens ("Simulated and real" in the journal).
- Nothing of the ads, Merchant, Shop or footer is hidden or covered; links are added at the end of the footer.
Screenshots attached.

SCREENSHOTS / DEMO
Attached: dashboard, Orion scanner, fleet page, galaxy (other players' names blurred). More: https://github.com/nicolagalassi/ogame-future/blob/fixes/docs/SCREENSHOTS.md. Demo: install the userscript from the link above.

INSTALLATION INSTRUCTIONS
Install Tampermonkey, open https://greasyfork.org/scripts/609808-future and click Install. Future appears on the next game page; a short guided tour explains each part.

DATA HANDLING / PRIVACY
- Stores user data locally: yes, in the browser (Tampermonkey's or the extension's storage).
- Sends data to external servers: only what the player turns on. PTRE (team key), OStats Sync (connected account), and sync between the player's own devices (sync code).
- What the device sync sends: expeditions, Orion data, marks, plans and settings, only for the universes the player chooses. It is encrypted on the device with a key made from the sync code, which never reaches the server, so the server stores data it cannot read, with no name, email or game login. PTRE keys, OStats tokens and game cookies are never synced. "Delete from the server" removes everything at once; a vault unused for a year is deleted by itself. The server's source is in the repository (sync/).
- Analytics / telemetry: none.
Privacy policy: https://github.com/nicolagalassi/ogame-future/blob/main/docs/PRIVACY.md

SOURCE AVAILABILITY
Open source (MIT). The published file is bundled but not minified; full source on GitHub, sync server included.

GRAY AREAS (for your approval)
Each one can be changed or removed on its own if you do not approve it.
1. Vertical banner moved right by the planet menu's extra width (never hidden). Players with poor eyesight can enlarge the menu by 10% or 20% (off by default): the banner then moves by the extra 23 or 45 px.
2. "Merchant" entry coloured, outlined and lightly tinted while the daily offer is unused; its place, size, text and link stay the game's.
3. Fleet "Repeat": after the player sends, the next planet opens with the same button already applied; one click per send.
4. Spy table: one click removes the row and presses the game's own delete button of that report.
5. Fleet page: a click on a planet or moon in the planet menu sets it as destination instead of opening it.
6. Event list read once on page load.
7. Player card in place of the game's tooltip on names in the galaxy (the game's actions are kept).
8. PTRE with team key; "Send while you play" is a separate switch, off by default.
9. OStats Sync after the player connects their account: from then on, every system the player opens in the galaxy is sent to OStats by itself (coordinates, players, alliances, status, planets, moons, debris, activity, empty positions), never the player's own planets. Players who had connected before this was added confirm once. Spy reports are sent on a click.
10. Galaxy: a click on the debris field's value presses the game's own "Recycle" link of that tooltip without opening it; one click, one send of the game's recyclers.
11. Sync between the player's devices on Future's own server: off until the player makes a code, encrypted on the device. It can finish in the background after the page load that started it. It also sends new reports as soon as the player opens them in the inbox, so that call can start after the page has loaded; it goes only to Future's server, never to the game, and shows no activity.
12. Keyboard shortcuts and touch bar: one key or tap is one action. The Next / Send key of the touch bar presses the game's own button; keyboard shortcuts only prepare fleets and never send them.
13. Browser notification for a reminder the player set by hand; off by default.

CHANGELOG
Version 1.63.2. My earlier requests (1.19.5 on 2026-12-08, then 1.30.1) were lost with forum updates; this one replaces them. New since 1.30.1: sync between devices (gray area 11), redesigned Orion pages with a ranking of the scanner's offers, Orion journal by anomaly type, a "Future" news tab in the inbox, explanations on tap for phones, faster start, a target list built around fleets and planets with a "Round of all" (the M key or its button opens the next system of the listed players in the galaxy: one press, one system, nothing moves by itself; gray area 12). The fleet page, journal, dashboard and planet menu were also redesigned, with an optional larger planet menu (gray area 1) and an outline on the Merchant entry (gray area 2). Latest: galaxy systems sent to OStats Sync once connected (gray area 9), an Orion "Insights" window with the yield of each anomaly type and what changed it over time, small windows explaining each Orion figure, and a setting to turn Orion's graphics off; the player chooses what the device sync carries, and new reports go to it as soon as they are read (gray area 11); a "Check for updates" button that asks Greasy Fork on the player's click; "Simulate waves" for Orion combat missions, computed on the player's device, with a button that opens the fleet page filled in (the player presses Send; see UI modifications); levels started from the plan stay listed until they are done; "Simulate waves" can also split the waves among several fleets, listing when to send and recall each one as text only, and the journal sets the simulated losses beside the real ones; the event list and the fleets in flight are easier to read, with an optional compact view and filters (see UI modifications). New since 1.19.5: message cards, expedition journal by rarity, Orion values and rarity, fleet page layout, debris field in the galaxy (gray area 10), local error log. Full list: https://github.com/nicolagalassi/ogame-future/blob/main/docs/RELEASE.md

COMPLIANCE DECLARATION
I confirm that this tool:
- Does not automate gameplay
- Does not provide forbidden functionality
- Does not exceed permitted API usage (pending your answer on the API question above)
- Complies with all current OGame Origin tool guidelines (gray areas listed above for your approval)
- Is my own work, written from scratch. I used OGLight (MIT) as a reference to compare behaviour and for the data format PTRE expects; no code was copied. Some game data and formulas come from it (cost constants, expedition limits and item bonuses, jump gate recharge time), credited in NOTICE.

CODE FREEZE DURING REVIEW
From this submission on, the code on the main branch stays unchanged, so the version you review (1.63.2) is the one users get from GitHub and Greasy Fork. Further work goes to a separate branch.
```
