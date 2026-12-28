// The site's words, one object per language. The build (site/build.mjs) prints the same page from each.
// Facts only from README.md, docs/PRIVACY.md and the screenshots: no invented users, counts or reviews.

export const LINKS = {
  greasyfork: 'https://greasyfork.org/scripts/609808-future',
  tampermonkey: 'https://www.tampermonkey.net/',
  github: 'https://github.com/nicolagalassi/ogame-future',
  issues: 'https://github.com/nicolagalassi/ogame-future/issues',
  privacy: 'https://github.com/nicolagalassi/ogame-future/blob/main/docs/PRIVACY.md',
  licence: 'https://github.com/nicolagalassi/ogame-future/blob/main/LICENSE',
  kofi: 'https://ko-fi.com/galax95',
  // Filled in when the store approves the extension; until then the page says "in review".
  chrome: 'https://chromewebstore.google.com/detail/future-for-ogame/lmaadejcnechlnfbbbdfckbgbagcijdn',
  firefox: 'https://addons.mozilla.org/addon/future-for-ogame/',
};

export const en = {
  lang: 'en',
  path: '/',
  title: 'Future for OGame: your whole account on one board',
  description:
    'Future is a free, open-source add-on for OGame: a board for every planet, a construction plan with payback times, an expedition journal and fleet helpers, inside the game\'s own pages.',
  nav: { features: 'Features', guide: 'Guide', rules: 'Rules', privacy: 'Privacy', install: 'Install', faq: 'Q&A', other: 'Italiano', install_cta: 'Install' },
  hero: {
    h1: 'Your whole OGame account, on one board',
    lede: 'Every planet and moon on one board, inside the game\'s own pages. Every fleet still leaves on your click.',
    cta: 'Install from Greasy Fork',
    cta_note: 'Userscript for Tampermonkey · free, open source',
    stores: 'Browser extension',
    review: 'in review',
    shot_alt: 'Future\'s dashboard over the OGame overview page: production, best investments, running queues and research.',
  },
  chapters: [
    {
      id: 'planets',
      h2: 'Every planet beside its moon',
      text:
        'The planet list becomes a menu: resources, construction timers and fleets in flight for each planet and its moon, and the production of the whole account in one figure at the top.',
      shots: [{ img: 'menu', alt: 'Future\'s planet menu: each planet beside its moon with the resources on both, and the account\'s totals below.' }],
    },
    {
      id: 'scrap',
      h2: 'What comes back, before you sell',
      text:
        'The dashboard also prices the scrap merchant: pick a planet, a moon or the whole fleet, the rate and the units, and see the metal, crystal and deuterium that come back and whether the storage holds them. You still sell at the Merchant.',
      shots: [{ img: 'scrap', alt: 'Scrap merchant calculator: ships and defences to scrap, the resources that come back and whether storage holds them.' }],
    },
    {
      id: 'plan',
      h2: 'Know what to build next',
      text:
        'Press Plan on any building or research. Future lists what each planet still misses, counts what is already on the way, and prepares the transport that brings it, one button per planet. A level queued in the game but not yet paid keeps its resources aside: no transport carries them off.',
      shots: [{ img: 'planner', alt: 'Construction plan: several planets, the metal and crystal each still misses, and a Bring all button on each row.' }],
    },
    {
      id: 'fleet',
      h2: 'Fleets prepared. Sent by you',
      text:
        'Transport, Deploy, Expedition and Fleetsave fill in the game\'s own form. Every planet and moon has its own reserves of ships, resources and jump gate, and its own fleetsave: target, mission and speed. Pressing Send is always yours.',
      shots: [
        { tab: 'Fleet page', img: 'fleet', alt: 'The game\'s fleet page with Future\'s mission buttons, reserves and round options.' },
        { tab: 'Reserves', img: 'reserve-settings', alt: 'Settings: the reserves of ships and resources kept on each planet and moon.' },
      ],
    },
    {
      id: 'journal',
      h2: 'Every expedition, counted',
      text:
        'Open your reports as usual. Future keeps a journal of expeditions, discovery missions, raids and Project Orion anomalies, with daily totals, outcomes, and ships found or lost, without a single request to the server.',
      shots: [
        { tab: 'Expeditions', img: 'journal', alt: 'Expedition journal: 1.3G MSU from 65 expeditions, with outcomes, ships found and lost, and day-by-day bars.' },
      ],
    },
    {
      id: 'orion',
      h2: 'Which anomaly is worth the lithium',
      text:
        'On Project Orion\'s page Future ranks the anomalies you found by what they pay for the lithium they cost. Every card shows how many times over it pays, its value and whether you have the lithium to launch it. After 100 offers seen it also gets a grade, from S+ to C, and Insights compares every type. Launching is yours.',
      shots: [{ img: 'orion', alt: 'Insights: 17 types of anomaly with multiplier, rarity and yield per lithium, from one wave to ten.' }],
    },
    {
      id: 'galaxy',
      h2: 'Your targets, planet by planet',
      text:
        'Mark a player and they join your list, with estimated fleet, planets and when you last looked. «Round of all» takes you through the planets of the whole list with one key, one system per press. A click on a name opens the sheet: every planet and moon, debris, activity, your notes.',
      shots: [{ img: 'galaxy', alt: 'A player\'s sheet in the targets bar beside the galaxy page: fleet, defence, planets and moons. Names and coordinates of other players are blurred.' }],
    },
    {
      id: 'looks',
      h2: 'One tool, four looks',
      text:
        'Board, Copper, Nebula or Neon: pick a theme in Settings, under Look, and all of Future changes at once, every window, the planet menu and the cards. The game\'s own pages stay as they are.',
      shots: [
        { tab: 'Board', img: 'theme-plancia', alt: 'The dashboard in the Board theme.' },
        { tab: 'Copper', img: 'theme-rame', alt: 'The dashboard in the Copper theme.' },
        { tab: 'Nebula', img: 'theme-nebula', alt: 'The dashboard in the Nebula theme.' },
        { tab: 'Neon', img: 'theme-neon', alt: 'The dashboard in the Neon theme.' },
      ],
    },
  ],
  guide: {
    path: '/guide/',
    title: 'How to use Future · Future for OGame',
    description: 'Every part of Future step by step: the board and planet menu, dashboard, plan, fleet, journal, galaxy, messages and settings.',
    h1: 'How to use Future',
    lede: 'Every part of Future, step by step. These are the guides you find in the game: every Future window has a ? at the top that shows its guide again.',
    toc: 'On this page',
    first: 'First steps',
    first_lede: 'Five things to do once, in this order. The Guide tab in Settings ticks them off as you go.',
    where: 'Where',
    link: 'How to use it',
    film: {
      play: 'Play the film',
      pause: 'Pause the film',
      texts: {
        sheet: {
          title: 'Everything about one target',
          lede: 'Click a name in the list: its sheet opens in the same place.',
          alt: 'The targets bar beside the galaxy page, open on a player\'s sheet: fleet, defence, planets and moons.',
          steps: {
            open: ['Open the sheet', 'Estimated fleet and defence, last spy report and last look, then every planet and moon.'],
            go: ['Click a planet to go there', 'The galaxy opens on that system: one click, one system.'],
            points: ['Points and ranks, folded away', 'They open when you want them, below the planets.'],
            back: ['Back to the list', 'The arrow at the top. The list is where you left it.'],
          },
        },
        dashboard: {
          title: 'The whole account, tab by tab',
          lede: 'Each tab answers one question. Filmed on the test account.',
          alt: 'Future\'s dashboard over the game: production, best investments, things to check and running queues.',
          steps: {
            summary: ['Start from the summary', 'Production, best investments and what needs you now.'],
            invest: ['What pays back first', 'Every step with its cost and the days it takes to repay itself.'],
            mines: ['Every level in one table', 'Mines and storage of all planets, side by side.'],
            lifeforms: ['Lifeforms too', 'Levels of buildings and research on each planet, side by side.'],
          },
        },
        plan: {
          title: 'From a building to the plan',
          lede: 'Nothing is built and nothing is sent: the plan only keeps count.',
          alt: 'The game\'s Metal Mine page with Future\'s level picker and Plan button.',
          steps: {
            pick: ['Pick the level', 'Cost, time and what is missing add up as you go.'],
            add: ['Press Plan', 'Future remembers it for this planet.'],
            window: ['Open the plan', 'Every planet with what it still misses, and the total for the account.'],
            bring: ['Bring all', 'Prepares the transport with what is missing. Sending it stays yours.'],
          },
        },
        fleet: {
          title: 'A fleet ready in one key',
          lede: 'Future fills in the game\'s form and stops there. The film stops there too.',
          alt: 'The game\'s fleet page with Future\'s mission buttons above the ships.',
          steps: {
            page: ['The buttons above the ships', 'The letter in the corner is the key. On a phone, tap the button.'],
            moon: ['L: everything to the moon', 'Cargo ships counted on the resources, destination and mission set.'],
            expedition: ['X: an expedition', 'Cargo counted on what an expedition can bring back.'],
            send: ['Next and Send are yours', 'Future never presses them.'],
          },
        },
        reserves: {
          title: 'Keep something at home',
          lede: 'A reserve is what never leaves that planet or moon.',
          alt: 'The game\'s fleet page with Future\'s reserves below the ships.',
          steps: {
            rules: ['Open Rules', 'Each planet and moon has its own.'],
            value: ['Write what stays', 'Here 400 large cargos out of 500. It is saved at once.'],
            chip: ['See it on the page', 'The reserve shows its value, and one click turns it off.'],
            kept: ['Fleets leave without it', 'Everything to the moon now takes only the 100 cargos that are free.'],
          },
        },
        fleetsave: {
          title: 'Set your fleetsave once',
          lede: 'Where the fleet goes when you log off, for each planet and moon.',
          alt: 'The game\'s fleet page with the Fleetsave button still dashed: no target set.',
          steps: {
            open: ['Click Fleetsave', 'While it is dashed no target is set: the click opens its settings.'],
            target: ['Choose the target', 'Mission, position and speed. Here position 16, at 10%.'],
            back: ['Close the window', 'The button is no longer dashed.'],
            ready: ['Then just press E', 'Ships and resources are ready. You press Next and Send.'],
          },
        },
        orion: {
          title: 'What each anomaly pays',
          lede: 'Before you even scan: worked out with the test account\'s bonuses.',
          alt: 'Project Orion\'s scanner with Future\'s box: free lithium, ranking and insights.',
          steps: {
            lithium: ['The lithium you can spend', 'Less the anomalies under way. Below, production and the scans you can make.'],
            insights: ['Open Insights', 'Every type of anomaly, the best paying first.'],
            amplifier: ['Try an amplifier', 'Yields are worked out as if it were on. Nothing changes in the game.'],
            back: ['Back to the scanner', 'Scanning and launching stay yours.'],
          },
        },
        themes: {
          title: 'Change the look with a click',
          lede: 'It applies at once, to every window.',
          alt: 'Future\'s settings on the Look page, with its four themes.',
          steps: {
            plancia: ['Board', 'Night blue and pawn yellow.'],
            rame: ['Copper', 'Graphite and warm copper.'],
            nebula: ['Nebula', 'Slate with a violet light.'],
            neon: ['Neon', 'Navy with cyan tabs.'],
            back: ['Back to yours', 'Your choice stays for next time.'],
          },
        },
        round: {
          title: 'Every target, one key',
          lede: '«Round of all» takes you through the planets of every player in the list. Filmed in the game; other players are blurred.',
          alt: 'The targets list beside the galaxy page: four players with their estimated fleet, planets and last check.',
          steps: {
            list: ['Your targets in one list', 'Estimated fleet, planets and when you last looked, for each player. Sort by the one you need.'],
            on: ['Turn on «Round of all»', 'Future lines up the planets of the whole list, player by player.'],
            press: ['Press M for the next planet', 'One press opens one system. The player\'s planets open under their name, the one on screen lit.'],
            next: ['Then the next player', 'When a player\'s planets are done, M goes on to the next. The count tells how many are left.'],
          },
        },
      },
    },
    scan: { hint: 'Click a number on the screenshot, or a title in the list: the point lights up with its explanation and the settings that tune it.', prev: 'Previous point', next: 'Next point', close: 'Close', of: 'of' },
    sections: [
      { id: 'board', img: 'menu', where: 'On every game page: the planet menu on the right, with Production, Plan, the sync arrows, the gear and Targets above it; today\'s journal under the game\'s menu, on the left.' },
      { id: 'dashboard', img: 'dashboard', where: 'Click Production, above the planet menu.' },
      { id: 'planner', img: 'planner', where: 'Click Plan, above the planet menu.' },
      { id: 'fleet', img: 'fleet', where: 'The game\'s Fleet page.' },
      { id: 'journal', img: 'journal', where: 'Click the journal under the game\'s menu, on the left.' },
      { id: 'orion', title: 'Project Orion', where: 'The game\'s Project Orion page, Scanner tab: the box above the anomalies found.' },
      { id: 'galaxy', img: 'galaxy', where: 'The game\'s Galaxy page.' },
      { id: 'targets', title: 'Targets', where: 'Click Targets, above the planet menu. On a phone, Targets in the bar at the bottom.' },
      { id: 'messages', where: 'The game\'s messages: combat, expedition and spy reports.' },
      { id: 'tech', where: 'Building and research pages, with one picked.' },
      { id: 'settings', img: 'reserve-settings', where: 'The gear above the planet menu.' },
      { id: 'sync', where: 'Settings, Sync.' },
    ],
  },
  rules: {
    h2: 'Built to the game\'s rules',
    lede: 'Future follows the OGame team\'s rules for tools by construction, not by setting.',
    items: [
      ['One click, one action', 'Nothing is scheduled and nothing is sent on its own. Every fleet leaves on your click.'],
      ['No background polling', 'Every network call goes through one guard. Account data loads with the page, never on a timer.'],
      ['Nothing of the game is hidden', 'Ads, the Merchant, the Shop and the footer stay where the game puts them.'],
      ['Readable source', 'The published file is not minified, and the whole code is on GitHub under the MIT licence.'],
    ],
  },
  privacy: {
    h2: 'Your data stays yours',
    text:
      'Everything Future stores lives in your browser\'s storage, with no analytics. Backup and restore use a file you save yourself. Future\'s one server is for sync between your devices: off until you make a code, and the data is encrypted before it leaves, so the server cannot read it.',
    optional: 'A few calls go elsewhere, and you can see each one:',
    items: [
      ['Your universe\'s public OGame API', 'The public files of your universe. Nothing of yours is sent.'],
      ['PTRE', 'Your universe\'s rankings. With a team key, only the reports you choose to share.'],
      ['OStats Sync', 'Only after you connect your own OStats account (userscript).'],
      ['Future\'s sync server', 'Only after you make or enter a sync code: your data, encrypted on your device.'],
    ],
    link: 'Read the full privacy policy',
  },
  install: {
    h2: 'Install in a minute',
    steps: [
      ['Install Tampermonkey', 'The browser extension that runs userscripts, for Chrome, Firefox, Edge and others.'],
      ['Install Future from Greasy Fork', 'Press Install on its page. Updates arrive on their own.'],
      ['Open OGame', 'Future appears on the next page, and a short guided tour shows each part.'],
    ],
    tm: 'Get Tampermonkey',
    ext_h: 'Prefer an extension?',
    ext:
      'Future is on the Chrome Web Store and on Firefox Add-ons.',
  },
  faq: {
    h2: 'Questions and answers',
    items: [
      [
        'Is Future allowed?',
        'Future is built to the OGame team\'s rules for tools and has been submitted to them for review (toleration). Until their answer, use it at your own discretion.',
      ],
      ['Does it play for me?', 'No. Future prepares forms and fills in fields; you press Send. One click or key performs at most one game action.'],
      ['Is it free?', 'Yes: free, no ads, open source under the MIT licence. If it helps you, you can buy the author a coffee on Ko-fi.'],
      [
        'Which browsers does it run on?',
        'The userscript runs in any desktop browser with Tampermonkey, and is tested on Chrome and Firefox. The extension needs Chrome 111 or Firefox 140 and later.',
      ],
      ['Does it work on a phone?', 'Future has a touch bar for phones. You need a mobile browser that runs Tampermonkey userscripts.'],
      [
        'Which languages and servers?',
        'The interface is in English, Italian, French and German. Future reads numbers and the game\'s own data rather than its text, so it works on every community; it is tested on English and Italian servers.',
      ],
      [
        'Can I move my data to another browser?',
        'Yes. Settings › Sync keeps your devices the same with a code, or Settings › Data saves a backup file to restore in the other browser. Without either, data does not travel on its own.',
      ],
      [
        'I used OGLight. Can I bring my data?',
        'Yes. Export your data from OGLight, then import the file in Settings › Data: marked players, galaxy positions and daily statistics come across, and what Future already has is kept.',
      ],
      ['How do updates work?', 'Tampermonkey checks Greasy Fork for new versions on its own, and the stores update the extension.'],
      ['Found a bug?', 'Report it on GitHub Issues, with what you did and what you saw.'],
    ],
  },
  close: {
    h2: 'Plan the next move',
    text: 'Free, open source and without ads.',
    kofi: 'Support on Ko-fi',
  },
  footer: {
    github: 'Source on GitHub',
    issues: 'Report a problem',
    privacy: 'Privacy policy',
    licence: 'MIT licence',
    legal: 'Future is not made, run or endorsed by Gameforge or the OGame team. OGame is a trademark of Gameforge.',
    credit: 'Made by Dalinar.',
  },
  tabs_label: 'Screenshots',
  open_full: 'Open the full-size image',
};

