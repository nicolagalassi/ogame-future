/**
 * Styles for the decorated planet list, written against the real game markup
 * (#planetbarcomponent > #rechts > #cutty > #myPlanets > #planetList > .smallplanet).
 * The game positions everything absolutely with its own rules, so ours use two ids
 * plus !important on layout properties to win reliably.
 */
import { SUMMARY_CSS } from './summary';
import { RES_COLORS, STATE_COLORS, themed, tint, WINDOW_TOKENS } from '../../core/sheet';
/** Width of the side-by-side menu (tolerated OGLight uses 208px; ours is a bit wider for larger text). */
export const MENU_WIDTH = 225;
/** Native width of the planet column (#rechts) in OGame 13. */
export const NATIVE_WIDTH = 137;

const L = '#planetbarcomponent #planetList.fut-menu';
/** Moon tile: 16px picture with the data age under it, then the three figures ("12,3G" fits). */
const MOON_W = 54;

/** The summary's own sheet: the settings window draws it too, as a preview. */
export const TOTALS_CSS = `
/* Totals: a table, resource by resource: in stock now, made in a day. Numbers in one bright colour, right-aligned. */
.fut-totals {
  box-sizing: border-box; margin-top: 4px; padding: 0 0 4px; border-radius: calc(6px * var(--fut-t-round, 1)); background: ${themed('panel-fill')}; overflow: hidden;
  font: 12px/1.3 var(--body); font-variant-numeric: tabular-nums;
}
${SUMMARY_CSS}
.fut-totals.fut-totals-top { margin: 0 0 4px; }
/* The account's purse, as on the player's board: column heads on the board-blue band, one field per line,
   figures in the board's condensed face, resources as tokens, the total on the band. */
.fut-totals .fut-trow { display: grid; grid-template-columns: minmax(0, 1fr) 58px 62px; align-items: center; gap: 6px; min-height: 22px; padding: 2px 8px; }
.fut-totals .fut-trow + .fut-trow { margin-top: 2px; }
.fut-totals .fut-tname { display: flex; align-items: center; gap: 7px; min-width: 0; white-space: nowrap; overflow: hidden; }
.fut-totals .fut-trow.fut-m .fut-tname, .fut-totals .fut-trow.fut-c .fut-tname, .fut-totals .fut-trow.fut-d .fut-tname { color: var(--res); }
.fut-totals .fut-tico { flex: none; display: inline-flex; width: 13px; justify-content: center; }
.fut-totals .fut-tlabel { min-width: 0; overflow: hidden; text-overflow: ellipsis; color: var(--text-2); }
.fut-totals .fut-tnum { text-align: right; white-space: nowrap; color: var(--text); font: var(--fut-t-display-weight, 600) var(--fut-t-display-stretch, condensed) 14px var(--display); }
.fut-totals .fut-tnum:last-child { color: var(--label); font: 400 var(--fut-t-display-stretch, condensed) 13px var(--display); }
.fut-totals .fut-fleetrow .fut-tname { color: var(--old); }
/* One size on the row (11px), inherited: set on name and label too it shrank three times over (9px). */
.fut-totals .fut-flyrow { font-size: 11px; }
.fut-totals .fut-flyrow, .fut-totals .fut-flyrow .fut-tname, .fut-totals .fut-flyrow .fut-tlabel { color: var(--muted); }
.fut-totals .fut-flyrow .fut-tnum { color: var(--text-2); font-size: 13px; }
/* The total: printed on the band, like the board's score line. */
.fut-totals .fut-msu { margin: 4px 0 2px; padding-top: 4px; padding-bottom: 4px; background: var(--band-2); }
.fut-totals .fut-msu .fut-tname, .fut-totals .fut-msu .fut-tlabel { color: var(--text); font-weight: 600; }
.fut-totals .fut-msu .fut-tico { color: var(--on-band); }
.fut-totals .fut-msu .fut-tnum { font-size: 15px; }
.fut-totals .fut-msu .fut-tnum:last-child { color: var(--text); font: var(--fut-t-display-weight, 600) var(--fut-t-display-stretch, condensed) 13px var(--display); }

`;

