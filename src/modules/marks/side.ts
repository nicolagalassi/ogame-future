import { FLAG_COLORS, SCORE_COLORS, tint, WINDOW_TOKENS } from '../../core/sheet';
/**
 * Targets side bar, after OGLight's side panel: it stays open on the left while the player moves in
 * the galaxy, and across pages. Lists the flagged players (one tab per flag, plus the ones opened
 * lately), by rank with their status; a player's sheet shows points and every planet and moon with
 * the fleet last spied, activity and the age of the last galaxy reading, before any ranking. A click on coordinates (or the M key)
 * shows that system in the galaxy view.
 *
 * Drawn like the planet menu: dense rows, hairline borders, the cyan frame on the current system.
 *
 * COMPLIANCE:
 * - Data: Future's own (marks, positions read from the galaxy the game drew) plus the universe's
 *   public API (playerData, players.xml: reason 'user-view', cached, no cookies, no game activity).
 * - Coordinates load the system with the game's own galaxy loader (`loadContentNew`, the same call
 *   as its arrows) or open the galaxy page: one click or key = one navigation, never a chain.
 * - No probe button (§1.5.1): the activity cells open the game's fleet page on that planet or moon,
 *   where the player picks mission and ships and presses Send, as OGLight's side panel does.
 */
import { fleetOf, splitMilitary } from '../../engines/military';
import { linksView } from './links';
import { onTouchBar, TOUCH_ID } from '../shortcuts';
import { highscoreHref } from '../../core/game-links';
import { latestScores, RANKS_KEY, type SeenRanks } from '../../engines/live-ranks';
import { ostatsUrl } from '../footer-links';
import { ZOOMED_OUT } from '../../core/viewport';
import { icon, type IconName } from '../../core/icons';
import type { NetworkGuard } from '../../core/guard';
import type { Store } from '../../core/storage';
import { formatUnits } from '../../core/format';
import { pageWindow, SHIPS_INFO_KEY, type ShipsInfo } from '../../data/fleet-dispatcher';
import { PLAYER_SCORES_KEY, playerScores, SCORE_TYPES, type PlayerScores, type ScoreType } from '../../data/player-api';
import { UNIVERSE_PLAYERS_KEY, universePlayers, type UniversePlayers } from '../../data/universe-players';
import { tableSystem } from '../../data/galaxy';
import { PLAYER_STATUS_KEY, statusOf, type SeenStatuses } from '../../engines/player-status';
import { ranksKey, universeRanks, type UniverseRanks } from '../../data/universe-ranks';
import { asFlag, FLAGS, loadMarks, MARKS_KEY, mergeOsyncTargets, mergePtreTargets, notePlayer, ptreTargets, rememberRecent, renamePlayers, type Flag, type Marks } from '../../engines/marks';
import { ageParts, gonePlanetsOf, nextCoords, planetsByPlayer, planetsOf, type PlanetLine, POSITIONS_KEY, POSITIONS_SURE_KEY, type Positions, type Seen, type SeenActivity } from '../../engines/positions';
import { beginRound, FRESH_CHOICES, loadRound, planRound, ROUND_KEY, visit, type Round, type RoundPlan } from '../../engines/round';
import { latestSpies, SPY_BOARD_KEY, spyKey, type SpyBoard, type SpyEntry } from '../../engines/raids';
import { flagButton, markIcon, MARKS_CSS } from './picker';
import { mergePtrePlanets } from '../../engines/ptre-galaxy';
import { OSYNC_ORIGIN, OSYNC_PULLS_KEY, OSYNC_SCOPES, osyncConnected, osyncHours, osyncNextAsk, osyncPlayerPlanets, osyncTargets, osyncUniverse, type OsyncHours, type OsyncPull, type OsyncScope } from '../../data/ostats-sync';
import { ASTRO_KEY, coloniesFor, type PtreAstro, PTRE_FRAMES, PTRE_TARGETS_PAGE, ptrePlayerInfo, ptrePlayerPlanets, ptreProfileUrl, ptreSyncTargets, teamKeyOf, type PtreDeps, type PtreFrame, type PtrePlayer } from '../../data/ptre';
import { shipName } from '../../data/ship-icons';
import { el as h } from '../../core/dom';

type T = (key: string, vars?: Record<string, string | number>) => string;

export const SIDE_ID = 'fut-side';
export const SIDE_W = 390;
const VIEW_KEY = 'marks.view';
/** Debris from which a field is worth a second look (set in the settings, galaxy section). */
export const BIG_DEBRIS_KEY = 'galaxy.bigDebris';
export const BIG_DEBRIS = 1_000_000;
const HOUR = 3_600_000;

interface View {
  open: boolean;
  /** A flag's list, the players opened lately, or the useful links. */
  flagTab: Flag | 'recent' | 'links';
  /** Player whose sheet is open. */
  player: number | null;
  sort: Sort;
  /** Points and ranks unfolded on the sheet. */
  points: boolean;
}

/** The order of a flag's list: who has a fleet, who was not looked at for longest, by name, by rank. */
const SORTS = ['fleet', 'check', 'name', 'rank'] as const;
type Sort = (typeof SORTS)[number];

export interface SideOptions {
  doc: Document;
  store: Store;
  guard: NetworkGuard;
  t: T;
  locale: string;
  /** The team's PTRE (Settings › PTRE): the player sheet's «PTRE» button, only while a team key is saved. */
  ptre?: PtreDeps;
}

let last: SideOptions | null = null;
/** PTRE on the player sheet: whose panel is open, the frame picked, the answers already read this page. */
let ptreOpen: number | null = null;
let ptreFrame: PtreFrame = 'week';
const ptreAnswers = new Map<string, { info: PtrePlayer | null; message: string } | 'loading'>();
/** The PTRE target sync: under way, or what it last said (this page only). */
let ptreSync: { busy: boolean; ok: boolean; text: string } | null = null;
/** OStats Sync «Hours» on the player sheet: whose panel is open, the view picked, the answers read this page. */
let hoursOpen: number | null = null;
let hoursScope: OsyncScope = 'all';
const hoursAnswers = new Map<string, { hours: OsyncHours | null; message: string } | 'loading'>();
/** The same for the OStats Sync targets (this page only). */
let osyncSync: { busy: boolean; ok: boolean; text: string } | null = null;
/** Player sheet data already fetched this page (no second request while redrawing). */
const sheetData = new Map<number, PlayerScores | null>();
let uni: UniversePlayers | null = null;
let uniAsked = new WeakSet<Store>();
/** OStats Sync in this page: the sheets asking now, and how many positions each answer added or changed. */
const osyncBusy = new Set<number>();
const osyncAdded = new Map<number, number>();
/** Players whose folded «No longer theirs» the player unfolded in this page. */
const goneOpen = new Set<number>();
/** Test helper: forget the statuses read in this page. */
export function resetSideCache(): void {
  osyncBusy.clear();
  osyncAdded.clear();
  goneOpen.clear();
  loadingSince = 0;
  uni = null;
  uniAsked = new WeakSet();
  followed = '';
  roundOptions = false;
  ranksLoading = false;
  ptreAnswers.clear();
  ptreSync = null;
  osyncSync = null;
  sheetData.clear();
  ptreOpen = null;
  ptreFrame = 'week';
  hoursOpen = null;
  hoursScope = 'all';
  hoursAnswers.clear();
}
/** One read of the ranks at a time (the list redraws often). */
let ranksLoading = false;
/** The round's settings unfolded (this page only). */
let roundOptions = false;
/** Which status colours a name, most telling first. */
const STATUS_ORDER = ['banned', 'vacation', 'longinactive', 'inactive', 'outlaw', 'admin'];

const SCORE_LOOK: [ScoreType, IconName, string][] = [
  ['total', 'star', SCORE_COLORS.total], ['economy', 'swap', SCORE_COLORS.economy], ['research', 'eye', SCORE_COLORS.research],
  ['lifeform', 'user', SCORE_COLORS.lifeform], ['military', 'fleet', SCORE_COLORS.military],
];

