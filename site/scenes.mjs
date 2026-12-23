// The guide's scans: what site/capture.mjs photographs in the dev browser and where each point sits.
// A point names the element the in-game guide lights for that step (src/modules/guide POINTS), so the site's
// markers land where the tool's own guide points. Find specs, measured inside the page:
//   '.sel'                  first match on screen
//   '.sel@2'                third match ('.sel@2 > b': inside it)
//   'win:host-id .sel@n'    inside a Future window's shadow root
//   'a || b'                the first spec that finds something
// clip: the shot is `at`'s width (or the box around every `union` element, `side` more on each side), from `top`
// (default: its top) to `bottom` (default: its bottom), `pad` above and below.
// points: the steps of the tool's guide for that section (tour.<guide>.<n>, keyed by n). extra: further points with
// their own words, [title key, text keys]: i18n strings of the tool, never written here (the build refuses a
// missing key or a string with a {placeholder}; a text key may be [key, { name: sample }] to fill one). A section's first scene carries its guide; the others
// (`tour: false`) follow under their own `title` key.
// open: clicked in order once the page is loaded (a Future window, a tab inside it). hover: the pointer rests there.
// ready: a selector to wait for (a part Future draws late), `nudge` run meanwhile. prep: an expression run before the shot. check: one that must be true.
// before: an expression run ahead of the opens. after: one run once the shot is taken.
// blur: selectors blurred in the shot (other players), 'win:host-id .sel' inside a Future window.
// tips: [label key, hint key, settings section key]: the setting that tunes that point, from the settings page's own
// rows (label, explanation, section), shown as «Settings › section › label: explanation».
// mark: 'left' or 'right': the number sits beside the element (tight rows), not above it.
// `optional`: the element may be missing on the account (touch bar on a desktop, an empty plan): the step stays
// in the list without a marker. Any other missing or zero-size element stops the capture.
//
// LIVE ACCOUNT: capture only navigates, opens Future windows and hovers. Never list a button that acts on the
// game (Sync, missions, Bring all, Plan, Next/Send, Scan, merchant, delete, reset, import, export, toggles), nor
// one that changes what Future remembers (flags, bells, plan rows). The inbox is left alone: opening it marks mail read.

// Closes the targets side bar on its list: Future remembers the bar's view (a player's sheet, open or not), so a
// sheet goes «back» first (the head's first button), then the close button (its last).
const CLOSE_SIDE = `(async () => {
  const root = () => document.getElementById('fut-side')?.shadowRoot;
  if (root()?.querySelector('.scores')) { root().querySelector('.head > button.ib').click(); await new Promise((r) => setTimeout(r, 800)); }
  root()?.querySelector('.head > button.ib:last-of-type')?.click();
})()`;

