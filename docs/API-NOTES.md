# API OGame usabili dal tool — riferimento PrOGect

Mappa delle API OGame sfruttabili da PrOGect e di come usarle **in modo leggero e conforme**.
Ogni endpoint riporta il suo vincolo di conformità **al punto d'uso** (riferimenti a `AGENTS.md`).

> **PrOGect** è un vecchio progetto di Nicola, abbandonato. Il suo codice (`PrOGect.user.js`) resta
> solo come fonte di dati utili allo sviluppo (endpoint, forme degli URL, harness del browser dev).
> Future non lo nomina nei testi del gioco né nei commenti del codice pubblicato.

**Fonti:** `AGENTS.md` §1.3/§1.5.1/§4/§6 (autorevoli) · doc `ogame-one/docs/EXTERNALDATAEXPORT.md`
(verificata live su Singularity `s808-en`, 13.0.0-beta) · endpoint realmente usati in `PrOGect.user.js`.

> Regola d'oro: **una feature nuova ≈ funzione pura sui dati GIÀ idratati + un po' di UI**, non un
> nuovo sistema di fetch/sync. Vedi "Inventario data-layer" e "Regola operativa" in fondo.

---

## Livello 1 — API pubblica ufficiale (nessuna sessione, nessuna toleration)

File statici per-universo con dato aperto (giocatori, classifiche, universo, server).

```
https://<sX-XX>.ogame.gameforge.com/api/<file>?toJson=1      # oppure .xml
```

| File | Contiene | Cadenza |
|---|---|---|
| `players.xml` | id↔nome, stato (inactive / vacation / banned) | ~oraria |
| `universe.xml` | tutti i pianeti: id, nome, coord, playerId, luna | ~oraria |
| `highscore.xml` | classifica per tipo (generale / eco / ricerca / flotta / difesa) | ~oraria |
| `alliances.xml` | alleanze e membri | ~giornaliera |
| `playerData.xml` | dettaglio di un giocatore (pianeti + lune + punteggi) | on-demand |
| `serverData.xml` | costanti universo (velocità, campo detriti, ...) | ~settimanale |
| `localization.xml` | nomi tech/missioni localizzati | ~settimanale |
| `universes.xml` | mappatura universi | rara |
| `https://lobby.ogame.gameforge.com/api/servers` | lista server lobby | rara |

**Conformità:**
- **§6 — file pubblici direttamente dal server dell'universo** (`https://sX-XX.ogame.gameforge.com/api/*.xml`, senza cookie), come li indica §6 e come fa OGLight (tollerato). Il proxy della comunità `https://ogapi.faw-kes.de/` serve per gli endpoint di rapporti e statistiche (Livello 2); non pubblica il formato degli indirizzi (verificato il 2026-12-01: nessuna documentazione, percorsi di doc 404). Domanda di conferma a un ToolDev in `docs/PUBLISHING.md`.
- **§6 — cache OBBLIGATORIA, niente polling:** aggiornano a intervalli fissi (ora → settimana), rispettali.
- **§5 — toleration:** una feature che usa **solo** questi dati (o dati incollati a mano) NON richiede
  toleration. Appena si aggiunge scraping dal gioco, serve.

---

## Livello 2 — Endpoint report / statistiche (proxy + stringa API del report)

Rapporti spionaggio / battaglia / espedizione: si aprono con la **stringa API** del report (pulsante
"API" in gioco) passata al proxy o al simulatore. PrOGect lo fa già (es. `genTrashsimLink`).

**Conformità §6:** via proxy (o, per eccezione, chiave privata riservata a pochi tool); non inventare
endpoint o credenziali.

---

## Livello 3 — Endpoint in-game AJAX (sessione autenticata, same-origin)

I dati ricchi/live. Chiamate `fetch` con `credentials:'include'` e header
`X-Requested-With: XMLHttpRequest`. Sono quelli che PrOGect **già usa** su v13.

