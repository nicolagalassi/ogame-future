/**
 * The look shared by every Future window (Shadow DOM): colour tokens, the backdrop and panel,
 * the header with its close button, underline tabs, the key-number strip, sections, buttons,
 * empty states and the browser surfaces (focus, scrollbars, selection, numerals).
 * Each window adds only its own rules and sets its width with `--panel-w`.
 */
/** Hover styles only where there is a mouse: on touch they stay on after the tap. */
export const MOUSE = '(hover: hover) and (pointer: fine)';

/**
 * Every colour a theme may change (DESIGN.md «Theme hooks»), with today's value. The board's tokens come
 * first; then roles shared by several surfaces that are no token of the board: shade (shadows and text
 * halos), glare (white sheen and rules), signal (cyan: own and highlighted rows, reminders), amber, tile (the
 * blue-grey wash of tiles and rules on the game's pages) and veil (the dark wash under labels on game art).
 */
const THEME_COLORS = {
  bg: '#0F141B', surface: '#1A2230', raised: '#151C26', band: '#152036', 'band-2': '#1C2940', 'band-hover': '#29395A',
  line: '#263142', 'line-soft': '#1D2531', faint: '#4A5566', 'line-strong': '#33415A', 'line-hover': '#56657C', 'accent-line': '#8A7420', hover: '#212B3A',
  text: '#ECE6D6', 'text-2': '#D2CCBE', label: '#A9B2BE', muted: '#9AA3AE', quiet: '#8A95A3', 'on-band': '#D3DAE4',
  accent: '#F2D04A', 'accent-hi': '#F7DF7A', 'on-accent': '#1A1606', 'accent-soft': '#2A2614', link: '#8FB4D8', selection: '#5A4E1A',
  ok: '#7BC47F', warn: '#F08A3C', bad: '#EF6A60',
  shade: '#000000', glare: '#FFFFFF', signal: '#4FD1E8', amber: '#F5B547', tile: '#7896B4', veil: '#0D1522',
  'page-fill': '#0A0F14', chip: '#1A2733',
} as const;
/**
 * Every other value a theme may change. Some are written out in the module styles rather than through
 * `themed()`, because they sit inside longer values: `calc(<n>px * var(--fut-t-round, 1))` for every
 * corner (0 square, 1 today, 2 rounder) and `var(--fut-t-display-weight, 600) var(--fut-t-display-stretch,
 * condensed)` in the display face's font shorthands. `display-case` and `display-tracking` fall back to
 * `revert`: headings keep inheriting, buttons keep the browser's reset.
 * `display` is the face of figures and dense rows, sized for a condensed face: a theme keeps it narrow.
 * `heading` is the face of window titles, tabs and buttons, where a theme can set any face.
 * Shape hooks default to the token they replace (`var(--raised)`): a fallback is resolved where it is used,
 * so it may name a scoped token, while a theme's own value may not. Fills take gradients; `*-blur` is a
 * backdrop-filter; `heading-mark` is the content before a zone title (a quoted string, or none);
 * `tab-shadow-on` and `row-shadow*` add to the shadows already there.
 */
