# Future — passaggio di consegne

Questo file riassume lo stato del progetto e le decisioni prese con Nicola, per chi
riprende il lavoro (un altro agente o un'altra macchina). Leggi prima `CLAUDE.md`,
`AGENTS.md`, `docs/OGLIGHT-RULES.md` e `docs/API-NOTES.md`.

PrOGect, citato in queste note, è un vecchio progetto di Nicola, abbandonato: da lì vengono dati
utili allo sviluppo (endpoint, URL, harness), ma Future non lo nomina nei testi né nei commenti.

## Dove sta il codice

- Repo: `nicolagalassi/ogame-future`.
- Tutto è su `main`. Ogni lavoro parte da un ramo `claude/<argomento>`, PR in bozza, merge su `main` (versione alzata a ogni push).
- Accentra (1.2.0, Nicola, 2026-12-04): niente più «Una volta sola verso» nel menu; dopo C o V un clic su un pianeta o una luna della lista pianeti riprepara lo stesso invio verso quel corpo per il giro (la luna principale resta). `pickArmed` / `collectActive` in `modules/fleet/index.ts`; solo pagina 1.
- Flotte viste (1.11.0, Nicola, 2026-12-05): «Simula» nel tooltip delle navi in lista eventi e falange, secondi dall'ultima scansione nel titolo della falange (`docs/OGLIGHT-RULES.md` regola 14).
- Pianifica (1.10.0, Nicola, 2026-12-05): chip col costo in Pacchetti Metallo (MSU 3:2:1 / un giorno di produzione di metallo dell'account, come in OValue).
- Rottamatore (1.1.0, Nicola, 2026-12-04): «Da dove» ha «Tutta la flotta» (le navi di tutti i corpi sommate, senza satelliti, crawler e difese); «Deposito» sceglie il pianeta il cui deposito riceve il ritorno (salvato; automatico = il pianeta di partenza, da una luna il suo pianeta, dalla flotta unita il primo pianeta); la resa arriva al 100%.
- Versioni SemVer dalla 1.0.0 (2026-12-04, pubblicazione finale; prima 0.3.0–0.3.246 solo con l'ultimo numero): regole in `CLAUDE.md`.
- Storico: le prime sei PR erano impilate così:

| PR | Ramo | Contenuto |
|---|---|---|
| #1 | `feat/project-base` | guard di rete, storage, i18n, accountInfo una volta per sessione, `npm run check` |
| #2 | `feat/planet-menu` | menu pianeti affiancato (pianeta + luna), barra strumenti |
| #3 | `feat/dashboard` | plancia account, code di produzione, miniere più convenienti |
| #4 | `feat/fleet` | pulsanti flotta, riserve, fleetsave, spedizione, salto, scorciatoie |
| #5 | `feat/costs` | pannello costi sulle pagine tecnologia, pianificatore |
| #6 | `feat/messages` | riepiloghi in posta, diario spedizioni, barra a pulsanti con dati, giro impeccable |

Per partire: `git checkout main && npm ci && npm run check`.
Lo script compilato (non minificato) è `dist/future.user.js`.

## Regole che valgono sempre

- Ogni chiamata di rete passa da `src/core/guard.ts`; mai `fetch` diretto altrove.
- Mai `cp=` nelle chiamate di background. Le chiamate di background partono solo al
  caricamento pagina, al massimo una volta per sessione, oppure dal clic su Sync.
- L'invio di una flotta resta sempre un clic del giocatore.
- Niente probe diretto fuori da posta e galassia. Niente notifiche per eventi di gioco.
- I dati restano in locale (§1.9).
- **Regola di Nicola: se OGLight lo fa già, è permesso** anche se AGENTS.md lo vieterebbe
  (esempio: spostare il banner SALE a destra). OGLight è MIT: tenere "© 2019 Oz".
- Stile codice: apici singoli, righe lunghe, niente Prettier.
- Lingue: it, en, fr, de (`src/i18n/*.json`). Nicola scrive in italiano.

## Decisioni di Nicola

- Sincronizzazione tra dispositivi (1.31.0, Nicola, 2026-12-21): solo codice, niente account; dati cifrati sul dispositivo
  (AES-GCM, chiave derivata dal codice con HKDF, nomi delle chiavi nascosti con HMAC); il codice si copia o si condivide dalla
  maschera. Server: Worker Cloudflare `future-sync` con un Durable Object SQLite per cassetta (`sync/`, deploy con
  `npx wrangler deploy -c sync/wrangler.jsonc`, dominio `future-sync.ovalue.net`). Client in `src/data/device-sync.ts`,
  regole di unione in `src/engines/sync-plan.ts` (chiavi del solo dispositivo in `DEVICE_ONLY`).
  Dalla 1.54.0 ogni dispositivo sceglie le voci che sincronizza (`PARTS` in `sync-plan.ts`, scelta in `future:sync.off`, mai
  sincronizzata): una chiave nuova va assegnata a una voce in `PART_OF`, il test lo controlla. Zona grigia: resta su `fixes`
  e va dichiarata nella richiesta di toleration prima di arrivare su main.
- Scheda «Future» nella posta (1.31.0, Nicola, 2026-12-21): le novità di ogni versione, testi in `src/data/news.ts`, da
  aggiornare a ogni versione che cambia qualcosa di visibile.
- Formato userscript (Tampermonkey); estensione più avanti. Nome pubblico **Future for OGame** (2026-12-01); `@name Future` resta l'identità in Tampermonkey. Preparativi di pubblicazione: `docs/PUBLISHING.md`.
- Grafica "ibrido adattivo", poi rifinita con le regole di impeccable (pbakaus/impeccable):
  niente bagliori, strisce laterali, gradienti decorativi, etichette maiuscole, icone a carattere;
  strisce di dati con linee sottili (`gap:1px` / ombre `#1F2C40` su celle `#0D1522`); testo ≥ 10px.
  Icone SVG condivise in `src/core/icons.ts`, `BASE_SHEET` in ogni finestra Shadow DOM.
- Menu pianeti affiancato: pianeta e luna sulla stessa riga, skin del pianeta sempre visibile,
  luna cliccabile, niente barre di deposito sulle lune.
- Barra in alto (opzione C): tre pulsanti con dati (Plancia +X/g, Piano −mancante, Diario oggi),
  sync e impostazioni a lato.
- Flotta: i pulsanti preparano tutto in fleet1; fleetsave come PrOGect (galassia/sistema vuoti =
  quelli del pianeta di partenza); la riserva non vale per le spedizioni; "ignora cibo".
- Flotta (2026-11-11): Trasporto (T) e Schiera (D) sono interruttori che restano accesi e aprono un
  pannello: galassia / sistema / posizione separati (vuoti = quelli del corpo), pianeta/luna, risorse
  (simboli M/C/D disegnati in `fleet/icons.ts`), poi CL o CP seleziona i cargo che servono, imposta
  destinazione e missione e carica. Navi scelte a mano restano. Senza riserve.
  Campo risorsa vuoto = 0; clic sul simbolo M/C/D = tutto quello che c'è; "Svuota" azzera. Aperta dai
  link Trasporto / Schiera del gioco (galassia: `mission=3|4&galaxy&system&position&type` nell'URL),
  la pagina flotta accende quella modalità con le coordinate e mette il cursore sul metallo (una volta per pagina).
  Modalità, coordinate e risorse valgono solo per la pagina aperta: refresh o cambio corpo ripartono puliti. La vecchia coppia trasporto/schieramento
  verso la luna principale (con le riserve) è la "Raccolta spedizioni", funzione secondaria (C, V).
- Flotta (2026-11-29, 0.3.196): le tessere da carico sono CL, CP, Pathfinder e Riciclatrice e si accendono in
  ordine (la prima si usa per prima, le altre coprono il resto; navi scelte a mano restano). Missione di default
  come OGLight (`defaultMission`: Trasporto, Schieramento o spenta, nelle impostazioni flotta): navi scelte a mano
  e nient'altro → luna del pianeta (pianeta dalla luna). Con navi scelte a mano o T/S acceso, un clic su un altro
  corpo del menu pianeti è la destinazione (Ctrl/Cmd/Maiusc/Alt lo aprono; mai dopo un'azione di Future o su una
  pagina aperta con un bersaglio); pagina 2 tramite il menu scorciatoie del gioco (`#slbox`). Area grigia, regola 12
  di `docs/OGLIGHT-RULES.md`.
  Icone della barra piene, niente neon.
- Regole per corpo (2026-11-06): navi, risorse, portale (lune) sono regole separate, ognuna con
  un interruttore globale (barra flotta; il portale anche nel dialogo del salto); cibo = "ignora
  cibo". Il fleetsave ha navi + risorse sue e ignora gli interruttori. "Copia su…" copia solo le
  regole scelte sui corpi scelti; ogni regola mostra Attiva/Spenta/Vuota e su quali altri corpi
  è uguale. Vecchi salvataggi: il portale usa le navi della riserva finché non ha la sua.
- Diario spedizioni: niente lista "ultime spedizioni"; navi con le immagini del CDN del gioco.
- Riepilogo spedizione in posta: esito e MSU sopra, navi centrate sotto, colore del riquadro
  per la dimensione (grigio normale, ciano grande, oro enorme), esaurimento sotto.
- Impostazioni più snelle (2026-12-05, 1.9.1), chieste da Nicola:
  - Una riga breve per ogni descrizione: cosa fa l'opzione, non come.
  - PTRE e OStats sono nella stessa scheda «Team»; una scheda salvata `ptre` o `ostats` apre «Team».
    I commenti nel codice e questi documenti dicono ancora «Impostazioni › PTRE/OStats»: vuol dire «Team».
  - Il consenso si piega sotto «Cosa invia Future» una volta data la key o fatto il collegamento.
    «Cosa parte mentre giochi» resta aperto finché l'invio automatico è spento (§1.9).
  - Errori e risposte di diagnostica sono piegati.
  - Regola di Nicola: nell'interfaccia nessun «come OGLight» né altri tool citati. I nomi restano solo dove
    servono (import del file di OGLight, link al convertitore Ogotcha); i riferimenti vanno nella presentazione.
- OStats, orari di un giocatore (2026-12-05, 1.9.0), chiesto da Nicola («orari di presenza, come PTRE»):
  - Nella scheda giocatore c'è il pulsante «Orari», solo se collegati. Al clic mostra le 24 ore viste dai team
    (`activity-matrix`), per tutti i giorni o per un giorno della settimana, nel fuso del browser.
  - Le barre sono le stesse del grafico PTRE (`activityBars`).
  - Il testo di consenso dice cosa parte: id del giocatore, giorno, fuso orario.
  - Si vede qualcosa solo se i compagni caricano l'attività con OStatsSync. Future non carica attività su OStats:
    sarebbe una decisione a parte, con consenso (§1.9).
- 1.8.1 (2026-12-05): la 1.8.0 era su main senza `dist` ricostruito (commit fatto prima del build). `check:push`
  ora fallisce se il `dist` ricostruito differisce da quello del commit.
- OStats, attività e bacheca (2026-12-05, 1.8.0): le righe dei pianeti di OStats portano attività e detriti
  (`SeenActivity` ammette '?' = non noto). Nuova bandierina `ostats` con la sua lista nel pannello laterale e
  «Scarica da OStats» (GET target-notes, sola lettura): i nuovi bersagli prendono la bandierina OStats, una nota del
  team riempie solo una nota vuota. L'invio delle note a OStats manca di proposito: prima va vista la risposta vera
  (Impostazioni › OStats, «Ultima risposta di OStats sui bersagli»).
- «Non più suoi» piegato (2026-12-05, 1.7.2): se l'ultima risposta di OStats ha almeno tanti pianeti quanti ne
  elenca l'API, la sezione è un `<details>` chiuso («· OStats ha tutti i suoi N pianeti»). Nicola: le posizioni
  lasciate servono solo per trovare un pianeta spostato.
- OStats, risposta vera (2026-12-05, 1.7.1): le righe hanno `captured_at` e non `player_id` (15 righe, 0 lette
  prima della correzione). I pianeti si chiedono a ogni apertura della scheda, non di nuovo entro due minuti (Nicola:
  niente limite orario). `activity_min`, `moon_activity_min` e `debris` arrivano ma Future non li usa ancora.
- OStats nella scheda giocatore (2026-12-05, 1.7.0): riga «OStats Sync: N pianeti del team, alle HH:MM · K aggiunti
  o aggiornati qui / già tutti noti» e pulsante «Aggiorna» (chiede subito, oltre il limite orario). In Impostazioni
  › OStats l'ultima risposta (HTTP, righe, pianeti letti, campi). La forma vera della risposta resta da verificare
  con l'account di Nicola: se «righe» > 0 e «pianeti letti» = 0, adattare `parseOsyncPlanets` ai campi mostrati.
- Temi su main (2026-12-05, 1.6.0): Nicola ha chiesto di unire `nicolagalassi/theme` a main insieme a OStats Sync;
  la regola «il branch dei temi non si unisce» non vale più.
- OStats Sync (2026-12-05, 1.4.0): alternativa a PTRE (Nicola), in Impostazioni › OStats. Collegamento con il
  codice di OStats. Scarica i pianeti del team nella scheda giocatore e invia la spiata scelta dal pulsante della
  tabella spiate; con PTRE e OStats entrambi collegati si sceglie dove va il pulsante (`spy.sendTo`). Nessun
  altro upload. Chiamate e regole in `core/guard.ts` (`OSTATS_SYNC_CALLS`) e in `docs/API-NOTES.md`. Nicola ha
  scelto di pubblicarlo su main; manca un precedente scritto in OGLIGHT-RULES, quindi l'ok di un ToolDev resta
  da chiedere.
- Tabella spiate (2026-12-04, 1.3.0): righe fitte (22px, pulsanti 20px; 28px e 24px su telefono e touch).
  Evidenza a soglie in Impostazioni › Posta e spiate: fino a 3 soglie per Bottino e per Flotta, ognuna con un
  colore della palette `HIGHLIGHT_COLORS`; vale la soglia più alta raggiunta. Predefinite: giallo da 1G, rosso da
  5G (esempio di Nicola). Nessuna soglia = colonna senza colori. Difesa non si colora (Nicola).

## Dati dalla posta (tipi visti nelle pagine reali)

41 spedizione (size "0/1/2" = enorme/grande/normale), 61 scoperta, 33 trasporto arrivato,
34 schieramento **o** rientro spedizione (da :16, coordinate di partenza nel testo),
32 riciclaggio, 25 combattimento, 48 combattimento a un round, spionaggio senza messagetype.

**Schede della posta (0.3.239, Nicola, 2026-12-04).** Spedizioni, scoperte, combattimenti, trasporti, rientri,
riciclaggi e ricompense Orion diventano schede di Future (`.msg.fut-carded`). È tutto CSS sui nodi del gioco: si
nasconde il mittente, che è sempre il comando della flotta, e il testo del gioco si piega dietro il tasto «Rapporto
del gioco» (`.fut-msg-more`). La riga dell'esito, le tessere con l'etichetta presa da `data-l` (`::after`) e il valore
a destra stanno nella scheda. Nella vista a schede le azioni di Future (API, Convertitore, Rapporto del gioco) entrano
nella riga del piè di pagina del gioco, dopo i suoi tasti. Il tasto API del gioco è nascosto, perché quello di Future
copia la chiave con un clic. Combattimenti: avversario con il tag dell'alleanza (`foe`), lato (in attacco o in difesa)
e perdite nemiche (`foeLost`) dai dati grezzi. Nel dettaglio aperto («Più dettagli», `.detail_msg`) ci sono gli
stessi API e Convertitore (`decorateDetails`): prima il link mancava, ed era quello che Nicola non trovava. La vista a
lista (13.x, `msgFilteredHeaderRow`) è coperta solo dai test: su s808 c'è la vista a schede.
**Combattimenti come OGLight (0.3.243, Nicola, 2026-12-04).** Il rapporto del gioco resta primo e intero: niente
`fut-carded` e niente piega, la classe è `.msg.fut-cr`. Sotto il suo testo ci sono il dettaglio di Future (righe
Perdite, al costo delle unità, Bottino e Detriti, risorsa per risorsa), le perdite nemiche in MSU e il valore netto
con «con i detriti». API e Convertitore stanno nella riga del piè di pagina.

## Cosa manca

1. **Dashboard** (fatta il 2026-11-05 al posto della "Plancia", `src/modules/dashboard`): schede
   Riepilogo, Miniere, Strutture, Forme di vita, Navi, Difese, Rottamatore (solo calcolo, 35–75%).
   Verificato in gioco (s808-en, 2026-11-05): `selectedSpeciesId` arriva (14 pianeti, tutti
   Mechas = 3) e `speciesBuildings` contiene anche edifici di specie non attive (Umani e
   Rock'tal sui pianeti Mechas, con livelli > 0). Nomi: quelli letti dalle
   pagine del gioco (`tech.names`) vincono sulla tabella interna (`src/data/tech-names.ts`,
   forme di vita solo in inglese finché il giocatore non apre la pagina).
2. Telefono: barra d'azioni flotta fissa in basso con pulsanti grandi (serve una pagina
   flotta salvata da telefono).
3. **Galassia** (fatta il 2026-11-05, `src/modules/galaxy`, dati in `src/data/galaxy.ts`): striscia di
   riepilogo sopra la tabella (giocatori, inattivi, vacanza, lune, detriti in MSU), righe inattive e tue
   tinte, valore MSU sotto ogni campo detriti, mirino per segnare bersagli (lista con link alle coordinate,
   niente pulsante sonda), distintivo con la posizione accanto al giocatore: al passaggio del mouse una
   scheda con punti e posizioni (generale, economia, ricerca, militare, forme di vita, navi) da
   `/api/playerData.xml` come OGLight. Chiamata `user-view` del guard: solo API pubblica, senza cookie,
   in cache un'ora per giocatore. Detriti in posizione 16: stesso markup `.debris-content` delle righe
   (letto dal JS del gioco 13.1, test con quel markup).
4. Riepiloghi di spionaggio verificati su giocatori veri (2026-11-06). Nella posta 13.x a lista il
   riepilogo sta sotto la riga d'intestazione e il clic apre il report come la riga del gioco.
5. Domanda aperta: plancia, piano e diario restano finestre sopra il gioco o diventano pannelli?
6. Roadmap: nome definitivo, merge delle PR #1–#6, richiesta di
   tolleranza ai ToolDev (con le aree grigie: spostamento banner, "Ripeti" flotta).

7. **Backup** (fatto il 2026-11-06, `src/core/backup.ts`): Impostazioni → Backup dati → Esporta/Importa.
   Dal 2026-12-01 «Unisci statistiche»: dal backup di un altro dispositivo prende solo diario, storico e Orion,
   uniti record per record (`engines/merge.ts`, `isStatsKey`); il resto non si tocca. «Da un altro universo» rimosso
   (Nicola); `engines/carry-over.ts` e il suo test restano finché Nicola non decide (il floor-guard blocca il test cancellato).
   Dal 2026-12-01 c'è anche «Statistiche tra dispositivi» (Esporta / Unisci): solo diario, storico e Orion, uniti
   record per record (`engines/merge.ts`, `isStatsKey`); il resto del dispositivo che riceve non si tocca.
   File JSON locale con tutte le chiavi `future:*` (tutti gli universi e account); l'importazione unisce
   e scrive solo chiavi `future:*`. Nuovo grant `GM_listValues`.
8. accountInfo: a volte il gioco risponde "An error has occured!" (HTML). Ora quella risposta, o una
   senza pianeti, non sostituisce lo snapshot salvato; niente nuovi tentativi fino a Sync.

9. **Storico account** (2026-11-06, `src/engines/history.ts`): una voce al giorno (punti, posizione,
   produzione, flotta) quando la Panoramica mostra i punti; scheda Storico nella Dashboard con due
   grafici a una serie e la tabella dei giorni.
10. **Tabella spiate** (2026-11-06, `src/engines/raids.ts`, `src/modules/messages/spy-table.ts`): pannello dentro la
    scheda Spionaggio della posta, sopra l'intestazione colonne del gioco, con l'aspetto della posta e i pulsanti
    `<gradient-button>` del gioco. Un bersaglio per pianeta/luna, 3 giorni, ordinato per MSU all'ora di volo dal
    pianeta più vicino (formula verificata con `fleetHelper.calcDuration`). Per riga: attacco (fleet1 con `cp=`),
    simulatore del gioco, Osims (OS), OGame Simulator (OT), togli; niente sonda (§1.5.1). Galassie, sistemi, anello
    e velocità flotta da `/api/serverData.xml` (`src/data/server-data.ts`, al caricamento, cache 7 giorni).
    Chiave API dei report = `data-raw-hashcode`. Link Osims/OGame Simulator anche nei riepiloghi di spionaggio,
    link al convertitore Ogotcha (`ogotcha.oplanet.eu`) nei riepiloghi di combattimento: **da verificare** su un
    CR vero (nessuno in posta il 2026-11-06). Il guard non manda mai i cookie all'API pubblica `/api/*.xml`.
11. **Bersagli** — 2026-11-11: i **pianeti colorati sono stati tolti ovunque** (galassia, scheda Pianeti della barra, pannellino, import OGLight, modello dati: quelli salvati non si caricano più); restano bandierine e note dei giocatori, lista per classifica e stato. Storia: (2026-11-06, al posto di rivali e mirino; `src/engines/marks.ts`, `src/engines/positions.ts`,
    `src/modules/marks/`), come i pinned players e tagged planets di OGLight: bandierina per giocatore (Da
    controllare, Bersaglio, Frigo, Pericolo, Amico, Commercio) in galassia, classifica e tabella spiate; colore
    per pianeta in galassia; clic = scelta, Maiusc+clic = ultima usata. **Barra laterale** a sinistra (cella
    Bersagli nella barra del menu pianeti, 2×2 con Dashboard/Piano/Diario), come il pannello di OGLight: resta aperta mentre si gira la galassia e tra le
    pagine. Giocatori per bandierina + Recenti; scheda con punti e pianeti/lune = API `playerData` + posizioni
    viste in galassia (nuove colonie col pallino, posizioni svuotate tolte), con detriti, attività pianeta/luna
    (`*`, minuti, 60; `?` se la lettura ha più di un'ora) ed età della lettura. Pianeti colorati per intervallo,
    colore e stato (`/api/players.xml`, cache 1 giorno). Clic sulle coordinate o tasto **M** = sistema in
    galassia col loader del gioco (`loadContentNew`, come le sue frecce), posizione evidenziata. La memoria
    posizioni registra solo giocatori segnati/recenti e pianeti colorati. Niente sonda (§1.5.1): le celle
    attività aprono la pagina flotta su pianeta/luna (come OGLight). Migrazione una tantum: vecchi bersagli →
    pianeti rossi, rivali → "Da controllare".
12. **Promemoria** (2026-11-06, `src/modules/reminders`): campanelle su Code in corso (Dashboard) e sulle
    flotte della lista eventi; avviso nella pagina. Dal 2026-11-15 (0.3.97), su scelta di Nicola, opzione
    «Avvisa anche con una notifica del PC» (Impostazioni › Menu pianeti › Promemoria), **spenta di default**:
    stessa campanella messa a mano, in più la notifica del browser. **Da confermare con un ToolDev** (AGENTS.md
    §1.4: un canale esterno richiede conferma). **Da verificare**: le campanelle sulla lista eventi,
    scritte sul markup noto di OGame (`tr.eventFleet[data-arrival-time]`, `td.arrivalTime`) senza flotte
    in volo da guardare.

13. **Classifica** (2026-11-06, `src/modules/highscore`, `src/data/highscore.ts`, `src/data/highscore-api.ts`):
    sotto ogni punteggio i punti fatti da mezzanotte (verde su, rosso giù). Base = prima lettura del giorno di
    `/api/highscore.xml` (user-view all'apertura della Classifica, max 1/ora per categoria, senza cookie), o
    l'ultima di ieri se presa dalle 23:00. Nicola non vuole servizi di altri (ostats non segue s808; PTRE, usato
    da OGLight, ha la foto esatta delle 00:00): idea per dopo, un servizio nostro (cron orario su highscore.xml,
    tabella, endpoint con CORS) su Proxmox o Supabase. In generale anche i giorni per raggiungere chi è davanti
    e la stella rivale. **Nota dev**: dopo un cambio di ramo che ricrea `dist/` va riavviato `npm run dev`.

15. **Piano** (2026-11-06, `src/modules/tech/planner-view.ts`, `groupByTech`/`accountGap` in `engines/planner.ts`):
    una riga per tecnologia ("Miniera di metallo · su 14 corpi · liv. 46") aperta sui pianeti (aperta da sola fino
    a 3), ogni costo mostrato una volta, rosso dove quel pianeta non ha le risorse (tooltip: quanto manca, le voci
    precedenti del pianeta contate prima). In alto: costo del piano, risorse dell'account (tutti i corpi + in
    viaggio), quanto manca all'account; la cella Piano della barra mostra questo (MSU). Icone: le tessere dello
    sprite del gioco lette dagli stili calcolati quando si apre una pagina tecnologie (`data/tech-icons.ts`,
    nessuna richiesta). Galassia: colonna giocatore come OGLight (stato prima del nome, rank e bandierina a
    destra, colonna più larga del nome pianeta), via il pulsante Bersagli.
17. **Piano: coda e invio** (2026-11-13, 0.3.59): il trasporto del piano ignora la riserva navi (resta la
    riserva risorse). Superato: dal 2026-11-26 la tiene; dal 2026-12-04 (0.3.240) lo decide il giocatore in
    Impostazioni › Flotta › «Dove valgono le riserve» (navi e risorse separate, anche per Trasporto/Schiera;
    `reserveFor` in `engines/fleet.ts`); le risorse dei livelli in coda restano sempre, anche con Accentra e Su luna. Dal 0.3.242 anche Ultima flotta, schieramento di
    Accentra e i tasti del gioco «tutte le navi / tutte le risorse»; una riga per azione con i chip Navi / Risorse,
    disegnata da `RESERVE_USES`. Dal 0.3.245 tutto sta nella scheda «Riserve» (ex «Pianeti e lune»): interruttori per tutti i corpi,
    tabella «Dove valgono» (azioni × Navi/Risorse), valori per corpo; ogni regola ha il suo «Copia su…» con il valore attuale di ogni corpo. Dal 0.3.246 le spedizioni hanno
    la loro scheda «Spedizioni»; la nave da carico è Cargo Pesante / Cargo leggero / Pathfinder, mai automatica (0 vecchio = 203). Clic sul badge del piano nel menu pianeti = finestra Piano per pianeta con quel corpo in
    cima, evidenziato, aperto, con «Porta tutto» a fuoco (Invio prepara). Vista per pianeta divisa in sezioni:
    Da rifornire (i numeri sono quello che manca = quello che porta il tasto), In arrivo, Risorse non note,
    Pronti (i numeri sono il costo). **Coda del gioco** (`plan.queued`, `releaseQueued` in `engines/planner.ts`):
    «Sviluppa» premuto mentre qualcosa dello stesso tipo è già in costruzione (pagina: `data-status="active"`,
    oppure le code lette al caricamento) mette il livello in coda e le sue risorse restano da parte: non contano
    per il piano, per i badge, né per il pianeta di partenza di un trasporto. Si liberano quando le code lette
    dopo mostrano quel livello (partito) o niente di quel tipo (finito o annullato), o quando la pagina tecnologie
    mostra il livello costruito; anche a mano con la × nella riga «in coda». **Da verificare in gioco**:
    `data-status="active"` e i nomi della productionqueue con il Comandante.
18. **Nave principale sulla nave** (2026-11-13, 0.3.60): in fleet1 ogni nave da carico (`CARGO_SHIPS`, sonde
    comprese) ha in alto a destra un tasto cargo (in alto a sinistra c'è già il gioco). Clic = diventa la nave
    principale (impostazione salvata, la vecchia principale diventa seconda se serve) e l'azione in corso
    (luna, raccolta, piano) si prepara di nuovo con quella. Come OGLight.
19. **Spedizioni in silenzio** (2026-11-13, 0.3.61, `foreignTool` in `modules/messages/index.ts`): se un altro tool
    decora i report di spedizione (OGame Tracker, OGLight, OGame Infinity), Future toglie riepilogo, ripiegatura e
    tinta e registra soltanto nel diario, come OGLight. Segni cercati nel report, fuori dai nostri elementi: attributi
    `data-v-*` (Vue), shadow root, prefissi `ogame-tracker` / `ogt-` / `ogk-` / `ogi-` / `ogl_`. Avvistamento
    salvato (`msg.foreignAt`, 3 giorni): le pagine dopo partono già in silenzio; se dopo 4 s nessun report ha l'altro
    tool, il nostro stile torna. Impostazioni → Posta → Riepilogo spedizioni: Automatico / Sempre Future / Solo
    registra. **Da verificare** sul markup vero di OGame Tracker (scritto senza poterlo vedere).
20. **Rete di ricerca** (2026-11-13, 0.3.62, `researchNetwork` / `LAB_NEEDED` in `engines/tech.ts`): nel pannello
    di ogni ricerca un chip «Rete X · N lab» = laboratorio di questo pianeta + i migliori laboratori di altri pianeti
    fino al livello della Rete (123), contando solo quelli al livello di laboratorio richiesto dalla ricerca. Livelli dal
    last sync (accountInfo), nessuna chiamata. Rosso se il laboratorio di qui è sotto il requisito.
21. **Diario, riquadro in alto** (2026-11-13, 0.3.63): guadagno netto in grande, accanto Risorse (MSU) e Flotta
    (MSU navi trovate − perse, con «trovate · perse» sotto).
22. **Diario vs OGLight** (2026-11-13, 0.3.64): stessa formula MSU (1 / 1,5 / 3); il totale di Future include il valore
    delle navi trovate (a costo base), la colonna MSU di OGLight solo le risorse → confrontare con «Risorse».
    Detriti raccolti in pos. 16 (report di riciclaggio, pathfinder in spedizione) ora entrano nelle risorse delle
    spedizioni, come OGLight, senza contare come spedizione (`recordDebris`, `debris: true`). Report uguali con id
    diversi contano una volta (`signature` / `dedupe`, pulizia anche dei diari vecchi).
    **Correzione 0.3.65**: i report «navi trovate» portano anche le risorse (il valore delle navi): Future le
    sommava e le navi contavano due volte (OGLight con valore navi 0% = 2,28G/1,01G/472M). Ora un ritrovamento
    di navi conta solo le navi, nel parser e nelle statistiche (anche per i diari già salvati).
    **Causa vera (0.3.66)**: le 4 spedizioni in più erano report **condivisi in alleanza** (Comunicazione →
    Condivisi, `data-subtab-id="11"`), non del giocatore. Su quella scheda nessun report entra nel diario
    (spedizioni, scoperte, detriti, combattimenti) e quelli già salvati con lo stesso id vengono tolti.
    **0.3.67, markup vero (s269-it)**: Comunicazione ha le schede 10 Circolari, 14 Informazioni, 12 combattimenti
    condivisi, 11 spionaggi condivisi, **13 spedizioni condivise**; ogni report condiviso ha in `.msgHead
    .delActions` «Condiviso da <span class="… player">Nome</span>». Si riconosce da quello (`sharedBy`) o dalle
    schede 11/12/13.
14. **Grafica** (2026-11-06): tutte le finestre (`WINDOW_SHEET`) riprendono il menu pianeti: riquadri #111B2A
    con bordo #1F2C40, schede a segmenti, numeri monospazio, ciano per la selezione. Pila z-index sopra il
    footer del gioco (999999): barra laterale 1000000, finestre 1000001, popup 1000002-3.

16. **Import da OGLight** (2026-11-06, `src/engines/oglight-import.ts`): impostazioni del menu pianeti → "Da
    OGLight · Importa export" (anche "Importa" del backup riconosce il file). Il file "Export data" di OGLight
    (un universo, va importato nello stesso) diventa: pin → bandierine (rush/skull → Bersaglio, fridge → Frigo,
    star/ptre → Da controllare, money → Commercio), tag → colori (lime → verde, dblue → blu, …; gray no),
    `lastPinnedList` → Recenti, `pdb` → posizioni (solo giocatori/pianeti segnati). Quello che Future ha già
    resta. Statistiche (`stats`, aggregate per giorno): una voce riassuntiva per giorno nel Diario (`summary.count`
    + esiti), spedizioni + detriti pos. 16, scoperte; i giorni già registrati da Future non si importano (doppi).
    Raid + detriti raccolti → voci `kind: 'raid'`, riquadro "Raid" nel Diario (non contano come spedizioni).
    Carburante (`conso`) non portato: il Diario di Future non lo conta. Prova sul file reale di Nicola (Nembus):
    42 giocatori, 570 posizioni, 40.196 spedizioni, 14.178 scoperte, 138 raid su 220 giorni.

23. **Project Orion** (2026-11-14, 0.3.78, `engines/orion.ts`, `data/orion.ts`, `modules/orion`, `messages/orion-view.ts`):
    il calcolatore Orion 1.3.7 di Nicola dentro Future. Pagine Orion: sotto ogni anomalia dello scanner e ogni missione
    l'indice (MSU per ora di produzione di litio), ricompense, litio reso, piano di lancio che tiene il litio per le
    anomalie in corso (ora anche col tetto del deposito, `lithiumStorageCapacity`), schede ordinate con la migliore in
    oro; sopra i risultati le scansioni possibili e il litio da tenere, con «ignora» / «conta di nuovo». Archivio:
    missioni dalla panoramica, riscatti (Accetta del dialogo o pulsante della scheda, contati solo quando il gioco ha
    pagato), carburante dall'invio flotta accettato (`hookSend`), navi perse dai report di combattimento in posta
    (`place.type === 'anomaly'`). Statistiche nella scheda «Anomalie Orion» del Diario (stessi periodi, colonne
    ricompense sopra / costi sotto, tabella con filtri, CSV per giorno, JSON). I dati dello script Orion
    (`orionArchive.v1`, `orionAddons.*` nella localStorage della pagina) vengono copiati una volta (`orion.imported`).
    **Da verificare in gioco**: il dialogo di riscatto e i report di combattimento a un'anomalia (nessuno disponibile
    il 2026-11-14); lo script Orion va disinstallato, altrimenti le righe compaiono due volte.
    **0.3.79**: grafica come i riepiloghi della posta (tessere con i simboli delle risorse e `<lithium-icon>` del gioco,
    valore a destra, interruttori), riquadro Litio (produzione, scansioni, libero, da tenere, in cassa, anomalie con
    interruttore) anche sopra la panoramica missioni, niente pulsante «Diario Orion» lì. Il costo totale e le ricompense
    possibili di una missione si leggono dai suoi dettagli (`.missionDetailsTable` cella col litio, `.possibleRewardsCell`)
    invece di stimarli dalle ondate; la scheda missione mostra l'indice della missione intera. Il piano di lancio vale
    anche a produzione ferma.
    **0.3.80** (dati in `docs/ORION-NOTES.md`): modello delle ricompense verificato (MSU per litio non dipende da livello
    e stelle). Future impara il moltiplicatore di ogni tipo e modalità (`orion.mult`) dalle schede con sole risorse e stima
    le altre ricompense (navi) come (budget − risorse) × 0,75; sui combattimenti mostra «se esce basso» (37,5%) e
    nell'archivio segna ogni riscatto alto/basso («esiti bassi» nel Diario); MSU per ora di missione sulle schede dello
    scanner; chip «Litio +X/h» nel pannello costi dello Scanner (45). Impianti del Centro controllo: vedi 0.3.202.
    **0.3.81**: nelle ondate il pulsante del simulatore del gioco (`.waveSimButton`, nascosto) è sostituito da OS/OT
    (simulatore scelto nelle impostazioni): `#prefill` con l'ondata NPC come attaccante [dalla 0.3.209 invertito: giocatore attaccante, anomalia difensore con navi e difese (`defenses` del JSON), perché Orion può avere difese] (JSON del pulsante API
    `.waveApiButton`: ricerche, navi, bonus) e il giocatore come difensore all'anomalia (ricerche dell'ultimo sync,
    classe, bonus FV come per la posta); le navi del giocatore si aggiungono nel simulatore. Formato del prefill letto
    dal codice di simulator.ogame-tools.com (`ships: {id: {count}}`). **Da verificare** che OSimS accetti lo stesso.
    **0.3.83**: scheda missione = ricompense previste alla ricerca (`.possibleRewardsCell`, le stesse cifre dello scanner)
    in tessere + costo totale; sotto «Da riscattare ora». Consegne: capacità di carico almeno pari alla flotta NPC in
    arrivo (testo del gioco), calcolata dal JSON di ogni ondata (`fleetCapacity`, capacità base × bonus); la più
    grande in CP / CL con la capacità del giocatore letta dalla pagina flotta (`ship.info`). **Da verificare** che il
    gioco usi la capacità base delle navi NPC.
    **0.3.202**: Centro controllo, id 4001–4007 (costi base × 1,5^(n−1), verificati in gioco dagli Orion Addons
    di Nicola, repo `ogame-userscripts`): trattati come edifici. Le tessere arrivano con la scheda: `main.ts` le legge
    quando compaiono (nomi, `tech.seen`, piano) e avvia lì `watchTechPages({ late: true })`. accountInfo non li ha:
    Dashboard → Impianti → «Orion» li mostra da `tech.seen` (`withSeenLevels`, il più alto). Coda del gioco
    sconosciuta: `queueKindOf` dà null (niente risorse trattenute). **Da verificare in gioco**: markup delle tessere
    (`#technologies .technology[data-technology]`, `.level[data-value]`) e pannello costi nella scheda.
    **0.3.238** (Nicola, 2026-12-04): primo fatto della riga, l'MSU totale della scheda («≈X MSU in tutto»; sulle
    missioni «la missione intera»), stima delle altre ricompense inclusa.
    **0.3.237** (Nicola, 2026-12-04): schede compatte. Su una riga ci sono il valore e i fatti separati da «·» (cifra
    dell'ordinamento, MSU/h di missione, ore di riscatto, uscita bassa). Sulle missioni c'è una riga «Previste:» con le
    ricompense come chip (l'etichetta è nel tooltip). Sullo scanner niente tessere di risorse e litio: le mostra già il
    gioco. Le righe del litio con l'interruttore ci sono solo nello scanner; l'interruttore è sparito dalle schede delle
    missioni. Il menu «Ordina» non viene ridisegnato mentre ha il focus: il ridisegno parte al blur. Le anomalie in
    attesa di riconciliazione (`PENDING_KEY`, `discovered`) rendono `outOfDate()` vero a ogni mutazione, cioè a ogni
    secondo dei conti alla rovescia del gioco, e prima chiudevano la tendina aperta.
    **1.24.6** (#351): il diario riconosce un rapporto solo dal numero del messaggio. Via `signature`/`dedupe`
    (0.3.64): due «nessun risultato» di s808 (6183185, 6183187) avevano gli stessi sette dati grezzi e uno spariva,
    anche a ogni apertura del diario e nell'unione dei backup. I doppioni di allora erano i rapporti condivisi, esclusi
    dalla 0.3.67. Il ritardo viola mancante dell'amico di Nicola ha dimensione diversa: altra causa, da verificare.
    **1.24.5** (#349, revisione con impeccable, unslop, Emil): `orion.lnHeldOne`/`kHeldSubOne` per una sola
    anomalia; `.fut-or-kline` e `.fut-or-chips` con il separatore nel margine tagliato a inizio riga (come
    `.fut-or-facts`), il divisore del costo come `::before` nel margine; spaziature sulla griglia di 4/6 px, nella
    riga del litio grassetto solo per il litio libero e le scansioni, credito a 11px, pressione sull'occhio.
    **1.24.4** (Nicola, 2026-12-11): rarità in quattro livelli (`RARITY_TIERS`: common ≥5%, uncommon ≥2%, rare ≥0,5%,
    veryRare; 7/11/4/2 tipi) mostrati come rombi `.fut-or-pips` (`pipsOf`: 1–4 pieni), grigio/blu/viola come le
    rarità del gioco e oro sopra; «1 su N» solo nel suggerimento, con `orion.rarityFew` per rara e rarissima.
    **1.24.3** (Nicola, 2026-12-11): il riquadro del litio senza tessere (`.fut-or-kpis` via): una riga `.fut-or-kline`
    di `.fut-or-k`, cifra principale in grassetto ({v} nei testi `orion.ln*`), il litio libero più grande, rosso se
    negativo; scansioni possibili in testa sullo Scanner. Testi delle tessere nel suggerimento di ogni voce.
    **1.24.1** (#342): riepilogo «Missioni in corso» (`missionsBox`) come le schede: `.fut-or-top` con titolo, ≈MSU e
    l'avviso delle navi non stimate (resta visibile: il totale è incompleto), poi `.fut-or-chips` con il costo e le ore
    di produzione al netto del litio reso. Via `tile`/`rewardTiles` e gli stili `.fut-or-t`, non più usati.
    **1.24.0** (Nicola, 2026-12-11), flotta: la missione 16 «Viaggio» / Travel (s808: «Fly your fleet to the coordinates
    and back again without any events», solo verso posizione 16, pianeta) prende il posto dello spionaggio nel fleetsave.
    `FLEETSAVE_MISSIONS` senza 6; `travelOffered` legge `fleetDispatcher.orderNames` sulla pagina flotta e lo ricorda in
    `fleet.travel` (per universo) per le impostazioni aperte altrove; dove manca, Viaggio non è offerto. `liveFleetsave`:
    un fleetsave salvato con lo spionaggio parte con Viaggio dove c'è (dati salvati non riscritti, cambiano solo se il
    giocatore modifica il fleetsave). Provato su s808: pagina 2 con Travel su [1:473:16], nessun invio.
    **1.23.1** (Nicola, 2026-12-11): riquadro delle missioni compatto in tre righe (`.fut-or-top`, poi `.fut-or-grid` con le
    etichette «Intera» / «Ora»): rarità a destra della prima riga, ore di riscatto accanto al costo in litio, stima delle
    altre ricompense nel suggerimento del totale, navi pronte come immagini (`shipIcon`) con il numero.
    **1.23.0** (Nicola, 2026-12-11): via «MSU per h di missione» dal menu «Ordina» (una scelta salvata torna a «MSU per h
    di litio») e via «se esce basso» da schede e Diario («non è mai successo»). Nuova rarità del tipo su ogni scheda
    (comune / rara / rarissima, «1 su N» offerte) e scelta «Rarità» nel menu: dati e limiti in `docs/ORION-NOTES.md`.
    **0.3.236** (Nicola, 2026-12-04): menu «Ordina» nel riquadro Litio (`orion.sort`). Le opzioni sono MSU per h di litio
    (predefinito), MSU per h di missione, oppure più metallo, cristallo, deuterio, navi, manufatti o esperienza FdV. Questi ultimi
    contano la quantità per ora di produzione di litio spesa; chi non ha quella ricompensa va in fondo, le navi contano
    col centro dell'intervallo. La cornice dorata segue l'ordine scelto. Nella Panoramica missioni c'è il riquadro «Missioni
    in corso, intere»: somma delle ricompense possibili e del costo di riscatto di tutte le missioni. Le navi sono stimate
    dal budget del tipo (quelle di un tipo non ancora imparato sono segnate come «non stimate»); manufatti ed esperienza
    restano a parte, senza MSU. Ricompense lette per tipo: navi da `technology-icon.randomShips` (intervallo «2.320 – 5.796»),
    manufatti ed esperienza dai nomi di `scannerLoca` (`LOCA_ALL_LIFEFORM_ARTIFACTS`,
    `LOCA_ORION_REWARD_TYPE_SPECIES_EXPERIENCE`). **Da verificare in gioco**: nessuna riga di manufatti o esperienza era
    visibile il 2026-12-04. Righe del litio con l'interruttore in testa; quelle escluse dicono «esclusa» e hanno il
    litio barrato. La tabella tecnica delle schede dello scanner e i dettagli delle missioni sono disegnati come tessere
    di Future (solo CSS, `!important` perché il CSS del gioco vince).
    **0.3.203**: piano di costruzione, tasto «copia» su ogni pianeta: copia il piano (o le righe scelte) su altri
    pianeti (o lune) senza i livelli già fatti lì (ultimo sync alzato da `tech.seen`) né quelli già in piano; ricerca
    esclusa (vale per l'account), forme di vita solo tra pianeti della stessa specie; costi quelli del pianeta di
    partenza. `copyPlan` in `engines/planner.ts`.

## Come si prova senza il gioco

I test (`npm test`, vitest + jsdom) usano fixture in `tests/`. Le anteprime grafiche sono state
fatte caricando le pagine di gioco salvate da Nicola in Chromium (Playwright) e iniettando
`dist/future.user.js`; le pagine salvate non sono nel repo perché contengono dati dell'account.

Dal 2026-11-05 c'è anche la prova sul gioco vero: `npm run dev` apre un Chrome dedicato che esegue
`dist/future.user.js` senza Tampermonkey e si pilota da riga di comando (harness portato da PrOGect,
`scripts/dev-browser.mjs`; comandi in `.claude/QUICK_START.md`).

## Bersagli in galassia (2026-12-01)

M scorre solo i pianeti del giocatore, primo sistema dopo quello mostrato (`nextCoords`); le letture PTRE dei
pianeti (`mergePtrePlanets`) non sovrascrivono più attività e ora viste in galassia, e cambiano proprietario
solo se più recenti di 10 minuti. **Da verificare in gioco** con un giocatore che ha pianeti distrutti.
