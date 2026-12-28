// The guide's films: Future used for real in the dev browser (film.mjs), a few seconds each.
// `prep` runs before the camera: it only puts Future's own windows in the starting position.
// `steps`: what is done on camera, in order. `chapter` starts one of the film's captions (content.mjs, by the same key).
//   click: a Future control · key: a key of the keyboard (`tap`: its button, on a phone) · point: only shows it ·
//   type: { at, text } · choose: { at, value } of a menu · scroll: brings that element to the top · wait: ms to look.
// `open`: windows opened before the camera rolls. `phoneZoom`: the part of the game's page a phone zooms on.
// Never a control of the game that sends, builds, spies, writes or deletes: a film that would end there stops before.
// `hide`: what belongs to other players, blurred before it is ever drawn; film.mjs also checks every frame.
const side = "document.getElementById('fut-side').shadowRoot";

/** The targets bar on its list, the round off and set to skip who is away: where the film begins (and ends). */
export const TARGETS_LIST = `(async () => {
  const w = (ms) => new Promise((r) => setTimeout(r, ms));
  if (!document.getElementById('fut-side')) { document.querySelector('[data-fut-dock="targets"] button.head').click(); await w(1500); }
  const q = (s) => ${side}.querySelector(s);
  if (q('.sum')) { q('.head > button.ib').click(); await w(500); }
  ${side}.querySelectorAll('.chip')[1].click(); await w(300);
  // Each sheet once: the public list of that player's planets.
  for (let i = 0; i < ${side}.querySelectorAll('.ps .pname').length; i++) {
    // «—» or «3+»: not all known yet.
    if (/^\\d+$/.test(${side}.querySelectorAll('.ps .row > .cell-r:nth-child(3)')[i].textContent.trim())) continue;
    ${side}.querySelectorAll('.ps .pname')[i].click();
    for (let k = 0; k < 40 && !(q('.sum') && q('.pl .row')); k++) await w(150);
    q('.head > button.ib').click(); await w(300);
  }
  if (q('.round .sw').checked) { q('.round .sw').click(); await w(200); }
  q('.sort button').click(); await w(200);
  const short = [...${side}.querySelectorAll('.ps .row > .cell-r:nth-child(3)')].filter((c) => /\\+$/.test(c.textContent)).length;
  if (short) throw new Error(short + ' players without their list of planets');
})()`;

const OVERVIEW = '/game/index.php?page=ingame&component=overview';
/** The middle of the page, where Future's windows open: at the size they have in the game. */
const WINDOW = { x: 270, w: 900 };

