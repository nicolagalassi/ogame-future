# Impostazioni a barra laterale e grafica coerente (2026-12-08)

Branch `claude/settings-sidebar` (da main 1.17.1). Scelte di Nicola dopo l'audit impeccable + Emil: barra laterale, ricerca, quattro correzioni.

## Fatto
- `src/modules/settings/index.ts`: `fill(s, body)` disegna una sezione; testata (titolo, ricerca, ?, chiudi) costruita una volta; `draw()` riempie solo barra e pagina (la ricerca tiene il fuoco, la pagina lo scorrimento).
  - `AREAS`: Pianeti (Menu pianeti) · Flotta (Invio, Spedizioni, Fleetsave, Riserve) · Posta e galassia · Comandi (Tasti, Guida) · Account (Aspetto, Team, Dati). Le 12 `Section` restano l'unità: `o.section`, `TAB_KEY`, `OLD_TABS` invariati.
  - Sotto la sezione aperta, i suoi gruppi (`.group`, `h5.fut-fsec`) come scorciatoie.
  - Ricerca: `matches()` (parole in qualsiasi ordine, accenti e maiuscole a parte); righe `.row`/`.keyrow` di ogni sezione, funzionanti; Riserve e Fleetsave solo per nome (pannello con stato). Esc svuota, poi chiude.
  - Frecce su/giù nella barra. Telefono (@container ≤640px): elenco sezioni o pagina con «Indietro»; aperta con `o.section` va alla pagina.
  - Posta divisa in Messaggi / Tabella spiate; «Flotta» → «Invio» (sotto l'area Flotta).
- Coerenza: interruttori a destra anche stretti; spunta sulle scelte multiple; ultima fonte del diario non più `disabled`; hover solo `(hover: hover) and (pointer: fine)`; `:active` scale(0.97); via `#2B6F7D`; Arial → font del corpo (7 file); galassia senza Consolas, classifica 10→12px; chip Riserve/Giro e portale con lo stesso binario delle impostazioni (`--track` ora da `themed('faint')`: `--faint` mancava nei token della pagina flotta); tolto `.fut-fsw` inutilizzato.
- Guida impostazioni: selettori `.nav`, `.page .row`, `.item[data-section]`; testo del primo passo cita «Cerca».

## Verifica
- Test 619 ok (3 nuovi); `npm run check` ok salvo versione (da alzare al rilascio). Dimensione 1637752/1650000.
- Visto in gioco su PC e telefono 390px (s808).

- Dopo la revisione: titoli con icona anche in Tasti e Riserve (`secTitle` in fleet/index.ts); la ricerca trova i titoli dei gruppi e del pannello Riserve; scorciatoie risolte al clic; fuoco sulla barra dopo Invio; Consolas tolto dai numeri (dashboard, posta, menu pianeti; resta solo sulla team key PTRE, che è un codice).
- Tour «?» provato su PC e telefono; temi Plancia e Neon visti.

## Non fatto / non verificato (aggiornato dopo il giro su Celestia)
- Sul telefono le scorciatoie dei gruppi non compaiono; il passo 2 del tour resta al centro nella vista elenco.
- Riga «di cui in volo» dei totali: misurata su una copia (nessuna flotta in volo al momento), non vista con dati veri.
- Il rilevatore impeccable segnala ancora colori fuori da DESIGN.md (sfumature delle risorse, rossi degli avvisi: esistevano già su main).
- Testo vero ancora a 10px, già così su main: nomi dei pianeti nella tabella Forme di vita (`.matrix .col-name`, 15 colonne strette), nome di ripiego quando manca l'immagine (`.lv .lv-name`), punteggio d'onore della classifica (`#ranks .honorScore`, elemento del gioco). Non portati a 11px perché nessuno dei due account ha dati delle forme di vita e il ripiego non compare: da vedere prima di cambiarli.
- Etichette sotto i valori dei riepiloghi di posta (`[data-l]::after`, max 120px con puntini) ora a 11px: viste solo quelle delle spedizioni, corte.

## Giro su Celestia (spie vere, portale) e ultimo passaggio impeccable + Emil
- Tabella spie con 33 righe vere, PC e telefono: la freccia d'ordine usciva dalla colonna ordinata (Età 3px, Att. 12px, Bottino/Flotta/Difesa 4-9px a sinistra); ora la colonna ordinata riceve 13px presi da Nome, provato ordinando per ogni colonna nei due versi (ordinamento rimesso a Età crescente). Al tocco intestazioni alte 32px e bandierina 24px; ricontrollato dopo: nessun bersaglio nostro sotto 24px. Dettaglio «Le 6 razzie del giorno» aperto e allineato.
- Totali sotto i pianeti: «di cui in volo» era a 9px (0.92em applicato tre volte), ora 11px sulla riga.
- Portale aperto su una luna (senza saltare), PC e telefono: barra di Future allineata, interruttore acceso e spento come quello delle Impostazioni; ora scorre in 120ms (prima scattava), pressione 0.97, fermo con riduzione del movimento.
- impeccable (rilevatore sui 20 file del branch): piccole unità e didascalie portate da 10 a 11px in spedizioni, Orion e suggerimento del Piano; viste in gioco le spedizioni (PC), Orion (PC e telefono) e il suggerimento del Piano (PC, su s808-en).

## Controllo approfondito (dopo la segnalazione del selettore del fleetsave)
Nicola ha trovato a occhio il selettore «Tuo pianeta o luna» spostato nella colonna di destra: il primo giro non l'aveva visto. Secondo giro con uno script in pagina (allineamento dei bordi dei controlli, testo tagliato, elementi che escono dal contenitore, sovrapposizioni, testo <11px, simboli di testo usati come icone, bersagli <24px al tocco) su tutte le 12 sezioni, Dashboard, Piano, Diario e 7 pagine del gioco (panoramica, flotta, galassia, posta, risorse, ricerca, cantiere) a 1280 e a 390px, a riposo; aperti a mano: editor del fleetsave, menu del selettore pianeti, riquadro delle bandierine, «Regole» della pagina flotta. Schermate guardate per tutte le sezioni delle Impostazioni (PC e telefono) e per le finestre; non per ogni scheda della Dashboard al telefono.

Trovato e corretto:
- Fleetsave: selettore riportato nella colonna dei valori (subgrid). La versione stretta segue la griglia (`container: fgrid`, una colonna sotto 414px), non la finestra: con la soglia della finestra a 560px tornava sfasato tra 414 e 560. Misurato a 880/760/700/640/600/560/500/440.
- Menu pianeti (telefono): il valore flotta della luna era tagliato («☾ 1,2»): tolto il simbolo nave sulla terza riga.
- Piano (telefono): la riga per pianeta chiedeva ~560px; su finestra stretta va su tre livelli. «Porta tutto» prima era fuori schermo, le chip sopra le cifre. Didascalie delle sezioni a capo.
- Diario (telefono): «MSU» sopra la colonna vicina → va a capo sotto la cifra; giorni del grafico a 30 giorni tagliati («1» per 13) → interi; totali del grafico 10→11px.
- Finestre su telefono: la descrizione della testata (ferma in alto), stretta accanto ai pulsanti, arrivava a 6 righe. Ora titolo e pulsanti in riga e descrizione intera sotto, a tutta larghezza (`.titles { display: contents }`, `.sub` order 4, prima della ricerca delle Impostazioni). Scartato il taglio a 2 righe: la guida «?» non ripete quel testo.
- Impostazioni: numeri e date usavano `<html lang>` (la lingua del server: «en» su s808-en) → «12/08, 04:05 PM», «5,000», «1.0G». Ora `detectLocale(doc)` (lingua dell'interfaccia). I test girano con `lang="en"` e meta `ogame-ui-language=it`.
- Impostazioni: con un controllo più alto di titolo+descrizione («Cosa mostra», «Carico da coprire») la descrizione scendeva staccata → `grid-template-rows: auto 1fr`.
- Dati: un `input type=file` nascosto tra le righe le divideva in due riquadri attaccati → in fondo; titoli di gruppo «Backup e import» e «Ripartire da zero» (4 lingue).
- Soglie della tabella spie: colore come bordo in basso (Printed Edge Rule), non barra a sinistra.
- Hover solo estetici limitati al mouse: 66 regole (non quelle che mostrano contenuto o unite a `:focus-visible`).
- Simboli come icone: «← Tutti i corpi», «×» di Orion, «✓» del Piano, «★» delle anomalie → icone.
- Tocco: filtri tabella spie 32px; stella nave principale 26px; bandierina della galassia visibile (attenuata) e 22px dove non c'è hover (prima opacità 0).

Lasciato com'è, di proposito: frecce nelle note e nei tasti (sono testo), barre a sinistra sulle righe di elenco (pianeta scelto, raid, classifica: linguaggio già diffuso), colonna «Specie» ridotta a barretta sul telefono, colonne del grafico 21px (30 giorni in 340px), pannello ripiegabile attaccato alla riga (-2px).

Terzo giro (dopo la revisione):
- Impostazioni al telefono: campo con nota («Carico da coprire») allineato a sinistra come gli altri controlli impilati; scelte a 8px di margine interno (prima «Nave da carico» usciva dal margine).
- Tasti: il pulsante diceva di nuovo «Tasti predefiniti» → «Ripristina» (come in Guida).
- Rottamatore al telefono: «Da rottamare» usciva dal riquadro; colonne fisse e nomi su due righe (tagliati, le due cupole si leggevano uguali).
- Diario al telefono: bilancio in due colonne (le parti andate a capo restavano rientrate con la riga a sinistra); etichette del grafico Orion intere (`min-width: 0`).
- Storico: asse con «2,1G» due volte → più decimali quando gli estremi si arrotondano uguali (`axisEnds`, con test).
- Bandierina galassia 24px al tocco.

Dimensione 1647550/1650000: restano ~2,4 KB. Test 621. `npm run check` ok salvo la versione.

## Aggiunte chieste durante il lavoro (2026-12-08)
- Lista eventi: il conto alla rovescia delle proprie flotte nel colore della missione (ostili e altrui coi colori del gioco). Pagina movimenti: il nome della missione nello stesso colore. Una mappa sola, `GAME_MISSION_TONES` in `src/modules/movement` (trasporto, schiera e spedizione da `MISSION_TONES`). Visti in gioco spedizione e Orion; le altre missioni misurate su righe copiate e tolte. Contrasto ≥5,6:1.
- Pagina movimenti: sotto il pulsante di richiamo del gioco, l'ora di rientro se richiami adesso (regola 15 in docs/OGLIGHT-RULES.md). Esclusa Orion: misurato 1,74 s al secondo invece di 2. Il «2×» per le altre missioni viene dalla meccanica e da OGLight, **non misurato** in gioco: nessuna flotta richiamabile diversa da Orion durante la prova. Telefono non provato: la scheda era quella su cui Nicola giocava.
- Dimensione: 1651xxx byte, sopra il tetto di 1650000: serve che Nicola alzi il tetto (CONSTRAINTS.md) o tolga peso.

## Pubblicazione
- 1.18.0 su main (Nicola, 2026-12-08): barra laterale delle Impostazioni, controllo approfondito, giro su Celestia, colori delle missioni e ora di rientro, cella «Piano», fleetsave che ricarica il deuterio dopo il controllo del bersaglio, più la correzione della tabella spie (branch claude/spy-table-stale, mai pubblicata da sola come 1.17.2). Tetto di dimensione alzato a 1700000 byte.

## 1.19.0 (2026-12-08)

- Temi: Terminale tolto, al suo posto **Rame** (grafite caldo, accento rame #E08A4A, linea sotto la scheda in uso). Chi aveva Terminale torna a Plancia (`isThemeId`).
- Nebula: superfici ardesia quasi neutre, il viola solo su accento, schede, bottone e testata (la galassia era tutta viola).
- Menu pianeti: un solo segno sul corpo su cui sei (ganci `body-fill-on`, `body-ring-on`, accento del tema, cornice 2px); tolta la cornice della riga (`row-line-on`, `row-shadow-on` non esistono più), che con la luna selezionata girava anche intorno al pianeta.
- Impostazioni: aree in maiuscoletto sotto una linea sottile, sezioni su un ramo verticale sotto la voce.
- Barra a tocco: Accentra trasporto/schiera nei colori delle missioni (transport, deploy); il glifo non scende più e la seconda riga non si taglia.
- Non verificato: galassia con il nuovo Nebula (stessi colori di superficie della panoramica), barra a tocco su un telefono vero (misurata sul PC).

## 1.19.1 (2026-12-08)

- Menu pianeti sempre largo su ogni finestra: tolto `canWiden` (su una finestra stretta, se lo spostamento portava il banner oltre il bordo, tornava la lista del gioco). Il banner si sposta di 96px sempre, intero e raggiungibile scorrendo; OGLight 5.4.2 lo sposta di 150px senza controlli (OGLIGHT-RULES regola 16). Zona grigia §1.7 segnata nel codice.
- Tolti gli stili `:not(.fut-wide)` della lista stretta.
- Non provato in gioco (browser dev chiuso): solo test.
