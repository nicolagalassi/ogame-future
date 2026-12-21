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
import type { Store } from '../../core/storage';
import { formatUnits, groupInt } from '../../core/format';
import { resIconSvg } from '../../core/res-icons';
import { icon } from '../../core/icons';
import { OUTCOME_COLORS, PAGE_TOKENS, RARITY_COLORS, RES_COLORS, themed, tint, WINDOW_TOKENS_NO_LINES } from '../../core/sheet';
import { pageWindow, SHIPS_INFO_KEY, type ShipsInfo } from '../../data/fleet-dispatcher';
import { shipIcon } from '../../data/ship-icons';
import { prefillLink, SIM_TOOLS, waveSimPrefill, type Attacker, type SimTool } from '../../engines/sim-links';
import { COLLECT_DIALOG, depletionHours, isCombat, isDisabled, readMissionWaves, readWaveFleet, WAVE_API, WAVE_SIM, lithiumNow, lithiumPerHour, MISSION_CARD, readCollectDialog, readMissionCard, readScanCard, rewardWords, SCAN_CARD, scanCost, storageCap, type MissionCard } from '../../data/orion';
import {
  ARCHIVE_KEY, BASE_CARGO, budgetOf, maxRatio, MAX_WAVES, paidRates, waveBonus, byRank, splitCount, fleetCapacity, shipsFor, cardValue, counted, freeLithium, FOLD_KEY, fromWaves, IGNORED_KEY, launchPlan, learnMult, LEDGER_KEY, loadArchive, missionsTotal, MULT_KEY, multKey, noRewards, PENDING_KEY, profit, pruneLedger, rankMetric, REWARD_KINDS, scansPossible, settle, SHIP_RATE, SORT_KEY, sortOf, SORTS, syncArchive, syncLedger,
  type Archive, type CardState, type Ignored, type Ledger, type LedgerRecord, type Lithium, type Mults, type PendingMap, type RewardKind, type Rewards, type SortBy, type Span,
} from '../../engines/orion';
import { msu } from '../../engines/expeditions';
import { gradeModel, LEARN_GRADE, LEARN_OFFERS, noteOffers, OFFERS_KEY, pipsOf, RARITY_SOURCE, RARITY_TIERS, rarityModel, type GradeModel, type Offers, type RarityModel } from '../../data/orion-rarity';
import { matcher } from '../messages/orion-view';

type T = (key: string, vars?: Record<string, string | number>) => string;

export interface OrionOptions {
  doc: Document;
  store: Store;
  t: T;
  locale: string;
  /** For the waves' simulator links: universe, language, the simulator picked and the player's side. */
  sim: { server: string; lang: string; tool: () => SimTool; player: () => Attacker | null };
}

const STYLE_ID = 'fut-orion-style';
/* The tokens and shapes of the inbox summaries (messages/style.ts): tiles on a faint panel, the value
   on the right after a rule, mono-width numbers, cyan for what is chosen. */