export const FILMS = [
  {
    id: 'round',
    guide: 'targets',
    url: '/game/index.php?page=ingame&component=galaxy&galaxy=1&system=159',
    prep: TARGETS_LIST,
    scroll: '#galaxyHeader',
    hide: {
      page: '#galaxyContent .ctContentRow :is(.cellPlanetName, .cellPlayerName, .cellAlliance), #galaxy_input, #system_input',
      side: '.pname, .pnote, .rank, .where2 span, .coords, .pn',
    },
    // The bar and the galaxy beside it; on a phone Future puts the bar under the galaxy, and the whole screen is the shot.
    clip: { pc: ['win:fut-side .side', '#galaxyContent'] },
    steps: [
      { chapter: 'list', wait: 1300 },
      { chapter: 'on', click: 'win:fut-side .round .sw', wait: 1100 },
      { chapter: 'press', key: 'm', tap: 'win:fut-side .round .go', wait: 1500 },
      { key: 'm', tap: 'win:fut-side .round .go', wait: 1200 },
      { key: 'm', tap: 'win:fut-side .round .go', wait: 900 },
      { key: 'm', tap: 'win:fut-side .round .go', wait: 900 },
      { chapter: 'next', key: 'm', tap: 'win:fut-side .round .go', wait: 1300 },
      { key: 'm', tap: 'win:fut-side .round .go', wait: 1500 },
    ],
  },
  {
    id: 'sheet',
    guide: 'targets',
    url: '/game/index.php?page=ingame&component=galaxy&galaxy=1&system=159',
    prep: TARGETS_LIST,
    scroll: '#galaxyHeader',
    hide: {
      page: '#galaxyContent .ctContentRow :is(.cellPlanetName, .cellPlayerName, .cellAlliance), #galaxy_input, #system_input',
      side: '.pname, .pnote, .rank, .where2 span, .coords, .pn, .head > button:first-child ~ * .name, .head > button:first-child ~ .name, .head .mono, .fold i, .score i',
    },
    clip: { pc: ['win:fut-side .side', '#galaxyContent'] },
    steps: [
      { chapter: 'open', wait: 900 },
      { click: 'win:fut-side .pname', wait: 1900 },
      { chapter: 'go', click: 'win:fut-side .pl .coords@2', wait: 2200 },
      { chapter: 'points', click: 'win:fut-side .fold summary', wait: 2000 },
      { chapter: 'back', click: 'win:fut-side .head > button.ib', wait: 1300 },
    ],
  },
  {
    id: 'dashboard',
    guide: 'dashboard',
    url: OVERVIEW,
    open: ['.fut-toolbar > button.fut-cell@0'],
    clip: { pc: ['win:fut-dashboard .panel'] },
    steps: [
      { chapter: 'summary', wait: 2000 },
      { chapter: 'invest', click: 'win:fut-dashboard [data-tab="investments"]', wait: 2000 },
      { chapter: 'mines', click: 'win:fut-dashboard [data-tab="mines"]', wait: 2000 },
      { chapter: 'lifeforms', click: 'win:fut-dashboard [data-tab="lifeforms"]', wait: 2000 },
    ],
  },
  {
    id: 'plan',
    guide: 'planner',
    url: '/game/index.php?page=ingame&component=supplies&openTech=1',
    clip: { pc: WINDOW },
    ready: '.fut-tp-stepper',
    phoneZoom: '#middle',
    phoneAt: '#technologydetails',
    phoneScale: 1.6,
    steps: [
      { chapter: 'pick', wait: 900 },
      { click: '.fut-tp-stepper button@2', wait: 1100 },
      { chapter: 'add', click: '.fut-tp-plan', wait: 1500 },
      { chapter: 'window', click: '.fut-toolbar > button.fut-cell@1', wait: 2200 },
      // Shown, not pressed: it would open the fleet page.
      { chapter: 'bring', point: 'win:fut-planner .bring-all', wait: 1600 },
    ],
  },
  {
    id: 'fleet',
    guide: 'fleet',
    url: '/game/index.php?page=ingame&component=fleetdispatch',
    scroll: '.fut-fbar',
    clip: { pc: ['#inhalt'] },
    phoneZoom: '#inhalt',
    phoneAt: '.fut-fbar',
    phoneScale: 1.2,
    steps: [
      { chapter: 'page', wait: 1400 },
      { chapter: 'moon', key: 'l', tap: '.fut-fbar button[data-mode="moon"]', wait: 2300 },
      { chapter: 'expedition', key: 'x', tap: '.fut-fbar button[data-mode="expedition"]', wait: 2300 },
      // Shown, not pressed: Next and Send are the player's.
      { chapter: 'send', point: '#continueToFleet2', tap: '#fut-touchbar .send', wait: 1700 },
    ],
  },
  {
    id: 'reserves',
    guide: 'fleet',
    url: '/game/index.php?page=ingame&component=fleetdispatch',
    scroll: '.fut-fbar',
    clip: { pc: WINDOW },
    phoneZoom: '#inhalt',
    phoneAt: '.fut-fbar',
    steps: [
      { chapter: 'rules', wait: 600 },
      { click: '.fut-frules-open', wait: 1400 },
      { chapter: 'value', click: 'win:fut-settings-window details.fut-freserve@0 > summary', wait: 600 },
      { type: { at: 'win:fut-settings-window .page input@11', text: '400' }, wait: 1000 },
      { chapter: 'chip', click: 'win:fut-settings-window .close:not(.help)', wait: 900 },
      { point: '.fut-freserves .fut-fchips button', wait: 1100 },
      { chapter: 'kept', key: 'l', tap: '.fut-fbar button[data-mode="moon"]', wait: 2300 },
    ],
  },
  {
    id: 'fleetsave',
    guide: 'fleet',
    url: '/game/index.php?page=ingame&component=fleetdispatch',
    scroll: '.fut-fbar',
    clip: { pc: WINDOW },
    phoneZoom: '#inhalt',
    phoneAt: '.fut-fbar',
    phoneScale: 1.2,
    steps: [
      { chapter: 'open', wait: 600 },
      { click: '.fut-fbar button[data-mode="fleetsave"]', wait: 1500 },
      { chapter: 'target', type: { at: 'win:fut-settings-window .page input@2', text: '16' }, wait: 1100 },
      { chapter: 'back', click: 'win:fut-settings-window .close:not(.help)', wait: 1000 },
      { chapter: 'ready', key: 'e', tap: '.fut-fbar button[data-mode="fleetsave"]', wait: 2400 },
    ],
  },
  {
    id: 'orion',
    guide: 'orion',
    url: '/game/index.php?page=ingame&component=orion&tab=scanner',
    ready: '.fut-or-box',
    scroll: '.fut-or-box',
    clip: { pc: WINDOW },
    phoneZoom: '#scannerResultHolder',
    phoneAt: '.fut-or-box',
    // No anomaly on camera: finding one is a scan, which costs lithium and is the player's.
    steps: [
      { chapter: 'lithium', point: '.fut-or-free', wait: 2000 },
      { chapter: 'insights', click: '.fut-or-insights-btn', wait: 2400 },
      { chapter: 'amplifier', click: 'win:fut-orion-insights .what button@7', wait: 2000 },
      { chapter: 'back', click: 'win:fut-orion-insights .close', wait: 1400 },
    ],
  },
  {
    id: 'themes',
    guide: 'settings',
    url: OVERVIEW,
    open: ['.fut-tool-settings', 'win:fut-settings-window .item[data-section="look"]'],
    clip: { pc: WINDOW },
    steps: [
      { chapter: 'plancia', wait: 1300 },
      { chapter: 'rame', click: 'win:fut-settings-window .theme@1', wait: 1500 },
      { chapter: 'nebula', click: 'win:fut-settings-window .theme@2', wait: 1500 },
      { chapter: 'neon', click: 'win:fut-settings-window .theme@3', wait: 1500 },
      { chapter: 'back', click: 'win:fut-settings-window .theme@0', wait: 1200 },
    ],
  },
];
