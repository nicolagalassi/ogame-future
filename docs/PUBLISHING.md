# Pubblicazione di Future for OGame

Stato al 2026-12-08 (1.19.2). Decisioni di Nicola: nome pubblico **Future for OGame**; tetto di `dist` a 1 700 000 byte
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
   conformità e la bozza sotto. **Insieme** si caricano l'estensione su Chrome Web Store e AMO: un ToolDev ha
   confermato a Nicola (2026-12-08) che le revisioni degli store possono partire durante l'attesa. È un'eccezione
   ad AGENTS.md §5 per Future; se la toleration viene negata, le schede si ritirano.
   **2026-12-08: 1.19.2 inviata in revisione su Chrome Web Store (pubblicazione automatica spenta) e su AMO.**
   **2026-12-08: lo userscript è anche su Greasy Fork** (https://greasyfork.org/scripts/609808-future, decisione di
   Nicola, prima della richiesta sul forum; Greasy Fork riscrive `@updateURL`/`@downloadURL` verso sé).
   La richiesta sul forum: da pubblicare col modulo del forum (testo nella conversazione del 2026-12-08).
4. **Prova in gioco completa** con il browser di sviluppo (`npm run dev`): panoramica, flotta 1–2, galassia, posta,
   classifica, Orion, telefono. Console senza `[Future]`.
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

## Autoverifica §7

| Punto | Esito | Prova |
|---|---|---|
| Un clic = una azione | sì | nessun invio senza clic; `docs/OGLIGHT-RULES.md` regola 3 |
| Niente programmazione, auto-refresh, polling | sì | `constraints.mjs src`: nessun `setInterval` fuori da `planet-menu` (età dei dati, nessuna rete) |
| Chiamate di background solo al caricamento | sì | `core/guard.ts`: finestra 'page-load' chiusa dopo il caricamento; poi solo 'user-sync' (clic), 'user-view' (API pubblica / ranking PTRE da ciò che il giocatore apre), 'user-browse' (PTRE, interruttore) |
| `accountInfo` una volta per sessione, niente `cp=` in background | sì | `data/account-info.ts`; regola `cp=` in `constraints.mjs` |
| Niente allarmi automatici | sì | `Notification` solo nei promemoria manuali (regola in `constraints.mjs`) |
| Niente probe fuori da galassia/posta | sì | AGENTS.md §1.5.1, nessuna chiamata `miniFleet` |
| Niente UI alternativa o scorciatoie di flusso | da approvare | aree grigie 3, 5, 7 |
| Niente imitazione premium | sì | nessuna coda di costruzione |
| Monetizzazione intatta | da approvare | aree grigie 1, 2 |
| Niente costi né pubblicità | sì | solo il link facoltativo a Ko-fi (§1.8: «an optional donation button» è permesso), nel benvenuto e in Impostazioni › Guida |
| Nessun dato esce senza consenso | sì | tabella «Your data» del README; PTRE con dati del giocatore solo con chiave |
| API pubbliche dal server dell'universo, in cache | sì, conferma chiesta | passo 1; proxy solo per rapporti/statistiche |
| Sorgente leggibile, commenti di conformità | sì | `build.mjs` `minify: false`; `constraints.mjs dist` |
| Aree grigie segnate | sì | `// GRAY AREA` nel codice, tabella sopra |
| Toleration | **non ancora chiesta** | passo 3 |

## Bozza della richiesta (forum OGame Origin)

> **Tool submission: Future for OGame (userscript)**
>
> Future for OGame is a Tampermonkey userscript that adds planning and overview tools inside the game's own pages:
> a construction plan with ROI, an account board, a planet menu with moons side by side, fleet helpers that fill in
> the game's form (the player always presses Send), inbox summaries, an expedition journal and Project Orion tools.
> Source (MIT, not minified): https://github.com/nicolagalassi/ogame-future
>
> Network: every request goes through one guard. Background requests happen only on page load (accountInfo once per
> session, the page's event list and production queues), the rest only from what the player clicks or opens. No timers
> or polling, no `cp=` in background requests, no automatic notifications. Data stays in the browser; PTRE receives the
> player's data only with the player's team key (sending while playing is off by default), and OStats Sync (userscript
> only) only after the player connects their own OStats account.
>
> Future is also built, from the same source, as a browser extension for Chrome and Firefox (Manifest V3): the
> same code runs in the page, and a small bridge keeps its data in the extension's storage, with no network. We ask
> that the toleration cover both forms. As a ToolDev confirmed we could, the extension is being submitted to the
> Chrome Web Store and Firefox Add-ons while this request is reviewed; if the toleration is refused, we withdraw it.
>
> We would like your approval on these points, several of which follow OGLight: [table above].
> Question: Future reads the universe's public API files (players/highscore/serverData/playerData.xml) directly from
> the universe's own server, without cookies and cached, as §6 lists them and as OGLight does. Is that fine, or should
> they go through ogapi.faw-kes.de as well (and with which URL format)?