/** The planet's card: the settings window draws it too, as a preview. */
export const CARD_CSS = `
/* Future's planet card (card.ts): a popover on the board's terms. Head on the band, fields on --surface
   with 2px seams of --raised, figures in the board face; only the card itself lifts (popover shadow).
   Opens left of the row, never over the moon or the banner. */
.fut-pcard { position: fixed; z-index: 100000; width: 288px; box-sizing: border-box; display: flex; flex-direction: column; gap: 2px;
  max-height: calc((100vh - 8px) / var(--fut-zoom, 1)); overflow: hidden auto; border-radius: calc(6px * var(--fut-t-round, 1)); background: var(--raised); box-shadow: 0 10px 30px ${tint('shade', 60)};
  color: var(--text-2); font: 12px/1.35 var(--body); text-align: left;
  animation: fut-pc-in 140ms var(--ease-out); transform-origin: right center; }
@keyframes fut-pc-in { from { opacity: 0; transform: translateX(4px) scale(0.98); } }
@keyframes fut-pc-fade { from { opacity: 0; } }
.fut-pcard.fut-pc-instant { animation: none; }
@media (prefers-reduced-motion: reduce) { .fut-pcard { animation-name: fut-pc-fade; } .fut-pcard.fut-pc-instant { animation: none; } }
.fut-pcard a { color: var(--link); text-decoration: none; }
.fut-pcard a:hover, .fut-pcard a:focus-visible { color: var(--text); text-decoration: underline; outline: none; }
.fut-pc-head { display: flex; gap: 10px; align-items: flex-start; padding: 8px 10px; background: var(--band); }
.fut-pc-pic { flex: none; width: 44px; height: 44px; border-radius: 50%; object-fit: cover; }
.fut-pcard-moon .fut-pc-pic { width: 30px; height: 30px; margin: 4px 7px; }
.fut-pc-who { display: flex; flex-direction: column; min-width: 0; }
.fut-pc-who b { font: var(--fut-t-display-weight, 600) 15px/18px var(--display); color: var(--text); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.fut-pc-co { font: 400 12px/15px var(--display); font-variant-numeric: tabular-nums; color: var(--on-band); }
.fut-pc-fact { font-size: 11px; line-height: 15px; color: var(--label); }
.fut-pcard a.fut-pc-lf { color: var(--q-lfbuilding); }
.fut-pc-sec { padding: 6px 10px 7px; background: var(--surface); }
.fut-pc-h { display: block; margin-bottom: 3px; font: var(--fut-t-display-weight, 600) 11px/14px var(--display); letter-spacing: 0.04em; text-transform: uppercase; color: var(--label); }
.fut-pcard a.fut-pc-h { color: var(--label); }
.fut-pcard a.fut-pc-h::after { content: " ›"; }
.fut-pc-act { margin: 0; padding: 0; list-style: none; }
.fut-pc-act li { padding: 1px 0; color: var(--text-2); }
.fut-pc-act li.fut-pc-bad { color: var(--bad); font-weight: 600; }
.fut-pc-act li.fut-pc-warn { color: var(--warn); }
.fut-pc-mines { display: flex; gap: 14px; font: var(--fut-t-display-weight, 600) 16px/20px var(--display); font-variant-numeric: tabular-nums; }
.fut-pc-mines span { display: inline-flex; align-items: center; gap: 4px; }
.fut-pc-metal { color: var(--m); } .fut-pc-crystal { color: var(--c); } .fut-pc-deuterium { color: var(--d); }
.fut-pc-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 1px 12px; margin-top: 2px; }
.fut-pc-lv { display: flex; gap: 6px; justify-content: space-between; min-width: 0; font-size: 11px; line-height: 15px; }
.fut-pc-lv .n { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--label); }
.fut-pc-lv b { font: var(--fut-t-display-weight, 600) 12px/15px var(--display); font-variant-numeric: tabular-nums; color: var(--text); }
.fut-pc-links { display: grid; grid-template-columns: repeat(3, 1fr); gap: 2px; }
.fut-pcard a.fut-pc-a { display: block; padding: 5px 4px; background: var(--surface); text-align: center; font-size: 11px; line-height: 14px;
  overflow: hidden; text-overflow: ellipsis; white-space: nowrap; transition: background-color 120ms var(--ease-out), transform 120ms var(--ease-out); }
.fut-pcard a.fut-pc-a:active { transform: scale(0.97); }
.fut-pcard a.fut-pc-a:last-child:nth-child(3n+1) { grid-column: 1 / -1; }
.fut-pcard a.fut-pc-a:last-child:nth-child(3n+2) { grid-column: span 2; }
.fut-pcard a.fut-pc-a:hover, .fut-pcard a.fut-pc-a:focus-visible { background: var(--hover); text-decoration: none; box-shadow: inset 0 -2px 0 var(--accent); }
`;