export const SCENES = [
  {
    id: 'board',
    guide: 'board',
    url: '/game/index.php?page=ingame&component=overview',
    clip: { union: ['#fut-dock', '.fut-toolbar', '#rechts'], pad: 12, side: 12 },
    points: {
      1: { at: '.fut-toolbar > button.fut-cell@0' },
      2: { at: '.fut-toolbar > button.fut-cell@1' },
      3: { at: '#planetList .fut-current || #planetList .smallplanet' },
      4: { at: '.fut-tool-sync' },
      // Beside the gear: above it, its number would touch Sync's.
      5: { at: '.fut-tool-settings', mark: 'right' },
      6: { at: '#fut-dock section.card@0', tips: [['settings.dockView', 'settings.dockViewHint', 'settings.section.menu']] },
      7: { at: '#fut-dock section.card@1' },
      8: { at: '#fut-touchbar', optional: true, tips: [['settings.touch', 'settings.touchHint', 'settings.section.keys']] },
    },
  },
  {
    id: 'planetcard',
    guide: 'board',
    tour: false,
    title: 'settings.cardGroup',
    url: '/game/index.php?page=ingame&component=overview',
    hover: '#planetList .smallplanet@8',
    clip: { union: ['#fut-planet-card', '#rechts'], pad: 12, side: 12 },
    extra: [
      { at: '#fut-planet-card', title: 'settings.cardGroup', text: ['settings.cardHint'], tips: [['settings.cardParts', 'settings.cardPartsHint', 'settings.section.menu']] },
      { at: '#planetList .fut-age', title: 'settings.age', text: ['planetMenu.age'] },
      { at: '.fut-totals', title: 'settings.totals', text: ['settings.totalsHint'] },
    ],
  },
  {
    id: 'targets',
    guide: 'targets',
    tour: false,
    heading: { en: 'The list', it: 'La lista' },
    title: 'marks.title',
    url: '/game/index.php?page=ingame&component=overview',
    // The dock's second card (Targets) opens the side bar; Future remembers it open, so it is closed after the shot.
    before: CLOSE_SIDE,
    open: ['#fut-dock section.card + section.card button.head', 'win:fut-side .chip@1'],
    // The round on, as in the film beside it.
    prep: "(() => { const r = document.getElementById('fut-side').shadowRoot.querySelector('.round .sw'); if (!r.checked) r.click(); return new Promise((r) => setTimeout(r, 500)); })()",
    blur: ['win:fut-side .pname', 'win:fut-side .where2'],
    clip: { at: 'win:fut-side .side', bottom: 'win:fut-side .ps' },
    extra: [
      { at: 'win:fut-side .chips', title: 'marks.title', text: ['bar.targetsHint'] },
      { at: 'win:fut-side .round', title: 'round.title', text: ['round.hint'] },
      // Tight rows: the numbers sit left of these two, not on the row above.
      { at: 'win:fut-side .row .fut-mk-flag', title: 'mark.flag.watch', text: ['mark.change'], mark: 'left' },
      { at: 'win:fut-side .pname', title: 'marks.openSheet', text: [], mark: 'left' },
    ],
    after: CLOSE_SIDE,
  },
  {
    id: 'bells',
    guide: 'board',
    tour: false,
    title: 'settings.remindGroup',
    url: '/game/index.php?page=ingame&component=overview',
    // The game's event list, shown in the page only (its own toggle would be remembered by the game).
    prep: "document.querySelector('#eventboxContent').style.display = 'block'",
    clip: { at: '#eventboxContent', bottom: '#eventContent tr@7' },
    extra: [
      {
        at: '#eventContent .fut-bell',
        title: 'settings.remindGroup',
        text: ['remind.add', 'dash.queuesHint'],
        tips: [['settings.remindDesktop', 'settings.remindDesktopHint', 'settings.section.menu']],
      },
    ],
  },
  {
    id: 'dashboard',
    guide: 'dashboard',
    url: '/game/index.php?page=ingame&component=overview',
    open: ['.fut-toolbar > button.fut-cell@0'],
    clip: { at: 'win:fut-dashboard .panel' },
    points: {
      1: { at: 'win:fut-dashboard [data-tab="investments"]' },
      2: { at: 'win:fut-dashboard [data-tab="history"]' },
      3: { at: 'win:fut-dashboard [data-tab="mines"]' },
    },
    extra: [
      { at: 'win:fut-dashboard .card@1', title: 'dash.moves', text: ['dash.movesHint'] },
      { at: 'win:fut-dashboard .card@3', title: 'dash.queuesTitle', text: ['dash.queuesHint'] },
    ],
  },
  {
    id: 'scrap',
    guide: 'dashboard',
    tour: false,
    title: 'dash.tab.scrap',
    url: '/game/index.php?page=ingame&component=overview',
    open: ['.fut-toolbar > button.fut-cell@0', 'win:fut-dashboard [data-tab="scrap"]', 'win:fut-dashboard .scrap-group@3 button'],
    clip: { at: 'win:fut-dashboard .panel' },
    extra: [
      { at: 'win:fut-dashboard .scrap-group@0', title: 'dash.scrapFrom', text: ['dash.scrapIntro'] },
      { at: 'win:fut-dashboard .scrap-group@2', title: 'dash.scrapRate', text: ['dash.scrapHint'] },
      // The ship's name: its tooltip is this hint.
      { at: 'win:fut-dashboard .unit-label@0', title: 'dash.tab.ships', text: ['dash.scrapPick'] },
    ],
  },
  {
    id: 'mines',
    guide: 'dashboard',
    tour: false,
    title: 'dash.tab.mines',
    url: '/game/index.php?page=ingame&component=overview',
    open: ['.fut-toolbar > button.fut-cell@0', 'win:fut-dashboard [data-tab="mines"]'],
    clip: { at: 'win:fut-dashboard .panel' },
    // The tab's heading: its tooltip is this hint.
    extra: [{ at: 'win:fut-dashboard h3[title]', title: 'dash.tab.mines', text: ['dash.minesHint'] }],
  },
  {
    id: 'lifeforms',
    guide: 'dashboard',
    tour: false,
    title: 'dash.tab.lifeforms',
    url: '/game/index.php?page=ingame&component=overview',
    open: ['.fut-toolbar > button.fut-cell@0', 'win:fut-dashboard [data-tab="lifeforms"]'],
    clip: { at: 'win:fut-dashboard .panel' },
    extra: [{ at: 'win:fut-dashboard p.hint', title: 'dash.tab.lifeforms', text: ['dash.lfHint'] }],
  },
  {
    id: 'planner',
    guide: 'planner',
    url: '/game/index.php?page=ingame&component=overview',
    open: ['.fut-toolbar > button.fut-cell@1'],
    clip: { at: 'win:fut-planner .panel' },
    points: {
      0: { at: 'win:fut-planner .kpis' },
      1: { at: 'win:fut-planner .seg' },
      2: { at: 'win:fut-planner .bring-all' },
      3: { at: 'win:fut-planner .empty', optional: true },
    },
    // A level queued in the game holds its resources back: shown when the account has one queued (none on
    // 2026-12-09, so the point stays in the list without a marker).
    extra: [{ at: 'win:fut-planner .qtag', title: 'plan.queued', text: ['plan.queuedHint', 'plan.sub'], optional: true }],
  },
  {
    id: 'fleet',
    guide: 'fleet',
    url: '/game/index.php?page=ingame&component=fleetdispatch',
    clip: { at: '#inhalt', top: '#inhalt > .fleetStatus', bottom: '.fut-freserves', pad: 12 },
    points: {
      1: {
        at: '.fut-fedit .fut-ftool',
        tips: [
          ['fleet.mainShip', 'settings.mainShipHint', 'settings.section.fleet'],
          ['fleet.speed', 'settings.speedHint', 'settings.section.fleet'],
          ['fleet.defaultMission', 'settings.defaultMissionHint', 'settings.section.fleet'],
        ],
      },
      2: { at: '.fut-frules-open' },
      3: { at: '.fut-mainship.on || .fut-mainship', tips: [['fleet.secondShip', 'settings.secondShipHint', 'settings.section.fleet']] },
      4: { at: '.fut-freserves .fut-fgroup@0' },
      5: { at: '.fut-freserves .fut-fgroup@1', tips: [['fleet.expeditionStay', 'settings.expStayHint', 'settings.section.expedition']] },
      6: {
        at: '.fut-facts > .fut-fzonebox:not(.fut-fsecond)',
        tips: [
          ['fleet.expeditionExtras', 'settings.extrasHint', 'settings.section.expedition'],
          ['fleet.expeditionSpread', 'settings.expSpreadHint', 'settings.section.expedition'],
        ],
      },
      7: {
        at: '.fut-facts > .fut-fzonebox.fut-fsecond',
        tips: [
          ['fleet.loadOrder', 'settings.loadOrderHint', 'settings.section.fleet'],
          ['fleet.collectDeployRes', 'settings.collectDeployResHint', 'settings.section.fleet'],
        ],
      },
      8: { at: '.fut-fbar .fut-fread' },
      9: { at: '#fut-touchbar .send', optional: true, tips: [['settings.touch', 'settings.touchHint', 'settings.section.keys']] },
    },
  },
  {
    id: 'reserves',
    guide: 'fleet',
    tour: false,
    title: 'settings.section.bodies',
    url: '/game/index.php?page=ingame&component=overview',
    open: ['.fut-tool-settings', 'win:fut-settings-window .item[data-section="bodies"]'],
    clip: { at: 'win:fut-settings-window .panel' },
    extra: [
      { at: 'win:fut-settings-window .fut-fmasters', title: 'fleet.rules.masters', text: ['fleet.rules.mastersHint'] },
      { at: 'win:fut-settings-window .fut-fuses', title: 'fleet.reserveUseTitle', text: ['fleet.use.foot'] },
      { at: 'win:fut-settings-window .fut-fuses.one', title: 'fleet.skipUseTitle', text: ['fleet.skipUse.foot'] },
    ],
  },
  {
    id: 'reserverules',
    guide: 'fleet',
    tour: false,
    title: 'fleet.rules.values',
    // The fleet page's Rules button: Settings › Reserves on the body in view (a moon also has its jump gate).
    // Resources unfolded: a fold opens and closes, nothing is saved.
    url: '/game/index.php?page=ingame&component=fleetdispatch',
    open: ['.fut-frules-open', 'win:fut-settings-window details.fut-freserve@1 > summary'],
    clip: { at: 'win:fut-settings-window .panel' },
    extra: [
      { at: 'win:fut-settings-window details.fut-freserve@0 > summary', title: 'fleet.rule.ships', text: ['fleet.rule.shipsHint'] },
      { at: 'win:fut-settings-window details.fut-freserve@1', title: 'fleet.rule.resources', text: ['fleet.rule.resourcesHint'] },
      { at: 'win:fut-settings-window details.fut-freserve@2 > summary', title: 'fleet.rule.gate', text: ['fleet.rule.gateHint'], optional: true },
    ],
  },
  {
    id: 'fleetsave',
    guide: 'fleet',
    tour: false,
    title: 'fleet.save.listTitle',
    url: '/game/index.php?page=ingame&component=overview',
    open: ['.fut-tool-settings', 'win:fut-settings-window .item[data-section="fleetsave"]'],
    clip: { at: 'win:fut-settings-window .panel' },
    extra: [
      { at: 'win:fut-settings-window .fut-fbodies.saves', title: 'fleet.save.listTitle', text: ['fleet.save.listHint'] },
      { at: 'win:fut-settings-window .fut-fscope', title: 'settings.section.fleetsave', text: ['fleet.err.noFleetsave'] },
    ],
  },
  {
    id: 'fleetsaveedit',
    guide: 'fleet',
    tour: false,
    title: 'fleet.fleetsave',
    // The first body's fleetsave, opened and left as it is (its fields save on change: none is touched).
    url: '/game/index.php?page=ingame&component=overview',
    open: ['.fut-tool-settings', 'win:fut-settings-window .item[data-section="fleetsave"]', 'win:fut-settings-window .page button.fut-fbrow'],
    clip: { at: 'win:fut-settings-window .panel' },
    extra: [
      { at: 'win:fut-settings-window .fut-fgrid.wide', title: 'fleet.save.target', text: ['fleet.fleetsaveHint'] },
      { at: 'win:fut-settings-window .fut-fcopyopen', title: 'fleet.copyTo', text: ['fleet.copy.saveWarn'] },
      // On the fleet page, page 2, during a fleetsave round: the speed changed by hand is offered for the next
      // bodies. Shown when such a round is open (it is not on 2026-12-09: listed without a marker).
      {
        at: '.fut-fask',
        title: 'fleet.speed',
        text: [['fleet.speedAsk.q', { pct: 50 }], ['fleet.speedAsk.hint', { pct: 100 }], ['fleet.speedAsk.done', { pct: 50 }]],
        optional: true,
      },
    ],
  },
  {
    id: 'journal',
    guide: 'journal',
    url: '/game/index.php?page=ingame&component=overview',
    open: ['#fut-dock section.card button.head'],
    clip: { at: 'win:fut-journal .panel' },
    points: {
      1: { at: 'win:fut-journal .tabs@1' },
      2: { at: 'win:fut-journal .card.hero' },
      3: { at: 'win:fut-journal .card-head' },
    },
  },
  {
    id: 'orion',
    guide: 'orion',
    tour: false,
    url: '/game/index.php?page=ingame&component=orion&tab=scanner',
    ready: '.fut-or-box',
    // Future redraws Orion on page changes: an empty comment in the results is one, and changes nothing else.
    nudge: "document.querySelector('#scannerResultHolder')?.append(document.createComment(''))",
    clip: { at: '#scannerResultHolder', top: '.fut-or-box', bottom: '.fut-or-card@1', pad: 12 },
    extra: [
      { at: '.fut-or-board-btn', title: 'orion.board', text: ['orion.boardHint'] },
      { at: '.fut-or-sort', title: 'orion.sortLabel', text: ['orion.sortHint'] },
    ],
  },
  {
    id: 'orionjournal',
    guide: 'orion',
    tour: false,
    title: 'orion.title',
    url: '/game/index.php?page=ingame&component=overview',
    open: ['#fut-dock section.card button.head', 'win:fut-journal .tabs .tab@2'],
    clip: { at: 'win:fut-journal .panel' },
    extra: [
      { at: 'win:fut-journal .titles', title: 'orion.title', text: ['orion.byTypeHint'] },
      { at: 'win:fut-journal .card.hero', title: 'orion.balance', text: ['orion.balanceHint'] },
    ],
  },
  {
    id: 'galaxy',
    guide: 'galaxy',
    // The system of the planet in view (no deuterium spent). Rows of other players are marked, then blurred;
    // the account's own rows stay readable.
    url: '/game/index.php?page=ingame&component=galaxy',
    ready: '.fut-g-name',
    prep: "document.querySelectorAll('#galaxyContent .ctContentRow').forEach((r) => { if (!r.querySelector('.cellPlayerName')?.textContent.includes('Dalinar')) r.classList.add('fut-shot-other'); })",
    blur: '#galaxyContent .fut-shot-other :is(.cellPlanetName, .cellAlliance, .fut-g-name, .fut-g-rank, .honorRank), #galaxy_input, #system_input',
    // The flag shows on the row under the pointer: the first other player's row, on its position number.
    hover: '#galaxyContent .ctContentRow:has(.fut-g-name) > .galaxyCell',
    clip: { at: '#galaxyContent', top: '#galaxyHeader', pad: 8 },
    points: {
      0: { at: '#fut-galaxy-bar' },
      // Beside the flag: above it, its number would sit on the ranking's.
      1: { at: '#galaxyContent .ctContentRow:has(.fut-g-name) .fut-mk-flag', mark: 'right' },
      2: { at: '.fut-g-name' },
      3: { at: '.fut-g-rank' },
      4: { at: '.fut-g-dval' },
    },
  },
  {
    id: 'sheet',
    guide: 'targets',
    tour: false,
    title: 'marks.openSheet',
    url: '/game/index.php?page=ingame&component=overview',
    // A flagged player's sheet, from the targets side bar: name, ranks and coordinates blurred.
    before: CLOSE_SIDE,
    open: ['#fut-dock section.card + section.card button.head', 'win:fut-side .pname'],
    blur: ['win:fut-side .head .name', 'win:fut-side .head .mono', 'win:fut-side .fold i', 'win:fut-side .score i', 'win:fut-side .coords', 'win:fut-side .where2'],
    // Without the empty room a tall window leaves under the planets.
    prep: "document.getElementById('fut-side').shadowRoot.querySelector('.scroll').style.flex = '0 0 auto'",
    clip: { at: 'win:fut-side .side', bottom: 'win:fut-side .actions', pad: 0 },
    extra: [
      { at: 'win:fut-side .sum', title: 'galaxy.score.fleet', text: ['galaxy.splitHint'] },
      { at: 'win:fut-side .fold', title: 'marks.points', text: [] },
      { at: 'win:fut-side label.note', title: 'marks.note', text: ['marks.noteNeedsFlag'] },
    ],
    after: CLOSE_SIDE,
  },
  {
    id: 'tech',
    guide: 'tech',
    url: '/game/index.php?page=ingame&component=supplies&openTech=1',
    wait: 1000,
    clip: { at: '#technologydetails', pad: 8 },
    points: {
      0: { at: '.fut-tp-plan' },
      1: { at: '.fut-tp-stepper' },
      2: { at: '.fut-tp' },
    },
  },
  {
    id: 'settings',
    guide: 'settings',
    // The first page (Look): no key, team or OStats field in the shot.
    url: '/game/index.php?page=ingame&component=overview',
    open: ['.fut-tool-settings'],
    clip: { at: 'win:fut-settings-window .panel' },
    points: {
      1: { at: 'win:fut-settings-window .page .row', optional: true },
      2: { at: 'win:fut-settings-window .item[data-section="bodies"]' },
      3: { at: 'win:fut-settings-window .item[data-section="keys"]' },
      4: { at: 'win:fut-settings-window .item[data-section="data"]' },
      5: { at: 'win:fut-settings-window .item[data-section="guide"]' },
    },
  },
  {
    id: 'sync',
    guide: 'settings',
    tour: false,
    title: 'settings.section.sync',
    // Before any code exists: a code opens the player's data, it never belongs in a photo. Neither button is pressed.
    url: '/game/index.php?page=ingame&component=overview',
    open: ['.fut-tool-settings', 'win:fut-settings-window .item[data-section="sync"]'],
    check: "!/[A-Z0-9]{4}-[A-Z0-9]{4}/.test(document.getElementById('fut-settings-window').shadowRoot.querySelector('.page').textContent)",
    clip: { at: 'win:fut-settings-window .panel' },
    extra: [
      { at: 'win:fut-settings-window .page .row:has(.fut-sync-code) ~ .row:not(:has(input, [role="switch"]))', title: 'dsync.create', text: ['dsync.createHint', 'dsync.codeHint'] },
      { at: 'win:fut-settings-window .page .row:has(.fut-sync-code)', title: 'dsync.join', text: ['dsync.joinHint'] },
    ],
  },
];

