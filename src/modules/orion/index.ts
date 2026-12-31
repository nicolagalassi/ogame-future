/**
 * Project Orion pages: what each scanned anomaly and each active mission pays per unit of lithium
 * («×28,9», graded S–C among the offers seen), best first; a launch plan per anomaly that keeps the lithium for the anomalies already
 * under way; how many scans the bar can pay without starving them; and the archive of every anomaly
 * taken on (shown in the journal's Orion tab). Ported from Nicola's Orion Calculator 1.3.7, drawn
 * like Future's inbox summaries (tiles with the resource symbols, the value on the right).
 *
 * COMPLIANCE (AGENTS.md):
 * - §1.1/§1.2 display only: it neither scans, discovers nor redeems. The Discover and collect clicks
 *   are only READ by capture listeners, never stopped, delayed, changed or repeated.
 * - The ships ready on a mission are shown with the game's own pictures (data/ship-icons.ts, its CDN), as the
 *   inbox and the dashboard do: images the page loads, no data sent.
 * - §1.3/§4 no request to the server: everything is read from the tabs the player opened; a DOM-only
 *   observer follows the game redrawing them.
 * - §4.2 no cp=, no planet switching. §1.4 no alarm or notification. §1.9 data stays in this browser.
 */
import { foreignTool } from '../messages';
import type { Store } from '../../core/storage';
import { formatUnits, groupInt } from '../../core/format';
import { resIconSvg } from '../../core/res-icons';
import { icon } from '../../core/icons';
import { OUTCOME_COLORS, PAGE_TOKENS, RARITY_COLORS, RES_COLORS, themed, tint, WINDOW_TOKENS_NO_LINES, display, round, MOUSE } from '../../core/sheet';
import { pageWindow, SHIPS_INFO_KEY, type ShipsInfo } from '../../data/fleet-dispatcher';
import { prefillLink, SIM_TOOLS, waveSimPrefill, type Attacker, type SimTool } from '../../engines/sim-links';
import { COLLECT_DIALOG, depletionHours, isCombat, isDisabled, readBattles, readMissionWaves, readWaveFleet, WAVE_API, WAVE_SIM, lithiumNow, lithiumPerHour, MISSION_CARD, readCollectDialog, readCollectRow, readMissionCard, readScanCard, rewardWords, SCAN_CARD, scanCost, storageCap, type MissionCard } from '../../data/orion';
import { LOG_KEY, yieldChanges, type AccountLog, expectedUnits, followBonuses, LAB_RES, LAB_SHIPS, knownSince, labBonus, learnYields, toToday, unitStory, UNITS_KEY, yieldParts, type Units } from '../../engines/orion-yield';
import { SNAPSHOT_KEY, type AccountSnapshot } from '../../data/account-info';
import { ITEMS_KEY, LF_BONUS_KEY, orionItemBoost, type ActiveItems, type LfBonuses } from '../../data/bonuses';
import { closeInsights, openInsights, type InsightRow } from './insights';
import { closeWaves, openWaves, simShips, WAVES_HOME_KEY, WAVES_SHIFTS_KEY, WAVES_SKIP_KEY } from './waves';
import { FLIGHTS_KEY, keepFlight, type Flights } from '../../engines/flights';
import { currentBodyId, orderedBodies, readPlanetList } from '../../data/planet-list';
import { SERVER_DATA_KEY, type ServerData } from '../../data/server-data';
import { universeOf } from '../messages/spy-table';
import {
  ARCHIVE_KEY, BASE_CARGO, BOARD_KEY, budgetOf, shareTier, type ShareTier, maxRatio, MAX_WAVES, paidRates, prizesOf, trustedMults, TRUST_CLAIMS, waveBonus, byRank, fleetCapacity, shipsFor, cardValue, claimedValues, counted, freeLithium, FOLD_KEY, fromWaves, IGNORED_KEY, launchPlan, LEDGER_KEY, loadArchive, missionsTotal, MULT_KEY, multKey, noRewards, PENDING_KEY, profit, pruneLedger, rankMetric, realValue, restValue, REWARD_KINDS, scansPossible, settle, SHIP_RATE, SORT_KEY, sortOf, SORTS, syncArchive, syncLedger,
  type Archive, type CardState, type Ignored, type Ledger, type LedgerRecord, type Lithium, type Mults, type PendingMap, type Prize, type RewardKind, type Rewards, type SortBy, type Span,
} from '../../engines/orion';
import { msu } from '../../engines/expeditions';
import { gradeModel, LEARN_GRADE, LEARN_OFFERS, noteOffers, OFFERS_KEY, gradeTier, pipsOf, STAR, RARITY_SOURCE, RARITY_TIERS, rarityModel, type GradeModel, type Offers, type RarityModel, TYPE_NAMES, typeM } from '../../data/orion-rarity';
import { matcher } from '../messages/orion-view';
import { shipIcon, shipName } from '../../data/ship-icons';
import { el as h } from '../../core/dom';
import { explain } from '../../core/hover-card';
import { HOVER_CSS, hoverCards, type OfferFacts, type ValueFacts } from './hover';

type T = (key: string, vars?: Record<string, string | number>) => string;

export interface OrionOptions {
  doc: Document;
  store: Store;
  t: T;
  locale: string;
  /** For the waves' simulator links: universe, language, the simulator picked and the player's side. */
  sim: { server: string; lang: string; tool: () => SimTool; player: () => Attacker | null };
}

/** Orion's graphics: 'auto' steps aside when another tool decorates Orion's pages, 'never' draws nothing. The figures are kept in every case. */
export const ORION_LOOK_KEY = 'orion.look';
export type OrionLook = 'auto' | 'always' | 'never';
/** What Future adds to Orion's pages. */
const OURS = '.fut-or-x, .fut-or-box, .fut-or-sum, .fut-or-warn, .fut-or-sim';

const STYLE_ID = 'fut-orion-style';
/* The tokens and shapes of the inbox summaries (messages/style.ts): tiles on a faint panel, the value
   on the right after a rule, mono-width numbers, cyan for what is chosen. */