const CSS = `
/* Window tokens (core/sheet.ts) for every surface this sheet styles. */
.fut-or, .fut-or-box, .fut-or-m, .fut-or-c, .fut-or-d, .fut-or-li, .fut-or-val, .fut-or-x, .fut-or-cap, .fut-or-sim, .fut-or-best, .fut-or-line, .fut-or-dot, .fut-or-sw, .fut-or-head, .fut-or-kline, .fut-or-rows, .fut-or-row, .fut-or-warn, .fut-or-card, .fut-or-sort { ${WINDOW_TOKENS_NO_LINES} }
.fut-or-card, .fut-or-sort { ${PAGE_TOKENS} --tile: ${tint('tile', 9)}; }
.fut-or, .fut-or-box {
  ${PAGE_TOKENS} --line: ${tint('tile', 14)};
  --tile: ${tint('tile', 9)};
  box-sizing: border-box; font: 11px/16px Verdana, Arial, Helvetica, sans-serif; color: var(--txt); font-variant-numeric: tabular-nums; text-align: left;
}
.fut-or { display: grid; grid-template-columns: minmax(0, 1fr) auto; column-gap: 10px; row-gap: 6px; margin: 8px 0 4px; padding: 8px 12px; border-radius: calc(4px * var(--fut-t-round, 1)); background: ${tint('veil', 72)}; }
.fut-or-m { --dot: ${RES_COLORS.metal}; } .fut-or-c { --dot: ${RES_COLORS.crystal}; } .fut-or-d { --dot: ${RES_COLORS.deuterium}; } .fut-or-li { --dot: var(--accent-hi); }
/* The other kinds, in the inbox summaries' colours (messages/style.ts): artifacts gold, lifeform pink. */
.fut-or-ships { --dot: var(--hi); } .fut-or-artifacts { --dot: ${OUTCOME_COLORS.artefact}; } .fut-or-experience { --dot: ${OUTCOME_COLORS.lifeform}; }
.fut-or-val { display: flex; flex-direction: column; align-items: flex-end; justify-content: center; min-width: 96px; padding-left: 10px; border-left: 1px solid var(--line); white-space: nowrap; }
.fut-or-val b { font-size: 15px; line-height: 18px; color: var(--hi); }
.fut-or-val small { font-size: 11px; color: var(--mute); }
.fut-or-val.free b { color: var(--ok); }
.fut-or-val small.fut-or-risk { color: var(--warn); }
.fut-or-x { color: var(--d); }
.fut-or-cap { flex-basis: 100%; color: var(--mute); font-size: 11px; }
.fut-or-sim { display: inline-flex; align-items: center; justify-content: center; color: var(--accent); }
@media (hover: hover) and (pointer: fine) { .fut-or-sim:hover { color: var(--text); } }
.fut-or-best { outline: 1px solid var(--accent); outline-offset: -1px; border-radius: calc(4px * var(--fut-t-round, 1)); }
.fut-or-best .fut-or-val b { color: var(--accent); }
.fut-or-line { grid-column: 1 / -1; display: flex; flex-wrap: wrap; align-items: center; gap: 4px 10px; padding-top: 6px; border-top: 1px solid var(--line); }
.fut-or-line b { color: var(--hi); font-weight: 700; }
.fut-or-dot { width: 7px; height: 7px; border-radius: 50%; background: var(--ok); flex: none; }
/* The text after the dot keeps to its line: on a phone the dot no longer stands alone above it. */
.fut-or-dot + span { flex: 1 1 200px; min-width: 0; }
.fut-or-line.short .fut-or-dot { background: var(--warn); }
.fut-or-line.short { color: var(--warn); }
.fut-or-line .fut-or-dim { color: var(--mute); }
.fut-or-sw { display: inline-flex; align-items: center; gap: 8px; padding: 0; border: 0; background: none; color: var(--txt); font: inherit; cursor: pointer; }
.fut-or-sw { position: relative; }
.fut-or-row .fut-or-sw::before { content: ""; position: absolute; inset: -8px -6px; }
.fut-or-sw i { position: relative; width: 26px; height: 14px; border-radius: calc(7px * var(--fut-t-round, 1)); background: #3A4756; flex: none; transition: background-color 140ms ease; }
.fut-or-sw i::after { content: ""; position: absolute; top: 2px; left: 2px; width: 10px; height: 10px; border-radius: 50%; background: var(--txt); transition: transform 140ms cubic-bezier(0.23, 1, 0.32, 1); }
.fut-or-sw[aria-checked="true"] i { background: var(--accent); }
.fut-or-sw[aria-checked="true"] i::after { transform: translateX(12px); background: var(--bg); }
.fut-or-sw:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; border-radius: calc(3px * var(--fut-t-round, 1)); }
@media (hover: hover) and (pointer: fine) { .fut-or-sw:hover span { color: var(--hi); } .fut-or-sw:hover i { background: #4A5768; } .fut-or-sw[aria-checked="true"]:hover i { background: var(--accent); } }
.fut-or-box { margin: 6px 0 10px; padding: 10px 14px; border-radius: calc(4px * var(--fut-t-round, 1)); background: var(--bg); }
.fut-or-head { display: flex; flex-wrap: wrap; align-items: baseline; gap: 4px 10px; margin-bottom: 8px; }
.fut-or-head > b { font-size: 12px; color: var(--hi); }
.fut-or-head > span { color: var(--mute); }
.fut-or-head > span.warn { color: var(--warn); }
/* Data hidden (the eye): the box down to its head line, the free lithium kept in it, and the figures on the cards
   gone, the cards as the game draws them (Nicola: they filled the page when he only wanted the missions). */
html[data-fut-or-hidden] .fut-or.fut-or-compact { display: none !important; }
.fut-or-tools { display: inline-flex; align-items: center; gap: 8px; margin-left: auto; }
.fut-or-tools .fut-or-sort { margin-left: 0; }
.fut-or-head > .fut-or-free { color: var(--hi); font-weight: 700; }
.fut-or-head > .fut-or-free.neg { color: var(--neg); }
.fut-or-fold { align-self: center; display: inline-flex; align-items: center; justify-content: center; width: 26px; height: 26px; padding: 0; border: 1px solid ${tint('tile', 30)}; border-radius: calc(4px * var(--fut-t-round, 1)); background: var(--raised); color: var(--hi); cursor: pointer; }
.fut-or-fold[aria-pressed="true"] { color: var(--mute); }
.fut-or-box.folded .fut-or-head { margin-bottom: 0; }
@media (hover: hover) and (pointer: fine) { .fut-or-fold:hover { border-color: ${tint('tile', 55)}; } }
.fut-or-fold { transition: transform 160ms cubic-bezier(0.23, 1, 0.32, 1), border-color 140ms ease; }
.fut-or-fold:active { transform: scale(0.96); }
.fut-or-fold:focus-visible { outline: 2px solid var(--accent); outline-offset: 1px; }
@media (pointer: coarse) { .fut-or-fold { width: 40px; height: 40px; } }
/* The lithium in one line: the figures before their muted words, dots between them; the free lithium leads.
   As the cards' facts: every item after a dot of a fixed width, the strip of the first one cut off, so a wrapped
   line never starts with a dot. */
.fut-or-kline { display: flex; flex-wrap: wrap; align-items: baseline; row-gap: 2px; margin-left: -17px; clip-path: inset(-4px -100vw -4px 17px); color: var(--mute); }
.fut-or-k::before { content: "·"; display: inline-block; width: 17px; text-align: center; color: var(--dim); }
.fut-or-k b { color: var(--hi); font-weight: 400; }
.fut-or-k.main b, .fut-or-k.ok b, .fut-or-k.warn b { font-weight: 700; }
.fut-or-k.main b { font-size: 16px; line-height: 20px; }
.fut-or-k.neg b { color: var(--neg); } .fut-or-k.ok b { color: var(--ok); } .fut-or-k.warn b { color: var(--warn); }
.fut-or-rows { display: flex; flex-direction: column; gap: 2px; margin-top: 8px; }
.fut-or-row { display: grid; grid-template-columns: auto minmax(0, 1fr) auto auto; align-items: center; column-gap: 12px; padding: 5px 10px 5px 8px; border-radius: calc(4px * var(--fut-t-round, 1)); background: ${tint('tile', 6)}; }
.fut-or-row .n { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--hi); }
.fut-or-row .n small { margin-left: 6px; color: var(--mute); }
.fut-or-row .n .tag { margin-left: 8px; padding: 1px 6px; border-radius: calc(3px * var(--fut-t-round, 1)); background: ${tint('tile', 12)}; color: var(--mute); font-style: normal; font-size: 11px; }
.fut-or-row .v { display: inline-flex; align-items: center; justify-content: flex-end; gap: 4px; color: var(--hi); font-weight: 700; }
.fut-or-row .v.partial { color: var(--warn); }
/* Left out of the lithium plan: no longer held back, so quieter, its lithium struck through; the switch stays bright. */
.fut-or-row.off { background: transparent; box-shadow: inset 0 0 0 1px ${tint('tile', 12)}; }
.fut-or-row.off .n { color: var(--mute); }
.fut-or-row.off .v { color: var(--dim); font-weight: 400; text-decoration: line-through; }
.fut-or-row.off .e { color: var(--dim); }
.fut-or-row .e { color: var(--mute); text-align: right; white-space: nowrap; }
/* The order of the cards: the player's pick, on the right of the lithium head. */
.fut-or-sort { display: inline-flex; align-items: center; gap: 6px; margin-left: auto; color: var(--mute); font: 11px/16px Verdana, Arial, sans-serif; }
.fut-or-sort select { height: 22px; padding: 0 6px; border: 1px solid ${tint('tile', 30)}; border-radius: calc(4px * var(--fut-t-round, 1)); background: var(--raised); color: var(--hi); font: inherit; cursor: pointer; }
@media (hover: hover) and (pointer: fine) { .fut-or-sort select:hover { border-color: ${tint('tile', 55)}; } }
.fut-or-sort select:focus-visible { outline: 2px solid var(--accent); outline-offset: 1px; }
/* A card, compact (many missions at a glance): value and facts on one line, the mission's rewards in chips under it. */
.fut-or.fut-or-compact { display: flex; flex-direction: column; gap: 6px; padding: 8px 12px; }
.fut-or-top { display: flex; flex-wrap: wrap; align-items: baseline; gap: 2px 14px; }
.fut-or-compact .fut-or-val { flex-direction: row; align-items: baseline; justify-content: flex-start; gap: 6px; min-width: 0; padding: 0; border: 0; }
.fut-or-compact .fut-or-val b { font-size: 18px; line-height: 22px; }
/* The theoretical best beside the ×, quieter: what it is read against. */
.fut-or-meter { --g: var(--mute); display: inline-flex; align-self: center; width: 72px; height: 6px; border-radius: calc(3px * var(--fut-t-round, 1)); background: var(--tile); overflow: hidden; }
.fut-or-meter i { display: block; height: 100%; background: var(--g); }
.fut-or-capbar { display: inline-flex; align-self: center; width: 72px; height: 6px; margin-left: 6px; vertical-align: middle; border-radius: calc(3px * var(--fut-t-round, 1)); background: var(--tile); overflow: hidden; }
.fut-or-capbar i { display: block; height: 100%; }
.fut-or-capbar .held { background: var(--mute); } .fut-or-capbar .free { background: var(--ok); } .fut-or-capbar .neg { background: var(--neg); }
.fut-or-compact .fut-or-val small { font-size: 11px; }
/* The other figures as badges (Nicola, 2026-12-21): each whole, its value in bold, so a wrapped line reads as well
   as the first. The hour of mission in blue; the figure the cards are ordered by framed in gold. */
.fut-or-facts { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 6px; color: var(--mute); }
.fut-or-facts > span { padding: 1px 8px; border-radius: calc(9px * var(--fut-t-round, 1)); background: var(--tile); line-height: 18px; white-space: nowrap; }
.fut-or-facts b { color: var(--hi); }
.fut-or-facts > .fut-or-hour { background: ${tint('link', 16)}; }
.fut-or-facts > .fut-or-hour b { color: var(--link); }
.fut-or-facts > .fut-or-rank { box-shadow: inset 0 0 0 1px var(--accent); }
.fut-or-facts > .fut-or-rank.none { box-shadow: none; color: var(--dim); }
/* The grade, a coloured letter in its own square: S gold, A green, B blue, C grey; while learning, how many seen. */
.fut-or-g { --g: var(--mute); display: inline-flex; align-items: center; justify-content: center; align-self: center; min-width: 24px; height: 24px; padding: 0 4px; box-sizing: border-box;
  border-radius: calc(4px * var(--fut-t-round, 1)); background: color-mix(in srgb, var(--g) 18%, transparent); box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--g) 55%, transparent);
  color: var(--g); font: 700 14px/1 Verdana, Arial, sans-serif; }
.fut-or-g-S { --g: var(--accent); } .fut-or-g-A { --g: var(--ok); } .fut-or-g-B { --g: var(--link); }
.fut-or-g.learn { --g: var(--dim); font-size: 10px; font-weight: 400; }
/* The rarity closes the value's line, on the right: four pips, as many filled as the type is rare, in the colour
   of its level (grey, blue, purple as the game's rarities, gold above them); the odds in the tooltip. */
.fut-or-top > .fut-or-rar { margin-left: auto; color: var(--mute); white-space: nowrap; }
.fut-or-top > .fut-or-rank { font-weight: 700; }
.fut-or-top > .fut-or-rank.none { color: var(--dim); font-weight: 400; }
.fut-or-top > .fut-or-pips { display: inline-flex; align-items: center; gap: 6px; align-self: center; height: 20px; padding: 0 2px; }
.fut-or-pips i { width: 6px; height: 6px; transform: rotate(45deg); border: 1px solid currentColor; opacity: 0.4; }
.fut-or-pips i.on { background: currentColor; opacity: 1; }
${RARITY_TIERS.map((k, i) => `.fut-or-top > .fut-or-rar-${k} { color: ${[RARITY_COLORS[2], RARITY_COLORS[1], RARITY_COLORS[0], OUTCOME_COLORS.artefact][i]}; }`).join(' ')}
/* A card's value line in three columns (issue 344): the facts wrap fact by fact between the value and the rarity,
   which stays on the value's line however long they are. Narrow: the facts go under the value. */
.fut-or-compact > .fut-or-top { display: grid; grid-template-columns: max-content max-content minmax(0, 1fr) max-content; grid-template-areas: "g val facts rar"; align-items: center; column-gap: 10px; }
.fut-or-compact > .fut-or-top > .fut-or-g { grid-area: g; }
.fut-or-compact > .fut-or-top > .fut-or-val { grid-area: val; }
.fut-or-compact > .fut-or-top > .fut-or-facts { grid-area: facts; }
.fut-or-compact > .fut-or-top > .fut-or-rar { grid-area: rar; justify-self: end; }
@media (max-width: 640px) { .fut-or-compact > .fut-or-top { grid-template-columns: max-content minmax(0, 1fr) max-content; grid-template-areas: "g val rar" "facts facts facts"; } }
/* A mission: under the value, two rows with their label in a narrow column (the whole mission, then now). */
.fut-or-grid { display: grid; grid-template-columns: max-content minmax(0, 1fr); align-items: start; gap: 4px 10px; padding-top: 6px; border-top: 1px solid var(--line); }
.fut-or-lbl { color: var(--mute); font-size: 11px; line-height: 20px; }
/* Each wrapped line of a row is 20px high, so the label sits on the first one however many there are. */
.fut-or-grid > .fut-or-chips, .fut-or-grid > .fut-or-now { align-items: center; }
.fut-or-grid .fut-or-chip, .fut-or-grid .fut-or-now > b, .fut-or-grid .fut-or-now > .fut-or-dim { min-height: 20px; }
.fut-or-grid .fut-or-now > b, .fut-or-grid .fut-or-now > .fut-or-dim { display: inline-flex; align-items: center; }
.fut-or-grid > .fut-or-line.fut-or-now { grid-column: auto; padding-top: 0; border-top: 0; gap: 4px 10px; }
.fut-or-now > b { color: var(--hi); }
.fut-or-chip.fut-or-ship { gap: 4px; color: var(--hi); }
.fut-or-pic { width: 16px; height: 16px; border-radius: calc(3px * var(--fut-t-round, 1)); object-fit: cover; flex: none; align-self: center; }
.fut-or-pic-none { display: inline-flex; align-items: center; justify-content: center; font-size: 10px; color: var(--mute); background: var(--tile); }
.fut-or-chip small { margin-left: 2px; }
.fut-or-chips { display: flex; flex-wrap: wrap; align-items: center; row-gap: 4px; margin-left: -12px; clip-path: inset(-4px -100vw -4px 12px); }
/* The gap before each chip is its own margin, cut off at the start of a line (as the facts' dots): so the cost's
   divider, drawn in that gap, never starts a wrapped line. */
.fut-or-chips > * { margin-left: 12px; }
.fut-or-chip { display: inline-flex; align-items: center; gap: 4px; font-size: 12px; font-weight: 700; color: var(--dot, var(--hi)); white-space: nowrap; }
.fut-or-chip.neg { color: var(--neg); }
.fut-or-chip.fut-or-note { font-weight: 400; color: var(--mute); white-space: normal; }
.fut-or-chip svg { flex: none; }
.fut-or-chip small { font-size: 11px; font-weight: 400; color: var(--mute); }
.fut-or-chip.fut-or-li.neg { position: relative; }
.fut-or-chip.fut-or-li.neg::before { content: ""; position: absolute; left: -7px; top: 2px; bottom: 2px; width: 1px; background: ${tint('tile', 25)}; }
.fut-or-chips .fut-or-dim { color: var(--mute); font-weight: 400; }
.fut-or-chips .fut-or-wait { margin-left: auto; }
.fut-or-compact .fut-or-line { padding-top: 6px; }
/* The missions under way, whole: their sum under the lithium box. */
.fut-or.fut-or-sum { display: flex; flex-direction: column; gap: 6px; margin: -4px 0 10px; padding: 8px 14px; background: var(--bg); }
.fut-or-sum .fut-or-cap { flex-basis: auto; color: var(--hi); font-weight: 700; font-size: 11px; }
.fut-or-sum .fut-or-val { flex-direction: row; align-items: baseline; gap: 6px; min-width: 0; padding: 0; border: 0; }
.fut-or-sum .fut-or-val b { font-size: 16px; line-height: 20px; }
.fut-or-sum .fut-or-top > .fut-or-risk { margin-left: auto; color: var(--warn); }
.fut-or-sum .fut-or-top > .fut-or-off { color: var(--mute); }
.fut-or-sum .fut-or-top > .fut-or-off:not(.fut-or-risk ~ *) { margin-left: auto; }
.fut-or-sum > .fut-or-chips { padding-top: 6px; border-top: 1px solid var(--line); }
/* The game's figures of a card (level, target, duration, waves, distance, type, cost) as Future's tiles:
   label on top, value under it, one tile per column. CSS only: the game's nodes, links and handlers stay. */
.scannerResultCard.fut-or-card .scannerResultTable { display: grid !important; grid-template-columns: minmax(0, 0.7fr) minmax(0, 1.2fr) minmax(0, 0.9fr) minmax(0, 0.7fr) minmax(0, 0.9fr) minmax(0, 1fr) max-content !important; column-gap: 6px !important; row-gap: 0 !important; }
.scannerResultCard.fut-or-card .scannerResultRow { display: contents !important; }
.scannerResultCard.fut-or-card .scannerResultRow > .cell { display: flex !important; align-items: center !important; justify-content: flex-start !important; gap: 4px !important; min-width: 0 !important; margin: 0 !important; background: var(--tile) !important; text-align: left !important; white-space: nowrap !important; }
.scannerResultCard.fut-or-card .scannerResultRow.header > .cell { padding: 6px 9px 1px !important; border-radius: calc(4px * var(--fut-t-round, 1)) calc(4px * var(--fut-t-round, 1)) 0 0 !important; color: var(--mute) !important; font: 400 10px/13px Verdana, Arial, sans-serif !important; }
.scannerResultCard.fut-or-card .scannerResultRow:not(.header) > .cell { padding: 2px 9px 7px !important; border-radius: 0 0 calc(4px * var(--fut-t-round, 1)) calc(4px * var(--fut-t-round, 1)) !important; color: var(--hi) !important; font: 700 13px/17px Verdana, Arial, sans-serif !important; font-variant-numeric: tabular-nums !important; }
.scannerResultCard.fut-or-card .scannerResultRow:not(.header) > .cell a { color: var(--link, ${themed('link')}) !important; text-decoration: none !important; }
@media (hover: hover) and (pointer: fine) { .scannerResultCard.fut-or-card .scannerResultRow:not(.header) > .cell a:hover { color: var(--hi) !important; text-decoration: underline !important; } }
.scannerResultCard.fut-or-card .scannerResultRow .headerLabelWithInfo { display: inline-flex !important; align-items: center !important; gap: 3px !important; }
.anomalyMission.fut-or-card .missionDetailsRow > .cell { align-items: flex-start !important; justify-content: flex-start !important; padding: 6px 9px 7px !important; border-radius: calc(4px * var(--fut-t-round, 1)) !important; background: var(--tile) !important; text-align: left !important; color: var(--hi) !important; font-weight: 700 !important; font-variant-numeric: tabular-nums !important; }
.anomalyMission.fut-or-card .missionDetailsRow > .cell .cellLabel { margin: 0 0 4px !important; color: var(--mute) !important; font: 400 10px/13px Verdana, Arial, sans-serif !important; text-align: left !important; }
.anomalyMission.fut-or-card .missionDetailsRow > .cell.briefingCell, .anomalyMission.fut-or-card .missionDetailsRow > .cell.possibleRewardsCell { font-weight: 400 !important; }
.fut-or-warn { margin: 6px 0; padding: 8px 12px; border-radius: calc(4px * var(--fut-t-round, 1)); background: color-mix(in srgb, var(--neg, var(--bad)) 16%, var(--raised)); box-shadow: inset 0 0 0 1px var(--bad); color: #FFD7D2; font: 12px/16px Verdana, Arial, sans-serif; }
.fut-or-warn b { color: ${themed('glare')}; }
@media (max-width: 640px) { .fut-or-tools { margin-left: 0; } .fut-or { grid-template-columns: 1fr; } .fut-or-compact .fut-or-val { border-top: 0; padding: 0; } .fut-or-val { align-items: flex-start; padding: 6px 0 0; border-left: 0; border-top: 1px solid var(--line); } .fut-or-row { grid-template-columns: auto minmax(0, 1fr) auto; } .fut-or-row .e { grid-column: 2 / -1; text-align: left; } .fut-or-sort { margin-left: 0; } }
`;