const CSS = `
/* Window tokens (core/sheet.ts) for every surface this sheet styles. */
:host { ${WINDOW_TOKENS} }
:host { all: initial; }
* { box-sizing: border-box; }
/* As wide as the room left of the game's page allows, between 300 and ${SIDE_W}px (--w, set from the page). */
.side {
  container-type: inline-size;
  position: fixed; left: 0; top: 0; bottom: 0; z-index: 1000000; width: var(--w, ${SIDE_W}px); max-width: 100vw; display: flex; flex-direction: column; gap: 6px;
  padding: 8px; background: var(--raised); border-right: 0; box-shadow: 6px 0 24px ${tint('shade', 45)};
  font: 12px/1.3 var(--body); color: var(--text-2); font-variant-numeric: tabular-nums; overflow: hidden;
}
:host([data-phone]) .side { left: var(--x); top: var(--y); bottom: auto; height: var(--h); max-width: none; transform: scale(var(--k)); transform-origin: 0 0; box-shadow: 0 -6px 24px ${tint('shade', 60)}; }
:host([data-phone]) .side > .foot, :host([data-phone]) .side .foot kbd { display: none; }
:host([data-phone]) .scroll > :is(.fold, .note, .actions) { margin-top: 6px; }
button, input, textarea { font: inherit; color: inherit; }
button:focus-visible, a:focus-visible, input:focus-visible, textarea:focus-visible { outline: 2px solid var(--accent); outline-offset: -2px; }
.mono, .coords, .num { font-family: var(--display); font-stretch: condensed; }

/* Head: back, who or what, close, on the board's band (as the windows). */
.head { display: flex; align-items: center; gap: 4px; min-height: 40px; margin: -8px -8px 0; padding: 0 4px; background: var(--band); }
.title { flex: 1; min-width: 0; display: flex; align-items: center; justify-content: center; gap: 6px; font: var(--fut-t-display-weight, 600) var(--fut-t-display-stretch, condensed) 17px var(--display); color: var(--text); white-space: nowrap; overflow: hidden; }
.title .name { overflow: hidden; text-overflow: ellipsis; }
.title a { color: var(--on-band); font-weight: 400; font-size: 13px; text-decoration: none; }
@media (hover: hover) and (pointer: fine) { .title a:hover { color: var(--accent-hi); } }
.ib { display: inline-flex; align-items: center; justify-content: center; width: 30px; height: 30px; padding: 0; border: 0; border-radius: calc(4px * var(--fut-t-round, 1)); background: none; color: var(--on-band); cursor: pointer; flex: none; text-decoration: none; }
@media (hover: hover) and (pointer: fine) { .ib:hover { background: var(--band-2); color: var(--text); } }

/* Tabs and filters. */
.chips { display: flex; flex-wrap: wrap; gap: 3px; }
.chip { display: inline-flex; align-items: center; justify-content: center; gap: 4px; flex: 1 0 auto; min-width: 30px; height: 28px; padding: 0 6px; border-radius: calc(4px * var(--fut-t-round, 1)); border: 0; background: var(--surface); color: var(--text-2); cursor: pointer; }
@media (hover: hover) and (pointer: fine) { .chip:hover { background: var(--hover); } }
.chip[aria-pressed="true"] { background: var(--hover); color: var(--text); box-shadow: inset 0 2px 0 currentColor; }
.chip .n { font: var(--fut-t-display-weight, 600) var(--fut-t-display-stretch, condensed) 13px var(--display); color: var(--text); }

/* Scores: what the number is, the number, the rank. Three per line. */
.scores { display: grid; grid-template-columns: repeat(6, minmax(0, 1fr)); gap: 2px; flex: none; }
.score { grid-column: span 2; }
.score { display: flex; flex-direction: column; gap: 1px; min-width: 0; padding: 6px 8px 7px; background: var(--surface); }
.score .k { display: flex; align-items: center; gap: 5px; color: var(--label); font-size: 12px; white-space: nowrap; overflow: hidden; }
.score b { font: var(--fut-t-display-weight, 600) var(--fut-t-display-stretch, condensed) 17px/19px var(--display); color: var(--text); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.score i { font: normal var(--fut-t-display-stretch, condensed) 12px var(--display); color: var(--label); }
/* The game's own pages about this player. */
.actions { display: grid; grid-auto-flow: column; grid-auto-columns: 1fr; gap: 2px; flex: none; }
.actions a { display: flex; align-items: center; justify-content: center; gap: 6px; height: 30px; padding: 0 4px; border-radius: calc(4px * var(--fut-t-round, 1)); background: var(--surface); color: var(--text-2); text-decoration: none; white-space: nowrap; overflow: hidden; }
@media (hover: hover) and (pointer: fine) { .actions a:hover { background: var(--hover); color: var(--text); } }
.actions button { all: unset; display: flex; align-items: center; justify-content: center; gap: 6px; height: 30px; padding: 0 4px; border-radius: calc(4px * var(--fut-t-round, 1)); background: var(--surface); color: var(--text-2); white-space: nowrap; overflow: hidden; cursor: pointer; }
@media (hover: hover) and (pointer: fine) { .actions button:hover { background: var(--hover); color: var(--text); } }
.actions a, .actions button { transition: transform 160ms cubic-bezier(0.23, 1, 0.32, 1); }
.actions a:active, .actions button:active { transform: scale(0.97); }
.actions button[aria-expanded="true"] { background: var(--hover); color: var(--text); box-shadow: inset 0 2px 0 var(--accent); }
/* PTRE: the player's activity through the day and the team's best report on them. */
.ptre { display: flex; flex-direction: column; gap: 6px; margin-bottom: 6px; padding: 8px; border-radius: calc(4px * var(--fut-t-round, 1)); background: var(--surface); }
.ptre .chips .chip { min-width: 0; font-size: 11px; background: var(--raised); }
@media (hover: hover) and (pointer: fine) { .ptre .chips .chip:hover { background: var(--hover); } }
.ptre .lbl { color: var(--label); font-size: 11px; }
.ptre .bars { display: flex; align-items: flex-end; gap: 2px; height: 44px; padding-top: 2px; }
.ptre .bar { flex: 1 1 0; min-width: 0; height: max(3px, calc(var(--h) * 100%)); border-radius: calc(2px * var(--fut-t-round, 1)) calc(2px * var(--fut-t-round, 1)) 0 0; background: var(--fresh); }
.ptre .bar.mid { background: var(--warm); } .ptre .bar.hot { background: var(--old); }
.ptre .bar.none { background: var(--line-strong); }
.ptre .axis { display: flex; justify-content: space-between; color: var(--quiet); font: var(--fut-t-display-stretch, condensed) 11px var(--display); }
.ptre .best { display: flex; flex-direction: column; gap: 4px; padding-top: 6px; border-top: 1px solid var(--line-soft); }
.ptre .best b { color: var(--text); font: var(--fut-t-display-weight, 600) var(--fut-t-display-stretch, condensed) 14px var(--display); }
.ptre .ships { display: flex; flex-wrap: wrap; gap: 2px 10px; color: var(--text-2); }
.ptre .ships span b { font-size: 13px; }
.ptre .links { display: flex; gap: 10px; }
.ptre .links a { color: var(--accent); text-decoration: none; } .ptre .links a:hover { color: var(--accent-hi); }
.ptre .msg { color: var(--label); line-height: 1.4; } .ptre .msg.err { color: var(--old); }
/* The PTRE list: sync with the team's target list, manage it on PTRE. */
.psync { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 10px; padding: 6px 8px; border-radius: calc(4px * var(--fut-t-round, 1)); background: var(--surface); flex: none; }
.psync button { all: unset; display: inline-flex; align-items: center; gap: 6px; height: 28px; padding: 0 10px; border-radius: calc(4px * var(--fut-t-round, 1)); background: var(--raised); color: var(--text); cursor: pointer; transition: transform 160ms cubic-bezier(0.23, 1, 0.32, 1); }
.psync button:hover { background: var(--hover); } .psync button:active { transform: scale(0.97); }
.psync button[aria-busy="true"] { opacity: 0.5; cursor: progress; }
.psync a { color: var(--accent); text-decoration: none; } .psync a:hover { color: var(--accent-hi); }
.psync .msg { flex-basis: 100%; color: var(--label); font-size: 11px; line-height: 1.4; } .psync .msg.err { color: var(--old); }
/* The player's note. */
.note { display: flex; align-items: flex-start; gap: 6px; padding: 6px 8px; border-radius: calc(4px * var(--fut-t-round, 1)); background: var(--surface); flex: none; }
.note svg { flex: none; margin-top: 3px; color: var(--warn); }
.note textarea { flex: 1; min-width: 0; min-height: 20px; max-height: 120px; padding: 2px 0; border: 0; background: none; color: var(--text); resize: vertical; line-height: 1.4; field-sizing: content; }
.note textarea::placeholder { color: var(--quiet); }
.note textarea:focus { outline: none; }
.note:focus-within { box-shadow: inset 0 0 0 1px var(--accent); }
.note.off { color: var(--label); }


/* Lists: printed on the board, a hairline between rows, the pawn's top edge on the system on screen. */
.scroll { flex: 1; min-height: 0; overflow-y: auto; overscroll-behavior: contain; scrollbar-color: var(--line-strong) var(--bg); scrollbar-width: thin; }
.pl, .ps { border-radius: calc(4px * var(--fut-t-round, 1)); background: var(--surface); overflow: hidden; }
.cols, .row { display: grid; align-items: center; gap: 6px; min-height: 28px; padding: 0 6px; }
.cols { min-height: 24px; color: var(--on-band); font-size: 11px; background: var(--band); }
.row + .row { border-top: 1px solid var(--line-soft); }
.row.gap { border-top-color: var(--line-strong); }
@media (hover: hover) and (pointer: fine) { .row:hover { background: var(--hover); } }
.row.active { background: var(--hover); box-shadow: inset 0 2px 0 var(--accent); }
.pl .cols, .pl .row, .ps .pl .cols, .ps .pl .row { grid-template-columns: minmax(68px, 1fr) 44px 50px 36px 36px 30px; gap: 4px; min-height: 30px; }
.ps .cols, .ps .row { grid-template-columns: minmax(0, 1fr) 50px 34px 34px 26px; min-height: 34px; }
.pl .cols, .ps .cols, .ps .pl .cols { min-height: 24px; }
/* The planets of the player the round is on, open under their line. */
.ps .pl { border-radius: 0; background: var(--bg); }
.ps .pl .cols { background: none; color: var(--label); }
/* In the list several players can share the system on screen: a line over each read as a stray divider. */
.ps > .row.active { box-shadow: none; }
.ps .row.current { background: var(--hover); }
.ps .row.current .pname { font-size: 14px; }
.row.away .cell-r { opacity: .55; }
/* The sheet's first line: what an attacker asks before anything else. */
.sum { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 2px; flex: none; }
.sum > div { min-width: 0; padding: 5px 7px 6px; background: var(--surface); }
.sum .k { display: flex; align-items: center; gap: 4px; color: var(--label); font-size: 11px; white-space: nowrap; overflow: hidden; }
.sum b, .sum .age { display: block; text-align: left; font: var(--fut-t-display-weight, 600) var(--fut-t-display-stretch, condensed) 17px/20px var(--display); color: var(--text); white-space: nowrap; }
.sum .age.fresh { color: var(--fresh); } .sum .age.warm { color: var(--warm); } .sum .age.old { color: var(--old); } .sum .age.none { color: var(--quiet); }
/* A spied fleet never without its age: under the figure, in the age's colour. */
.cell-r.spied { display: flex; flex-direction: column; align-items: flex-end; line-height: 13px; color: var(--text); }
.spied .age { font-size: 11px; line-height: 13px; }
/* Debris is there to notice a change: quiet, lit only when it is not what it was at the last look. */
.debris { display: flex; align-items: center; justify-content: flex-end; gap: 1px; }
.debris.changed { color: var(--warn); font-weight: 700; }
.debris.down svg { transform: rotate(180deg); }
/* Points and ranks: one line until asked for. */
.fold { flex: none; background: var(--surface); border-radius: calc(4px * var(--fut-t-round, 1)); overflow: hidden; }
.fold summary { display: flex; align-items: center; gap: 6px; min-height: 28px; padding: 0 8px; cursor: pointer; list-style: none; }
.fold summary::-webkit-details-marker { display: none; }
.fold summary:focus-visible { outline: 2px solid var(--accent); outline-offset: -2px; }
.fold summary svg { color: var(--label); }
.fold[open] summary svg { transform: rotate(180deg); }
.fold summary i { margin-left: auto; font: normal var(--fut-t-display-stretch, condensed) 13px var(--display); color: var(--label); }
@media (hover: hover) and (pointer: fine) { .fold summary:hover { background: var(--hover); } }
.sort { display: flex; flex-wrap: wrap; align-items: center; gap: 0 12px; padding: 0 4px; color: var(--label); flex: none; }
.sort button { all: unset; padding: 5px 0; cursor: pointer; }
.sort button:hover, .sort button[aria-pressed="true"] { color: var(--text); }
.sort button[aria-pressed="true"] { box-shadow: inset 0 -2px 0 var(--accent); }
.sort button:focus-visible { outline: 2px solid var(--accent); outline-offset: 1px; }
/* The round of the whole list. */
.round { display: flex; flex-direction: column; gap: 6px; padding: 7px 8px; border-radius: calc(4px * var(--fut-t-round, 1)); background: var(--surface); flex: none; }
.round .line { display: flex; align-items: center; gap: 8px; min-height: 28px; }
.round label { display: flex; align-items: center; gap: 8px; min-width: 0; color: var(--text); cursor: pointer; }
.round .sw { all: unset; position: relative; flex: none; width: 28px; height: 16px; border-radius: calc(8px * var(--fut-t-round, 1)); background: var(--line-strong); cursor: pointer; transition: background-color 160ms ease; }
.round .sw::after { content: ''; position: absolute; left: 2px; top: 2px; width: 12px; height: 12px; border-radius: calc(6px * var(--fut-t-round, 1)); background: var(--text); transition: transform 160ms cubic-bezier(0.23, 1, 0.32, 1); }
.round .sw:checked { background: var(--accent); } .round .sw:checked::after { transform: translateX(12px); background: var(--on-accent); }
.round .sw:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
.round .count { margin-left: auto; white-space: nowrap; color: var(--label); font: var(--fut-t-display-stretch, condensed) 13px var(--display); }
.round .count b { color: var(--text); font-size: 17px; font-weight: 600; }
.round .go { all: unset; display: inline-flex; align-items: center; gap: 5px; height: 28px; padding: 0 10px; border-radius: calc(4px * var(--fut-t-round, 1)); background: var(--accent); color: var(--on-accent); font-weight: 700; cursor: pointer; transition: transform 120ms cubic-bezier(0.23, 1, 0.32, 1); }
@media (hover: hover) and (pointer: fine) { .round .go:hover { background: var(--accent-hi); } }
.round .go:active { transform: scale(0.97); }
.round .go:focus-visible { outline: 2px solid var(--text); outline-offset: 1px; }
.round .track { height: 3px; background: var(--line); } .round .track i { display: block; height: 3px; background: var(--accent); }
.round .where2 { display: flex; align-items: center; gap: 6px; color: var(--label); }
.round .where2 span { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.round .where2 span::first-letter { text-transform: uppercase; }
.round .where2 b { color: var(--text-2); font-weight: 600; }
.round .where2 .ib { width: 26px; height: 24px; color: var(--label); }
.round .opts { display: flex; flex-direction: column; gap: 6px; padding-top: 6px; border-top: 1px solid var(--line-soft); }
.round .opts label { justify-content: space-between; color: var(--text-2); }
.round .opts input { accent-color: var(--accent); width: 16px; height: 16px; margin: 0; }
.round .opts select { flex: none; height: 26px; padding: 0 4px; border: 1px solid var(--line-strong); border-radius: calc(4px * var(--fut-t-round, 1)); background: var(--raised); color: var(--text); font: inherit; }
.round .opts p { margin: 0; color: var(--label); font-size: 11px; line-height: 1.4; }
@media (pointer: coarse) { .round .go { height: 34px; } .sort button { padding: 8px 0; } .round .where2 .ib { width: 34px; height: 30px; } }
@media (prefers-reduced-motion: reduce) { .round .sw, .round .sw::after, .round .go { transition: none; } }
/* Links tab: a heading per group, then one line per site (name, what it is, its address). */
.links-tab { display: flex; flex-direction: column; gap: 4px; }
.lk-h { margin: 8px 2px 2px; color: var(--label); font: var(--fut-t-display-weight, 600) var(--fut-t-display-stretch, condensed) 12px var(--display); }
.lk { margin: 0; padding: 0; list-style: none; border-radius: calc(4px * var(--fut-t-round, 1)); background: var(--surface); overflow: hidden; }
.lk li + li { border-top: 1px solid var(--line-soft); }
.lk-a { display: grid; grid-template-columns: minmax(0, 1fr) auto; column-gap: 8px; padding: 6px 8px; color: var(--text); text-decoration: none; }
.lk-a:hover, .lk-a:focus-visible { background: var(--hover); }
.lk-a:hover b, .lk-a:focus-visible b { color: var(--accent); }
.lk-a b { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.lk-u { grid-row: 1; grid-column: 2; color: var(--quiet); font-size: 11px; }
.lk-d { grid-column: 1 / -1; color: var(--label); font-size: 11px; }
.idx { color: var(--quiet); font: var(--fut-t-display-stretch, condensed) 12px var(--display); text-align: right; }
.coords { all: unset; display: inline-flex; align-items: center; gap: 3px; padding: 2px 3px; border-radius: calc(3px * var(--fut-t-round, 1)); color: var(--text); font: var(--fut-t-display-weight, 600) var(--fut-t-display-stretch, condensed) 14px var(--display); cursor: pointer; white-space: nowrap; }
@media (hover: hover) and (pointer: fine) { .coords:hover { background: var(--band-2); color: var(--accent-hi); } }
.row.active .coords { color: var(--accent); }
.coords.new::after { content: ''; width: 5px; height: 5px; border-radius: 50%; background: var(--accent); }
.coords.recheck::after { content: '?'; color: var(--warn); }
.where { display: inline-flex; align-items: center; gap: 2px; min-width: 0; }
.home { flex: none; color: var(--warn); }
.pn { min-width: 0; color: var(--label); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.cell-r { text-align: right; font: var(--fut-t-display-stretch, condensed) 13px var(--display); color: var(--quiet); white-space: nowrap; overflow: hidden; }
.cols .cell-r { font: inherit; color: inherit; }
.cell-r.has { color: var(--text-2); }
.txt { min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; color: var(--text); }
.txt .who { color: var(--label); }
.who2 { display: flex; flex-direction: column; min-width: 0; padding: 3px 0; }
.pname { all: unset; min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; color: var(--text); font-weight: 700; cursor: pointer; }
.pname:hover, .pname:focus-visible { color: var(--accent); }
.pnote { color: var(--label); font-size: 11px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.rank { color: var(--label); font: var(--fut-t-display-stretch, condensed) 12px var(--display); }
.pline { display: flex; align-items: baseline; gap: 5px; min-width: 0; }
.pline .pname { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.pst { flex: none; font: var(--fut-t-display-stretch, condensed) 12px var(--display); color: var(--label); }
.act { display: inline-flex; align-items: center; justify-content: flex-end; gap: 2px; height: 22px; padding: 0 2px; border-radius: calc(3px * var(--fut-t-round, 1)); font: var(--fut-t-display-weight, 600) var(--fut-t-display-stretch, condensed) 13px var(--display); text-decoration: none; color: var(--quiet); }
.act svg { color: var(--quiet); flex: none; }
@media (hover: hover) and (pointer: fine) { a.act:hover { background: var(--hover); } }
.act.on { color: var(--old); } .act.mid { color: var(--warm); } .act.off { color: var(--fresh); } .act.unknown { color: var(--quiet); font-weight: 400; }
.age { text-align: right; font: var(--fut-t-display-stretch, condensed) 13px var(--display); }
.age.fresh { color: var(--fresh); } .age.warm { color: var(--warm); } .age.old { color: var(--old); } .age.none { color: var(--quiet); }
.st-inactive { color: var(--fresh) !important; } .st-longinactive { color: var(--label) !important; } .st-vacation { color: var(--accent-hi) !important; } .st-banned { color: var(--bad) !important; text-decoration: line-through; }
/* No longer the player's: a quieter list of its own under the planets. */
.pl.gone { margin-top: 10px; }
.pl.gone .cols { display: block; line-height: 24px; }
summary.cols { cursor: pointer; list-style: none; }
summary.cols::-webkit-details-marker { display: none; }
summary.cols::before { content: '▸'; display: inline-block; width: 12px; color: var(--label); }
details[open] > summary.cols::before { content: '▾'; }
summary.cols .synced { color: var(--label); font-weight: 400; }
summary.cols:focus-visible { outline: 2px solid var(--accent); outline-offset: -2px; }
.pl.gone .row { grid-template-columns: 18px 84px minmax(0, 1fr) auto 34px; }
.pl.gone .coords { color: var(--label); }
.foot { display: flex; justify-content: space-between; gap: 6px; margin: 6px 0 0; color: var(--label); font-size: 11px; flex: none; }
.foot.osync { align-items: center; margin-top: 4px; }
.foot.osync > span { flex: 1; }
.foot.osync .mini { display: inline-flex; align-items: center; text-decoration: none; flex: none; min-height: 22px; padding: 0 8px; border: 1px solid var(--line); border-radius: calc(11px * var(--fut-t-round, 1)); background: none; color: var(--label); font: inherit; cursor: pointer; }
.foot.osync .mini:hover:not(:disabled), .foot.osync a.mini:focus-visible { color: var(--text); border-color: var(--accent); }
.foot.osync .mini:disabled { opacity: .5; cursor: progress; }
kbd { padding: 0 4px; border: 0; border-radius: calc(3px * var(--fut-t-round, 1)); background: var(--surface); color: var(--text-2); font: var(--fut-t-display-weight, 600) var(--fut-t-display-stretch, condensed) 12px var(--display); }
.empty { margin: 4px 0; padding: 14px 10px; border-radius: calc(4px * var(--fut-t-round, 1)); background: var(--surface); color: var(--label); text-align: center; line-height: 1.4; }
.err { color: var(--old); }
.fut-mk { margin: 0; }
/* Narrow screens: the planet's name and the row number give their room to the numbers. */
@container (max-width: 350px) {
  .pl .cols, .pl .row, .ps .pl .cols, .ps .pl .row { grid-template-columns: minmax(66px, 1fr) 40px 44px 32px 32px 28px; gap: 3px; padding: 0 5px; }
  .ps .cols, .ps .row { grid-template-columns: minmax(0, 1fr) 46px 28px 32px 26px; gap: 4px; }
  .pl .idx { display: none; }
  .pl.gone .row { grid-template-columns: 84px minmax(0, 1fr) auto 34px; }
  .pl.gone .pn { display: block; }
  .scores { grid-template-columns: repeat(4, minmax(0, 1fr)); }
  .actions a span { display: none; }
}
` + MARKS_CSS;

