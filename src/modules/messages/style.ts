/** Inbox summaries (global classes, all prefixed) and expedition journal (Shadow DOM). */
import { CHART_COLORS, GAME_MISSION_TONES, HIGHLIGHT_COLORS, OUTCOME_COLORS, PAGE_TOKENS, RARITY_COLORS, RES_COLORS, themed, tint, WINDOW_TOKENS_NO_LINES } from '../../core/sheet';

/**
 * Pills: tinted outline by default; a bigger find fills the pill (size 1 tinted, size 0 solid),
 * so the brighter the pill, the bigger the find.
 */

/** Figures in the board's display face (DESIGN.md, Printed Once Rule). */
const figure = (size: number, line: number) => `var(--fut-t-display-weight, 600) var(--fut-t-display-stretch, condensed) ${size}px/${line}px ${themed('display')}`;

const outcomeCss = [
  ...Object.entries(OUTCOME_COLORS).map(([k, c]) => `.fut-out-${k} { --tone: ${c}; }`),
  // Transport, deploy, recycling, Orion: the mission's colour, the same as in the fleet movements.
  ...Object.entries(GAME_MISSION_TONES).map(([k, c]) => `.fut-out-mission-${k} { --tone: ${c}; }`),
  '.fut-out-return { --tone: var(--mute); }',
].join('\n');

/*
 * One grammar for every report and for today's recap, in the game's own type (Verdana) with
 * tabular figures: [pill] [what it holds] [value in MSU, right-aligned] [actions].
 */
