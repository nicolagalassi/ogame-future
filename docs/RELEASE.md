# Rilascio: da `fixes` a main

Da usare quando Nicola decide di portare `fixes` su main. È una lista da spuntare, non da ricordare a memoria. Le prove a
mano coprono quello che i test non vedono: l'aspetto, il telefono, le pagine vere con i dati del proprio account.
Per un bug che blocca il gioco si può saltare la parte delle prove a mano, ma non i controlli automatici né le decisioni.

## 1. Decisioni prima del merge (Nicola)

- [ ] **Il via libera.** Main è congelato dalla richiesta sul forum (`docs/PUBLISHING.md`, «Main congelato»): si unisce dopo la
      risposta dei ToolDev, oppure prima, per un bug grave, avvisando nel thread.
- [ ] **Cosa vedono di nuovo i ToolDev.** Nella richiesta sul forum c'è scritto «Any bug fixes will be made on a separate
      branch». Su `fixes` però ci sono anche funzioni nuove (vedi le note di rilascio sotto). Prima di unire, nel thread va
      scritto l'elenco delle novità. Va chiesta l'approvazione per l'**area grigia nata dopo la 1.19.5**: in galassia, il
      clic sul valore del campo detriti preme il «Ricicla» del gioco senza aprire la sua scheda (`src/modules/galaxy/index.ts`,
      regola 18 in `docs/OGLIGHT-RULES.md`). Per trovare altre aree grigie: `git grep -n "GRAY AREA" origin/main origin/fixes -- src`.
- [ ] **Il tetto di `dist`** (1 900 000 byte, `scripts/constraints.json`; `npm run check` lo misura). Il limite esterno vero è Greasy Fork: 2 MB, e lì
      non si può minificare per starci. Dalla 1.21.7 i commenti di design del CSS escono dallo script (Nicola, 2026-12-11):
      alla 1.22.0 lo script pesa 1 667 109 byte.

## 2. Controlli automatici

- [ ] `git fetch origin` e branch `fixes` aggiornato; `npm run check` verde.
- [ ] La versione di `fixes` è più alta di quella di main: Tampermonkey aggiorna solo se cresce.
- [ ] `gh issue list --label blocca` non ha issue aperte; quelle `fastidio` aperte sono una scelta e non una dimenticanza.
- [ ] `gh issue list --label "da verificare"`: ogni issue è chiusa, oppure è scritto perché resta aperta.

## 3. Prove a mano