export const PLANET_MENU_CSS = `
/* Window tokens (core/sheet.ts) for every surface this sheet styles. */
#planetbarcomponent, .fut-totals, .fut-plan-tip, .fut-pcard { ${WINDOW_TOKENS} }
#planetbarcomponent.fut-wide #rechts,
#planetbarcomponent.fut-wide #cutty,
#planetbarcomponent.fut-wide #myPlanets { width: calc(${MENU_WIDTH}px * var(--fut-zoom, 1)) !important; }
/* The player's size for the menu (settings): everything in it, and its cards, larger by the same measure. */
#planetbarcomponent #planetList.fut-menu, #planetbarcomponent .fut-toolbar, #planetbarcomponent .fut-totals, .fut-plan-tip, .fut-pcard { zoom: var(--fut-zoom, 1); }

/* GRAY AREA: requires ToolDev approval before publishing — see AGENTS.md §1.7 / §3 (the larger sizes too).
   The wider menu would sit under the skyscraper banner, so the banner is shifted right
   by exactly the extra width, on every window, as tolerated OGLight does (150px on every
   screen, docs/OGLIGHT-RULES.md rule 16). The banner is never hidden, resized, faded or
   covered; on a narrow window it may start past the edge, reached by scrolling. A menu the player made larger
   moves it by that much more. */
body.fut-banner-shift #bannerskyscrapercomponent { margin-left: calc(${MENU_WIDTH}px * var(--fut-zoom, 1) - ${NATIVE_WIDTH - 8}px) !important; }

/* Phones lay the page out at 980px and the banner reaches past it; the game paints its background on
   body only, so Chrome on Android leaves that overflow white. A dark root, as OGLight does (html,body). */
html { background-color: #030408 !important; }

/* The colony counter makes room for Future's toolbar, as OGLight does (#countColonies hidden);
   the count shows in the toolbar's last line (.fut-colonies) and in the settings panel. */
body.fut-on #planetbarcomponent #countColonies { display: none !important; }

${L} { width: 100% !important; display: flex !important; flex-direction: column; gap: 2px; padding: 0 !important; background: none !important; }
${L} .smallplanet.fut-row {
  position: relative !important; display: flex !important; flex-direction: row; align-items: stretch;
  width: 100% !important; height: var(--fut-row-h, 40px) !important; min-height: 0 !important; margin: 0 !important; padding: 0 !important;
  border: 1px solid ${themed('row-line')}; border-radius: calc(7px * var(--fut-t-round, 1)); background: ${themed('row-fill')} !important; box-shadow: ${themed('row-shadow')}; overflow: hidden; box-sizing: border-box;
}
/* No frame on the row you are on: only the body you are on (planet or moon) is marked (Nicola, 2026-12-08: a frame on the
   row went round the planet too when the moon was selected, two frames in one colour, and the eye lost which one counted). */

/* Planet: small skin behind name and coords, resources in a column on the right. */
${L} a.planetlink {
  position: relative !important; display: flex !important; align-items: center; gap: 3px;
  left: auto !important; top: auto !important; flex: 1; min-width: 0; width: auto !important; height: 100% !important;
  padding: 0 4px 0 28px !important; margin: 0 !important; box-sizing: border-box; overflow: hidden !important;
  background: none !important; text-decoration: none !important;
}
${L} a.planetlink .planetBarSpaceObjectContainer {
  position: absolute !important; left: -6px !important; top: calc(50% - 20px) !important;
  width: 40px !important; height: 40px !important; margin: 0 !important; opacity: 0.85;
}
${L} .planetBarSpaceObjectHighlightContainer { display: none !important; }
${L} a.planetlink img.planetPic { position: static !important; width: 40px !important; height: 40px !important; margin: 0 !important; }
${L} .fut-name {
  position: relative; flex: 1; min-width: 0; display: flex; flex-direction: column;
  text-shadow: 0 1px 2px ${themed('shade')}, 0 0 4px ${themed('shade')}, 0 0 6px ${themed('shade')};
}
${L} .fut-name .planet-name,
${L} .fut-name .planet-koords {
  position: static !important; display: block !important; margin: 0 !important; padding: 0 !important;
  width: auto !important; max-width: none !important; height: auto !important; line-height: 1.15 !important;
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis; text-align: left !important; background: none !important;
}
/* Name, coordinates and fleet in the board's face, like the figures: one row, one font. */
/* Name and coordinates: two lines, larger. The fleet line shows in the coordinates' place on hover
   (pointer devices), or as a third line on touch screens (below). */
${L} .fut-name .planet-name { font: var(--fut-t-display-weight, 600) 14px/16px var(--display) !important; color: var(--text) !important; }
${L} .fut-name .planet-koords { font: 400 12px/14px var(--display) !important; font-variant-numeric: tabular-nums; color: var(--text-2) !important; }

/* Resources: one per line (metal, crystal, deuterium), in the board's condensed figures (DESIGN.md). */
${L} .fut-res {
  position: relative; flex-shrink: 0; width: 42px; display: flex; flex-direction: column; justify-content: center;
  gap: 0; font: var(--fut-t-display-weight, 600) var(--fut-t-display-stretch, condensed) 12px/12px var(--display); font-variant-numeric: tabular-nums; text-align: right;
}
${L} .fut-cell { display: block; padding: 0 2px; border-radius: calc(2px * var(--fut-t-round, 1)); white-space: nowrap; overflow: hidden; }
/* Storage fill painted behind the number (planets only): no extra space needed. */
${L} .fut-cell.fut-has-fill {
  background: linear-gradient(90deg, color-mix(in srgb, currentColor 15%, transparent) var(--fut-fill),
    ${tint('glare', 4)} var(--fut-fill)) !important;
}
${L} .fut-m { color: ${RES_COLORS.metal}; }
${L} .fut-c { color: ${RES_COLORS.crystal}; }
${L} .fut-d { color: ${RES_COLORS.deuterium}; }
${L} .fut-full { color: var(--warn) !important; font-weight: 700; }
${L} .fut-missing { color: var(--muted); }
/* Fleet: what the ships are worth (planet, then moon), a third line under name and coordinates. */
${L} .fut-fleet { display: none; align-items: center; gap: 5px; min-width: 0; font: 400 12px/14px var(--display); font-variant-numeric: tabular-nums; color: #F2A3A3; white-space: nowrap; overflow: hidden; }
/* With a mouse: hovering a planet lays a veil over the whole planet, fading in from its picture on the left,
   with the fleet symbol and value on the right. Hovering the moon shows the moon's fleet on the same veil,
   over the planet, with the moon mark: on the narrow moon tile the hand cursor covered it. The veil lets the
   pointer through (the link, its click and the game's card stay); the age badge and the queue dots stay on
   top of it. Keyboard focus does the same. Touch screens keep the third line (below). */
${L} .fut-fleet-peek { display: none; }
/* The moon's veil leaves its tile to the left: the tile must not clip it (the row still does, at the planet's edge). */
${L} a.moonlink { overflow: visible !important; }
@media (hover: hover) and (pointer: fine) {
  /* The body under the pointer: a clear step lighter than both the row (raised) and the moon tile (line). */
  ${L} a.planetlink:hover, ${L} a.moonlink:hover { background: var(--line-strong) !important; }
  ${L} a.planetlink:hover .fut-peek-planet, ${L} a.moonlink:hover .fut-peek-moon { display: flex; }
  /* Under the veil the planet's figures step aside, so only the fleet value reads. */
  ${L} a.planetlink:hover:has(.fut-peek-planet) .fut-res, ${L} .fut-row:has(a.moonlink:hover .fut-peek-moon) a.planetlink .fut-res { visibility: hidden; }
}
${L} a.planetlink:focus-visible .fut-peek-planet, ${L} a.moonlink:focus-visible .fut-peek-moon { display: flex; }
${L} a.planetlink:focus-visible:has(.fut-peek-planet) .fut-res, ${L} .fut-row:has(a.moonlink:focus-visible .fut-peek-moon) a.planetlink .fut-res { visibility: hidden; }
${L} .fut-fleet-peek {
  position: absolute; inset: 0; z-index: 1; align-items: center; justify-content: flex-end; padding: 0 6px 0 0;
  background: linear-gradient(90deg, ${tint('veil', 15)} 0%, ${tint('veil', 78)} 38%, ${tint('veil', 94)} 70%);
  pointer-events: none; animation: fut-peek-in 140ms ease-out;
}
${L} .fut-peek-v { display: inline-flex; align-items: center; gap: 5px; font: var(--fut-t-display-weight, 600) 15px/1 var(--display); font-variant-numeric: tabular-nums;
  color: #F2A3A3; white-space: nowrap; text-shadow: 0 1px 2px ${themed('shade')}; }
${L} .fut-peek-moonmark { display: inline-flex; margin-left: -2px; color: #D8A0A0; }
/* The moon's veil: right edge on the moon tile's left edge, as wide as the planet (set on hover, see index.ts). */
${L} .fut-peek-moon { left: auto; right: calc(100% + 1px); width: var(--fut-peek-w, 170px); box-sizing: border-box; }
@keyframes fut-peek-in { from { opacity: 0; } to { opacity: 1; } }
@media (prefers-reduced-motion: reduce) { ${L} .fut-fleet-peek { animation: none; } }
${L} .fut-fleet svg, ${L} .fut-fleet-peek svg { flex: none; }
/* Touch screens have no hover: the fleet stays as a third line (moon included), in the smaller sizes that fit 40px. */
@media (hover: none) {
  ${L} .fut-fleet { display: flex; margin-top: 1px; line-height: 12px; }
  /* The name column is about 72px here: the ship symbol gives its room to the moon's value (cut before), the
     red under the coordinates already says fleet and the moon keeps its mark. */
  ${L} .fut-fleet > svg { display: none; }
  ${L} .fut-name .planet-name { font-size: 13px !important; line-height: 13px !important; }
  ${L} .fut-name .planet-koords { line-height: 12px !important; }
}
${L} .fut-fleet-m { display: inline-flex; align-items: center; gap: 2px; color: #D8A0A0; }
/* Third line under name and coordinates: the fleet's worth (touch screens) and the fleets in flight. */
${L} .fut-line3 { display: flex; align-items: center; gap: 6px; min-width: 0; overflow: hidden; }
${L} .fut-line3 .fut-fleet { flex: none; margin-top: 0; }
/* Fleets in flight from or to this row: the mission's glyph in its colour (expedition blue, transport and
   deploy green, the rest silver), the way (→ leaving, ← coming back, ↓ arriving here), how many when more
   than one; the moon's after a moon mark. Details in the tooltip. */
${L} .fut-flights { display: flex; align-items: center; gap: 4px; min-width: 0; margin-top: 1px; font: var(--fut-t-display-weight, 600) 11px/12px var(--display); white-space: nowrap; }
${L} .fut-fl { display: inline-flex; align-items: center; gap: 1px; color: var(--tone, var(--text-2)); }
${L} .fut-fl svg { flex: none; }
${L} .fut-fl .w { display: inline-flex; }
${L} .fut-fl .w svg { stroke-width: 3; }
${L} .fut-fl .n { color: var(--text); font-variant-numeric: tabular-nums; }
${L} .fut-fl-moon { display: inline-flex; margin-left: 2px; color: var(--muted); }
${L} .fut-fl-moon svg { width: 9px; height: 9px; }
/* Too many to fit (index.ts fitFlights): closer chips, then «+N» for the ones left out. */
${L} .fut-fl-tight { gap: 2px; }
${L} .fut-fl-tight .fut-fl { gap: 0; }
${L} .fut-fl-tight .fut-fl-moon { margin-left: 0; }
${L} .fut-fl-more { color: var(--text-2); }
/* A relocation in progress: the move glyph and the time left (the pawn yellow; the warning colour when the game reports a problem),
   then the bell that reminds an hour before arrival. Details in the tooltip. */
${L} .fut-moveline { display: inline-flex; align-items: center; gap: 3px; flex: none; margin-top: 1px; }
${L} .fut-move { display: inline-flex; align-items: center; gap: 2px; color: var(--accent); font: var(--fut-t-display-weight, 600) 11px/12px var(--display); font-variant-numeric: tabular-nums; white-space: nowrap; cursor: help; }
${L} .fut-move svg { flex: none; stroke-width: 2.6; }
${L} .fut-move-warn { color: var(--warn); }
/* A jump gate recharging: the gate glyph and the time left in the plan's blue ("not yet"), ticking by the second,
   on a tab hanging off the row's outer end (placeGateTab); the moon's picture greys out until the gate is ready
   (both layouts). The row lets the tab out on the right only: still clipped to its rounded left end, and the plan
   column rounds the right end itself. Without room beside the bar the tab sits on the moon tile, over its figures. */
${L} .smallplanet.fut-row.fut-gate-out { overflow: visible !important; clip-path: inset(0 -160px 0 0 round 7px 0 0 7px); }
${L} .fut-gate-out .fut-plancol { border-radius: 0 calc(6px * var(--fut-t-round, 1)) calc(6px * var(--fut-t-round, 1)) 0; overflow: hidden; }
${L} .fut-gate {
  position: absolute; z-index: 3; left: calc(100% + 1px); top: 50%; transform: translateY(-50%);
  display: inline-flex; align-items: center; gap: 3px; height: 22px; padding: 0 7px 0 5px; box-sizing: border-box;
  border: 1px solid color-mix(in srgb, var(--link) 60%, transparent); border-left: 0; border-radius: 0 calc(6px * var(--fut-t-round, 1)) calc(6px * var(--fut-t-round, 1)) 0;
  background: color-mix(in srgb, var(--link) 18%, var(--raised)); color: var(--link);
  font: 700 13px/1 var(--display); font-variant-numeric: tabular-nums; white-space: nowrap; cursor: help;
}
${L} .fut-gate svg { flex: none; fill: currentColor; }
${L} a.moonlink .fut-gate.fut-gate-in {
  left: 20px; right: 1px; top: 0; bottom: 0; transform: none; height: auto; padding: 0; border: 0; border-radius: 0; background: none;
  flex-direction: column; justify-content: center; gap: 1px; font: 700 var(--fut-t-display-stretch, condensed) 12px/12px var(--display);
}
${L} a.moonlink:has(.fut-gate-in) .fut-res { visibility: hidden; }
#planetbarcomponent #planetList a.fut-gate-wait img.icon-moon { opacity: 0.45; filter: grayscale(1); }
#planetbarcomponent .fut-gate-sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
${L} .fut-line3 [hidden] { display: none !important; }
${L} .fut-has-flights .fut-name .planet-name { font-size: 13px !important; line-height: 13px !important; }
${L} .fut-has-flights .fut-name .planet-koords { line-height: 12px !important; }
${L} .fut-fleet-m svg { flex: none; opacity: 0.8; }
/* Moon: its own tile on the right of the same row. */
${L} a.moonlink {
  position: relative !important; display: flex !important; align-items: center; justify-content: flex-end;
  left: auto !important; top: auto !important; right: auto !important; bottom: auto !important;
  flex-shrink: 0; width: ${MOON_W}px !important; height: 100% !important; margin: 0 !important; padding: 0 2px 0 0 !important;
  box-sizing: border-box; background: var(--line) !important; border-left: 1px solid var(--line-strong); text-decoration: none !important;
}
${L} a.moonlink .planetBarSpaceObjectContainer {
  position: absolute !important; left: 3px !important; top: 6px !important; width: 16px !important; height: 16px !important;
  display: flex !important; align-items: center; justify-content: center; margin: 0 !important;
}
${L} a.moonlink img.icon-moon { position: static !important; width: 16px !important; height: 16px !important; margin: 0 !important; }
${L} a.moonlink .fut-res { width: 32px; }
${L} .fut-nomoon { flex-shrink: 0; width: ${MOON_W}px; border-left: 1px solid var(--line); background: var(--surface); }

/* An enemy landing here (data/events): the planet or moon tile lights up red, as OGLight does; an attack
   strongly, an espionage a little softer. Only the colour (Nicola, 2026-11-29). Both layouts. */
/* Only in Future's side-by-side menu: in the game's own layout the moon link is placed absolutely. */
${L} a.fut-attack, ${L} a.fut-spy { position: relative; }
#planetbarcomponent #planetList a.fut-attack {
  background: ${tint('bad', 24)} !important; box-shadow: inset 0 0 0 2px ${STATE_COLORS.bad}, inset 0 0 18px ${tint('bad', 60)} !important; }
#planetbarcomponent #planetList a.fut-spy {
  background: ${tint('bad', 14)} !important; box-shadow: inset 0 0 0 2px ${tint('bad', 85)}, inset 0 0 12px ${tint('bad', 35)} !important; }
#planetbarcomponent #planetList a.active.fut-attack, #planetbarcomponent #planetList a.active.fut-spy {
  box-shadow: inset 0 0 0 2px ${STATE_COLORS.bad}, inset 4px 0 0 var(--accent), inset 0 0 18px ${tint('bad', 60)} !important; }
/* The arrival time, for screen readers only: nothing is drawn over the skin. */
#planetbarcomponent .fut-threat { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }

/* Skin that failed to load (game CDN 502): a plain sphere keeps the row's shape. */
${L} img.fut-noskin { visibility: hidden; }
${L} .planetBarSpaceObjectContainer:has(img.fut-noskin) {
  border-radius: 50%; background: radial-gradient(circle at 35% 35%, var(--muted), var(--line-strong) 65%, var(--bg)) !important;
}

/* Selection: the body you are on (planet OR moon) gets the theme's accent, a fill and a frame with a bar on the left. */
${L} a.planetlink.active, ${L} a.moonlink.active {
  background: ${themed('body-fill-on')} !important; box-shadow: ${themed('body-ring-on')} !important;
}
${L} a.planetlink.active .planet-name { color: var(--accent-hi) !important; }

/* Data age: minutes since this body's numbers were last read (green < 15, amber < 30, red after). */
${L} .fut-age {
  position: absolute; left: 1px; top: 1px; z-index: 2; min-width: 14px; padding: 0 2px; border-radius: calc(4px * var(--fut-t-round, 1));
  font: 700 11px/13px Arial, sans-serif; text-align: center; background: rgba(5,10,18,0.85);
}
${L} a.moonlink .fut-age { left: 1px; top: auto; bottom: 1px; }
${L} .fut-age-fresh { color: var(--fresh); }
${L} .fut-age-warm { color: var(--warm); }
${L} .fut-age-old { color: var(--old); }

/* What is being built: one dot per queue kind (OGLight colours) where the game's wrench was; details in the tooltip. */
${L} .smallplanet .constructionIcon { display: none !important; }
${L} .fut-queue { position: absolute; left: 2px; bottom: 2px; z-index: 2; display: flex; gap: 2px; padding: 2px; border-radius: calc(6px * var(--fut-t-round, 1)); background: rgba(5,10,18,0.85); }
/* The plan: a slim column at the outer end of each row, right of the moon; one tile per body
   (planet on top, moon below). Quiet where nothing is planned: the column alone says where a plan would show. */
${L} .fut-plancol { flex-shrink: 0; display: flex; flex-direction: column; width: 20px; border-left: 1px solid var(--line); background: var(--surface); }
${L} .fut-plancol > span { flex: 1; min-height: 0; }
${L} .fut-plancol > :last-child { border-top: 1px solid var(--line-soft); }
/* The number of planned items in the board's figures, printed in the state's colour with a 2px edge of it:
   orange = resources missing, blue = on their way, amber = landed (not read yet), green = all there, grey = unknown.
   The number and the hover card carry the state too, so it is never colour alone. */
${L} .fut-plan { display: flex; align-items: center; justify-content: center;
  font: var(--fut-t-display-weight, 600) var(--fut-t-display-stretch, condensed) 13px/1 var(--display); color: var(--st); box-shadow: inset 2px 0 0 var(--st); cursor: pointer; outline: none; --st: var(--muted); }
@media (hover: hover) and (pointer: fine) { ${L} .fut-plan:hover { background: var(--hover); } }
${L} .fut-plan:active, ${L} .fut-plan:focus-visible { background: var(--hover); }
${L} .fut-plan:focus-visible { box-shadow: inset 2px 0 0 var(--st), inset 0 0 0 1px var(--accent); }
${L} .fut-plan-missing { --st: var(--warn); }
${L} .fut-plan-arriving { --st: var(--link); }
${L} .fut-plan-arrived { --st: var(--warm); }
${L} .fut-plan-ready { --st: var(--fresh); }
${L} .fut-plan-unknown { --st: var(--muted); }
${L} .fut-q { display: block; width: 6px; height: 6px; border-radius: 50%; background: currentColor; }
${L} a.moonlink .fut-queue { left: 2px; bottom: auto; top: 1px; padding: 1px 2px; }
${L} a.moonlink .fut-q { width: 5px; height: 5px; }
${L} .fut-q-building { color: var(--q-building); }
${L} .fut-q-research { color: var(--q-research); }
${L} .fut-q-ship { color: var(--q-ship); }
${L} .fut-q-lfbuilding { color: var(--q-lfbuilding); }
${L} .fut-q-lfresearch { color: var(--q-lfresearch); }
${L} .fut-q-unknown { color: var(--accent); }
/* The game's attack alert keeps its place on the skin. */
${L} .smallplanet a.alert {
  position: absolute !important; left: 1px !important; top: auto !important; bottom: 1px !important; right: auto !important; z-index: 3;
  width: 12px !important; height: 12px !important; border-radius: 50%; box-shadow: 0 0 0 1px var(--bg);
}

/* Toolbar: replaces the colony counter. Two tiles side by side (production → Dashboard, plan → Piano),
   name on top and number below; sync and settings stacked on the right. */
#planetbarcomponent .fut-toolbar {
  box-sizing: border-box; display: grid !important; height: auto !important; padding: 0 !important; grid-template-columns: minmax(0, 1.5fr) minmax(0, 1fr) auto; margin: 0 0 3px;
  border: 0; border-radius: calc(6px * var(--fut-t-round, 1)); background: ${themed('band-fill')}; overflow: hidden;
}
/* The board's band: two printed tiles (production → Dashboard, plan → Plan), figures in the board's face. */
#planetbarcomponent .fut-toolbar .fut-cell {
  box-sizing: border-box !important; height: 40px !important; width: auto !important; box-shadow: none !important; border-radius: 0 !important; font: inherit;
  display: flex; flex-direction: column; align-items: stretch; justify-content: center; gap: 3px; min-width: 0; padding: 0 6px 0 8px; margin: 0;
  border: 0 !important; border-right: 2px solid var(--bg) !important; background: none !important; color: inherit; text-align: left; cursor: pointer;
}
@media (hover: hover) and (pointer: fine) { #planetbarcomponent .fut-toolbar .fut-cell:hover:not(:disabled) { background: var(--band-2) !important; } }
@media (hover: hover) and (pointer: fine) { #planetbarcomponent .fut-toolbar .fut-cell:hover:not(:disabled) .fut-cell-k { color: var(--text); } }
#planetbarcomponent .fut-toolbar .fut-cell:focus-visible, #planetbarcomponent .fut-tool:focus-visible { outline: 1px solid var(--accent); outline-offset: -2px; }
#planetbarcomponent .fut-toolbar .fut-cell:disabled { cursor: default; }
#planetbarcomponent .fut-cell-t { display: flex; align-items: center; gap: 5px; min-width: 0; }
#planetbarcomponent .fut-cell-i { flex: none; display: inline-flex; color: var(--on-band); }
#planetbarcomponent .fut-cell-k { min-width: 0; font: 11px/12px var(--body); color: var(--on-band); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
#planetbarcomponent .fut-cell-v { min-width: 0; font: var(--fut-t-display-weight, 600) var(--fut-t-display-stretch, condensed) 15px/16px var(--display); color: var(--text); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
#planetbarcomponent .fut-cell-v small { margin-left: 2px; font: 11px/14px var(--body); color: var(--on-band); font-weight: 400; }
#planetbarcomponent .fut-cell-v.fut-warn { color: var(--warn); } #planetbarcomponent .fut-cell-v.fut-ok { color: var(--ok); }
/* Sync and settings side by side, each a full-height key: stacked they were 20px tall, too small to hit (Nicola). */
#planetbarcomponent .fut-side { display: flex; grid-column: 3; grid-row: 1; }
/* Planets held out of those allowed: a thin line across the band. What is free sits at the far end. */
#planetbarcomponent .fut-colonies {
  grid-column: 1 / -1; box-sizing: border-box; display: flex; align-items: center; gap: 5px; height: 22px; padding: 0 8px;
  border-top: 2px solid var(--bg); font: 11px/14px var(--body); color: var(--on-band); white-space: nowrap; cursor: default;
}
#planetbarcomponent .fut-colonies b { flex: none; font: var(--fut-t-display-weight, 600) var(--fut-t-display-stretch, condensed) 14px/16px var(--display); font-variant-numeric: tabular-nums; color: var(--text); }
#planetbarcomponent .fut-colonies-free { flex: none; margin-left: auto; color: var(--ok); }
#planetbarcomponent .fut-tool {
  position: relative; flex: none; display: flex; align-items: center; justify-content: center; width: 32px; padding: 0;
  border: 0 !important; border-radius: 0 !important; background: none !important; box-shadow: none !important; color: var(--on-band); cursor: pointer; height: auto !important; min-height: 0 !important;
}
#planetbarcomponent .fut-tool + .fut-tool { border-left: 2px solid var(--bg) !important; }
#planetbarcomponent .fut-tool svg { width: 16px; height: 16px; }
@media (hover: hover) and (pointer: fine) { #planetbarcomponent .fut-tool:hover { background: var(--band-2) !important; color: var(--text); } }
#planetbarcomponent .fut-tool:disabled { opacity: 0.35; cursor: default; background: none; }
#planetbarcomponent .fut-tool[aria-expanded="true"] { background: var(--accent-soft) !important; color: var(--accent); }
#planetbarcomponent .fut-tool.fut-stale { color: var(--warn); }
#planetbarcomponent .fut-tool.fut-failed { color: var(--bad); }
#planetbarcomponent .fut-tool.fut-busy svg { animation: fut-spin 1s linear infinite; }
@keyframes fut-spin { to { transform: rotate(360deg); } }


${TOTALS_CSS}
/* High contrast (settings): white, bolder figures with a breath of their resource's colour, black rows, no soft greys;
   the storage fill becomes a line under the figure instead of a tint behind it. */
#planetbarcomponent.fut-contrast, #planetbarcomponent.fut-contrast .fut-totals { --text: ${themed('glare')}; --text-2: ${themed('glare')}; --label: ${themed('text')}; --muted: ${themed('on-band')}; --on-band: ${themed('glare')}; }
#planetbarcomponent.fut-contrast #planetList.fut-menu .smallplanet.fut-row { background: ${themed('shade')} !important; border-color: ${themed('quiet')}; }
#planetbarcomponent.fut-contrast #planetList.fut-menu a.moonlink, #planetbarcomponent.fut-contrast #planetList.fut-menu .fut-nomoon, #planetbarcomponent.fut-contrast #planetList.fut-menu .fut-plancol { background: ${themed('page-fill')}; border-left-color: ${themed('quiet')}; }
#planetbarcomponent.fut-contrast #planetList.fut-menu a.moonlink:not(.active):not(.fut-attack):not(.fut-spy):not(:hover) { background: ${themed('page-fill')} !important; }
#planetbarcomponent.fut-contrast #planetList.fut-menu .fut-res { font-weight: 700; }
#planetbarcomponent.fut-contrast #planetList.fut-menu .fut-m { color: ${themed('glare')}; }
#planetbarcomponent.fut-contrast #planetList.fut-menu .fut-c { color: color-mix(in srgb, ${RES_COLORS.crystal} 45%, ${themed('glare')}); }
#planetbarcomponent.fut-contrast #planetList.fut-menu .fut-d { color: color-mix(in srgb, ${RES_COLORS.deuterium} 45%, ${themed('glare')}); }
#planetbarcomponent.fut-contrast #planetList.fut-menu .fut-full { color: ${themed('amber')} !important; }
#planetbarcomponent.fut-contrast #planetList.fut-menu .fut-cell.fut-has-fill { background: linear-gradient(90deg, currentColor var(--fut-fill), ${themed('faint')} var(--fut-fill)) 0 100% / 100% 1px no-repeat !important; }
#planetbarcomponent.fut-contrast #planetList.fut-menu .fut-age, #planetbarcomponent.fut-contrast #planetList.fut-menu .fut-queue { background: ${themed('shade')}; }
#planetbarcomponent.fut-contrast .fut-totals, #planetbarcomponent.fut-contrast .fut-totals .fut-sum-deed, #planetbarcomponent.fut-contrast .fut-sum-deeds > .fut-sum-foot { background: ${themed('shade')}; }
#planetbarcomponent.fut-contrast .fut-totals.fut-sum-deeds { background: none; }
#planetbarcomponent.fut-contrast .fut-totals .fut-sum-three b { color: ${themed('glare')}; }

/* The plan's hover card, in the game's tooltip style (dark blue gradient, thin frame, centred title). */
.fut-plan-tip { position: fixed; z-index: 100000; min-width: 170px; max-width: 260px; padding: 10px 12px; box-sizing: border-box;
  border: 1px solid var(--line-strong); border-radius: calc(6px * var(--fut-t-round, 1)); background: linear-gradient(180deg, var(--accent-soft) 0%, var(--surface) 100%);
  box-shadow: 0 6px 18px ${tint('shade', 60)}; color: var(--text-2); font: 11px/1.45 Verdana, Arial, sans-serif; pointer-events: none; }
.fut-plan-tip .fut-pt-head { display: flex; flex-direction: column; align-items: center; margin-bottom: 6px; }
.fut-info-tip .fut-pt-items li { color: var(--text-2); }
${L} .fut-flights, #planetbarcomponent .fut-threat { cursor: help; }
.fut-plan-tip .fut-pt-head b { color: ${themed('glare')}; font-size: 13px; }
.fut-plan-tip .fut-pt-head span { color: var(--muted); font-size: 11px; }
.fut-plan-tip .fut-pt-title { display: flex; align-items: center; gap: 5px; padding: 4px 0 3px; border-top: 1px solid var(--line-strong); color: var(--label); font-weight: 700; }
.fut-plan-tip .fut-pt-items { margin: 0 0 6px; padding: 0; list-style: none; }
.fut-plan-tip .fut-pt-items li { padding: 1px 0 1px 8px; color: var(--link); position: relative; }
.fut-plan-tip .fut-pt-items li::before { content: ""; position: absolute; left: 0; top: 7px; width: 3px; height: 3px; border-radius: 50%; background: var(--line-hover); }
.fut-plan-tip .fut-pt-status { padding-top: 5px; border-top: 1px solid var(--line-strong); }
.fut-plan-tip .fut-pt-say { font-weight: 700; }
.fut-plan-tip.fut-plan-missing .fut-pt-say { color: var(--warn); }
.fut-plan-tip.fut-plan-arriving .fut-pt-say, .fut-plan-tip .fut-pt-sent { color: var(--link) !important; }
.fut-plan-tip.fut-plan-arrived .fut-pt-say { color: var(--warm); }
.fut-plan-tip.fut-plan-ready .fut-pt-say { color: var(--fresh); }
.fut-plan-tip.fut-plan-unknown .fut-pt-say { color: var(--muted); }
.fut-plan-tip .fut-pt-sent { margin-top: 4px; }
.fut-plan-tip .fut-pt-res { display: flex; flex-wrap: wrap; gap: 4px 10px; margin-top: 2px; font: 700 12px ${themed('display')}; font-variant-numeric: tabular-nums; }
.fut-plan-tip .fut-pt-res span { display: inline-flex; align-items: center; gap: 3px; }
.fut-plan-tip .fut-pt-metal { color: var(--m); } .fut-plan-tip .fut-pt-crystal { color: var(--c); } .fut-plan-tip .fut-pt-deuterium { color: var(--d); }

${CARD_CSS}`;