const galaxyHref = (coords: string) => {
  const [g, s, p] = coords.split(':');
  return `/game/index.php?page=ingame&component=galaxy&galaxy=${g}&system=${s}&position=${p}`;
};
const fleetHref = (coords: string, type: 1 | 3) => {
  const [g, s, p] = coords.split(':');
  return `/game/index.php?page=ingame&component=fleetdispatch&galaxy=${g}&system=${s}&position=${p}&type=${type}`;
};

const readView = (o: SideOptions): View => {
  // Older saves may carry the planets tab's fields: only these three are read.
  const saved = o.store.get<Partial<View>>(VIEW_KEY, {});
  // A tab of a retired flag (farm, trade) opens on the list its players went to.
  const tab = saved.flagTab === 'recent' || saved.flagTab === 'links' ? saved.flagTab : asFlag(saved.flagTab ?? 'watch');
  return { open: saved.open ?? false, flagTab: tab, player: saved.player ?? null, sort: SORTS.find((x) => x === saved.sort) ?? 'fleet', points: saved.points ?? false };
};
const readMarks = (store: Store) => loadMarks(store.get<Partial<Marks> | null>(MARKS_KEY, null));

/**
 * The system the galaxy view shows, "g:s", or null on other pages. The rows say it; the fields (which may already hold
 * the next one, or what the player is typing) only before the game has drawn any.
 */
function shownSystem(doc: Document): string | null {
  const table = tableSystem(doc);
  if (table) return table;
  const g = (doc.getElementById('galaxy_input') as HTMLInputElement | null)?.value;
  const s = (doc.getElementById('system_input') as HTMLInputElement | null)?.value;
  return doc.getElementById('galaxyContent') && g && s ? `${Number(g)}:${Number(s)}` : null;
}

/** Called with the coordinates the side bar is about to show (the galaxy marks that position). */
let onGo: ((coords: string) => void) | null = null;
/** Called when a player starts being followed (the galaxy on screen may already show them). */
let onFollow: (() => void) | null = null;
export function onSideFollow(fn: () => void): void {
  onFollow = fn;
}
export function onSideNavigate(fn: (coords: string) => void): void {
  onGo = fn;
}

/** Shows a system in the galaxy: the game's own loader on the galaxy page (true), else the galaxy page. */
export function showInGalaxy(doc: Document, coords: string): boolean {
  const [g, s] = coords.split(':').map(Number);
  const win = pageWindow() as Window & { loadContentNew?: (g: number, s: number) => void; galaxy?: number; system?: number };
  if (shownSystem(doc) && typeof win.loadContentNew === 'function' && g && s) {
    onGo?.(coords);
    const gi = doc.getElementById('galaxy_input') as HTMLInputElement | null;
    const si = doc.getElementById('system_input') as HTMLInputElement | null;
    if (gi) gi.value = String(g);
    if (si) si.value = String(s);
    win.galaxy = g;
    win.system = s;
    win.loadContentNew(g, s);
    return true;
  }
  doc.location.assign(galaxyHref(coords));
  return false;
}

export function isSideOpen(doc: Document): boolean {
  return !!doc.getElementById(SIDE_ID);
}

export function closeSide(doc: Document, store: Store): void {
  doc.getElementById(SIDE_ID)?.remove();
  store.set(VIEW_KEY, { ...store.get<Partial<View>>(VIEW_KEY, {}), open: false });
}

/** The game's empire page is a table as wide as the screen: the side bar would only cover it. */
const isEmpire = (doc: Document): boolean => /[?&]component=empire\b/.test(doc.location?.href ?? '');

/** A phone showing the game's desktop page zoomed out (core/viewport). */
const isPhone = (doc: Document): boolean => (doc.defaultView?.visualViewport?.scale ?? 1) < ZOOMED_OUT;

/**
 * On a computer: as wide as the room left of the game's content, so the bar covers the menu at most and never the
 * page being played; never under 300px (the rows need it) nor over SIDE_W.
 * On a phone the page is drawn at about a third of its size and the galaxy fills the upper part of the screen only:
 * the bar goes under it, as wide as the screen and at the phone's own size, above the touch bar, so the system and
 * the list are read together.
 */
function fitSide(doc: Document): void {
  const host = doc.getElementById(SIDE_ID);
  if (!host) return;
  const vv = doc.defaultView?.visualViewport;
  const phone = isPhone(doc);
  host.toggleAttribute('data-phone', phone);
  if (vv && phone) {
    const bar = doc.getElementById(TOUCH_ID)?.getBoundingClientRect().height ?? 0;
    const room = vv.height - bar;
    // A phone held sideways has no room for both: the bar takes it all.
    const height = room * vv.scale < 560 ? room : room * 0.6;
    const vars = { w: `${vv.width * vv.scale}px`, h: `${height * vv.scale}px`, x: `${vv.offsetLeft}px`, y: `${vv.offsetTop + room - height}px`, k: String(1 / vv.scale) };
    for (const [k, v] of Object.entries(vars)) host.style.setProperty(`--${k}`, v);
    return;
  }
  const content = doc.getElementById('middle') ?? doc.getElementById('contentWrapper') ?? doc.getElementById('pageContent');
  const room = content ? Math.floor(content.getBoundingClientRect().left) : SIDE_W;
  host.style.setProperty('--w', `${Math.max(300, Math.min(SIDE_W, room))}px`);
}
const fitted = new WeakSet<Document>();