const DISPLAY_FACE = `'Future Barlow', Bahnschrift, "DIN Alternate", "Roboto Condensed", "sans-serif-condensed", "Liberation Sans Narrow", "Arial Narrow", "Open Sans Condensed", "Fira Sans Condensed", "DejaVu Sans Condensed", sans-serif`;
const THEME_KNOBS = {
  scrim: 'rgba(4,6,10,0.74)', 'shadow-panel': '0 24px 64px rgba(0,0,0,0.6)', round: '1',
  'zone-radius': '0', 'zone-outline': 'none', 'zone-shadow': 'none', 'panel-outline': 'none', 'tab-mark': '3px',
  'act-fill': 'var(--accent)', 'act-text': 'var(--on-accent)', 'act-fill-hover': 'var(--accent-hi)',
  display: DISPLAY_FACE, heading: DISPLAY_FACE,
  'panel-fill': 'var(--raised)', 'panel-blur': 'none', 'scrim-blur': 'none', 'band-fill': 'var(--band)', 'zone-fill': 'var(--surface)',
  'heading-glow': 'none', 'heading-mark': 'none', 'act-shadow': 'none', 'page-heading': 'inherit',
  'tabs-pad': '0 14px', 'tab-gap': '2px', 'tab-radius': 'calc(5px * var(--fut-t-round, 1)) calc(5px * var(--fut-t-round, 1)) 0 0', 'tab-fill': 'var(--band-2)', 'tab-fill-on': 'var(--raised)', 'tab-shadow-on': '0 0 transparent',
  'row-fill': 'var(--raised)', 'row-line': 'var(--line)', 'row-shadow': 'none',
  // The body you are on in the planet menu (planet or moon): its fill and its frame, the one mark of the list.
  'body-fill-on': 'color-mix(in srgb, var(--accent) 26%, transparent)', 'body-ring-on': 'inset 0 0 0 2px var(--accent), inset 4px 0 0 var(--accent)',
  body: '"Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',
  'display-weight': '600', 'display-stretch': 'condensed', 'display-case': 'revert', 'display-tracking': 'revert',
} as const;
export type ThemeColor = keyof typeof THEME_COLORS;
export type ThemeKey = ThemeColor | keyof typeof THEME_KNOBS;
/** Today's value of every hook: the whole contract between Future and a theme. */
export const THEME_DEFAULTS: Readonly<Record<ThemeKey, string>> = { ...THEME_COLORS, ...THEME_KNOBS };

/**
 * A value a theme may change. A theme is one style on the document that sets `--fut-t-<name>` on :root;
 * custom properties inherit into every shadow root (and `all: initial` does not reset them), so the
 * windows, the planet menu and the inbox all follow it at once. Without a theme the value after the comma
 * is today's look, unchanged. It needs no token in scope, so it works in any stylesheet.
 * Resource, queue and age colours are never themed (DESIGN.md, Product Truth Rule).
 */
export const themed = (name: ThemeKey): string => `var(--fut-t-${name}, ${THEME_DEFAULTS[name]})`;
/** A corner of `px`, as round as the theme wants it. */
export function round(px: number): string { return `calc(${px}px * var(--fut-t-round, 1))`; }
/** The `font` of the display face at a size («14px», «14px/18px»), with the theme's weight and width. */
export function display(size: string): string { return `var(--fut-t-display-weight, 600) var(--fut-t-display-stretch, condensed) ${size} var(--display)`; }
/** A theme colour at `pct`% opacity (rgba of the same colour, computed identically). */
export const tint = (name: ThemeColor, pct: number): string => `color-mix(in srgb, ${themed(name)} ${pct}%, transparent)`;
/** `--name: <themed value>;` for each name. */
const tokens = (...names: ThemeKey[]): string => names.map((k) => `--${k}: ${themed(k)};`).join(' ');

/** Resource colours, the same in the planet menu, the windows and the inbox; energy as the game's own yellow. */
export const RES_COLORS = { metal: '#B8C2CC', crystal: '#7FB8FF', deuterium: '#4FE0B0', darkMatter: '#B58CDB', food: '#D6A8C8', energy: '#F5D547' };

/** Age of a reading (galaxy, targets, planets, server response): fixed, like the resources. */
export const AGE_COLORS = { fresh: '#38C56E', warm: '#E3BB28', old: '#EF7676' };

/** One colour per player mark, the same on every page (chosen by meaning, not by theme). */
export const FLAG_COLORS = { watch: '#4FD1E8', target: '#FF7A7A', danger: '#F5B547', friend: '#7FB8FF', ptre: '#3FC9A0', ostats: '#E5975C' } as const;

/** Where a day's gain comes from (journal card): none of them a resource's colour, the two are read side by side. */
export const SOURCE_COLORS = { expedition: RES_COLORS.darkMatter, raid: FLAG_COLORS.ostats, orion: FLAG_COLORS.watch } as const;

/** Species chips on the Dashboard, one colour each (Nicola: humans green, Rock'tal orange, Mecha blue, Kaelesh violet). */
export const SPECIES_COLORS = ['#7ED48C', '#F2A15C', '#7DB0F2', '#BB9EF2'] as const;

