/**
 * Settings window: every Future preference in one place, in sections (planet menu, inbox and
 * spy table, fleet, keys and touch bar, data). The gear in the toolbar opens it. Each choice applies at once and is saved
 * locally; nothing here reaches the server.
 */
import { el as make } from '../../core/dom';
import { REMIND_DESKTOP_KEY } from '../../engines/reminders';
import { bodyPicker, type PickBody } from '../../core/body-picker';
import { icon } from '../../core/icons';
import { detectLocale } from '../../core/i18n';
import type { Store } from '../../core/storage';
import { clearErrors, errorsReport, loggedErrors, loggedVersion } from '../../core/errors';
import { HIGHLIGHT_COLORS, WINDOW_SHEET, round, MOUSE } from '../../core/sheet';
import { THEME_IDS, themeSample, type ThemeId } from '../../themes';
import { SIM_KEY, SIM_TOOLS, simTool, type SimTool } from '../../engines/sim-links';
import { SHORT_EXPEDITIONS_KEY } from '../movement/lists';
import { ORION_LOOK_KEY, type OrionLook } from '../orion';
import { BATTLE_SHIPS, simShips, WAVES_SKIP_KEY } from '../orion/waves';
import { shipIcon, shipName as nameOfShip } from '../../data/ship-icons';
import { EXP_STYLE_KEY, FOLD_KEY, type ExpStyle } from '../messages';
import { SPY_SEND_KEY, SPY_SHARED_KEY, type SendTo } from '../messages/spy-table';
import { normalCode, OSYNC_CODE_MESSAGE, OSYNC_GALAXY_LAST, OSYNC_GALAXY_OK, type OsyncGalaxyLast, OSYNC_LAST_KEY, OSYNC_ORIGIN, OSYNC_TARGETS_LAST_KEY, type OsyncLast, type OsyncTargetsLast } from '../../data/ostats-sync';
import { highlights, HL_COLORS, HL_MAX, HL_METRICS, SPY_HIGHLIGHT_KEY, type HlMetric, type Tier } from '../messages/spy-highlight';
import { CARD_MODES, CARD_PARTS, type CardPart, isOn, MENU_FLAGS, MENU_SIZES, SUMMARY_VIEWS, type MenuSettings, type MenuSize } from '../planet-menu/prefs';
import { CARD_CSS, TOTALS_CSS } from '../planet-menu/style';
import { DOCK_CSS, DOCK_JOURNAL_KEY, DOCK_JOURNAL_ON_KEY, DOCK_SHOWS, DOCK_TARGETS, DOCK_TARGETS_KEY, dockJournal, dockTargets, shownPart, type DockJournal, type DockShow } from '../dock';
import { SOURCES, type Source } from '../../engines/expeditions';
import { CARGO_SHIPS, EXPEDITION_FILLERS, EXPEDITION_MAX_KEY, EXPEDITION_SHIPS, expeditionShare, type ExpeditionMaxSeen, LOAD_ORDERS, nearestSpeed, parseAmount, SETTINGS_KEY as FLEET_SETTINGS_KEY, settingsFrom, speedSteps, validOrder, type FleetSettings } from '../../engines/fleet';
import { formatUnits } from '../../core/format';
import { BIG_DEBRIS, BIG_DEBRIS_KEY } from '../marks/side';
import { halfSpeedSteps, SHIPS_INFO_KEY, type ShipsInfo } from '../../data/fleet-dispatcher';
import { iconSvg, type IconName as FleetIcon } from '../fleet/icons';
import { bodyRulesPanel, RULES_CSS, type FleetBody } from '../fleet';
import { ACTIONS, assignKey, glyph, keyLabel, keymap, resetKeys, TOUCH_KEY, usableKey, type TouchMode } from '../shortcuts';
import { followViewport } from '../../core/viewport';
import { helpButton } from '../../core/tour';
import type { ResetKind } from '../../engines/reset';
import type { SyncPhases } from '../../data/device-sync';
import { newerVersion } from '../../data/news';
import { SCRIPT_URL } from '../../data/updates';
import { DATA_PARTS, PARTS, SETTING_PARTS, type Off, type Part } from '../../engines/sync-plan';
import { AUTO_KEY as PTRE_AUTO_KEY, LAST_KEY as PTRE_LAST_KEY, type PtreLast, ERRORS_KEY as PTRE_ERRORS_KEY, normalTeamKey, TEAM_KEY as PTRE_TEAM_KEY, type PtreError } from '../../data/ptre';

export const SETTINGS_ID = 'fut-settings-window';
const TAB_KEY = 'settings.tab';
export type Section = 'menu' | 'mail' | 'journal' | 'galaxy' | 'fleet' | 'fleetsave' | 'expedition' | 'bodies' | 'keys' | 'look' | 'data' | 'team' | 'sync' | 'guide';
/** PTRE and OStats Sync share the «Team» tab (Nicola, 2026-12-05: fewer tabs); a tab saved before still opens it. */
/** The sidebar: five areas and their sections (Nicola, 2026-12-08: main sections and secondary ones). */
const AREAS: [string, Section[]][] = [
  ['planets', ['menu', 'look']],
  ['fleet', ['fleet', 'expedition', 'fleetsave', 'bodies']],
  ['mail', ['mail', 'journal', 'galaxy']],
  ['commands', ['keys', 'guide']],
  ['account', ['team', 'sync', 'data']],
];
const SECTIONS = AREAS.flatMap(([, list]) => list);
/** Lower case, accents off: «velocita» finds «Velocità». */
const fold = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
/** Does `text` hold every word of `query`, in any order, accents and case aside? */
export function matches(text: string, query: string): boolean {
  const hay = fold(text);
  return fold(query).split(/\s+/).filter(Boolean).every((w) => hay.includes(w));
}
const OLD_TABS: Record<string, Section> = { ptre: 'team', ostats: 'team' };

/** How a device sync went (data/device-sync SyncOutcome). */
export interface SyncResult {
  ok: boolean;
  sent: number;
  got: number;
  error?: string;
}

export interface SettingsOptions {
  doc: Document;
  store: Store;
  t: (key: string, vars?: Record<string, string | number>) => string;
  menu: {
    /** Read again after a reset or an import: what was in use before is not written back. */
    readonly settings: MenuSettings;
    onChange: (next: MenuSettings) => void;
  };
  /** Backup and OGLight import; the import returns how many values or a message. */
  backup?: {
    onExport: () => number;
    onImport: (text: string) => number | string;
    /** Another device's statistics (journal, history, Orion) joined in from its backup, record by record. */
    onImportStats?: (text: string) => number;
  };
  /** The version published on Greasy Fork, asked at the player's click; without it (the extension) the store updates Future. */
  published?: () => Promise<string>;
  /** Forgets this universe's settings or statistics; returns the message to show. */
  reset?: (kind: ResetKind) => string;
  /** Facts shown at the bottom of the data section (colonies, last sync). */
  notes?: string[];
  /** Called after a choice about the journal card under the game menu, so it redraws. */
  onDockChange?: () => void;
  /** Future's card of one of the player's planets, with these parts (planet-menu cardPreview). */
  cardPreview?: (parts: CardPart[]) => HTMLElement | null;
  /** The journal card drawn in each of its forms with the player's own day (dock/journalPreview). */
  dockPreviews?: () => ((show: DockShow) => HTMLElement) | null;
  /** Called after Orion's graphics are switched on or off. */
  onOrionChange?: () => void;
  /** Called after an inbox choice, so the open inbox redraws. */
  onMailChange?: () => void;
  /** The fleet lists (event list, fleets in flight) changed their look. */
  onListsChange?: () => void;
  /** The player's planets and moons, for the fleet favourites. */
  bodies?: PickBody[];
  /** Called after a fleet or key choice, so the fleet bar and the touch bar redraw. */
  onFleetChange?: () => void;
  /** Section to open on, instead of the last one used. */
  section?: Section;
  /** Rules of the planets and moons (reserves and jump gate; fleetsave); without it those two tabs are not shown.
   *  bodyId: the body to open on when the window opens on one of them (the fleet page's Regole or Fleetsave). */
  rules?: { bodies: FleetBody[]; bodyId?: number | null; locale: string };
  /** The Guide tab: first steps and every guide (modules/guide); without it the tab is not shown. */
  guide?: (redraw: () => void) => HTMLElement[];
  /** The «?» in the head: this window's own guide. */
  onHelp?: (section: Section) => void;
  /** OStats Sync (data/ostats-sync): connect this game account to the player's OStats account; without it no tab. */
  ostats?: {
    /** Not in the browser extension (no cross-site request there). */
    available: boolean;
    connected: () => boolean;
    connectUrl: string;
    connect: (code: string) => Promise<{ ok: boolean; message: string }>;
    disconnect: () => Promise<void>;
  };
  /** Sync between the player's devices (data/device-sync); without it no section. */
  sync?: {
    state: () => { code: string; ok?: number; error?: string; sent?: number; got?: number; took?: number; net?: number; bytes?: number; phases?: SyncPhases; boot?: { ms: number; longest: number; n: number } } | null;
    /** Sync on with a new code; `picked`: the accounts that travel, for every device. */
    start: (picked: string[]) => Promise<SyncResult>;
    /** The accounts Future keeps data of here, the open one first (data/device-sync describeAccounts). */
    accounts: () => { id: string; name: string; records: number; last: number; open: boolean; synced: boolean }[];
    /** An account in or out of the sync, for every device. */
    choose: (id: string, on: boolean) => void;
    /** What this device keeps out of the sync, and one of those parts on or off here (engines/sync-plan PARTS). */
    off?: () => Off;
    choosePart?: (part: Part, on: boolean) => void;
    /** Everything of an account deleted on this device (it stops syncing; the other devices keep theirs); how many keys. */
    forget: (id: string) => number;
    join: (code: string) => Promise<SyncResult>;
    now: () => Promise<SyncResult>;
    leave: (wipe: boolean) => Promise<boolean>;
    /** When a sync last deleted something here because another device did (0: nothing kept), and putting it back. */
    removed?: () => number;
    restore?: () => number;
  };
  /** The look of all of Future (src/themes): the one in use and what to do on a pick; without it the tab is not shown. */
  theme?: { current: ThemeId; onPick: (id: ThemeId) => void };
}