/** The "Bersagli" button: opens the side bar, or closes it when open. */
export function toggleSide(o: SideOptions): void {
  if (isSideOpen(o.doc)) closeSide(o.doc, o.store);
  else openSide(o, { open: true });
}

/** Opens the side bar again on a new page when the player left it open (no request if cached). */
export function restoreSide(o: SideOptions): void {
  if (readView(o).open && !isEmpire(o.doc)) openSide(o, {});
}

/** The player and system the list was last scrolled to: a redraw of the same one leaves the player's own scroll alone. */
let followed = '';

/** The round moved on: its player's line comes to the top of the list, or as far up as keeps the planet on screen in sight. */
function followRound(scroll: HTMLElement, here: string | null): void {
  const row = scroll.querySelector<HTMLElement>('.row.current');
  const key = row ? `${row.querySelector('.pname')?.textContent} ${here}` : '';
  if (key === followed) return;
  followed = key;
  const planet = row?.nextElementSibling?.querySelector<HTMLElement>('.row.active');
  if (!row || !planet) return;
  // On a phone the bar is drawn scaled (fitSide): rectangles are on screen, scrollTop is in CSS pixels.
  const box = scroll.getBoundingClientRect();
  const k = scroll.offsetHeight ? box.height / scroll.offsetHeight : 1;
  const top = (row.getBoundingClientRect().top - box.top) / k;
  const under = (planet.getBoundingClientRect().bottom - box.bottom) / k;
  scroll.scrollTop += Math.max(top, under);
}

/** Redraws the open side bar (after the galaxy showed another system). */
export function refreshSide(): void {
  if (last && isSideOpen(last.doc)) openSide(last, {});
}

/**
 * When M last asked the game for a system, until the galaxy draws (0: nothing pending). The game loads one
 * system at a time and M writes the next coordinates into its fields at once, so a press during a load used to
 * start from a system never shown and skip a planet (Nicola, 2026-12-01). A press meanwhile is let go, never
 * kept for later (a deferred load would be scheduling, AGENTS.md §1.2). After LOAD_WAIT M works again anyway.
 */
let loadingSince = 0;
const LOAD_WAIT = 3000;

/** The game drew a system (galaxy module): M may move on; the open side bar redraws. */
export function galaxyDrawn(): void {
  loadingSince = 0;
  if (last) {
    const round = readRound(last.store);
    const seen = round.on ? visit(round, shownSystem(last.doc)) : round;
    if (seen !== round) last.store.set(ROUND_KEY, seen);
  }
  refreshSide();
}

/**
 * M: the next coordinates of the open sheet after the system on screen, round the end; with the round of the whole
 * list on, that round's next system. One press, one system (AGENTS.md §1.1).
 */
export function nextInSide(doc: Document, now = Date.now()): boolean {
  if (loadingSince && now - loadingSince < LOAD_WAIT) return true;
  const root = doc.getElementById(SIDE_ID)?.shadowRoot;
  const round = last ? readRound(last.store) : null;
  if (root && last && round?.on) {
    let now2 = visit(round, shownSystem(doc));
    let { next } = roundOf(last, now2).plan;
    // Over: the next press begins it again, with the list as it is now.
    if (!next) {
      now2 = visit(beginRound(now2, now2.tab, listOf(last, now2.tab).map((p) => p.id), now), shownSystem(doc));
      next = roundOf(last, now2).plan.next;
    }
    if (now2 !== round) last.store.set(ROUND_KEY, now2);
    if (!next) return false;
    // Someone else's sheet would stay on screen while the galaxy shows this player: back to the list, on their planets.
    const view = readView(last);
    if (view.player !== null && view.player !== next.player) {
      last.store.set(VIEW_KEY, { ...view, player: null, flagTab: now2.tab });
      refreshSide();
    }
    if (showInGalaxy(doc, next.coords)) loadingSince = now;
    return true;
  }
  // The planets of the list only: those no longer the player's (listed apart) are not part of the round.
  const all = [...(root?.querySelectorAll<HTMLElement>('.pl:not(.gone) [data-coords]') ?? [])].map((e) => e.dataset.coords!);
  const target = nextCoords(all, shownSystem(doc));
  if (!target) return false;
  if (showInGalaxy(doc, target)) loadingSince = now;
  return true;
}

export function openSide(o: SideOptions, change: Partial<View>): void {
  last = o;
  const { doc, store, t, locale } = o;
  if (isEmpire(doc)) return;
  const view = { ...readView(o), ...change, open: true };
  store.set(VIEW_KEY, view);
  // Opening a player's sheet (not a redraw) asks OStats Sync for that player's planets: each time, except a
  // reopening within two minutes (data/ostats-sync). The first draw of a page asks too, in playerSheet.
  if (typeof change.player === 'number' && sheetData.has(change.player)) pullOstats(o, change.player, false);
  const keepScroll = doc.getElementById(SIDE_ID)?.shadowRoot?.querySelector('.scroll')?.scrollTop ?? 0;
  const marks = readMarks(store);
  const positions = store.get<Positions>(POSITIONS_KEY, {});
  const go = (next: Partial<View>) => openSide(o, next);
  const picker = { doc, store, t, onChange: () => { onFollow?.(); openSide(o, {}); } };
  const here = shownSystem(doc);

  let host = doc.getElementById(SIDE_ID);
  if (!host) {
    host = h(doc, 'div');
    host.id = SIDE_ID;
    host.lang = locale;
    host.attachShadow({ mode: 'open' });
    doc.body.append(host);
  }
  const root = host.shadowRoot!;
  const style = h(doc, 'style');
  style.textContent = CSS;
  const side = h(doc, 'aside', 'side');
  side.setAttribute('aria-label', t('marks.title'));

  const head = h(doc, 'header', 'head');
  const title = h(doc, 'div', 'title');
  if (view.player !== null) {
    const back = iconButton(doc, 'back', t('marks.back'));
    back.addEventListener('click', () => go({ player: null }));
    head.append(back);
  } else head.append(h(doc, 'span', 'ib'));
  head.append(title);
  const x = iconButton(doc, 'close', t('dash.close'));
  x.addEventListener('click', () => closeSide(doc, store));
  head.append(x);
  side.append(head);
  const round = readRound(store);
  // On a sheet the round shows only while it is on: M follows it there too.
  if (view.player !== null && round.on) side.append(roundBar(o, round.tab, round));

  const scroll = h(doc, 'div', 'scroll');
  let under: HTMLElement[] = [];
  if (view.player !== null) under = playerSheet(o, side, scroll, title, view.player, marks, positions, picker, here);
  else {
    title.append(h(doc, 'span', 'name', t('marks.title')));
    playersList(o, side, scroll, view, marks, picker, go, here);
  }
  // On a phone the planets need the height: what goes under them scrolls with them.
  if (isPhone(doc)) scroll.append(...under);
  side.append(scroll, ...(isPhone(doc) ? [] : under));
  const foot = h(doc, 'div', 'foot');
  const key = h(doc, 'span', '');
  key.append(h(doc, 'kbd', '', 'M'), doc.createTextNode(` ${t('marks.keyNext')}`));
  foot.append(key, h(doc, 'span', '', t('marks.footData')));
  side.append(foot);

  root.replaceChildren(style, side);
  scroll.scrollTop = keepScroll;
  followRound(scroll, shownSystem(doc));
  // Sizes are custom properties on the host: the shadow tree inherits them.
  fitSide(doc);
  if (!fitted.has(doc) && doc.defaultView) {
    fitted.add(doc);
    const fit = () => fitSide(doc);
    doc.defaultView.addEventListener('resize', fit);
    onTouchBar(fit);
    doc.defaultView.visualViewport?.addEventListener('resize', fit);
    doc.defaultView.visualViewport?.addEventListener('scroll', fit);
  }
}

const readRound = (store: Store): Round => loadRound(store.get<Partial<Round> | null>(ROUND_KEY, null));

interface Listed {
  id: number;
  name: string;
  /** Fleet points without the defences (an estimate from the score tables). */
  fleet: number | null;
  rank: number | null;
  planets: PlanetLine[];
  /** When one of the planets was last seen in the galaxy; 0 never. */
  checked: number;
  /** False: the public list of this player's planets was never read (the sheet does), so some may be missing. */
  read: boolean;
}

const tablesOf = (store: Store) =>
  Object.fromEntries((Object.keys(SCORE_TYPES) as ScoreType[]).map((ty) => [ty, store.get<UniverseRanks | null>(ranksKey(ty), null)])) as Record<ScoreType, UniverseRanks | null>;

/** The players of one tab, in the order it shows them. Only what Future already holds: no request. */
function listOf(o: SideOptions, tab: string, sort: Sort = readView(o).sort): Listed[] {
  const { store } = o;
  const marks = readMarks(store);
  const tables = tablesOf(store);
  const cache = store.get<Record<string, PlayerScores>>(PLAYER_SCORES_KEY, {});
  const planets = planetsByPlayer(store.get<Positions>(POSITIONS_KEY, {}), store.get<number>(POSITIONS_SURE_KEY, 0));
  const players = tab === 'recent' ? marks.recent : Object.entries(marks.players).filter(([, p]) => p.flag === tab).map(([id, p]) => ({ id: Number(id), name: p.name }));
  const list = players.map(({ id, name }): Listed => {
    const card = cache[String(id)] ?? null;
    const lines = planets(id, card);
    return {
      id, name, fleet: fleetOf(tables, id), rank: tables.total?.ranks[String(id)]?.[0] ?? card?.scores.total?.rank ?? null, planets: lines,
      checked: lines.reduce((at, l) => Math.max(at, l.seen?.at ?? 0), 0), read: !!card?.planets,
    };
  });
  // The recent ones stay in the order they were opened.
  if (tab === 'recent') return list;
  const byRank = (a: Listed, b: Listed) => (a.rank ?? Infinity) - (b.rank ?? Infinity) || a.name.localeCompare(b.name);
  const by: Record<Sort, (a: Listed, b: Listed) => number> = {
    fleet: (a, b) => (b.fleet ?? -1) - (a.fleet ?? -1),
    check: (a, b) => a.checked - b.checked,
    name: (a, b) => a.name.localeCompare(b.name),
    rank: byRank,
  };
  return list.sort((a, b) => by[sort](a, b) || byRank(a, b));
}

const isAway = (names: readonly string[]): boolean => names.includes('vacation') || names.includes('banned');
const listedPlayers = (o: SideOptions): UniversePlayers | null => uni ?? o.store.get<UniversePlayers | null>(UNIVERSE_PLAYERS_KEY, null);

function roundOf(o: SideOptions, round: Round, list = listOf(o, round.tab)): { plan: RoundPlan; list: Listed[] } {
  const byId = new Map(list.map((p) => [p.id, p]));
  const statuses = o.store.get<SeenStatuses>(PLAYER_STATUS_KEY, {});
  const known = listedPlayers(o);
  return { list, plan: planRound(round, list.map((p) => p.id), (id) => byId.get(id)?.planets ?? [], (id) => isAway(statusOf(id, statuses, known).names)) };
}