| Endpoint (`index.php?...`) | Dà | Vincolo al punto d'uso |
|---|---|---|
| `page=componentOnly&component=externaldataexport&action=accountInfo` | **la fonte più ricca**: pianeti/lune, produzione oraria reale, edifici/navi/difese, ufficiali, ricerche, buff item, species | **§4.1: leggere UNA volta, MAI in polling** (rinfresca l'highscore di tutto = segnala che sei online). Filtrare client-side. Propagare `newAjaxToken`. |
| `...externaldataexport&action=speciesBonuses` | bonus Forme di Vita (frazioni; ×100 per %) | come sopra; capability-probe 1×/sessione |
| `...externaldataexport&action=technologyQuantities` | quantità tech del **pianeta attivo** | come sopra |
| `...externaldataexport&action=importExportInfo` | offerta del giorno | 1×/sessione al page-load; di nuovo a un page-load solo se l'offerta letta era già usata e sono passati 10 minuti dall'ultimo tentativo (eventi: ogni 8 ore) |
| `page=componentOnly&component=eventList&action=fetchEventBox` | movimenti flotta in arrivo/uscita | **§1.3/§4: solo su apertura popup / page-load, mai a timer** |
| `page=ingame&component=movement` | pagina movimenti flotta | idem |
| `component=galaxy&action=fetchSolarSystemData` (ex `fetchGalaxyContent`) | contenuto sistema (galassia) | on page-load / interazione utente; **mai loop** |
| `page=standalone&component=empire` | vista impero (campi/temperature che l'API non espone) | on-demand |
| `page=ajax&component=lfbonuses` (fallback `standalone`) | bonus LF (pagina) | on page-load / azione utente |
| `page=ajax&component=productionqueue` | coda di produzione | on page-load / azione utente |
| `component=facilities` / `messages` / `messagedetails` / `repairlayer` / `jumpgate` / `traderOverview` | strutture / messaggi / dettaglio / riparazioni / salto / mercante | on page-load / azione utente |

**Vincoli trasversali (validi per TUTTO il Livello 3):**
- **§4.2 — MAI `cp=<planetId>` in una chiamata di background.** Cambia il pianeta attivo della
  sessione (mutazione di stato). Per dati cross-pianeta usare `accountInfo` (li contiene tutti) e filtrare.
- **§1.3 / §4 — le chiamate di background partono SOLO al page-load,** mai su timer/loop/auto-refresh,
  mai in continuo. Ogni chiamata genera **attività** visibile in galassia.
- **§1.1 — 1 click = 1 azione** per tutto ciò che *agisce* (invii, ordini).
- **§1.5.1 — niente probe diretto** attaccato a coordinate/liste custom: i nuovi bersagli passano dal
  flusso galassia nativo (probe diretto OK solo da report inbox / galassia).
- **§5 — toleration richiesta:** leggere dati live dal gioco è il caso del tool → va sottoposto a review.

---

## Inventario data-layer (dati GIÀ idratati — la chiave del "senza appesantire")

Prima di fetchare, controlla qui: nel ~90% dei casi il dato c'è già.

### `ogl.db.*` — stato persistito (GM storage)

| Chiave | Contiene | Abilita (a costo zero) |
|---|---|---|
| **`myPlanets`** | per pianeta/luna: coord, nome, livelli edifici/navi/difese/ricerche per ID, risorse live, produzione oraria, storage, temperatura, campo | overview impero, calcoli produzione/valore flotta, planner build |
| `serverData` | costanti universo (velocità, campo detriti, ...) | qualsiasi calcolo legato alle regole server |
| `lfBonuses` | bonus Forme di Vita già parsati (frazioni) | calcoli LF-aware |
| `udb` / `pdb` / `tdb` | DB universo / giocatori / target taggati | liste bersagli, ranking, attività (view-only) |
| `stats` | statistiche spedizioni/raid | recap, grafici, medie |
| `fleetLimiter`, `previousFleet`, `shipsCapacity`, `keepEnoughCapacityShip` | helper flotta | preset invii, limiti, "tieni cargo" |
| `browserNotificationList` | notifiche per-evento scelte dal player | promemoria conformi (§1.4) |
| `activeItems`, `nextImportExport` | item attivi, offerta del giorno | timer buff, avvisi offerta |
| `tags`, `quickRaidList`, `spytableFilters` | organizzazione target/report | liste e filtri custom (view-only) |
| `options`, `configState`, `dataFormat`, `userLang` | preferenze | UI / impostazioni |

### `ogl.cache.*` — dati vivi in memoria (sessione corrente)

| Chiave | Contiene | Nota |
|---|---|---|
| **`movements`** | flotte in volo (da eventList/DOM), per coord | base per ogni feature sui movimenti; già usato per indicatori attacco/detriti |
| `reports`, `raids`, `counterSpies` | working set spionaggio/raid | tabella spionaggio, auto-clean |
| `toSend` | selezione invii correnti | flusso invio flotta |
| `ptreLogs` | dati PTRE | integrazione PTRE |

---

## Regola operativa (come aggiungere una feature "leggera")

Nell'ordine:

1. **Il dato è già in `ogl.db` / `ogl.cache` o nel DOM della pagina aperta?**
   Leggere il DOM aperto NON è una chiamata di background e NON aggiunge attività. → calcola e mostra, fine.
2. **Idrata una volta al login,** poi tieni lo stato aggiornato leggendo il DOM mentre il player naviga.
3. **Dati esterni / altri giocatori → API pubblica (Livello 1)** dal server dell'universo, con cache che rispetta la cadenza.
4. **Riusa l'infra esistente** (`ogl._fetch`, `ogl.cache`, `ogl.db.myPlanets`, capability-probe di
   `externaldataexport`) invece di introdurre nuovi fetch/timer.
5. **Deve agire sul gioco?** 1 click = 1 azione, flusso UI nativo.

## Checklist prima di aggiungere una feature che tocca dati

- [ ] Il dato è già idratato (`db`/`cache`/DOM)? Se sì, nessun fetch.
- [ ] Se serve un fetch: parte solo al **page-load/login**? Nessun timer/loop/auto-refresh (§1.3/§4).
- [ ] Nessun `cp=` in chiamate di background (§4.2). Nessun polling di `accountInfo` (§4.1).
- [ ] Nessun probe diretto su liste/coordinate custom (§1.5.1).
- [ ] Nessuna azione multipla da 1 click (§1.1); nessuna azione schedulata (§1.2).
- [ ] Se esce dato dalla macchina o si scrapa il gioco: toleration da sottoporre (§5).
- [ ] API pubbliche dal server dell'universo e **in cache**; rapporti/statistiche solo via proxy (§6).

---

## PTRE `api_get_ranks.php`: quando legge la classifica (verificato il 2026-12-03)

Una lettura al giorno, alla **mezzanotte locale della comunità** dell'universo (`timestamp` tondo all'ora), uguale per tutti i giocatori di quell'universo. È il riferimento dei «punti da mezzanotte» nella Classifica (`src/data/ptre.ts`); il fuso del browser del giocatore non conta.