Con il browser di prova (`npm run dev`, s808) e con `dist/future.user.js` di `fixes`. Ogni pagina va vista due volte:
PC (finestra larga) e telefono (390 px, tocco). Per ognuna: Future compare, i numeri sono quelli del gioco, niente si
sovrappone o esce dal riquadro. In Impostazioni › Dati › Diagnostica (quando c'è) non compare niente; senza Diagnostica,
la console non ha righe `[Future]`.

- [ ] **Panoramica**: menu pianeti (età dei dati, coordinate, lune), cruscotto, promemoria, fine delle code.
- [ ] **Approvvigionamento, impianti, ricerca, forme di vita**: costi e tempi accanto al gioco; nella ricerca il numero dei
      laboratori non si ripete e i pacchetti restano in vista.
- [ ] **Flotta, pagina 1**
  - [ ] Barra delle azioni.
  - [ ] Navi su due righe: da combattimento cinque per riga, civili tre per riga.
  - [ ] Metallo, cristallo e deuterio in colonna, «Tutto» e la gomma accanto al deuterio.
  - [ ] Cargo che mancano in rosso, con il numero breve sopra 100 000.
  - [ ] Un pianeta senza navi: la barra c'è comunque, e c'è Salta.
  - [ ] Trasporto: la casella Sonda c'è solo in un universo con le sonde da carico.
  - [ ] Spedizione con poca stiva: anello rosso e targhetta «mancano N».
- [ ] **Flotta, pagina 2**: l'etichetta della riserva risorse sta sull'immagine e non manda a capo i pulsanti del gioco;
      con poca stiva c'è la riga rossa sopra «Invia flotta».
- [ ] **Impostazioni › Riserve e Fleetsave**: interruttori, lista per corpo (pianeti e lune), editor di un corpo, copia
      su altri corpi.
- [ ] **Galassia**
  - [ ] Righe, schede del giocatore, segni.
  - [ ] Campo detriti: al passaggio del mouse il riquadro con le risorse e «Clic: Ricicla»; il clic solo con delle
        riciclatrici sul pianeta.
  - [ ] Sul telefono, nella barra touch: Flotta, Bersagli e le frecce, tutto su una riga con l'ingranaggio.
- [ ] **Posta**
  - [ ] Schede nella forma «Bilancio».
  - [ ] «Appena lette».
  - [ ] Icone dei messaggi.
  - [ ] «Tua quota» nei raid e ricicli fatti con altri.
  - [ ] Tabella spie con più pagine.
  - [ ] Tasto API del gioco ancora presente nei rapporti di raccolta detriti.
- [ ] **Movimento flotte e lista eventi**: colori delle missioni, ora di rientro accanto al richiamo, campanelle (#322).
- [ ] **Orion**
  - [ ] L'occhio mostra e nasconde i dati di Future.
  - [ ] MSU delle missioni in corso e di quelle completate.
  - [ ] Rarità su schede dello scanner e missioni; «Ordina › Rarità»; niente «se esce basso» né «esiti bassi».
  - [ ] Riquadro del litio.
- [ ] **Diario**: raid subiti e unità perse, anomalie ricavate dai messaggi, esperienza delle forme di vita delle anomalie.
- [ ] **Mercante, classifica, profilo giocatore, impero**: Future compare e non copre i controlli del gioco.
- [ ] **Aggiornamento**: con la versione di main installata in Tampermonkey, si installa quella nuova sopra. Le impostazioni
      e il diario restano.
- [ ] **Estensione**: `npm run build:extension`, poi l'estensione caricata senza pacchetto in Chrome e in Firefox. Una
      pagina con Future, le Impostazioni, nessun errore nella console dell'estensione.

## 4. Merge e dopo

- [ ] PR verso main da una **copia** di `fixes` (`git push origin origin/fixes:refs/heads/release-<versione>`), con le
      note di rilascio qui sotto nel testo; merge. Mai con `fixes` come branch di partenza: il repository cancella il
      branch di partenza dopo il merge, e il 2026-12-21 `fixes` è sparito così (ripristinato allo stesso commit).
- [ ] I caricamenti su AMO e sul Chrome Web Store (`.github/workflows/firefox.yml`, job `publish` e `chrome`) sono
      riusciti: se uno fallisce prima che lo store crei la versione (per esempio note troppo lunghe, issue 389), si
      corregge e si rilancia con «Run workflow» su main, scegliendo solo quello store.
- [ ] Issue chiuse a mano: `Closes #N` chiude un'issue solo quando la PR va sul branch predefinito (main). Per le PR
      unite su `fixes` le issue si chiudono a mano, con il link alla PR.
- [ ] Modelli delle issue e CLAUDE.md: GitHub legge `.github/ISSUE_TEMPLATE/` solo da main. Fino a questo merge il
      modello «Bug» non compare quando si apre un'issue.
- [ ] Prima del merge: le note qui sotto aggiornate. AMO le riceve da sole con la versione nuova (`.github/workflows/firefox.yml`,
      se `AMO_PUBLISH` è acceso); si controlla il run nella pagina Actions.
- [ ] Chrome Web Store: versione nuova a mano, con lo zip del run e le note in inglese qui sotto.
- [ ] Greasy Fork si aggiorna da main da solo; si controlla che mostri la versione nuova.
- [ ] Il canale di prova (`dist/future-test.user.js`) resta su `fixes`.

## Note di rilascio: dalla 1.61.1 alla 1.63.2

### Italiano

**Riepilogo flotte e flotte in volo**
- Andate, soste e ritorni si distinguono subito, e le flotte ostili risaltano. Carattere e icone restano quelli del gioco.
- I nomi dei pianeti si leggono interi quando c'è posto, e le righe sono allineate.
- Flotte in volo: «Vista compatta» mostra circa il doppio delle flotte, e i filtri scelgono missione e verso.
- In Impostazioni, Aspetto, «Spedizioni: solo andata e ritorno» toglie dal riepilogo la riga di fine esplorazione. È spenta all'inizio.

**Orion, «Simula ondate» (in prova, Alpha)**
- Si parte da «Cerca flotte migliori», e la migliore si apre da sola. Per una flotta tua c'è «Simula questa flotta».
- «Dividi le ondate in turni» cerca anche piani con più flotte, con gli orari di invio e richiamo, e dice se convengono. Invio e richiamo restano a te.

**Diario**
- «Simulato e reale», nella scheda Orion, mette le perdite e il deuterio previsti accanto a quelli veri, per le flotte preparate da «Simula ondate».
- I detriti raccolti a un'anomalia contano in Orion e non più nei raid, anche quelli passati.

**Promemoria**
- Campanella e avviso ridisegnati: più promemoria insieme stanno in un solo riquadro.
- Il promemoria di un ritorno dice la missione e il pianeta giusto.

### English (stores)

```text
Event list and fleets in flight: outbound, holding and returning fleets are told apart at once, hostile fleets stand out, planet names are shown whole when there is room, and rows are aligned. "Compact view" shows about twice the fleets, and filters pick mission and direction. In Settings, Look, "Expeditions: only out and back" hides the end-of-exploration row (off by default).
Orion, "Simulate waves" (on trial, Alpha): start from "Look for better fleets", and the best one opens by itself. "Split the waves into shifts" also looks for plans with several fleets, with the times to send and recall them, and says whether they pay; sending and recalling are up to you.
Journal: "Simulated and real" sets the losses and deuterium foretold beside the real ones, for fleets prepared from Simulate waves. Debris collected at an anomaly counts with Orion, no longer with raids, past ones included.
Reminders: new bell and notice, with several reminders in one box; the reminder for a returning fleet names the right mission and planet.
```

## Note di rilascio: dalla 1.57.0 alla 1.61.1

### Italiano

**Orion, «Simula ondate» (in prova, Alpha)**
- Su ogni anomalia di combattimento provi una flotta contro tutte le ondate: vittorie, navi perse e deuterio, calcolati sul tuo dispositivo. Le navi perse mancano nelle ondate dopo.
- «Cerca flotte migliori» prova fino a 400 combinazioni delle navi inserite e mostra le meno costose fra quelle provate.
- Conta solo le ondate che la flotta raggiunge in tempo. Con la stella scegli il pianeta o la luna di partenza, e nelle Impostazioni le navi da usare.
- «Prepara la flotta» apre la pagina Flotta con navi, coordinate, missione e sosta già scelte. L'invio resta a te.

**Piano**
- Quello che avvii resta nel piano come «in corso» fino alla fine. Se lo annulli, torna tra le cose da fare.

**Correzioni**
- I comandi sopra le anomalie di Orion restano dentro il riquadro, in ogni lingua.
- Nelle finestre di Future un doppio clic sul pulsante che le apre non le richiude più.
- Lo script è più leggero, con le stesse funzioni.

### English (stores)

```text
Orion, "Simulate waves" (on trial, Alpha): on each combat anomaly, try a fleet against every wave and see wins, ships lost and deuterium, computed on your device. Ships lost in a wave are missing in the next ones. "Look for better fleets" tries up to 400 mixes of the ships you enter and shows the cheapest of those tried. Only the waves the fleet reaches in time count. "Prepare the fleet" opens the Fleet page with ships, coordinates, mission and hold time already chosen; sending is up to you.
Plan: what you start stays in the plan as "under way" until it is done. If you cancel it, it comes back to the list.
Fixes: the controls above the Orion anomalies stay inside their box in every language; a double click on the button that opens a Future window no longer closes it; the script is lighter, with the same features.
```

## Note di rilascio: dalla 1.53.1 alla 1.57.0

### Italiano

**Sincronizza**
- Scegli cosa passa su ogni dispositivo: Diario, Orion, storico, bersagli, piani, e quali impostazioni.
- I rapporti nuovi di spedizioni, raid e anomalie partono appena li leggi, senza aspettare la pagina dopo.

**Guide**
- Tre nuove: Project Orion, Bersagli e Sincronizza. Le altre sono riviste con le finestre di oggi.
- In galassia e nelle Impostazioni sul telefono la guida mostra di nuovo tutti i passi.

**Piano e code**
- «In coda» segue la vera coda del gioco e conta tutti i livelli avviati con «+5» e «+10».
- Le ricerche delle forme di vita mostrano il livello in corso.

**Aggiornamenti (solo userscript)**
- In Impostazioni, Dati, «Verifica aggiornamenti» dice se c'è una versione nuova e la apre da installare. Solo quando premi.

### English (stores)

```text
Sync: choose what goes across on each device: journal, Orion, history, targets, plans, and which settings. New expedition, raid and anomaly reports go as soon as you read them, without waiting for the next page.
Guides: three new ones, for Project Orion, Targets and Sync; the others are up to date with today's windows. In the galaxy, and in the settings on a phone, the guide shows all its steps again.
Plan and queues: "queued" follows the game's real queue and counts every level started with "+5" and "+10". Lifeform research shows the level being researched.
Updates (userscript only): in Settings, Data, "Check for updates" tells you if a new version is out and opens it to install. Only when you press it.
```

## Note di rilascio: dalla 1.44.1 alla 1.53.1

### Italiano

**Orion**
- La × di ogni missione conta le ricompense vere, e la finestra di raccolta la dice ondata per ondata.
- La scheda chiusa mostra cosa dà la missione e se c'è già qualcosa da ritirare.
- Passando su un dato, o toccandolo, si apre una finestrella con barre e numeri.
- Nuova finestra «Approfondimenti»: tutti i tipi di anomalia a confronto, e la tua resa nel tempo con quello che l'ha cambiata.
- Le stime seguono i tuoi bonus di oggi: classe, Centro controllo, potenziatore, forme di vita.
- Nuova classe S+, con la stella, per il 5% migliore delle offerte viste.
- Nella classifica ogni ricompensa si legge intera.
- La grafica di Orion si può spegnere da Impostazioni, Aspetto: i dati si registrano lo stesso.

**OStats (solo userscript)**
- Con l'account OStats collegato, ogni sistema che apri in galassia arriva subito ai tuoi team, senza i tuoi pianeti. Chi era già collegato conferma una volta.
- L'invio di un rapporto parte appena premi.

**Altro**
- Impostazioni riordinate, con l'anteprima della scheda del pianeta; «Azzera» cancella tutto quello che dice.
- Flotta: la spiegazione di un tasto non si sovrappone più al messaggio.
- Diagnostica: niente errori finti quando cambi pagina.

### English (stores)

```text
Orion: the × of each mission counts the real rewards, and the collect window shows it wave by wave. A closed card shows what the mission gives and whether something is ready to collect. Point at a figure, or tap it, for a small window with bars and numbers. A new Insights window compares every anomaly type and shows your yield over time with what changed it. Estimates follow your bonuses of today: class, control centre, amplifier, lifeforms. A new S+ grade, with a star, for the best 5% of the offers seen. Orion's graphics can be turned off in Settings, Look; the data is still recorded.
OStats (userscript only): once your OStats account is connected, every system you open in the galaxy reaches your teams at once, without your own planets; if you were already connected, you confirm once.
Other: settings tidied up, with a preview of the planet card; on the fleet page a button's explanation no longer covers the message; no more false errors in Diagnostics when you change page.
```

## Note di rilascio: dalla 1.36.1 alla 1.44.1

### Italiano

**Pagina flotta**
- Ridisegnata: missioni sopra le navi, riserve e stiva sotto, metà dell'altezza di prima. Si accende solo la missione in uso.
- Parte quello che vedi: le riserve restano a casa e non ci sono più attese tra un invio e l'altro.
- Avviso quando il deuterio scende sotto la riserva. Il giro si ferma a slot pieni e dice chi era il prossimo.
- Il tasto per escludere dal giro dice «Salta pianeta» o «Salta luna», secondo dove sei.

**Diario e Dashboard**
- Una forma sola per tutti: il risultato a sinistra, i dettagli a destra, in tutte le schede del Diario e in Riepilogo, Investimenti, Storico e Rottamatore.
- La finestra della Dashboard non cambia più altezza tra una scheda e l'altra.
- Diario breve: il guadagno di oggi, con raid e Orion se li vuoi.
- Nuova scheda Link, con i calcolatori e le guide utili.

**Menu dei pianeti e bersagli**
- Riepilogo delle risorse in quattro forme, menu più grande del 10% o del 20% e alto contrasto, da Impostazioni.
- Pianeti colonizzati su quelli possibili.
- I bersagli si aprono da sopra i pianeti; si possono spostare o spegnere.
- «Giro di tutti» passa da tutti i pianeti, anche da quelli visti da poco.

**Sincronizzazione**
- Un dato sparito da un dispositivo torna dagli altri, e niente si perde se la pagina si chiude a metà.
- Più leggera: durante il giorno partono solo le novità.

**Altro**
- La voce Mercante ha un contorno quando l'import/export è disponibile.
- I testi dicono pianeti e lune, come il gioco.

### English (stores)

```text
Fleet page redesigned: missions above the ships, reserves and cargo space below, half the height. What you see is what leaves: reserves stay home, with no waiting between sends. A warning when deuterium drops below the reserve; a round stops when the fleet slots are full and names the next stop. "Skip planet" or "Skip moon", depending on where you are.
Journal and dashboard: one layout for all, the result on the left and the details on the right; the dashboard window keeps its height. The short journal shows today's gain, with raids and Orion if you want them. A new Links tab with calculators and guides.
Planet menu: four forms for the resource summary, a menu 10% or 20% larger and high contrast in Settings, planets colonised out of those possible. Targets open from above the planets, and can be moved or turned off. "Round of all" visits every planet, also those seen a moment ago.
Sync: data lost on one device comes back from the others, nothing is lost if the page closes halfway, and during the day only what is new is sent.
Other: the Merchant entry is outlined while import/export is available; texts say planets and moons, like the game.
```

## Note di rilascio: dalla 1.35.12 alla 1.36.1

### Italiano

**Bersagli, rifatti per chi attacca**
- Lista: stato, flotta stimata, pianeti e ultimo controllo di ogni giocatore, da ordinare per flotta, da rivedere, nome
  o classifica.
- Scheda del giocatore: prima flotta, difese, spiate e pianeti; punti e classifiche con un clic. I detriti si accendono
  solo quando sono cambiati.
- «Giro di tutti»: M passa tra i pianeti di tutti i giocatori della lista, uno dopo l'altro. Una pressione, un sistema.
  Sotto il giocatore che guardi si apre la lista dei suoi pianeti; chi è in vacanza o bannato si può saltare.
- Scorrendo i sistemi velocemente i pianeti restano al loro posto; vacanza, inattività e ban visti in galassia compaiono
  subito.
- Sul telefono la lista sta sotto la galassia, a grandezza leggibile.

**Più veloce**
- Sul telefono Future fa circa un terzo del lavoro di prima su ogni pagina, su PC meno della metà.

**Orion**
- Le ricompense si vedono sempre tutte; valore, resa e «Puoi lanciarla» stanno nello stesso punto su ogni scheda.

**Novità**
- La scheda «Future» nella posta mostra le ultime 10 versioni, con l'aspetto dei messaggi del gioco.

### English (stores)

```text
Targets, rebuilt for attackers: each player's status, estimated fleet, planets and last check in one line, sorted by fleet, to check, name or rank. The player's sheet shows fleet, defence, spy reports and planets first, points and ranks one click away; debris lights up only when it has changed.
"Round of all" (new): M goes through the planets of every player in the list, one after the other. One press, one system. The planets of the player you are looking at open under their line; players on vacation or banned can be skipped.
Moving through systems fast, planets stay where they belong; vacation, inactivity and bans seen in the galaxy show at once. On a phone the list sits under the galaxy, at a readable size.
Faster: on a phone Future does about a third of the work it did on each page, on a computer less than half.
Orion: every reward is always visible; value, yield and "Ready to launch" sit in the same place on every card.
News: the "Future" tab in the inbox shows the last 10 versions, in the look of the game's messages.
```

## Note di rilascio: dalla 1.30.1 alla 1.35.12

### Italiano

**Sincronizzazione tra i tuoi dispositivi (nuova)**
- Spedizioni, Orion, segni, piani e impostazioni uguali su PC e telefono. È spenta finché non crei un codice in
  Impostazioni › Sincronizza. I dati partono cifrati dal dispositivo e il server di Future non può leggerli.
- Scegli quali universi sincronizzare; «Elimina dal server» cancella tutto subito.
- Impostazioni › Dati: elimina da questo dispositivo i dati degli universi che non giochi più.

**Orion**
- Schede ridisegnate: un cartellino colorato dice quanto rende l'anomalia per litio, con un giudizio in una parola, le
  ore di produzione che costa e se puoi lanciarla. Le schede non sono più lunghe di quelle del gioco.
- «Classifica» nello scanner: tutte le offerte in poche righe, con la barra del valore per cui ordini.
- Il litio libero è grande in cima; sotto, quanto tenerne per le anomalie in corso, ognuna da contare o escludere.
- Dopo 3 riscatti di un tipo, le schede con navi valgono quello che hai ricevuto davvero.
- Missioni: una barra con le ondate combattute e quella in arrivo.
- Diario Orion: bilancio a colori, resa per tipo di anomalia, schede leggibili sul telefono. Il litio pagato per
  riscattare torna nel conto, anche per i riscatti passati.

**Diario e posta**
- Esiti delle spedizioni colorati per significato; nel grafico le navi perse stanno sotto la linea.
- Scheda «Future» nella posta con le novità di ogni versione.
- Tabella spiate: le razzie successive contano i Pathfinder; ora esatta dello spionaggio e quando il pianeta torna a 15.

**Altro**
- Future compare subito con i dati salvati, senza aspettare le risposte del gioco.
- Sul telefono un tocco su una cifra di Future ne mostra la spiegazione.
- Telefono: la domanda sulla velocità del fleetsave torna sopra la barra in basso.

### English (stores)

```text
Sync between your devices (new): expeditions, Orion, marks, plans and settings the same on PC and phone. Off until you make a code in Settings › Sync. Data is encrypted on your device before it leaves; Future's server cannot read it. Choose which universes to sync; "Delete from the server" removes everything at once.
Orion: redesigned cards with a coloured tag (value per lithium, a one-word verdict, hours of production it costs, whether you can launch it), no longer than the game's; a "Ranking" button in the scanner with every offer in a few rows, its bar showing the figure you sort by; free lithium on top, with what to hold back for the anomalies under way; after 3 claims of a type, cards with ships are worth what you really received; a bar with the waves fought.
Orion journal: a coloured balance, the yield of each anomaly type, readable cards on a phone; the lithium paid to claim is counted again, past claims included.
Journal and inbox: expedition outcomes coloured by meaning; ships lost drawn below the line; a "Future" tab with what is new in each version; the spy table counts Pathfinders for the next raids and shows the exact time of a report.
Other: Future shows up at once with the data it kept, without waiting for the game's answers; on a phone a tap on one of Future's figures explains it; delete the data of universes you no longer play from Settings › Data.
```

## Note di rilascio: dalla 1.19.5 alla 1.30.1

### Italiano

**Interfaccia**
- Meno scritte inutili per giocare: via i sottotitoli del diario, di Orion e delle Impostazioni, la nota sotto il Totale
  e le frasi «l'invio resta un tuo clic», «le modifiche valgono subito», «solo calcolo». Nella plancia, sopra le
  forme di vita resta solo la nota sulle ricerche in corsivo.

**Invio flotta**
- Metallo, cristallo e deuterio stanno in colonna; «Tutto» è un'icona, accanto al deuterio con la gomma. I campi hanno
  i colori del gioco e, sul telefono, l'altezza giusta per il dito.
- Le navi occupano due righe: da combattimento cinque per riga, civili tre per riga. La pagina è più corta.
- Una nave da carico che qui manca o non basta mostra in rosso quante ne servirebbero; sopra 100 000 il numero è in
  forma breve (829,8k).
- Su un pianeta senza navi c'è comunque tutta la barra, con Salta per passare al corpo dopo.
- Trasporto e Schiera: negli universi dove le sonde spia hanno la stiva, tra le navi da carico c'è anche la Sonda.
- Spedizione con poca stiva: la casella Stiva, i cargo e la nave della spedizione si colorano di rosso, con quanti cargo
  mancano. A pagina 2 una riga lo ripete sopra «Invia flotta». È solo un avviso: l'invio resta libero.
- A pagina 2 l'etichetta della riserva risorse non manda più a capo i pulsanti del gioco.
- Fleetsave: lo spionaggio non è più tra le missioni. Dove il gioco ha la missione nuova «Viaggio» (per ora s808), il
  fleetsave la offre per prima e va sempre verso la posizione 16, pianeta; un fleetsave salvato con lo spionaggio parte
  con «Viaggio».

**Posta**
- Schede dei messaggi nuove: il valore in grande a sinistra, accanto il contenuto con i simboli, schede più basse, colori
  delle missioni e un'icona per ogni tipo di messaggio.
- «Appena lette» nella stessa forma, con i manufatti raccolti.
- Raid e ricicli fatti con altri giocatori: con «Tua quota» il diario conta solo la tua parte.
- Tabella spie: i report che il gioco non ha più escono anche quando la posta è aperta a pagina 1.
- Il tasto API del gioco nei rapporti di raccolta detriti non sparisce più.

**Galassia**
- Il valore del campo detriti mostra le risorse, le riciclatrici necessarie e, con un clic, preme il «Ricicla» del gioco.
- Sul telefono il tasto Flotta è tornato nella barra touch.

**Diario e Orion**
- Spedizioni: le taglie dei rapporti si chiamano come rarità, Comune, Rara ed Epica (prima normale, grande, enorme), e
  nel diario ognuna ha la sua percentuale sulle spedizioni che ne hanno una.
- Diario, «Approfondimenti» (dal riquadro Esiti): ogni esito diviso in comuni, rare ed epiche con la loro quota, le
  risorse per tipo (metallo, cristallo, deuterio), quanto porta in media un ritrovamento per rarità e gli item
  trovati. Dai rapporti già salvati: niente di nuovo da raccogliere. Anticipi e ritardi stanno in una riga, pirati e
  alieni in un'altra, ognuno diviso sotto; ogni esito è un blocco separato, il totale chiude la tabella in evidenza.
  Mercante, buco nero e «Niente», che il gioco non classifica per rarità, hanno la loro riga con il solo numero, e il
  totale conta tutte le spedizioni (#376). Nella colonna Totale ogni esito ha anche la sua quota su tutte le
  spedizioni del periodo (per esempio quante finiscono in un buco nero). In italiano «Oggetto» diventa «Item».
- Il diario conta anche i raid subiti e le unità perse in difesa.
- Le anomalie mai aperte nella pagina Orion si ricavano dai messaggi.
- Orion, «Missioni in corso»: le anomalie spente con l'interruttore nella lista del litio non contano più nel guadagno
  né nel litio speso; il riquadro dice quante sono escluse (#371).
- Nei rapporti delle anomalie si legge l'esperienza delle forme di vita (per specie).
- Orion: un occhio mostra o nasconde i dati di Future; l'MSU c'è anche per le missioni in corso con navi casuali e per
  quelle completate.
- Orion: ogni scheda dice quanto è raro il suo tipo di missione (comune, rara, rarissima, «1 su N» offerte dello
  scanner), e «Ordina» ha la scelta «Rarità». Tolti «MSU per h di missione» dal menu e «se esce basso» dalle schede.
  Nomi riconosciuti: tutti in italiano, quattro in inglese.
- Orion, missioni in corso: il riquadro di Future sta in tre righe. In alto valore, totale e rarità; sotto «Intera»
  (ricompense previste, costo in litio e le ore di produzione che vale) e «Ora» (MSU e litio di quello che si riscatta
  adesso, con le navi come immagini del gioco e il loro numero).
- Orion, riepilogo delle missioni in corso nello stesso stile: titolo e MSU totali su una riga, sotto le ricompense e il
  costo in litio con le ore di produzione; le note nel suggerimento del totale.
- Orion, riquadro del litio: al posto delle tre tessere una riga sola («86,3M di litio libero · 2,7M da tenere per 1
  anomalie · 89,0M in cassa su 302M», sullo Scanner prima le scansioni possibili); le spiegazioni nei suggerimenti.
- Orion, rarità delle missioni: quattro rombi colorati al posto di «rara · 1 su 43» (comune, non comune, rara,
  rarissima); la probabilità esatta resta nel suggerimento, con un avviso dove i casi contati sono pochi.
- Orion, la rarità si impara dal tuo scanner: ogni offerta vista conta una volta, le ultime 2.000. Finché non ne hai
  viste 650 (contate in offerte, non in scansioni, che crescono con il livello dello scanner) completano i dati della
  community; i quattro livelli non hanno quote fisse ma seguono le offerte (la metà più offerta comune, fino all'80%
  non comune, fino al 95% rara, il resto rarissima). Anche i tipi con un nome sconosciuto hanno la loro rarità. Sotto
  il riquadro del litio non ci sono più le due note: il credito resta nel suggerimento finché i dati contano.
- Orion, la valutazione rifatta: il numero grande è «×28,9 MSU per litio» (quanti MSU rende ogni unità di litio,
  lo stesso ordine di prima ma senza dipendere dalla produzione). Davanti una classe colorata, S, A, B o C, imparata
  dalle offerte viste nello scanner (S il 10% migliore, A fino al 30%, B fino al 70%; servono 100 offerte, prima
  mostra a che punto è). MSU in tutto, MSU/h di missione e ore di produzione del riscatto sono badge, e si può
  ordinare anche per MSU/h di missione (solo nello Scanner, l'unica pagina che dà la durata). Ordinando per navi,
  manufatti o esperienza la cifra è per 1M di litio («276 per 1M di litio»). Sul telefono il pallino della riga
  «lancio ora» non resta più da solo.
- Orion, accanto al × il massimo teorico, «×23,6 / 31 max»: il tipo migliore visto nello scanner con 10 ondate
  (livello e stelle non cambiano il rapporto). Il suggerimento dice da quale tipo viene e quanto rende la carta
  rispetto al massimo. Se una carta lo supera (navi al costo di costruzione, litio reso) il massimo non compare.
- Orion, le carte che danno solo navi (Squadrone, Pattuglia e Armada di caccia, sempre caccia leggeri): prima dicevano
  «×0». Ora il valore viene da quello che quel tipo ti ha dato davvero nelle ondate riscattate, navi al costo di
  costruzione («Stima dai tuoi riscatti di questo tipo: N ondate»). Finché non ne hai riscattata nessuna la carta dice
  «×?» e resta fuori dalla classe; gli «×0» già contati non pesano più sulla classe delle altre.
  Dalla 1.30.1 la stima usa le navi dei rapporti di ricompensa nella posta, unite al litio pagato come nel Diario:
  prima restava «×?» anche dopo un riscatto (#384).
- Orion, ritocchi: «per 1 anomalia» al singolare; sul telefono nessuna riga comincia più con «·» o con la lineetta
  del costo; spaziature uniformi e il credito della rarità più leggibile.
- Diario spedizioni: due spedizioni dello stesso giro che non portano niente (nessun risultato, ritardo, anticipo),
  arrivate nello stesso secondo nello stesso punto, ora contano due volte e non una. Quelle perse rientrano
  riaprendo la scheda Spedizioni, se i rapporti sono ancora nella posta.
- Orion: le anomalie già riscattate non restano più nel conto del litio quando la Panoramica delle missioni è vuota.

**Impostazioni**
- Nuova sezione Dati › Diagnostica: gli ultimi errori di Future restano su questo dispositivo, e «Copia» li mette negli
  appunti per una segnalazione. Niente parte da solo; gli indirizzi sono ridotti al nome del file.
- Team: il gestore delle password non scrive più l'email nella ricerca delle Impostazioni quando si apre la scheda.

**Altro**
- Lo script è più leggero di 36 KB: le note di design dentro gli stili restano nel sorgente.
- Mercante: l'offerta di import/export si rilegge durante gli eventi, invece di restare spenta fino alla sessione dopo.
- Ricerca, edifici e cantiere: i Pacchetti Metallo si vedono sempre. Quando i chip non entrano, la tabella si
  stringe, e se non basta il riquadro si allunga; la parte mancante è scritta corta, «12 pacchetti · -5» (#373).
- Ricerca: la durata sta accanto ai costi, nello spazio libero sopra il pulsante (tempo, Σ dei livelli scelti, fine).
  Le fini oltre un mese mostrano solo il giorno, «→ 1 mag 2027».
- Ricerca: il numero dei laboratori non si ripete più.
- Canale di prova per chi vuole le correzioni prima degli altri: `dist/future-test.user.js` sul branch `fixes`.

### English (stores)

Interface: fewer texts that add nothing to playing (subtitles of the journal, Orion and Settings, the note under the Total, reminders such as "sending stays your click").

```text
Fleet: metal, crystal and deuterium in one column; ships on two rows; missing cargo ships shown in red, short numbers above 100,000; the full bar also on a body without ships; in universes where espionage probes have a hold, the probe is one of the cargo ships for Transport and Deploy; a red warning when an expedition's cargo space is short (the send stays free); the resource reserve label no longer pushes the game's buttons onto a new line.
Messages: new message cards (value first, mission colours, an icon per message type), "Just read" in the same style, your share of raids and recycling done with others, spy table cleanup from page 1, the game's API button kept on debris reports.
Galaxy: the debris field shows its resources and recyclers; a click presses the game's own "Recycle". The Fleet button is back on the touch bar.
Journal and Orion: expedition sizes named as rarities (Common, Rare, Epic) with their share in the journal, an "In depth" page (each outcome by rarity, resources by kind, early and late returns together, pirates and aliens together, trader, black hole and nothing counted without a rarity, the average find, items found), raids suffered, anomalies counted from messages, lifeform experience from anomaly rewards, show/hide Future's data on Orion, MSU for missions in progress and completed, how rare each anomaly type is, learned from your own scanner offers (with a "rarity" sort), each offer valued as MSU per lithium («×28.9») with a coloured S/A/B/C grade learned from the offers you have seen, the other figures as badges, and a sort by MSU per mission hour, a compact three-row box on missions in progress; anomalies already collected no longer stay in the lithium planning when the missions overview is empty. Missions switched off in the lithium list stay out of the missions-in-progress total and lithium spent. Next to each offer's value, the theoretical best («×23.6 / 31 max»: the best type seen in the scanner, with 10 waves). Offers that give only ships (fighter squadrons, patrols, armadas) are valued from what that type gave you in waves already collected, instead of «×0». In the journal's in-depth page, the Total column shows each outcome's share of all expeditions.
Settings: a new Data › Diagnostics section keeps Future's latest errors on this device; "Copy" puts them on the clipboard for a bug report. Nothing is sent. Opening the Team tab no longer makes a password manager type an email into the settings search.
Other: the script is 36 KB lighter; the merchant's import/export offer is read again during events; research no longer repeats the lab count; the Metal Packages on research, building and shipyard panels are always in sight (the cost table tightens when the chips need room), the missing part written short; on research the build time sits beside the costs, and ends more than a month away show the day only.
Fleetsave: espionage is no longer offered; where the game has the new Travel mission, the fleetsave uses it (position 16), also for one saved with espionage.
```