/** The round of a whole list: its switch, how far it is, whose planets are next, what it leaves out. */
function roundBar(o: SideOptions, tab: string, round: Round, listed?: Listed[]): HTMLElement {
  const { doc, store, t } = o;
  const on = round.on && round.tab === tab;
  const save = (next: Round) => { store.set(ROUND_KEY, next); openSide(o, {}); };
  const box = h(doc, 'section', 'round');
  box.setAttribute('aria-label', t('round.title'));
  const line = h(doc, 'div', 'line');
  const label = h(doc, 'label');
  const sw = h(doc, 'input', 'sw');
  sw.type = 'checkbox';
  sw.setAttribute('role', 'switch');
  sw.checked = on;
  sw.addEventListener('change', () => save(sw.checked ? visit(beginRound(round, tab, listOf(o, tab).map((p) => p.id), Date.now()), shownSystem(doc)) : { ...round, on: false }));
  label.append(sw, h(doc, 'span', '', t('round.title')));
  label.title = t('round.hint');
  line.append(label);
  box.append(line);
  if (!on) return box;
  const { plan, list } = roundOf(o, round, listed);
  const nameOf = (id: number) => list.find((p) => p.id === id)?.name || `#${id}`;
  const count = h(doc, 'span', 'count');
  count.append(h(doc, 'b', '', String(plan.done)), doc.createTextNode(` / ${plan.stops.length}`));
  count.title = t('round.count', { n: plan.done, of: plan.stops.length });
  const go = h(doc, 'button', 'go');
  go.type = 'button';
  go.title = t('round.next');
  go.setAttribute('aria-label', go.title);
  go.append(icon(doc, 'next', 14), doc.createTextNode('M'));
  go.addEventListener('click', () => void nextInSide(doc));
  line.append(count, go);
  const track = h(doc, 'div', 'track');
  const bar = h(doc, 'i');
  bar.style.width = `${plan.stops.length ? (plan.done / plan.stops.length) * 100 : 0}%`;
  track.append(bar);
  const where = h(doc, 'div', 'where2');
  const text = h(doc, 'span');
  const here = shownSystem(doc);
  const now = plan.stops.find((s) => s.system === here);
  const stop = (key: string, s: { player: number; system: string }) => text.append(doc.createTextNode(`${text.childNodes.length ? ' · ' : ''}${t(key)} `), h(doc, 'b', '', nameOf(s.player)), doc.createTextNode(` ${s.system}`));
  if (now) stop('round.now', now);
  // The same player again: the coordinates are enough, and they stay in sight.
  if (plan.next && plan.next.player === now?.player) text.append(doc.createTextNode(` · ${t('round.then')} `), h(doc, 'b', '', plan.next.system));
  else if (plan.next) stop('round.then', plan.next);
  else text.append(doc.createTextNode(`${now ? ' · ' : ''}${t(plan.stops.length ? 'round.over' : 'round.empty')}${plan.away ? ` · ${t('round.away', { n: plan.away })}` : ''}`));
  text.title = text.textContent ?? '';
  const tune = iconButton(doc, 'sliders', t('round.options'));
  tune.setAttribute('aria-expanded', String(roundOptions));
  tune.addEventListener('click', () => { roundOptions = !roundOptions; openSide(o, {}); });
  where.append(text, tune);
  box.append(track, where);
  if (!roundOptions) return box;
  const opts = h(doc, 'div', 'opts');
  const away = h(doc, 'label');
  const check = h(doc, 'input');
  check.type = 'checkbox';
  check.checked = round.skipAway;
  check.addEventListener('change', () => save({ ...round, skipAway: check.checked }));
  away.append(h(doc, 'span', '', t('round.skipAway')), check);
  const fresh = h(doc, 'label');
  const select = h(doc, 'select');
  for (const min of FRESH_CHOICES) {
    const c = h(doc, 'option', '', min === 0 ? t('round.fresh0') : min < 60 ? `${min} ${t('marks.unit.m')}` : `${min / 60} ${t('marks.unit.h')}`);
    c.value = String(min);
    c.selected = round.fresh === min;
    select.append(c);
  }
  // Typing here must not reach the game's keys nor Future's shortcuts.
  for (const ev of ['keydown', 'keyup', 'keypress'] as const) select.addEventListener(ev, (e) => e.stopPropagation());
  select.addEventListener('change', () => save({ ...round, fresh: Number(select.value) }));
  fresh.append(h(doc, 'span', '', t('round.fresh')), select);
  opts.append(away, fresh);
  if (plan.away) opts.append(h(doc, 'p', '', t('round.away', { n: plan.away })));
  const unread = list.filter((p) => !p.read).length;
  if (unread) opts.append(h(doc, 'p', '', t('round.unread', { n: unread })));
  box.append(opts);
  return box;
}

function iconButton(doc: Document, name: IconName, label: string): HTMLButtonElement {
  const b = h(doc, 'button', 'ib');
  b.type = 'button';
  b.title = label;
  b.setAttribute('aria-label', label);
  b.append(icon(doc, name, 16));
  return b;
}

type Picker = { doc: Document; store: Store; t: T; onChange: () => void };

function playersList(o: SideOptions, side: HTMLElement, scroll: HTMLElement, view: View, marks: Marks, picker: Picker, go: (v: Partial<View>) => void, here: string | null): void {
  const { doc, t, locale } = o;
  const chips = h(doc, 'div', 'chips');
  const counts = Object.values(marks.players).reduce<Record<string, number>>((c, p) => ((c[p.flag] = (c[p.flag] ?? 0) + 1), c), {});
  const ptre = o.ptre && teamKeyOf(o.store) ? o.ptre : null;
  const osync = o.guard.canReachOstatsSync && osyncConnected(o.store);
  for (const f of [...FLAGS, 'recent', 'links'] as const) {
    // The PTRE list only with a team key, the OStats one only when connected, or while players still carry the flag.
    if (f === 'ptre' && !ptre && !counts.ptre) continue;
    if (f === 'ostats' && !osync && !counts.ostats) continue;
    const b = h(doc, 'button', 'chip');
    b.type = 'button';
    b.title = t(f === 'recent' ? 'marks.recent' : f === 'links' ? 'marks.links' : `mark.flag.${f}`);
    b.setAttribute('aria-label', b.title);
    b.setAttribute('aria-pressed', String(view.flagTab === f));
    if (f === 'links') b.append(icon(doc, 'link', 14));
    else {
      if (f !== 'recent') b.style.color = FLAG_COLORS[f];
      b.append(f === 'recent' ? icon(doc, 'eye', 12) : markIcon(doc, f, 13), h(doc, 'span', 'n', String(f === 'recent' ? marks.recent.length : counts[f] ?? 0)));
    }
    b.addEventListener('click', () => go({ flagTab: f }));
    chips.append(b);
  }
  side.append(chips);
  if (view.flagTab === 'links') {
    scroll.append(linksView(doc, t));
    return;
  }
  // Ranks for the whole universe in public files (cached an hour; a failed one is not asked again before the
  // hour), statuses from players.xml (cached a day): the list is current without opening each player. The
  // total gives the rank; with economy, research, military and lifeform it gives each player's fleet points.
  // Cards already read fill gaps in the ranks.
  const types = Object.keys(SCORE_TYPES) as ScoreType[];
  const tables = tablesOf(o.store);
  const stale = types.filter((ty) => !tables[ty] || Date.now() - tables[ty]!.at > 3_600_000);
  if (stale.length && !ranksLoading) {
    ranksLoading = true;
    void Promise.all(stale.map((ty) => universeRanks({ guard: o.guard, store: o.store, origin: doc.location.origin }, ty).catch(() => null)))
      .then((got) => {
        ranksLoading = false;
        if (got.some((r, i) => r && r.at !== tables[stale[i]!]?.at)) refreshSide();
      });
  }
  // Once per page: the list redraws at every system, and an answer that failed must not be asked for each time.
  if (!uni && !uniAsked.has(o.store)) {
    uniAsked.add(o.store);
    void universePlayers({ guard: o.guard, store: o.store, origin: doc.location.origin }).catch(() => null).then((u) => { if (u) { uni = u; refreshSide(); } });
  }
  if (view.flagTab === 'ptre' && ptre) side.append(ptreSyncBar(o, ptre));
  if (view.flagTab === 'ostats' && osync) side.append(osyncSyncBar(o));
  const list = listOf(o, view.flagTab, view.sort);
  if (!list.length) {
    scroll.append(h(doc, 'p', 'empty', t(view.flagTab === 'recent' ? 'marks.noRecent' : 'marks.noPlayers')));
    return;
  }
  const round = readRound(o.store);
  side.append(roundBar(o, view.flagTab, round, list));
  // Whose planets the round is on: they open under that player's line, from what Future already holds (no request).
  const at = round.on && round.tab === view.flagTab ? roundOf(o, round, list).plan.stops.find((s) => s.system === here)?.player : undefined;
  if (view.flagTab !== 'recent') {
    const bar = h(doc, 'div', 'sort');
    bar.setAttribute('role', 'group');
    bar.setAttribute('aria-label', t('marks.sort'));
    for (const by of SORTS) {
      const b = h(doc, 'button', '', t(`marks.sort.${by}`));
      b.type = 'button';
      b.setAttribute('aria-pressed', String(view.sort === by));
      b.addEventListener('click', () => go({ sort: by }));
      bar.append(b);
    }
    side.append(bar);
  }
  const now = Date.now();
  const statuses = o.store.get<SeenStatuses>(PLAYER_STATUS_KEY, {});
  const cards = o.store.get<Record<string, PlayerScores>>(PLAYER_SCORES_KEY, {});
  const wrap = h(doc, 'div', 'ps');
  const cols = h(doc, 'div', 'cols');
  cols.append(h(doc, 'span', '', t('marks.col.player')), h(doc, 'span', 'cell-r', `≈ ${t('galaxy.score.fleet')}`), h(doc, 'span', 'cell-r', t('marks.col.planet')), h(doc, 'span', 'cell-r', t('marks.col.seen')), h(doc, 'span'));
  wrap.append(cols);
  list.forEach((p) => {
    const status = statusOf(p.id, statuses, uni);
    const onScreen = here !== null && p.planets.some((l) => l.coords.startsWith(`${here}:`));
    const row = h(doc, 'div', `row${isAway(status.names) ? ' away' : ''}${onScreen ? ' active' : ''}`);
    if (onScreen) row.title = t('marks.onScreen');
    const name = h(doc, 'button', 'pname', p.name || `#${p.id}`);
    name.type = 'button';
    name.title = t('marks.openSheet');
    name.addEventListener('click', () => go({ player: p.id }));
    const who = h(doc, 'span', 'who2');
    // The name in the status colour, the letters after it: the galaxy's reading or the public list's, the newest.
    const top = STATUS_ORDER.find((st) => status.names.includes(st));
    const line1 = h(doc, 'span', 'pline');
    if (top) name.classList.add(`st-${top}`);
    line1.append(name);
    const tag = statusTag(o, status);
    if (tag) line1.append(tag);
    // The rank only where it was asked for: the list is about who can be hit.
    if (view.sort === 'rank' && view.flagTab !== 'recent' && p.rank) line1.append(h(doc, 'span', 'rank', `#${p.rank.toLocaleString(locale)}`));
    who.append(line1);
    const note = marks.players[String(p.id)]?.note;
    if (note) {
      const line = h(doc, 'span', 'pnote', note);
      line.title = note;
      who.append(line);
    }
    const age = ageCell(doc, t, p.checked ? ({ at: p.checked } as Seen) : null, now, locale);
    age.title = p.checked ? t('marks.lastCheck', { time: new Date(p.checked).toLocaleString(locale) }) : t('marks.neverChecked');
    // Fleet points without the defences, from the score tables (the card's same estimate): who has ships out there.
    const fleet = h(doc, 'span', `cell-r${p.fleet ? ' has' : ''}`, p.fleet === null ? '—' : formatUnits(p.fleet, locale));
    if (p.fleet !== null) fleet.title = t('marks.fleetBadge', { n: p.fleet.toLocaleString(locale) });
    const planets = h(doc, 'span', 'cell-r', p.planets.length ? `${p.planets.length}${p.read ? '' : '+'}` : '—');
    planets.title = p.read ? t('marks.planets', { n: p.planets.length, moons: p.planets.filter((l) => l.moon).length }) : t('marks.planetsUnread');
    row.append(who, fleet, planets, age, flagButton(picker, p.id, p.name));
    wrap.append(row);
    if (p.id === at) {
      row.classList.add('current');
      wrap.append(planetTable(o, p.id, cards[String(p.id)] ?? null, p.planets, here, now));
    }
  });
  scroll.append(wrap);
}