export const it = {
  lang: 'it',
  path: '/it/',
  title: 'Future for OGame: tutto il tuo account in una plancia',
  description:
    'Future è un componente aggiuntivo gratuito e open source per OGame: una plancia per ogni pianeta, un piano di costruzione con i tempi di rientro, un diario delle spedizioni e aiuti per la flotta, dentro le pagine del gioco.',
  nav: { features: 'Funzioni', guide: 'Guida', rules: 'Regole', privacy: 'Privacy', install: 'Installa', faq: 'Domande', other: 'English', install_cta: 'Installa' },
  hero: {
    h1: 'Tutto il tuo account OGame, in una plancia',
    lede: 'Ogni pianeta e luna in una plancia, dentro le pagine del gioco. Ogni flotta parte sempre con il tuo clic.',
    cta: 'Installa da Greasy Fork',
    cta_note: 'Userscript per Tampermonkey · gratis, open source',
    stores: 'Estensione per il browser',
    review: 'in revisione',
    shot_alt: 'La plancia di Future sopra la panoramica di OGame: produzione, investimenti migliori, code in corso e ricerche.',
  },
  chapters: [
    {
      id: 'planets',
      h2: 'Ogni pianeta accanto alla sua luna',
      text:
        'La lista dei pianeti diventa un menu: risorse, timer di costruzione e flotte in volo per ogni pianeta e la sua luna, e in alto la produzione di tutto l\'account in una cifra.',
      shots: [{ img: 'menu', alt: 'Il menu pianeti di Future: ogni pianeta accanto alla sua luna con le risorse di entrambi, e sotto i totali dell\'account.' }],
    },
    {
      id: 'scrap',
      h2: 'Cosa torna, prima di vendere',
      text:
        'La plancia calcola anche il rottamatore: scegli un pianeta, una luna o tutta la flotta, la percentuale e le unità, e vedi il metallo, il cristallo e il deuterio che tornano e se i depositi li contengono. A vendere resti tu, dal Mercante.',
      shots: [{ img: 'scrap', alt: 'Calcolo del rottamatore: navi e difese da rottamare, le risorse che tornano e se i depositi le contengono.' }],
    },
    {
      id: 'plan',
      h2: 'Sai cosa costruire dopo',
      text:
        'Premi Piano su qualunque edificio o ricerca. Future elenca cosa manca a ogni pianeta, conta quello che è già in viaggio e prepara il trasporto che lo porta, con un pulsante per pianeta. Un livello in coda nel gioco e non ancora pagato tiene da parte le sue risorse: nessun trasporto le porta via.',
      shots: [{ img: 'planner', alt: 'Piano di costruzione: più pianeti, il metallo e il cristallo che mancano a ciascuno e un pulsante per portare tutto su ogni riga.' }],
    },
    {
      id: 'fleet',
      h2: 'Flotte pronte. Le mandi tu',
      text:
        'Trasporto, Schieramento, Spedizione e Fleetsave compilano il modulo del gioco. Ogni pianeta e ogni luna ha le sue riserve di navi, risorse e portale di salto, e il suo fleetsave: bersaglio, missione e velocità. Premere Invia resta sempre tuo.',
      shots: [
        { tab: 'Pagina flotta', img: 'fleet', alt: 'La pagina flotta del gioco con i pulsanti di missione di Future, le riserve e le opzioni del giro.' },
        { tab: 'Riserve', img: 'reserve-settings', alt: 'Impostazioni: le riserve di navi e risorse tenute su ogni pianeta e luna.' },
      ],
    },
    {
      id: 'journal',
      h2: 'Ogni spedizione, contata',
      text:
        'Apri i rapporti come sempre. Future tiene un diario di spedizioni, missioni di scoperta, raid e anomalie di Project Orion, con i totali di ogni giorno, gli esiti e le navi trovate o perse, senza una sola richiesta al server.',
      shots: [
        { tab: 'Spedizioni', img: 'journal', alt: 'Diario delle spedizioni: 1,3G MSU da 65 spedizioni, con esiti, navi trovate e perse e barre giorno per giorno.' },
      ],
    },
    {
      id: 'orion',
      h2: 'Quale anomalia vale il litio',
      text:
        'Nella pagina di Project Orion, Future mette in classifica le anomalie che hai trovato: quanto rendono per il litio che costano. Ogni card mostra quante volte ripaga la spesa, il valore e se hai il litio per lanciarla. Dopo 100 offerte viste ha anche una classe, da S+ a C, e Approfondimenti confronta tutti i tipi. Lanciarla resta a te.',
      shots: [{ img: 'orion', alt: 'Approfondimenti: 17 tipi di anomalia con moltiplicatore, rarità e resa per litio, da una a dieci ondate.' }],
    },
    {
      id: 'galaxy',
      h2: 'I tuoi bersagli, pianeta per pianeta',
      text:
        'Segna un giocatore ed entra nella tua lista, con flotta stimata, pianeti e quando l\'hai guardato. «Giro di tutti» ti porta sui pianeti di tutta la lista con un tasto, un sistema a ogni pressione. Un clic sul nome apre la scheda: tutti i pianeti e le lune, detriti, attività, le tue note.',
      shots: [{ img: 'galaxy', alt: 'La scheda di un giocatore nella barra dei bersagli, accanto alla galassia: flotta, difese, pianeti e lune. Nomi e coordinate degli altri giocatori sono sfocati.' }],
    },
    {
      id: 'looks',
      h2: 'Un tool, quattro stili',
      text:
        'Plancia, Rame, Nebula o Neon: scegli un tema in Impostazioni, alla voce Aspetto, e tutto Future cambia insieme, ogni finestra, il menu pianeti e le schede. Le pagine del gioco restano come sono.',
      shots: [
        { tab: 'Plancia', img: 'theme-plancia', alt: 'La plancia con il tema Plancia.' },
        { tab: 'Rame', img: 'theme-rame', alt: 'La plancia con il tema Rame.' },
        { tab: 'Nebula', img: 'theme-nebula', alt: 'La plancia con il tema Nebula.' },
        { tab: 'Neon', img: 'theme-neon', alt: 'La plancia con il tema Neon.' },
      ],
    },
  ],
  guide: {
    path: '/it/guida/',
    title: 'Come si usa Future · Future for OGame',
    description: 'Ogni parte di Future passo per passo: plancia e menu pianeti, cruscotto, piano, flotta, diario, galassia, messaggi e impostazioni.',
    h1: 'Come si usa Future',
    lede: 'Ogni parte di Future, passo per passo. Sono le guide che trovi nel gioco: ogni finestra di Future ha un ? in alto che rimostra la sua guida.',
    toc: 'In questa pagina',
    first: 'Primi passi',
    first_lede: 'Cinque cose da fare una volta, in quest\'ordine. La scheda Guida delle Impostazioni le spunta man mano.',
    where: 'Dove',
    link: 'Come si usa',
    film: {
      play: 'Avvia il video',
      pause: 'Metti in pausa il video',
      texts: {
        sheet: {
          title: 'Tutto su un bersaglio',
          lede: 'Clic su un nome della lista: la sua scheda si apre nello stesso posto.',
          alt: 'La barra dei bersagli accanto alla galassia, aperta sulla scheda di un giocatore: flotta, difese, pianeti e lune.',
          steps: {
            open: ['Apri la scheda', 'Flotta e difese stimate, ultima spiata e ultimo controllo, poi tutti i pianeti e le lune.'],
            go: ['Clic su un pianeta per andarci', 'La galassia si apre su quel sistema: un clic, un sistema.'],
            points: ['Punti e classifiche a parte', 'Si aprono quando ti servono, sotto i pianeti.'],
            back: ['Torna alla lista', 'Con la freccia in alto. La lista è dove l\'avevi lasciata.'],
          },
        },
        dashboard: {
          title: 'Tutto l\'account, scheda per scheda',
          lede: 'Ogni scheda risponde a una domanda. Ripreso sull\'account di prova.',
          alt: 'La Dashboard di Future sopra il gioco: produzione, investimenti migliori, cose da controllare e code in corso.',
          steps: {
            summary: ['Parti dal riepilogo', 'Produzione, investimenti migliori e cosa ha bisogno di te adesso.'],
            invest: ['Cosa si ripaga prima', 'Ogni passo con il costo e i giorni che servono a ripagarlo.'],
            mines: ['Tutti i livelli in una tabella', 'Miniere e depositi di tutti i pianeti, uno accanto all\'altro.'],
            lifeforms: ['Anche le forme di vita', 'Livelli di edifici e ricerche di ogni pianeta, uno accanto all\'altro.'],
          },
        },
        plan: {
          title: 'Da una costruzione al Piano',
          lede: 'Non si costruisce e non si invia niente: il Piano tiene solo il conto.',
          alt: 'La pagina della Miniera di metallo del gioco con la scelta del livello e il pulsante Piano di Future.',
          steps: {
            pick: ['Scegli il livello', 'Costo, tempo e quello che manca si sommano man mano.'],
            add: ['Premi Piano', 'Future se lo ricorda per questo pianeta.'],
            window: ['Apri il Piano', 'Ogni pianeta con quello che gli manca, e il totale dell\'account.'],
            bring: ['Porta tutto', 'Prepara il trasporto con quello che manca. Inviarlo resta a te.'],
          },
        },
        fleet: {
          title: 'Una flotta pronta con un tasto',
          lede: 'Future compila il modulo del gioco e si ferma lì. Anche il video si ferma lì.',
          alt: 'La pagina Flotta del gioco con i pulsanti di missione di Future sopra le navi.',
          steps: {
            page: ['I pulsanti sopra le navi', 'La lettera nell\'angolo è il tasto. Sul telefono tocchi il pulsante.'],
            moon: ['L: tutto sulla luna', 'Cargo contati sulle risorse, destinazione e missione già scelte.'],
            expedition: ['X: una spedizione', 'Cargo contati su quanto una spedizione può riportare.'],
            send: ['Avanti e Invia sono tuoi', 'Future non li preme mai.'],
          },
        },
        reserves: {
          title: 'Lascia qualcosa a casa',
          lede: 'Una riserva è quello che non parte mai da quel pianeta o da quella luna.',
          alt: 'La pagina Flotta del gioco con le riserve di Future sotto le navi.',
          steps: {
            rules: ['Apri Regole', 'Ogni pianeta e ogni luna ha le sue.'],
            value: ['Scrivi cosa resta', 'Qui 400 cargo pesanti su 500. Si salva subito.'],
            chip: ['Lo vedi nella pagina', 'La riserva mostra il suo valore, e un clic la spegne.'],
            kept: ['Le flotte partono senza', 'Tutto sulla luna ora usa solo i 100 cargo liberi.'],
          },
        },
        fleetsave: {
          title: 'Imposta il fleetsave una volta',
          lede: 'Dove va la flotta quando esci dal gioco, per ogni pianeta e luna.',
          alt: 'La pagina Flotta del gioco con il pulsante Fleetsave tratteggiato: nessun bersaglio impostato.',
          steps: {
            open: ['Clic su Fleetsave', 'Finché è tratteggiato non ha un bersaglio: il clic apre le sue impostazioni.'],
            target: ['Scegli il bersaglio', 'Missione, posizione e velocità. Qui la posizione 16, al 10%.'],
            back: ['Chiudi la finestra', 'Il pulsante non è più tratteggiato.'],
            ready: ['Poi basta premere E', 'Navi e risorse sono pronte. Avanti e Invia li premi tu.'],
          },
        },
        orion: {
          title: 'Quanto rende ogni anomalia',
          lede: 'Prima ancora di scansionare: i conti sono fatti con i bonus dell\'account di prova.',
          alt: 'Lo scanner di Project Orion con il riquadro di Future: litio libero, classifica e approfondimenti.',
          steps: {
            lithium: ['Il litio che puoi spendere', 'Tolte le anomalie in corso. Sotto, produzione e scansioni possibili.'],
            insights: ['Apri Approfondimenti', 'Tutti i tipi di anomalia, dal più conveniente.'],
            amplifier: ['Prova un potenziatore', 'Le rese si ricalcolano come se fosse attivo. Nel gioco non cambia niente.'],
            back: ['Torna allo scanner', 'Scansionare e lanciare resta a te.'],
          },
        },
        themes: {
          title: 'Cambia aspetto con un clic',
          lede: 'Vale subito, per tutte le finestre.',
          alt: 'Le impostazioni di Future alla pagina Aspetto, con i quattro temi.',
          steps: {
            plancia: ['Plancia', 'Blu notte e giallo pedina.'],
            rame: ['Rame', 'Grafite e rame caldo.'],
            nebula: ['Nebula', 'Ardesia con una luce viola.'],
            neon: ['Neon', 'Blu scuro con schede ciano.'],
            back: ['Torna al tuo', 'La scelta resta anche la prossima volta.'],
          },
        },
        round: {
          title: 'Tutti i bersagli con un tasto',
          lede: '«Giro di tutti» ti porta sui pianeti di ogni giocatore della lista. Ripreso nel gioco; gli altri giocatori sono sfocati.',
          alt: 'La lista dei bersagli accanto alla galassia: quattro giocatori con flotta stimata, pianeti e ultimo controllo.',
          steps: {
            list: ['I tuoi bersagli in una lista', 'Per ogni giocatore flotta stimata, pianeti e quando l\'hai guardato. Ordina per quello che ti serve.'],
            on: ['Accendi «Giro di tutti»', 'Future mette in fila i pianeti di tutta la lista, giocatore per giocatore.'],
            press: ['Premi M per il pianeta dopo', 'Una pressione apre un sistema. Sotto il nome si aprono i pianeti del giocatore, con quello a schermo acceso.'],
            next: ['Poi il giocatore dopo', 'Finiti i pianeti di uno, M passa al successivo. Il contatore dice quanti ne mancano.'],
          },
        },
      },
    },
    scan: { hint: 'Fai clic su un numero nella schermata, o su un titolo della lista: il punto si illumina con la spiegazione e le impostazioni che lo regolano.', prev: 'Punto precedente', next: 'Punto successivo', close: 'Chiudi', of: 'di' },
    sections: [
      { id: 'board', img: 'menu', where: 'In ogni pagina del gioco: il menu pianeti a destra, con sopra Produzione, Piano, le frecce per sincronizzare, l\'ingranaggio e Bersagli; il diario di oggi sotto il menu del gioco, a sinistra.' },
      { id: 'dashboard', img: 'dashboard', where: 'Clic su Produzione, sopra il menu pianeti.' },
      { id: 'planner', img: 'planner', where: 'Clic su Piano, sopra il menu pianeti.' },
      { id: 'fleet', img: 'fleet', where: 'La pagina Flotta del gioco.' },
      { id: 'journal', img: 'journal', where: 'Clic sul diario sotto il menu del gioco, a sinistra.' },
      { id: 'orion', title: 'Project Orion', where: 'La pagina Project Orion del gioco, scheda Scanner: il riquadro sopra le anomalie trovate.' },
      { id: 'galaxy', img: 'galaxy', where: 'La pagina Galassia del gioco.' },
      { id: 'targets', title: 'Bersagli', where: 'Clic su Bersagli, sopra il menu pianeti. Sul telefono, Bersagli nella barra in basso.' },
      { id: 'messages', where: 'La posta del gioco: rapporti di combattimento, di spedizione e di spionaggio.' },
      { id: 'tech', where: 'Pagine di edifici e ricerche, con uno scelto.' },
      { id: 'settings', img: 'reserve-settings', where: 'L\'ingranaggio sopra il menu pianeti.' },
      { id: 'sync', where: 'Impostazioni, Sincronizza.' },
    ],
  },
  rules: {
    h2: 'Fatto secondo le regole del gioco',
    lede: 'Future segue le regole del team di OGame per i tool per come è costruito, non per un\'impostazione.',
    items: [
      ['Un clic, un\'azione', 'Niente è programmato e niente parte da solo. Ogni flotta parte con il tuo clic.'],
      ['Nessuna richiesta in sottofondo', 'Ogni chiamata di rete passa da un unico controllo. I dati dell\'account si caricano con la pagina, mai a intervalli.'],
      ['Niente del gioco viene nascosto', 'Pubblicità, Mercante, Shop e piè di pagina restano dove li mette il gioco.'],
      ['Codice leggibile', 'Il file pubblicato non è minificato, e tutto il codice è su GitHub con licenza MIT.'],
    ],
  },
  privacy: {
    h2: 'I tuoi dati restano tuoi',
    text:
      'Tutto quello che Future salva sta nella memoria del tuo browser, senza statistiche d\'uso. Backup e ripristino usano un file che salvi tu. L\'unico server di Future serve a sincronizzare i tuoi dispositivi: è spento finché non crei un codice, e i dati partono già cifrati, quindi il server non può leggerli.',
    optional: 'Poche chiamate vanno altrove, e le vedi tutte:',
    items: [
      ['L\'API pubblica del tuo universo', 'I file pubblici del tuo universo. Non viene inviato niente di tuo.'],
      ['PTRE', 'Le classifiche del tuo universo. Con una chiave di team, solo i rapporti che scegli di condividere.'],
      ['OStats Sync', 'Solo dopo che colleghi il tuo account OStats (userscript).'],
      ['Il server di sincronizzazione di Future', 'Solo dopo che crei o inserisci un codice: i tuoi dati, cifrati sul dispositivo.'],
    ],
    link: 'Leggi l\'informativa completa',
  },
  install: {
    h2: 'Si installa in un minuto',
    steps: [
      ['Installa Tampermonkey', 'L\'estensione del browser che esegue gli userscript, per Chrome, Firefox, Edge e altri.'],
      ['Installa Future da Greasy Fork', 'Premi Installa sulla sua pagina. Gli aggiornamenti arrivano da soli.'],
      ['Apri OGame', 'Future compare alla pagina successiva, e una breve visita guidata mostra ogni parte.'],
    ],
    tm: 'Scarica Tampermonkey',
    ext_h: 'Preferisci un\'estensione?',
    ext:
      'Future è sul Chrome Web Store e su Firefox Add-ons.',
  },
  faq: {
    h2: 'Domande e risposte',
    items: [
      [
        'Future è consentito?',
        'Future è costruito secondo le regole del team di OGame per i tool ed è stato inviato al team per la revisione (toleration). In attesa della risposta, usalo a tua discrezione.',
      ],
      ['Gioca al posto mio?', 'No. Future prepara i moduli e compila i campi; Invia lo premi tu. Un clic o un tasto fa al massimo un\'azione di gioco.'],
      ['È gratis?', 'Sì: gratis, senza pubblicità, open source con licenza MIT. Se ti è utile, puoi offrire un caffè all\'autore su Ko-fi.'],
      [
        'Su quali browser funziona?',
        'Lo userscript funziona in qualsiasi browser desktop con Tampermonkey ed è provato su Chrome e Firefox. L\'estensione richiede Chrome 111 o Firefox 140 e successivi.',
      ],
      ['Funziona sul telefono?', 'Future ha una barra per il touch pensata per il telefono. Serve un browser mobile che esegua gli userscript di Tampermonkey.'],
      [
        'In che lingue e su quali server?',
        'L\'interfaccia è in italiano, inglese, francese e tedesco. Future legge numeri e dati del gioco, non i suoi testi, quindi funziona in ogni comunità; è provato su server italiani e inglesi.',
      ],
      [
        'Posso portare i miei dati su un altro browser?',
        'Sì. Impostazioni › Sincronizza tiene uguali i tuoi dispositivi con un codice, oppure Impostazioni › Dati salva un file di backup da ripristinare nell\'altro browser. Senza uno dei due, i dati non si spostano da soli.',
      ],
      [
        'Usavo OGLight. Posso portare i miei dati?',
        'Sì. Esporta i dati da OGLight, poi importa il file in Impostazioni › Dati: giocatori segnati, posizioni in galassia e statistiche giornaliere passano in Future, e quello che Future ha già resta.',
      ],
      ['Come arrivano gli aggiornamenti?', 'Tampermonkey controlla da solo le nuove versioni su Greasy Fork, e gli store aggiornano l\'estensione.'],
      ['Hai trovato un errore?', 'Segnalalo su GitHub Issues, con cosa hai fatto e cosa hai visto.'],
    ],
  },
  close: {
    h2: 'Pianifica la prossima mossa',
    text: 'Gratis, open source e senza pubblicità.',
    kofi: 'Sostieni su Ko-fi',
  },
  footer: {
    github: 'Codice su GitHub',
    issues: 'Segnala un problema',
    privacy: 'Informativa privacy',
    licence: 'Licenza MIT',
    legal: 'Future non è realizzato, gestito o approvato da Gameforge o dal team di OGame. OGame è un marchio di Gameforge.',
    credit: 'Realizzato da Dalinar.',
  },
  tabs_label: 'Schermate',
  open_full: 'Apri l\'immagine a grandezza piena',
};