| Comunità | Lettura (UTC) |
|---|---|
| it, de, es, fr, pl, nl, dk, cz, sk, hu, hr, si | 23:00 (Europa centrale) |
| en, pt | 00:00 |
| gr, ro | 22:00 |
| tr, ru | 21:00 |
| jp | 15:00 · tw 16:00 |
| ar 03:00 · us 05:00 (New York) · mx 06:00 | |
| br | 04:00: un'ora dopo la mezzanotte di Brasília |

Universi chiusi o accorpati restano all'ultima lettura (s269-it: 1/12). OGame pubblica `highscore.xml` una volta l'ora, quindi i punti di PTRE possono essere fino a un'ora più vecchi dell'etichetta. OStats (API a pagamento, una lettura l'ora) è stato provato in 0.3.222 e tolto in 0.3.223: PTRE copre già tutte le comunità.

## OStats Sync (`https://sync.ostats.eu/v1/`, verificato il 2026-12-05)

Alternativa a PTRE. Contratto condiviso con OGameOne, OGLight, Infinity e AGR:
`https://sync.ostats.eu/integrations/ostatssync-client.js`. API: `https://sync.ostats.eu/v1/openapi.json`.

- **Niente CORS:** le chiamate dalla pagina del gioco vengono rifiutate, quindi passano da `GM_xmlhttpRequest`.
  Nell'header ci sono `@connect sync.ostats.eu` e `anonymous: true`, per non mandare cookie. Il trasporto sta in
  `core/guard.ts` (`gmTransport`). Nell'estensione non c'è, quindi lì la funzione manca.
- **Collegamento:**
  - `https://sync.ostats.eu/connect?source=userscript&label=…` dà un codice monouso di 60 secondi. La pagina lo
    rimanda alla finestra che l'ha aperta con `postMessage` (`{ type: 'ostatssync:userscript-authorize-code',
    authorizeCode }`, origine `https://sync.ostats.eu`), oppure il giocatore lo incolla.
  - `POST auth/userscript/exchange` `{ authorize_code, label }` restituisce `{ token: 'oo_…', session }`. Il campo
    `client` è facoltativo e accetta solo `ogameone`, `oglight`, `infinity`, `antigamereborn` e `connector`;
    Future non lo manda.
  - Poi `POST me/game-identity` `{ universe, nick, player_id }`.
  - `DELETE auth/userscript/self` scollega il dispositivo.