/** Expedition outcomes, shared by the inbox chips, the journal and Orion (fixed by meaning). */
/**
 * Expedition outcomes, coloured by what they mean (Nicola, 2026-12-22: read at a glance): what is gained in cool
 * colours (resources, dark matter, ships, items, the trader), what is lost in the red family from the mildest to
 * the worst (late, pirates, aliens, black hole), nothing in grey. No pawn yellow: that is the selection's alone.
 */
export const OUTCOME_COLORS: Record<string, string> & { unknown: string } = {
  resource: '#4FD1E8', darkmatter: '#B58CDB', ship: '#4FE0B0', nothing: '#8A9BB0', trader: '#A8C060', item: '#E6D3A0', blackhole: '#A33A4A',
  early: '#7FA7FF', late: '#C98B95', pirate: '#F0855A', alien: '#E0566E', artefact: '#D4A93A', lifeform: '#E07BC8', unknown: '#5B6B80',
};
/** Expedition size as game rarity, by size index (0 huge, 1 big, 2 normal): epic purple, rare blue, common grey. */
export const RARITY_COLORS = ['#B57BFF', '#4AA3FF', '#8A9BB0'] as const;
/** Chart series: Orion's gains and losses, the journal's ships beside the resources. */
export const CHART_COLORS = { up: '#3987E5', down: '#E66767', ships: '#2E9E7E' } as const;
/** Where a gain came from, in the journal's bars and columns: the resources' own colours, and the ships'. */
export const MIX_COLORS = { metal: 'var(--m)', crystal: 'var(--c)', deuterium: 'var(--d)', ships: CHART_COLORS.ships } as const;

/** One colour per score category (player card, side panel of targets), and the fleet's own figure. */
export const SCORE_COLORS = { total: '#F5B547', economy: '#7FB8FF', research: '#4FE0B0', lifeform: '#E58CDB', military: '#FF7A7A', ships: '#C9D4E2' } as const;

/** Highlight colours the player picks for the spy table's thresholds (Settings › Mail), bright enough on the dark rows. */
export const HIGHLIGHT_COLORS = { yellow: '#E8C547', orange: '#F0973F', red: '#EF6B5E', green: '#4FC77A', blue: '#4AA3FF', purple: '#B57BFF' } as const;

/** State colours, one value each everywhere: the player's yellow pawn = chosen / you are here, green = fine (not the deuterium green), orange = look at it, red = missing or lost. */
export const STATE_COLORS = { accent: themed('accent'), ok: themed('ok'), warn: themed('warn'), bad: themed('bad') };

/** One colour per kind of fleet action, the same on the fleet page and the touch bar (Nicola): blue the
 *  expedition as the game, violet the fleetsave (a colour the game does not use), green Accentra. */
// Trasporto and Schieramento in the game's own colours (its mission buttons on fleet page 2: olive green and
// sea green, a shade lighter to read on the dark tiles); Ultima in orange (Nicola, 2026-11-29).
export const MISSION_TONES = { collect: '#6CC04A', expedition: '#4AA3FF', fleetsave: '#A77BFF', transport: '#9DB85A', deploy: '#3CB38C', last: '#F0973F' };
/** A colour per game mission (`data-mission-type`), for the player's own fleets in the event list and on the movement
 * page (modules/movement). Future's own for transport, deploy and expedition; the others as the game's mission icons
 * (red attack, green recycle, pink Orion); no yellow, the selection's colour. */
export const GAME_MISSION_TONES: Record<number, string> = {
  1: '#EF5F5F', 2: '#EF5F5F', 3: MISSION_TONES.transport, 4: MISSION_TONES.deploy, 5: '#E08A4A', 6: '#C3A8F5',
  7: '#5AE8EA', 8: '#3FCF6E', 9: '#FF6A4D', 10: '#97B0C3', 14: '#E86FC0', 15: MISSION_TONES.expedition, 16: MISSION_TONES.fleetsave, 17: '#7EACB5', 18: '#7EACB5',
};
/** The three kinds of change in the inbox's «Future» tab (modules/news): green what is new, blue what got better,
 * violet what was fixed (orange would read as a warning). */