function h<K extends keyof HTMLElementTagNameMap>(doc: Document, tag: K, cls = '', text?: string): HTMLElementTagNameMap[K] {
  const node = doc.createElement(tag);
  if (cls) node.className = cls;
  if (text !== undefined) node.textContent = text;
  return node;
}

/** "3h 05m"; over a day "1g 3h". */
export const hoursText = (hours: number): string => {
  const minutes = Math.round(hours * 60);
  if (minutes >= 24 * 60) return `${Math.floor(minutes / 1440)}d ${Math.floor((minutes % 1440) / 60)}h`;
  return `${Math.floor(minutes / 60)}h ${String(minutes % 60).padStart(2, '0')}m`;
};

/** A card counts while it is in the page AND shown: after Discover the game may remove it or just hide it. */
const isShown = (el: Element) => el.isConnected && el.getClientRects().length > 0;

export function watchOrion(o: OrionOptions): void {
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
  if (!doc.getElementById(STYLE_ID)) {
    const style = h(doc, 'style');
    style.id = STYLE_ID;
    style.textContent = CSS;
    doc.head.append(style);
  }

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
  const countSwitch = (coords: string) => {
    const on = !loadIgnored()[coords];
    const b = h(doc, 'button', 'fut-or-sw');
    b.type = 'button';
    b.setAttribute('role', 'switch');
    b.setAttribute('aria-checked', String(on));
    b.title = t('orion.toggleHint');
    b.append(h(doc, 'i'));
    b.setAttribute('aria-label', t('orion.countSwitch'));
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
  /** The other rewards (ships…) valued from the type's learned budget: null when they cannot be (type not learned yet). */
  const extraOf = (mults: Mults, name: string, mode: string, cost: number, waves: number, r: Rewards) =>
    r.other.length ? budgetOf(mults[multKey(name, mode)], cost, waves, r) : null;
  const endsIn = (r: LedgerRecord) => (r.endAt <= Date.now() ? t('orion.over') : t('orion.endsIn', { h: hoursText((r.endAt - Date.now()) / 3_600_000) }));
  const recordText = (r: LedgerRecord) => `${r.name} [${r.coords}] ${fmt(r.cost)}${r.partial ? ` (${t('orion.soFar')})` : ''}${r.lithium ? ` −${fmt(r.lithium)} ${t('orion.back')}` : ''}, ${endsIn(r)}`;

  // ---------- the cards ----------
  const fingerprint = (card: Element, rewards: string) => `${card.querySelector('.collectRewards .btnSub')?.textContent ?? ''}|${card.querySelector('.scannerResultRow:not(.header)')?.textContent ?? ''}|${card.querySelector('.nodeWave')?.textContent ?? ''}|${Array.from(card.querySelectorAll(rewards)).map((l) => l.textContent).join('|')}`.replace(/\s+/g, ' ');
  const KINDS = [
    { card: SCAN_CARD, rewards: '.scannerResultRewardsList .rewardLine', after: '.scannerResultTable', scanner: true },
    { card: MISSION_CARD, rewards: '.rewardsCell .rewardLine', after: '.missionActionBar', scanner: false },
  ] as const;
  let rendered: Element[] = [];

  const renderKind = (kind: (typeof KINDS)[number], l: Lithium | null, records: LedgerRecord[]): Element[] => {
    const perHour = l?.perHour ?? 0;
    // Each mission type's k (MSU per lithium before the wave bonus), learned from the scanner cards
    // whose rewards are all resources: it values the others (ships…) on the cards that have them.
    const mults = { ...store.get<Mults>(MULT_KEY, {}) };
    let learned = false;
    if (kind.scanner) for (const c of Array.from(doc.querySelectorAll(kind.card))) {
      const x = readScanCard(c);
      if (learnMult(mults, x.name, x.mode, x.cost, x.waves, x.rewards)) learned = true;
    }
    if (learned) store.set(MULT_KEY, mults);
    // The best MSU per lithium the types seen can give: the reference each card's × is read against.
    const best = maxRatio(mults);
    // What each type really paid per lithium in the waves collected: values the cards with ships only.
    const rates = paidRates(loadArch(), Date.now());
    // Each offer on the scanner counted once, with its MSU per lithium, before its card is drawn: the rarity of its
    // type and its grade among the offers seen are learned from them.
    let offers = store.get<Offers>(OFFERS_KEY, {});
    let fresh = false;
    let rarity: RarityModel | null = null;
    let grades: GradeModel | null = null;
    const shipOf = kind.scanner ? null : matcher(store, locale, t);
    const scored: { card: Element; index: number; metric: number | null }[] = [];
    for (const card of Array.from(doc.querySelectorAll(kind.card))) {
      card.setAttribute('data-fut-or', fingerprint(card, kind.rewards));
      card.classList.remove('fut-or-best');
      card.querySelector('.fut-or')?.remove();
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
      const est = extraOf(mults, s?.name ?? m?.name ?? '', s?.mode ?? m?.mode ?? '', whole.cost, waves, whole.rewards);
      const extraMsu = est ? est.extra * SHIP_RATE : 0;
      // What the done waves left on the card (ships at their build cost), for the lithium it costs now.
      const ready = m && shipOf ? fromWaves(m.rewards, m.cost, whole.cost, shipOf) : null;
      // The possible rewards cannot be valued (ships of a type not learned yet): the whole mission at the
      // MSU per lithium of what is ready.
      const seen = ready && whole.rewards.other.length && !est ? ready : null;
      // Still nothing (ships only, no budget, no wave done): what this type paid per lithium in your collected waves.
      const paid = !est && !seen && whole.rewards.other.length ? rates[multKey(data.name, data.mode)] : undefined;
      // Not even that: its value is unknown, «×?», not «×0», and it stays out of the grades.
      const blind = !!whole.cost && !est && !seen && !paid && !!whole.rewards.other.length && !msu(whole.rewards);
      const p = seen || paid
        ? profit(whole.cost, { ...noRewards(), metal: seen ? seen.whole : paid!.k * whole.cost * waveBonus(waves), lithium: whole.rewards.lithium }, perHour)
        : profit(whole.cost, { ...whole.rewards, metal: whole.rewards.metal + extraMsu }, perHour);
      const combat = isCombat(s ? s.type : m?.kind ?? '', win);
      // Compact, to read many cards at a glance: the value and what decides it on one line; on a mission its
      // possible rewards in small chips under it (a scanner card lists them itself, so they are not repeated).
      const box = h(doc, 'div', 'fut-or fut-or-compact');
      const top = h(doc, 'div', 'fut-or-top');
      const val = h(doc, 'div', 'fut-or-val');
      const facts = h(doc, 'div', 'fut-or-facts');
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
      grades ??= gradeModel(offers);
      const by = sortBy();
      const rar = rarity.of(data.name);
      const metric = rankMetric(by, p, whole.rewards, rar?.oneIn ?? null, s?.hours ?? 0);
      if (!whole.cost) val.append(h(doc, 'b', '', m && !msu(whole.rewards) ? '—' : fmt(p.msu)), h(doc, 'small', '', m && !msu(whole.rewards) ? t('orion.waitingShort') : t('orion.msuNoCost')));
      else if (p.free) {
        val.classList.add('free');
        val.append(h(doc, 'b', '', t('orion.freeWord')), h(doc, 'small', '', t('orion.freeHint')));
      } else if (blind) {
        val.append(h(doc, 'b', '', '×?'), h(doc, 'small', '', t('orion.unitX')));
        val.title = t('orion.blindHint');
      } else {
        val.append(h(doc, 'b', '', `×${ratio(p.index)}`));
        // Not past it: ships counted at their build cost or lithium given back can take a card above the resources' best.
        if (best && p.index <= best.x) {
          const mode = best.mode.length === 3 ? `, P${best.mode[1]}${best.mode[2]!.toUpperCase()}` : '';
          const hint = t('orion.maxHint', { v: ratio(best.x), name: best.name, mode, waves: MAX_WAVES, p: pct(p.index / best.x) });
          // How far from the best an anomaly can give, at a glance: a bar in the colour of its grade.
          const g = grades.of(p.index);
          const meter = h(doc, 'span', `fut-or-meter${g ? ` fut-or-g-${g.grade}` : ''}`);
          const fill = h(doc, 'i');
          fill.style.width = `${Math.max(2, Math.min(100, Math.round((p.index / best.x) * 100)))}%`;
          meter.append(fill);
          meter.setAttribute('role', 'img');
          meter.setAttribute('aria-label', hint);
          meter.title = hint;
          val.append(h(doc, 'small', '', t('orion.unitX')), meter);
        } else val.append(h(doc, 'small', '', t('orion.unitX')));
      }
      // The grade first: how this offer ranks among the latest seen on the scanner, by MSU per lithium; free is the best.
      // Still learning, no badge on each card: the lithium box says how far it is, once.
      const g = whole.cost && !blind ? (p.free ? { grade: 'S' as const, better: 0 } : grades.of(p.index)) : null;
      if (g) {
        const badge = h(doc, 'span', `fut-or-g fut-or-g-${g.grade}`, g.grade);
        badge.title = t('orion.gradeHint', { g: g.grade, p: pct(1 - g.better), n: groupInt(grades.n, locale) });
        top.append(badge);
      }
      // The other figures as badges, their value in bold: whole MSU, per hour of the mission, hours of production.
      const fact = (key: string, vars: Record<string, string>, cls = '', title = '') => {
        const x = rich(key, vars);
        if (cls) x.className = cls;
        if (title) x.title = title;
        facts.append(x);
      };
      // The other rewards' estimate, said where the figure it is part of is: the whole card's MSU.
      const extraNote = est ? t('orion.extraHint', { budget: fmt(est.budget), extra: fmt(est.extra), rate: SHIP_RATE * 100 }) : '';
      if (whole.cost && p.msu) {
        const projected = !!seen && !!m && whole.cost > m.cost;
        fact(projected ? 'orion.msuFromWaves' : m ? 'orion.msuWholeMission' : 'orion.msuWhole', { v: fmt(p.msu) }, 'fut-or-total',
          [projected ? t('orion.fromWavesHint', { now: fmt(seen!.now), cost: fmt(m!.cost) }) : '', est ? `${t('orion.extraShort', { v: fmt(extraMsu) })}. ${extraNote}` : ''].filter(Boolean).join('\n'));
      } else if (est) fact('orion.extraShort', { v: fmt(extraMsu) }, '', extraNote);
      // Per hour of the mission itself (the scanner card gives its length): the other way to choose, with the same weight.
      // A chip when it is the order picked; otherwise in the value's tooltip, one figure less to read.
      const perMission = s && s.hours > 0 && p.msu ? t('orion.perMissionHour', { v: fmt(p.msu / s.hours) }) : '';
      if (perMission && by === 'hour') fact('orion.perMissionHour', { v: fmt(p.msu / s!.hours) }, 'fut-or-hour fut-or-rank');
      // The figure the cards are ordered by, when it is not one already shown: what put this card here.
      if (by !== 'lithium' && by !== 'rarity' && by !== 'hour' && !p.free) {
        const kindName = t(`orion.kind.${by}`);
        // Ships, artifacts, experience come by the piece, not by the million: per 1M lithium, or they read «×0».
        const big = metric !== null && metric >= 1;
        fact(metric === null ? 'orion.rankNone' : big ? 'orion.rankPer' : 'orion.rankPerM', { v: metric === null ? '' : big ? `×${ratio(metric)}` : fmt(metric * 1e6), kind: kindName }, `fut-or-rank${metric === null ? ' none' : ''}`);
      }
      // On a mission the redemption's hours go with its lithium cost, in the row of the whole mission.
      const hoursWithCost = !!m && !!m.totalCost;
      if (whole.cost && !p.free && perHour > 0 && !hoursWithCost) fact('orion.redeemHours', { h: hoursText(p.hours) });
      if (!blind) val.title = `${paid ? `${t('orion.paidHint', { n: paid.n })}\n` : ''}${t('orion.rewards', { v: fmt(p.msu) })}${extraMsu ? ` (${t('orion.withExtra', { v: fmt(extraMsu) })})` : ''}${whole.rewards.lithium ? ` · ${t('orion.paidBack', { paid: fmt(whole.cost), back: fmt(whole.rewards.lithium) })}` : ''}${m ? ` · ${t('orion.wholeMission')}` : ''}${perMission && by !== 'hour' ? `\n${perMission}` : ''}`;
      top.append(val, facts);
      // How often the scanner offers this type (data/orion-rarity.ts), in the game's rarity colours, at the
      // end of the line; in bold when it is the order picked.
      const rank = by === 'rarity' ? ' fut-or-rank' : '';
      if (rar) {
        // Pips, not the odds: how rare it is reads at a glance; the level's word and the odds in the tooltip,
        // with a caution where few were counted (Nicola, 2026-12-11).
        const x = h(doc, 'span', `fut-or-rar fut-or-pips fut-or-rar-${rar.tier}${rank}`);
        const on = pipsOf(rar.tier);
        for (let i = 1; i <= RARITY_TIERS.length; i++) x.append(h(doc, 'i', i <= on ? 'on' : ''));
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
        top.append(x);
      } else if (rank) top.append(Object.assign(h(doc, 'span', 'fut-or-rar fut-or-rank none', t('orion.rarityUnknown')), { title: t('orion.rarityUnknownHint') }));
      box.append(top);
      if (m) {
        // A mission in two labelled rows under its value: the whole mission (what it was worth when scanned:
        // its possible rewards, their lithium cost and the production hours it takes), then what is waiting now.
        const grid = h(doc, 'div', 'fut-or-grid');
        const row = (label: string, body: HTMLElement) => grid.append(h(doc, 'span', 'fut-or-lbl', label), body);
        const chips = h(doc, 'div', 'fut-or-chips');
        chips.append(...rewardChips(m.possible));
        if (m.totalCost) {
          const cost = chip('fut-or-li neg', lithiumIcon(), `−${fmt(m.totalCost)}`, t('orion.redeemCost'));
          // The hours are the redemption net of the lithium it gives back (profit), as the tooltip says.
          if (!p.free && perHour > 0) {
            cost.append(h(doc, 'small', '', t('orion.prodHours', { h: hoursText(p.hours) })));
            cost.title = `${t('orion.redeemCost')}\n${t('orion.redeemHours', { h: hoursText(p.hours) })}`;
          }
          chips.append(cost);
        }
        // A completed mission has no details left (nothing expected, no total): no empty row.
        if (chips.childNodes.length) row(t('orion.rowWhole'), chips);
        const now = h(doc, 'div', 'fut-or-line fut-or-now');
        if (m.cost || msu(m.rewards) || m.rewards.lithium) {
          // Its value first, as on the line above; then what makes it up, the ships as the game's pictures.
          if (ready) now.append(h(doc, 'b', '', t('orion.nowMsu', { v: fmt(ready.now) })));
          if (m.cost) now.append(h(doc, 'span', 'fut-or-dim', t('orion.nowCost', { v: fmt(m.cost) })));
          // Every item in the row itself, so a long list wraps item after item under the label's first line.
          for (const k of ['metal', 'crystal', 'deuterium'] as const)
            if (m.rewards[k]) now.append(chip(`fut-or-${k[0]}`, svg(resIconSvg(k, 12)), fmt(m.rewards[k]), t(`msg.res.${k}`)));
          if (m.rewards.lithium) now.append(chip('fut-or-li', lithiumIcon(), `+${fmt(m.rewards.lithium)}`, t('orion.lithiumBack')));
          // Artifacts and experience as on the row above; only what has no kind and is no ship goes in the note.
          const kinds = REWARD_KINDS.filter((k) => m.rewards[k]?.max);
          for (const k of kinds) now.append(chip(`fut-or-${k}`, icon(doc, KIND_ICON[k], 12), spanText(m.rewards[k]!), t(`orion.kind.${k}`), t(`orion.kind.${k}`)));
          const loose = new Set(m.rewards.rest ?? (kinds.length ? [] : m.rewards.other));
          const rest: string[] = [];
          for (const text of m.rewards.other) {
            const ship = shipOf?.(text);
            if (!ship) {
              if (loose.has(text)) rest.push(text);
              continue;
            }
            const name = splitCount(text)?.[0] ?? text;
            const x = chip('fut-or-ship', shipIcon(doc, ship.id, name, 'fut-or-pic'), groupInt(ship.n, locale), name);
            now.append(x);
          }
          if (rest.length) now.append(chip('fut-or-note', null, rest.join(', '), t('orion.notCountedHint')));
        } else now.append(h(doc, 'span', 'fut-or-dim fut-or-wait', t('orion.waitingShort')));
        row(t('orion.rowNow'), now);
        box.append(grid);
        // A delivery: only cargo ships, at least the capacity of each incoming NPC fleet.
        if (!combat) {
          const waves = readMissionWaves(card).map((w, i) => ({ n: m.incoming + i, cap: w ? fleetCapacity(w.ships) : 0 })).filter((w) => w.cap > 0);
          if (waves.length) {
            const top = waves.reduce((a, b) => (b.cap > a.cap ? b : a));
            const ships = store.get<ShipsInfo>(SHIPS_INFO_KEY, {});
            const per = (id: number) => ships[String(id)]?.capacity || BASE_CARGO[id]!;
            const line = h(doc, 'div', 'fut-or-line');
            line.append(h(doc, 'i', 'fut-or-dot'), rich('orion.cargoNeed', { cap: fmt(top.cap), wave: top.n, lc: shipsFor(top.cap, per(203)).toLocaleString(locale), sc: shipsFor(top.cap, per(202)).toLocaleString(locale) }));
            line.title = `${t('orion.cargoHint')}\n${waves.map((w) => `${t('orion.waveN', { n: w.n })}: ${fmt(w.cap)}`).join('\n')}`;
            box.append(line);
          }
        }
      }
      // The launch plan, on scanner cards: the mission's length and waves are on the card.
      const plan = s && l ? launchPlan({ cost: s.cost, lithium: s.rewards.lithium, msu: p.msu }, s.hours, s.waves, l, records, s.coords, Date.now()) : null;
      if (plan && s) {
        const line = h(doc, 'div', `fut-or-line${plan.covered < plan.waves ? ' short' : ''}`);
        line.title = `${t('orion.planTitle', { h: hoursText(s.hours) })}${plan.due.length ? `\n  ${plan.due.map(recordText).join('\n  ')}` : ` ${t('orion.planNone')}`}${s.rewards.lithium ? `\n${t('orion.planOwnBack', { v: fmt(s.rewards.lithium) })}` : ''}`;
        const held = plan.reserved > 0 ? t('orion.held', { v: fmt(plan.reserved), n: plan.due.length }) : '';
        line.append(h(doc, 'i', 'fut-or-dot'));
        if (plan.covered >= plan.waves) line.append(rich('orion.planAll', { free: fmt(plan.free), held }));
        else {
          line.append(rich('orion.planSome', { held, covered: plan.covered, waves: plan.waves }));
          line.append(plan.wait === null ? h(doc, 'span', 'fut-or-dim', t(perHour > 0 ? 'orion.planNever' : 'orion.planNoProd', { waves: plan.waves })) : rich('orion.planWait', { waves: plan.waves, h: hoursText(plan.wait) }));
        }
        box.append(line);
      }
      const anchor = card.querySelector(kind.after);
      if (anchor) anchor.after(box);
      else card.append(box);
      scored.push({ card, index: p.index, metric });
    }
    if (fresh) store.set(OFFERS_KEY, offers);
    // Best first, within the list each card already sits in. Only the cards move: each keeps its own
    // buttons and the anomaly id inside them, so what a click does is unchanged.
    // The order the player picked (MSU per lithium unless changed); the gold frame follows it.
    scored.sort(byRank);
    for (const { card } of scored) card.parentElement?.append(card);
    const shown = scored.filter((x) => isShown(x.card));
    if (shown.length > 1 && shown[0]!.metric !== null) shown[0]!.card.querySelector('.fut-or')?.classList.add('fut-or-best');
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
    const all = Array.from(doc.querySelectorAll(MISSION_CARD)).map((c) => readMissionCard(c, words)).filter((m) => m.totalCost || msu(m.possible) || m.possible.other.length);
    // The missions switched off in the scanner's lithium list stay out of the gain and of the lithium spent too (issue 371).
    const ignored = loadIgnored();
    const read = all.filter((m) => !ignored[m.coords]);
    const off = all.length - read.length;
    if (!read.length) return null;
    const mults = store.get<Mults>(MULT_KEY, {});
    const shipOf = matcher(store, locale, t);
    const rates = paidRates(loadArch(), Date.now());
    const sum = missionsTotal(read.map((m) => {
      const est = extraOf(mults, m.name, m.mode, m.totalCost, m.total, m.possible);
      // Not learned: the whole mission at the MSU per lithium of what its done waves left (as on its card), else of
      // what its type paid in your collected waves.
      const seen = est ? null : fromWaves(m.rewards, m.cost, m.totalCost, shipOf);
      const paid = est || seen ? undefined : rates[multKey(m.name, m.mode)];
      const whole = seen ? seen.whole : paid ? paid.k * m.totalCost * waveBonus(m.total) : -1;
      return { rewards: m.possible, cost: m.totalCost, extra: m.possible.other.length ? (est ? est.extra * SHIP_RATE : whole >= 0 ? Math.max(0, whole - msu(m.possible)) : null) : 0 };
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
    const head = h(doc, 'div', 'fut-or-head');
    head.append(h(doc, 'b', '', t('orion.boxTitle')));
    const toPay = sorted.reduce((s, r) => s + (r.cost || 0) - (r.lithium || 0), 0);
    const free = scans?.free ?? freeLithium(l, sorted, Date.now());
    // Folded: the free lithium stays in sight, the one figure that says whether a scan or a launch fits.
    if (folded) head.append(h(doc, 'span', `fut-or-free${free < 0 ? ' neg' : ''}`, `${t('orion.kFree')} ${fmt(free)}`));
    // Production: per hour, until the conversion runs dry or the storage is full.
    if (l.perHour > 0) head.append(h(doc, 'span', '', `${t('orion.prod', { v: fmt(l.perHour) })}${Number.isFinite(l.stopsIn) ? ` · ${t('orion.stopsIn', { h: hoursText(l.stopsIn) })}` : ''}${Number.isFinite(l.cap) && l.now < l.cap ? ` · ${t('orion.fullIn', { h: hoursText((l.cap - l.now) / l.perHour) })}` : ''}`));
    else head.append(h(doc, 'span', 'warn', Number.isFinite(l.cap) && l.now >= l.cap ? t('orion.prodFull') : t('orion.prodStopped')));
    // On the right, together: the order and the eye, which never wraps onto a line of its own.
    const tools = h(doc, 'span', 'fut-or-tools');
    const fold = h(doc, 'button', 'fut-or-fold');
    fold.type = 'button';
    fold.title = t(folded ? 'orion.showData' : 'orion.hideData');
    fold.setAttribute('aria-label', t('orion.dataToggle'));
    fold.setAttribute('aria-pressed', String(folded));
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
    // One line in place of the tiles (Nicola, 2026-12-11): each figure in bold before its words, the free lithium
    // first, as the missions' summary under it; what each one means in its tooltip.
    const kline = h(doc, 'div', 'fut-or-kline');
    // Only the main figure ({v}) in bold; the others are plain words of the line.
    const k = (cls: string, key: string, vars: Record<string, string | number>, hint: string) => {
      const x = h(doc, 'span', `fut-or-k${cls ? ` ${cls}` : ''}`);
      t(key, { ...vars, v: '\u0000' }).split('\u0000').forEach((part, i) => {
        if (i) x.append(h(doc, 'b', '', String(vars.v)));
        if (part) x.append(part);
      });
      x.title = hint;
      kline.append(x);
      return x;
    };
    if (scans) k(scans.count ? '' : 'warn', 'orion.lnScans', { v: String(scans.count), cost: fmt(scans.cost) }, t('orion.kScans'));
    const freeK = k(`main ${free < 0 ? 'neg' : 'ok'}`, 'orion.lnFree', { v: fmt(free) }, `${t('orion.kFree')}: ${t('orion.kFreeSub')}`);
    const one = sorted.length === 1 ? 'One' : '';
    if (sorted.length) k('', `orion.lnHeld${one}`, { v: fmt(toPay), n: sorted.length }, `${t('orion.kHeld')}: ${t(`orion.kHeldSub${one}`, { n: sorted.length })}`);
    // Nothing held: what is in the storage is all free, said once.
    const stock = sorted.length || !Number.isFinite(l.cap) ? k('', Number.isFinite(l.cap) ? 'orion.lnBarCap' : 'orion.lnBar', { v: fmt(l.now), cap: Number.isFinite(l.cap) ? fmt(l.cap) : '' }, t('orion.kBar')) : freeK;
    // The grades are still learning: said here once, not on every card.
    const learnt = gradeModel(store.get<Offers>(OFFERS_KEY, {})).n;
    if (scanner && learnt < LEARN_GRADE) k('', 'orion.lnLearn', { v: `${learnt}/${LEARN_GRADE}` }, t('orion.gradeLearning', { n: learnt, of: LEARN_GRADE }));
    box.append(kline);
    // The storage at a glance: held for the anomalies under way, free, empty.
    if (Number.isFinite(l.cap) && l.cap > 0) {
      const bar = h(doc, 'div', 'fut-or-capbar');
      const seg = (cls: string, v: number) => {
        if (v <= 0) return;
        const i = h(doc, 'i', cls);
        i.style.width = `${Math.min(100, (v / l.cap) * 100)}%`;
        bar.append(i);
      };
      seg('held', Math.min(toPay, l.now));
      seg(free < 0 ? 'neg' : 'free', free < 0 ? Math.min(-free, l.cap) : free);
      bar.setAttribute('role', 'img');
      bar.setAttribute('aria-label', `${t('orion.kBar')}: ${fmt(l.now)} / ${fmt(l.cap)}`);
      bar.title = [`${t('orion.kFree')}: ${fmt(free)}`, sorted.length ? `${t('orion.kHeld')}: ${fmt(toPay)}` : '', `${t('orion.kBar')}: ${fmt(l.now)} / ${fmt(l.cap)}`].filter(Boolean).join('\n');
      // Beside the figure it draws, as the bar beside each card's value.
      stock.append(bar);
    }
    // The anomalies held back for, each with its own switch (ignored ones greyed, still listed): on the
    // scanner only, where the choice is made (Nicola, 2026-12-04); the missions tab lists them itself.
    const all = scanner ? Object.values(loadLedger()).sort((a, b) => a.endAt - b.endAt) : [];
    const ignored = loadIgnored();
    if (all.length) {
      const rows = h(doc, 'div', 'fut-or-rows');
      // Switch first: what the row is about (counted or not) reads before its figures. A row left out says so
      // in words, its lithium struck through: it is not held back.
      for (const r of all) {
        const off = !!ignored[r.coords];
        const row = h(doc, 'div', `fut-or-row${off ? ' off' : ''}`);
        const n = h(doc, 'span', 'n', r.name);
        n.append(h(doc, 'small', '', `[${r.coords}]`));
        if (off) n.append(h(doc, 'em', 'tag', t('orion.excluded')));
        const v = h(doc, 'span', `v${r.partial ? ' partial' : ''}`, fmt(r.cost));
        v.append(lithiumIcon());
        v.title = r.partial ? t('orion.partial') : `${t('orion.totalCost', { v: fmt(r.cost) })}${r.lithium ? ` · ${fmt(r.lithium)} ${t('orion.back')}` : ''}`;
        row.append(countSwitch(r.coords), n, v, h(doc, 'span', 'e', endsIn(r)));
        rows.append(row);
      }
      box.append(rows);
    }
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
  };

  const render = () => {
    placeSimButtons();
    syncMissions();
    commitDiscovered();
    const l = lithium();
    const records = live();
    rendered = KINDS.flatMap((k) => renderKind(k, l, records));
    renderBox(l, records);
  };

  /** Something changed for the cards since the last render: one new, gone, hidden, or its cost or rewards moved. */
  const outOfDate = () => {
    if (doc.querySelector(`${WAVE_SIM}:not([data-fut-sim])`)) return true;
    if (doc.querySelector('#orionMission:not([data-fut-or-synced]), .orionTabContentWrapper.anomalyMissions:not([data-fut-or-synced])')) return true;
    if ((doc.querySelector('#scannerResultHolder') || doc.querySelector('.orionTabContentWrapper.anomalyMissions')) && !doc.querySelector('.fut-or-box') && lithiumNow(doc) !== null) return true;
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
      if (!outOfDate()) return;
      // Not while the sort menu is open or in use: a redraw would close it under the pointer. On blur.
      if ((doc.activeElement as Element | null)?.closest?.('.fut-or-sort')) deferred = true;
      else redraw();
    });
  });
  redraw();
}