/** A player's status letters, "(v)", with what they mean and where they were read; null for an active player. */
function statusTag({ doc, t, locale }: SideOptions, status: ReturnType<typeof statusOf>): HTMLElement | null {
  if (!status.letters) return null;
  const top = STATUS_ORDER.find((st) => status.names.includes(st));
  const tag = h(doc, 'span', `pst${top ? ` st-${top}` : ''}`, `(${status.letters})`);
  const what = status.names.map((st) => t(`marks.st.${st}`)).join(', ');
  tag.title = status.galaxy ? `${what} · ${t('marks.lastCheck', { time: new Date(status.at).toLocaleString(locale) })}` : what;
  return tag;
}

function activityCell(doc: Document, t: T, coords: string, type: 1 | 3, value: SeenActivity, seen: Seen | null, now: number): HTMLElement {
  const a = h(doc, 'a', 'act');
  a.href = fleetHref(coords, type);
  a.title = t(type === 1 ? 'marks.fleetPlanet' : 'marks.fleetMoon', { coords });
  a.append(icon(doc, type === 1 ? 'planet' : 'moon', 12));
  // OStats Sync's readings carry the activity a team member's tool saw ('?' where it did not say); PTRE's none.
  if (!seen || seen.ptre || value === '?' || now - seen.at > HOUR) {
    // Never read, or read over an hour ago: the game's activity no longer says anything.
    a.classList.add('unknown');
    a.append(doc.createTextNode('?'));
  } else {
    a.classList.add(value === '*' ? 'on' : value === null ? 'off' : 'mid');
    a.append(doc.createTextNode(value === null ? '60' : String(value)));
  }
  return a;
}

function ageCell(doc: Document, t: T, seen: Seen | null, now: number, locale: string): HTMLElement {
  if (!seen) return h(doc, 'span', 'age none', '—');
  const ms = now - seen.at;
  const { n, unit } = ageParts(ms);
  const el = h(doc, 'span', `age ${ms < HOUR ? 'fresh' : ms < 3 * 86_400_000 ? 'warm' : 'old'}`, t('marks.ago', { n, u: t(`marks.unit.${unit}`) }));
  el.title = `${new Date(seen.at).toLocaleString(locale)}${seen.ptre ? ' · PTRE' : seen.ostats ? ' · OStats' : ''}`;
  return el;
}

/** Debris on a position: quiet, lit with an arrow when it is not what the look before this one showed. */
function debrisCell({ doc, t, locale }: SideOptions, seen: Seen | null): HTMLElement {
  const debris = seen?.debris ?? 0;
  const was = seen?.was;
  const cell = h(doc, 'span', `cell-r debris${debris ? ' has' : ''}${was ? ` changed${debris < was.debris ? ' down' : ''}` : ''}`);
  if (was) {
    cell.append(icon(doc, 'up', 10));
    cell.title = t('marks.debrisWas', { n: was.debris.toLocaleString(locale), now: debris.toLocaleString(locale), time: new Date(was.at).toLocaleString(locale) });
  } else if (seen) cell.title = t('marks.debrisSame', { now: debris.toLocaleString(locale) });
  cell.append(doc.createTextNode(seen ? formatUnits(debris, locale) : '—'));
  return cell;
}

/** The fleet of the newest reports on a planet and its moon (the bigger of the two), in points, with that report's age. */
function spiedCell({ doc, t, locale }: SideOptions, planet: SpyEntry | undefined, moon: SpyEntry | undefined, now: number): HTMLElement {
  const both = [planet, moon].filter((e): e is SpyEntry => !!e);
  const top = both.sort((a, b) => b.fleetValue - a.fleetValue)[0];
  if (!top) return h(doc, 'span', 'cell-r', '·');
  const cell = h(doc, 'span', 'cell-r spied');
  // The report gives resources; points, as the player's fleet above, are a thousandth of them.
  cell.append(h(doc, 'span', '', top.fleetValue < 0 ? '?' : formatUnits(Math.round(top.fleetValue / 1000), locale)), ageCell(doc, t, { at: top.at } as Seen, now, locale));
  cell.title = both.map((e) => t(e.moon ? 'marks.spiedMoon' : 'marks.spiedPlanet', {
    fleet: e.fleetValue < 0 ? '?' : Math.round(e.fleetValue / 1000).toLocaleString(locale),
    res: formatUnits(e.res.metal + e.res.crystal + e.res.deuterium, locale), time: new Date(e.at).toLocaleString(locale),
  })).join('\n');
  return cell;
}

function coordsButton(doc: Document, t: T, coords: string, fresh = false, recheck = false): HTMLButtonElement {
  const b = h(doc, 'button', `coords${recheck ? ' recheck' : fresh ? ' new' : ''}`, coords);
  b.type = 'button';
  b.dataset.coords = coords;
  b.title = recheck ? t('marks.recheck') : fresh ? t('marks.seenOnly') : t('marks.showSystem');
  b.addEventListener('click', () => showInGalaxy(doc, coords));
  return b;
}

/**
 * A player's planets from OStats Sync into the positions (same rules as PTRE's: only what is new or newer
 * than Future's own reading), then the sheet redrawn with what came. `byClick`: the sheet's «Update».
 */
function pullOstats(o: SideOptions, id: number, byClick: boolean): void {
  const { store, doc } = o;
  // Nothing to ask (not connected, or asked within the hour): no request and no redraw. The sheet calls this on
  // every draw, so a redraw here would draw again for ever.
  if (osyncBusy.has(id) || !o.guard.canReachOstatsSync || !osyncConnected(store) || !osyncUniverse(doc.location.host)) return;
  if (!byClick && Date.now() < osyncNextAsk(store, id)) return;
  osyncBusy.add(id);
  if (byClick) refreshSide();
  void osyncPlayerPlanets({ guard: o.guard, store, host: doc.location.host }, id, byClick)
    .catch(() => null)
    .then((planets) => {
      osyncBusy.delete(id);
      if (planets) {
        const before = store.get<Positions>(POSITIONS_KEY, {});
        const next = planets.length ? mergePtrePlanets(before, planets, Date.now(), 'ostats') : null;
        if (next) store.set(POSITIONS_KEY, next);
        osyncAdded.set(id, next ? Object.keys(next).filter((k) => next[k] !== before[k]).length : 0);
      }
      refreshSide();
    });
}

/** The sheet's OStats Sync line: what the last answer brought for this player, and «Update». */
function osyncLine(o: SideOptions, id: number): HTMLElement | null {
  const { doc, store, t, locale } = o;
  if (!o.guard.canReachOstatsSync || !osyncConnected(store)) return null;
  const line = h(doc, 'p', 'foot osync');
  const pull = store.get<Record<string, OsyncPull>>(OSYNC_PULLS_KEY, {})[String(id)];
  const time = (at: number) => new Date(at).toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' });
  const added = osyncAdded.get(id) ?? 0;
  const text = osyncBusy.has(id)
    ? t('osync.sheetBusy')
    : !pull
      ? t('osync.sheetNever')
      : pull.status === 200
        ? `${t('osync.sheet', { n: pull.planets, time: time(pull.at) })}${osyncAdded.has(id) ? ` · ${t(added ? 'osync.sheetNew' : 'osync.sheetSame', { n: added })}` : ''}`
        : t('osync.sheetErr', { status: pull.status || '—', time: time(pull.at) });
  const label = h(doc, 'span', '', text);
  if (pull && !osyncBusy.has(id)) label.title = t('osync.sheetHint', { next: time(osyncNextAsk(store, id)) });
  const update = h(doc, 'button', 'mini', t('osync.update'));
  update.type = 'button';
  update.disabled = osyncBusy.has(id);
  update.title = t('osync.updateHint');
  update.addEventListener('click', () => pullOstats(o, id, true));
  // The site of OStats Sync, where the teams' data lives (asked by Nicola, 2026-12-05): a plain link in a new
  // tab, no request of ours. Here and not among the actions, whose seven labels would no longer fit.
  const site = h(doc, 'a', 'mini', 'sync.ostats.eu');
  site.href = `${OSYNC_ORIGIN}/`;
  site.target = '_blank';
  site.rel = 'noopener noreferrer';
  site.title = t('osync.siteHint');
  line.append(label, update, site);
  return line;
}

/** A player's planets, one line each: debris, spied fleet, activity, age. On the sheet, and in the list under the player the round is on. */
function planetTable(o: SideOptions, id: number, card: PlayerScores | null, lines: readonly PlanetLine[], here: string | null, now: number): HTMLElement {
  const { doc, store, t, locale } = o;
  const spies = latestSpies(store.get<SpyBoard>(SPY_BOARD_KEY, {}), id, now);
  // The home planet is the first one the player ever had: the lowest id in the API's list.
  const first = (card?.planets ?? []).reduce<{ id: number; coords: string } | null>((lo, p) => (p.id > 0 && (!lo || p.id < lo.id) ? p : lo), null);
  const wrap = h(doc, 'div', 'pl');
  const cols = h(doc, 'div', 'cols');
  cols.append(h(doc, 'span', '', t('marks.col.coords')), h(doc, 'span', 'cell-r', t('marks.col.debris')), h(doc, 'span', 'cell-r', t('galaxy.score.fleet')), h(doc, 'span', 'cell-r', t('marks.col.planet')), h(doc, 'span', 'cell-r', t('marks.col.moon')), h(doc, 'span', 'cell-r', t('marks.col.seen')));
  wrap.append(cols);
  let lastSystem = '';
  lines.forEach((p, i) => {
    const system = p.coords.split(':').slice(0, 2).join(':');
    const isHome = first?.coords === p.coords;
    const row = h(doc, 'div', `row${i > 0 && system !== lastSystem ? ' gap' : ''}${system === here ? ' active' : ''}${isHome ? ' is-home' : ''}`);
    lastSystem = system;
    const where = h(doc, 'span', 'where');
    where.append(coordsButton(doc, t, p.coords, p.fresh, p.recheck));
    if (isHome) {
      const mark = icon(doc, 'home', 12, 'home');
      mark.setAttribute('role', 'img');
      mark.setAttribute('aria-label', t('marks.home'));
      const tip = doc.createElementNS('http://www.w3.org/2000/svg', 'title');
      tip.textContent = t('marks.home');
      mark.append(tip);
      where.append(mark);
    }
    where.title = isHome ? `${p.name} · ${t('marks.home')}` : p.name;
    row.append(
      where,
      debrisCell(o, p.seen),
      spiedCell(o, spies.get(spyKey(p.coords, false)), spies.get(spyKey(p.coords, true)), now),
      activityCell(doc, t, p.coords, 1, p.seen?.act[0] ?? null, p.seen, now),
      p.moon ? activityCell(doc, t, p.coords, 3, p.seen?.act[1] ?? null, p.seen, now) : h(doc, 'span', ''),
      ageCell(doc, t, p.seen, now, locale),
    );
    wrap.append(row);
  });
  return wrap;
}