export const NEWS_TONES = { new: STATE_COLORS.ok, better: MISSION_TONES.expedition, fix: MISSION_TONES.fleetsave };
/** The game's own look of a message still to read (its `.msg_new`): ground and mark. */
export const GAME_UNREAD = { ground: '#22313b', mark: '#23d2b7' };
/** `--tone` for each kind, on the elements `sel(kind)` picks. */
export const toneRules = (sel: (kind: keyof typeof MISSION_TONES) => string): string =>
  (Object.keys(MISSION_TONES) as (keyof typeof MISSION_TONES)[]).map((k) => `${sel(k)} { --tone: ${MISSION_TONES[k]}; }`).join('\n');

/**
 * The tokens of what Future draws inside the game's own pages (inbox, fleet bar, Orion): the game's
 * Verdana 11px world, text at 4.5:1 or more on the game's dark panels. Each surface adds its own
 * --line and extras; these names and values are shared.
 */
export const PAGE_TOKENS = `--hi: #F1F4F7; --txt: #C9D2DC; --mute: #A3AFBD; --dim: #8592A1;
  --accent: ${STATE_COLORS.accent}; --ok: ${STATE_COLORS.ok}; --warn: ${STATE_COLORS.warn}; --neg: ${STATE_COLORS.bad};`;

/**
 * The player's board (DESIGN: «Plancia del giocatore»): a dark printed board on a darker ground, a board-blue
 * band for heads and tab strips, warm print ink, the yellow pawn for what is chosen. Zones are fields of
 * colour, never bordered boxes.
 * Text greys from bright to quiet: --text, --text-2, --label, --muted, --quiet (every one 4.5:1 or more on --raised).
 * Age of a reading (galaxy, targets, planets): --fresh, --warm, --old.
 * Queue kinds use the game's own queue colours (--q-*), so they read as they do in OGame.
 */
const SURFACE_TOKENS = tokens('bg', 'surface', 'raised', 'band', 'band-2');
const LINE_TOKENS = tokens('line', 'line-soft', 'faint');
/** Hairline a step stronger, for tooltips and badges that sit on a tile. */
const STRONG_LINE = tokens('line-strong', 'line-hover', 'accent-line', 'hover');
const TEXT_TOKENS = `${tokens('text', 'text-2', 'label', 'muted', 'quiet', 'on-band')}
  ${tokens('accent-hi', 'on-accent', 'link')}
  --q-building: #FF8200; --q-research: #32FB2F; --q-ship: #FFEB00; --q-lfbuilding: #FF79BD; --q-lfresearch: #42AFFF;
  --m: ${RES_COLORS.metal}; --c: ${RES_COLORS.crystal}; --d: ${RES_COLORS.deuterium}; --dm: ${RES_COLORS.darkMatter};
  --fresh: ${AGE_COLORS.fresh}; --warm: ${AGE_COLORS.warm}; --old: ${AGE_COLORS.old};
  --accent: ${STATE_COLORS.accent}; ${tokens('accent-soft')} --warn: ${STATE_COLORS.warn}; --ok: ${STATE_COLORS.ok}; --bad: ${STATE_COLORS.bad};
  --ease-out: cubic-bezier(0.23, 1, 0.32, 1);
  ${tokens('display', 'heading', 'body')}`;
/** Every window token, for surfaces outside the windows that speak the same language (planet menu, galaxy, side bar). */
export const WINDOW_TOKENS = `${SURFACE_TOKENS} ${LINE_TOKENS} ${STRONG_LINE}
  ${TEXT_TOKENS}`;
/** The same without the hairline tokens, for surfaces that keep their own --line (inbox, fleet bar, Orion). */
export const WINDOW_TOKENS_NO_LINES = `${SURFACE_TOKENS} ${STRONG_LINE}
  ${TEXT_TOKENS}`;