- **Universo:** si scrive `s808-en`, come lo prende OStatsSync dall'host, non come l'`en123` degli esempi OpenAPI.
- **Pianeti:** `GET ingest/player-planets?universe=&player_id=`, con risposta 401 se manca il token. Future lo
  chiama a ogni apertura della scheda giocatore (non di nuovo entro due minuti) e lo unisce alle posizioni
  con `mergePtrePlanets(…, 'ostats')`. Il pulsante «Aggiorna» della scheda chiede subito (`user-sync`). La risposta (vista il 2026-12-05 con l'account di Nicola) è un array di righe
  `{ coords, captured_at, planet_name, has_moon, position, galaxy, system, activity_min, moon_activity_min, debris }`,
  senza `player_id`: il proprietario è il giocatore chiesto. Non è nell'OpenAPI: ogni risposta è annotata (`ostatsSync.last`, con stato, righe, pianeti letti e nomi
  dei campi) e mostrata in Impostazioni › OStats, così un formato non letto si distingue da una lista vuota.
- **Spiata:** `POST ingest/spy-report` `{ universe_code, events: [RawSpyReportEventDto] }`, con `shared: true`
  perché è inviata a mano. Le navi e le difese per id arrivano da `data-raw-fleet` e `data-raw-defense`.
- **Galassia:** `POST ingest/galaxy-scan` `{ universe_code, events }`, al massimo 500 eventi, a ogni sistema disegnato
  (`user-browse`). `debris` è `{ total }`; `player_status` sono le classi del gioco (`status_abbr_…`) in ordine
  alfabetico separate da spazio; una posizione vuota è `player_id: 0`; 60 minuti = nessuna attività. 429 = troppe
  richieste per sessione (limite non pubblicato): i sistemi partono con il prossimo aperto.
- **Attività e detriti dei pianeti:** `activity_min` e `moon_activity_min` sono minuti (0 = attivo ora; assente
  o null = non noto). Future li mostra come il gioco: `*` sotto i 15, i minuti fino a 59, niente da 60, `?` se
  non noto. `debris` può essere un numero o una mappa `{ total }`. Se la lettura di OStats è più recente di quella
  di Future, sostituisce attività, detriti e ora; altrimenti vince quella di Future.
- **Bacheca bersagli e note:** `GET ingest/target-notes?universe=`, solo dal clic su «Scarica da OStats» nella
  lista OStats (`user-sync`), in sola lettura. La risposta non è documentata: il parser accetta un array o una
  chiave `notes`/`targets`/`items`/`data` con `player_id`/`target_player_id`, `player_name`/`label`, `notes_md`.
  L'ultima risposta (HTTP, righe, campi) è in Impostazioni › OStats. `POST ingest/target-notes` non c'è ancora:
  da aggiungere solo dopo aver visto la risposta vera. Un `notes_md` vuoto cancella la nota del team, e la POST
  non ha id del team, quindi raggiunge tutti i team dell'universo. `teams/{id}/targets` vuole l'id del team e
  forse il login web: non usato.
- **Orari di attività di un giocatore** (verificato il 2026-12-05 col token del dispositivo di Nicola, s808-en):
  - L'id del team arriva da `GET ingest/team-streams?universe=`, che risponde `{ streams: [{ teamId, ticket, expiresIn }] }`.
    `GET teams` e `GET me` col token `oo_` rispondono 401: sono per il login web. Non vanno mai chiamati, perché
    Future cancella il token su un 401.
  - `GET userscript/intel/teams/{team}/players/{id}/activity-matrix?day=AAAA-MM-GG&scope=all|day|weekday&weekday=&timezone=`
    restituisce `{ playerId, scope, coverageDays, availableDays, lastSampleAt, timeZone, bodies: [{ coords, hasMoon,
    samples: [{ minute, activityMinutes, isMoon, aggregated? }], weekly: [7] }] }`.
  - `minute` è il minuto del giorno nel fuso chiesto: senza `timezone` è UTC.
  - `weekday` va da 0 = lunedì a 6 = domenica, come in `weekly`.
  - `activityMinutes` è quello che carica OStatsSync dalla galassia: 0 = attivo, 15–59 = minuti fa, 60 = visto inattivo.
  - Si riempie con l'attività che i team caricano dalla galassia, anche con Future dalla 1.45.0.
  - Future chiede solo al clic su «Orari» nella scheda (`user-sync`). Tiene gli id dei team per un'ora
    (`ostatsSync.teams`; una lista vuota non si tiene) e somma le ore di tutti i team, al massimo tre.
  - OStatsSync carica ogni osservazione in tutti i team di chi la carica (niente `team_id`). Per questo
    un'osservazione con le stesse coordinate, corpo, minuto e attività conta una volta sola.
  - Il formato è stato visto su un solo campione. In `scope=all` il campione ha `aggregated: true` e il minuto
    arrotondato a 5; con più giorni non si sa ancora se un campione aggregato valga per più osservazioni.
    Future lo conta come una. Il guard accetta solo questa forma esatta
    del percorso (team uuid, giocatore numerico), mai un prefisso `teams/`.