const CSS = `${HOVER_CSS}
/* Window tokens (core/sheet.ts) for every surface this sheet styles. */
.fut-or-x, .fut-or-box, .fut-or-sum, .fut-or-warn, .fut-or-card, .fut-or-sim, .fut-or-sort { ${WINDOW_TOKENS_NO_LINES} ${PAGE_TOKENS} --tile: ${tint('tile', 10)}; --line: ${tint('tile', 14)}; }
.fut-or-x, .fut-or-box, .fut-or-sum { box-sizing: border-box; font: 11px/16px Verdana, Arial, Helvetica, sans-serif; color: var(--txt); font-variant-numeric: tabular-nums; text-align: left; }
.fut-or-x *, .fut-or-box *, .fut-or-sum * { box-sizing: border-box; }
/* The figures in the display face (DESIGN: Printed Once): big, condensed, the ink of the page. */
.fut-or-tag .fut-or-val b, .fut-or-pill b, .fut-or-k b, .fut-or-free b, .fut-or-board b, .fut-or-pay, .fut-or-sum .fut-or-val b, .fut-or-g {
  font-family: var(--display); font-weight: var(--fut-t-display-weight, 600); font-stretch: var(--fut-t-display-stretch, condensed); }
/* The verdict's colours (a tag, a board row): the grades' S+ and S gold, A green, B blue, C grey; free is gold. */
.fut-or-t-best, .fut-or-t-top, .fut-or-t-free { --t: var(--accent); }
.fut-or-t-good { --t: var(--ok); }
.fut-or-t-fair { --t: color-mix(in srgb, var(--ok) 35%, var(--mute)); }
.fut-or-t-poor { --t: var(--mute); }
.fut-or-t-none { --t: var(--dim); }
/* Tinted, not filled: a dark ground veiled in the verdict's colour, a fine ring, the figure in the colour itself.
   Light ink on dark stays crisp at small sizes (dark ink on a bright fill looked grainy, Nicola 2026-12-22). */
.fut-or-tag, .fut-or-brow .bar i { --fill: color-mix(in srgb, var(--t) 20%, var(--bg)); --ring: color-mix(in srgb, var(--t) 60%, transparent); }
.fut-or-brow .bar i { --fill: color-mix(in srgb, var(--t) 42%, var(--bg)); }
/* S+: the same gold as S, more of it and a full double ring. */
.fut-or-tag.fut-or-t-best { --fill: color-mix(in srgb, var(--t) 34%, var(--bg)); box-shadow: inset 0 0 0 2px var(--t); }
.fut-or-tag.fut-or-t-best .fut-or-val b { color: var(--hi); }

/* ---------- the tag, in the card's title row ---------- */
.fut-or-titled { display: flex !important; flex-wrap: wrap; align-items: center; column-gap: 8px; }
/* A mission: its name with the pencil, then level, badges and stars, from the same edge. Every tag keeps its words
   (issue 446): short of room, the name wraps and the stars go below, whole. */
#orioncomponent .anomalyMission .missionDetailsTitle.fut-or-titled { display: grid !important; grid-template-columns: minmax(0, max-content) minmax(16px, 1fr) auto; align-items: center; row-gap: 2px; padding-left: 10px; }
.missionDetailsTitle.fut-or-titled > :not(.fut-or-tagbox) { grid-column: 1 / 3; }
.missionDetailsTitle.fut-or-titled > .missionNameText { grid-column: 1; grid-row: 1; }
.missionDetailsTitle.fut-or-titled > .missionNameEdit { grid-column: 2; grid-row: 1; justify-self: start; }
.missionDetailsTitle.fut-or-titled > .fut-or-tagbox { grid-column: 3; grid-row: 1 / span 2; }
#orioncomponent .anomalyMission .missionDetailsTitle.fut-or-titled .missionNameText { white-space: normal; overflow-wrap: anywhere; }
#orioncomponent .anomalyMission .missionDetailsTitle.fut-or-titled .missionDetailsSubtitle { flex-wrap: wrap; justify-content: flex-start; gap: 2px 6px; margin: 0; white-space: nowrap; }
/* The game's title casts a text shadow on everything in it: off in the tag, or its figures blur. */
.fut-or-tagbox, .fut-or-tagbox * { text-shadow: none !important; }
.fut-or-tagbox { display: inline-flex; align-items: center; gap: 10px; margin-left: auto; padding: 3px 0; }
.fut-or-tag { display: inline-flex; align-items: stretch; height: 32px; border-radius: ${round(4)} ${round(9)} ${round(9)} ${round(4)}; background: var(--fill); box-shadow: inset 0 0 0 1px var(--ring); color: var(--txt); white-space: nowrap; cursor: default; }
/* The tag's hole: a price tag on the card. */
.fut-or-tag::before { content: ""; align-self: center; flex: none; width: 6px; height: 6px; margin: 0 2px 0 9px; border-radius: 50%; background: var(--t); }
.fut-or-tag .fut-or-g { align-self: center; margin-left: 6px; min-width: 18px; height: 20px; padding: 0 4px; border-radius: ${round(3)}; background: var(--t); color: var(--bg); font-size: 15px; line-height: 20px; text-align: center; }
/* S+: a full block at the head of the tag with a star, where S has only its outline: told apart by shape, not by
   colour alone (Nicola, 2026-12-26). */
.fut-or-tag.fut-or-t-best::before { display: none; }
.fut-or-tag .fut-or-g-Sp { align-self: stretch; display: inline-flex; align-items: center; gap: 4px; height: auto; margin: 0 2px 0 0; padding: 0 8px 0 7px; border-radius: ${round(4)} 0 0 ${round(4)}; font-size: 18px; }
.fut-or-g-Sp::before { content: ""; flex: none; width: 12px; height: 12px; background: currentColor; clip-path: ${STAR}; }
.fut-or-tag .fut-or-g-S { background: none; color: var(--t); box-shadow: inset 0 0 0 1.5px var(--t); }
.fut-or-tag .fut-or-val { display: inline-flex; align-items: center; gap: 6px; padding: 0 10px 0 6px; }
.fut-or-tag .fut-or-val b { font-size: 23px; line-height: 1; color: var(--t); }
.fut-or-t-none .fut-or-val b, .fut-or-t-poor .fut-or-val b { color: var(--hi); }
.fut-or-tag .fut-or-val small { display: flex; flex-direction: column; font: 400 10px/12px Verdana, Arial, sans-serif; }
.fut-or-tag .fut-or-val small { color: var(--mute); }
.fut-or-tag .fut-or-val small .fut-or-word { font-size: 11px; font-weight: 700; color: var(--t); }
/* What a mission gives, on its folded card: in the room the game leaves empty beside its button, so no card grows.
   The reward worth most as a picture with its figure, the next ones beside it, «+n» for the others. */
.fut-or-prize { display: flex; align-items: center; gap: 9px; height: 40px; max-width: 179px; margin-left: 10px; }
.anomalyMission.expanded .fut-or-prize { display: none; }
:is(.fut-or-prize, .fut-hc) .pic { --k: var(--mute); position: relative; flex: none; display: grid; place-items: center; width: 18px; height: 18px; border-radius: ${round(4)}; background: color-mix(in srgb, var(--k) 18%, var(--bg)); box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--k) 45%, transparent); color: var(--k); }
:is(.fut-or-prize, .fut-hc) .pic img { display: block; width: 100%; height: 100%; object-fit: cover; border-radius: inherit; }
:is(.fut-or-prize, .fut-hc) .pic > svg { width: 64%; height: 64%; }
:is(.fut-or-prize, .fut-hc) .k-metal { --k: ${RES_COLORS.metal}; } :is(.fut-or-prize, .fut-hc) .k-crystal { --k: ${RES_COLORS.crystal}; } :is(.fut-or-prize, .fut-hc) .k-deuterium { --k: ${RES_COLORS.deuterium}; }
:is(.fut-or-prize, .fut-hc) .k-artifacts { --k: var(--warn); } :is(.fut-or-prize, .fut-hc) .k-experience { --k: ${RARITY_COLORS[0]}; } :is(.fut-or-prize, .fut-hc) .k-ships, :is(.fut-or-prize, .fut-hc) .k-ship { --k: var(--hi); }
:is(.fut-or-prize, .fut-hc) .pic.big { width: 38px; height: 38px; border-radius: ${round(9)}; }
.fut-or-prize .mark { position: absolute; right: -4px; bottom: -4px; display: grid; place-items: center; width: 16px; height: 16px; border-radius: 50%; background: var(--bg); color: var(--txt); }
.fut-or-prize.ready .pic { box-shadow: 0 0 0 1.5px var(--ok); }
.fut-or-prize.ready .mark { background: var(--ok); color: var(--bg); }
.fut-or-prize .txt { display: grid; gap: 2px; min-width: 0; }
.fut-or-prize b { font: var(--fut-t-display-weight, 600) 13px/18px var(--display); font-stretch: var(--fut-t-display-stretch, condensed); color: var(--txt); white-space: nowrap; }
.fut-or-prize .top { display: flex; align-items: baseline; gap: 5px; white-space: nowrap; }
.fut-or-prize .top b { font-size: 19px; line-height: 19px; color: var(--hi); }
.fut-or-prize .top b.long { font-size: 16px; }
.fut-or-prize .top small { font-size: 12px; line-height: 14px; color: var(--mute); }
.fut-or-prize.ready .top small { color: var(--ok); }
.fut-or-prize .more { display: flex; align-items: center; gap: 3px; }
.fut-or-prize .more b + .pic, .fut-or-prize .more b + .n { margin-left: 2px; }
.fut-or-prize .more .n { padding: 0 5px; border-radius: ${round(9)}; background: var(--tile); color: var(--txt); font: var(--fut-t-display-weight, 600) 13px/18px var(--display); }
@media ${MOUSE} { :is(.fut-or-prize, .fut-hc) .pic.big { transition: transform 150ms cubic-bezier(0.23, 1, 0.32, 1); } .fut-or-prize:hover .pic.big { transform: scale(1.06); } }
@media (prefers-reduced-motion: reduce) { :is(.fut-or-prize, .fut-hc) .pic.big { transition: none; } .fut-or-prize:hover .pic.big { transform: none; } }
/* An estimate wears «≈» and says so; a real value has neither (the state: «vera», «2/3 vere», «stima»). */
.fut-or-tag .fut-or-val .fut-or-about { margin-right: -5px; font: 400 15px/1 Verdana, Arial, sans-serif; color: var(--mute); }
.fut-or-tag .fut-or-val small .fut-or-state.real { color: var(--ok); }
/* The game's collect window: each wave's yield under its cost, in room the row already has. */
.collectWaveRow.fut-or-cwrow { display: grid !important; grid-template-columns: auto minmax(0, 1fr) auto; column-gap: 10px; align-items: center; }
.fut-or-cwrow > .cwWave { grid-area: 1 / 1 / 3 / 2; }
.fut-or-cwrow > .cwRewards { grid-area: 1 / 2 / 3 / 3; }
.fut-or-cwrow > .cwCost { grid-area: 1 / 3; align-self: end; }
.fut-or-cwrow > .fut-or-cw { grid-area: 2 / 3; align-self: start; }
.fut-or-cw { flex: none; display: flex; align-items: baseline; justify-content: flex-end; gap: 6px; white-space: nowrap; }
.fut-or-cw b { font: var(--fut-t-display-weight, 600) 17px/18px var(--display); font-stretch: var(--fut-t-display-stretch, condensed); color: var(--hi); }
.fut-or-cw small { font-size: 10px; color: var(--mute); }
.fut-or-cw.low b { color: var(--warn); }
.fut-or-pay lithium-icon { flex: none; }
/* On a phone the game's page is drawn scaled down: the unit goes (it is in the tap bubble), the word grows. */
/* On a phone the state's word alone: «≈» would push a long title onto one more line. */
@media (pointer: coarse) { .anomalyMission .fut-or-tag .fut-or-val .fut-or-about { display: none; } }
@media (pointer: coarse) { .fut-or-tag .fut-or-val small > span:not(.fut-or-word, .fut-or-state) { display: none; } .fut-or-tag .fut-or-val small .fut-or-word { font-size: 13px; } }
.fut-or-tag .fut-or-pay { display: inline-flex; align-items: center; gap: 4px; padding: 0 10px; border-left: 1.5px dashed var(--ring); color: var(--hi); font-size: 17px; }
/* The rarity beside the tag: four gems, as many filled as the type is rare, in the game's rarity colours. */
.fut-or-pips { display: inline-flex; flex-direction: column; align-items: center; justify-content: center; gap: 3px; height: 32px; padding: 0 9px; border-radius: ${round(6)}; background: color-mix(in srgb, currentColor 14%, var(--bg)); box-shadow: inset 0 0 0 1px color-mix(in srgb, currentColor 45%, transparent); color: var(--mute); cursor: default; }
.fut-or-gems { display: inline-flex; gap: 4px; }
.fut-or-pips i { width: 7px; height: 7px; transform: rotate(45deg); border: 1px solid currentColor; opacity: 0.5; }
.fut-or-pips i.on { background: currentColor; opacity: 1; }
.fut-or-pips small { font: 700 10px/11px Verdana, Arial, sans-serif; white-space: nowrap; }
${RARITY_TIERS.map((k, i) => `.fut-or-rar-${k} { color: ${[RARITY_COLORS[2], RARITY_COLORS[1], RARITY_COLORS[0], OUTCOME_COLORS.artefact][i]}; }`).join(' ')}
/* A mission's waves, a bar under the rarity and the tag, as wide as the two, however many they are: fought light, the one on its way
   in the pawn's colour (it is the one to act on). The padding is room for the pointer. */
.fut-or-tagbox.fut-or-waved { position: relative; padding: 0 0 6px; }
.fut-or-waves { position: absolute; left: 0; right: 0; bottom: -6px; display: flex; gap: 3px; padding: 4px 0; }
.fut-or-waves i { flex: 1; height: 4px; border-radius: ${round(2)}; background: ${tint('tile', 30)}; }
.fut-or-waves i.done { background: var(--mute); }
.fut-or-waves i.now { background: var(--accent); }
.fut-or-pips.fut-or-rank { box-shadow: inset 0 0 0 1px var(--accent); }
.fut-or-rar.fut-or-rank.none { color: var(--dim); }

/* ---------- what the mission is worth: one shape, one place on every card (issue 444) ---------- */
/* Beside the button that launches it on the scanner, beside the briefing on a mission: the rewards keep their whole
   row and wrap there as the game lets them. MSU over MSU an hour, figures and units each in a column. */
.fut-or-worth { display: grid; flex: 0 0 auto; box-sizing: border-box; width: 206px; grid-template-columns: auto auto 1fr; grid-auto-rows: 18px; align-content: center; align-items: center; column-gap: 4px; padding: 1px 10px; border-radius: ${round(4)}; background: var(--tile); color: var(--mute); font: 11px/18px Verdana, Arial, sans-serif; white-space: nowrap; }
.fut-or-worth .fut-or-total, .fut-or-worth .fut-or-hour { display: contents; }
.fut-or-worth .fut-or-total b { justify-self: end; color: var(--hi); font: ${display('17px/18px')}; font-variant-numeric: tabular-nums; }
.fut-or-worth .fut-or-hour b { grid-column: 1; }
.fut-or-worth .fut-or-hour.fut-or-rank b { box-shadow: inset 0 -2px 0 var(--accent); }
.fut-or-worth .fut-or-of { grid-column: 1 / -1; }
.fut-or-worth .fut-or-go { grid-column: 3; grid-row: 1 / span 2; justify-self: end; margin-left: 10px; }
.anomalyMission .fut-or-worth { width: 212px; }
#orioncomponent .anomalyMission.fut-or-card .possibleRewardsList { justify-content: flex-start; }
/* What the order picked reads, and a delivery's hold: after the rewards, wrapping with them. */
.fut-or-pills { display: inline-flex; flex-wrap: wrap; align-items: center; gap: 4px 6px; }
.fut-or-pill { display: inline-flex; align-items: center; gap: 4px; min-height: 22px; padding: 0 9px; border-radius: ${round(11)}; background: var(--tile); color: var(--mute); white-space: nowrap; }
.fut-or-pill b { font-size: 15px; line-height: 1; color: var(--hi); }
.fut-or-pill.fut-or-rank { box-shadow: inset 0 0 0 1px var(--accent); }
.fut-or-pill.fut-or-rank.none { box-shadow: none; color: var(--dim); }
.fut-or-pill.fut-or-cargo svg { color: var(--mute); }
.fut-or-now { display: flex; margin: 4px 0 0; justify-content: flex-start; }
.fut-or-go { display: flex; flex-direction: column; align-items: center; gap: 2px; font-size: 10px; line-height: 12px; }
.fut-or-go strong { color: var(--hi); font-weight: 700; }
.fut-or-dot { display: inline-grid; place-items: center; width: 16px; height: 16px; border-radius: 50%; background: var(--ok); color: var(--bg); flex: none; }
.fut-or-go.short .fut-or-dot { background: var(--warn); color: var(--bg); }
.fut-or-go.short strong { color: var(--warn); }
/* The game's briefing on one line; the whole text in its tooltip (and the tap bubble). */
html:not([data-fut-or-hidden]) .fut-or-clamp { display: -webkit-box !important; -webkit-line-clamp: 1; -webkit-box-orient: vertical; overflow: hidden !important; }
/* Data hidden (the eye): the cards as the game draws them. */
html[data-fut-or-hidden] .fut-or-x { display: none !important; }

/* ---------- the lithium box ---------- */
.fut-or-box { margin: 6px 0 10px; padding: 10px 14px; border-radius: ${round(6)}; background: var(--raised); }
.fut-or-head { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 10px; }
.fut-or-free { display: inline-flex; align-items: baseline; gap: 6px; flex: none; color: var(--mute); }
.fut-or-free b { font-size: 28px; line-height: 1; color: var(--ok); }
.fut-or-free.neg b { color: var(--neg); }
.fut-or-tank, .fut-or-grow { flex: 1 1 auto; min-width: 28px; }
.fut-or-tank { display: flex; height: 10px; border-radius: ${round(5)}; background: var(--bg); box-shadow: inset 0 0 0 1px var(--line); overflow: hidden; }
.fut-or-tank i { display: block; height: 100%; }
.fut-or-tank .held { background: var(--dim); } .fut-or-tank .free { background: var(--ok); } .fut-or-tank .neg { background: var(--neg); }
.fut-or-tools { display: inline-flex; flex-wrap: wrap; align-items: center; justify-content: flex-end; gap: 6px; margin-left: auto; }
.fut-or-tool, .fut-or-fold { display: inline-flex; align-items: center; justify-content: center; gap: 6px; height: 26px; padding: 0 7px; border: 0; border-radius: ${round(4)}; background: var(--band-2); color: var(--hi); font: 11px/1 Verdana, Arial, sans-serif; cursor: pointer;
  transition: transform 160ms var(--ease-out), box-shadow 140ms ease; }
.fut-or-fold { width: 26px; padding: 0; }
.fut-or-tool[aria-pressed="true"] { box-shadow: inset 0 0 0 1px var(--accent); color: var(--accent); }
.fut-or-fold[aria-pressed="false"] { color: var(--mute); }
@media ${MOUSE} { .fut-or-tool:hover, .fut-or-fold:hover { box-shadow: inset 0 0 0 1px ${tint('tile', 55)}; } .fut-or-tool[aria-pressed="true"]:hover { box-shadow: inset 0 0 0 1px var(--accent); } }
.fut-or-tool:active, .fut-or-fold:active { transform: scale(0.96); }
.fut-or-tool:focus-visible, .fut-or-fold:focus-visible { outline: 2px solid var(--accent); outline-offset: 1px; }
@media (pointer: coarse) { .fut-or-tool, .fut-or-fold, .fut-or-sort select { height: 40px; } .fut-or-fold { width: 40px; } }
.fut-or-tool, .fut-or-fold, .fut-or-brow, .fut-or-sort select, .fut-or-sw { -webkit-tap-highlight-color: transparent; }
.fut-or-sort { display: inline-flex; align-items: center; gap: 6px; color: var(--mute); font: 11px/16px Verdana, Arial, sans-serif; }
.fut-or-sort select { field-sizing: content; height: 26px; padding: 0 6px; border: 0; border-radius: ${round(4)}; background: var(--band-2); color: var(--hi); font: inherit; cursor: pointer; }
@media ${MOUSE} { .fut-or-sort select:hover { box-shadow: inset 0 0 0 1px ${tint('tile', 55)}; } }
.fut-or-sort select:focus-visible { outline: 2px solid var(--accent); outline-offset: 1px; }
.fut-or-kline { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 18px; margin-top: 8px; }
.fut-or-k { display: inline-flex; align-items: center; color: var(--mute); white-space: pre; }
.fut-or-k svg { margin-right: 4px; color: var(--dim); }
.fut-or-k .fut-or-ring { margin-right: 5px; }
.fut-or-k b { font-size: 15px; line-height: 1; color: var(--hi); }
.fut-or-k.warn, .fut-or-k.warn b, .fut-or-k.warn svg { color: var(--warn); }
.fut-or-ring { width: 14px; height: 14px; border-radius: 50%; background: conic-gradient(var(--mute) calc(var(--p) * 360deg), ${tint('tile', 25)} 0); -webkit-mask: radial-gradient(circle 4px, transparent 98%, black); mask: radial-gradient(circle 4px, transparent 98%, black); }
.fut-or-box.folded .fut-or-free b { font-size: 20px; }
/* The ranking board: one row per offer, the bar in the verdict's colour; a click shows its card. */
.fut-or-board { display: flex; flex-direction: column; gap: 3px; margin-top: 10px; }
.fut-or-brow { display: grid; grid-template-columns: 18px minmax(0, 1fr) 80px 196px 78px 16px; align-items: center; column-gap: 8px; width: 100%; padding: 5px 8px; border: 0; border-radius: ${round(4)}; background: var(--surface); color: var(--txt); font: inherit; text-align: left; cursor: pointer;
  transition: background-color 140ms ease, transform 160ms var(--ease-out); }
@media ${MOUSE} { .fut-or-brow:hover { background: var(--hover); } }
.fut-or-brow:active { background: var(--hover); transform: scale(0.99); }
.fut-or-brow:focus-visible { outline: 2px solid var(--accent); outline-offset: 1px; }
.fut-or-brow .rk { font: ${display('16px/1')}; color: var(--dim); text-align: center; }
.fut-or-brow:first-child .rk { color: var(--accent); }
.fut-or-brow .n { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--hi); }
.fut-or-brow .n small { display: block; overflow: hidden; text-overflow: ellipsis; color: var(--mute); font-size: 10px; line-height: 13px; }
.fut-or-brow .bar { position: relative; display: flex; align-items: center; height: 20px; border-radius: ${round(4)}; background: var(--bg); overflow: hidden; }
.fut-or-brow .bar i { position: absolute; left: 0; top: 0; bottom: 0; min-width: 46px; border-radius: ${round(4)}; background: var(--fill); box-shadow: inset 0 0 0 1px var(--ring), inset 3px 0 0 var(--t); }
.fut-or-brow .bar i[hidden] { display: none; }
.fut-or-brow .bar b { position: relative; padding-left: 9px; font-size: 15px; line-height: 1; color: var(--t); }
.fut-or-brow .bar b svg { margin-right: 4px; vertical-align: -1px; }
.fut-or-brow .bar b em { margin-left: 2px; font: 400 10px/1 Verdana, Arial, sans-serif; }
/* Ordered by something else: MSU per lithium stays readable at the bar's end. */
.fut-or-brow .bar small { position: relative; margin-left: auto; padding: 0 7px 0 6px; font-size: 11px; line-height: 1; color: var(--hi); }
.fut-or-t-none .bar b, .fut-or-t-poor .bar b { color: var(--hi); }
/* «27,5M/h» is longer than «×31»: the shortest fill still holds it. */
.fut-or-brow .bar.hour i { min-width: 66px; }
.fut-or-brow.hour { grid-template-columns: 18px minmax(0, 1fr) 116px 196px 78px 16px; }
.fut-or-brow .bar.none b { color: var(--mute); }
/* The rewards in short: as many as their column holds whole (BOARD_ROOM), the others counted. */
.fut-or-brow .rw { display: flex; align-items: center; gap: 9px; min-width: 0; white-space: nowrap; }
.fut-or-brow .rw b { font-size: 14px; line-height: 16px; }
.fut-or-brow .rw .n { flex: none; padding: 0 6px; border-radius: ${round(9)}; background: var(--tile); color: var(--txt); font: var(--fut-t-display-weight, 600) 13px/18px var(--display); font-stretch: var(--fut-t-display-stretch, condensed); }
.fut-or-brow .rw .slim { display: none; }
.fut-or-brow .pay { display: inline-flex; align-items: center; gap: 4px; justify-content: flex-end; color: var(--hi); font-size: 14px; white-space: nowrap; }

.fut-or-brow .go { display: inline-grid; place-items: center; width: 16px; height: 16px; border-radius: 50%; }
.fut-or-brow .go:not(:empty) { background: var(--ok); color: var(--bg); }
.fut-or-brow .go.short { background: var(--warn); color: var(--bg); }
/* Small reward chips (board, missions total): symbol and amount, in the resource's colour. */
.fut-or-m { --dot: ${RES_COLORS.metal}; } .fut-or-c { --dot: ${RES_COLORS.crystal}; } .fut-or-d { --dot: ${RES_COLORS.deuterium}; } .fut-or-li { --dot: var(--accent-hi); }
.fut-or-ships { --dot: var(--hi); } .fut-or-artifacts { --dot: ${OUTCOME_COLORS.artefact}; } .fut-or-experience { --dot: ${OUTCOME_COLORS.lifeform}; }
.fut-or-chips { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 12px; }
.fut-or-chip { display: inline-flex; align-items: center; gap: 4px; font-size: 12px; font-weight: 700; color: var(--dot, var(--hi)); white-space: nowrap; }
.fut-or-chip.neg { color: var(--neg); }
.fut-or-chip.fut-or-note { font-weight: 400; color: var(--mute); white-space: normal; }
.fut-or-chip svg { flex: none; }
.fut-or-chip small { margin-left: 2px; font-size: 11px; font-weight: 400; color: var(--mute); }
/* The anomalies held back for (scanner): the lithium's own detail, right under its figures. One tile each, two a
   line, built like the board's rows; the whole tile is the switch. */
.fut-or-k .held { width: 10px; height: 10px; margin-right: 6px; border-radius: ${round(3)}; background: var(--dim); }
.fut-or-rows { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 3px; margin-top: 6px; }
.fut-or-row.fut-or-sw { display: grid; grid-template-columns: auto minmax(0, 1fr) auto; align-items: center; column-gap: 10px; padding: 5px 10px 5px 8px; border-radius: ${round(4)}; background: var(--surface); text-align: left;
  transition: background-color 140ms ease, transform 160ms var(--ease-out); }
.fut-or-row:last-child:nth-child(odd) { grid-column: 1 / -1; }
@media ${MOUSE} { .fut-or-row.fut-or-sw:hover { background: var(--hover); } }
.fut-or-row.fut-or-sw:active { transform: scale(0.99); }
.fut-or-row .n { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--hi); }
.fut-or-row .n small { display: block; overflow: hidden; text-overflow: ellipsis; color: var(--mute); font-size: 10px; line-height: 13px; }
.fut-or-row .n .over { color: var(--warn); }
.fut-or-row .v { display: inline-flex; align-items: center; gap: 4px; color: var(--hi); font: ${display('15px/1')}; white-space: nowrap; }
.fut-or-row .v.partial { color: var(--warn); }
.fut-or-row.off { background: transparent; box-shadow: inset 0 0 0 1px ${tint('tile', 12)}; }
.fut-or-row.off .n { color: var(--mute); }
.fut-or-row.off .v { color: var(--mute); text-decoration: line-through; }
.fut-or-row.off .v svg { opacity: 0.5; }
.fut-or-sw { position: relative; display: inline-flex; align-items: center; gap: 8px; padding: 0; border: 0; background: none; color: var(--txt); font: inherit; cursor: pointer; }
.fut-or-sw i { position: relative; width: 26px; height: 14px; border-radius: ${round(7)}; background: #3A4756; flex: none; transition: background-color 140ms ease; }
.fut-or-sw i::after { content: ""; position: absolute; top: 2px; left: 2px; width: 10px; height: 10px; border-radius: 50%; background: var(--txt); transition: transform 140ms cubic-bezier(0.23, 1, 0.32, 1); }
.fut-or-sw[aria-checked="true"] i { background: var(--accent); }
.fut-or-sw[aria-checked="true"] i::after { transform: translateX(12px); background: var(--bg); }
.fut-or-sw:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; border-radius: ${round(3)}; }
@media ${MOUSE} { .fut-or-sw:hover i { background: #4A5768; } .fut-or-sw[aria-checked="true"]:hover i { background: var(--accent); } }
/* The missions under way, whole: their sum under the lithium box. */
.fut-or-sum { display: flex; flex-direction: column; gap: 6px; margin: -4px 0 10px; padding: 8px 14px; border-radius: ${round(6)}; background: var(--raised); }
.fut-or-sum .fut-or-top { display: flex; flex-wrap: wrap; align-items: baseline; gap: 4px 12px; }
.fut-or-sum .fut-or-cap { color: var(--hi); font-weight: 700; }
.fut-or-sum .fut-or-val { display: inline-flex; align-items: baseline; gap: 6px; }
.fut-or-sum .fut-or-val b { font-size: 20px; line-height: 1; color: var(--hi); }
.fut-or-sum .fut-or-val small { color: var(--mute); }
.fut-or-sum .fut-or-risk { margin-left: auto; color: var(--warn); }
.fut-or-sum .fut-or-off { color: var(--mute); }
.fut-or-sum .fut-or-off:not(.fut-or-risk ~ *) { margin-left: auto; }
.fut-or-sum > .fut-or-chips { padding-top: 6px; border-top: 1px solid var(--line); }
.fut-or-sim { display: inline-flex; align-items: center; justify-content: center; color: var(--accent); }
@media ${MOUSE} { .fut-or-sim:hover { color: var(--text); } }
.fut-or-wsim { gap: 6px; height: 32px; margin-right: 10px; padding: 0 10px; border: 0; border-radius: ${round(4)}; background: var(--tile); font: ${display('14px')}; white-space: nowrap; cursor: pointer; }
.fut-or-wsim:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
/* The game's figures of a card (level, target, duration, waves, distance, type, cost) as Future's tiles:
   label on top, value under it, one tile per column. CSS only: the game's nodes, links and handlers stay. */
.scannerResultCard.fut-or-card .scannerResultTable { display: grid !important; grid-template-columns: minmax(0, 0.7fr) minmax(0, 1.2fr) minmax(0, 0.9fr) minmax(0, 0.7fr) minmax(0, 0.9fr) minmax(0, 1fr) max-content !important; column-gap: 6px !important; row-gap: 0 !important; }
.scannerResultCard.fut-or-card .scannerResultRow { display: contents !important; }
.scannerResultCard.fut-or-card .scannerResultRow > .cell { display: flex !important; align-items: center !important; justify-content: flex-start !important; gap: 4px !important; min-width: 0 !important; margin: 0 !important; background: var(--tile) !important; text-align: left !important; white-space: nowrap !important; }
.scannerResultCard.fut-or-card .scannerResultRow.header > .cell { padding: 6px 9px 1px !important; border-radius: ${round(4)} ${round(4)} 0 0 !important; color: var(--mute) !important; font: 400 10px/13px Verdana, Arial, sans-serif !important; }
.scannerResultCard.fut-or-card .scannerResultRow:not(.header) > .cell { padding: 2px 9px 7px !important; border-radius: 0 0 ${round(4)} ${round(4)} !important; color: var(--hi) !important; font: 700 13px/17px Verdana, Arial, sans-serif !important; font-variant-numeric: tabular-nums !important; }
.scannerResultCard.fut-or-card .scannerResultRow:not(.header) > .cell a { color: var(--link, ${themed('link')}) !important; text-decoration: none !important; }
@media ${MOUSE} { .scannerResultCard.fut-or-card .scannerResultRow:not(.header) > .cell a:hover { color: var(--hi) !important; text-decoration: underline !important; } }
.scannerResultCard.fut-or-card .scannerResultRow .headerLabelWithInfo { display: inline-flex !important; align-items: center !important; gap: 3px !important; }
.anomalyMission.fut-or-card .missionDetailsRow > .cell { align-items: flex-start !important; justify-content: flex-start !important; padding: 6px 9px 7px !important; border-radius: ${round(4)} !important; background: var(--tile) !important; text-align: left !important; color: var(--hi) !important; font-weight: 700 !important; font-variant-numeric: tabular-nums !important; }
.anomalyMission.fut-or-card .missionDetailsRow > .cell .cellLabel { margin: 0 0 4px !important; color: var(--mute) !important; font: 400 10px/13px Verdana, Arial, sans-serif !important; text-align: left !important; }
.anomalyMission.fut-or-card .missionDetailsRow > .cell.briefingCell, .anomalyMission.fut-or-card .missionDetailsRow > .cell.possibleRewardsCell { font-weight: 400 !important; }
.fut-or-warn { margin: 6px 0; padding: 8px 12px; border-radius: ${round(4)}; background: color-mix(in srgb, var(--neg, var(--bad)) 16%, var(--raised)); box-shadow: inset 0 0 0 1px var(--bad); color: #FFD7D2; font: 12px/16px Verdana, Arial, sans-serif; }
.fut-or-warn b { color: ${themed('glare')}; }
@media (max-width: 640px) {
  /* The reward worth most, and how many others. */
  .fut-or-brow, .fut-or-brow.hour { grid-template-columns: 14px minmax(0, 1fr) 72px max-content 16px; column-gap: 7px; } .fut-or-brow .pay, .fut-or-brow .bar.hour small { display: none; }
  .fut-or-brow .rw { gap: 5px; justify-content: flex-end; } .fut-or-brow .rw > :not(:first-child) { display: none; } .fut-or-brow .rw > .slim { display: block; }
  .fut-or-rows { grid-template-columns: minmax(0, 1fr); }
}
`;