export const WINDOW_SHEET = `
:host {
  all: initial;
  ${WINDOW_TOKENS}
  --mono: var(--display);
  --panel-w: 860px;
}
* { box-sizing: border-box; }
.backdrop {
  position: fixed; inset: 0; z-index: 1000001; display: flex; justify-content: center; align-items: flex-start;
  padding: 40px 16px; background: ${themed('scrim')}; backdrop-filter: ${themed('scrim-blur')}; overflow-y: auto;
  font: 13px/1.4 var(--body); color: var(--text-2);
  /* Chrome on Android enlarges long paragraphs on its own (text autosizing): the window keeps one scale. */
  -webkit-text-size-adjust: 100%; text-size-adjust: 100%;
  /* Firefox for Android (Nicola's phone) inflates text with its own switch. */
  -moz-text-size-adjust: none;
}
/* Fitted to a phone's screen (core/viewport): edge to edge, the head and tabs always in reach. */
@media (pointer: coarse) {
  .backdrop[style*="scale"] { padding: 0; align-items: flex-start; overscroll-behavior: contain; }
  .backdrop[style*="scale"] .panel { width: 100%; min-height: 100%; border-radius: 0; overflow: visible; }
  .backdrop[style*="scale"] .head { position: sticky; top: 0; z-index: 5; }
  /* The head stays on screen: squeezed beside the buttons its line ran to six rows. The title keeps the
     buttons' line and the line goes under them, across the whole width (before the settings' search). */
  .backdrop[style*="scale"] .head { flex-wrap: wrap; row-gap: 2px; }
  .backdrop[style*="scale"] .head .titles { display: contents; }
  .backdrop[style*="scale"] .head h2 { flex: 1 1 0; min-width: 0; }
  .backdrop[style*="scale"] .head .sub { order: 4; flex: 1 0 100%; margin: 0; }
  .backdrop[style*="scale"] .tabs { flex: none; flex-wrap: nowrap; overflow-x: auto; scrollbar-width: none; }
  .backdrop[style*="scale"] .tab { flex: none; height: 40px; }
  .backdrop[style*="scale"] .close { width: 44px; height: 44px; }
}
/* The board: one printed sheet, its head and tab strip on the board-blue band, the zones below as fields of colour. */
.panel {
  width: min(var(--panel-w), 100%); display: flex; flex-direction: column; gap: 10px; padding: 0 0 14px;
  outline: ${themed('panel-outline')}; outline-offset: -1px;
  border-radius: ${round(6)}; background: ${themed('panel-fill')}; backdrop-filter: ${themed('panel-blur')}; box-shadow: ${themed('shadow-panel')}; overflow: hidden;
  animation: fut-panel-in 200ms var(--ease-out);
  /* Narrow layouts follow the window's own width (@container), not the page's: on a phone the page is
     980px wide while the window fitted to the screen is about 400. */
  container-type: inline-size;
}
.panel > :not(.head):not(.tabs) { margin-left: 14px; margin-right: 14px; }
/* Opening: the window settles in from just below, the page dims behind it. Closing is instant. */
.backdrop { animation: fut-fade-in 160ms var(--ease-out); }
@keyframes fut-panel-in { from { opacity: 0; transform: translateY(6px) scale(0.985); } }
@keyframes fut-fade-in { from { opacity: 0; } }
@media (prefers-reduced-motion: reduce) { .panel { animation-name: fut-fade-in; } }
/* A window redrawn in place (a tab, a choice) does not open again. */
.backdrop.again, .backdrop.again .panel { animation: none; }
.head { display: flex; align-items: center; gap: 12px; min-height: 48px; padding: 8px 10px 8px 18px; background: ${themed('band-fill')}; }
.head + .tabs { margin-top: -10px; }
.titles { flex: 1; display: flex; align-items: baseline; flex-wrap: wrap; gap: 2px 14px; min-width: 0; }
h2 { margin: 0; font: var(--fut-t-display-weight, 600) var(--fut-t-display-stretch, condensed) 19px/1.2 var(--heading); color: var(--text); }
h3 { margin: 0 0 8px; font: var(--fut-t-display-weight, 600) var(--fut-t-display-stretch, condensed) 15px/1.2 var(--heading); color: var(--text); }
h4 { margin: 12px 0 4px; font: var(--fut-t-display-weight, 600) var(--fut-t-display-stretch, condensed) 13px/1.2 var(--heading); color: var(--text-2); }
/* Display lettering a theme may set (capitals, tracking); revert keeps today's look. */
h2, h3, h4, .tab, .act { text-transform: ${themed('display-case')}; letter-spacing: ${themed('display-tracking')}; }
h2, h3, h4, .kpi .value { text-shadow: ${themed('heading-glow')}; }
h3::before { content: ${themed('heading-mark')}; color: var(--accent); }
.sub { color: var(--on-band); font-size: 12px; }
.close {
  flex: none; width: 30px; height: 30px; padding: 0; display: inline-flex; align-items: center; justify-content: center;
  border-radius: ${round(4)}; border: 0; background: none; color: var(--on-band); line-height: 1; cursor: pointer;
}
@media ${MOUSE} { .close:hover { background: var(--band-2); color: var(--text); } }
/* The «?» beside the close button: this window's guide (core/tour). */
.head .help + .close { margin-left: -8px; }
.mono { font-family: var(--mono); }
.m { color: var(--m); } .c { color: var(--c); } .d { color: var(--d); } .dm { color: var(--dm); }
.neg { color: var(--bad); } .pos { color: var(--ok); }

/* Tabs: printed tabs on the band; the one in use is cut from the board itself, its top edge in pawn yellow. */
.tabs { display: flex; flex-wrap: wrap; gap: ${themed('tab-gap')}; padding: ${themed('tabs-pad')}; background: ${themed('band-fill')}; }
.tab { flex: 0 1 auto; height: 34px; padding: 0 16px; border: 0; border-radius: ${themed('tab-radius')}; background: ${themed('tab-fill')}; color: var(--on-band); font: var(--fut-t-display-weight, 600) var(--fut-t-display-stretch, condensed) 13px var(--heading); cursor: pointer; }
.tab:hover { color: var(--text); background: ${themed('band-hover')}; }
.tab[aria-pressed="true"] { background: ${themed('tab-fill-on')}; color: var(--text); box-shadow: inset 0 ${themed('tab-mark')} 0 var(--accent), ${themed('tab-shadow-on')}; }

/* Key numbers: each one printed once, label above, figure in the board's display face. */
.kpis { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 2px; }
.kpi { display: flex; flex-direction: column; gap: 2px; padding: 8px 12px 9px; min-width: 0; background: ${themed('zone-fill')}; }
.kpi .label { color: var(--label); font-size: 12px; }
.kpi .value { font: ${display('19px/22px')}; color: var(--text); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.kpi .note { color: var(--muted); font-size: 12px; }
.kpi.accent .value { color: var(--text); }
.kpi.warn .value { color: var(--warn); }

/* Zones: fields of colour on the board, never bordered boxes. */
.card { padding: 12px 14px; background: ${themed('zone-fill')}; min-width: 0; }
/* On/off switch: a track with a knob, lit and to the right when on (a checked input before it, or aria-checked on its button). */
.sw-track { position: relative; flex: none; width: 30px; height: 16px; border-radius: ${round(8)}; background: var(--faint); transition: background-color 120ms ease-out; }
.sw-track::after { content: ""; position: absolute; top: 2px; left: 2px; width: 12px; height: 12px; border-radius: 50%; background: var(--text-2); transition: transform 120ms ease-out; }
[aria-checked="true"] > .sw-track { background: var(--accent); }
[aria-checked="true"] > .sw-track::after { transform: translateX(14px); background: var(--on-accent); }
@media (prefers-reduced-motion: reduce) { .sw-track, .sw-track::after { transition: none; } }
.hint { margin: 6px 0 0; color: var(--muted); font-size: 12px; }
.empty { margin: 0; padding: 16px; text-align: center; color: var(--muted); background: ${themed('zone-fill')}; }
/* Theme hooks for zones (DESIGN.md): square and unoutlined unless a theme says otherwise. */
.card, .kpi, .empty { border-radius: ${themed('zone-radius')}; outline: ${themed('zone-outline')}; outline-offset: -1px; box-shadow: ${themed('zone-shadow')}; }

/* Buttons as printed marks: the one action filled in pawn yellow, the rest a 1px outline; pressed fills, disabled is struck. */
.act { height: 26px; padding: 0 12px; border: 1px solid var(--accent); border-radius: ${round(4)}; background: ${themed('act-fill')}; color: ${themed('act-text')}; box-shadow: ${themed('act-shadow')}; font: var(--fut-t-display-weight, 600) var(--fut-t-display-stretch, condensed) 12px var(--heading); cursor: pointer; }
.act:hover { background: ${themed('act-fill-hover')}; border-color: var(--accent-hi); }
.act.ghost { border-color: var(--line-strong); background: none; color: var(--text-2); font-weight: 500; }
@media ${MOUSE} { .act.ghost:hover { border-color: var(--line-hover); color: var(--text); } }
@media ${MOUSE} { .act.danger, .act.ghost.danger:hover { border-color: var(--bad); background: none; color: var(--bad); } }
.act:disabled { border-color: var(--line); background: none; color: var(--quiet); text-decoration: line-through; cursor: default; }
/* Press feedback: anything pressable gives a little under the pointer. */
.act, .tab, .close, .seg button { transition: transform 140ms var(--ease-out); }
.act:active, .tab:active, .close:active, .seg button:active { transform: scale(0.97); }
@media (prefers-reduced-motion: reduce) { .act:active, .tab:active, .close:active, .seg button:active { transform: none; } }
/* A checkbox drawn as the switch: the input stays for keyboard and screen readers, the track shows. */

/* Planet / moon picker (core/body-picker.ts): the chosen body on a button, a list with each planet and its moon beside it. */
.bpick { position: relative; display: inline-block; }
.bpick-btn { display: inline-flex; align-items: center; gap: 8px; height: 30px; min-width: 220px; padding: 0 8px 0 10px; border: 1px solid var(--line-strong); border-radius: ${round(4)}; background: var(--surface); color: var(--text); font: 13px var(--body); cursor: pointer; }
.bpick-btn b { font-weight: 600; }
.bpick-btn b.none { font-weight: 400; color: var(--muted); }
.bpick-btn small { margin-left: auto; color: var(--muted); font: var(--fut-t-display-stretch, condensed) 12px var(--display); }
@media ${MOUSE} { .bpick-btn:hover, .bpick-btn[aria-expanded="true"] { border-color: var(--line-hover); } }
.bmenu { position: absolute; z-index: 5; top: 34px; right: 0; min-width: 260px; max-height: 320px; overflow-y: auto; overscroll-behavior: contain; display: grid; grid-template-columns: minmax(0, 1fr) 40px; gap: 2px; padding: 4px; border-radius: ${round(4)}; background: var(--bg); box-shadow: 0 10px 30px rgba(0,0,0,0.6); }
.bmenu[hidden] { display: none; }
.bmenu.left { left: 0; right: auto; }
.bmenu button { display: flex; align-items: center; gap: 8px; min-height: 30px; padding: 0 8px; border: 0; border-radius: ${round(3)}; background: var(--surface); color: var(--text-2); font: 13px var(--body); text-align: left; white-space: nowrap; cursor: pointer; }
.bmenu button.clear { grid-column: 1 / -1; color: var(--muted); }
.bmenu button small { margin-left: auto; color: var(--muted); font: var(--fut-t-display-stretch, condensed) 12px var(--display); }
.bmenu button.moon { justify-content: center; padding: 0; color: var(--muted); }
@media ${MOUSE} { .bmenu button:hover { background: var(--hover); color: var(--text); } }
.bmenu button.on { box-shadow: inset 0 0 0 1px var(--accent); color: var(--text); }
.bmenu button.moon.on { color: var(--accent); }
.bmenu button:disabled { background: none; color: var(--faint); cursor: default; }

/* Browser surfaces. */
/* Number fields without the browser's spin arrows (the keyboard's up / down still step). */
input[type="number"] { appearance: textfield; -moz-appearance: textfield; }
input[type="number"]::-webkit-inner-spin-button, input[type="number"]::-webkit-outer-spin-button { -webkit-appearance: none; margin: 0; }
button:focus-visible, a:focus-visible, input:focus-visible, select:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
.backdrop { scrollbar-color: var(--line-strong) var(--raised); scrollbar-width: thin; }
/* A wide table's sideways bar is the only way across it: full size and a thumb that shows. */
.scroll, .table-wrap { scrollbar-color: var(--muted) var(--raised); }
::selection { background: ${themed('selection')}; color: var(--text); }
.num, td, .value, .kpi-line, .roi, .prod-val, .cost, .scale, .hours, .facts { font-variant-numeric: tabular-nums; }
`;

/** Figures in the board's display face (DESIGN.md, Printed Once Rule). */
export const figure = (size: number, line: number) => `var(--fut-t-display-weight, 600) var(--fut-t-display-stretch, condensed) ${size}px/${line}px ${themed('display')}`;