export const MESSAGES_CSS = `
/* Window tokens (core/sheet.ts) for every surface this sheet styles. */
.fut-msg, .fut-fresh, #fut-spypanel, .fut-msg-pillcell, .fut-fresh-timer, .fut-fresh-head, .fut-fresh-count, .fut-rar-chip, .fut-fresh-close, .fut-fresh-body, .fut-fresh-ships, .fut-fresh-ship, .fut-msg-b, .msg, .fut-pill { ${WINDOW_TOKENS_NO_LINES} }
/* One set of tokens for the summaries, the "just read" panel and the spy table. Text tokens keep
   at least 4.5:1 on every background they sit on; --faint is for decoration only (ticks, tracks). */
.fut-msg, .fut-fresh, #fut-spypanel, .msg.fut-carded, .msg.fut-cr, .detail_msg {
  ${PAGE_TOKENS} --faint: #4E5B6A; --line: var(--line-strong);
  --link: #6F9FC8; --ship: ${OUTCOME_COLORS.ship};
  --loot: #F0A35A; --name: #E8D27A; --on-accent: #CFF5FC; --attack: #FF9B8A; --attack-line: #C0533F; --sim: #8FB6D8; --chip: ${themed('chip')};
}
.fut-msg { box-sizing: border-box; text-align: left; font: 11px/16px Verdana, Arial, Helvetica, sans-serif; color: var(--txt); font-variant-numeric: tabular-nums; }
.fut-msg-pillcell { display: flex; min-width: 0; }
/* "Just read": what the reports read a moment ago brought, above the reports, gone after a countdown. */
.fut-fresh { box-sizing: border-box; margin: 0 0 10px; padding: 0 16px 10px; border-radius: 0; overflow: hidden;
  background: var(--bg); font: 11px/1.35 Verdana, Arial, sans-serif; color: var(--txt); font-variant-numeric: tabular-nums; }
.fut-fresh-timer { height: 3px; margin: 0 -16px 8px; background: #1A2530; }
.fut-fresh-timer i { display: block; height: 100%; background: #F5A623; transform-origin: left center; animation: fut-fresh-countdown linear forwards; }
.fut-fresh:hover .fut-fresh-timer i, .fut-fresh:focus-within .fut-fresh-timer i { animation-play-state: paused; }
@keyframes fut-fresh-countdown { from { transform: scaleX(1); } to { transform: scaleX(0); } }
.fut-fresh-head { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 10px; margin-bottom: 8px; }
.fut-fresh-head > b { font-size: 12px; color: var(--hi); }
.fut-fresh-count { color: var(--mute); }
/* Big and huge finds: a word in the rarity's colour, as the value on their cards (no box). */
.fut-rar-chip { color: var(--rar); font-weight: 700; white-space: nowrap; }
.fut-fresh-close { margin-left: auto; display: inline-flex; align-items: center; justify-content: center; width: 24px; height: 24px; padding: 0; border: 0; border-radius: 50%; background: none; color: var(--mute); cursor: pointer; }
.fut-fresh-close:hover, .fut-fresh-close:focus-visible { color: var(--hi); background: ${tint('tile', 14)}; outline: none; }
.fut-fresh-close:focus-visible { outline: 2px solid var(--accent); }
.fut-r-art { --dot: ${OUTCOME_COLORS.artefact}; }
/* The net on the left, what came in beside it, as on the report cards. */
.fut-fresh-body { display: grid; grid-template-columns: 96px minmax(0, 1fr); align-items: start; gap: 4px 14px; }
.fut-fresh-val { display: flex; flex-wrap: wrap; align-items: baseline; gap: 0 4px; align-self: stretch; padding-right: 14px; box-shadow: inset -1px 0 0 ${tint('tile', 14)}; }
.fut-fresh-val b { font: ${figure(22, 26)}; color: var(--hi); }
.fut-fresh-val.fut-neg b { color: var(--neg); }
.fut-fresh-val b.fut-dash { color: var(--mute); }
.fut-fresh-val small { font-size: 11px; color: var(--mute); }
.fut-fresh-main { display: flex; flex-direction: column; gap: 6px; min-width: 0; }
.fut-fresh-figs, .fut-fresh-outs { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 18px; }
.fut-fresh .fut-r { gap: 5px; font: ${figure(15, 20)}; color: var(--dot); }
.fut-fresh .fut-r .fut-res-ico, .fut-fresh .fut-r svg { flex: none; color: var(--dot); }
.fut-fresh .fut-r.fut-lf { color: ${OUTCOME_COLORS.lifeform}; }
.fut-fresh-out { --tone: var(--muted); display: inline-flex; align-items: center; gap: 5px; color: color-mix(in srgb, var(--tone) 85%, ${themed('glare')}); font: ${figure(15, 20)}; }
.fut-fresh-out .fut-out-ico { color: var(--tone); }
.fut-fresh-ships { display: flex; flex-wrap: wrap; gap: 4px 18px; }
.fut-fresh-ship { display: inline-flex; align-items: center; gap: 5px; white-space: nowrap; color: var(--ship); font: ${figure(15, 20)}; }
.fut-fresh-ship .fut-msg-icon { width: 22px; height: 22px; border-radius: calc(3px * var(--fut-t-round, 1)); }
.fut-fresh-ship.fut-neg { color: var(--neg); }
/* The report as one of Future's cards: the game's box in Future's colours, its sender line (always the
   fleet command) hidden, its text folded; under its title the outcome, the tiles, the value on the right,
   and a row of actions. CSS on the game's nodes only: nothing of the report is removed. */
.msg.fut-carded { margin: 0 0 8px !important; border: 1px solid ${tint('tile', 16)} !important; border-radius: calc(6px * var(--fut-t-round, 1)) !important; background: #0E141C !important; box-shadow: none !important; }
.msg.fut-carded .msgHead, .msg.fut-carded .msgFilteredHeaderRow, .msg.fut-carded message-footer, .msg.fut-carded .msg_actions { background: none !important; border: 0 !important; box-shadow: none !important; }
.msg.fut-carded .underTitle, .msg.fut-carded .msgHead > br { display: none !important; }
.msg.fut-carded .msgHead { min-height: 0 !important; align-items: center; }
.msg.fut-carded .msgHeadItem { min-height: 0 !important; height: auto !important; }
.msg.fut-carded .msgTitle, .msg.fut-carded .msgTitle .middlemark { color: var(--hi) !important; font-weight: 700; }
.msg.fut-carded .msgTitle a { color: var(--link) !important; }
.msg.fut-carded .msgDate { color: var(--mute) !important; }
/* Future's API button replaces the game's (whose tooltip only shows the key to select), only where Future drew one:
   a recycling report has none of its own, and the game's stayed hidden (Nicola, 2026-12-09). There a click on the
   game's button copies the key all the same (copyApiOnClick). */
.msg:is(.fut-carded, .fut-cr):has(.fut-api) gradient-button:has(> .msgApiKeyBtn), .detail_msg:has(.fut-detail-acts) gradient-button:has(> .msgApiKeyBtn) { display: none !important; }
/* The game's footer with nothing in it (transport, return, recycling without a key): no empty row. */
.msg:is(.fut-carded, .fut-cr) message-footer:not(:has(message-footer-actions > *)):not(:has(> :not(message-footer-actions))) { display: none !important; }
.msg:is(.fut-carded, .fut-cr) message-footer { display: flex !important; flex-wrap: wrap; align-items: center; gap: 6px; box-sizing: border-box !important; width: auto !important; }
.fut-msg.fut-msg-b { display: grid; grid-template-columns: 96px minmax(0, 1fr) auto; align-items: start; gap: 4px 14px; margin: 2px 0 8px; padding: 0 12px; background: none; cursor: default; }
/* The balance first (Nicola, alternative C): the value in a column on the left, what the report holds beside it. */
.fut-msg-b > .fut-msg-val { grid-row: 1 / span 2; grid-column: 1; }
.fut-msg-b > .fut-msg-pillcell, .fut-msg-b > .fut-msg-body { grid-column: 2; }
/* Future's buttons, when the report has no footer row of the game's to join: beside the content, not on a row of their own. */
.fut-msg-b > .fut-msg-acts { grid-column: 3; grid-row: 2; align-self: end; }
.fut-msg-b .fut-msg-pillcell:empty, .fut-msg-b .fut-msg-body:empty { display: none; }
/* Outcome: a coloured word, what happened beside it in grey. */
.fut-pill { --tone: var(--muted); display: inline-flex; align-items: baseline; flex-wrap: wrap; gap: 2px 8px; min-width: 0; color: color-mix(in srgb, var(--tone) 85%, ${themed('glare')}); font-size: 12px; font-weight: 700; }
.fut-pill::before { content: ""; align-self: center; width: 7px; height: 7px; border-radius: 50%; background: var(--tone); }
/* Expeditions: a drawn symbol per outcome instead of the dot. */
.fut-pill.fut-pill-ico::before { content: none; }
.fut-pill .fut-out-ico { flex: none; align-self: center; color: var(--tone); }
.fut-say { font-size: 11px; font-weight: 400; color: var(--mute); }
/* Tiles: symbol and amount, the name under them (data-l). */
/* Figures printed on the card, not boxed: symbol and amount (the name is in the tooltip). */
.fut-msg-b .fut-r, .fut-msg-b .fut-u, .fut-msg-b .fut-note { display: inline-flex; align-items: center; gap: 5px; min-width: 0; padding: 0; font: ${figure(15, 20)}; font-variant-numeric: tabular-nums; white-space: nowrap; }
.fut-msg-b .fut-r { color: var(--dot); }
.fut-msg-b .fut-u { color: var(--ship); }
.fut-msg-b .fut-r.fut-neg, .fut-msg-b .fut-u.fut-neg, .fut-msg-b .fut-note.fut-neg { color: var(--neg); }
.fut-msg-b .fut-note.fut-foe { color: var(--loot); }
.fut-msg-b .fut-note.fut-muted { color: var(--mute); font: 400 12px/20px ${themed('body')}; }
.fut-msg-b .fut-r .fut-res-ico { width: 16px; height: 16px; }
.fut-msg-b .fut-msg-icon { width: 22px; height: 22px; border-radius: calc(3px * var(--fut-t-round, 1)); }
.fut-msg-b .fut-route { flex-basis: 100%; }
/* One line (counter-espionage): no value, the line takes the whole card. */
.fut-msg-b.fut-msg-one { grid-template-columns: minmax(0, 1fr) auto; }
.fut-msg-b.fut-msg-one > .fut-msg-val { display: none; }
.fut-msg-b.fut-msg-one > .fut-msg-pillcell { grid-column: 1; }
/* A combat, under the game's report: a row per thing (losses, loot, debris), resource by resource. */
.fut-cr-row { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 18px; flex-basis: 100%; }
.fut-cr-name { min-width: 70px; color: var(--mute); }
.fut-msg-b .fut-msg-val b.fut-zero { color: var(--mute); }
.fut-cr-foe { flex-basis: 100%; color: var(--mute); }
/* The player's share of a raid or harvest done with others (ACS): only that part counts in the journal. */
.fut-share { display: inline-flex; align-items: center; gap: 6px; flex-basis: 100%; color: var(--mute); font: 11px Verdana, Arial, sans-serif; cursor: default; }
.fut-share input.fut-share-in { width: 48px !important; min-width: 48px; height: 24px !important; box-sizing: border-box !important; margin: 0 !important; padding: 0 8px !important;
  border: 1px solid var(--line, ${themed('line-strong')}); border-radius: calc(4px * var(--fut-t-round, 1)); background: ${tint('shade', 35)}; color: var(--txt, ${themed('on-band')});
  font: 700 12px/22px Verdana, Arial, sans-serif !important; font-variant-numeric: tabular-nums; text-align: right; text-indent: 0; letter-spacing: 0; }
.fut-share input:focus-visible { outline: 2px solid ${themed('accent')}; outline-offset: 1px; }
.fut-share.on { color: var(--txt, ${themed('on-band')}); }
.fut-share.on input { border-color: ${themed('accent')}; }
.fut-share-v { color: ${themed('accent')}; font-weight: 700; }
@media (pointer: coarse) { .fut-share input.fut-share-in { font-size: 16px !important; line-height: 28px !important; height: 30px !important; width: 60px !important; } }
.fut-msg-val .fut-cr-with { color: var(--mute); }
.msg.fut-cr > .fut-msg { margin: 8px 0 4px; }
.fut-msg.fut-msg-one { margin: 2px 0 6px; }
.fut-msg-one .fut-say { color: var(--txt); font-weight: 700; }
.fut-msg-b .fut-msg-val { justify-self: stretch; align-self: stretch; flex-flow: row wrap; align-items: baseline; align-content: flex-start; justify-content: flex-start; gap: 0 4px; min-width: 0; padding-right: 14px; box-shadow: inset -1px 0 0 ${tint('tile', 14)}; white-space: normal; }
.fut-msg-b > .fut-depl { grid-column: 3; grid-row: 1; justify-self: end; align-self: center; margin: 0; padding: 0; }
.fut-msg-b .fut-msg-val b, .fut-msg-b .fut-dash { font: ${figure(22, 26)}; }
.fut-msg-b .fut-dash { color: var(--mute); }
.fut-msg-b .fut-msg-val small { font-size: 11px; line-height: 14px; }
.fut-msg-b .fut-msg-val .fut-cr-with { flex-basis: 100%; margin-top: 2px; }
/* Expedition size as game rarity: big (rare, blue) and huge (epic, purple) tint the whole card. */
${RARITY_COLORS.map((c, i) => `.fut-rar-${i}, .fut-msgrar-${i} { --rar: ${c}; }`).join(' ')}
.fut-msg[class*="fut-rar-"] .fut-msg-val b { color: var(--rar); }
/* A printed top edge in the rarity's colour (DESIGN.md, Printed Edge Rule), the value in it too. */
.msg.fut-msgrar { box-shadow: inset 0 3px 0 var(--rar) !important; }
.msg.fut-msgrar .msgContent, .msg.fut-msgrar .messageContentWrapper { background: transparent !important; box-shadow: none !important; }
${outcomeCss}
.fut-msg-body { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 18px; min-width: 0; }
.fut-r { display: inline-flex; align-items: center; gap: 4px; white-space: nowrap; }
.fut-r .fut-res-ico { flex: none; color: var(--dot); }
.fut-r-m { --dot: ${RES_COLORS.metal}; } .fut-r-c { --dot: ${RES_COLORS.crystal}; } .fut-r-d { --dot: ${RES_COLORS.deuterium}; } .fut-r-f { --dot: ${RES_COLORS.food}; } .fut-r-dm { --dot: ${RES_COLORS.darkMatter}; }
.fut-u { display: inline-flex; align-items: center; gap: 4px; white-space: nowrap; }
.fut-msg-icon { width: 18px; height: 18px; border-radius: 50%; object-fit: cover; flex: none; }
.fut-msg-icon-none { display: inline-flex; align-items: center; justify-content: center; width: 18px; height: 18px; border-radius: 50%; background: var(--chip); font-size: 10px; color: var(--mute); }
.fut-note { white-space: nowrap; color: var(--txt); }
.fut-msg .fut-muted { color: var(--mute); } .fut-msg .fut-warn { color: var(--warn); } .fut-msg .fut-neg { color: var(--neg); }
.fut-msg .fut-item { color: ${OUTCOME_COLORS.item}; } .fut-msg .fut-lf { color: ${OUTCOME_COLORS.lifeform}; } .fut-msg .fut-art { color: ${OUTCOME_COLORS.artefact}; }
.fut-route { display: inline-flex; flex-wrap: wrap; align-items: center; gap: 0 6px; flex-basis: 100%; color: var(--txt); }
.fut-place { display: inline-flex; align-items: center; gap: 3px; white-space: nowrap; }
.fut-msg .fut-coords { color: var(--link); text-decoration: none; }
.fut-msg a.fut-coords:hover, .fut-msg a.fut-coords:focus-visible { color: var(--hi); }
.fut-arrow { flex: none; color: var(--mute); }
.fut-msg-moon { color: var(--mute); }
.fut-depl { display: inline-flex; gap: 2px; margin-left: auto; padding: 2px 0; }
.fut-depl i { width: 4px; height: 10px; border-radius: calc(1px * var(--fut-t-round, 1)); background: #26323F; }
.fut-depl i.on { background: var(--mute); }
.fut-msg-val { justify-self: end; display: flex; align-items: baseline; gap: 4px; white-space: nowrap; }
.fut-msg-val b { font-size: 13px; color: var(--hi); }
.fut-msg-val b.fut-neg { color: var(--neg); }
.fut-msg-val b.fut-dm { color: ${RES_COLORS.darkMatter}; }
.fut-msg-val small { font-size: 11px; color: var(--mute); }
.fut-dash { color: var(--dim); }
/* Actions: Future's buttons, in the game's footer row when the report has one in view. */
.fut-msg-acts { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; }
.fut-msg-acts:empty { display: none; }
.fut-msg-acts .fut-msg-more { margin-left: auto; }
.detail_msg message-footer:has(.fut-detail-acts) { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; }
/* Future's secondary button: an outline (core/sheet .act.ghost); the fold is the quietest of them. */
.fut-msg-link { display: inline-flex; align-items: center; gap: 5px; height: 30px; box-sizing: border-box; padding: 0 10px; border-radius: calc(4px * var(--fut-t-round, 1)); border: 1px solid var(--line, ${themed('line-strong')});
  background: none; color: var(--txt, #D2DAE4) !important; font: 700 11px Verdana, Arial, sans-serif; text-decoration: none !important; white-space: nowrap; cursor: pointer;
  transition: transform 140ms cubic-bezier(0.23, 1, 0.32, 1); }
.fut-msg-link:active { transform: scale(0.97); }
.fut-msg-link.fut-msg-more { border-color: transparent; color: var(--mute, ${themed('muted')}) !important; }
.fut-msg-link svg { transition: transform 120ms ease-out; }
@media (prefers-reduced-motion: reduce) { .fut-msg-link, .fut-msg-link svg { transition: none; } .fut-msg-link:active { transform: none; } }
.fut-msg-link:focus-visible { outline: 2px solid ${themed('accent')}; outline-offset: 1px; }
.fut-msg-link svg { flex: none; color: ${themed('link')}; }
.fut-msg-link.fut-api-ok { border-color: #4FD1A0; color: #4FD1A0 !important; }
.fut-msg-link.fut-api-ok svg { color: currentColor; }
.fut-msg-more[aria-expanded="true"] svg { transform: rotate(180deg); }
@media (hover: hover) and (pointer: fine) { .fut-msg-link:hover { border-color: ${themed('line-hover')}; color: var(--hi, ${themed('glare')}) !important; } }
/* A narrow report (phone, zoomed page): a narrower value column, each combat row's name on its own line. */
.msg.fut-carded, .msg.fut-cr { container-type: inline-size; }
@container (max-width: 460px) {
  .fut-msg.fut-msg-b { grid-template-columns: 80px minmax(0, 1fr); gap: 4px 10px; padding: 0 8px; }
  .fut-msg-b > .fut-msg-acts { grid-column: 1 / -1; grid-row: auto; }
  .fut-msg-b .fut-msg-val { padding-right: 10px; }
  .fut-msg-b .fut-msg-val b, .fut-msg-b .fut-dash { font-size: 19px; line-height: 24px; }
  .fut-cr-name { flex-basis: 100%; }
  .fut-msg-b > .fut-depl { grid-column: 2; }
  .fut-msg-b:has(> .fut-depl) > .fut-msg-pillcell { padding-right: 22px; }
}
.msg.fut-msg-folded .msgContent, .msg.fut-msg-folded .msg_content, .msg.fut-msg-folded > .content-box { display: none !important; }

/* Spy table, above the Espionage reports: one compact line per target, as OGLight lays it out. */
#fut-spypanel { margin: 0 0 8px; padding: 6px 8px 8px; border-radius: calc(4px * var(--fut-t-round, 1)); background: ${themed('page-fill')};
  outline: ${themed('zone-outline')}; outline-offset: -1px; box-shadow: ${themed('zone-shadow')}; font: 11px/1.35 Verdana, Arial, sans-serif; color: var(--txt);
  font-variant-numeric: tabular-nums; }
#fut-spypanel button { font: inherit; cursor: pointer; }
#fut-spypanel button:focus-visible, #fut-spypanel a:focus-visible { outline: 2px solid var(--accent); outline-offset: 1px; }
.fut-sp-head { display: flex; align-items: center; gap: 6px; }
#fut-spypanel .fut-sp-title { display: flex; align-items: baseline; gap: 8px; flex: 1 1 auto; min-width: 0; box-sizing: border-box; min-height: 26px; padding: 3px 6px;
  border: 0; border-radius: calc(4px * var(--fut-t-round, 1)); background: none; color: var(--hi); text-align: left; }
#fut-spypanel .fut-sp-title:hover { background: ${tint('tile', 8)}; }
.fut-sp-title b { font-size: 13px; white-space: nowrap; font-family: ${themed('page-heading')}; text-transform: ${themed('display-case')}; letter-spacing: ${themed('display-tracking')}; text-shadow: ${themed('heading-glow')}; }
.fut-sp-title span { color: var(--mute); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.fut-sp-chev { align-self: center; flex: none; color: var(--mute); transition: transform 120ms ease-out; }
.fut-sp-title[aria-expanded="false"] .fut-sp-chev { transform: rotate(-90deg); }
@media (prefers-reduced-motion: reduce) { .fut-sp-chev { transition: none; } }
#fut-spypanel .fut-sp-chip { flex: none; height: 22px; padding: 0 9px; border: 1px solid var(--line); border-radius: calc(11px * var(--fut-t-round, 1)); background: none; color: var(--mute); white-space: nowrap; }
#fut-spypanel .fut-sp-help { flex: none; display: inline-flex; padding: 4px; color: var(--mute); cursor: help; }
#fut-spypanel .fut-sp-help:hover, #fut-spypanel .fut-sp-help:focus-visible { color: var(--hi); }
#fut-spypanel .fut-sp-help:focus-visible { outline: 2px solid var(--accent); outline-offset: 1px; border-radius: calc(4px * var(--fut-t-round, 1)); }
@media (hover: hover) and (pointer: fine) { #fut-spypanel .fut-sp-chip:hover { color: var(--hi); border-color: var(--link); } }
#fut-spypanel .fut-sp-chip[aria-pressed="true"] { background: ${tint('signal', 14)}; border-color: var(--accent); color: var(--on-accent); }
.fut-sp-table { margin-top: 6px; }
.fut-sp-row { display: grid; column-gap: 6px; align-items: center; min-height: 22px; padding: 0 6px; border-radius: calc(3px * var(--fut-t-round, 1)); }
.fut-sp-c { min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.fut-sp-c.fut-sp-r { text-align: right; justify-self: stretch; }
.fut-sp-c.fut-sp-n { color: var(--dim); text-align: right; }
.fut-sp-list { display: flex; flex-direction: column; gap: 1px; }
.fut-sp-list .fut-sp-row { background: ${tint('tile', 5)}; }
.fut-sp-list .fut-sp-row:hover { background: ${tint('tile', 11)}; }
.fut-sp-cols { min-height: 24px; }
.fut-sp-cols .fut-sp-c { display: flex; overflow: visible; }
.fut-sp-cols .fut-sp-c.fut-sp-r { justify-content: flex-end; }
.fut-sp-cols .fut-sp-c[draggable="true"] { cursor: grab; }
.fut-sp-cols .fut-sp-c.drag { opacity: .45; }
.fut-sp-cols .fut-sp-c.over { box-shadow: inset 2px 0 0 var(--accent); }
#fut-spypanel .fut-sp-h { display: inline-flex; align-items: center; gap: 3px; min-height: 22px; padding: 0 2px; border: 0; background: none; color: var(--mute);
  font-size: 11px; text-transform: uppercase; letter-spacing: .03em; white-space: nowrap; }
#fut-spypanel button.fut-sp-h { cursor: inherit; }
@media (hover: hover) and (pointer: fine) { #fut-spypanel button.fut-sp-h:hover { color: var(--hi); } }
#fut-spypanel .fut-sp-h.sortBy { color: var(--on-accent); }
[aria-sort="ascending"] > .fut-sp-h .fut-sp-sort { transform: rotate(180deg); }
.fut-sp-who { display: flex; align-items: center; gap: 4px; }
/* Name, then the status chips on one clipped line: a chip that does not fit wraps out of sight, the name
   keeps its room (only a name longer than the whole cell is cut, its tooltip lists the chips too). */
.fut-sp-wholine { display: flex; flex-wrap: wrap; align-items: center; align-content: flex-start; column-gap: 4px; row-gap: 10px; flex: 0 1 auto; min-width: 0; height: 18px; overflow: hidden; }
#fut-spypanel a.fut-sp-name { flex: 0 1 auto; min-width: 0; max-width: 100%; line-height: 18px; color: var(--name); font-weight: 700; text-decoration: none; overflow: hidden; text-overflow: ellipsis; }
#fut-spypanel a.fut-sp-name:hover, #fut-spypanel a.fut-sp-name:focus-visible { color: var(--hi); text-decoration: underline; }
#fut-spypanel .fut-sp-who .fut-mk-flag { flex: none; min-width: 18px; min-height: 18px; margin-left: auto; }
.fut-sp-st { flex: none; padding: 0 5px; border-radius: calc(8px * var(--fut-t-round, 1)); background: var(--chip); font-size: 11px; line-height: 15px; color: var(--txt); }
.fut-sp-st.st-inactive, .fut-sp-st.st-longinactive { color: var(--ok); }
.fut-sp-st.st-vacation { color: #7FB8FF; }
.fut-sp-st.st-shared { color: #D2B8FF; background: color-mix(in srgb, ${RARITY_COLORS[0]} 16%, transparent); }
.fut-sp-st.st-noob, .fut-sp-st.st-strong, .fut-sp-st.st-honorableTarget { color: var(--warn); }
#fut-spypanel a.fut-sp-coords { display: inline-flex; align-items: center; gap: 5px; color: var(--link); text-decoration: none; }
@media (hover: hover) and (pointer: fine) { #fut-spypanel a.fut-sp-coords:hover { color: var(--hi); } }
.fut-sp-kind { flex: none; color: var(--mute); }
.fut-sp-c.fut-sp-loot { color: var(--loot); font-weight: 700; }
/* A value past a threshold of the settings: the cell tinted in the chosen colour, a bar under it, bright text. */
.fut-sp-c.fut-sp-hl { padding: 0 4px; border-radius: calc(3px * var(--fut-t-round, 1)); line-height: 18px; font-weight: 700; color: var(--hi);
  background: color-mix(in srgb, var(--hl) 26%, transparent); box-shadow: inset 0 -2px 0 var(--hl); }
${Object.entries(HIGHLIGHT_COLORS).map(([k, c]) => `.fut-sp-hl.hl-${k} { --hl: ${c}; }`).join(' ')}
#fut-spypanel .fresh { color: var(--ok); } #fut-spypanel .warm { color: var(--warn); } #fut-spypanel .old, #fut-spypanel .bad { color: var(--neg); }
#fut-spypanel .zero { color: var(--dim); }
.fut-sp-acts { display: flex; align-items: center; justify-content: flex-end; gap: 2px; overflow: visible; }
#fut-spypanel .fut-sp-ib { flex: none; width: 24px; height: 24px; padding: 0; display: inline-flex; align-items: center; justify-content: center;
  border: 1px solid transparent; border-radius: calc(4px * var(--fut-t-round, 1)); background: ${tint('tile', 10)}; color: var(--mute); }
#fut-spypanel .fut-sp-ib:hover { color: var(--hi); border-color: var(--line); background: ${tint('tile', 20)}; }
#fut-spypanel .fut-sp-more[aria-expanded="true"] { color: var(--accent); border-color: var(--accent); }
#fut-spypanel .fut-sp-attack { color: var(--attack); }
@media (hover: hover) and (pointer: fine) { #fut-spypanel .fut-sp-attack:hover { color: var(--hi); border-color: var(--attack-line); background: rgba(192, 83, 63, 0.3); } }
/* An own attack in flight there (event list): the sword filled while it goes, outlined while it flies home;
   the row carries a red edge so the targets being hit stand out in a long table. */
#fut-spypanel .fut-sp-attack { position: relative; }
#fut-spypanel .fut-sp-attack.going { background: var(--attack-line); border-color: var(--attack); color: #FFF4F1; }
@media (hover: hover) and (pointer: fine) { #fut-spypanel .fut-sp-attack.going:hover { background: #D8644E; } }
#fut-spypanel .fut-sp-attack.back { border-color: var(--attack-line); }
#fut-spypanel .fut-sp-raidn { position: absolute; right: -4px; top: -4px; min-width: 13px; padding: 0 2px; border-radius: calc(7px * var(--fut-t-round, 1)); box-sizing: border-box;
  background: #FFF4F1; color: #5A1408; font: 700 10px/13px Verdana, Arial, sans-serif; text-align: center; }
.fut-sp-list .fut-sp-row.raid-going { box-shadow: inset 3px 0 0 var(--attack-line); }
.fut-sp-list .fut-sp-row.raid-back { box-shadow: inset 3px 0 0 rgba(192, 83, 63, 0.45); }
/* A report superseded by a newer one of the same target: still listed, dimmed (its actions stay clear). */
.fut-sp-list .fut-sp-row.old > .fut-sp-c:not(:last-child) { opacity: 0.55; }
#fut-spypanel .fut-sp-sim { color: var(--sim); }
#fut-spypanel .fut-sp-ptre { color: var(--sim); }
#fut-spypanel .fut-sp-ptre { transition: transform 160ms cubic-bezier(0.23, 1, 0.32, 1); }
#fut-spypanel .fut-sp-ptre:active { transform: scale(0.97); }
#fut-spypanel .fut-sp-ptre.ok { color: var(--ok); }
#fut-spypanel .fut-sp-ptre.bad { color: var(--neg); border-color: rgba(240, 122, 110, 0.5); }
#fut-spypanel .fut-sp-ptre[aria-busy="true"] { opacity: 0.5; cursor: progress; }
@media (hover: hover) and (pointer: fine) { #fut-spypanel .fut-sp-del:hover { color: var(--neg); border-color: rgba(240, 122, 110, 0.5); background: rgba(240, 122, 110, 0.14); } }
.fut-sp-waves { padding: 6px 8px 8px 34px; background: ${tint('signal', 5)}; border-radius: 0 0 calc(3px * var(--fut-t-round, 1)) calc(3px * var(--fut-t-round, 1)); }
.fut-sp-wgrid { display: grid; grid-template-columns: 120px repeat(6, minmax(0, 1fr)); align-items: center; column-gap: 6px; row-gap: 0; max-width: 560px; }
.fut-sp-wgrid > * { min-height: 24px; line-height: 24px; text-align: right; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.fut-sp-wgrid .k { display: flex; align-items: center; gap: 5px; color: var(--mute); text-align: left; }
.fut-sp-wgrid .k .fut-msg-icon { flex: none; width: 16px; height: 16px; }
.fut-sp-wgrid .h { color: var(--dim); font-size: 11px; }
.fut-sp-wgrid b { color: var(--loot); }
.fut-sp-wgrid .cnt { color: var(--txt); }
#fut-spypanel .fut-sp-wgrid a.cnt { justify-self: stretch; box-sizing: border-box; min-width: 28px; padding: 0 5px; border-radius: calc(3px * var(--fut-t-round, 1)); color: var(--link); text-decoration: none; }
#fut-spypanel .fut-sp-wgrid a.cnt:hover, #fut-spypanel .fut-sp-wgrid a.cnt:focus-visible { color: var(--hi); background: rgba(111, 159, 200, 0.18); }
.fut-sp-wres { display: flex; flex-wrap: wrap; gap: 4px 14px; margin-top: 6px; padding-top: 5px; border-top: 1px solid ${tint('tile', 12)}; color: var(--txt); }
.fut-sp-wres .k { width: 120px; color: var(--mute); }
.fut-sp-wres .when { margin-left: auto; color: var(--mute); font-variant-numeric: tabular-nums; }
.fut-sp-wres .from { color: var(--mute); }
.fut-sp-foot { min-height: 24px; color: var(--mute); }
.fut-sp-foot .fut-sp-c.fut-sp-r { color: var(--loot); font-weight: 700; }
.fut-sp-note { max-width: 62ch; margin: 8px 4px 0; text-wrap: pretty; color: var(--mute); font-size: 11px; line-height: 1.5; }
/* Fingers: taller rows on phones and touch screens. */
@media (max-width: 640px), (pointer: coarse) {
  .fut-sp-row { min-height: 28px; }
  .fut-sp-wgrid > * { min-height: 32px; line-height: 32px; }
  #fut-spypanel .fut-sp-who .fut-mk-flag { min-width: 24px; min-height: 24px; }
  #fut-spypanel .fut-sp-h { min-height: 32px; }
  #fut-spypanel .fut-sp-chip { height: 32px; padding: 0 12px; border-radius: calc(16px * var(--fut-t-round, 1)); }
}
@media (max-width: 640px) {
  .fut-sp-head { flex-wrap: wrap; }
  .fut-sp-table { overflow-x: auto; }
  .fut-sp-row { min-width: 560px; }
}
`;