const CSS = `
:host { --panel-w: 880px; }
/* The window keeps one height: the sidebar and the page scroll each on their own, the head with the search stays. */
.panel { height: min(760px, calc(100vh - 80px)); gap: 0; padding: 0; }
@media (pointer: coarse) { .backdrop[style*="scale"] .panel { height: 100%; min-height: 0; } }
.panel > .shell:not(.head):not(.tabs) { flex: 1; min-height: 0; margin: 0; display: grid; grid-template-columns: 200px minmax(0, 1fr); }
.search { flex: 0 1 220px; min-width: 0; height: 30px; padding: 0 10px; border: 1px solid var(--line); border-radius: ${round(6)}; background: var(--bg); color: var(--text); font: 13px var(--body); }
.search::placeholder { color: var(--muted); }
.search:focus-visible { outline: 2px solid var(--accent); outline-offset: 1px; }
/* Sidebar: the areas as quiet labels, their sections below; the one open printed on the accent's soft tint. */
.nav { display: flex; flex-direction: column; gap: 1px; overflow-y: auto; padding: 4px 8px 16px; border-right: 1px solid var(--line); scrollbar-width: thin; }
/* Areas as small capitals under a hairline, sections as a branch under theirs (Nicola, 2026-12-08: area titles
   and the sections below an item, both small and grey, looked alike). */
.area { margin: 14px 10px 4px; color: var(--label); font: var(--fut-t-display-weight, 600) var(--fut-t-display-stretch, condensed) 11px var(--heading);
  letter-spacing: 0.08em; text-transform: uppercase; }
.area ~ .area { margin-top: 10px; padding-top: 12px; border-top: 1px solid var(--line-soft); }
.item, .subitem { display: flex; align-items: center; flex: none; width: 100%; min-height: 32px; padding: 0 10px; border: 0; border-radius: ${round(5)}; background: none;
  color: var(--text-2); font: 13px var(--body); text-align: left; cursor: pointer; transition: transform 140ms var(--ease-out); }
.subitem { min-height: 26px; padding-left: 11px; color: var(--muted); font-size: 12px; }
.item[aria-current="page"] { background: var(--accent-soft); color: var(--text); font-weight: 700; }
.subs { display: flex; flex-direction: column; margin: 2px 0 6px 18px; padding-left: 1px; border-left: 1px solid var(--line-strong); }
@media ${MOUSE} {
  .item:hover, .subitem:hover { background: var(--hover); color: var(--text); }
  .item[aria-current="page"]:hover { background: var(--accent-soft); }
}
.item:active, .subitem:active, .hit:active, .back:active { transform: scale(0.98); }
@media (prefers-reduced-motion: reduce) { .item:active, .subitem:active, .hit:active, .back:active { transform: none; } }
.item:focus-visible, .subitem:focus-visible, .hit:focus-visible, .back:focus-visible { outline: 2px solid var(--accent); outline-offset: -2px; }
.page { position: relative; display: flex; flex-direction: column; overflow-y: auto; padding: 0 16px 18px; container-type: inline-size; scrollbar-width: thin; }
.pagehead { display: flex; align-items: center; gap: 4px; padding: 14px 0 6px; }
.pagehead h3 { margin: 0; }
.back { display: none; align-items: center; gap: 2px; height: 36px; margin-left: -6px; padding: 0 10px 0 2px; border: 0; border-radius: ${round(5)}; background: none;
  color: var(--accent); font: 13px var(--body); cursor: pointer; transition: transform 140ms var(--ease-out); }
/* Search results: each section's name opens it, its rows that match below, working as in the section. */
.hit { display: flex; align-items: center; gap: 4px; width: fit-content; margin: 14px 0 6px; padding: 2px; border: 0; border-radius: ${round(4)}; background: none;
  color: var(--text); font: 700 12px var(--body); text-align: left; cursor: pointer; transition: transform 140ms var(--ease-out); }
.pagehead + .hit { margin-top: 4px; }
.hit .fut-ico { color: var(--accent); }
.page > .keyrow + .keyrow { margin-top: 6px; }
.empty { margin: 8px 2px; color: var(--muted); font-size: 12px; }
/* A phone: one column, the list of sections or the open page with its «Back»; the search on a line of its own. */
@container (max-width: 640px) {
  .panel > .shell:not(.head):not(.tabs) { grid-template-columns: minmax(0, 1fr); }
  .shell.at-page .nav, .shell:not(.at-page) .page { display: none; }
  .nav { border-right: 0; padding: 0 12px 16px; }
  .item { min-height: 44px; font-size: 14px; }
  .subs { display: none; }
  .back { display: inline-flex; }
  .head { flex-wrap: wrap; }
  .search { order: 5; flex: 1 0 100%; height: 38px; font-size: 15px; }
}
/* Themes: one card each, its sample drawn with that theme's own values (--p-*), the one in use outlined in the page's accent. */
.look .hint { margin: 0 0 10px; }
.themes { display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 10px; }
.theme { display: flex; flex-direction: column; gap: 4px; padding: 8px 8px 10px; border: 1px solid var(--line); border-radius: ${round(7)}; background: var(--raised); color: var(--text-2); font: 12px/1.35 var(--body); text-align: left; cursor: pointer; }
.theme { transition: transform 140ms var(--ease-out); }
.theme:active { transform: scale(0.98); }
@media (prefers-reduced-motion: reduce) { .theme:active { transform: none; } }
@media (hover: hover) { .theme:hover { border-color: var(--line-hover); } }
.theme[aria-pressed="true"] { border-color: var(--accent); box-shadow: inset 0 0 0 1px var(--accent); }
.theme .tn { margin-top: 4px; color: var(--text); font: var(--fut-t-display-weight, 600) var(--fut-t-display-stretch, condensed) 14px var(--heading); }
.theme .td { color: var(--muted); }
.tp { display: flex; flex-direction: column; overflow: hidden; border-radius: var(--p-r-sample); background: var(--p-panel-fill); outline: 1px solid var(--p-line); outline-offset: -1px; }
.tp-band { display: flex; flex-direction: column; background: var(--p-band-fill); }
.tp-head { padding: 6px 8px 4px; color: var(--p-text); font: var(--p-display-weight) var(--p-display-stretch) 13px/1.2 var(--p-heading); text-transform: var(--p-display-case); letter-spacing: var(--p-display-tracking); text-shadow: var(--p-heading-glow); }
.tp-tabs { display: flex; gap: 3px; padding: 2px 8px 0; }
.tp-tabs i { width: 34px; height: 12px; border-radius: var(--p-tab-radius); background: var(--p-tab-fill); }
.tp-tabs i.on { background: var(--p-tab-fill-on); box-shadow: inset 0 var(--p-tab-mark) 0 var(--p-accent), var(--p-tab-shadow-on); }
.tp-zone { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin: 8px; padding: 6px 8px; border-radius: var(--p-zone-radius); background: var(--p-zone-fill); outline: var(--p-zone-outline); outline-offset: -1px; box-shadow: var(--p-zone-shadow); }
.tp-zone b { color: var(--p-text); font: var(--p-display-weight) var(--p-display-stretch) 15px var(--p-display); text-shadow: var(--p-heading-glow); }
.tp-zone b::before { content: var(--p-heading-mark); color: var(--p-accent); font-family: var(--p-heading); }
.tp-act { padding: 2px 10px; border: 1px solid var(--p-accent); border-radius: var(--p-r-mark); background: var(--p-act-fill); box-shadow: var(--p-act-shadow); color: var(--p-act-text); font: var(--p-display-weight) var(--p-display-stretch) 11px var(--p-heading); text-transform: var(--p-display-case); letter-spacing: var(--p-display-tracking); }
.body { display: flex; flex-direction: column; }
/* Rows that follow each other read as one card, split by hairlines. */
.row { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center; gap: 2px 16px; padding: 9px 12px;
  border: 1px solid var(--line); border-top-color: var(--line-soft); margin-top: -1px; background: var(--raised); }
.row:first-child, :not(.row) + .row { margin-top: 0; border-top-color: var(--line); border-radius: ${round(7)} ${round(7)} 0 0; }
.row:last-child, .row:has(+ :not(.row)) { border-radius: 0 0 ${round(7)} ${round(7)}; }
.row:first-child:last-child, .row:first-child:has(+ :not(.row)), :not(.row) + .row:last-child, :not(.row) + .row:has(+ :not(.row)) { border-radius: ${round(7)}; }
.row + :not(.row) { margin-top: 6px; }
.row .name { color: var(--text); font-size: 12px; font-weight: 700; }
.row .desc { grid-column: 1; color: var(--muted); font-size: 11px; line-height: 1.4; }
.row .control { grid-column: 2; grid-row: 1 / span 2; display: inline-flex; }
/* A control taller than name + description (a field with its note under it, chips on two lines): the extra
   height goes under the description, so the two stay together at the top. */
.row { grid-template-rows: auto 1fr; }
.row > .desc { align-self: start; }
/* A field with a small note under it (the value the game works out). */
.row .control:has(.calc) { flex-direction: column; align-items: flex-end; gap: 4px; }
.calc { color: var(--muted); font-size: 12px; }
.row .calc.wide { grid-column: 1 / -1; margin-top: 4px; line-height: 1.5; }
.seg { height: 26px; padding: 0 12px; border: 1px solid var(--line); background: var(--bg); color: var(--muted); font: 12px var(--body); cursor: pointer; white-space: nowrap; }
.seg:first-child { border-radius: ${round(13)} 0 0 ${round(13)}; }
.seg:last-child { border-radius: 0 ${round(13)} ${round(13)} 0; }
.seg + .seg { border-left: 0; }
.seg:only-child { border-radius: ${round(13)}; }
/* A button that does something (Salva, Esporta, Importa) stands on its own: joined segments mean «one of these». */
.seg:not([aria-pressed]) { border-radius: ${round(13)}; }
.control > * + .seg:not([aria-pressed]) { margin-left: 6px; border-left: 1px solid var(--line); }
@media ${MOUSE} { .seg:hover { color: var(--text); } }
/* A link drawn as a button (Ko-fi, Guide tab): it opens a tab, nothing in the game. */
a.seg { display: inline-flex; align-items: center; gap: 6px; text-decoration: none; }
a.seg .fut-ico { color: var(--bad); }
/* A new version is out: the one button here that asks to be pressed. */
.fut-update a.seg { background: var(--accent-soft); border-color: var(--accent); color: var(--text); font-weight: 700; }
.seg[aria-pressed="true"] { background: var(--accent-soft); border-color: var(--accent); color: var(--text); font-weight: 700; }
.seg[aria-pressed="true"] + .seg { border-left: 1px solid var(--line); }
.seg:disabled { opacity: 0.45; cursor: not-allowed; }
/* Pressed: every control gives a little under the finger, at once (no delay on the choice itself). */
.seg, .switch, .keycap, .mini { transition: transform 140ms var(--ease-out); }
.seg:not(:disabled):active, .switch:active, .keycap:not(:disabled):active, .mini:active { transform: scale(0.97); }
@media (prefers-reduced-motion: reduce) { .seg:active, .switch:active, .keycap:active, .mini:active { transform: none; } }
/* Several on at once (the card's parts): separate pills that wrap, not one segmented bar. */
.row .control.chips { flex-wrap: wrap; justify-content: flex-end; gap: 4px; max-width: 330px; }
/* Several at once: each chip on its own, a check on the ones taken (a segmented bar means one of them). */
.chips .seg { display: inline-flex; align-items: center; gap: 4px; border-radius: ${round(13)}; }
.chips .seg + .seg { border-left: 1px solid var(--line); }
.simship { width: 20px; height: 20px; margin-left: -4px; border-radius: ${round(3)}; }
.chips .seg[aria-pressed="false"] .simship { opacity: 0.4; }
.chips .seg[aria-pressed="true"] { border-color: var(--accent); }
/* The second press of a reset: the one that deletes, in the warning colour. */
.seg.confirm { border-color: var(--warn); color: var(--warn); font-weight: 700; }
.row .tiers { grid-column: 1 / -1; display: flex; flex-direction: column; gap: 6px; margin-top: 8px; }
.tier { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; }
.tier .from { min-width: 14px; color: var(--muted); font-size: 11px; }
.field.num { width: 72px; text-align: right; box-shadow: inset 0 -2px 0 var(--hl); }
.swatches { display: inline-flex; }
.swatch { box-sizing: border-box; width: 24px; height: 24px; padding: 3px; border: 2px solid transparent; border-radius: 50%; background: var(--hl) content-box; cursor: pointer;
  transition: transform 120ms cubic-bezier(0.23, 1, 0.32, 1); }
.swatch:active { transform: scale(0.92); }
@media (hover: hover) { .swatch:hover { border-color: var(--muted); } }
.swatch[aria-pressed="true"] { border-color: var(--text); }
.swatch:focus-visible, .tier .mini:focus-visible { outline: 2px solid var(--accent); outline-offset: 1px; }
.tier .mini { display: inline-flex; align-items: center; margin-left: auto; }
.status { min-height: 16px; padding: 0 4px; color: var(--accent); font-size: 11px; }
.notes { padding: 2px 4px; color: var(--muted); font-size: 11px; line-height: 1.5; }
.fut-ptre-intro { margin-bottom: 8px; padding: 0 4px; }
.fut-ptre-intro p, .fut-ptre-errors p { margin: 0 0 6px; }
.fut-ptre-intro a { color: var(--accent); }
.fut-ptre-errors { margin-top: 4px; }
.fut-diag pre { margin: 0; white-space: pre-wrap; overflow-wrap: anywhere; font: 11px/1.4 ui-monospace, monospace; }
.fut-ptre-errors .bad { color: var(--warn); }
.fut-ptre-errors b { display: block; margin-bottom: 4px; color: var(--text); font-size: 12px; }
/* What is folded to keep the tab short: the consent once given, the logs. One click opens it. */
.fut-fold { padding: 2px 4px; color: var(--muted); font-size: 11px; line-height: 1.5; }
.fut-fold > summary { width: fit-content; padding: 2px 0; color: var(--text-2, var(--text)); font-size: 12px; cursor: pointer; }
@media ${MOUSE} { .fut-fold > summary:hover { color: var(--text); } }
.fut-fold > summary:focus-visible { outline: 2px solid var(--accent); outline-offset: 1px; }
.fut-fold[open] > summary { margin-bottom: 4px; }
.fut-fold p { margin: 0 0 6px; }
.fut-fold .bad { color: var(--warn); }
.fut-fold a { color: var(--accent); }
.row + .fut-fold { margin-top: -2px; padding-left: 12px; }
.fut-ptre-key { align-self: center; margin-right: 4px; color: var(--text); font: 12px ui-monospace, Menlo, Consolas, monospace; letter-spacing: 0.04em; }
/* Sync code: the whole code fits in the field, and a tap on the shown one selects all of it. */
input.field.fut-sync-code { width: 250px; font-family: ui-monospace, Menlo, Consolas, monospace; text-transform: uppercase; }
.fut-sync-shown { margin-right: 0; white-space: nowrap; user-select: all; -webkit-user-select: all; }
/* The code and its actions: separate buttons, not a segmented choice; they wrap on a narrow screen. */
.row .control:has(> .fut-sync-shown), .row .control:has(> .fut-sync-code) { flex-wrap: wrap; align-items: center; gap: 6px; }
.row .control:has(> .fut-sync-shown) > .seg, .row .control:has(> .fut-sync-code) > .seg { margin-left: 0; border-left: 1px solid var(--line); border-radius: ${round(13)}; }
.field { height: 26px; width: 190px; padding: 0 8px; border: 1px solid var(--line); border-radius: ${round(6)}; background: var(--bg); color: var(--text); font: 12px var(--body); }
input.field { width: 190px; }
/* The planets' list among these controls: their height, width and corners. */
.row .control .bpick-btn { height: 26px; min-width: 0; width: 190px; box-sizing: border-box; border-color: var(--line); border-radius: ${round(6)}; background: var(--bg); font-size: 12px; }
.row .control .bpick-btn b.none { margin-right: auto; }
.secret { -webkit-text-security: disc; }
@media ${MOUSE} { .field:hover { border-color: var(--line-hover); } }
.group { display: flex; align-items: center; gap: 7px; margin: 12px 0 6px; padding: 0 2px; color: var(--text); font-size: 12px; font-weight: 700; }
.group:first-child { margin-top: 8px; }
.group .gi { display: inline-flex; color: var(--accent); }
.switch { display: inline-flex; align-items: center; height: 28px; padding: 0 2px; border: 0; background: none; cursor: pointer; }
.switch:disabled { opacity: 0.45; cursor: not-allowed; }
.switch:focus-visible { outline: 2px solid var(--accent); outline-offset: 1px; border-radius: ${round(9)}; }
.keygrid { display: grid; grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); gap: 6px; }
.keygrid + .row { margin-top: 12px; }
/* A choice made by looking: each option is a small picture of what it gives. */
.row .control.gallery { grid-column: 1 / -1; grid-row: auto; display: flex; flex-wrap: wrap; gap: 8px; margin-top: 8px; }
.shot { display: flex; flex-direction: column; align-items: center; gap: 6px; padding: 8px; border: 1px solid var(--line); border-radius: ${round(7)}; background: var(--bg); color: var(--muted); font: 12px/1.3 var(--body); cursor: pointer; transition: transform 140ms var(--ease-out); }
.shot .fut-dock-still { min-height: 77px; pointer-events: none; }
.shot[aria-pressed="true"] { border-color: var(--accent); box-shadow: inset 0 0 0 1px var(--accent); color: var(--text); font-weight: 700; }
.shot:disabled { cursor: not-allowed; } .shot:disabled > .fut-dock-still, .shot:disabled > .shot-name { opacity: 0.45; }
.shot-why { max-width: 150px; margin-top: -4px; font-size: 11px; font-weight: 400; }
.shot:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
.shot:not(:disabled):active { transform: scale(0.97); }
@media (prefers-reduced-motion: reduce) { .shot:not(:disabled):active { transform: none; } }
@media ${MOUSE} { .shot:not(:disabled):hover { color: var(--text); border-color: var(--line-hover); } .shot[aria-pressed="true"]:hover { border-color: var(--accent); } }
/* A choice beside what it gives, drawn with the player's own data: the choice on the left, the picture on the right. */
.row.with-pic { grid-template-columns: minmax(0, 1fr) auto; grid-template-rows: auto auto auto 1fr; }
.row.with-pic > .control { grid-column: 1; grid-row: 3; justify-self: start; justify-content: flex-start; margin-top: 8px; }
.row.with-pic > .calc { grid-column: 1; grid-row: 4; align-self: start; margin-top: 8px; font-size: 11px; line-height: 1.4; }
.row.with-pic > .pic { grid-column: 2; grid-row: 1 / span 4; align-self: center; }
.pic .fut-totals { width: 225px; margin: 0; }
.pic .fut-pcard { max-width: 100%; }
.pic .fut-pcard { position: static; zoom: 1; max-height: none; animation: none; box-shadow: none; outline: 1px solid var(--line); outline-offset: -1px; }
.keyrow { display: grid; grid-template-columns: 28px minmax(0, 1fr) auto auto; align-items: center; gap: 10px; padding: 6px 8px 6px 10px;
  border: 1px solid var(--line); border-radius: ${round(7)}; background: var(--raised); }
.keyrow .g, .keyrow .g span { display: inline-flex; color: var(--accent); }
.keyrow .name { color: var(--text); font-size: 12px; }
.keyrow .fixed { display: block; color: var(--muted); font-size: 11px; }
.keycap { min-width: 44px; height: 28px; padding: 0 10px; border: 1px solid var(--line-strong); border-radius: ${round(6)}; background: var(--bg); color: var(--accent);
  font: 700 12px var(--mono); cursor: pointer; }
@media ${MOUSE} { .keycap:hover { border-color: var(--accent); } }
.keycap.none { border-style: dashed; border-color: var(--line); color: var(--muted); font: 11px var(--body); }
.keycap.listening { border-color: var(--warn); color: var(--warn); font: 11px var(--body); }
.keycap:disabled { cursor: default; border-color: var(--line); color: var(--muted); }
.mini { height: 28px; padding: 0 8px; border: 0; border-radius: ${round(6)}; background: none; color: var(--muted); font: 11px var(--body); cursor: pointer; }
@media ${MOUSE} { .mini:hover { background: var(--line); color: var(--text); } }
.mini[hidden] { display: inline-block; visibility: hidden; }
/* Guide tab: a first step already done reads as done, quietly. */
.fut-done { align-items: center; gap: 6px; color: var(--ok); font: var(--fut-t-display-weight, 600) 12px var(--display); }
.fut-step-done .name { color: var(--muted); }
/* Narrow: a choice of several goes under its text; a switch stays on the right, where the thumb finds it. */
@container (max-width: 520px) { .row:not(:has(> .control > .switch)) { grid-template-columns: 1fr; } .row:not(:has(> .control > .switch)) .control { grid-column: 1; grid-row: auto; } .row .control.chips { justify-content: flex-start; max-width: none; } .row .control:has(.calc) { align-items: flex-start; } .row .control { max-width: 100%; } .row .control > .seg { flex: 0 1 auto; min-width: 0; height: auto; min-height: 26px; padding: 2px 8px; line-height: 1.15; white-space: normal; } .fut-sync-shown { flex: 1 0 100%; } input.field.fut-sync-code { flex: 1 1 100%; width: auto; } .row.with-pic > :is(.control, .calc, .pic) { grid-column: 1; grid-row: auto; } .row.with-pic > .pic { justify-self: center; margin-top: 10px; } }
`;