/**
 * The home page's screenshots, same rules: public/img/<img>.webp at the window's own size and <img>-m.webp, the part
 * a phone shows (`phone`: x, y, width, height in the shot). `h`: only the top of the clip. Sizes go to home.json.
 * The journal is not here: the dev account has no expeditions, so its photo stays the one of a real month.
 */
const DASHBOARD = '.fut-toolbar > button.fut-cell@0';
const OVERVIEW = '/game/index.php?page=ingame&component=overview';
const theme = (img, n) => ({
  id: `home-${img}`,
  img,
  url: OVERVIEW,
  open: ['.fut-tool-settings', 'win:fut-settings-window .item[data-section="look"]', `win:fut-settings-window .theme@${n}`, 'win:fut-settings-window .close:not(.help)', DASHBOARD],
  clip: { at: 'win:fut-dashboard .panel', h: 515 },
  phone: [0, 0, 395, 258],
});
export const HOME = [
  { id: 'home-dashboard', img: 'dashboard', url: OVERVIEW, open: [DASHBOARD], clip: { at: 'win:fut-dashboard .panel' }, phone: [0, 40, 386, 260] },
  { id: 'home-menu', img: 'menu', url: OVERVIEW, clip: { at: '#rechts' } },
  { id: 'home-planner', img: 'planner', url: OVERVIEW, open: ['.fut-toolbar > button.fut-cell@1'], clip: { at: 'win:fut-planner .panel' }, phone: [0, 0, 420, 240] },
  { id: 'home-scrap', img: 'scrap', url: OVERVIEW, open: [DASHBOARD, 'win:fut-dashboard [data-tab="scrap"]', 'win:fut-dashboard .scrap-group@3 button'], clip: { at: 'win:fut-dashboard .panel' }, phone: [0, 40, 440, 380] },
  { id: 'home-fleet', img: 'fleet', url: '/game/index.php?page=ingame&component=fleetdispatch', clip: { at: '#inhalt', top: '#inhalt > .fleetStatus', bottom: '.fut-freserves', pad: 12 }, phone: [0, 0, 420, 300] },
  { id: 'home-reserve-settings', img: 'reserve-settings', url: OVERVIEW, open: ['.fut-tool-settings', 'win:fut-settings-window .item[data-section="bodies"]'], clip: { at: 'win:fut-settings-window .panel' }, phone: [200, 0, 440, 293] },
  { id: 'home-orion', img: 'orion', url: '/game/index.php?page=ingame&component=orion&tab=scanner', ready: '.fut-or-box', clip: { at: '#scannerResultHolder', top: '.fut-or-box', bottom: '.fut-or-card@1', pad: 12 }, phone: [0, 0, 440, 330] },
  {
    id: 'home-galaxy',
    img: 'galaxy',
    url: '/game/index.php?page=ingame&component=galaxy',
    ready: '.fut-g-name',
    before: CLOSE_SIDE,
    open: ['#fut-dock section.card + section.card button.head', 'win:fut-side .pname'],
    prep: "document.querySelectorAll('#galaxyContent .ctContentRow').forEach((r) => r.classList.add('fut-shot-other'))",
    blur: ['#galaxyContent .fut-shot-other :is(.cellPlanetName, .cellPlayerName, .cellAlliance)', 'win:fut-side .head .name', 'win:fut-side .head .mono', 'win:fut-side .fold i', 'win:fut-side .coords', '#galaxy_input', '#system_input'],
    clip: { union: ['win:fut-side .side', '#galaxyContent'], h: 860 },
    phone: [0, 0, 388, 268],
    after: CLOSE_SIDE,
  },
  theme('theme-plancia', 0),
  theme('theme-rame', 1),
  theme('theme-nebula', 2),
  theme('theme-neon', 3),
];