/**
 * A card's verdict, the colour of its tag: from its grade once the grades are learned (S top … C poor), until then
 * from its share of the best MSU per lithium seen (Nicola, 2026-12-22: the verdict at a glance, in a word).
 */
type Tier = ShareTier | 'best' | 'free' | 'none';

/** One offer of the scanner, in short, for the ranking board. */
interface BoardRow {
  card: Element;
  name: string;
  coords: string;
  stars: number;
  mode: string;
  waves: number;
  tier: Tier;
  /** The tag's value (figure and words), drawn again in the row. */
  value: HTMLElement;
  /** MSU per lithium, for the bar; null when it has none (free, not valued, no cost). */
  x: number | null;
  /** The figure of the order picked (rankMetric); null when the card has none. */
  metric: number | null;
  free: boolean;
  hours: number | null;
  /** What its small windows say (hover.ts): what it gives and asks, and its value. */
  offer: OfferFacts;
  worth: ValueFacts | null;
  /** Whether the lithium covers every wave; null where there is no plan. */
  go: boolean | null;
  rarity: (typeof RARITY_TIERS)[number] | null;
}

/** "3h 05m"; over a day "1g 3h". */
export const hoursText = (hours: number): string => {
  const minutes = Math.round(hours * 60);
  if (minutes >= 24 * 60) return `${Math.floor(minutes / 1440)}d ${Math.floor((minutes % 1440) / 60)}h`;
  return `${Math.floor(minutes / 60)}h ${String(minutes % 60).padStart(2, '0')}m`;
};

/** A card counts while it is in the page AND shown: after Discover the game may remove it or just hide it. */
const isShown = (el: Element) => el.isConnected && el.getClientRects().length > 0;