function playerSheet(o: SideOptions, side: HTMLElement, scroll: HTMLElement, title: HTMLElement, id: number, marks: Marks, positions: Positions, picker: Picker, here: string | null): HTMLElement[] {
  const { doc, store, t, locale } = o;
  const known = marks.players[String(id)]?.name || marks.recent.find((r) => r.id === id)?.name || '';
  const data = sheetData.get(id);
  // The API's points, with what the game's highscore showed since in their place.
  const live = data ? latestScores(data, store.get<SeenRanks>(RANKS_KEY, {})[String(id)]) : null;
  const pts = live?.scores ?? {};
  const name = data?.name || known || `#${id}`;
  title.append(h(doc, 'span', 'name', name));
  const status = statusTag(o, statusOf(id, store.get<SeenStatuses>(PLAYER_STATUS_KEY, {}), uni ?? store.get<UniversePlayers | null>(UNIVERSE_PLAYERS_KEY, null)));
  if (status) title.append(status);
  const rank = pts.total?.rank;
  if (rank) {
    const a = h(doc, 'a', 'mono', `#${rank.toLocaleString(locale)}`);
    a.href = highscoreHref(id, rank);
    a.title = t('marks.rank');
    title.append(a);
  }
  title.append(flagButton(picker, id, name));

  if (!sheetData.has(id)) {
    // The player's planets the team saw (PTRE), at most hourly and only with «Send while playing» on:
    // a colony found by a team member shows here before the weekly public API lists it (as OGLight).
    if (o.ptre) {
      void ptrePlayerPlanets(o.ptre, id)
        .catch(() => null)
        .then((planets) => {
          if (!planets) return;
          const next = mergePtrePlanets(store.get<Positions>(POSITIONS_KEY, {}), planets);
          if (next) store.set(POSITIONS_KEY, next);
          // Redrawn also for the astrophysics level that came with the planets.
          refreshSide();
        });
    }
    // The same from OStats Sync, once the player connected this account to theirs (Settings › OStats): the
    // planets their teams saw, at each opening (data/ostats-sync), merged by the same rules as PTRE's.
    pullOstats(o, id, false);
    scroll.append(h(doc, 'p', 'empty', t('galaxy.loading')));
    void playerScores(o.guard, store, doc.location.origin, id, Date.now())
      .catch(() => null)
      .then((fresh) => {
        sheetData.set(id, fresh);
        if (fresh) {
          const m = rememberRecent(readMarks(store), id, fresh.name || known);
          // The card's name is the game's current one: the list shows it too.
          store.set(MARKS_KEY, (fresh.name && renamePlayers(m, [[id, fresh.name]])) || m);
          onFollow?.();
        }
        refreshSide();
      });
    return [];
  }

  const now = Date.now();
  // Military split into fleet and defences, from the other scores (engines/military): an estimate, no rank.
  const split = data ? splitMilitary(pts) : null;
  const spies = latestSpies(store.get<SpyBoard>(SPY_BOARD_KEY, {}), id, now);
  const sure = store.get<number>(POSITIONS_SURE_KEY, 0);
  const lines = data ? planetsOf(id, data, positions, sure) : [];
  const sum = h(doc, 'div', 'sum');
  const fact = (ico: IconName, label: string, value: HTMLElement, tip = '') => {
    const cell = h(doc, 'div');
    const k = h(doc, 'span', 'k');
    k.append(icon(doc, ico, 12), doc.createTextNode(label));
    if (tip) cell.title = tip;
    cell.append(k, value);
    sum.append(cell);
  };
  const newest = (at: number) => ageCell(doc, t, at ? ({ at } as Seen) : null, now, locale);
  for (const key of ['fleet', 'defence'] as const) fact(key === 'fleet' ? 'fleet' : 'shield', t(`galaxy.score.${key}`), h(doc, 'b', '', split ? `≈ ${formatUnits(split[key], locale)}` : '—'), t('galaxy.splitHint'));
  fact('eye', t('marks.spied'), newest([...spies.values()].reduce((at, e) => Math.max(at, e.at), 0)), t('marks.spiedHint'));
  fact('clock', t('marks.col.seen'), newest(lines.reduce((at, l) => Math.max(at, l.seen?.at ?? 0), 0)), t('marks.seenHint'));
  side.append(sum);

  const scores = h(doc, 'div', 'scores');
  const score = (ico: IconName, color: string, label: string, value: string, rankText: string) => {
    const cell = h(doc, 'div', 'score');
    const k = h(doc, 'span', 'k');
    const ic = icon(doc, ico, 12);
    ic.style.color = color;
    k.append(ic, doc.createTextNode(label));
    const b = h(doc, 'b', '', value);
    // The category's colour on its icon only: the figures are printed in the board's ink.
    cell.append(k, b, h(doc, 'i', '', rankText));
    scores.append(cell);
    return cell;
  };
  for (const [key, ico, color] of SCORE_LOOK) {
    const v = pts[key];
    const cell = score(ico, color, t(`galaxy.score.${key}`), v ? formatUnits(v.points, locale) : '—', v ? `#${v.rank.toLocaleString(locale)}` : '');
    const seenAt = live?.fromPage[key];
    if (seenAt) cell.title = t('marks.fromHighscore', { time: new Date(seenAt).toLocaleString(locale, { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) });
  }
  score('fleet', SCORE_COLORS.ships, t('marks.ships'), data?.ships ? data.ships.toLocaleString(locale) : '—', '');
  // Points and ranks fold under one line, below the planets: they say who the player is, not whether to attack.
  const fold = h(doc, 'details', 'fold');
  fold.open = readView(o).points;
  const foldHead = h(doc, 'summary');
  foldHead.append(icon(doc, 'chevron', 13), h(doc, 'span', '', t('marks.points')), h(doc, 'i', '', pts.total ? `${formatUnits(pts.total.points, locale)} · #${pts.total.rank.toLocaleString(locale)}` : '—'));
  fold.append(foldHead, scores);
  fold.addEventListener('toggle', () => {
    // The browser says «toggle» for one drawn open as well: nothing to write then.
    if (fold.open !== readView(o).points) store.set(VIEW_KEY, { ...store.get<Partial<View>>(VIEW_KEY, {}), points: fold.open });
  });

  const actions = h(doc, 'div', 'actions');
  const link = (ico: IconName, label: string, href: string, newTab = false) => {
    const a = h(doc, 'a');
    a.href = href;
    a.title = label;
    if (newTab) {
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
    }
    a.append(icon(doc, ico, 13), h(doc, 'span', '', label));
    actions.append(a);
  };
  link('pen', t('marks.writeShort'), `/game/index.php?page=ingame&component=chat&playerId=${id}`);
  link('user', t('marks.profile'), `/game/index.php?page=ingame&component=playerprofile&profileId=${id}`);
  link('chart', t('marks.rank'), highscoreHref(id, rank));
  // The player's page on ostats.eu (asked by Nicola), in a new tab: a plain link, no request of ours.
  link('eye', 'ostats', ostatsUrl(doc.location?.host ?? '', id), true);
  // PTRE: the team's data on this player, asked for with a click (AGENTS.md §1.9: only with a team key).
  const ptre = o.ptre && teamKeyOf(store) ? o.ptre : null;
  if (ptre) {
    const b = h(doc, 'button');
    b.type = 'button';
    b.title = t('ptre.playerHint');
    b.setAttribute('aria-expanded', String(ptreOpen === id));
    b.append(icon(doc, 'chart', 13), h(doc, 'span', '', 'PTRE'));
    b.addEventListener('click', () => {
      ptreOpen = ptreOpen === id ? null : id;
      if (ptreOpen === id) askPtre(ptre, id, name);
      refreshSide();
    });
    actions.append(b);
  }
  // OStats Sync: the player's hours of activity the player's teams saw, asked for with a click (read only).
  const hoursOn = osyncConnected(store) && o.guard.canReachOstatsSync;
  if (hoursOn) {
    const b = h(doc, 'button');
    b.type = 'button';
    b.title = t('osync.hoursHint');
    b.setAttribute('aria-expanded', String(hoursOpen === id));
    b.append(icon(doc, 'clock', 13), h(doc, 'span', '', t('osync.hours')));
    b.addEventListener('click', () => {
      hoursOpen = hoursOpen === id ? null : id;
      if (hoursOpen === id) askHours(o, id);
      refreshSide();
    });
    actions.append(b);
  }
  // A note of the player's own on this one: kept with the flag, so it needs one.
  const flagged = marks.players[String(id)];
  const noteBox = h(doc, 'label', `note${flagged ? '' : ' off'}`);
  noteBox.append(icon(doc, 'note', 13));
  if (flagged) {
    const area = h(doc, 'textarea');
    area.rows = 1;
    area.maxLength = 500;
    area.placeholder = t('marks.notePlaceholder');
    area.setAttribute('aria-label', t('marks.note'));
    area.value = flagged.note ?? '';
    // Typing here must not reach the game's keys nor Future's shortcuts.
    for (const ev of ['keydown', 'keyup', 'keypress'] as const) area.addEventListener(ev, (e) => e.stopPropagation());
    area.addEventListener('change', () => store.set(MARKS_KEY, notePlayer(readMarks(store), id, area.value)));
    noteBox.append(area);
  } else noteBox.append(h(doc, 'span', '', t('marks.noteNeedsFlag')));
  // Under the planets, always in reach.
  const under = [fold, noteBox, actions];

  if (ptre && ptreOpen === id) scroll.append(ptrePanel(o, ptre, id, name));
  if (hoursOn && hoursOpen === id) scroll.append(hoursPanel(o, id));

  if (!data) {
    scroll.append(h(doc, 'p', 'empty err', t('galaxy.apiError')));
    return under;
  }
  scroll.append(planetTable(o, id, data, lines, here, now));
  const foot = h(doc, 'p', 'foot');
  const count = h(doc, 'span', '', t('marks.planets', { n: lines.length, moons: lines.filter((l) => l.moon).length }));
  // The astrophysics level last seen in a spy report (the team's on PTRE, or one read here), and the
  // planets it allows: how many more the player can still have.
  const astro = store.get<PtreAstro>(ASTRO_KEY, {})[String(id)];
  if (astro) {
    const a = h(doc, 'span', 'astro', ` · ${t('ptre.astro', { level: astro.level, n: coloniesFor(astro.level) + 1 })}`);
    a.title = t(astro.spy ? 'ptre.astroSpyHint' : 'ptre.astroHint', { date: new Date(astro.at).toLocaleDateString(locale, { day: '2-digit', month: '2-digit', year: '2-digit' }), n: coloniesFor(astro.level) + 1 });
    count.append(a);
  }
  foot.append(count, h(doc, 'span', '', t('galaxy.apiAge', { time: new Date(data.at).toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' }) })));
  scroll.append(foot);
  const osync = osyncLine(o, id);
  if (osync) scroll.append(osync);

  // Planets the API still gives the player but the galaxy has shown empty or someone else's since:
  // apart, under the list, with the API's name, until the API's next list drops them.
  const gone = gonePlanetsOf(id, data, positions, sure);
  if (gone.length) {
    // When OStats Sync's last answer holds as many planets as the API lists, the team already knows where they
    // all are now: the old positions only matter to find a moved planet, so they fold under one line (Nicola,
    // 2026-12-05). Unfolded by a click, kept so through redraws in this page.
    const pull = osyncConnected(store) ? store.get<Record<string, OsyncPull>>(OSYNC_PULLS_KEY, {})[String(id)] : undefined;
    const apiCount = (data.planets ?? []).length;
    const synced = pull?.status === 200 && apiCount > 0 && pull.planets >= apiCount;
    const box = h(doc, synced ? 'details' : 'div', 'pl gone');
    const head = h(doc, synced ? 'summary' : 'div', 'cols', t('marks.gone', { n: gone.length }));
    head.title = t('marks.goneHint');
    if (synced) {
      head.append(h(doc, 'span', 'synced', ` · ${t('osync.goneAll', { n: pull.planets })}`));
      head.title = t('osync.goneAllHint');
      const details = box as HTMLDetailsElement;
      details.open = goneOpen.has(id);
      details.addEventListener('toggle', () => (details.open ? goneOpen.add(id) : goneOpen.delete(id)));
    }
    box.append(head);
    for (const g of gone) {
      const row = h(doc, 'div', `row${g.coords.startsWith(`${here}:`) ? ' active' : ''}`);
      const pn = h(doc, 'span', 'pn', g.name);
      pn.title = g.name;
      const empty = g.seen.player === 0;
      const state = h(doc, 'span', 'cell-r', t(empty ? 'marks.goneEmpty' : 'marks.goneTaken'));
      state.title = t('marks.goneHint');
      row.append(h(doc, 'span', 'idx'), h(doc, 'span', 'where'), pn, state, ageCell(doc, t, g.seen, now, locale));
      row.children[1]!.append(coordsButton(doc, t, g.coords));
      box.append(row);
    }
    scroll.append(box);
  }
  return under;
}

/**
 * Activity through the day as bars (PTRE's and OStats' alike): height = how active (`ratio` of the busiest),
 * colour by that ratio, strength = how well that time was watched (0 = not at all: a grey stub). Then the axis.
 */
function activityBars(doc: Document, slots: { activity: number; ratio: number; strength: number; tip: string }[], axisLabels: [string, string, string]): HTMLElement[] {
  const bars = h(doc, 'div', 'bars');
  bars.setAttribute('role', 'img');
  for (const s of slots) {
    const ratio = Math.min(1, s.ratio);
    const bar = h(doc, 'span', `bar${!s.strength ? ' none' : s.activity === 0 ? '' : ratio < 0.34 ? ' mid' : ' hot'}`);
    // Height: how active; strength: how well that time was checked (a faint bar says little).
    bar.style.setProperty('--h', String(s.activity ? Math.max(0.12, ratio) : 0.06));
    bar.style.opacity = String(0.3 + 0.7 * Math.min(1, s.strength));
    bar.title = s.tip;
    bars.append(bar);
  }
  bars.setAttribute('aria-label', slots.map((s) => s.tip).join('; '));
  const axis = h(doc, 'div', 'axis');
  for (const label of axisLabels) axis.append(h(doc, 'span', '', label));
  return [bars, axis];
}

/** Reads one player's hours from OStats for the view picked, once per page (a click asks again only for a new view). */
function askHours(o: SideOptions, id: number): void {
  const key = `${id}|${hoursScope}`;
  if (hoursAnswers.has(key)) return;
  hoursAnswers.set(key, 'loading');
  void osyncHours({ guard: o.guard, store: o.store, host: o.doc.location.host }, id, hoursScope)
    .catch(() => ({ hours: null, message: 'net' }))
    .then((r) => {
      hoursAnswers.set(key, r);
      refreshSide();
    });
}

/** The «Hours» panel of the player sheet: every day or one weekday, the 24 hours as the teams saw them on OStats. */
function hoursPanel(o: SideOptions, id: number): HTMLElement {
  const { doc, t, locale } = o;
  const box = h(doc, 'div', 'ptre');
  const chips = h(doc, 'div', 'chips');
  // OStats counts weekdays from Monday (0); 2024-01-01 was a Monday, for the locale's short names.
  const dayName = (d: number) => new Date(2024, 0, 1 + d).toLocaleDateString(locale, { weekday: 'short' });
  for (const sc of OSYNC_SCOPES) {
    const c = h(doc, 'button', 'chip', sc === 'all' ? t('osync.hoursAll') : dayName(sc));
    c.type = 'button';
    c.setAttribute('aria-pressed', String(sc === hoursScope));
    c.addEventListener('click', () => {
      hoursScope = sc;
      askHours(o, id);
      refreshSide();
    });
    chips.append(c);
  }
  box.append(chips);
  const answer = hoursAnswers.get(`${id}|${hoursScope}`);
  if (!answer || answer === 'loading') {
    box.append(h(doc, 'p', 'msg', t('galaxy.loading')));
    return box;
  }
  const { hours } = answer;
  if (!hours) {
    const why = answer.message === 'no-token' ? t('osync.noToken') : answer.message === 'no-team' ? t('osync.noTeam') : answer.message === 'net' ? t('osync.hoursNet') : answer.message;
    box.append(h(doc, 'p', 'msg err', t('osync.hoursFailed', { message: why || '?' })));
    return box;
  }
  box.append(h(doc, 'span', 'lbl', t('osync.hoursTitle')));
  const busiest = Math.max(1, ...hours.hours.map((x) => x.active));
  const watched = Math.max(1, ...hours.hours.map((x) => x.seen));
  if (hours.hours.some((x) => x.seen)) {
    const label = (hr: number) => `${String(hr).padStart(2, '0')}:00`;
    box.append(...activityBars(doc, hours.hours.map((x, hr) => ({ activity: x.active, ratio: x.active / busiest, strength: x.seen / watched, tip: t('osync.hourSlot', { label: label(hr), n: x.active, seen: x.seen }) })), [label(0), label(12), label(23)]));
    const last = hours.lastAt ? new Date(hours.lastAt).toLocaleString(locale, { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '—';
    box.append(h(doc, 'p', 'msg', t('osync.hoursFoot', { days: hours.days, last })));
  } else box.append(h(doc, 'p', 'msg', t('osync.hoursNone')));
  return box;
}

/** Reads one player's PTRE data for the frame picked, once per page (a click asks again only for a new frame). */
function askPtre(ptre: PtreDeps, id: number, name: string): void {
  const key = `${id}|${ptreFrame}`;
  if (ptreAnswers.has(key)) return;
  ptreAnswers.set(key, 'loading');
  void ptrePlayerInfo(ptre, { id, name }, ptreFrame)
    .catch(() => ({ info: null, message: '' }))
    .then((r) => {
      ptreAnswers.set(key, r);
      refreshSide();
    });
}

/** The PTRE panel of the player sheet: frames, activity through the day, the team's best report. */
function ptrePanel(o: SideOptions, ptre: PtreDeps, id: number, name: string): HTMLElement {
  const { doc, t, locale, store } = o;
  const box = h(doc, 'div', 'ptre');
  const frames = h(doc, 'div', 'chips');
  for (const f of PTRE_FRAMES) {
    const c = h(doc, 'button', 'chip', t(`ptre.frame.${f}`));
    c.type = 'button';
    c.setAttribute('aria-pressed', String(f === ptreFrame));
    c.addEventListener('click', () => {
      ptreFrame = f;
      askPtre(ptre, id, name);
      refreshSide();
    });
    frames.append(c);
  }
  box.append(frames);
  const answer = ptreAnswers.get(`${id}|${ptreFrame}`);
  if (!answer || answer === 'loading') {
    box.append(h(doc, 'p', 'msg', t('galaxy.loading')));
    return box;
  }
  const profile = ptreProfileUrl(ptre.host, ptre.lang, id);
  const links = h(doc, 'div', 'links');
  const link = (text: string, href: string) => {
    const a = h(doc, 'a', '', text);
    a.href = href;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    links.append(a);
  };
  const { info } = answer;
  if (!info) {
    box.append(h(doc, 'p', 'msg err', t('ptre.failed', { message: answer.message === 'no-key' ? t('ptre.noKey') : answer.message === 'server' ? t('ptre.noServer') : answer.message || '?' })));
    if (profile) link(t('ptre.profile'), profile);
    box.append(links);
    return box;
  }
  box.append(h(doc, 'span', 'lbl', t('ptre.activity')));
  if (info.slots.length) {
    const busiest = info.max || Math.max(1, ...info.slots.map((s) => s.activity));
    const at = (i: number) => info.slots[Math.min(info.slots.length - 1, i)]?.label ?? '';
    box.append(...activityBars(doc, info.slots.map((s) => ({ activity: s.activity, ratio: s.activity / busiest, strength: s.checked / 100, tip: t('ptre.slot', { label: s.label, n: s.activity, pct: Math.round(s.checked) }) })), [at(0), at(Math.floor(info.slots.length / 2)), at(info.slots.length - 1)]));
  } else box.append(h(doc, 'p', 'msg', t('ptre.noActivity')));

  const best = h(doc, 'div', 'best');
  if (info.best) {
    const date = new Date(info.best.at).toLocaleDateString(locale, { day: '2-digit', month: '2-digit', year: '2-digit' });
    best.append(h(doc, 'span', 'lbl', t('ptre.best', { date })), h(doc, 'b', '', t('ptre.bestFleet', { points: formatUnits(info.best.fleetPoints, locale) })));
    const ships = h(doc, 'div', 'ships');
    const known = store.get<ShipsInfo>(SHIPS_INFO_KEY, {});
    for (const [ship, n] of Object.entries(info.best.ships).sort((a, b) => Number(a[0]) - Number(b[0]))) {
      const s = h(doc, 'span', '', `${shipName(Number(ship), known, t)} `);
      s.append(h(doc, 'b', 'mono', formatUnits(n, locale)));
      ships.append(s);
    }
    if (ships.childElementCount) best.append(ships);
    if (info.best.link) link(t('ptre.report'), info.best.link);
  } else best.append(h(doc, 'p', 'msg', t('ptre.noBest')));
  box.append(best);
  if (profile) link(t('ptre.profile'), profile);
  if (links.childElementCount) box.append(links);
  return box;
}

/**
 * The OStats list's bar: «Bring from OStats» reads the target board of the player's teams with its notes (one
 * click, one call, reading only) into the OStats flag and the notes (data/ostats-sync, engines/marks).
 */
function osyncSyncBar(o: SideOptions): HTMLElement {
  const { doc, t, store } = o;
  const bar = h(doc, 'div', 'psync');
  const b = h(doc, 'button');
  b.type = 'button';
  b.append(icon(doc, 'swap', 13), h(doc, 'span', '', t('osync.targetsSync')));
  b.title = t('osync.targetsSyncHint');
  if (osyncSync?.busy) b.setAttribute('aria-busy', 'true');
  b.addEventListener('click', () => {
    if (osyncSync?.busy) return;
    osyncSync = { busy: true, ok: true, text: '' };
    refreshSide();
    void osyncTargets({ guard: o.guard, store, host: doc.location.host })
      .catch(() => ({ ok: false, message: 'net', targets: [] }))
      .then((r) => {
        if (r.ok) {
          const m = mergeOsyncTargets(readMarks(store), r.targets, Date.now());
          store.set(MARKS_KEY, m.marks);
          const parts = [t('osync.targetsSynced', { n: r.targets.length, added: m.added }), m.notes ? t('osync.notesTaken', { n: m.notes }) : '', m.differ ? t('osync.notesDiffer', { n: m.differ }) : ''];
          osyncSync = { busy: false, ok: true, text: parts.filter(Boolean).join(' ') };
        } else {
          osyncSync = { busy: false, ok: false, text: t('osync.targetsFailed', { message: r.message === 'no-token' ? t('osync.noToken') : r.message }) };
        }
        refreshSide();
      });
  });
  bar.append(b);
  if (osyncSync && !osyncSync.busy) {
    const m = h(doc, 'span', `msg${osyncSync.ok ? '' : ' err'}`, osyncSync.text);
    m.setAttribute('role', 'status');
    bar.append(m);
  }
  return bar;
}

/**
 * The PTRE list's bar: «Sync with PTRE» sends the players flagged PTRE and brings the team's targets back
 * (one click, one call, as OGLight); «Manage on PTRE» opens PTRE's own page for the list.
 */
function ptreSyncBar(o: SideOptions, ptre: PtreDeps): HTMLElement {
  const { doc, t, store } = o;
  const bar = h(doc, 'div', 'psync');
  const b = h(doc, 'button');
  b.type = 'button';
  b.append(icon(doc, 'swap', 13), h(doc, 'span', '', t('ptre.sync')));
  b.title = t('ptre.syncHint');
  if (ptreSync?.busy) b.setAttribute('aria-busy', 'true');
  b.addEventListener('click', () => {
    if (ptreSync?.busy) return;
    ptreSync = { busy: true, ok: true, text: '' };
    refreshSide();
    void ptreSyncTargets(ptre, ptreTargets(readMarks(store)))
      .catch(() => ({ ok: false, message: '', targets: [] }))
      .then((r) => {
        if (r.ok) {
          const { marks, added } = mergePtreTargets(readMarks(store), r.targets, Date.now());
          store.set(MARKS_KEY, marks);
          // PTRE's own words after ours: what it did with the list sent (e.g. how many it took).
          ptreSync = { busy: false, ok: true, text: [t('ptre.synced', { n: r.targets.length, added }), r.message && `PTRE: ${r.message}`].filter(Boolean).join(' ') };
        } else {
          const why = r.message === 'no-key' ? t('ptre.noKey') : r.message === 'server' ? t('ptre.noServer') : r.message || '?';
          ptreSync = { busy: false, ok: false, text: t('ptre.failed', { message: why }) };
        }
        refreshSide();
      });
  });
  const manage = h(doc, 'a', '', t('ptre.manage'));
  manage.href = PTRE_TARGETS_PAGE;
  manage.target = '_blank';
  manage.rel = 'noopener noreferrer';
  bar.append(b, manage);
  if (ptreSync && !ptreSync.busy) {
    const m = h(doc, 'span', `msg${ptreSync.ok ? '' : ' err'}`, ptreSync.text);
    m.setAttribute('role', 'status');
    bar.append(m);
  }
  return bar;
}