export const JOURNAL_CSS = `
:host { --panel-w: 860px; }
.kpi .value { font-size: 18px; font-family: var(--mono); }
.bar { display: flex; height: 12px; border-radius: calc(6px * var(--fut-t-round, 1)); overflow: hidden; background: var(--surface); gap: 2px; }
.bar span { display: block; height: 100%; min-width: 2px; }
.legend { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 4px 12px; margin-top: 8px; font-size: 12px; }
.legend div { display: flex; align-items: center; gap: 6px; }
.dot { width: 9px; height: 9px; border-radius: 50%; flex: none; }
.legend .n { margin-left: auto; font-family: var(--mono); font-variant-numeric: tabular-nums; color: var(--text-2); }
.legend .pct { color: var(--muted); font-size: 11px; min-width: 38px; text-align: right; }
table { width: 100%; border-collapse: collapse; font-size: 12px; }
th { text-align: right; color: var(--muted); font-weight: 400; padding: 3px 6px; border-bottom: 1px solid var(--line); white-space: nowrap; }
th:first-child, td:first-child { text-align: left; }
td { text-align: right; padding: 3px 6px; border-bottom: 1px solid var(--line-soft); font-family: var(--mono); font-variant-numeric: tabular-nums; white-space: nowrap; }
td:first-child { font-family: var(--body); color: var(--text-2); }
.scroll { overflow-x: auto; }
.sizes { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 10px; }
${RARITY_COLORS.map((c, i) => `.rar-${i} { --rar: ${c}; }`).join(' ')}
/* Ships found: compact, many per row; the count matters more than the picture. */
.ships { display: grid; grid-template-columns: repeat(auto-fill, minmax(118px, 1fr)); gap: 4px 10px; }
.ship { display: flex; align-items: center; gap: 6px; padding: 1px 0; min-width: 0; }
.ship-img { width: 24px; height: 24px; flex: none; border-radius: 50%; object-fit: cover; background: var(--line-soft); }
.ship-img-none { display: flex; align-items: center; justify-content: center; color: var(--muted); font-size: 10px; }
.ship-info { display: flex; flex-direction: column; min-width: 0; line-height: 1.2; }
.ship-info b { font-size: 12px; font-variant-numeric: tabular-nums; }
.ship-name { color: var(--muted); font-size: 11px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
h4.lost { margin: 10px 0 6px; color: var(--bad); }
.foot { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; justify-content: space-between; }
.opt { position: relative; min-height: 24px; display: flex; gap: 6px; align-items: center; color: var(--text-2); font-size: 12px; cursor: pointer; }
.acts { display: flex; gap: 6px; }
@container (max-width: 560px) { .kpi .value { font-size: 15px; } }
/* Expeditions as a statement: net gain first, where it came from, then the columns. */
.gi { display: inline-flex; flex: none; }
.hero { display: flex; flex-direction: column; gap: 12px; padding: 16px 18px; }
.hero-top { display: flex; flex-wrap: wrap; align-items: flex-end; gap: 8px 28px; }
.hero-net { display: flex; flex-direction: column; gap: 4px; }
.hero-k { color: var(--muted); font-size: 12px; }
.hero-v { font: 700 36px/1 var(--mono); color: var(--text); letter-spacing: -0.5px; }
.hero-v.neg { color: var(--bad); }
.hero-v small { margin-left: 6px; font: 400 14px var(--body); color: var(--muted); letter-spacing: 0; }
.hero-sub { margin: 0 0 3px; color: var(--muted); font-size: 12px; }
.hero-sub b { color: var(--text-2); font: 400 12px var(--mono); }
.hero-sub b.neg { color: var(--bad); }
/* Total, then its two parts: resources and fleet. */
.hero-top { align-items: flex-start; }
.hero-part { display: flex; flex-direction: column; gap: 4px; padding-left: 20px; border-left: 1px solid var(--line); }
/* The unit goes under the figure when the column is too narrow for both (phone), never over the next one. */
.hero-pv { display: flex; flex-wrap: wrap; align-items: baseline; column-gap: 5px; min-width: 0; font: 700 24px/1.2 var(--mono); color: var(--text); }
.hero-pv.neg { color: var(--bad); }
.hero-pv small { font: 400 12px var(--body); color: var(--muted); }
.hero-note { color: var(--muted); font-size: 11px; }
.hero-note b { color: var(--text-2); font: 400 11px var(--mono); }
.hero-note b.neg { color: var(--bad); }
.mix { display: flex; gap: 2px; height: 12px; border-radius: calc(3px * var(--fut-t-round, 1)); overflow: hidden; }
.mix i { display: block; height: 100%; min-width: 3px; }
.mix-keys { display: flex; flex-wrap: wrap; gap: 6px 20px; font-size: 12px; }
.mix-key { display: inline-flex; align-items: center; gap: 6px; color: var(--text-2); }
.mix-key b { font: 700 12px var(--mono); color: var(--text); }
.mix-key.m .gi { color: var(--m); } .mix-key.c .gi { color: var(--c); } .mix-key.d .gi { color: var(--d); } .mix-key.dm .gi { color: var(--dm); } .mix-key.sh .gi { color: ${OUTCOME_COLORS.ship}; }
.card-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-bottom: 8px; }
.card-head h3 { margin: 0; }
/* The columns: one per hour or day, stacked by where the value came from; a click shows its detail. */
.chart { display: grid; grid-template-columns: repeat(var(--n), minmax(0, 1fr)); gap: 8px; align-items: stretch; height: 190px; }
.chart.dense { gap: 3px; height: 160px; }
.col { display: flex; flex-direction: column; align-items: stretch; gap: 4px; min-width: 0; padding: 0; border: 0; background: none; cursor: pointer; font: inherit; color: inherit; }
.col .tot { min-height: 15px; text-align: center; font: 700 11px var(--mono); color: var(--text); white-space: nowrap; overflow: hidden; }
.col .area { flex: 1; display: flex; align-items: flex-end; min-height: 0; border-bottom: 1px solid var(--line); }
.col .stack { display: flex; flex-direction: column-reverse; width: 100%; min-height: 0; border-radius: calc(3px * var(--fut-t-round, 1)) calc(3px * var(--fut-t-round, 1)) 0 0; overflow: hidden; }
.col .stack i { display: block; flex: none; }
.col.empty .area { border-bottom-color: var(--line-soft); }
.col .lbl { min-height: 14px; text-align: center; color: var(--muted); font-size: 11px; white-space: nowrap; overflow: hidden; }
/* Thirty days on a phone: a column is narrower than «28». Only every fifth day has a label, so it may
   overhang its neighbours, centred on its own column. */
.col .lbl { display: flex; justify-content: center; min-width: 0; overflow: visible; }
@media (hover: hover) and (pointer: fine) { .col:hover .stack { filter: brightness(1.15); } }
.col:hover .lbl, .col:focus-visible .lbl { color: var(--text); }
.col:focus-visible { outline: 1px solid var(--accent); outline-offset: 2px; border-radius: calc(3px * var(--fut-t-round, 1)); }
.col.on .stack { box-shadow: 0 0 0 2px var(--accent); }
.chart.signed .area { flex: var(--up) 1 0; border-bottom-color: var(--muted); }
.col .loss { flex: var(--down) 1 0; display: flex; align-items: flex-start; min-height: 0; margin-top: -4px; }
.col .loss i { display: block; width: 100%; background: ${CHART_COLORS.down}; border-radius: 0 0 calc(3px * var(--fut-t-round, 1)) calc(3px * var(--fut-t-round, 1)); }
.col.on .loss i { box-shadow: 0 0 0 2px var(--accent); }
.col .tot.neg { color: var(--bad); }
.chart-legend { display: flex; align-items: center; gap: 5px; margin: 8px 0 0; color: var(--muted); font-size: 11px; }
.chart-legend i { display: inline-block; width: 10px; height: 10px; border-radius: calc(2px * var(--fut-t-round, 1)); }
.col.on .lbl { color: var(--accent); font-weight: 700; }
.two { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 10px; }
.outs { display: grid; grid-template-columns: max-content minmax(40px, 1fr) auto 48px; align-items: center; gap: 5px 10px; font-size: 12px; }
/* Raid targets: the coordinates open the galaxy there. */
.outs a.o-l { color: var(--link); text-decoration: none; font-variant-numeric: tabular-nums; }
@media (hover: hover) and (pointer: fine) { .outs a.o-l:hover { color: var(--text); text-decoration: underline; } }
.outs.raids { grid-template-columns: max-content minmax(40px, 1fr) auto auto; }
.outs.raids .o-p { white-space: nowrap; }
.outs .track { height: 8px; border-radius: calc(2px * var(--fut-t-round, 1)); background: var(--line-soft); overflow: hidden; }
.outs .track i { display: block; height: 100%; border-radius: calc(2px * var(--fut-t-round, 1)); }
.outs .o-n { text-align: right; font-family: var(--mono); color: var(--text); }
.outs .o-p { text-align: right; font-family: var(--mono); color: var(--muted); font-size: 11px; }
.sizes .sz { color: var(--rar); font-size: 12px; } .sizes .sz b { font-family: var(--mono); }
/* The share beside each rarity: muted, as the outcomes' percentages above it. */
.sizes .sz-p { margin-left: 6px; font-family: var(--mono); font-size: 11px; color: var(--muted); }
.sizes { gap: 16px; padding-top: 10px; border-top: 1px solid var(--line-soft); }
th .gi { vertical-align: -2px; }
th .gi:has(svg) { color: var(--muted); }
td.hi { color: var(--text); }
/* Expeditions in depth: the rarity columns in their colours, each count with its share of the row under it. */
/* In depth: two tables with the same columns (the name, then common, rare, epic and the total). Each outcome is a
   block with a line above it; what it splits into hangs from it on a tree line, smaller; the total closes the table. */
.deep table.rt { table-layout: fixed; }
.deep .rt th { color: var(--text-2); padding: 0 6px 6px; border-bottom: 1px solid var(--line-strong); }
.deep .rt th[class*="rar-"] { color: var(--rar); font-weight: 500; }
.deep .rt th:first-child { width: 34%; }
.deep .rt td { padding: 7px 6px; font-size: 13px; color: var(--text); }
.deep .rt td:first-child { font-weight: 500; color: var(--text); white-space: normal; overflow-wrap: anywhere; }
.deep .rt td b { font-weight: 500; }
.deep .rt td small { display: inline-block; min-width: 48px; text-align: right; font-size: 11px; color: var(--label); }
.deep .rt td.nil, .deep .rt tr.sub td.nil { color: var(--faint); }
/* A missing count: the dash stands where the count would, left of the share. */
.deep .rt td.nil.pc { padding-right: 54px; }
.deep .rt td .gi { vertical-align: -2px; }
.deep .gi.r-metal { color: var(--m); } .deep .gi.r-crystal { color: var(--c); } .deep .gi.r-deuterium { color: var(--d); } .deep .gi.r-darkMatter { color: var(--dm); }
.deep .rt td.hi { font-weight: 500; }
.deep .rt tbody { border-top: 1px solid var(--line-strong); }
.deep .rt tbody td { border-bottom: 0; }
.deep .rt tr.sub td { padding-top: 3px; padding-bottom: 3px; font-size: 12px; color: var(--text-2); }
.deep .rt tr.sub td:first-child { position: relative; padding-left: 30px; font-weight: 400; color: var(--text-2); }
.deep .rt tr.sub td:first-child::before { content: ""; position: absolute; left: 12px; top: 0; bottom: 0; border-left: 1px solid var(--line-hover); }
.deep .rt tr.sub td:first-child::after { content: ""; position: absolute; left: 12px; top: 50%; width: 10px; border-top: 1px solid var(--line-hover); }
.deep .rt tr.sub:last-child td { padding-bottom: 8px; }
/* The last one has 5px more below it, so its middle sits 2.5px above the cell's. */
.deep .rt tr.sub:last-child td:first-child::before { bottom: calc(50% + 2.5px); }
.deep .rt tr.sub:last-child td:first-child::after { top: calc(50% - 2.5px); }
.deep .rt tbody.sum { border-top: 2px solid var(--line-hover); }
.deep .rt tr.sum td { padding: 9px 6px; font-size: 14px; font-weight: 600; background: color-mix(in srgb, var(--text) 5%, transparent); }
.deep .rt tr.sum td b { font-weight: 600; }
.deep .rt > tr td { border-bottom: 1px solid var(--line-soft); }
/* Narrow: the share goes under its count, the name column a little narrower. */
@container (max-width: 640px) {
  .deep .rt th:first-child { width: 30%; }
  .deep .rt td small { display: block; min-width: 0; }
  .deep .rt td.nil.pc { padding-right: 6px; }
  .deep .rt tr.sub td:first-child { padding-left: 20px; }
  .deep .rt tr.sub td:first-child::before, .deep .rt tr.sub td:first-child::after { left: 6px; }
  .deep .rt tr.sub td:first-child::after { width: 8px; }
}
.deep-note { margin: 12px 0 0; font-size: 11px; color: var(--muted); }
/* Totale tab: the net, then its sources in equal columns, each figure on the same baseline. */
.total-top { display: grid; grid-template-columns: minmax(150px, 1fr) minmax(0, calc(var(--n) * 130px)); align-items: end; gap: 12px 28px; }
.total-parts { display: grid; grid-template-columns: repeat(var(--n), minmax(0, 1fr)); }
.total-parts .hero-part { padding: 0 12px 0 16px; }
.total-parts .hero-part.apart .hero-pv { color: var(--text-2); }
.total-hero .hero-v small, .total-hero .hero-pv small { font: 400 12px var(--body); }
/* By resource: one tile each, the figure large enough to read at a glance. */
.res-tiles { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 2px; }
.res-tile { display: flex; flex-direction: column; gap: 4px; padding: 8px 12px 9px; background: var(--surface); box-shadow: inset 0 2px 0 var(--rc); }
.res-tile.m { --rc: var(--m); } .res-tile.c { --rc: var(--c); } .res-tile.d { --rc: var(--d); }
.rt-k { display: inline-flex; align-items: center; gap: 6px; color: var(--label); font-size: 12px; }
.rt-k .gi { color: var(--rc); }
.res-tile b { font: var(--fut-t-display-weight, 600) var(--fut-t-display-stretch, condensed) 22px/1 var(--display); color: var(--text); font-variant-numeric: tabular-nums; }
.res-tile b.neg { color: var(--bad); }
table.totals td { font: var(--fut-t-display-stretch, condensed) 13px var(--display); font-variant-numeric: tabular-nums; }
table.totals td:first-child { font: 12px var(--body); }
table.totals td.art { color: var(--text-2); }
@container (max-width: 640px) { .total-top { grid-template-columns: 1fr; } .total-parts .hero-part:first-child { padding-left: 0; border-left: 0; } .res-tile b { font-size: 18px; } }
/* Totale tab: the sum of each column as the last line, set apart by a rule. */
table.totals tr.sum td { border-top: 1px solid var(--line); border-bottom: 0; font-weight: 700; color: var(--text); }
table.totals tr.sum td.neg, .mix-key b.neg { color: var(--bad); }
tr.on td { background: color-mix(in srgb, var(--accent) 10%, transparent); }
td.spark-cell { width: 90px; }
.spark { display: block; height: 7px; border-radius: calc(2px * var(--fut-t-round, 1)); background: var(--accent); opacity: 0.55; }
/* Narrow: the net and its parts in two columns. A part that wrapped kept its rule and indent on the left and
   sat off the left edge: in the first column it has neither. */
@container (max-width: 640px) {
  .hero-top { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 14px 0; }
  .hero-top > .hero-part { padding-left: 16px; }
  .hero-top > :nth-child(odd) { padding-left: 0; border-left: 0; }
}
@container (max-width: 640px) { .chart:not(.dense) .lbl { font-size: 10px; } .two { grid-template-columns: 1fr; } .hero-v { font-size: 28px; } .chart:not(.dense) .tot { font-size: 11px; } }

/* The «API» button right after a click copied the key: a green ring for a moment. */
.fut-api-copied { box-shadow: 0 0 0 2px #38C56E !important; border-radius: calc(4px * var(--fut-t-round, 1)); }
`;

