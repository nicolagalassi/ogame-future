# Pubblicazione di Future for OGame

Stato al 2026-12-01 (0.3.214). Decisioni di Nicola: nome pubblico **Future for OGame**; tetto di `dist` a 1 400 000 byte.

## Nome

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
   conformità e la bozza sotto. Niente store di estensioni prima della toleration.
4. **Prova in gioco completa** con il browser di sviluppo (`npm run dev`): panoramica, flotta 1–2, galassia, posta,
   classifica, Orion, telefono. Console senza `[Future]`.
5. **Dopo la toleration:** release su GitHub con changelog, schermate, eventuale scheda su Greasy Fork/OpenUserJS
   (stesso `@updateURL`), stato aggiornato nel README.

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
| Niente costi né pubblicità | sì | — |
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
> player's data only with the player's team key (sending while playing is off by default).
>
> We would like your approval on these points, several of which follow OGLight: [table above].
> Question: Future reads the universe's public API files (players/highscore/serverData/playerData.xml) directly from
> the universe's own server, without cookies and cached, as §6 lists them and as OGLight does. Is that fine, or should
> they go through ogapi.faw-kes.de as well (and with which URL format)?