/** Returns a redraw, for after a change in the settings. */
export function watchOrion(o: OrionOptions): () => void {
  const { doc, store, t, locale } = o;
  const win = pageWindow() as Window & { lithiumProduction?: unknown; scannerLoca?: Record<string, string> };
  const fmt = (n: number) => formatUnits(n, locale);
  /** MSU per lithium: one decimal while small («×28,9»), the usual short units above. */
  const ratio = (x: number) => (x < 100 ? x.toLocaleString(locale, { maximumFractionDigits: 1 }) : fmt(x));
  const pct = (x: number) => x.toLocaleString(locale, { style: 'percent', maximumFractionDigits: 0 });
  /** The game's own names for artifacts and lifeform experience (scanner localisation), to tell them apart. */
  const words = rewardWords(win);
  const sortBy = (): SortBy => sortOf(store.get<string>(SORT_KEY, 'lithium'));
  const spanText = (x: Span) => (x.min === x.max ? fmt(x.min) : `${fmt(x.min)}–${fmt(x.max)}`);
  const KIND_ICON: Record<RewardKind, 'fleet' | 'star' | 'chart'> = { ships: 'fleet', artifacts: 'star', experience: 'chart' };
  /** Text with <b> around each {var} (but `held`, a phrase of its own): the figures stand out. */
  const rich = (key: string, vars: Record<string, string | number>) => {
    const span = h(doc, 'span');
    const text = t(key, Object.fromEntries(Object.keys(vars).map((k) => [k, `\u0000${k}\u0000`])));
    text.split('\u0000').forEach((part, i) => {
      if (i % 2) span.append(part === 'held' ? String(vars[part] ?? '') : h(doc, 'b', '', String(vars[part] ?? '')));
      else if (part) span.append(part);
    });
    return span;
  };
  /** The game's own lithium symbol (its custom element, styled by the game's CSS). */
  const lithiumIcon = () => {
    const i = doc.createElement('lithium-icon');
    i.setAttribute('sq16', '');
    i.setAttribute('icon-blue', '');
    return i;
  };
  const svg = (html: string) => {
    const s = h(doc, 'span');
    s.innerHTML = html;
    return s.firstElementChild ?? s;
  };
  // ---------- drawn or not ----------
  let quiet = false;
  let foreign = false;
  let looked = -1;
  /** Nothing to draw: the player's choice, or another tool on these pages (once seen, for the whole page). */
  const silent = (): boolean => {
    const look = store.get<OrionLook>(ORION_LOOK_KEY, 'always');
    if (look !== 'auto') return look === 'never';
    if (foreign) return true;
    const roots = Array.from(doc.querySelectorAll('#scannerResultHolder, .orionTabContentWrapper.anomalyMissions'));
    // Looked at again only when something came or went: the game's countdowns change the page every second.
    const size = roots.reduce((n, r) => n + r.getElementsByTagName('*').length, 0);
    if (size !== looked) foreign = roots.some((r) => foreignTool(r, OURS));
    looked = size;
    return foreign;
  };
  /** Orion's pages as the game drew them. */
  const strip = () => {
    doc.getElementById(STYLE_ID)?.remove();
    closeInsights();
    closeWaves();
    doc.documentElement.removeAttribute('data-fut-or-hidden');
    doc.querySelectorAll(OURS).forEach((n) => n.remove());
    doc.querySelectorAll('[class*="fut-or-"]').forEach((n) => n.classList.remove(...Array.from(n.classList).filter((c) => c.startsWith('fut-or-'))));
    doc.querySelectorAll<HTMLElement>('[data-fut-sim]').forEach((n) => {
      n.style.display = '';
      n.removeAttribute('data-fut-sim');
    });
    doc.querySelectorAll('.collectWaveRow[data-fut-or]').forEach((n) => n.removeAttribute('data-fut-or'));
  };
  const dress = () => {
    if (doc.getElementById(STYLE_ID)) return;
    const style = h(doc, 'style');
    style.id = STYLE_ID;
    style.textContent = CSS;
    doc.head.append(style);
  };

  const loadLedger = () => store.get<Ledger>(LEDGER_KEY, {});
  const loadIgnored = () => store.get<Ignored>(IGNORED_KEY, {});
  const loadArch = () => loadArchive(store.get<Archive | null>(ARCHIVE_KEY, null));
  const live = (): LedgerRecord[] => {
    const p = pruneLedger(loadLedger(), Date.now());
    if (p.changed) store.set(LEDGER_KEY, p.ledger);
    return counted(p.ledger, loadIgnored());
  };
  const lithium = (): Lithium | null => {
    const now = lithiumNow(doc);
    return now === null ? null : { now, perHour: lithiumPerHour(doc, win), stopsIn: depletionHours(doc), cap: storageCap(doc) };
  };
  const CSS_ESCAPE = (s: string) => s.replace(/["\\]/g, '');

  // ---------- the missions tab: ledger and archive ----------
  let lastPrint: string | null = null;
  const syncMissions = () => {
    const tab = doc.querySelector('#orionMission, .orionTabContentWrapper.anomalyMissions');
    if (!tab) return;
    // An empty list must be synced too (everything collected or expired).
    tab.setAttribute('data-fut-or-synced', '1');
    const read = Array.from(doc.querySelectorAll(MISSION_CARD)).map((c) => readMissionCard(c));
    const pending = store.get<PendingMap>(PENDING_KEY, {});
    const print = read.map((m) => `${m.id}:${m.cost}:${cardValue(m.rewards)}:${m.incoming}/${m.total}`).join('#');
    // Skipped only when nothing moved: the same list, nothing pending, and the ledger holds exactly the missions
    // listed. An empty overview prints '' too, and a backup merged or another tab can bring a mission back (issue 363).
    const listed = read.map((m) => m.coords).filter(Boolean).sort().join('|');
    const heldNow = Object.values(loadLedger()).filter((r) => r.source === 'mission').map((r) => r.coords).sort().join('|');
    if (print === lastPrint && listed === heldNow && !Object.keys(pending).length) return;
    lastPrint = print;
    const now = Date.now();
    // The ledger: each mission projected onto its last wave; the ones no longer listed are dropped.
    const ledger = syncLedger(loadLedger(), read.map((m) => ({ ...m, lithium: m.rewards.lithium })), now);
    store.set(LEDGER_KEY, ledger);
    // An ignored anomaly that is gone is forgotten, so a new one at the same coordinates counts again.
    const ignored = loadIgnored();
    if (Object.keys(ignored).some((c) => !ledger[c])) store.set(IGNORED_KEY, Object.fromEntries(Object.keys(ignored).filter((c) => ledger[c]).map((c) => [c, true])));
    // The archive: written down or updated, collections settled once the game has paid out.
    let archive = syncArchive(loadArch(), read.filter((m) => m.id).map((m) => ({ id: m.id, name: m.name, coords: m.coords, level: m.level, stars: m.stars, mode: m.mode, kind: m.kind, spawnedAt: m.spawnedAt, wave: m.incoming, waves: m.total })), now);
    const states = new Map<string, CardState>(read.filter((m) => m.id).map((m) => [m.id, { cost: m.cost, value: cardValue(m.rewards), rewards: m.rewards }]));
    const s = settle(pending, archive, states, (id) => !!doc.querySelector(`${COLLECT_DIALOG}[data-space-object-id="${CSS_ESCAPE(id)}"]`), now);
    archive = s.archive;
    if (s.changed) store.set(PENDING_KEY, s.pending);
    store.set(ARCHIVE_KEY, archive);
  };

  // ---------- Discover on a scanner card: noted once the card has really left the scanner ----------
  const discovered = new Map<string, LedgerRecord>();
  const DISCOVER_TTL = 15_000;
  doc.addEventListener(
    'click',
    (e) => {
      const target = e.target as Element | null;
      const card = target?.closest?.(SCAN_CARD);
      if (!card || !target?.closest('.discoverButton')) return;
      const c = readScanCard(card);
      if (!c.coords || !c.cost) return;
      // Only PENDING: the game can refuse (limit reached, position taken) and leave the card there.
      discovered.set(c.coords, { coords: c.coords, name: c.name || c.coords, cost: c.cost, lithium: c.rewards.lithium, msu: msu(c.rewards), endAt: Date.now() + c.hours * 3_600_000, source: 'scanner', at: Date.now() });
    },
    true,
  );
  const commitDiscovered = () => {
    if (!discovered.size) return;
    const onScreen = new Set(Array.from(doc.querySelectorAll(SCAN_CARD)).filter(isShown).map((c) => readScanCard(c).coords));
    const ledger = { ...loadLedger() };
    let changed = false;
    for (const [coords, r] of [...discovered]) {
      if (!onScreen.has(coords)) {
        // Real figures win: a mission record is not replaced.
        if (ledger[coords]?.source !== 'mission') ledger[coords] = r;
        discovered.delete(coords);
        changed = true;
      } else if (Date.now() - r.at > DISCOVER_TTL) discovered.delete(coords);
    }
    if (changed) store.set(LEDGER_KEY, ledger);
  };

  // ---------- the collect: read only ----------
  // The card's "collect" button opens the game's dialog (waves, total cost, Accept / Cancel): Accept is
  // what gets noted. With "don't show again today" there is no dialog and the card button itself is
  // noted. Either way it is PENDING until the game has paid out (see settle in engines/orion).
  let dialogSeen = 0;
  const addPending = (id: string, p: PendingMap[string]) => store.set(PENDING_KEY, { ...store.get<PendingMap>(PENDING_KEY, {}), [id]: p });
  const cardOf = (id: string) => doc.querySelector(`${MISSION_CARD}[data-space-object-id="${CSS_ESCAPE(id)}"]`);
  doc.addEventListener(
    'click',
    (e) => {
      const target = e.target as Element | null;
      if (target?.closest?.(COLLECT_DIALOG) || target?.closest?.('.ui-dialog')?.querySelector(COLLECT_DIALOG)) dialogSeen = Date.now();
      const confirm = target?.closest?.('.orionCollectConfirm');
      const dialog = confirm?.closest(COLLECT_DIALOG);
      if (confirm && dialog && !isDisabled(confirm)) {
        const d = readCollectDialog(dialog);
        if (!d.id) return;
        const el = cardOf(d.id);
        const m: MissionCard | null = el ? readMissionCard(el) : null;
        addPending(d.id, { at: Date.now(), via: 'dialog', cost: d.cost, rewards: d.rewards, before: m?.rewards ?? null, cardCost: m?.cost ?? 0, cardValue: m ? cardValue(m.rewards) : 0, wave: d.waves.length ? Math.max(...d.waves) : (m?.incoming ?? 0), waves: d.waves.length });
        return;
      }
      const button = target?.closest?.('.collectRewards');
      const card = button?.closest(MISSION_CARD);
      if (!button || !card || isDisabled(button)) return;
      const m = readMissionCard(card);
      if (!m.id) return;
      const at = Date.now();
      const p = { at, via: 'card' as const, cost: m.cost, rewards: m.rewards, before: m.rewards, cardCost: m.cost, cardValue: cardValue(m.rewards), wave: m.incoming, waves: 0 };
      // A local UI timer, no request and no game action: give the game time to open its dialog. If one
      // came (even if already closed), its Accept decides; if none came, the button collected directly.
      setTimeout(() => {
        if (!doc.querySelector(COLLECT_DIALOG) && dialogSeen < at) addPending(m.id, p);
      }, 1500);
    },
    true,
  );

  // ---------- shared pieces ----------
  /** The player's own switch: count this anomaly in the lithium planning, or leave it out. */
  const countSwitch = (coords: string, name: string) => {
    const on = !loadIgnored()[coords];
    const b = h(doc, 'button', 'fut-or-row fut-or-sw');
    b.type = 'button';
    b.setAttribute('role', 'switch');
    b.setAttribute('aria-checked', String(on));
    b.title = t('orion.toggleHint');
    b.append(h(doc, 'i'));
    b.setAttribute('aria-label', `${t('orion.countSwitch')}: ${name} [${coords}]`);
    b.dataset.coords = coords;
    b.addEventListener('click', (e) => {
      e.preventDefault();
      const ignored = { ...loadIgnored() };
      if (ignored[coords]) delete ignored[coords];
      else ignored[coords] = true;
      store.set(IGNORED_KEY, ignored);
      // The knob slides first (a local UI timer), then the page is redrawn; focus stays on the same switch.
      b.setAttribute('aria-checked', String(!ignored[coords]));
      setTimeout(() => {
        redraw();
        doc.querySelector<HTMLButtonElement>(`.fut-or-sw[data-coords="${CSS_ESCAPE(coords)}"]`)?.focus();
      }, 140);
    });
    return b;
  };
  /** A small chip: symbol and amount on one line, the label in its tooltip. */
  const chip = (cls: string, icon: Element | null, amount: string, label: string, name?: string) => {
    const x = h(doc, 'span', `fut-or-chip ${cls}`);
    if (icon) x.append(icon);
    x.append(amount);
    if (name) x.append(h(doc, 'small', '', name));
    x.title = label;
    return x;
  };
  const rewardChips = (r: Rewards) => {
    const out: HTMLElement[] = [];
    for (const [k, cls] of [['metal', 'fut-or-m'], ['crystal', 'fut-or-c'], ['deuterium', 'fut-or-d']] as const)
      if (r[k]) out.push(chip(cls, svg(resIconSvg(k, 12)), fmt(r[k]), t(`msg.res.${k}`)));
    for (const k of REWARD_KINDS) {
      const x = r[k];
      // Named, not only in the tooltip: their symbols are Future's, and a phone has no tooltips.
      if (x && x.max) out.push(chip(`fut-or-${k}`, icon(doc, KIND_ICON[k], 12), spanText(x), t(`orion.kind.${k}`), t(`orion.kind.${k}`)));
    }
    if (r.lithium) out.push(chip('fut-or-li', lithiumIcon(), `+${fmt(r.lithium)}`, t('orion.lithiumBack')));
    const rest = r.rest ?? (REWARD_KINDS.some((k) => r[k]) ? [] : r.other);
    // Not the game's «note» class: the game makes .note position: fixed (#340).
    if (rest.length) out.push(chip('fut-or-note', null, rest.join(', '), t('orion.notCountedHint')));
    return out;
  };
  const prizeAmount = (p: Prize) => (p.span.max ? spanText(p.span) : '');
  /** A figure's width in the display face (px), `digit` for each figure or letter: counted, not measured. */
  const textWidth = (text: string, digit: number) => [...text].reduce((w, c) => w + (/[.,]/.test(c) ? digit / 2 : c === 'M' ? digit * 1.3 : digit), 0);
  /** The board's column of rewards (px), as in its grid. */
  const BOARD_ROOM = 196 + 9;
  const prizeChip = (p: Prize) => {
    const res = p.kind === 'metal' || p.kind === 'crystal' || p.kind === 'deuterium' ? p.kind : null;
    const cls = res ? `fut-or-${res[0]}` : p.kind === 'lithium' ? 'fut-or-li' : p.kind === 'ship' ? 'fut-or-ships' : `fut-or-${p.kind}`;
    const pic = res ? svg(resIconSvg(res, 12)) : p.kind === 'lithium' ? lithiumIcon() : icon(doc, p.kind === 'other' ? 'crate' : p.kind === 'ship' ? 'fleet' : KIND_ICON[p.kind as RewardKind], 12);
    const x = h(doc, 'span', `fut-or-chip ${cls}`);
    x.append(pic, h(doc, 'b', '', prizeAmount(p)));
    return x;
  };
  /** The ranking board: the scanner's offers in their order, each in one row (value bar, rewards in short, hours,
   * whether it can be launched); a click brings its card into view. Nothing here acts on the game. */
  const boardBox = (rows: BoardRow[]) => {
    const wrap = h(doc, 'div', 'fut-or-board');
    // The bar draws the figure of the order picked (#434): MSU per lithium by default, and for the rarity, which
    // each row already says in words.
    const by = sortBy();
    const own = by !== 'lithium' && by !== 'rarity';
    // A free redemption sorts first with a made-up figure (rankMetric): said in words, no bar.
    const figure = (r: BoardRow) => (!own ? r.x : r.free && by !== 'hour' ? null : r.metric);
    const max = Math.max(0, ...rows.map((r) => figure(r) ?? 0));
    rows.forEach((r, i) => {
      const row = h(doc, 'button', `fut-or-brow fut-or-t-${r.tier}${by === 'hour' ? ' hour' : ''}`);
      row.type = 'button';
      row.append(h(doc, 'span', 'rk', String(i + 1)));
      const n = h(doc, 'span', 'n', r.name);
      const sub = h(doc, 'small', '', [`${r.stars ? `${r.stars}★` : ''}${r.mode ? ` ${r.mode}` : ''}`.trim(), r.waves > 1 ? t('orion.wavesK', { n: r.waves }) : ''].filter(Boolean).join(' · '));
      if (r.rarity) sub.append(sub.textContent ? ' · ' : '', h(doc, 'span', `fut-or-rar-${r.rarity}`, t(`orion.rarity.${r.rarity}`)));
      // The coordinates last: the only part the row's card (a click away) shows as big.
      sub.append(sub.textContent ? ' · ' : '', `[${r.coords}]`);
      n.append(sub);
      const bar = h(doc, 'span', 'bar');
      const fill = h(doc, 'i');
      const f = figure(r);
      bar.classList.toggle('hour', by === 'hour');
      if (own && r.metric === null) bar.classList.add('none');
      fill.style.width = `${f !== null && max ? Math.max(6, (f / max) * 100) : 0}%`;
      if (f === null || !max) fill.hidden = true;
      const perLithium = r.value.querySelector('b')?.textContent ?? '';
      const main = h(doc, 'b', '', perLithium);
      if (own) {
        // Ships, artifacts, experience come by the piece: per 1M lithium, as on the card.
        const perM = by !== 'hour' && f !== null && f < 1;
        main.textContent = r.metric === null ? '–' : f === null ? perLithium : by === 'hour' ? t('orion.perHourShort', { v: fmt(f) }) : perM ? fmt(f * 1e6) : `×${ratio(f)}`;
        if (perM) main.append(h(doc, 'em', '', '/1M'));
        if (by !== 'hour' && f !== null) main.prepend(by === 'metal' || by === 'crystal' || by === 'deuterium' ? svg(resIconSvg(by, 11)) : icon(doc, KIND_ICON[by], 11));
      }
      bar.append(fill, main);
      if (by === 'hour' && r.x !== null) bar.append(h(doc, 'small', '', perLithium));
      const rw = h(doc, 'span', 'rw');
      // The kind the cards are ordered by first: it is why the row is where it is.
      const prizes = [...r.offer.prizes].sort((a, b) => Number(b.kind === by) - Number(a.kind === by));
      let room = BOARD_ROOM;
      let fit = 0;
      for (const p of prizes) {
        const need = 12 + 4 + textWidth(prizeAmount(p), 7) + 9;
        // «+n» keeps its own place while something is still left out.
        if (need > room - (fit + 1 < prizes.length ? 30 : 0)) break;
        room -= need;
        fit++;
        rw.append(prizeChip(p));
      }
      if (fit < prizes.length) rw.append(h(doc, 'span', 'n', `+${prizes.length - fit}`));
      if (prizes.length > 1) rw.append(h(doc, 'span', 'n slim', `+${prizes.length - 1}`));
      const pay = h(doc, 'span', 'pay');
      if (r.hours !== null) pay.append(lithiumIcon(), hoursText(r.hours));
      const go = h(doc, 'span', `go${r.go === false ? ' short' : ''}`);
      if (r.go !== null) {
        go.append(icon(doc, r.go ? 'check' : 'warn', 11));
        go.title = t(r.go ? 'orion.goYes' : 'orion.goNo');
        go.setAttribute('role', 'img');
        go.setAttribute('aria-label', go.title);
      }
      row.append(n, bar, rw, pay, go);
      const figures = own ? [`${t(`orion.sort.${by}`)}: ${main.textContent}`, `${t('orion.sort.lithium')}: ${perLithium}`] : [];
      row.title = [`${r.name} [${r.coords}]`, ...figures, ...prizes.map((p) => (prizeAmount(p) ? `${prizeName(p)}: ${prizeAmount(p)}` : prizeName(p))), t('orion.boardGo')].join('\n');
      explain(row, () => cardsOf.offer({ ...r.offer, own: own ? { label: t(`orion.sort.${by}`), value: main.textContent ?? '' } : null, link: true }));
      if (r.worth) explain(bar, () => cardsOf.value(r.worth!));
      row.addEventListener('click', (e) => {
        e.preventDefault();
        const still = doc.defaultView?.matchMedia('(prefers-reduced-motion: reduce)').matches;
        (r.card as HTMLElement).scrollIntoView({ block: 'center', behavior: still ? 'auto' : 'smooth' });
        // Which card it was: a ring that fades (a colour, no movement; WAAPI leaves no class for a redraw to replay).
        (r.card as HTMLElement).animate?.([{ boxShadow: `0 0 0 2px ${themed('accent')}` }, { boxShadow: '0 0 0 2px transparent' }], { duration: 1200, easing: 'ease-out', delay: still ? 0 : 250 });
      });
      wrap.append(row);
    });
    return wrap;
  };
  /** The other rewards (ships…) valued from the type's learned budget: null when they cannot be (type not learned yet). */
  const isGeneral = () => doc.querySelector('meta[name="ogame-player-characterclass-id"]')?.getAttribute('content') === '2';
  /** What the account adds to a type's reward in a mode today: class, active amplifier, the other bonuses. */
  const partsOf = (units: Units, mode: string) => yieldParts(units[mode.trim().toLowerCase()]?.at(-1)?.[1], mode, isGeneral(),
    booster(), orionItemBoost(store.get<ActiveItems | null>(ITEMS_KEY, null), 'res'), lab(LAB_RES) ?? 0);
  const booster = () => store.get<LfBonuses | null>(LF_BONUS_KEY, null)?.classBooster?.['2'] ?? 0;
  const lab = (ids: readonly number[]) => labBonus(store.get<AccountSnapshot | null>(SNAPSHOT_KEY, null)?.bodies ?? [], ids);
  /** Class, lifeforms, control centre or amplifier changed: the yields follow at once, before an offer shows it. */
  const followGame = () => {
    const items = store.get<ActiveItems | null>(ITEMS_KEY, null);
    const lf = store.get<LfBonuses | null>(LF_BONUS_KEY, null);
    const res = lab(LAB_RES);
    if (res === null || !items?.orion || !lf?.classBooster) return;
    const expected = expectedUnits(isGeneral(), booster(), res + orionItemBoost(items, 'res'));
    const since = knownSince([lf.at, items.at, store.get<AccountSnapshot | null>(SNAPSHOT_KEY, null)!.fetchedAt], items.orion.map((i) => i.until), Date.now());
    const units = store.get<Units>(UNITS_KEY, {});
    const next = followBonuses(store.get<Mults>(MULT_KEY, {}), units, unitStory(units, loadArch(), Date.now()), expected, since);
    if (!next) return;
    store.set(MULT_KEY, next.mults);
    store.set(UNITS_KEY, next.units);
  };
  /** A ship reward's rate: the resource amplifier is in the budget but does not reach the ships, theirs does. */
  const shipRate = (units: Units, mode: string) => {
    const p = partsOf(units, mode);
    return p ? (SHIP_RATE * (1 + p.bonus - p.item - p.lab + (p.lab ? lab(LAB_SHIPS) ?? 0 : 0) + orionItemBoost(store.get<ActiveItems | null>(ITEMS_KEY, null), 'ships'))) / (1 + p.bonus) : SHIP_RATE;
  };
  /** Every type known or learned, under the name this server uses, with today's figures. */
  const insightFacts = () => {
    followGame();
    const mults = store.get<Mults>(MULT_KEY, {});
    const units = store.get<Units>(UNITS_KEY, {});
    const offers = store.get<Offers>(OFFERS_KEY, {});
    const story = unitStory(units, loadArch(), Date.now());
    const rates = paidRates(loadArch(), Date.now(), (mode, at) => toToday(story, mode, at));
    const met = new Set([...Object.keys(mults), ...Object.keys(rates)].map((k) => k.slice(0, k.lastIndexOf('|'))).concat(Object.values(offers).map((x) => x[0])));
    // A type once, under the name met here; the Italian names stand in only for an Italian player.
    const it = locale.startsWith('it');
    const names = new Set([...met].filter((n) => !TYPE_NAMES.some((all) => all.includes(n))));
    for (const all of TYPE_NAMES) {
      const here = all.filter((n) => met.has(n));
      const name = it ? here[0] ?? all[0] : here.at(-1);
      if (name) names.add(name);
    }
    const uOf = (mode: string) => story[mode]?.at(-1)?.[1];
    const rows: InsightRow[] = [...names].map((name) => {
      const known = typeM(name);
      const k = (mode: string) => { const u = uOf(mode); return known && u ? known * u : mults[multKey(name, mode)] ?? null; };
      const pvp = k('pvp');
      const u = uOf('pvp');
      return { name, m: known ?? (pvp && u ? Math.round(pvp / u) : null), pve: k('pve'), pvp, paid: rates[multKey(name, 'pvp')] ?? rates[multKey(name, 'pve')] ?? null };
    });
    const items = store.get<ActiveItems | null>(ITEMS_KEY, null);
    const labNow = lab(LAB_RES);
    const today = labNow !== null && items?.orion ? { general: isGeneral(), boost: booster(), lab: labNow, item: orionItemBoost(items, 'res') } : null;
    const trend = story.pvp?.length ? 'pvp' : 'pve';
    return {
      changes: yieldChanges(story[trend] ?? [], trend, today, store.get<AccountLog>(LOG_KEY, {})),
      doc, t, locale, ratio, rows, rarity: rarityModel(offers), grades: gradeModel(offers, (at) => toToday(story, story.pvp?.length ? 'pvp' : 'pve', at)),
      parts: { pve: partsOf(story, 'pve'), pvp: partsOf(story, 'pvp') }, general: isGeneral(), story,
      item: ((x) => (x?.orion ? orionItemBoost(x, 'res') : null))(store.get<ActiveItems | null>(ITEMS_KEY, null)),
    };
  };
  const extraOf = (mults: Mults, name: string, mode: string, cost: number, waves: number, r: Rewards) =>
    r.other.length ? budgetOf(mults[multKey(name, mode)], cost, waves, r) : null;
  /** The type's multiplier is one of those known, and the account's yield in this mode was read. */
  const sure = (mults: Mults, units: Units, name: string, mode: string) => !!typeM(name) && !!mults[multKey(name, mode)] && !!units[mode.trim().toLowerCase()]?.length;
  type ShipOf = ReturnType<typeof matcher>;
  const prizeName = (p: Prize) => (p.kind === 'ship' ? shipName(p.id!, store.get<ShipsInfo>(SHIPS_INFO_KEY, {}), t)
    : p.kind === 'other' ? p.name! : p.kind === 'lithium' ? t('orion.lithiumBack') : t(p.kind === 'metal' || p.kind === 'crystal' || p.kind === 'deuterium' ? `msg.res.${p.kind}` : `orion.kind.${p.kind}`));
  const prizePic = (p: Prize, big: boolean) => {
    const x = h(doc, 'span', `pic k-${p.kind}${big ? ' big' : ''}`);
    const size = big ? 24 : 12;
    if (p.kind === 'ship') {
      const img = shipIcon(doc, p.id!, prizeName(p), 'ship');
      // The whole box has one tooltip, the list: not each picture's own.
      img.removeAttribute('title');
      // Nor its name, which a picture that does not load would write over the figures.
      img.setAttribute('alt', '');
      x.append(img);
    } else if (p.kind === 'lithium') x.append(lithiumIcon());
    else if (p.kind === 'other') x.append(icon(doc, 'crate', size));
    else if (p.kind === 'metal' || p.kind === 'crystal' || p.kind === 'deuterium') x.append(svg(resIconSvg(p.kind, size)));
    else x.append(icon(doc, KIND_ICON[p.kind], size));
    return x;
  };
  const cardsOf = hoverCards({ locale, doc, t, fmt, ratio, pct, int: (n) => groupInt(n, locale), hoursText, lithiumIcon, prizeName, prizeAmount, prizePic: (p) => prizePic(p, false), endsIn: (r) => endsIn(r) });
  /** Room for the smaller rewards (px), and about what each takes: counted, not measured, so drawing a list of cards never makes the page lay itself out again. */
  const PRIZE_ROOM = 132;
  const prizeWidth = (text: string) => 18 + 3 + 5 + textWidth(text, 6);
  /** What a mission gives, for its folded card: what is ready to collect, else what it may give. */
  const prizeBox = (list: Prize[], ready: boolean, facts: OfferFacts) => {
    const amount = prizeAmount;
    const x = h(doc, 'span', `fut-or-x fut-or-prize${ready ? ' ready' : ''}`);
    const word = t(ready ? 'orion.prizeReady' : 'orion.prizeMaybe');
    const main = prizePic(list[0]!, true);
    const mark = h(doc, 'span', 'mark');
    mark.append(icon(doc, ready ? 'check' : 'clock', 11));
    main.append(mark);
    const txt = h(doc, 'span', 'txt');
    const top = h(doc, 'span', 'top');
    if (amount(list[0]!)) top.append(h(doc, 'b', amount(list[0]!).length > 8 ? 'long' : '', amount(list[0]!)));
    top.append(h(doc, 'small', '', word));
    txt.append(top);
    const others = list.slice(1);
    if (others.length) {
      const more = h(doc, 'span', 'more');
      let room = PRIZE_ROOM;
      let shown = 0;
      for (const p of others) {
        const need = prizeWidth(amount(p));
        // «+n» keeps its own place while something is still left out.
        if (need > room - (shown + 1 < others.length ? 24 : 0)) break;
        room -= need;
        shown++;
        more.append(prizePic(p, false), h(doc, 'b', '', amount(p)));
      }
      if (shown < others.length) more.append(h(doc, 'span', 'n', `+${others.length - shown}`));
      txt.append(more);
    }
    x.append(main, txt);
    x.title = [`${t(ready ? 'orion.prizeReadyHint' : 'orion.prizeMaybeHint')}:`, ...list.map((p) => `${prizeName(p)}${amount(p) ? ` ${amount(p)}` : ''}`)].join('\n');
    explain(x, () => cardsOf.offer(facts));
    x.setAttribute('role', 'img');
    x.setAttribute('aria-label', x.title.replace(/\n/g, ', ').replace(':,', ':'));
    return x;
  };
  /** Ships among these rewards Future does not know: their value would be missing, so no figure is given as real. */
  const strangers = (box: ParentNode, selector: string, shipOf: ShipOf) =>
    Array.from(box.querySelectorAll(selector)).some((x) => x.querySelector('technology-icon') && !shipOf(`${x.querySelector('.rewardName')?.textContent ?? ''} ${x.querySelector('.rewardAmount')?.textContent ?? ''}`.replace(/\s+/g, ' ').trim()));
  /** What a mission really gave: its waves ready to collect and those claimed; null while there is none, or a ship is unknown. */
  const realOf = (card: Element, m: MissionCard, shipOf: ShipOf, claimed: ReturnType<typeof claimedValues>, mults: Mults, units: Units) => {
    const ready = m.cost && !strangers(card, '.rewardsCell .rewardLine', shipOf) ? fromWaves(m.rewards, m.cost, m.cost, shipOf) : null;
    if (m.cost && !ready) return null;
    const past = m.totalCost ? claimed[m.id] : undefined;
    return realValue([...(ready ? [{ msu: ready.now, cost: m.cost, res: msu(m.rewards) }] : []), ...(past ? [past] : [])], m.totalCost || m.cost, m.total,
      (cost, res) => restValue(m.possible, extraOf(mults, m.name, m.mode, m.totalCost, m.total, m.possible)?.budget ?? null, shipRate(units, m.mode), m.totalCost, cost, res));
  };

  /**
   * The game's collect window: each wave's real MSU per lithium, and that of all the waves «Accept» takes. The
   * player opened it: nothing is asked of the game, and its rows and buttons are left as they are.
   */
  const dressDialog = () => {
    const rows = Array.from(doc.querySelectorAll(`${COLLECT_DIALOG} .collectWaveRow:not([data-fut-or])`));
    if (!rows.length) return;
    const shipOf = matcher(store, locale, t);
    const dialog = rows[0]!.closest(COLLECT_DIALOG)!;
    dialog.querySelectorAll('.fut-or-cw').forEach((n) => n.remove());
    const read = Array.from(dialog.querySelectorAll('.collectWaveRow')).map((row) => {
      row.setAttribute('data-fut-or', '');
      const { cost, rewards, payable } = readCollectRow(row);
      const blind = strangers(row, '.cwRewards .rewardLine', shipOf);
      const value = blind || !cost ? 0 : fromWaves(rewards, cost, cost, shipOf)?.now ?? 0;
      return { row, cost, lithium: rewards.lithium, value, payable, blind };
    });
    const cell = (cost: number, lithium: number, value: number, blind: boolean) => {
      const p = profit(cost, { ...noRewards(), metal: value, lithium }, 0);
      const x = h(doc, 'span', 'fut-or-x fut-or-cw');
      x.append(h(doc, 'b', '', blind ? '×?' : p.free ? t('orion.freeWord') : `×${ratio(p.index)}`));
      if (!blind) x.append(h(doc, 'small', '', t('orion.nowMsu', { v: fmt(value) })));
      x.title = blind ? t('orion.cwBlind') : t('orion.cwHint');
      return { x, index: p.index, free: p.free };
    };
    const known = read.filter((r) => r.cost && (r.value || r.blind));
    const cells = known.map((r) => ({ r, ...cell(r.cost, r.lithium, r.value, r.blind) }));
    const best = Math.max(...cells.filter((c) => !c.r.blind).map((c) => c.index));
    const shown = cells.filter((c) => !c.r.blind).map((c) => ({ row: c.r.row, n: Number(/\d+/.exec(c.r.row.querySelector('.cwWave')?.textContent ?? '')?.[0]) || read.indexOf(c.r) + 1, x: c.index, free: c.free }));
    for (const c of cells) {
      if (!c.r.blind && c.index < best * 0.95) {
        c.x.classList.add('low');
        c.x.title = `${t('orion.cwLow')}\n${c.x.title}`;
      }
      if (!c.r.blind) explain(c.x, () => cardsOf.waves(shown, shown.findIndex((w) => w.row === c.r.row), { msu: c.r.value, cost: c.r.cost - c.r.lithium, x: c.index, free: c.free }));
      c.r.row.classList.add('fut-or-cwrow');
      c.r.row.append(c.x);
    }
    const taken = known.filter((r) => r.payable);
    const add = (k: 'cost' | 'lithium' | 'value') => taken.reduce((s, r) => s + r[k], 0);
    if (taken.length) {
      const blind = taken.some((r) => r.blind);
      const all = cell(add('cost'), add('lithium'), add('value'), blind);
      if (!blind) explain(all.x, () => cardsOf.waves(shown, -1, { msu: add('value'), cost: add('cost') - add('lithium'), x: all.index, free: all.free }));
      dialog.querySelector('.collectSummary')?.append(all.x);
    }
  };
  const endsIn = (r: LedgerRecord) => (r.endAt <= Date.now() ? t('orion.over') : t('orion.endsIn', { h: hoursText((r.endAt - Date.now()) / 3_600_000) }));
  const recordText = (r: LedgerRecord) => `${r.name} [${r.coords}] ${fmt(r.cost)}${r.partial ? ` (${t('orion.soFar')})` : ''}${r.lithium ? ` −${fmt(r.lithium)} ${t('orion.back')}` : ''}, ${endsIn(r)}`;

  // ---------- the cards ----------
  const fingerprint = (card: Element, rewards: string) => `${card.querySelector('.collectRewards .btnSub')?.textContent ?? ''}|${card.querySelector('.scannerResultRow:not(.header)')?.textContent ?? ''}|${card.querySelector('.nodeWave')?.textContent ?? ''}|${Array.from(card.querySelectorAll(rewards)).map((l) => l.textContent).join('|')}`.replace(/\s+/g, ' ');
  const KINDS = [
    { card: SCAN_CARD, rewards: '.scannerResultRewardsList .rewardLine', after: '.scannerResultTable', scanner: true },
    { card: MISSION_CARD, rewards: '.rewardsCell .rewardLine', after: '.missionActionBar', scanner: false },
  ] as const;
  let rendered: Element[] = [];
  /** The scanner's offers in their order, for the ranking board in the lithium box. */
  let board: BoardRow[] = [];

  const renderKind = (kind: (typeof KINDS)[number], l: Lithium | null, records: LedgerRecord[]): Element[] => {
    const perHour = l?.perHour ?? 0;
    // Each mission type's k (MSU per lithium before the wave bonus), learned from the scanner cards
    // whose rewards are all resources: it values the others (ships…) on the cards that have them.
    followGame();
    let mults = store.get<Mults>(MULT_KEY, {});
    let units = store.get<Units>(UNITS_KEY, {});
    const learned = kind.scanner ? learnYields(mults, units, Array.from(doc.querySelectorAll(kind.card), (c) => readScanCard(c)), Date.now()) : null;
    if (learned) {
      ({ mults, units } = learned);
      store.set(MULT_KEY, mults);
      store.set(UNITS_KEY, units);
    }
    // Older figures, claims and offers, are carried to what they would pay today before they are compared.
    const story = unitStory(units, loadArch(), Date.now());
    // What each type really paid per lithium in the claims collected: from TRUST_CLAIMS on it values the cards whose
    // rewards are not all resources, before what the offers promise (Nicola, 2026-12-22); below, the ships-only ones.
    const rates = paidRates(loadArch(), Date.now(), (mode, at) => toToday(story, mode, at));
    const claimed = kind.scanner ? {} : claimedValues(loadArch(), Date.now());
    // The best MSU per lithium the types can give, promised or paid: the reference each card's × is read against.
    const best = maxRatio(trustedMults(mults, rates));
    const bestReal = best ? rates[multKey(best.name, best.mode)] : undefined;
    // Each offer on the scanner counted once, with its MSU per lithium, before its card is drawn: the rarity of its
    // type and its grade among the offers seen are learned from them.
    let offers = store.get<Offers>(OFFERS_KEY, {});
    let fresh = false;
    let rarity: RarityModel | null = null;
    let grades: GradeModel | null = null;
    const shipOf = kind.scanner ? null : matcher(store, locale, t);
    const scored: { card: Element; index: number; metric: number | null }[] = [];
    const boardRows: BoardRow[] = [];
    for (const shownCard of Array.from(doc.querySelectorAll(kind.card))) {
      shownCard.setAttribute('data-fut-or', fingerprint(shownCard, kind.rewards));
      // Not drawn: the same work on a copy that is thrown away, so what is learned from the card is the same.
      const card = quiet ? (shownCard.cloneNode(true) as Element) : shownCard;
      card.querySelectorAll('.fut-or-x').forEach((n) => n.remove());
      const s = kind.scanner ? readScanCard(card, words) : null;
      const m = kind.scanner ? null : readMissionCard(card, words);
      // The game's own figures (level, target, duration, waves…) drawn in Future's tiles (CSS only).
      card.classList.add('fut-or-card');
      const data = (s ?? m)!;
      // The value: a scanner card's whole redemption; a mission's whole mission (cost and possible
      // rewards from its details), what is waiting now shown in the tiles.
      const whole = m && m.totalCost ? { cost: m.totalCost, rewards: m.possible } : { cost: data.cost, rewards: data.rewards };
      // Rewards that are not resources: their share of the card's budget, at the ship rate (an estimate).
      const waves = s ? s.waves : m?.total ?? 0;
      const typeKey = multKey(data.name, data.mode);
      // Rewards not all resources and enough claims of this type: what it really paid is its value, not the offers'
      // estimate. Resources alone are exact on the card, and a type whose multiplier is known is valued from the card too:
      // how many waves give ships changes from one mission to the next, which an average of claims cannot tell.
      const real = whole.rewards.other.length && !sure(mults, units, data.name, data.mode) && rates[typeKey] && rates[typeKey].n >= TRUST_CLAIMS ? rates[typeKey] : undefined;
      const est = real ? null : extraOf(mults, s?.name ?? m?.name ?? '', s?.mode ?? m?.mode ?? '', whole.cost, waves, whole.rewards);
      const rate = shipRate(units, data.mode);
      const extraMsu = est ? est.extra * rate : 0;
      // What the done waves left on the card (ships at their build cost), for the lithium it costs now.
      const ready = m && shipOf ? fromWaves(m.rewards, m.cost, whole.cost, shipOf) : null;
      // The possible rewards cannot be valued (ships of a type not learned yet): the whole mission at the
      // MSU per lithium of what is ready.
      const guess = !real && ready && whole.rewards.other.length && !est ? ready : null;
      // The waves already known, ready or claimed: real figures, before any estimate of the type.
      const known = m && shipOf ? realOf(card, m, shipOf, claimed, mults, units) : null;
      const seen = known ? { now: known.msu, whole: known.whole } : guess;
      // Still nothing (ships only, no budget, no wave done): what this type paid per lithium in your collected waves.
      const paid = known ? undefined : real ?? (!est && !seen && whole.rewards.other.length ? rates[typeKey] : undefined);
      // Not even that: its value is unknown, «×?», not «×0», and it stays out of the grades.
      const blind = !!whole.cost && !est && !seen && !paid && !!whole.rewards.other.length && !msu(whole.rewards);
      const p = seen || paid
        ? profit(whole.cost, { ...noRewards(), metal: seen ? seen.whole : paid!.k * whole.cost * waveBonus(waves), lithium: whole.rewards.lithium }, perHour)
        : profit(whole.cost, { ...whole.rewards, metal: whole.rewards.metal + extraMsu }, perHour);
      const combat = isCombat(s ? s.type : m?.kind ?? '', win);
      if (s && s.coords && s.name) {
        const noted = noteOffers(offers, [{ key: `${s.coords}|${s.name}|${s.level}|${s.cost}`, name: s.name, ...(p.index >= 0 && !blind ? { x: p.index } : {}) }], Date.now());
        if (noted) {
          offers = noted;
          fresh = true;
          rarity = null;
          grades = null;
        }
      }
      rarity ??= rarityModel(offers);
      // The offers keep no mode; the bonuses that move over time move both modes alike.
      grades ??= gradeModel(offers, (at) => toToday(story, story.pvp?.length ? 'pvp' : 'pve', at));
      const by = sortBy();
      const rar = rarity.of(data.name);
      const metric = rankMetric(by, p, whole.rewards, rar?.oneIn ?? null, s?.hours ?? 0);
      // Everything Future adds to a card is marked: removed together before the next draw. Nothing goes in a strip of
      // its own: the tag in the title row, the figures in the rewards row, so the list is no longer than the game's
      // (Nicola, 2026-12-22: on a phone a longer list is unusable).
      const part = <K extends keyof HTMLElementTagNameMap>(tag: K, cls: string, text?: string) => h(doc, tag, `fut-or-x ${cls}`, text);
      // ---------- the tag, in the title row: the value, its verdict, the hours of production that pay it back ----------
      const g = whole.cost && !blind ? (p.free ? { grade: 'S+' as const, better: 0 } : grades.of(p.index)) : null;
      const share = best && whole.cost && !p.free && !blind && p.index <= best.x ? p.index / best.x : null;
      const tier: Tier = p.free ? 'free' : g ? gradeTier(g.grade) : share !== null ? shareTier(share) : 'none';
      const tag = part('span', `fut-or-tag fut-or-t-${tier}`);
      const val = h(doc, 'span', 'fut-or-val');
      const tip: string[] = [];
      // Real only when no wave is left to guess; on an offer, the resources are the game's own figures.
      const about = m ? !known?.all : !!whole.rewards.other.length;
      if (!whole.cost) {
        const waiting = !!m && !msu(whole.rewards);
        val.append(h(doc, 'b', '', waiting ? '—' : `≈${fmt(p.msu)}`), h(doc, 'small', '', waiting ? t('orion.waitingShort') : t('orion.msuNoCost')));
      } else if (p.free) {
        val.append(h(doc, 'b', '', t('orion.freeWord')), h(doc, 'small', '', t('orion.freeHint')));
      } else if (blind) {
        val.append(h(doc, 'b', '', '×?'), h(doc, 'small', '', t('orion.unitX')));
        tip.push(t('orion.blindHint'));
      } else {
        if (about) val.append(h(doc, 'i', 'fut-or-about', '≈'));
        val.append(h(doc, 'b', '', `×${ratio(p.index)}`));
        const words = h(doc, 'small');
        if (tier !== 'none') words.append(h(doc, 'span', 'fut-or-word', t(`orion.tier.${tier}`)));
        // A mission says how much of its figure is real; an offer, whose waves are all to come, the unit.
        if (m) words.append(h(doc, 'span', `fut-or-state${known?.all ? ' real' : ''}`, !known ? t('orion.stateEst') : known.all ? t('orion.stateReal') : t('orion.statePart', { n: known.waves, of: known.total })));
        else words.append(h(doc, 'span', '', t('orion.unitX')));
        val.append(words);
      }
      // The grade, once learned: its letter at the start of the tag.
      if (g && !p.free) {
        const badge = h(doc, 'span', `fut-or-g fut-or-g-${g.grade.replace('+', 'p')}`, g.grade);
        badge.title = t('orion.gradeHint', { g: g.grade, p: pct(1 - g.better), n: groupInt(grades.n, locale) });
        tag.append(badge);
      }
      tag.append(val);
      // The redemption's hours of production, net of the lithium it gives back: on a mission its whole cost.
      if (whole.cost && !p.free && perHour > 0) {
        const pay = h(doc, 'span', 'fut-or-pay');
        // Lithium, not a clock: hours of production, not the mission's length beside it.
        pay.append(lithiumIcon(), hoursText(p.hours));
        pay.title = t('orion.redeemHours', { h: hoursText(p.hours) });
        tag.append(pay);
      }
      // The other rewards' estimate, said where the figure it is part of is.
      if (known && !p.free) tip.push(t(known.all ? 'orion.realAll' : 'orion.realPart', { n: known.waves, of: known.total, v: fmt(known.msu), cost: fmt(known.cost) }));
      const extraNote = est && !known ? t('orion.extraHint', { budget: fmt(est.budget), extra: fmt(est.extra), rate: Math.round(rate * 100) }) : '';
      const perMission = s && s.hours > 0 && p.msu ? t('orion.perMissionHour', { v: fmt(p.msu / s.hours) }) : '';
      if (!blind) tip.push(`${paid ? `${t('orion.paidHint', { n: paid.n })}\n` : ''}${t('orion.rewards', { v: fmt(p.msu) })}${extraMsu && !known ? ` (${t('orion.withExtra', { v: fmt(extraMsu) })})` : ''}${whole.rewards.lithium ? ` · ${t('orion.paidBack', { paid: fmt(whole.cost), back: fmt(whole.rewards.lithium) })}` : ''}${m ? ` · ${t('orion.wholeMission')}` : ''}`);
      if (perMission) tip.push(perMission);
      // How far from the best an anomaly can give: the tag's colour while the grades are learning, said in words here.
      if (best && share !== null) {
        const mode = best.mode.length === 3 ? `, P${best.mode[1]}${best.mode[2]!.toUpperCase()}` : '';
        const from = bestReal && bestReal.n >= TRUST_CLAIMS ? t('orion.maxFromPaid', { n: bestReal.n }) : t('orion.maxFromScan');
        tip.push(t('orion.maxHint', { v: ratio(best.x), name: best.name, mode, waves: MAX_WAVES, p: pct(share), from }));
        tag.style.setProperty('--share', String(share));
      }
      if (g && !p.free) tip.push(t('orion.gradeHint', { g: g.grade, p: pct(1 - g.better), n: groupInt(grades.n, locale) }));
      tag.title = tip.join('\n');
      const extraShown = extraMsu && !known ? extraMsu : 0;
      const worthFacts: ValueFacts | null = blind || !whole.cost ? null : {
        tier, x: p.index, free: p.free, msu: p.msu, about, extra: extraShown, cost: whole.cost, back: whole.rewards.lithium,
        source: m ? t(!known ? 'orion.stateEst' : known.all ? 'orion.stateReal' : 'orion.statePart', { n: known?.waves ?? 0, of: known?.total ?? 0 }) : paid ? t('orion.hc.fromPaid', { n: paid.n }) : t(about ? 'orion.stateEst' : 'orion.hc.fromCard'),
        hours: perHour > 0 ? p.hours : null, perHour: s && s.hours > 0 && p.msu ? p.msu / s.hours : null,
        grade: g && !p.free ? { ...g, n: grades.n } : null,
        max: best && share !== null ? { x: best.x, name: best.name, waves: MAX_WAVES, share, from: bestReal && bestReal.n >= TRUST_CLAIMS ? t('orion.maxFromPaid', { n: bestReal.n }) : t('orion.maxFromScan') } : null,
      };
      const m1 = typeM(data.name);
      const parts = worthFacts && m1 ? partsOf(units, data.mode) : null;
      if (worthFacts && m1 && parts) worthFacts.how = { m: m1, mode: data.mode, general: isGeneral(), ...parts, waves };
      if (worthFacts) explain(tag, () => cardsOf.value(worthFacts));
      const plan = s && l ? launchPlan({ cost: s.cost, lithium: s.rewards.lithium, msu: p.msu }, s.hours, s.waves, l, records, s.coords, Date.now()) : null;
      const offerFacts: OfferFacts = {
        name: data.name, sub: data.coords ? `[${data.coords}]` : '', prizes: prizesOf(whole.rewards, shipOf ?? (() => null), Math.max(0, p.msu - msu(whole.rewards))), msu: blind ? 0 : p.msu, about,
        cost: whole.cost, back: whole.rewards.lithium, hours: perHour > 0 && !p.free ? p.hours : null, plan, known: m && known && !known.all ? known : null,
      };
      tag.setAttribute('role', 'img');
      tag.setAttribute('aria-label', [g && !p.free ? g.grade : '', val.textContent, tag.querySelector('.fut-or-pay')?.textContent, ...tip].filter(Boolean).join('. '));
      // ---------- the rarity: four gems beside the name, in the game's rarity colours ----------
      const title = card.querySelector(kind.scanner ? '.scannerResultTitle' : '.missionDetailsTitle, .missionCompletedHeader') ?? card;
      const tagbox = part('span', 'fut-or-tagbox');
      // A mission under way: its waves as a bar, the fought ones full, the one on its way outlined.
      if (m && m.total > 1 && m.incoming > 0) {
        const bar = h(doc, 'span', 'fut-or-waves');
        for (let i = 1; i <= Math.min(m.total, 12); i++) bar.append(h(doc, 'i', i < m.incoming ? 'done' : i === m.incoming ? 'now' : ''));
        const label = t('orion.waveOf', { n: m.incoming, of: m.total });
        bar.setAttribute('role', 'img');
        bar.setAttribute('aria-label', label);
        bar.title = label;
        tagbox.classList.add('fut-or-waved');
        tagbox.append(bar);
      }
      const rank = by === 'rarity' ? ' fut-or-rank' : '';
      // Common types (one gem of four) are most offers: the gems only where they set a card apart, or when ordered by them.
      if (rar) {
        // Pips, not the odds: how rare it is reads at a glance; the level's word and the odds in the tooltip,
        // with a caution where few were counted (Nicola, 2026-12-11).
        // A badge of its own, as tall as the tag: the gems over the level's word, in the game's rarity colours
        // (Nicola, 2026-12-22: the rarity deserves its place, not a few dots thrown beside the tag).
        const x = part('span', `fut-or-rar fut-or-pips fut-or-rar-${rar.tier}${rank}`);
        const on = pipsOf(rar.tier);
        const gems = h(doc, 'span', 'fut-or-gems');
        for (let i = 1; i <= RARITY_TIERS.length; i++) gems.append(h(doc, 'i', i <= on ? 'on' : ''));
        x.append(gems, h(doc, 'small', '', t(`orion.rarity.${rar.tier}`)));
        const label = t('orion.rarity', { tier: t(`orion.rarity.${rar.tier}`), n: on, of: RARITY_TIERS.length });
        x.setAttribute('role', 'img');
        x.setAttribute('aria-label', label);
        x.title = [
          label,
          t('orion.rarityHint', { n: groupInt(rar.oneIn, locale) }),
          // Learned from this player's scanner; until enough offers, the source's shares fill in (and are credited).
          rarity.seeded ? t('orion.rarityLearning', { n: groupInt(rarity.own, locale), of: groupInt(LEARN_OFFERS, locale) }) : t('orion.rarityLearned', { n: groupInt(rarity.own, locale) }),
          on >= 3 && rar.count < 3 ? t('orion.rarityFew') : '',
          rarity.seeded ? `${t('orion.rarityCredit')} ${RARITY_SOURCE.name} (${RARITY_SOURCE.url})` : '',
        ].filter(Boolean).join('\n');
        const r = rar;
        const model = rarity;
        explain(x, () => cardsOf.rarity({ tier: r.tier, oneIn: r.oneIn, own: model.own, of: model.seeded ? LEARN_OFFERS : null, few: on >= 3 && r.count < 3, credit: model.seeded ? `${t('orion.rarityCredit')} ${RARITY_SOURCE.name} (${RARITY_SOURCE.url})` : '' }));
        tagbox.append(x);
      } else if (rank) tagbox.append(Object.assign(h(doc, 'span', 'fut-or-rar fut-or-rank none', t('orion.rarityUnknown')), { title: t('orion.rarityUnknownHint') }));
      title.classList.add('fut-or-titled');
      tagbox.append(tag);
      title.append(tagbox);
      // The game's briefing on one line: the whole text in its tooltip, and in the tap bubble on a phone.
      const brief = card.querySelector<HTMLElement>('.scannerResultBriefingText, .briefingCell .briefingText');
      if (brief) {
        brief.classList.add('fut-or-clamp');
        brief.title = (brief.textContent ?? '').trim();
      }
      // ---------- the worth: whole MSU, MSU an hour, whether it can be launched; then what belongs to the rewards ----------
      const worth = part('span', 'fut-or-worth');
      const pills = part('span', 'fut-or-pills');
      const pill = (key: string, vars: Record<string, string>, cls = '', hint = '') => {
        const x = rich(key, vars);
        x.className = `fut-or-pill${cls ? ` ${cls}` : ''}`;
        if (hint) x.title = hint;
        pills.append(x);
        return x;
      };
      // A completed mission: the pill under its rewards already says all it is worth.
      if (whole.cost && (p.msu || blind) && !card.querySelector('.missionCompleted')) {
        const projected = !!m && about;
        const total = rich('orion.msuShort', { v: blind ? '?' : fmt(p.msu) });
        total.className = 'fut-or-total';
        // The «≈» goes with its figure, not in a column of its own.
        if (known?.all) total.firstChild!.remove();
        else total.querySelector('b')!.prepend(total.firstChild!);
        total.title = blind ? t('orion.blindHint')
          : [m ? '' : t('orion.msuWhole', { v: fmt(p.msu) }), projected && seen ? t('orion.fromWavesHint', { now: fmt(seen.now), cost: fmt(known?.cost ?? m!.cost) }) : '', est && !known ? `${t('orion.extraShort', { v: fmt(extraMsu) })}. ${extraNote}` : ''].filter(Boolean).join('\n');
        // Per hour of the mission, always under it (Nicola, 2026-12-22); underlined when it is the order picked.
        if (perMission && !blind) {
          const hour = rich('orion.perHourShort', { v: fmt(p.msu / s!.hours) });
          hour.className = `fut-or-hour${by === 'hour' ? ' fut-or-rank' : ''}`;
          hour.title = perMission;
          total.append(hour);
        }
        // The missions tab gives no length to divide by: it says what the figure covers.
        if (m) total.append(h(doc, 'span', 'fut-or-of', ` ${t(projected ? 'orion.ofMissionEst' : 'orion.ofMission')}`));
        explain(worth, () => cardsOf.offer(offerFacts));
        worth.append(total);
      } else if (est && !known) pill('orion.extraShort', { v: fmt(extraMsu) }, '', extraNote);
      // The figure the cards are ordered by, when it is not one already shown: what put this card here.
      if (by !== 'lithium' && by !== 'rarity' && by !== 'hour' && !p.free) {
        const kindName = t(`orion.kind.${by}`);
        // Ships, artifacts, experience come by the piece, not by the million: per 1M lithium, or they read «×0».
        const big = metric !== null && metric >= 1;
        pill(metric === null ? 'orion.rankNone' : big ? 'orion.rankPer' : 'orion.rankPerM', { v: metric === null ? '' : big ? `×${ratio(metric)}` : fmt(metric * 1e6), kind: kindName }, `fut-or-rank${metric === null ? ' none' : ''}`);
      }
      // The launch plan, on scanner cards: the mission's length and waves are on the card.
      if (plan && s) {
        const all = plan.covered >= plan.waves;
        const go = h(doc, 'span', `fut-or-go${all ? '' : ' short'}`);
        go.append(h(doc, 'i', 'fut-or-dot'));
        go.firstElementChild!.append(icon(doc, all ? 'check' : 'warn', 11));
        go.append(h(doc, 'strong', '', all ? t('orion.goYes') : t('orion.wavesK', { n: `${plan.covered}/${plan.waves}` })));
        const held = plan.reserved > 0 ? t('orion.held', { v: fmt(plan.reserved), n: plan.due.length }) : '';
        go.title = [
          // plan.free is the lithium there to pay it: what is left is that less the redemption (#419).
          all ? t('orion.planAll', { free: fmt(plan.free - s.cost), held }) : `${t('orion.planSome', { held, covered: plan.covered, waves: plan.waves })}. ${plan.wait === null ? t(perHour > 0 ? 'orion.planNever' : 'orion.planNoProd', { waves: plan.waves }) : t('orion.planWait', { waves: plan.waves, h: hoursText(plan.wait) })}`,
          `${t('orion.planTitle', { h: hoursText(s.hours) })}${plan.due.length ? `\n  ${plan.due.map(recordText).join('\n  ')}` : ` ${t('orion.planNone')}`}`,
          s.rewards.lithium ? t('orion.planOwnBack', { v: fmt(s.rewards.lithium) }) : '',
        ].filter(Boolean).join('\n');
        explain(go, () => cardsOf.launch(plan, s.cost, s.hours, s.rewards.lithium, perHour <= 0));
        worth.append(go);
      }
      if (m) {
        // A mission: what is waiting now, valued, in the cell of the rewards ready (the game lists them itself).
        const nowCell = card.querySelector('.rewardsCell');
        if (nowCell && (m.cost || msu(m.rewards) || m.rewards.lithium)) {
          const now = part('span', 'fut-or-pills fut-or-now');
          const x = h(doc, 'span', 'fut-or-pill');
          if (ready) x.append(h(doc, 'b', '', t('orion.nowMsu', { v: fmt(ready.now) })));
          if (m.cost) x.append(h(doc, 'span', '', `${ready ? ' ' : ''}${t('orion.nowCost', { v: fmt(m.cost) })}`));
          // What Future cannot count: named in the tooltip, not repeated (the game lists it above).
          const loose = m.rewards.rest ?? (REWARD_KINDS.some((k) => m.rewards[k]?.max) ? [] : m.rewards.other.filter((o) => !shipOf?.(o)));
          if (loose.length) x.title = `${t('orion.notCountedHint')}: ${loose.join(', ')}`;
          if (x.childNodes.length) {
            now.append(x);
            nowCell.append(now);
          }
        }
        // What it gives, on the folded card: beside the game's button, only where the game leaves that side empty.
        const side = card.querySelector('.missionActionBar .actionLeft');
        if (side && shipOf && !side.childElementCount) {
          const waiting = prizesOf(m.rewards, shipOf);
          const prizes = waiting.length ? waiting : prizesOf(m.possible, shipOf, Math.max(0, p.msu - msu(m.possible)));
          const now = waiting.length ? fromWaves(m.rewards, m.cost, m.cost, shipOf)?.now ?? msu(m.rewards) : 0;
          if (prizes.length) side.append(prizeBox(prizes, !!waiting.length, waiting.length
            ? { name: t('orion.prizeReadyHint'), sub: data.name, prizes, msu: strangers(card, '.rewardsCell .rewardLine', shipOf) ? 0 : now, about: false, cost: m.cost, back: m.rewards.lithium, hours: null }
            : { ...offerFacts, name: t('orion.prizeMaybeHint'), sub: data.name }));
        }
        // A delivery: only cargo ships, at least the capacity of each incoming NPC fleet.
        if (!combat) {
          const waves = readMissionWaves(card).map((w, i) => ({ n: m.incoming + i, cap: w ? fleetCapacity(w.ships) : 0 })).filter((w) => w.cap > 0);
          if (waves.length) {
            const top = waves.reduce((a, b) => (b.cap > a.cap ? b : a));
            const ships = store.get<ShipsInfo>(SHIPS_INFO_KEY, {});
            const per = (id: number) => ships[String(id)]?.capacity || BASE_CARGO[id]!;
            const x = pill('orion.cargoShort', { cap: fmt(top.cap), wave: String(top.n), lc: shipsFor(top.cap, per(203)).toLocaleString(locale), sc: shipsFor(top.cap, per(202)).toLocaleString(locale) }, 'fut-or-cargo');
            x.prepend(icon(doc, 'deliver', 13));
            x.title = `${t('orion.cargoNeed', { cap: fmt(top.cap), wave: top.n, lc: shipsFor(top.cap, per(203)).toLocaleString(locale), sc: shipsFor(top.cap, per(202)).toLocaleString(locale) }).replace(/<\/?b>/g, '')}\n${t('orion.cargoHint')}\n${waves.map((w) => `${t('orion.waveN', { n: w.n })}: ${fmt(w.cap)}`).join('\n')}`;
            explain(x, () => cardsOf.cargo(waves, [203, 202].map((id) => ({ name: shipName(id, ships, t), n: shipsFor(top.cap, per(id)).toLocaleString(locale) }))));
          }
        }
      }
      if (pills.childNodes.length) (card.querySelector('.scannerResultRewardsList, .possibleRewardsList') ?? card.querySelector(kind.after) ?? card).append(pills);
      if (worth.childNodes.length) {
        const button = card.querySelector('.scannerResultButtonContainer');
        const text = card.querySelector('.scannerResultBriefing, .briefingCell');
        if (button) button.before(worth);
        else (text ?? card.querySelector(kind.after) ?? card.lastElementChild ?? card).after(worth);
      }
      // For the ranking board: what the card is, in short.
      boardRows.push({ card, name: data.name, coords: data.coords, stars: data.stars, mode: data.mode, waves, tier, value: val.cloneNode(true) as HTMLElement, x: !p.free && !blind && whole.cost ? p.index : null, metric, free: p.free, hours: whole.cost && !p.free && perHour > 0 ? p.hours : null, offer: offerFacts, worth: worthFacts, go: plan ? plan.covered >= plan.waves : null, rarity: rar?.tier ?? null });
      scored.push({ card: shownCard, index: p.index, metric });
    }
    if (fresh) store.set(OFFERS_KEY, offers);
    // Best first, within the list each card already sits in. Only the cards move: each keeps its own
    // buttons and the anomaly id inside them, so what a click does is unchanged.
    // The order the player picked (MSU per lithium unless changed); the gold frame follows it.
    scored.sort(byRank);
    if (!quiet) for (const { card } of scored) card.parentElement?.append(card);
    const shown = scored.filter((x) => isShown(x.card));
    // The ranking board lists the scanner's offers in the same order, the ones shown only.
    if (kind.scanner) board = scored.filter((x) => isShown(x.card)).map((x) => boardRows.find((r) => r.card === x.card)!).filter(Boolean);
    return shown.map((x) => x.card);
  };

  // ---------- the order of the cards: the player's pick ----------
  /** The sort menu; MSU per hour of mission only on the scanner, the one page that gives a mission's length. */
  const sortControl = (scanner: boolean) => {
    const label = h(doc, 'label', 'fut-or-sort');
    label.append(h(doc, 'span', '', t('orion.sortLabel')));
    const select = h(doc, 'select');
    const current = sortBy();
    for (const by of SORTS) {
      if (by === 'hour' && !scanner) continue;
      const opt = h(doc, 'option', '', t(`orion.sort.${by}`));
      opt.value = by;
      opt.selected = by === current;
      select.append(opt);
    }
    select.title = t('orion.sortHint');
    select.addEventListener('change', () => {
      store.set(SORT_KEY, sortOf(select.value));
      redraw();
      doc.querySelector<HTMLSelectElement>('.fut-or-sort select')?.focus();
    });
    select.addEventListener('blur', () => {
      if (!deferred) return;
      deferred = false;
      redraw();
    });
    label.append(select);
    return label;
  };

  // ---------- the missions under way, whole: what they are worth together ----------
  const missionsBox = (perHour: number): HTMLElement | null => {
    const cards = new Map<MissionCard, Element>();
    const all = Array.from(doc.querySelectorAll(MISSION_CARD)).map((c) => {
      const m = readMissionCard(c, words);
      cards.set(m, c);
      return m;
    }).filter((m) => m.totalCost || msu(m.possible) || m.possible.other.length);
    // The missions switched off in the scanner's lithium list stay out of the gain and of the lithium spent too (issue 371).
    const ignored = loadIgnored();
    const read = all.filter((m) => !ignored[m.coords]);
    const off = all.length - read.length;
    if (!read.length) return null;
    const units = store.get<Units>(UNITS_KEY, {});
    const story = unitStory(units, loadArch(), Date.now());
    const rates = paidRates(loadArch(), Date.now(), (mode, at) => toToday(story, mode, at));
    const mults = store.get<Mults>(MULT_KEY, {});
    const shipOf = matcher(store, locale, t);
    const claimed = claimedValues(loadArch(), Date.now());
    const sum = missionsTotal(read.map((m) => {
      // As on its card: the waves already known first, ready or claimed.
      const known = m.totalCost ? realOf(cards.get(m)!, m, shipOf, claimed, mults, units) : null;
      if (known) return { rewards: m.possible, cost: m.totalCost, extra: known.whole - msu(m.possible) };
      // As on its card: not all resources and enough claims of the type, what it really paid; else the offers' budget.
      const real = rates[multKey(m.name, m.mode)];
      if (m.possible.other.length && !sure(mults, units, m.name, m.mode) && real && real.n >= TRUST_CLAIMS) {
        const whole = real.k * m.totalCost * waveBonus(m.total);
        return { rewards: m.possible, cost: m.totalCost, extra: Math.max(0, whole - msu(m.possible)) };
      }
      const est = extraOf(mults, m.name, m.mode, m.totalCost, m.total, m.possible);
      // Not learned: the whole mission at the MSU per lithium of what its done waves left (as on its card), else of
      // what its type paid in your collected waves.
      const seen = est ? null : fromWaves(m.rewards, m.cost, m.totalCost, shipOf);
      const paid = est || seen ? undefined : rates[multKey(m.name, m.mode)];
      const whole = seen ? seen.whole : paid ? paid.k * m.totalCost * waveBonus(m.total) : -1;
      return { rewards: m.possible, cost: m.totalCost, extra: m.possible.other.length ? (est ? est.extra * shipRate(units, m.mode) : whole >= 0 ? Math.max(0, whole - msu(m.possible)) : null) : 0 };
    }));
    // As the mission cards (#342): the title and the estimated total on one line, then the rewards as small chips
    // with the lithium cost and its production hours; the notes in the total's tooltip.
    const box = h(doc, 'div', 'fut-or fut-or-sum');
    const top = h(doc, 'div', 'fut-or-top');
    top.append(h(doc, 'span', 'fut-or-cap', t('orion.sumTitle', { n: sum.count })));
    const val = h(doc, 'div', 'fut-or-val');
    val.append(h(doc, 'b', '', `≈${fmt(sum.msu + sum.extraMsu)}`), h(doc, 'small', '', t('orion.sumMsu')));
    val.title = [
      t('orion.sumHint'),
      sum.extraMsu ? t('orion.sumExtra', { v: fmt(sum.extraMsu) }) : '',
      sum.artifacts.max || sum.experience.max ? t('orion.sumApart') : '',
    ].filter(Boolean).join('\n');
    const totals: Rewards = { ...noRewards(), metal: sum.metal, crystal: sum.crystal, deuterium: sum.deuterium, lithium: sum.lithium, ships: sum.ships, artifacts: sum.artifacts, experience: sum.experience, rest: [] };
    const net = profit(sum.cost, { ...noRewards(), lithium: sum.lithium }, perHour);
    const sumCard = () => cardsOf.offer({ name: t('orion.sumTitle', { n: sum.count }), sub: sum.unvalued ? t('orion.sumUnvalued', { n: sum.unvalued }) : '', prizes: prizesOf(totals, shipOf, sum.extraMsu), msu: sum.msu + sum.extraMsu, about: true, cost: sum.cost, back: sum.lithium, hours: perHour > 0 && !net.free ? net.hours : null });
    explain(val, sumCard);
    top.append(val);
    // Left visible: without it the total reads as whole when it is not.
    if (sum.unvalued) {
      const x = h(doc, 'span', 'fut-or-risk', t('orion.sumUnvalued', { n: sum.unvalued }));
      x.title = t('orion.sumUnvaluedHint');
      top.append(x);
    }
    // Left out with the switch: said, so the count matches the cards below.
    if (off) {
      const x = h(doc, 'span', 'fut-or-off', t(off === 1 ? 'orion.sumOffOne' : 'orion.sumOff', { n: off }));
      x.title = t('orion.sumOffHint');
      top.append(x);
    }
    box.append(top);
    const chips = h(doc, 'div', 'fut-or-chips');
    explain(chips, sumCard);
    chips.append(...rewardChips({ metal: sum.metal, crystal: sum.crystal, deuterium: sum.deuterium, lithium: sum.lithium, other: [], ships: sum.ships, artifacts: sum.artifacts, experience: sum.experience, rest: [] }));
    if (sum.cost) {
      const cost = chip('fut-or-li neg', lithiumIcon(), `−${fmt(sum.cost)}`, t('orion.redeemCost'));
      // Net of the lithium the missions give back, as on each card.
      const p = profit(sum.cost, { ...noRewards(), lithium: sum.lithium }, perHour);
      if (!p.free && perHour > 0) {
        cost.append(h(doc, 'small', '', t('orion.prodHours', { h: hoursText(p.hours) })));
        cost.title = `${t('orion.redeemCost')}\n${t('orion.redeemHours', { h: hoursText(p.hours) })}`;
      }
      chips.append(cost);
    }
    if (chips.childNodes.length) box.append(chips);
    return box;
  };

  // ---------- the lithium box: above the scanner results and the missions list ----------
  let lastScanCost: number | null = null;
  const renderBox = (l: Lithium | null, records: LedgerRecord[]) => {
    doc.querySelectorAll('.fut-or-box, .fut-or-warn, .fut-or-sum').forEach((n) => n.remove());
    lastScanCost = scanCost(doc);
    if (quiet) return;
    const scanner = doc.querySelector('#scannerResultHolder') ?? doc.querySelector(SCAN_CARD)?.parentElement ?? null;
    const missions = doc.querySelector('.orionTabContentWrapper.anomalyMissions');
    const holder = scanner ?? missions;
    if (!holder || !l) return;
    const sorted = [...records].sort((a, b) => a.endAt - b.endAt);
    const scans = scanner ? scansPossible(l, sorted, scanCost(doc), Date.now()) : null;
    const folded = store.get<boolean>(FOLD_KEY, false);
    const box = h(doc, 'div', `fut-or-box${folded ? ' folded' : ''}`);
    // The figures on the cards go with it (CSS: they are drawn as usual, ready when shown again).
    doc.documentElement.toggleAttribute('data-fut-or-hidden', folded);
    const toPay = sorted.reduce((s, r) => s + (r.cost || 0) - (r.lithium || 0), 0);
    const free = scans?.free ?? freeLithium(l, sorted, Date.now());
    // The first line: the free lithium, big, the one figure that says whether a scan or a launch fits; the storage
    // as a tank beside it; the tools on the right. Folded, this line is all that stays.
    const head = h(doc, 'div', 'fut-or-head');
    head.append(lithiumIcon());
    const freeK = h(doc, 'span', `fut-or-free${free < 0 ? ' neg' : ''}`);
    freeK.append(h(doc, 'b', '', fmt(free)), h(doc, 'span', '', t('orion.kFree')));
    freeK.title = `${t('orion.kFree')}: ${t('orion.kFreeSub')}`;
    const tankCard = () => cardsOf.tank({ l, free, toPay, held: sorted.length ? t(`orion.kHeldSub${sorted.length === 1 ? 'One' : ''}`, { n: sorted.length }) : '', scans });
    explain(freeK, tankCard);
    head.append(freeK);
    if (Number.isFinite(l.cap) && l.cap > 0) {
      // The storage at a glance: held for the anomalies under way (hatched), free, empty.
      const bar = h(doc, 'span', 'fut-or-tank');
      const seg = (cls: string, v: number) => {
        if (v <= 0) return;
        const i = h(doc, 'i', cls);
        i.style.width = `${Math.max(1.5, Math.min(100, (v / l.cap) * 100))}%`;
        bar.append(i);
      };
      seg('held', Math.min(toPay, l.now));
      seg(free < 0 ? 'neg' : 'free', free < 0 ? Math.min(-free, l.cap) : free);
      bar.setAttribute('role', 'img');
      bar.setAttribute('aria-label', `${t('orion.kBar')}: ${fmt(l.now)} / ${fmt(l.cap)}`);
      bar.title = [`${t('orion.kFree')}: ${fmt(free)}`, sorted.length ? `${t('orion.kHeld')}: ${fmt(toPay)}` : '', `${t('orion.kBar')}: ${fmt(l.now)} / ${fmt(l.cap)}`].filter(Boolean).join('\n');
      explain(bar, tankCard);
      head.append(bar);
    } else head.append(h(doc, 'span', 'fut-or-grow'));
    const tools = h(doc, 'span', 'fut-or-tools');
    // The ranking board: every offer of the scanner on one screen, opened on request (Nicola, 2026-12-22).
    const boardOn = !!scanner && !folded && store.get<boolean>(BOARD_KEY, false);
    if (scanner && !folded) {
      const b = h(doc, 'button', 'fut-or-tool fut-or-board-btn');
      b.type = 'button';
      b.setAttribute('aria-pressed', String(boardOn));
      b.title = t('orion.boardHint');
      b.append(icon(doc, 'chart', 14), t('orion.board'));
      b.addEventListener('click', (e) => {
        e.preventDefault();
        store.set(BOARD_KEY, !boardOn);
        redraw();
        doc.querySelector<HTMLButtonElement>('.fut-or-board-btn')?.focus();
      });
      tools.append(b);
    }
    if (!folded) {
      const b = h(doc, 'button', 'fut-or-tool fut-or-insights-btn');
      b.type = 'button';
      b.append(icon(doc, 'star', 14), t('orion.in.title'));
      b.addEventListener('click', (e) => {
        e.preventDefault();
        openInsights(insightFacts(), () => doc.querySelector<HTMLButtonElement>('.fut-or-insights-btn')?.focus());
      });
      tools.append(b);
    }
    const fold = h(doc, 'button', 'fut-or-fold');
    fold.type = 'button';
    fold.title = t(folded ? 'orion.showData' : 'orion.hideData');
    fold.setAttribute('aria-label', t('orion.dataToggle'));
    fold.setAttribute('aria-pressed', String(!folded));
    fold.append(icon(doc, folded ? 'eyeOff' : 'eye', 16));
    fold.addEventListener('click', (e) => {
      e.preventDefault();
      store.set(FOLD_KEY, !folded);
      redraw();
      doc.querySelector<HTMLButtonElement>('.fut-or-fold')?.focus();
    });
    tools.append(sortControl(!!scanner), fold);
    head.append(tools);
    box.append(head);
    // The case that costs something: anomalies under way and one more scan would leave one of them
    // unredeemable. Said under the scan panel, read before the Scan button is pressed; folded too.
    const panel = doc.querySelector('#scannerPanelGroup');
    if (scans && scans.count === 0 && sorted.length && panel) {
      const warn = h(doc, 'div', 'fut-or-warn');
      warn.append(rich(scans.free < 0 ? 'orion.warnShort' : 'orion.warnFree', { v: fmt(-scans.free), free: fmt(scans.free), cost: fmt(scans.cost) }));
      panel.after(warn);
    }
    lastScanCost = scanCost(doc);
    if (folded) {
      holder.before(box);
      return;
    }
    // The second line: the other figures as pills, each figure in the display face before its words.
    const kline = h(doc, 'div', 'fut-or-kline');
    const k = (cls: string, key: string, vars: Record<string, string | number>, hint: string, ico?: Parameters<typeof icon>[1]) => {
      const x = h(doc, 'span', `fut-or-k${cls ? ` ${cls}` : ''}`);
      if (ico) x.append(icon(doc, ico, 13));
      t(key, { ...vars, v: '\u0000' }).split('\u0000').forEach((part, i) => {
        if (i) x.append(h(doc, 'b', '', String(vars.v)));
        if (part) x.append(part);
      });
      x.title = hint;
      if (cls !== 'learn') explain(x, tankCard);
      kline.append(x);
      return x;
    };
    // Production: per hour, until the conversion runs dry or the storage is full.
    if (l.perHour > 0) {
      k('', 'orion.prod', { v: fmt(l.perHour) }, t('orion.kProd'));
      if (Number.isFinite(l.stopsIn)) k('', 'orion.stopsInK', { v: hoursText(l.stopsIn) }, t('orion.stopsIn', { h: hoursText(l.stopsIn) }), 'clock');
      if (Number.isFinite(l.cap) && l.now < l.cap) k('', 'orion.fullInK', { v: hoursText((l.cap - l.now) / l.perHour) }, t('orion.fullIn', { h: hoursText((l.cap - l.now) / l.perHour) }), 'clock');
    } else k('warn', Number.isFinite(l.cap) && l.now >= l.cap ? 'orion.prodFull' : 'orion.prodStopped', { v: '' }, '', 'warn');
    if (scans) k(scans.count ? '' : 'warn', 'orion.lnScans', { v: String(scans.count), cost: fmt(scans.cost) }, t('orion.kScans'));
    const one = sorted.length === 1 ? 'One' : '';
    const heldK = sorted.length ? k('', `orion.lnHeld${one}`, { v: fmt(toPay), n: sorted.length }, `${t('orion.kHeld')}: ${t(`orion.kHeldSub${one}`, { n: sorted.length })}`) : null;
    // The tank draws the storage; the figure stays in its tooltip.
    if (sorted.length && !(Number.isFinite(l.cap) && l.cap > 0)) k('', 'orion.lnBar', { v: fmt(l.now), cap: Number.isFinite(l.cap) ? fmt(l.cap) : '' }, t('orion.kBar'));
    // The grades are still learning: said here once, not on every card, with how far it is.
    const learnt = gradeModel(store.get<Offers>(OFFERS_KEY, {})).n;
    if (scanner && learnt < LEARN_GRADE) {
      const x = k('learn', 'orion.lnLearn', { v: `${learnt}/${LEARN_GRADE}` }, t('orion.gradeLearning', { n: learnt, of: LEARN_GRADE }));
      const ring = h(doc, 'span', 'fut-or-ring');
      ring.style.setProperty('--p', String(learnt / LEARN_GRADE));
      x.prepend(ring);
    }
    // On the scanner it heads the tiles below: last of the line, marked with the tank's own colour for held lithium.
    if (scanner && heldK) {
      heldK.prepend(h(doc, 'i', 'held'));
      kline.append(heldK);
    }
    box.append(kline);
    // The anomalies held back for, each with its own switch (ignored ones greyed, still listed): on the scanner
    // only, where the choice is made (Nicola, 2026-12-04); the missions tab lists them itself. Under the lithium's
    // figures and before the board: they say why the free lithium is what it is.
    const all = scanner ? Object.values(loadLedger()).sort((a, b) => a.endAt - b.endAt) : [];
    const ignored = loadIgnored();
    if (all.length) {
      const rows = h(doc, 'div', 'fut-or-rows');
      // A tile left out says so in words, its lithium struck through: it is not held back.
      for (const r of all) {
        const off = !!ignored[r.coords];
        const row = countSwitch(r.coords, r.name);
        row.classList.toggle('off', off);
        const n = h(doc, 'span', 'n', r.name);
        const sub = h(doc, 'small', '', `[${r.coords}] · `);
        sub.append(h(doc, 'span', !off && r.endAt <= Date.now() ? 'over' : '', off ? t('orion.excluded') : endsIn(r)));
        n.append(sub);
        const v = h(doc, 'span', `v${r.partial ? ' partial' : ''}`, fmt(r.cost));
        v.append(lithiumIcon());
        v.title = r.partial ? t('orion.partial') : `${t('orion.totalCost', { v: fmt(r.cost) })}${r.lithium ? ` · ${fmt(r.lithium)} ${t('orion.back')}` : ''}`;
        row.append(n, v);
        rows.append(row);
      }
      box.append(rows);
    }
    if (boardOn && board.length) box.append(boardBox(board));
    // No note under the box (Nicola, 2026-12-21): the rarity's source is credited in its tooltip, while it counts.
    // Before the list, not inside it: the game owns that container.
    holder.before(box);
    // The missions tab: what all the missions under way are worth, whole.
    if (!scanner && missions) {
      const sum = missionsBox(l.perHour);
      if (sum) box.after(sum);
    }
  };

  // ---------- the waves: the simulator picked in Future in place of the game's ----------
  // COMPLIANCE: a link the player clicks, opening the simulator in a new tab with the wave the game
  // itself offers for simulators (§1.9: nothing is sent by Future). The game's button is only hidden.
  /** When the player's levels and bonuses were read; null for those missing: the figures would count them as 0. */
  const readTimes = () => {
    const snap = store.get<AccountSnapshot | null>(SNAPSHOT_KEY, null);
    const lf = store.get<LfBonuses | null>(LF_BONUS_KEY, null);
    return { research: Object.keys(snap?.researches ?? {}).length ? snap!.fetchedAt : null, lf: lf?.ships ? lf.at : null };
  };
  const placeSimButtons = () => {
    for (const game of Array.from(doc.querySelectorAll<HTMLElement>(`${WAVE_SIM}:not([data-fut-sim])`))) {
      const api = game.parentElement?.querySelector(WAVE_API) ?? game.closest('tr, .row, div')?.querySelector(WAVE_API);
      const wave = api ? readWaveFleet(api) : null;
      game.setAttribute('data-fut-sim', '1');
      if (!wave) continue;
      const tool = o.sim.tool();
      // The same "simulate" icon as Future's spy table; the tool's name is in the tooltip.
      const b = h(doc, 'button', 'custom_btn fut-or-sim');
      b.append(icon(doc, 'play', 16));
      b.type = 'button';
      b.title = t('orion.simOpen', { tool: SIM_TOOLS[tool].name });
      b.setAttribute('aria-label', b.title);
      b.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        const url = prefillLink(o.sim.tool(), o.sim.lang, waveSimPrefill(o.sim.server, wave, o.sim.player()));
        doc.defaultView?.open(url, '_blank', 'noopener');
      });
      game.style.display = 'none';
      game.after(b);
    }
    // One fleet against all of a mission's waves, in Future's own window (./waves).
    for (const card of Array.from(doc.querySelectorAll(MISSION_CARD))) {
      const send = card.querySelector('.missionActionBar .actionRight');
      if (!send || card.querySelector('.fut-or-wsim')) continue;
      // The countdowns say how long it was when the page was made: kept as a time, for a window opened later.
      const waves = readBattles(card).map((w) => ({ n: w.n, at: Date.now() + w.seconds * 1000, fleet: w.fleet }));
      const m = readMissionCard(card);
      const end = Date.now() + m.seconds * 1000;
      if (!waves.length || !isCombat(m.kind, win)) continue;
      const b = h(doc, 'button', 'fut-or-sim fut-or-wsim');
      b.type = 'button';
      b.append(icon(doc, 'fleet', 16), t('orion.ws.open'));
      b.addEventListener('click', (e) => {
        e.preventDefault();
        openWaves({
          doc, t, locale, waves, name: m.name, coords: m.coords, end, use: simShips(store.get<unknown>(WAVES_SKIP_KEY, [])), go: (url) => location.assign(url),
          player: o.sim.player(), bodies: orderedBodies(store.get<AccountSnapshot | null>(SNAPSHOT_KEY, null), readPlanetList(doc)), here: currentBodyId(doc),
          home: store.get<number | null>(WAVES_HOME_KEY, null), setHome: (id) => store.set(WAVES_HOME_KEY, id),
          shifts: store.get<boolean>(WAVES_SHIFTS_KEY, false), setShifts: (on) => store.set(WAVES_SHIFTS_KEY, on),
          keep: (flight) => store.set(FLIGHTS_KEY, keepFlight(store.get<Flights>(FLIGHTS_KEY, {}), flight)),
          ships: store.get<ShipsInfo>(SHIPS_INFO_KEY, {}), universe: universeOf(doc, store.get<ServerData | null>(SERVER_DATA_KEY, null)),
          read: readTimes(),
        }, () => b.focus({ preventScroll: true }));
      });
      send.prepend(b);
    }
  };

  const render = () => {
    quiet = silent();
    if (quiet) strip();
    else {
      dress();
      placeSimButtons();
      dressDialog();
    }
    syncMissions();
    commitDiscovered();
    const l = lithium();
    const records = live();
    rendered = KINDS.flatMap((k) => renderKind(k, l, records));
    renderBox(l, records);
  };

  /** Something changed for the cards since the last render: one new, gone, hidden, or its cost or rewards moved. */
  const outOfDate = () => {
    if (silent() !== quiet) return true;
    if (!quiet && doc.querySelector(`${WAVE_SIM}:not([data-fut-sim])`)) return true;
    if (doc.querySelector('#orionMission:not([data-fut-or-synced]), .orionTabContentWrapper.anomalyMissions:not([data-fut-or-synced])')) return true;
    if (!quiet && (doc.querySelector('#scannerResultHolder') || doc.querySelector('.orionTabContentWrapper.anomalyMissions')) && !doc.querySelector('.fut-or-box') && lithiumNow(doc) !== null) return true;
    if (doc.querySelector('#scannerResultHolder') && scanCost(doc) !== lastScanCost) return true;
    if (Object.keys(store.get<PendingMap>(PENDING_KEY, {})).length || discovered.size) return true;
    const shown: Element[] = [];
    for (const k of KINDS)
      for (const card of Array.from(doc.querySelectorAll(k.card))) {
        if (card.getAttribute('data-fut-or') !== fingerprint(card, k.rewards)) return true;
        if (isShown(card)) shown.push(card);
      }
    return shown.length !== rendered.length || shown.some((c) => !rendered.includes(c));
  };

  // DOM-only observer (no network): the game fetches and redraws its tabs, Discover removes or hides a
  // card, every wave changes a mission. Our own changes happen with the observer disconnected.
  let scheduled = false;
  /** A redraw held back while the sort menu had the focus. */
  let deferred = false;
  const watch = () => observer.observe(doc.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['style', 'class', 'hidden'] });
  const redraw = () => {
    observer.disconnect();
    try {
      if (doc.querySelector(COLLECT_DIALOG)) dialogSeen = Date.now();
      render();
    } finally {
      watch();
    }
  };
  const observer = new MutationObserver(() => {
    if (scheduled) return;
    scheduled = true;
    // The next frame; a timer where there are none (a page being torn down, tests).
    (typeof requestAnimationFrame === 'function' ? requestAnimationFrame : (cb: () => void) => setTimeout(cb, 16))(() => {
      scheduled = false;
      if (doc.querySelector(COLLECT_DIALOG)) dialogSeen = Date.now();
      if (!quiet && doc.querySelector(`${COLLECT_DIALOG} .collectWaveRow:not([data-fut-or])`)) {
        // Only the window: the cards behind it stay as they are.
        observer.disconnect();
        try {
          dressDialog();
        } finally {
          watch();
        }
      }
      if (!outOfDate()) return;
      // Not while the sort menu is open or in use: a redraw would close it under the pointer. On blur.
      if ((doc.activeElement as Element | null)?.closest?.('.fut-or-sort')) deferred = true;
      else redraw();
    });
  });
  redraw();
  return redraw;
}