let keyHandler: ((e: KeyboardEvent) => void) | null = null;

export function closeSettings(doc: Document): void {
  doc.getElementById(SETTINGS_ID)?.remove();
  if (keyHandler) doc.removeEventListener('keydown', keyHandler, true);
  keyHandler = null;
}

export function openSettings(o: SettingsOptions): void {
  const { doc, store, t } = o;
  // Numbers and dates in the language the player reads (the page's own lang is the server's: «en» on s808-en).
  const uiLang = detectLocale(doc);
  closeSettings(doc);
  const host = doc.createElement('div');
  host.id = SETTINGS_ID;
  const root = host.attachShadow({ mode: 'open' });
  const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text?: string) => make(doc, tag, cls, text);
  /**
   * A key typed by the player (PTRE team key, OStats code): a text field masked by CSS, never type="password",
   * which password managers take for a login and answer by filling the search with an email (issue 361).
   * No capital, correction or spelling on phones: they would change the key.
   */
  const secretField = (label: string) => {
    const input = el('input', 'field secret');
    input.type = 'text';
    input.autocomplete = 'off';
    input.setAttribute('autocapitalize', 'off');
    input.setAttribute('autocorrect', 'off');
    input.spellcheck = false;
    input.setAttribute('aria-label', label);
    return input;
  };
  const style = el('style');
  style.textContent = WINDOW_SHEET + CSS + (o.rules ? RULES_CSS : '');
  const backdrop = el('div', 'backdrop');
  const panel = el('div', 'panel');
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-modal', 'true');
  panel.setAttribute('aria-label', t('toolbar.settings'));
  backdrop.append(panel);
  backdrop.addEventListener('click', (e) => {
    if (e.target === backdrop) closeSettings(doc);
  });
  root.append(style, backdrop);
  doc.body.append(host);
  // On a phone showing the page zoomed out: the window over the whole screen, at the phone's own size.
  followViewport(doc, backdrop, 'cover');

  const sections = SECTIONS.filter((s) => ((s !== 'bodies' && s !== 'fleetsave') || o.rules) && (s !== 'guide' || o.guide) && (s !== 'look' || o.theme) && (s !== 'sync' || o.sync));
  const saved = store.get<string>(TAB_KEY, 'menu');
  let section = o.section ?? OLD_TABS[saved] ?? (saved as Section);
  if (!sections.includes(section)) section = 'menu';
  // Built once per opening: it keeps which body is open while the rest of the window redraws.
  let rulesPanel: HTMLElement | null = null;
  let savePanel: HTMLElement | null = null;
  let menu = { ...o.menu.settings };
  let status = '';
  /** After a reset or an import: what this window had read before is gone. */
  const readAgain = () => {
    menu = { ...o.menu.settings };
    rulesPanel = savePanel = null;
  };
  /** The clipboard refused «Copy» in Diagnostics: the text is shown open, to select by hand. */
  let diagOpen = false;
  /** OStats' own status line: the «Team» tab shows PTRE's and OStats' each under its own part. */
  let osyncStatus = '';
  /** A folded block (`<details>`): a summary line, the rest after a click. */
  const fold = (summary: string, open = false, cls = '') => {
    const d = el('details', `fut-fold${cls ? ` ${cls}` : ''}`);
    d.open = open;
    d.append(el('summary', '', summary));
    return d;
  };
  /** «Check for updates»: not asked yet, under way, failed, or the version published. */
  let update: '' | 'busy' | 'failed' | { version: string } = '';
  /** Future's version here and, for the userscript, the one published: the new one opens the manager's install page. */
  const updateRow = (): HTMLElement => {
    const mine = loggedVersion();
    const box = el('span', 'control');
    let desc = t('settings.updateHint');
    if (!o.published) desc = t('settings.updateStore');
    else if (typeof update === 'object' && newerVersion(update.version, mine)) {
      desc = t('settings.updateNew', { v: update.version });
      const link = el('a', 'seg', t('settings.updateGet'));
      link.href = SCRIPT_URL;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      box.append(link);
    } else {
      if (update === 'failed') desc = t('settings.updateFailed');
      // A test version can be ahead of the published one: said as it is, not as «up to date».
      else if (typeof update === 'object') desc = t(update.version === mine ? 'settings.updateSame' : 'settings.updateAhead', { v: update.version });
      const b = el('button', 'seg', t(update === 'busy' ? 'settings.updateBusy' : 'settings.updateCheck'));
      b.type = 'button';
      b.disabled = update === 'busy';
      b.addEventListener('click', () => {
        update = 'busy';
        draw();
        void o.published!().then((version) => { update = { version }; }, () => { update = 'failed'; }).finally(() => {
          draw();
          // The redraw took the pressed button away: the keyboard goes on from what replaced it.
          page.querySelector<HTMLElement>('.fut-update .seg')?.focus({ preventScroll: true });
        });
      });
      box.append(b);
    }
    const r = row(`Future ${mine}`, desc, box);
    r.classList.add('fut-update');
    r.querySelector('.desc')!.setAttribute('role', 'status');
    return r;
  };
  /** The reset waiting for its second press, if any. */
  let resetAsk: ResetKind | null = null;

  /** The themes side by side, each with a sample of itself (its own values, whatever the page wears). */
  const themeCards = (theme: NonNullable<SettingsOptions['theme']>) => {
    const box = el('div', 'themes');
    box.setAttribute('role', 'group');
    box.setAttribute('aria-label', t('settings.section.look'));
    for (const id of THEME_IDS) {
      const b = el('button', 'theme');
      b.type = 'button';
      b.setAttribute('aria-pressed', String(id === theme.current));
      for (const [k, v] of Object.entries(themeSample(id))) b.style.setProperty(`--p-${k}`, v);
      const sample = el('span', 'tp');
      sample.setAttribute('aria-hidden', 'true');
      const head = el('span', 'tp-head', t(`theme.${id}`));
      const tabs = el('span', 'tp-tabs');
      tabs.append(el('i', 'on'), el('i'));
      const zone = el('span', 'tp-zone');
      zone.append(el('b', '', '12.345'), el('span', 'tp-act', 'OK'));
      const band = el('span', 'tp-band');
      band.append(head, tabs);
      sample.append(band, zone);
      b.append(sample, el('span', 'tn', t(`theme.${id}`)), el('span', 'td', t(`theme.${id}.desc`)));
      b.addEventListener('click', () => {
        if (id === theme.current) return;
        theme.onPick(id);
        theme.current = id;
        draw();
      });
      box.append(b);
    }
    const wrap = el('div', 'look');
    wrap.append(el('p', 'hint', t('settings.themeHint')), box);
    return wrap;
  };

  /** A choice of two or more: one segmented control, the current value pressed. */
  const choice = <V>(options: [V, string][], current: V, onPick: (v: V) => void, disabled = false) => {
    const box = el('span', 'control');
    box.setAttribute('role', 'group');
    for (const [v, label] of options) {
      const b = el('button', 'seg', label);
      b.type = 'button';
      b.disabled = disabled;
      b.setAttribute('aria-pressed', String(v === current));
      b.addEventListener('click', () => {
        if (v === current) return;
        onPick(v);
        draw();
      });
      box.append(b);
    }
    return box;
  };
  const row = (name: string, desc: string, control: HTMLElement) => {
    const r = el('div', 'row');
    r.append(el('span', 'name', name), el('span', 'desc', desc), control);
    // A switch has no text of its own: the row's name is its label.
    control.querySelector('.switch')?.setAttribute('aria-label', name);
    return r;
  };
  /** On or off: one switch. */
  const yesNo = (v: boolean, onPick: (v: boolean) => void, disabled = false) => {
    const box = el('span', 'control');
    const b = el('button', 'switch');
    b.type = 'button';
    b.setAttribute('role', 'switch');
    b.setAttribute('aria-checked', String(v));
    b.title = t(v ? 'settings.on' : 'settings.off');
    b.disabled = disabled;
    b.append(el('i', 'sw-track'));
    b.addEventListener('click', () => {
      onPick(!v);
      draw();
    });
    box.append(b);
    return box;
  };
  /** Heading of a group of rows, with the icon the fleet bar uses for the same thing. */
  const group = (label: string, glyph: Element) => {
    const g = el('div', 'group');
    const gi = el('span', 'gi');
    gi.append(glyph);
    g.append(gi, doc.createTextNode(label));
    return g;
  };
  const fleetGlyph = (name: FleetIcon) => {
    const span = el('span');
    span.style.display = 'inline-flex';
    span.innerHTML = iconSvg(name, 16);
    return span;
  };

  /** A drop-down list; the change applies at once. */
  const select = (options: [string, string][], current: string, onPick: (v: string) => void) => {
    const box = el('span', 'control');
    const sel = el('select', 'field');
    for (const [v, label] of options) {
      const opt = el('option', '', label);
      opt.value = v;
      opt.selected = v === current;
      sel.append(opt);
    }
    sel.addEventListener('change', () => onPick(sel.value));
    box.append(sel);
    return box;
  };

  /* Fleet and Spedizioni: the general settings of the fleet bar (this body's rules stay on the fleet page).
     The expeditions have a tab of their own (Nicola): with Ripeti and the share calculator they were half of Flotta. */
  const fleetRows = (part: 'fleet' | 'expedition'): HTMLElement[] => {
    const f = settingsFrom(store.get<Partial<FleetSettings>>(FLEET_SETTINGS_KEY, {}));
    const set = (next: Partial<FleetSettings>) => {
      store.set(FLEET_SETTINGS_KEY, { ...settingsFrom(store.get<Partial<FleetSettings>>(FLEET_SETTINGS_KEY, {})), ...next });
      o.onFleetChange?.();
    };
    const ships = store.get<ShipsInfo>(SHIPS_INFO_KEY, {});
    const shipName = (id: number) => ships[String(id)]?.name || (t(`ship.${id}`) !== `ship.${id}` ? t(`ship.${id}`) : `#${id}`);
    const cargo = CARGO_SHIPS.map((id) => [String(id), shipName(id)] as [string, string]);
    // Steps of 5 % for the General, as the game's own speed bar (OGLight does the same).
    const half = halfSpeedSteps(o.doc);
    const speeds = speedSteps(half).map((v) => [String(v), `${v}%`] as [string, string]);
    // The same planet / moon list as everywhere else in Future (core/body-picker.ts).
    const dest = (current: number | null, onPick: (id: number | null) => void) => {
      const box = el('span', 'control');
      box.append(bodyPicker(o.doc, { bodies: o.bodies ?? [], current, moonWord: t('fleet.typeMoon'), none: t('fleet.none'), label: t('fleet.none'), onPick }));
      return box;
    };
    const value = el('span', 'control');
    const input = el('input', 'field');
    input.type = 'text';
    input.value = f.expeditionValue;
    input.placeholder = t('fleet.auto');
    input.setAttribute('aria-label', t('fleet.expeditionValue'));
    input.addEventListener('change', () => set({ expeditionValue: input.value.trim() }));
    value.append(input);
    // What the game allows, as worked out on the fleet page last time (it needs the class data there).
    const seen = store.get<ExpeditionMaxSeen | null>(EXPEDITION_MAX_KEY, null);
    const calc = el('small', 'calc', seen ? t('fleet.expCalc', { value: formatUnits(seen.max, uiLang) }) : t('fleet.expCalcUnknown'));
    if (seen) calc.title = new Date(seen.at).toLocaleString(uiLang);
    value.append(calc);
    // OGLight's random system: ±N systems around the origin (0 = the origin's own system).
    const spread = el('span', 'control');
    const spreadIn = el('input', 'field');
    spreadIn.type = 'text';
    spreadIn.inputMode = 'numeric';
    spreadIn.value = f.expeditionSpread ? String(f.expeditionSpread) : '';
    spreadIn.placeholder = '0';
    spreadIn.setAttribute('aria-label', t('fleet.expeditionSpread'));
    spreadIn.addEventListener('change', () => set({ expeditionSpread: Math.min(499, Math.max(0, Math.floor(parseAmount(spreadIn.value) || 0))) }));
    spread.append(spreadIn);
    // The share calculator: the cargo ships seen on the fleet page last time, divided by the free slots there.
    const split = yesNo(f.expeditionSplit, (v) => set({ expeditionSplit: v }));
    const shares = seen?.cargo && seen.free
      ? Object.entries(seen.cargo)
          .filter(([, n]) => n > 0)
          .map(([id, n]) => t('fleet.expSplitCalc', { ship: shipName(Number(id)), n: n.toLocaleString(uiLang), slots: seen.free!, each: expeditionShare(n, seen.free!).toLocaleString(uiLang) }))
      : [];
    // Under the row, across its whole width, one line per ship: in the switch's column it squeezed the text.
    const splitCalc = el('div', 'calc wide');
    if (shares.length) for (const line of shares) splitCalc.append(el('div', '', line));
    else splitCalc.textContent = t('fleet.expSplitUnknown');
    if (part === 'expedition')
      return [
        group(t('fleet.expeditionTitle'), fleetGlyph('expedition')),
        // Three ships, always one of them: no automatic pick (Nicola).
        row(t('fleet.expeditionShip'), t('settings.expShipHint'), choice(EXPEDITION_SHIPS.map((id) => [id, shipName(id)] as [number, string]), f.expeditionShip, (v) => set({ expeditionShip: v }))),
        row(t('fleet.expeditionValue'), t('settings.expValueHint'), value),
        row(t('fleet.expeditionBig'), t('settings.expBigHint'), select([['0', t('fleet.biggestShip')], ['-1', t('fleet.none')], ...EXPEDITION_FILLERS.map((id) => [String(id), shipName(id)] as [string, string])], String(f.expeditionBig), (v) => set({ expeditionBig: Number(v) }))),
        row(t('fleet.expeditionExtras'), t('settings.extrasHint'), yesNo(f.expeditionExtras, (v) => set({ expeditionExtras: v }))),
        row(t('fleet.expeditionSpread'), t('settings.expSpreadHint'), spread),
        (() => {
          const r = row(t('fleet.expeditionSplit'), t('settings.expSplitHint'), split);
          r.append(splitCalc);
          return r;
        })(),
        group(t('fleet.repeatTitle'), fleetGlyph('repeat')),
        row(t('fleet.expeditionStay'), t('settings.expStayHint'), yesNo(f.expeditionStay, (v) => set({ expeditionStay: v }))),
      ];
    return [
      group(t('fleet.transportTitle'), fleetGlyph('transport')),
      row(t('fleet.mainShip'), t('settings.mainShipHint'), select(cargo, String(f.mainShip), (v) => set({ mainShip: Number(v) }))),
      row(t('fleet.secondShip'), t('settings.secondShipHint'), select([['0', t('fleet.none')], ...cargo], String(f.secondShip), (v) => set({ secondShip: Number(v) }))),
      row(t('fleet.speed'), t('settings.speedHint'), select(speeds, String(nearestSpeed(f.transportSpeed, half)), (v) => set({ transportSpeed: Number(v) }))),
      // OGLight's default mission: ships picked by hand go to the twin body with it (3 transport, 4 deploy, 0 off).
      row(t('fleet.defaultMission'), t('settings.defaultMissionHint'), select([['3', t('mission.3')], ['4', t('mission.4')], ['0', t('fleet.none')]], String(f.defaultMission), (v) => set({ defaultMission: Number(v) as FleetSettings['defaultMission'] }))),
      group(t('fleet.favTitle'), fleetGlyph('collect')),
      row(t('fleet.favTransport'), t('settings.favHint'), dest(f.favTransport ?? null, (id) => set({ favTransport: id }))),
      row(t('fleet.favDeploy'), t('settings.favHint'), dest(f.favDeploy ?? null, (id) => set({ favDeploy: id }))),
      row(t('fleet.collectDeployRes'), t('settings.collectDeployResHint'), yesNo(f.collectDeployRes, (v) => set({ collectDeployRes: v }))),
      row(
        t('fleet.loadOrder'),
        t('settings.loadOrderHint'),
        select(
          LOAD_ORDERS.map((order) => [order.join(','), order.map((k) => t(`res.short.${k}`)).join(' → ')] as [string, string]),
          validOrder(f.loadOrder).join(','),
          (v) => set({ loadOrder: v.split(',') as FleetSettings['loadOrder'] }),
        ),
      ),
      group(t('fleet.repeatTitle'), fleetGlyph('repeat')),
      row(t('fleet.repeat'), t('fleet.repeatHint'), yesNo(f.repeat, (v) => set({ repeat: v }))),
    ];
  };

  /* Keys: one row per action, the key changes on a click; the touch bar's mode. */
  let listening: string | null = null;
  /** Starting over: one press asks, the second («Sì, azzera») does it; nothing goes on a single click. */
  const resetRows = (reset: NonNullable<SettingsOptions['reset']>): HTMLElement[] =>
    (['stats', 'settings'] as const).map((kind) => {
      const box = el('span', 'control');
      const button = (label: string, onClick: () => void, cls = '') => {
        const b = el('button', `seg ${cls}`.trim(), label);
        b.type = 'button';
        b.addEventListener('click', onClick);
        box.append(b);
      };
      if (resetAsk === kind) {
        button(t('settings.resetYes'), () => {
          resetAsk = null;
          status = reset(kind);
          readAgain();
          draw();
        }, 'confirm');
        button(t('settings.resetNo'), () => {
          resetAsk = null;
          draw();
        });
      } else {
        button(t('settings.resetDo'), () => {
          resetAsk = kind;
          status = '';
          draw();
        });
      }
      return row(t(`settings.reset.${kind}`), t(`settings.reset.${kind}Hint`), box);
    });

  /**
   * PTRE: what it is and what Future sends, the team key, PTRE's last errors.
   * COMPLIANCE (AGENTS.md §1.9): nothing goes to PTRE until the player types a key here, after reading
   * what is sent; the key stays in this browser (never in a backup file).
   */
  // Sync between devices (data/device-sync). COMPLIANCE (AGENTS.md §1.9): what goes, where and how is said before
  // the click that turns it on; once on it is folded under «What is synced». GRAY AREA: requires ToolDev approval
  // before publishing — see AGENTS.md §3 (a server of Future's own).
  let syncStatus = '';
  /** Time to read the status before the page reloads with the data that came in. */
  const RELOAD_AFTER = 1500;
  let syncBusy = false;
  /** An account switched while a sync was under way: one more sync takes it to the other devices. */
  let syncAgain = false;
  let wipeAsk = false;
  /** «What to sync here», before the sync is on: open once the player opened it. */
  let partsOpen = false;
  /** The accounts picked for a new code: the open one and those played in the last month, until the player changes them. */
  let pickedForCode: Set<string> | null = null;
  const RECENT = 30 * 86_400_000;
  /** The account whose deletion (Data) waits for the second press. */
  let forgetAsk: string | null = null;
  const accountDesc = (a: { records: number; last: number; open: boolean }) => [
    a.open ? t('dsync.accountOpen') : '',
    a.records ? t('dsync.accountRecords', { n: a.records.toLocaleString(uiLang) }) : t('dsync.accountNone'),
    a.last ? t('dsync.accountLast', { date: new Date(a.last).toLocaleDateString(uiLang, { day: '2-digit', month: '2-digit', year: 'numeric' }) }) : '',
  ].filter(Boolean).join(' · ');
  const syncRows = (sy: NonNullable<SettingsOptions['sync']>): HTMLElement[] => {
    const state = sy.state();
    const intro = state ? fold(t('dsync.what')) : el('div', 'notes fut-ptre-intro');
    for (const line of t('dsync.consent').split('\n')) intro.append(el('p', '', line));
    const rows: HTMLElement[] = [intro];
    const said = (r: SyncResult) => {
      if (r.error === 'wiped') return t('dsync.wiped');
      if (r.error === 'wipe') return t('dsync.wipeFail');
      if (r.ok) return t(r.got ? 'dsync.doneReload' : 'dsync.done', { sent: r.sent, got: r.got });
      if (r.error === 'code') return t('dsync.badCode');
      if (r.error === 'busy') return t('dsync.otherTab');
      if (r.error === 'timeout') return t('dsync.timeout');
      return t('dsync.failed', { error: r.error ?? '' });
    };
    const run = (job: () => Promise<SyncResult>) => {
      syncBusy = true;
      syncStatus = t('dsync.busy');
      draw();
      void job().then((r) => {
        syncStatus = said(r);
        // What came in is drawn from the next page: the modules on this one hold the old copies and would write
        // them back over it.
        if (r.ok && r.got) setTimeout(() => location.reload(), RELOAD_AFTER);
      }, (e: unknown) => { syncStatus = t('dsync.failed', { error: String(e) }); }).finally(() => {
        syncBusy = false;
        if (syncAgain) {
          syncAgain = false;
          run(sy.now);
          return;
        }
        draw();
      });
    };
    const button = (box: HTMLElement, label: string, onClick: () => void, cls = '') => {
      const b = el('button', `seg ${cls}`.trim(), label);
      b.type = 'button';
      b.disabled = syncBusy;
      b.addEventListener('click', onClick);
      box.append(b);
      return b;
    };
    // One switch per account: which universes travel. Picked here for the new code, for every device once it is on.
    const accounts = sy.accounts();
    const picks = pickedForCode ??= new Set(accounts.filter((a) => a.open || Date.now() - a.last < RECENT).map((a) => a.id));
    const accountRows = () => {
      if (!accounts.length) return;
      rows.push(group(t('dsync.accounts'), icon(doc, 'planet', 14)), el('div', 'notes', t(state ? 'dsync.accountsHint' : 'dsync.accountsPick')));
      for (const a of accounts) {
        rows.push(row(a.name, accountDesc(a), yesNo(state ? a.synced : picks.has(a.id), (on) => {
          if (!state) {
            if (on) picks.add(a.id);
            else picks.delete(a.id);
            return;
          }
          sy.choose(a.id, on);
          // The choice goes to the other devices at once; an account added brings its data here too.
          if (syncBusy) syncAgain = true;
          else run(sy.now);
        })));
      }
    };
    // What this device syncs: data, then settings, a switch each. For this device only, so also before a code is entered.
    const off = sy.off?.() ?? new Set<Part>();
    const partRows = (into: (...e: HTMLElement[]) => void) => {
      if (!sy.choosePart) return;
      const of = (parts: readonly Part[]) => parts.map((p) => row(t(`dsync.part.${p}`), t(`dsync.part.${p}Hint`), yesNo(!off.has(p), (on) => {
        sy.choosePart?.(p, on);
        // One turned on brings what the other devices have at once; one turned off has nothing to ask.
        if (!state || !on) return;
        if (syncBusy) syncAgain = true;
        else run(sy.now);
      })));
      into(group(t('dsync.partsData'), icon(doc, 'chart', 14)), el('div', 'notes', t('dsync.partsHint')), ...of(DATA_PARTS), group(t('dsync.partsSettings'), fleetGlyph('settings')), ...of(SETTING_PARTS));
    };
    if (!state) {
      if (sy.choosePart) {
        const pick = fold(t('dsync.parts', { n: PARTS.length - off.size, all: PARTS.length }), partsOpen, 'fut-sync-parts');
        pick.addEventListener('toggle', () => { partsOpen = pick.open; });
        pick.dataset.tour = 'parts';
        partRows((...e) => pick.append(...e));
        rows.push(pick);
      }
      const join = el('span', 'control');
      const input = el('input', 'field fut-sync-code');
      input.type = 'text';
      input.placeholder = 'XXXXX-XXXXX-XXXXX-XXXXX-XXXXX';
      input.autocomplete = 'off';
      input.spellcheck = false;
      input.setAttribute('aria-label', t('dsync.join'));
      input.addEventListener('keydown', (e) => e.stopPropagation());
      join.append(input);
      button(join, t('dsync.joinBtn'), () => run(() => sy.join(input.value)));
      rows.push(row(t('dsync.join'), t('dsync.joinHint'), join));
      // A new code: the universes it takes, picked here, then the button.
      accountRows();
      const make = el('span', 'control');
      make.dataset.tour = 'create';
      button(make, t('dsync.createBtn'), () => run(() => sy.start([...picks])));
      rows.push(row(t('dsync.create'), t('dsync.createHint'), make));
    } else {
      const code = el('span', 'control');
      code.append(el('span', 'fut-ptre-key fut-sync-shown', state.code));
      button(code, t('dsync.copy'), () => {
        const copy = navigator.clipboard?.writeText(state.code) ?? Promise.reject(new Error('no clipboard'));
        void copy.then(() => { syncStatus = t('dsync.copied'); }, () => { syncStatus = t('dsync.copyFail'); }).finally(draw);
      });
      // The phone's own share sheet (messages, mail…), where the browser has one.
      if (typeof navigator.share === 'function') {
        button(code, t('dsync.share'), () => {
          void navigator.share({ title: 'Future', text: t('dsync.shareText', { code: state.code }) }).catch(() => undefined);
        });
      }
      rows.push(row(t('dsync.code'), t('dsync.codeHint'), code));
      const last = el('span', 'control');
      last.dataset.tour = 'now';
      button(last, t('dsync.nowBtn'), () => run(sy.now));
      const when = state.ok ? new Date(state.ok).toLocaleString(uiLang, { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '';
      const secs = (ms: number) => (ms / 1000).toLocaleString(uiLang, { maximumFractionDigits: 1 });
      const size = (n: number) => n >= 1e6 ? `${(n / 1e6).toLocaleString(uiLang, { maximumFractionDigits: 1 })} MB` : `${Math.max(1, Math.round(n / 1e3))} kB`;
      const took = state.took === undefined ? '' : t('dsync.took', { secs: secs(state.took), net: secs(state.net ?? 0), size: size(state.bytes ?? 0) });
      // Where the time went on this device: what tells a slow phone from a slow network, step by step.
      const dur = (ms: number) => (ms < 1000 ? `${Math.round(ms)} ms` : `${secs(ms)} s`);
      const ph = state.phases;
      const phases = ph && !state.error ? t('dsync.phases', { read: dur(ph.read), write: dur(ph.write), hash: dur(ph.hash), crypto: dur(ph.crypto), merge: dur(ph.merge ?? 0), longest: dur(ph.longest), worst: ph.worst ? t(`dsync.ph.${ph.worst}`) : '' }) : '';
      const boot = state.boot && state.boot.n ? t('dsync.boot', { n: state.boot.n, ms: dur(state.boot.ms), longest: dur(state.boot.longest) }) : '';
      const desc = (state.error === 'timeout' ? t('dsync.timeout') : state.error ? t('dsync.lastError', { error: state.error.replace(/\.$/, '') }).replace(/\.$/, boot ? '' : '.') : when ? t('dsync.lastAt', { time: when, sent: state.sent ?? 0, got: state.got ?? 0 }) + took + phases : t('dsync.lastNever')) + boot;
      rows.push(row(t('dsync.last'), desc, last));
      const removed = sy.removed?.() ?? 0;
      if (removed) {
        const back = el('span', 'control');
        button(back, t('dsync.restoreBtn'), () => {
          sy.restore?.();
          syncStatus = t('dsync.restored');
          // Drawn from the next page, as after a sync that brought data.
          setTimeout(() => location.reload(), RELOAD_AFTER);
          draw();
        });
        rows.push(row(t('dsync.restore'), t('dsync.restoreHint', { date: new Date(removed).toLocaleDateString(uiLang, { day: '2-digit', month: '2-digit' }) }), back));
      }
      const leave = el('span', 'control');
      button(leave, t('dsync.leaveBtn'), () => {
        void sy.leave(false).then(() => { syncStatus = t('dsync.left'); }).finally(draw);
      });
      rows.push(row(t('dsync.leave'), t('dsync.leaveHint'), leave));
      const wipe = el('span', 'control');
      if (wipeAsk) {
        button(wipe, t('dsync.wipeConfirm'), () => {
          wipeAsk = false;
          run(async () => {
            const done = await sy.leave(true);
            return done ? { ok: true, sent: 0, got: 0, error: 'wiped' } : { ok: false, sent: 0, got: 0, error: 'wipe' };
          });
        }, 'confirm');
        button(wipe, t('settings.resetNo'), () => {
          wipeAsk = false;
          draw();
        });
      } else {
        button(wipe, t('dsync.wipeBtn'), () => {
          wipeAsk = true;
          syncStatus = '';
          draw();
        });
      }
      rows.push(row(t('dsync.wipe'), t('dsync.wipeHint'), wipe));
      accountRows();
      partRows((...e) => {
        if (e[0]) e[0].dataset.tour = 'parts';
        rows.push(...e);
      });
    }
    const st = el('div', 'status', syncStatus);
    st.setAttribute('role', 'status');
    rows.push(st);
    return rows;
  };
  // OStats Sync: what goes is said before the click that sends it (AGENTS.md §1.9); the code comes back from
  // OStats' page in a message to this window, or the player pastes it.
  let osyncBusy = false;
  const ostatsRows = (os: NonNullable<SettingsOptions['ostats']>): HTMLElement[] => {
    // COMPLIANCE (AGENTS.md §1.9): what goes is open until the player connects; once connected it is folded
    // under «What Future sends», one click away.
    const connected = os.available && os.connected();
    const intro = connected ? fold(t('osync.sentTitle')) : el('div', 'notes fut-ptre-intro');
    for (const line of t('osync.consent').split('\n')) intro.append(el('p', '', line));
    const rows: HTMLElement[] = [intro];
    const useCode = (raw: string) => {
      const code = normalCode(raw);
      if (!code) {
        osyncStatus = t('osync.codeBad');
        draw();
        return;
      }
      osyncBusy = true;
      osyncStatus = t('osync.connecting');
      draw();
      void os.connect(code).then((r) => {
        osyncBusy = false;
        osyncStatus = r.ok ? t('osync.connected') : t('osync.failed', { message: r.message === 'account' ? t('osync.noAccount') : r.message });
        // The spy table's send button appears (or changes service) at once.
        if (r.ok) o.onMailChange?.();
        draw();
      });
    };
    const box = el('span', 'control');
    if (!os.available) {
      box.append(el('span', 'calc', t('osync.unavailable')));
      rows.push(row(t('osync.account'), t('osync.unavailableHint'), box));
    } else if (os.connected()) {
      const drop = el('button', 'seg', t('osync.disconnect'));
      drop.type = 'button';
      drop.addEventListener('click', () => {
        void os.disconnect().then(() => {
          o.onMailChange?.();
          osyncStatus = t('osync.disconnected');
          draw();
        });
      });
      box.append(el('span', 'fut-ptre-key', t('osync.on')), drop);
      rows.push(row(t('osync.account'), t('osync.onHint'), box));
      // Connected before the galaxy went too, under a text that said it did not: one click says yes, then this goes.
      if (!store.get<boolean>(OSYNC_GALAXY_OK, false)) {
        const yes = el('button', 'seg', t('osync.galaxyYes'));
        yes.type = 'button';
        yes.addEventListener('click', () => {
          store.set(OSYNC_GALAXY_OK, true);
          osyncStatus = t('osync.galaxyDone');
          draw();
        });
        const yesBox = el('span', 'control');
        yesBox.append(yes);
        rows.push(row(t('osync.galaxy'), t('osync.galaxyHint'), yesBox));
      }
      // PTRE and OStats are alternatives for the spy table's send button: with both set, the player picks.
      rows.push(row(t('osync.sendTo'), t('osync.sendToHint'), choice<SendTo>([['ptre', 'PTRE'], ['ostats', 'OStats']], store.get<string>(SPY_SEND_KEY, 'ptre') === 'ostats' ? 'ostats' : 'ptre', (v) => {
        store.set(SPY_SEND_KEY, v);
        o.onMailChange?.();
      })));
    } else {
      // Opens OStats' page (the player logs in there); its code comes back to this window once, or is pasted.
      const open = el('button', 'seg', t('osync.open'));
      open.type = 'button';
      open.disabled = osyncBusy;
      open.addEventListener('click', () => {
        const popup = doc.defaultView?.open(os.connectUrl, '_blank');
        const receive = (ev: MessageEvent) => {
          const data = ev.data as { type?: unknown; authorizeCode?: unknown } | null;
          if (ev.source !== popup || ev.origin !== OSYNC_ORIGIN || data?.type !== OSYNC_CODE_MESSAGE || typeof data.authorizeCode !== 'string') return;
          doc.defaultView?.removeEventListener('message', receive);
          useCode(data.authorizeCode);
        };
        doc.defaultView?.addEventListener('message', receive);
        osyncStatus = t('osync.opened');
        draw();
      });
      box.append(open);
      rows.push(row(t('osync.account'), t('osync.offHint'), box));
      const pasteBox = el('span', 'control');
      const input = secretField(t('osync.code'));
      input.addEventListener('keydown', (e) => {
        e.stopPropagation();
        if (e.key === 'Enter') go.click();
      });
      const go = el('button', 'seg', t('osync.useCode'));
      go.type = 'button';
      go.disabled = osyncBusy;
      go.addEventListener('click', () => useCode(input.value));
      pasteBox.append(input, go);
      rows.push(row(t('osync.code'), t('osync.codeHint'), pasteBox));
    }
    const st = el('div', 'status', osyncStatus);
    st.setAttribute('role', 'status');
    rows.push(st);
    // The last answer about a player's planets, whatever it said: an empty answer and a format Future does not
    // read look alike in the sheet, here the rows and the field names tell them apart.
    if (connected) {
      if (store.get<boolean>(OSYNC_GALAXY_OK, false)) {
        const last = store.get<OsyncGalaxyLast | null>(OSYNC_GALAXY_LAST, null);
        const line = el('div', 'notes fut-ptre-errors');
        const when = last && new Date(last.at).toLocaleString(uiLang, { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' });
        line.append(el('b', '', t('osync.galaxyLast')), el('p', '', !last ? t('osync.galaxyNone')
          : last.status >= 200 && last.status < 300 ? t('osync.galaxyLine', { when: when!, system: last.system, n: last.systems, ms: last.took })
            : t('osync.galaxyFailed', { when: when!, system: last.system, message: [last.status ? `HTTP ${last.status}` : '', last.message].filter(Boolean).join(' · ') || '?' })));
        rows.push(line);
      }
      const diag = fold(t('osync.diag'));
      const lastPull = store.get<OsyncLast | null>(OSYNC_LAST_KEY, null);
      const box = el('div', 'notes fut-ptre-errors');
      box.append(el('b', '', t('osync.last')));
      if (!lastPull) box.append(el('p', '', t('osync.lastNone')));
      else {
        const when = new Date(lastPull.at).toLocaleString(uiLang, { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
        box.append(el('p', '', t('osync.lastLine', { when, id: lastPull.playerId, status: lastPull.status || '—', rows: lastPull.rows, planets: lastPull.planets })));
        if (lastPull.fields.length) box.append(el('p', '', t('osync.lastFields', { fields: lastPull.fields.join(', ') })));
      }
      diag.append(box);
      const lastTargets = store.get<OsyncTargetsLast | null>(OSYNC_TARGETS_LAST_KEY, null);
      if (lastTargets) {
        const tbox = el('div', 'notes fut-ptre-errors');
        const when = new Date(lastTargets.at).toLocaleString(uiLang, { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
        tbox.append(el('b', '', t('osync.targetsLast')), el('p', '', t('osync.targetsLastLine', { when, status: lastTargets.status || '—', rows: lastTargets.rows, targets: lastTargets.targets })));
        if (lastTargets.fields.length) tbox.append(el('p', '', t('osync.lastFields', { fields: lastTargets.fields.join(', ') })));
        diag.append(tbox);
      }
      rows.push(diag);
    }
    return rows;
  };

  const ptreRows = (): HTMLElement[] => {
    const key = normalTeamKey(store.get<string>(PTRE_TEAM_KEY, ''));
    // COMPLIANCE (AGENTS.md §1.9): what goes is open until a key is saved; then folded, one click away.
    const intro = key ? fold(t('ptre.sentTitle')) : el('div', 'notes fut-ptre-intro');
    for (const line of t('ptre.consent').split('\n')) intro.append(el('p', '', line));
    const link = el('a', '', t('ptre.open'));
    link.href = 'https://ptre.chez.gg/';
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    intro.append(link);

    const box = el('span', 'control');
    if (key) {
      // Only the last group shows: enough to tell two keys apart, not enough to read the team's.
      const shown = el('span', 'fut-ptre-key', `TM-••••-••••-••••-${key.replace(/-/g, '').slice(-4)}`);
      const drop = el('button', 'seg', t('ptre.remove'));
      drop.type = 'button';
      drop.addEventListener('click', () => {
        store.delete(PTRE_TEAM_KEY);
        status = t('ptre.removed');
        draw();
      });
      box.append(shown, drop);
    } else {
      const input = secretField(t('ptre.key'));
      input.placeholder = 'TM-XXXX-XXXX-XXXX-XXXX';
      input.addEventListener('keydown', (e) => {
        e.stopPropagation();
        if (e.key === 'Enter') save.click();
      });
      const save = el('button', 'seg', t('ptre.keySave'));
      save.type = 'button';
      save.addEventListener('click', () => {
        const next = normalTeamKey(input.value);
        if (next) store.set(PTRE_TEAM_KEY, next);
        status = next ? t('ptre.keySaved') : t('ptre.keyBad');
        draw();
      });
      box.append(input, save);
    }
    const rows: HTMLElement[] = [intro, row(t('ptre.key'), t(key ? 'ptre.keyOnHint' : 'ptre.keyHint'), box)];
    // What goes while playing, with no click for each: off until the player turns it on, after reading it.
    // COMPLIANCE (AGENTS.md §1.9): the whole list of what goes stays open under the switch while it is off, so it
    // is read before turning it on; once on, it folds.
    if (key) {
      const auto = store.get<boolean>(PTRE_AUTO_KEY, false);
      rows.push(row(t('ptre.auto'), t('ptre.autoHint'), yesNo(auto, (v) => {
        store.set(PTRE_AUTO_KEY, v);
        status = t(v ? 'ptre.autoOn' : 'ptre.autoOff');
      })));
      const what = fold(t('ptre.autoWhatTitle'), !auto);
      what.append(el('p', '', t('ptre.autoWhat')));
      rows.push(what);
    }
    const st = el('div', 'status', status);
    st.setAttribute('role', 'status');
    rows.push(st);
    // The last call, whatever came back: what went and PTRE's answer (sending nothing and working look alike).
    const last = store.get<PtreLast | null>(PTRE_LAST_KEY, null);
    const lastBox = el('div', 'notes fut-ptre-errors');
    lastBox.append(el('b', '', t('ptre.last')));
    if (!last) lastBox.append(el('p', '', t('ptre.lastNone')));
    else {
      const when = new Date(last.at).toLocaleString(uiLang, { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
      const whatKey = `ptre.what.${last.script.replace(/\.php$/, '')}`;
      const what = t(whatKey) === whatKey ? last.script : t(whatKey);
      lastBox.append(el('p', last.ok ? '' : 'bad', `${when} · ${what} · ${last.ok ? 'ok' : `${t('ptre.lastRefused')} (${last.code})`}${last.message ? ` · ${last.message}` : ''}`));
    }
    rows.push(lastBox);
    // PTRE's own words when it refused something (as OGLight's «Display PTRE errors»), newest first.
    const errors = store.get<PtreError[]>(PTRE_ERRORS_KEY, []);
    const list = errors.length ? fold(t('ptre.errorsCount', { n: errors.length }), false, 'fut-ptre-errors') : el('div', 'notes fut-ptre-errors');
    if (!errors.length) list.append(el('b', '', t('ptre.errors')), el('p', '', t('ptre.noErrors')));
    for (const e of [...errors].reverse()) {
      const when = new Date(e.at).toLocaleString(uiLang, { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
      list.append(el('p', '', `${when} · ${e.code} · ${e.message || '—'}`));
    }
    rows.push(list);
    return rows;
  };

  const keyRows = (): HTMLElement[] => {
    const map = keymap(store);
    const out: HTMLElement[] = [
      row(t('settings.touch'), t('settings.touchHint'), choice<TouchMode>([['auto', t('settings.touchAuto')], ['on', t('settings.touchOn')], ['off', t('settings.touchOff')]], store.get<TouchMode>(TOUCH_KEY, 'auto'), (v) => {
        store.set(TOUCH_KEY, v);
        o.onFleetChange?.();
      })),
    ];
    let section = '';
    let grid = el('div', 'keygrid');
    for (const a of ACTIONS) {
      if (a.group !== section) {
        section = a.group;
        grid = el('div', 'keygrid');
        out.push(group(t(`settings.keys.${section}`), icon(doc, ({ planet: 'planet', targets: 'target', fleet: 'fleet', galaxy: 'star' } as const)[section as 'planet'] ?? 'sliders', 16)), grid);
      }
      const r = el('div', 'keyrow');
      const g = el('span', 'g');
      g.append(glyph(doc, a, 16));
      const key = map.get(a.id) ?? null;
      const cap = el('button', `keycap${key ? '' : ' none'}${listening === a.id ? ' listening' : ''}`, listening === a.id ? t('settings.keyPress') : key ? keyLabel(key) : t('settings.keyNone'));
      cap.type = 'button';
      cap.dataset.id = a.id;
      cap.setAttribute('aria-label', `${t(a.label)}: ${key ? keyLabel(key) : t('settings.keyNone')}. ${a.fixed ? t('settings.keyFixed') : t('settings.keyChange')}`);
      const reset = el('button', 'mini', t('settings.keyReset'));
      reset.type = 'button';
      if (a.fixed) {
        cap.disabled = true;
        reset.hidden = true;
      } else {
        cap.addEventListener('click', () => {
          listening = listening === a.id ? null : a.id;
          status = listening ? t('settings.keyListen', { name: t(a.label) }) : '';
          draw();
          root.querySelector<HTMLButtonElement>(`.keycap[data-id="${a.id}"]`)?.focus();
        });
        reset.hidden = key === a.key;
        reset.title = t('settings.keyResetHint', { key: keyLabel(a.key) });
        reset.addEventListener('click', () => {
          const taken = assignKey(store, a.id, a.key);
          status = taken ? t('settings.keyTaken', { key: keyLabel(a.key), other: t(ACTIONS.find((x) => x.id === taken)!.label) }) : t('settings.keySaved');
          o.onFleetChange?.();
          draw();
        });
      }
      const name = el('span', 'name', t(a.label));
      if (a.touchOnly) name.append(el('span', 'fixed', t('settings.keyGame')));
      r.append(g, name, reset, cap);
      grid.append(r);
    }
    const all = el('span', 'control');
    const b = el('button', 'seg', t('tour.resetDo'));
    b.type = 'button';
    b.addEventListener('click', () => {
      resetKeys(store);
      listening = null;
      status = t('settings.keysDefaultDone');
      o.onFleetChange?.();
      draw();
    });
    all.append(b);
    out.push(row(t('settings.keysDefault'), t('settings.keysHint'), all));
    const st = el('div', 'status', status);
    st.setAttribute('role', 'status');
    out.push(st);
    return out;
  };
  // While a key cap listens, the next key press is the new key (Esc cancels, Delete or Backspace clears).
  const capture = (e: KeyboardEvent) => {
    if (!listening) return;
    e.preventDefault();
    e.stopPropagation();
    const id = listening;
    const def = ACTIONS.find((a) => a.id === id)!;
    if (e.key === 'Escape') {
      listening = null;
      status = '';
    } else if (e.key === 'Delete' || e.key === 'Backspace') {
      assignKey(store, id, null);
      listening = null;
      status = t('settings.keyCleared', { name: t(def.label) });
      o.onFleetChange?.();
    } else if (!e.ctrlKey && !e.altKey && !e.metaKey && usableKey(e.key)) {
      const taken = assignKey(store, id, e.key);
      listening = null;
      status = taken ? t('settings.keyTaken', { key: keyLabel(e.key), other: t(ACTIONS.find((x) => x.id === taken)!.label) }) : t('settings.keySaved');
      o.onFleetChange?.();
    } else {
      status = t('settings.keyBad');
    }
    draw();
    root.querySelector<HTMLButtonElement>(`.keycap[data-id="${id}"]`)?.focus();
  };

  /** The ships «Simulate waves» uses: at least one stays on. */
  const simChips = (): HTMLElement => {
    const box = el('span', 'control chips');
    box.setAttribute('role', 'group');
    const use = simShips(store.get<unknown>(WAVES_SKIP_KEY, []));
    for (const id of BATTLE_SHIPS) {
      const on = use.includes(id);
      const name = nameOfShip(Number(id), store.get<ShipsInfo>(SHIPS_INFO_KEY, {}), t);
      const b = el('button', 'seg', name);
      b.type = 'button';
      b.setAttribute('aria-pressed', String(on));
      b.prepend(shipIcon(doc, Number(id), '', 'simship'));
      b.disabled = on && use.length === 1;
      b.addEventListener('click', () => {
        store.set(WAVES_SKIP_KEY, BATTLE_SHIPS.filter((x) => (x === id ? on : !use.includes(x))));
        draw();
      });
      box.append(b);
    }
    return box;
  };

  /** Fills `body` with section `s`: the page on show, or one block of the search results. */
  const fill = (s: Section, body: HTMLElement): void => {
    if (s === 'menu') {
      const setMenu = (next: Partial<MenuSettings>) => {
        menu = { ...menu, ...next };
        o.menu.onChange(menu);
      };
      // Grouped by where it shows: the card on hover, the planet rows, the totals box. Every extra on the
      // rows comes from one table (planet-menu/prefs), so none is left without its switch.
      const mode = menu.card ?? 'future';
      const parts = menu.cardParts ?? CARD_PARTS;
      const partsBox = el('span', 'control chips');
      partsBox.setAttribute('role', 'group');
      for (const p of CARD_PARTS) {
        const on = parts.includes(p);
        const b = el('button', 'seg', t(`settings.cardPart.${p}`));
        b.type = 'button';
        b.setAttribute('aria-pressed', String(on));
        if (on) b.prepend(icon(doc, 'check', 12));
        b.disabled = mode !== 'future';
        b.addEventListener('click', () => {
          setMenu({ cardParts: CARD_PARTS.filter((x) => (x === p ? !on : parts.includes(x))) });
          draw();
        });
        partsBox.append(b);
      }
      const flagRow = (f: (typeof MENU_FLAGS)[number]) => row(t(f.label), t(`${f.label}Hint`), yesNo(isOn(menu, f.flag), (v) => setMenu({ [f.flag]: v }), f.flag === 'totalsTop' && !isOn(menu, 'showTotals')));
      /** A row with, beside its choice, what it gives: to look at only. */
      const withPic = (r: HTMLElement, css: string, what: Node): HTMLElement => {
        const box = el('div', 'pic');
        box.inert = true;
        box.setAttribute('aria-hidden', 'true');
        const style = el('style');
        style.textContent = css;
        box.append(style, what);
        r.classList.add('with-pic');
        r.append(box);
        return r;
      };
      /** The parts of the card, beside the card of one of the player's planets drawn with them. */
      const cardRow = (): HTMLElement => {
        const r = row(t('settings.cardParts'), t('settings.cardPartsHint'), partsBox);
        const card = mode === 'future' ? o.cardPreview?.(parts) : null;
        if (!card) return r;
        card.removeAttribute('id');
        // The one part that comes and goes by itself: switched on with nothing to say, the card alone would look broken.
        if (parts.includes('activity') && !card.querySelector('.fut-pc-act')) r.append(el('small', 'calc', t('settings.cardIdle')));
        return withPic(r, CARD_CSS, card);
      };
      /** The summary as it is on the page now, copied: what the choice above looks like, also where the window hides the menu. */
      const summaryRow = (): HTMLElement => {
        const r = row(t('settings.summary'), t('settings.summaryHint'), choice(SUMMARY_VIEWS.map((v) => [v, t(`settings.summary.${v}`)]), menu.summary ?? 'bar', (v) => setMenu({ summary: v }), !isOn(menu, 'showTotals')));
        const live = doc.querySelector('.fut-totals');
        return live && isOn(menu, 'showTotals') ? withPic(r, TOTALS_CSS, live.cloneNode(true)) : r;
      };
      body.append(
        group(t('settings.readingGroup'), icon(doc, 'eye', 16)),
        row(t('settings.size'), t('settings.sizeHint'), choice((Object.keys(MENU_SIZES) as MenuSize[]).map((v) => [v, t(`settings.size.${v}`)]), menu.size ?? 'normal', (v) => setMenu({ size: v }))),
        ...MENU_FLAGS.filter((f) => f.group === 'reading').map(flagRow),
        group(t('settings.cardGroup'), icon(doc, 'planet', 16)),
        row(t('settings.card'), t('settings.cardHint'), choice(CARD_MODES.map((m) => [m, t(`settings.card.${m}`)]), mode, (v) => setMenu({ card: v }))),
        cardRow(),
        group(t('settings.rowsGroup'), icon(doc, 'sliders', 16)),
        ...MENU_FLAGS.filter((f) => f.group === 'rows').map(flagRow),
        group(t('settings.totalsGroup'), icon(doc, 'chart', 16)),
        ...MENU_FLAGS.filter((f) => f.group === 'totals').map(flagRow),
        summaryRow(),
        row(t('settings.totalView'), t('settings.totalViewHint'), choice([['msu', 'MSU 3:2:1'], ['sum', '1:1:1']], menu.totalView ?? 'msu', (v) => setMenu({ totalView: v as MenuSettings['totalView'] }), !isOn(menu, 'showTotals'))),
      );
    } else if (s === 'journal') {
      // The journal card under the game menu: how it reads and what it counts.
      const dock = dockJournal(store.get<unknown>(DOCK_JOURNAL_KEY, null));
      const setDock = (next: Partial<DockJournal>) => {
        store.set(DOCK_JOURNAL_KEY, { ...dock, ...next });
        o.onDockChange?.();
      };
      const journalOn = store.get<boolean>(DOCK_JOURNAL_ON_KEY, true);
      // Several sources at once; the last one left stays on.
      const sources = el('span', 'control chips');
      sources.setAttribute('role', 'group');
      for (const k of SOURCES) {
        const on = dock.sources.includes(k);
        const b = el('button', 'seg', t(({ expedition: 'exp.kind.expedition', raid: 'exp.kind.raid', orion: 'exp.totalOrion' } as Record<Source, string>)[k]));
        b.type = 'button';
        b.disabled = !journalOn;
        b.setAttribute('aria-pressed', String(on));
        if (on) b.prepend(icon(doc, 'check', 12));
        b.addEventListener('click', () => {
          // The last source left stays on: pressed as the others, a click on it does nothing.
          if (on && dock.sources.length === 1) return;
          setDock({ sources: SOURCES.filter((x) => (x === k ? !on : dock.sources.includes(x))) });
          draw();
        });
        sources.append(b);
      }
      // What the card says, picked by looking at it.
      const shows = el('span', 'control gallery');
      shows.setAttribute('role', 'group');
      shows.setAttribute('aria-label', t('settings.dockShow'));
      const preview = o.dockPreviews?.();
      if (preview) {
        const style = el('style');
        style.textContent = DOCK_CSS;
        shows.append(style);
      }
      for (const v of DOCK_SHOWS) {
        const b = el('button', 'shot');
        b.type = 'button';
        // Where the gain came from needs two sources at least to say anything.
        const alone = v === 'sources' && dock.sources.length < 2;
        b.disabled = !journalOn || alone;
        b.setAttribute('aria-pressed', String(v === shownPart(dock)));
        if (preview) b.append(preview(v));
        b.append(el('span', 'shot-name', t(`settings.dockShow.${v}`)));
        if (alone) b.append(el('span', 'shot-why', t('settings.dockShowAlone')));
        b.addEventListener('click', () => {
          setDock({ show: v });
          draw();
        });
        shows.append(b);
      }
      body.append(
        group(t('settings.dockGroup'), icon(doc, 'chart', 16)),
        row(t('settings.dockJournal'), t('settings.dockJournalHint'), yesNo(journalOn, (v) => {
          store.set(DOCK_JOURNAL_ON_KEY, v);
          o.onDockChange?.();
        })),
        row(t('settings.dockShow'), t('settings.dockShowHint'), shows),
        row(t('settings.dockSources'), t('settings.dockSourcesHint'), sources),
      );
      // Reminders: the bells set by hand also as the computer's notification (opt-in, see modules/reminders).
      const N = (doc.defaultView as (Window & { Notification?: typeof Notification }) | null)?.Notification;
      const desktopOn = store.get<boolean>(REMIND_DESKTOP_KEY, false) && N?.permission === 'granted';
      body.append(
        group(t('settings.remindGroup'), icon(doc, 'bell', 16)),
        row(
          t('settings.remindDesktop'),
          !N ? t('settings.remindNoSupport') : N.permission === 'denied' ? t('settings.remindBlocked') : t('settings.remindDesktopHint'),
          yesNo(desktopOn, (v) => {
            if (!v || !N) {
              store.set(REMIND_DESKTOP_KEY, false);
              return;
            }
            store.set(REMIND_DESKTOP_KEY, true);
            // The browser asks once, on this click.
            if (N.permission !== 'granted') void N.requestPermission().then((p) => {
              if (p !== 'granted') store.set(REMIND_DESKTOP_KEY, false);
              draw();
            });
          }),
        ),
      );
    } else if (s === 'mail') {
      const set = (key: string, v: unknown) => {
        store.set(key, v);
        o.onMailChange?.();
      };
      const tools = Object.entries(SIM_TOOLS).map(([k, v]) => [k as SimTool, v.name] as [SimTool, string]);
      // Spy table highlights: up to three thresholds per column, each with its colour.
      const hlRow = (metric: HlMetric) => {
        const tiers = highlights(store.get<unknown>(SPY_HIGHLIGHT_KEY, null))[metric].map((x) => ({ ...x }));
        const save = (next: Tier[]) => {
          // Read again: the other column may have changed since this row was drawn.
          set(SPY_HIGHLIGHT_KEY, { ...highlights(store.get<unknown>(SPY_HIGHLIGHT_KEY, null)), [metric]: next });
          draw();
        };
        const add = el('button', 'seg', t('settings.hl.add'));
        add.type = 'button';
        add.disabled = tiers.length >= HL_MAX;
        add.addEventListener('click', () => {
          const top = tiers[tiers.length - 1];
          save([...tiers, { min: top ? top.min * 5 : 1e9, color: HL_COLORS.find((c) => !tiers.some((x) => x.color === c)) ?? 'yellow' }]);
        });
        const box = el('span', 'control');
        box.append(add);
        const r = row(t(`settings.hl.${metric}`), t(`settings.hl.${metric}Hint`), box);
        const list = el('div', 'tiers');
        if (!tiers.length) list.append(el('span', 'calc', t('settings.hl.none')));
        tiers.forEach((tier, i) => {
          const line = el('div', 'tier');
          line.style.setProperty('--hl', HIGHLIGHT_COLORS[tier.color]);
          const input = el('input', 'field num');
          input.type = 'text';
          input.value = formatUnits(tier.min, uiLang);
          input.setAttribute('aria-label', t('settings.hl.min', { name: t(`settings.hl.${metric}`), n: i + 1 }));
          input.addEventListener('keydown', (e) => e.stopPropagation());
          input.addEventListener('change', () => {
            const n = parseAmount(input.value);
            if (n > 0) {
              // Nothing is drawn again here: this comes on the press of a click elsewhere, whose button must still be there.
              tier.min = n;
              set(SPY_HIGHLIGHT_KEY, { ...highlights(store.get<unknown>(SPY_HIGHLIGHT_KEY, null)), [metric]: tiers });
            }
            input.value = formatUnits(tier.min, uiLang);
            hlStatus.textContent = n > 0 ? '' : t('settings.hl.bad');
          });
          const sw = el('span', 'swatches');
          sw.setAttribute('role', 'group');
          sw.setAttribute('aria-label', t('settings.hl.color'));
          for (const c of HL_COLORS) {
            const b = el('button', 'swatch');
            b.type = 'button';
            b.style.setProperty('--hl', HIGHLIGHT_COLORS[c]);
            b.title = t(`settings.color.${c}`);
            b.setAttribute('aria-label', t(`settings.color.${c}`));
            b.setAttribute('aria-pressed', String(c === tier.color));
            b.addEventListener('click', () => save(tiers.map((x, j) => (j === i ? { ...x, color: c } : x))));
            sw.append(b);
          }
          const del = el('button', 'mini');
          del.type = 'button';
          del.title = t('settings.hl.remove');
          del.setAttribute('aria-label', t('settings.hl.remove'));
          del.append(icon(doc, 'close', 14));
          del.addEventListener('click', () => save(tiers.filter((_, j) => j !== i)));
          line.append(el('span', 'from', t('settings.hl.from')), input, sw, del);
          list.append(line);
        });
        r.append(list);
        return r;
      };
      const hlStatus = el('div', 'status', status);
      hlStatus.setAttribute('role', 'status');
      body.append(
        group(t('settings.msgGroup'), icon(doc, 'note', 16)),
        row(t('settings.fold'), t('settings.foldHint'), yesNo(store.get<boolean>(FOLD_KEY, true), (v) => set(FOLD_KEY, v))),
        group(t('spy.title'), icon(doc, 'eye', 16)),
        row(t('settings.sim'), t('settings.simHint'), choice(tools, simTool(store.get<string>(SIM_KEY, 'osims')), (v) => set(SIM_KEY, v))),
        row(t('settings.simShips'), t('settings.simShipsHint'), simChips()),
        row(t('settings.shared'), t('settings.sharedHint'), yesNo(store.get<boolean>(SPY_SHARED_KEY, true), (v) => set(SPY_SHARED_KEY, v))),
        group(t('settings.hlGroup'), icon(doc, 'sliders', 16)),
        ...HL_METRICS.map(hlRow),
        hlStatus,
      );
    } else if (s === 'galaxy') {
      // Debris from this size up is lit in the galaxy and in the targets bar: "1M", "500k", "2,5G".
      const current = store.get<number>(BIG_DEBRIS_KEY, BIG_DEBRIS);
      const box = el('span', 'control');
      const input = el('input', 'field');
      input.type = 'text';
      input.value = formatUnits(current, uiLang);
      input.setAttribute('aria-label', t('settings.bigDebris'));
      input.addEventListener('keydown', (e) => e.stopPropagation());
      input.addEventListener('change', () => {
        const n = parseAmount(input.value);
        if (n > 0) store.set(BIG_DEBRIS_KEY, n);
        input.value = formatUnits(store.get<number>(BIG_DEBRIS_KEY, BIG_DEBRIS), uiLang);
        st.textContent = n > 0 ? t('settings.bigDebrisSaved', { n: n.toLocaleString(uiLang) }) : t('settings.bigDebrisBad');
      });
      box.append(input);
      const st = el('div', 'status', status);
      st.setAttribute('role', 'status');
      body.append(
        row(t('settings.dockTargets'), t('settings.dockTargetsHint'), choice(DOCK_TARGETS.map((v) => [v, t(`settings.dockTargets.${v}`)]), dockTargets(store.get(DOCK_TARGETS_KEY, 'top')), (v) => {
          store.set(DOCK_TARGETS_KEY, v);
          o.onDockChange?.();
        })),
        row(t('settings.bigDebris'), t('settings.bigDebrisHint'), box),
        st,
      );
    } else if (s === 'fleet' || s === 'expedition') {
      body.append(...fleetRows(s));
    } else if (s === 'bodies' && o.rules) {
      rulesPanel ??= bodyRulesPanel({ doc, store, t, locale: o.rules.locale, bodies: o.rules.bodies, bodyId: o.section === 'bodies' ? o.rules.bodyId : null, onChange: o.onFleetChange });
      body.append(rulesPanel);
    } else if (s === 'fleetsave' && o.rules) {
      savePanel ??= bodyRulesPanel({ doc, store, t, locale: o.rules.locale, bodies: o.rules.bodies, bodyId: o.section === 'fleetsave' ? o.rules.bodyId : null, onChange: o.onFleetChange, kind: 'fleetsave' });
      body.append(savePanel);
    } else if (s === 'keys') {
      body.append(...keyRows());
    } else if (s === 'team') {
      // PTRE and OStats Sync, the two teams' services, one under the other (OStats only where it can be reached).
      if (o.ostats) body.append(group('PTRE', icon(doc, 'chart', 14)));
      body.append(...ptreRows());
      if (o.ostats) body.append(group('OStats Sync', icon(doc, 'swap', 14)), ...ostatsRows(o.ostats));
    } else if (s === 'sync' && o.sync) {
      body.append(...syncRows(o.sync));
    } else if (s === 'guide' && o.guide) {
      body.append(...o.guide(draw));
    } else if (s === 'look' && o.theme) {
      const looks = <K extends string>(key: string, now: K, done?: () => void) => choice(
        (['auto', 'always', 'never'] as K[]).map((k) => [k, t(`settings.expStyle.${k}`)] as [K, string]), now,
        (v) => { store.set(key, v); done?.(); });
      body.append(
        themeCards(o.theme),
        group(t('settings.area.fleet'), icon(doc, 'fleet', 16)),
        row(t('settings.shortExpeditions'), t('settings.shortExpeditionsHint'), yesNo(store.get<boolean>(SHORT_EXPEDITIONS_KEY, false), (v) => { store.set(SHORT_EXPEDITIONS_KEY, v); o.onListsChange?.(); })),
        // Side by side with another tool: who draws, Future or the other (the figures are kept anyway).
        group(t('settings.lookGroup'), icon(doc, 'orbit', 16)),
        row(t('settings.orionLook'), t('settings.orionLookHint'), looks<OrionLook>(ORION_LOOK_KEY, store.get<OrionLook>(ORION_LOOK_KEY, 'always'), o.onOrionChange)),
        row(t('settings.expStyle'), t('settings.expStyleHint'), looks<ExpStyle>(EXP_STYLE_KEY, store.get<ExpStyle>(EXP_STYLE_KEY, 'auto'), o.onMailChange)),
      );
    } else {
      if (o.backup) {
        const { onExport, onImport, onImportStats } = o.backup;
        // One file field for both imports; `joining`: the statistics alone, joined.
        let joining = false;
        const picker = el('input');
        picker.type = 'file';
        picker.hidden = true;
        // OGLight's export has no extension: any file is accepted, the content decides.
        picker.title = t('settings.backupImportHint');
        picker.addEventListener('change', () => {
          const file = picker.files?.[0];
          picker.value = '';
          if (!file) return;
          file.text().then((text) => {
            const done = joining && onImportStats ? onImportStats(text) : onImport(text);
            status = typeof done === 'string' ? done : t('settings.backupRestored', { n: done });
            readAgain();
          }).catch(() => { status = t('settings.backupBad'); }).finally(draw);
        });
        const pick = (stats: boolean) => () => {
          joining = stats;
          picker.click();
        };
        /** Buttons side by side in one control. */
        const buttons = (list: [string, () => void][]) => {
          const box = el('span', 'control');
          for (const [label, fn] of list) {
            const b = el('button', 'seg', label);
            b.type = 'button';
            b.addEventListener('click', fn);
            box.append(b);
          }
          return box;
        };
        body.append(
          group(t('settings.update'), icon(doc, 'swap', 14)),
          updateRow(),
          group(t('settings.dataBackup'), icon(doc, 'upload', 14)),
          ...(onImportStats ? [row(t('settings.statsJoin'), t('settings.statsHint'), buttons([[t('settings.backupImport'), pick(true)]]))] : []),
          row(t('settings.backup'), t('settings.backupHint'), buttons([[t('settings.backupExport'), () => {
            status = t('settings.backupSaved', { n: onExport() });
            draw();
          }], [t('settings.backupImport'), pick(false)]])),
          row(t('settings.oglight'), t('settings.backupImportHint'), buttons([[t('settings.oglightImport'), pick(false)]])),
        );
        if (o.reset) body.append(group(t('settings.dataReset'), icon(doc, 'trash', 14)), ...resetRows(o.reset));
        // Universes left behind: everything Future keeps of one, deleted from this device (never the open one).
        const others = o.sync?.accounts().filter((a) => !a.open) ?? [];
        if (o.sync && others.length) {
          const sy = o.sync;
          body.append(group(t('settings.dataAccounts'), icon(doc, 'planet', 14)), el('div', 'notes', t('settings.forgetHint')));
          for (const a of others) {
            const box = el('span', 'control');
            const press = (label: string, fn: () => void, cls = '') => {
              const b = el('button', `seg ${cls}`.trim(), label);
              b.type = 'button';
              b.addEventListener('click', fn);
              box.append(b);
            };
            if (forgetAsk === a.id) {
              press(t('settings.forgetYes'), () => {
                forgetAsk = null;
                sy.forget(a.id);
                status = t('settings.forgetDone', { name: a.name });
                draw();
              }, 'confirm');
              press(t('settings.resetNo'), () => {
                forgetAsk = null;
                draw();
              });
            } else {
              press(t('settings.forgetDo'), () => {
                forgetAsk = a.id;
                status = '';
                draw();
              });
            }
            // Never synced: no other device has a copy to fall back on.
            body.append(row(a.name, a.synced ? accountDesc(a) : `${accountDesc(a)} · ${t('settings.forgetOnlyHere')}`, box));
          }
        }
        // Future's errors on this device (core/errors), to paste into a bug report. COMPLIANCE (AGENTS.md §1.9):
        // nothing is sent, «Copy» only puts the text on the player's clipboard.
        const errors = loggedErrors();
        const report = errorsReport(navigator.userAgent, uiLang);
        const diag = buttons([[t('settings.diagCopy'), () => {
          // Built at the click: an error logged while the window is open goes in too. No clipboard, or a refusal:
          // the text opens below, to select by hand.
          const copy = navigator.clipboard?.writeText(errorsReport(navigator.userAgent, uiLang)) ?? Promise.reject(new Error('no clipboard'));
          void copy.then(() => { status = t('settings.diagCopied'); }, () => { status = ''; diagOpen = true; }).finally(draw);
        }], [t('exp.clear'), () => {
          clearErrors();
          status = '';
          draw();
        }]]);
        // «Copy» always works: with no error it still gives the version and browser a bug report asks for.
        diag.querySelectorAll('button')[1]!.disabled = !errors.length;
        body.append(group(t('settings.diag'), icon(doc, 'warn', 14)), row(`Future ${loggedVersion()}`, errors.length ? t('settings.diagHint') : t('ptre.noErrors'), diag));
        // The very text «Copy» gives: the player sees what would go into the report.
        const list = fold(t('settings.diagCount', { n: errors.length }), diagOpen, 'fut-ptre-errors fut-diag');
        list.append(el('pre', '', report));
        body.append(list);
        const st = el('div', 'status', status);
        st.setAttribute('role', 'status');
        // The hidden file field last: between the rows it would split their box without a gap.
        body.append(st, picker);
      }
      if (o.notes?.length) body.append(el('div', 'notes', o.notes.join(' · ')));
    }
  };

  // Built once: the head with the search, the sidebar and the page. A redraw refills the sidebar and the
  // page only, so the search keeps its focus while typing and the page its scroll after a choice.
  const head = el('div', 'head');
  const titles = el('div', 'titles');
  titles.append(el('h2', '', t('toolbar.settings')));
  const close = el('button', 'close');
  close.type = 'button';
  close.title = t('fleet.close');
  close.setAttribute('aria-label', t('fleet.close'));
  close.append(icon(doc, 'close', 16));
  close.addEventListener('click', () => closeSettings(doc));
  const search = el('input', 'search');
  search.type = 'search';
  search.autocomplete = 'off';
  search.placeholder = t('settings.search');
  search.setAttribute('aria-label', t('settings.search'));
  search.addEventListener('keydown', (e) => e.stopPropagation());
  search.addEventListener('input', () => {
    page.scrollTop = 0;
    draw();
  });
  head.append(titles, search);
  if (o.onHelp) {
    head.append(helpButton(doc, t('tour.help'), () => {
      // The guide walks the list of sections, hidden on a phone's page; the sync's own stays on its page.
      if (section !== 'sync' && atPage) {
        search.value = '';
        atPage = false;
        draw();
      }
      o.onHelp?.(section);
    }));
  }
  head.append(close);
  const shell = el('div', 'shell');
  const nav = el('nav', 'nav');
  nav.setAttribute('aria-label', t('toolbar.settings'));
  const page = el('div', 'page');
  shell.append(nav, page);
  panel.replaceChildren(head, shell);
  // On a narrow window (a phone) one column: the list of sections, or the page with its «Back».
  let atPage = !!o.section;
  const go = (s: Section) => {
    section = s;
    status = '';
    osyncStatus = '';
    listening = null;
    store.set(TAB_KEY, s);
    search.value = '';
    atPage = true;
    page.scrollTop = 0;
    draw();
    // The sidebar was drawn again: the keyboard stays on the section just opened (hidden on a phone's page).
    nav.querySelector<HTMLButtonElement>('.item[aria-current="page"]')?.focus({ preventScroll: true });
  };
  // Up and down walk the sidebar, as in a list.
  nav.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    const items = Array.from(nav.querySelectorAll<HTMLButtonElement>('.item'));
    const i = items.indexOf(root.activeElement as HTMLButtonElement);
    if (i < 0) return;
    e.preventDefault();
    e.stopPropagation();
    items[(i + (e.key === 'ArrowDown' ? 1 : items.length - 1)) % items.length]!.focus();
  });

  /** The planets' and moons' rules are a panel of their own, kept open between redraws: found by its titles. */
  const PANEL_TITLES: Partial<Record<Section, string[]>> = {
    bodies: ['fleet.rules.masters', 'fleet.reserveUseTitle', 'fleet.skipUseTitle', 'fleet.rules.values'],
    fleetsave: ['fleet.save.listTitle'],
  };
  /** Every row whose name or note holds the words typed, every row of a group whose title does; a section by its name. */
  const results = (query: string): HTMLElement[] => {
    const out: HTMLElement[] = [];
    for (const s of sections) {
      const name = t(`settings.section.${s}`);
      const found = matches([name, ...(PANEL_TITLES[s] ?? []).map((k) => t(k))].join(' '), query);
      const box = el('div');
      if (!PANEL_TITLES[s]) fill(s, box);
      const hits: HTMLElement[] = [];
      let inGroup = false;
      for (const n of Array.from(box.querySelectorAll<HTMLElement>('.group, .row, .keyrow'))) {
        if (n.classList.contains('group')) inGroup = matches(n.textContent ?? '', query);
        else if (inGroup || matches(Array.from(n.querySelectorAll('.name, .desc'), (x) => x.textContent ?? '').join(' '), query)) hits.push(n);
      }
      if (!hits.length && !found) continue;
      const open = el('button', 'hit', name);
      open.type = 'button';
      open.append(icon(doc, 'next', 14));
      open.addEventListener('click', () => go(s));
      out.push(open, ...hits);
    }
    return out.length ? out : [el('p', 'empty', t('settings.searchNone'))];
  };

  const FOCUSABLE = 'button, input, select, summary, a[href]';
  const draw = () => {
    // The page is drawn again: the keyboard goes back to the control it was on.
    const at = root.activeElement && page.contains(root.activeElement) ? [...page.querySelectorAll(FOCUSABLE)].indexOf(root.activeElement) : -1;
    const query = search.value.trim();
    const title = el('div', 'pagehead');
    const back = el('button', 'back');
    back.type = 'button';
    back.append(icon(doc, 'back', 16), doc.createTextNode(t('tour.back')));
    back.addEventListener('click', () => {
      search.value = '';
      atPage = false;
      draw();
      nav.querySelector<HTMLButtonElement>('.item[aria-current="page"]')?.focus();
    });
    title.append(back, el('h3', '', query ? t('settings.search') : t(`settings.section.${section}`)));
    page.replaceChildren(title);
    if (query) page.append(...results(query));
    else fill(section, page);
    if (at >= 0) page.querySelectorAll<HTMLElement>(FOCUSABLE)[at]?.focus({ preventScroll: true });

    nav.replaceChildren();
    for (const [area, list] of AREAS) {
      const shown = list.filter((s) => sections.includes(s));
      if (!shown.length) continue;
      nav.append(el('div', 'area', t(`settings.area.${area}`)));
      for (const s of shown) {
        const on = !query && s === section;
        const b = el('button', 'item', t(`settings.section.${s}`));
        b.type = 'button';
        b.dataset.section = s;
        if (on) b.setAttribute('aria-current', 'page');
        b.addEventListener('click', () => go(s));
        nav.append(b);
        // The section in use lists its groups: one click brings each to the top of the page.
        const heads = on ? Array.from(page.querySelectorAll<HTMLElement>('.group, h5.fut-fsec')) : [];
        if (heads.length < 2) continue;
        const subs = el('div', 'subs');
        heads.forEach((h, i) => {
          const a = el('button', 'subitem', h.textContent ?? '');
          a.type = 'button';
          // Looked up at the click: a panel (Riserve: Planets or Moons) may have drawn its headings again.
          a.addEventListener('click', () => {
            const now = page.querySelectorAll<HTMLElement>('.group, h5.fut-fsec')[i];
            const folded = now?.closest('details');
            if (folded) folded.open = true;
            if (now) page.scrollTop = now.offsetTop - 8;
          });
          subs.append(a);
        });
        nav.append(subs);
      }
    }
    shell.classList.toggle('at-page', atPage || !!query);
  };
  draw();

  keyHandler = (e: KeyboardEvent) => {
    if (listening) return capture(e);
    if (e.key !== 'Escape') return;
    // A search under way is cleared first; the next Escape closes.
    if (search.value) {
      search.value = '';
      draw();
    } else closeSettings(doc);
  };
  doc.addEventListener('keydown', keyHandler, true);
}
