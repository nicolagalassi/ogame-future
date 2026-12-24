import { SPECIES_COLORS, themed, tint } from '../../core/sheet';
/** Dashboard styles. They live inside the panel's Shadow DOM, so the game's CSS cannot reach them. */
export const DASHBOARD_CSS = `
:host { --panel-w: 1120px; }
/* The Dashboard is the tallest window: closer to the top of the screen than the others (40px), so a 1080p screen shows more of it. */
/* The same height whatever the tab: only the sheet inside scrolls. */
.backdrop { padding-top: 16px; padding-bottom: 16px; }
.panel { height: min(780px, calc(100vh - 32px)); }
.moon-ico { margin-right: 4px; vertical-align: -1px; color: var(--muted); }

/* The result on the left, its details on the right, on one sheet: the sections inside have no field of their own. */
.pair { flex: 1 0 auto; display: grid; grid-template-columns: 264px minmax(0, 1fr); background: ${themed('zone-fill')}; border-radius: ${themed('zone-radius')}; outline: ${themed('zone-outline')}; outline-offset: -1px; box-shadow: ${themed('zone-shadow')}; }
.pair .card { padding: 16px; background: none; border-radius: 0; outline: 0; box-shadow: none; }
.side, .main { min-width: 0; }
.main { display: flex; flex-direction: column; }
.main > .cols { flex: 1; }
.main { border-left: 1px solid var(--line); }
.side > .card + .card { border-top: 1px solid var(--line); }
/* In sight while the details scroll, where the screen is tall enough to show it whole. */
@media (min-height: 800px) { .side { position: sticky; top: 0; align-self: start; } }
.cols { display: grid; grid-template-columns: minmax(0, 1.3fr) minmax(0, 1fr); }
.cols > .checks { border-left: 1px solid var(--line); }
/* Resource tokens: discs in the game's resource colours, the way a board game prints costs. */
.tok { display: inline-flex; flex: none; vertical-align: -2px; }
.tok svg { display: block; }
.tok.m { color: var(--m); } .tok.c { color: var(--c); } .tok.d { color: var(--d); }
/* Income tracks: 20 printed cells on one scale, the pawn on today's income, an outline on the next rung. */
.prod { margin-bottom: 12px; }
.prod-top { display: flex; justify-content: space-between; align-items: baseline; gap: 8px; margin-bottom: 6px; }
.prod-name { display: inline-flex; align-items: center; gap: 7px; font: var(--fut-t-display-weight, 600) var(--fut-t-display-stretch, condensed) 14px var(--display); color: var(--text); }
.prod-val { font: var(--fut-t-display-weight, 600) var(--fut-t-display-stretch, condensed) 16px var(--display); color: var(--text); }
.prod-val small { margin-left: 2px; font: 12px var(--body); color: var(--label); }
.prod-val small.next { margin-left: 8px; }
.prod-total { margin: 14px 0 0; color: var(--label); font-size: 12px; }
.prod-total b { font: var(--fut-t-display-weight, 600) var(--fut-t-display-stretch, condensed) 16px var(--display); color: var(--text); margin-right: 2px; }
/* The account's figures: the first one large with the rank under it, then one per line, the figure on the right. */
.pair .facts { display: grid; gap: 4px; }
.fact { display: flex; align-items: center; justify-content: space-between; gap: 8px; min-height: 24px; margin: 0; color: var(--text-2); font-size: 13px; }
.fact b { order: 2; font: var(--fut-t-display-weight, 600) var(--fut-t-display-stretch, condensed) 16px/20px var(--display); color: var(--text); font-variant-numeric: tabular-nums; }
.fact span::first-letter { text-transform: uppercase; }
.fact.lead { justify-content: flex-start; align-items: baseline; flex-wrap: wrap; gap: 0 4px; color: var(--muted); font-size: 12px; }
.fact.lead b { order: 0; font-size: 32px; line-height: 36px; }
.fact.lead span::first-letter { text-transform: none; }
.fact.rank { justify-content: flex-start; gap: 4px; min-height: 0; margin-bottom: 8px; color: var(--muted); font-size: 12px; }
.fact.rank b { order: 0; font: inherit; color: var(--text-2); }
.fact.rank span::first-letter { text-transform: none; }
.fact { cursor: default; }
.track { display: grid; grid-template-columns: repeat(20, minmax(0, 1fr)); gap: 2px; height: 12px; }
.track i { background: var(--raised); box-shadow: inset 0 0 0 1px var(--line-strong); }
.track i.f { background: var(--faint); box-shadow: none; }
.track i.me { background: var(--accent); }
.track i.gh { box-shadow: inset 0 0 0 1.5px var(--accent); }
.scale { display: flex; justify-content: space-between; margin-top: -8px; color: var(--quiet); font-size: 12px; }
.ok { margin: 0; color: var(--ok); }
/* To check: one block each, a dot saying its kind (orange = act on it, blue = worth a look, green = ready). */
.alert { display: flex; flex-direction: column; gap: 2px; position: relative; margin-bottom: 16px; padding-left: 16px; }
.alert::before { content: ''; position: absolute; left: 0; top: 6px; width: 8px; height: 8px; border-radius: 50%; background: var(--c); }
.alert.warn::before { background: var(--warn); }
.alert .dot { display: none; }
.alert div { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
.alert strong { font: var(--fut-t-display-weight, 600) var(--fut-t-display-stretch, condensed) 14px var(--display); color: var(--text); }
.alert span { color: var(--label); font-size: 12px; }
.alert.go::before { background: var(--ok); }
/* Housekeeping (data to refresh): a grey dot, quieter title, after everything that asks for action. */
.alert.quiet::before { background: var(--faint); }
.alert.quiet strong { color: var(--label); font-size: 13px; }
.alert-list { margin: 0; padding: 0; list-style: none; display: flex; flex-direction: column; gap: 1px; color: var(--label); font-size: 12px; }
.alert-list li { overflow-wrap: anywhere; }
.alert-list b { color: var(--text-2); font-weight: 600; }
.alert-list .more { color: var(--muted); }
/* A relocation: its name and the reminder bell on one line, then the way, the arrival, the warning. */
.alert .move-head { flex-direction: row; align-items: center; justify-content: space-between; gap: 8px; }
.alert.move { align-items: stretch; }
.alert.move .alert-list li { white-space: normal; }
.alert .move-warn { color: var(--warn); }

.table-head { display: flex; align-items: center; justify-content: space-between; margin-bottom: 6px; }
.table-head h3 { margin: 0; }
.chip {
  height: 24px; padding: 0 8px; border-radius: calc(4px * var(--fut-t-round, 1)); border: 1px solid var(--line-strong); background: none;
  color: var(--text-2); font: 12px var(--body); cursor: pointer;
}
@media (hover: hover) and (pointer: fine) { .chip:hover { border-color: var(--accent); color: var(--text); } }
/* Quick scrap rates: the one in use outlined in pawn yellow, like a pressed filter chip. */
.scrap-rates { display: inline-flex; flex-wrap: wrap; gap: 4px; }
.rate-chip { padding: 0 8px; font: var(--fut-t-display-weight, 600) 12px var(--display); font-variant-numeric: tabular-nums; }
.rate-chip[aria-pressed="true"] { border-color: var(--accent); color: var(--text); background: var(--accent-soft); }
.table-wrap { overflow-x: auto; }
table { width: 100%; border-collapse: collapse; font-size: 12px; }
th { text-align: left; padding: 6px 8px; color: var(--label); font: var(--fut-t-display-weight, 600) var(--fut-t-display-stretch, condensed) 12px var(--display); border-bottom: 1px solid var(--line); white-space: nowrap; }
th.num, td.num { text-align: right; }
.sort { all: unset; cursor: pointer; }
@media (hover: hover) and (pointer: fine) { .sort:hover { color: var(--text); } }
td { padding: 5px 8px; border-bottom: 1px solid var(--line-soft); white-space: nowrap; }
tr.moon td { background: ${tint('bg', 35)}; color: var(--text-2); }
@media (hover: hover) and (pointer: fine) { tbody tr:hover td { background: var(--hover); } }
td.name a { color: var(--text); text-decoration: none; font-weight: 700; }
@media (hover: hover) and (pointer: fine) { td.name a:hover { color: var(--accent-hi); } }
tr.moon td.name a { font-weight: 400; color: var(--text-2); }
.coords { margin-left: 6px; color: var(--muted); font: var(--fut-t-display-stretch, condensed) 12px var(--display); }
.tag { margin-left: 6px; padding: 0 5px; border-radius: calc(4px * var(--fut-t-round, 1)); box-shadow: inset 0 0 0 1px var(--warn); color: var(--warn); font-size: 12px; }
td.m { color: var(--m); } td.c { color: var(--c); } td.d { color: var(--d); }
td.full { color: var(--warn) !important; font-weight: 700; }
.age.fresh { color: var(--fresh); } .age.warm { color: var(--warm); } .age.old { color: var(--old); }
tfoot td { border-top: 1px solid var(--line); border-bottom: 0; font-weight: 700; }

/* The best investments: one line per step, its cost in tokens, the payback on the right. */
.move { display: flex; align-items: center; gap: 12px; padding: 8px 0; border-bottom: 1px solid var(--line-soft); }
.move .n { width: 22px; height: 22px; flex-shrink: 0; border-radius: 50%; background: var(--accent); color: var(--on-accent); font: var(--fut-t-display-weight, 600) var(--fut-t-display-stretch, condensed) 12px var(--display); display: flex; align-items: center; justify-content: center; }
.move-text { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
.move-text strong { font: var(--fut-t-display-weight, 600) var(--fut-t-display-stretch, condensed) 14px var(--display); color: var(--text); }
.move-text .meta { display: flex; align-items: center; flex-wrap: wrap; gap: 4px 6px; color: var(--label); font-size: 12px; white-space: nowrap; }
.cost { display: inline-flex; flex-wrap: wrap; gap: 4px 10px; }
.cost > span { display: inline-flex; align-items: center; gap: 4px; color: var(--text-2); }
.roi { flex: none; font: var(--fut-t-display-weight, 600) var(--fut-t-display-stretch, condensed) 16px/1 var(--display); color: var(--text); white-space: nowrap; text-align: right; }
.roi small { margin-left: 3px; font: 12px var(--body); color: var(--label); }
td.queue { white-space: nowrap; }
.q { display: inline-block; margin-right: 4px; padding: 1px 6px; border-radius: calc(4px * var(--fut-t-round, 1)); font-size: 12px; border: 1px solid color-mix(in srgb, currentColor 45%, transparent); background: none; }
.q-building { color: var(--q-building); } .q-research { color: var(--q-research); } .q-ship { color: var(--q-ship); }
.q-lfbuilding { color: var(--q-lfbuilding); } .q-lfresearch { color: var(--q-lfresearch); }
/* The scrolling sheet: the window keeps its height, on a phone the whole window scrolls instead. */
.tab-body { flex: 1; min-height: 0; display: flex; flex-direction: column; gap: 12px; min-width: 0; overflow-y: auto; overscroll-behavior: contain; scrollbar-width: thin; scrollbar-color: var(--line-strong) transparent; }
.tab-body > .card { flex: 1 0 auto; }
@media (pointer: coarse) {
  .backdrop[style*="scale"] .panel { height: auto; }
  .backdrop[style*="scale"] .tab-body { flex: none; overflow: visible; }
}
.tab-body:not([data-of="links"]) h3 { font-size: 16px; }

/* Level tables: first column stays put while the rest scrolls. */
.matrix th.col { vertical-align: bottom; white-space: normal; min-width: 44px; max-width: 74px; padding: 6px 4px; line-height: 1.2; }
.matrix th.col .pic { margin: 0 auto; }
/* Every figure centred under its picture or label, digits of one width: a column reads as one straight line. */
.matrix th.num, .matrix td.num { text-align: center; }
.matrix td.num { font: var(--fut-t-display-weight, 600) var(--fut-t-display-stretch, condensed) 14px var(--display); font-variant-numeric: tabular-nums; }
.matrix tbody td.num:not(.m):not(.c):not(.d):not(.zero):not(.top) { color: var(--text); }
/* The game's pictures: column heads, rows, tiles. */
.pic { display: block; flex: none; border-radius: calc(4px * var(--fut-t-round, 1)); object-fit: cover; background: var(--line-soft); }
span.pic { display: inline-block !important; }
.tech-label { display: flex; align-items: center; gap: 8px; min-width: 0; }
.tech-label span:not(.pic) { overflow: hidden; text-overflow: ellipsis; }
.matrix .col-name { display: block; font-size: 12px; font-weight: 600; color: var(--muted); text-decoration: none; overflow-wrap: normal; hyphens: auto; }
@media (hover: hover) and (pointer: fine) { .matrix a.col-name:hover { color: var(--text); } }
.matrix th.col.on .col-name { color: var(--accent); }
.matrix th.col.on { box-shadow: inset 0 -2px 0 var(--accent); }
.matrix td { padding: 4px 6px; }
.matrix th.name, .matrix td.name { position: sticky; left: 0; z-index: 1; background: var(--raised); }
.matrix tr.moon td.name { background: var(--raised); }
.matrix td.tech { color: var(--text-2); font-weight: 400; max-width: 260px; overflow: hidden; text-overflow: ellipsis; }
td.zero { color: var(--faint); }
td.top { color: var(--accent); }
td.off { opacity: 0.55; }
td.guess { font-style: italic; opacity: 0.7; }

/* Lifeforms: technology and species in two columns that stay put; the planets share the rest of the width
   evenly, their names printed upright so a column needs only its figures' width. Every planet fits a PC window;
   past ~22 planets, or on a phone, the planets scroll under the two fixed columns. */
.matrix.lf { --name-w: 240px; --sp-w: 76px; table-layout: fixed; min-width: calc(var(--name-w) + var(--sp-w) + var(--cols, 1) * 34px); }
.matrix.lf col.name-col { width: var(--name-w); }
.matrix.lf col.sp-col { width: var(--sp-w); }
.matrix.lf th.sp, .matrix.lf td.sp { position: sticky; left: var(--name-w); z-index: 1; background: var(--raised); box-shadow: inset -1px 0 0 var(--line); text-align: left; }
.matrix.lf th.name, .matrix.lf th.sp { vertical-align: bottom; }
.matrix.lf td.tech span:not(.pic) { color: var(--text); }
/* Species chips, one colour each (Nicola: humans green, Rock'tal orange, Mecha blue, Kaelesh violet). */
.sp-chip { display: inline-block; padding: 1px 6px; border-radius: calc(4px * var(--fut-t-round, 1)); color: var(--sp); background: color-mix(in srgb, var(--sp) 14%, transparent); box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--sp) 40%, transparent); font: var(--fut-t-display-weight, 600) var(--fut-t-display-stretch, condensed) 12px var(--display); white-space: nowrap; }
${SPECIES_COLORS.map((c, i) => `.sp-${i + 1} { --sp: ${c}; }`).join(' ')}
.matrix.lf th.col { min-width: 0; max-width: none; padding: 6px 0 4px; vertical-align: bottom; }
/* Upright names, read bottom to top, never cut inside a word; a very long one ends in an ellipsis (full name in the title). */
.matrix.lf .col-name { display: inline-block; max-height: 128px; writing-mode: vertical-rl; transform: rotate(180deg); font-size: 12px; line-height: 1.1; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; text-align: left; }
.matrix.lf td.num { padding-left: 0; padding-right: 0; }
.matrix.lf td.tech { max-width: none; }
.matrix.lf td { padding-top: 2px; padding-bottom: 2px; }
/* A phone: a narrower name, the species as a stripe in its colour (its name in the title), so the figures get the room. */
@container (max-width: 560px) {
  .matrix.lf { --name-w: 138px; --sp-w: 10px; }
  .matrix.lf th.sp { font-size: 0; }
  .matrix.lf td.sp { padding: 0 3px; }
  .matrix.lf .sp-chip { display: block; width: 4px; height: 18px; padding: 0; font-size: 0; background: var(--sp); box-shadow: none; }
  .matrix.lf .tech-label { gap: 6px; }
  /* A long name goes on two lines: cut short, two technologies would read the same. */
  .matrix.lf .tech-label span:not(.pic) { white-space: normal; line-height: 1.1; overflow-wrap: anywhere; }
}

/* Research: its picture beside its level, four to a line; names and levels in lines when a picture was never seen. */
.levels { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 8px 4px; }
.lv { display: flex; align-items: center; gap: 6px; min-width: 0; }
.lv b { font: var(--fut-t-display-weight, 600) var(--fut-t-display-stretch, condensed) 14px var(--display); font-variant-numeric: tabular-nums; color: var(--text); }
.levels.named { grid-template-columns: minmax(0, 1fr); gap: 4px; }
.levels.named .lv { justify-content: space-between; }
.lv .lv-name { min-width: 0; color: var(--text-2); font-size: 12px; overflow-wrap: anywhere; }
.lv.zero { opacity: 0.45; } .lv.zero b { color: var(--muted); }
.move .pic { border-radius: calc(4px * var(--fut-t-round, 1)); }
/* A title that is a button keeps a theme's mark («> ») on its line: the button's words wrap, not the button. */
h3:has(> .head-toggle) { display: flex; align-items: baseline; }
h3:has(> .head-toggle)::before { white-space: pre; }
.head-toggle { display: inline-flex; align-items: center; gap: 6px; padding: 0; text-align: left; border: 0; background: none; color: inherit; font: inherit; cursor: pointer; }
.head-toggle:hover, .head-toggle:focus-visible { color: var(--accent); }
.needs { color: var(--text-2); font-size: 13px; }
.needs p { margin: 0; display: flex; flex-wrap: wrap; align-items: center; gap: 6px; }
.needs p + p { margin-top: 12px; }
.needs .chip { display: inline-flex; align-items: center; height: 24px; text-decoration: none; }
.move-text .guess { color: var(--warm); font-style: normal; }
.move-text .ok { color: var(--fresh); font-style: normal; }
.move.done { opacity: 0.55; }
.pls { display: flex; flex-wrap: wrap; gap: 4px; margin: 3px 0 2px; }
.pl { display: inline-flex; align-items: center; height: 24px; padding: 0 8px; border: 1px solid var(--line-strong); border-radius: calc(4px * var(--fut-t-round, 1)); background: none; color: var(--text-2); font-size: 12px; text-decoration: none; white-space: nowrap; }
.pl.more { cursor: pointer; font: inherit; font-size: 12px; }
.pl:hover, .pl:focus-visible { border-color: var(--accent); color: var(--text); }
/* Estimated levels: a dashed amber edge (the title says why), the name stays readable. */
.move-text .pl.guess:not(.done) { border-style: dashed; border-color: var(--accent-line); color: var(--text-2); }
.move-text .pl.guess:not(.done):hover, .move-text .pl.guess:not(.done):focus-visible { border-color: var(--accent); color: var(--text); }
.pl.done { color: var(--quiet); text-decoration: line-through; border-style: dashed; }

/* Investimenti: one sentence on how the list is ordered, the options behind one button, then one table read top to
   bottom: rank, what, where, cost per resource, payback. Every figure in its column. */
.inv-intro { margin: 0 0 12px; color: var(--label); font-size: 13px; line-height: 1.45; }
.inv-off { color: var(--warm); }
/* The fastest payback, large. */
.pair .best { display: flex; flex-direction: column; gap: 2px; }
.hs { color: var(--muted); font-size: 12px; }
.best .roi { font-size: 32px; line-height: 36px; text-align: left; white-space: normal; }
.best strong { font: var(--fut-t-display-weight, 600) var(--fut-t-display-stretch, condensed) 14px/18px var(--display); color: var(--text); }
/* The options: always open beside the list; on a phone behind their button. */
.choices .opts-btn { display: none; }
.opts-btn { display: inline-flex; align-items: center; gap: 6px; height: 30px; font-size: 13px; }
.opts-btn[aria-expanded="true"] { border-color: var(--accent); background: var(--accent-soft); color: var(--text); }
.inv-opts { display: flex; flex-direction: column; gap: 16px; }
.opt-group { display: flex; flex-direction: column; gap: 6px; min-width: 0; }
.opt-title { color: var(--label); font: var(--fut-t-display-weight, 600) var(--fut-t-display-stretch, condensed) 13px var(--display); }
.opt-rates { display: flex; align-items: center; justify-content: space-between; gap: 4px; }
.opt-rate { display: inline-flex; align-items: center; gap: 4px; min-width: 0; }
.opt-sep { color: var(--muted); }
.opt-rates .field.rate { width: 48px; padding: 0 4px; height: 32px; font-size: 14px; }
.kinds { display: flex; flex-wrap: wrap; gap: 6px; }
.kind { display: inline-flex; align-items: center; gap: 8px; height: 32px; padding: 0 12px 0 10px; border: 1px solid var(--line-strong); border-radius: calc(6px * var(--fut-t-round, 1)); background: none; color: var(--muted); font: 13px var(--body); cursor: pointer; }
.kind:focus-visible { border-color: var(--line-hover); color: var(--text); }
@media (hover: hover) and (pointer: fine) { .kind:hover { border-color: var(--line-hover); color: var(--text); } }
.kind, .chip, .pl { transition: transform 160ms var(--ease-out); }
.kind:active, .chip:active, .pl:active { transform: scale(0.97); }
@media (prefers-reduced-motion: reduce) { .kind, .chip, .pl { transition: none; } .kind:active, .chip:active, .pl:active { transform: none; } }
.kind .box { flex: none; width: 14px; height: 14px; border-radius: calc(4px * var(--fut-t-round, 1)); box-shadow: inset 0 0 0 1.5px var(--faint); }
.kind[aria-pressed="true"] { color: var(--text); }
.kind[aria-pressed="true"] .box { background: var(--accent); box-shadow: none; }
.kind[aria-pressed="true"] .box::after { content: ''; display: block; width: 4px; height: 8px; margin: 1px 0 0 5px; border: solid var(--on-accent); border-width: 0 2px 2px 0; transform: rotate(45deg); }
.needs .chip.more { cursor: pointer; }
.inv-list { display: flex; flex-direction: column; }
.inv-row { display: grid; grid-template-columns: 24px minmax(160px, 1fr) minmax(0, 1.5fr) 204px 104px; align-items: center; column-gap: 12px; padding: 8px 0; border-bottom: 1px solid var(--line-soft); }
.inv-head { padding-top: 0; padding-bottom: 6px; border-bottom-color: var(--line); color: var(--label); font: var(--fut-t-display-weight, 600) var(--fut-t-display-stretch, condensed) 13px var(--display); }
@media (hover: hover) and (pointer: fine) { .inv-row:not(.inv-head):hover { background: var(--hover); } }
.inv-row.done { opacity: 0.55; }
.inv-n { color: var(--muted); font: var(--fut-t-display-weight, 600) var(--fut-t-display-stretch, condensed) 14px var(--display); font-variant-numeric: tabular-nums; text-align: right; }
.inv-head + .inv-row .inv-n { color: var(--accent); }
.inv-what { display: flex; align-items: center; gap: 10px; min-width: 0; }
.inv-name { display: flex; flex-direction: column; gap: 1px; min-width: 0; }
.inv-name strong { font: var(--fut-t-display-weight, 600) var(--fut-t-display-stretch, condensed) 14px/1.2 var(--display); color: var(--text); }
.inv-lv { color: var(--label); font: var(--fut-t-display-stretch, condensed) 13px var(--display); font-variant-numeric: tabular-nums; }
.inv-where { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 8px; min-width: 0; }
.inv-where .pls { margin: 0; }
.inv-done { color: var(--fresh); font-size: 12px; }
.inv-account { color: var(--label); font-size: 13px; }
.inv-cost { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; }
.inv-res { display: inline-flex; align-items: center; justify-content: flex-end; gap: 5px; color: var(--text-2); font: var(--fut-t-display-weight, 600) var(--fut-t-display-stretch, condensed) 14px var(--display); font-variant-numeric: tabular-nums; white-space: nowrap; }
.inv-res.none::after { content: '·'; color: var(--faint); }
.inv-head .inv-res { color: var(--label); font: inherit; }
/* In the rows the header's tokens say which resource; the figure keeps its colour. On a phone (no header) the tokens come back. */
.inv-row:not(.inv-head) .inv-res > :first-child:not(:only-child) { display: none; }
.inv-row:not(.inv-head) .inv-res.m { color: var(--m); } .inv-row:not(.inv-head) .inv-res.c { color: var(--c); } .inv-row:not(.inv-head) .inv-res.d { color: var(--d); }
.inv-row .roi { text-align: right; }
.inv-head .roi { color: var(--label); font: inherit; }
/* A phone, upright or sideways, or a narrow window: each investment folds onto three lines (what and payback, where,
   cost), the header goes. Below 900px the five columns would leave the planets no room. */
@container (max-width: 900px) {
  .inv-head { display: none; }
  .inv-row { grid-template-columns: 22px minmax(0, 1fr) auto; grid-template-areas: "n what roi" ". where where" ". cost cost"; row-gap: 6px; column-gap: 10px; padding: 10px 4px; }
  .inv-row > .inv-n { grid-area: n; align-self: start; padding-top: 5px; }
  .inv-row > .inv-what { grid-area: what; }
  .inv-row > .roi { grid-area: roi; }
  .inv-row:not(.inv-head) > .roi { font-size: 16px; }
  .inv-name strong { overflow-wrap: anywhere; }
  .inv-row > .inv-where { grid-area: where; }
  .inv-row > .inv-cost { grid-area: cost; display: flex; flex-wrap: wrap; gap: 4px 16px; }
  .inv-res { justify-content: flex-start; }
  .inv-res.none { display: none; }
  .inv-row:not(.inv-head) .inv-res > :first-child:not(:only-child) { display: inline-flex; }
}

/* Planets | moons switch on the ships and defence pages. */
.seg { display: inline-flex; border: 1px solid var(--line); border-radius: calc(6px * var(--fut-t-round, 1)); overflow: hidden; }
.seg button { display: inline-flex; align-items: center; gap: 6px; height: 32px; padding: 0 12px; border: 0; background: var(--bg); color: var(--muted); font: 12px var(--body); cursor: pointer; }
.seg button + button { border-left: 1px solid var(--line); }
.seg button i { font-style: normal; font-size: 12px; color: var(--muted); }
@media (hover: hover) and (pointer: fine) { .seg button:hover { color: var(--text); } }
.seg button[aria-pressed="true"] { background: var(--accent-soft); color: var(--text); font-weight: 700; box-shadow: inset 0 -2px 0 var(--accent); }
.seg button[aria-pressed="true"] i { color: var(--accent); font-weight: 400; }
/* A narrow window (a phone): the choices wrap, each its own pill, instead of running off the edge. */
@container (max-width: 560px) {
  .seg { display: flex; flex-wrap: wrap; gap: 4px; border: 0; border-radius: 0; overflow: visible; }
  .seg button { flex: 1 1 auto; justify-content: center; height: 34px; border: 1px solid var(--line); border-radius: calc(6px * var(--fut-t-round, 1)); }
  .seg button + button { border-left: 1px solid var(--line); }
}
.seg button i { margin-left: 2px; }
.seg .seg-ico { flex: none; color: var(--muted); }
.seg button[aria-pressed="true"] .seg-ico { color: var(--text); }


/* Scrap calculator */
.field { height: 32px; padding: 0 8px; border: 1px solid var(--line); border-radius: calc(6px * var(--fut-t-round, 1)); background: var(--surface); color: var(--text); font: 12px var(--body); }
.field:focus { border-color: var(--accent); outline: none; }
.field-label { display: inline-flex; align-items: center; gap: 6px; color: var(--muted); font-size: 12px; }
.field.rate { width: 44px; text-align: center; }
.field.qty { width: 110px; text-align: right; font-family: var(--mono); font-variant-numeric: tabular-nums; }
/* Rottamatore: what comes back and the choices on the left; ships, then defences, in rows a finger can hit. */
.scrap-bar { display: flex; flex-direction: column; gap: 12px; }
.scrap-group { display: flex; flex-direction: column; gap: 6px; min-width: 0; }
.scrap-row { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; }
.scrap-card .chip { height: 32px; padding: 0 12px; font-size: 13px; }
.scrap-card .field-label { color: var(--label); font-size: 13px; }
.scrap-card .field { height: 32px; font-size: 14px; }
.scrap-card .field.rate { width: 56px; }
.scrap-card .bpick-btn { height: 32px; font-size: 14px; }
.scrap-cols { display: grid; gap: 16px; }
/* «Tutta la flotta» and «Automatico (…)» are choices, not empty pickers: written like a chosen body. */
.scrap-bar .bpick-btn b.none { font-weight: 600; color: var(--text); margin-right: auto; }
/* Both tables on the same columns. */
table.scrap { width: 100%; table-layout: fixed; font-size: 14px; }
table.scrap th:nth-child(2) { width: 96px; } table.scrap th:nth-child(3) { width: 116px; } table.scrap th.ret { width: 92px; }
table.scrap th { padding: 4px 5px 6px; font-size: 13px; }
table.scrap td { padding: 3px 5px; }
table.scrap td.num { font: var(--fut-t-display-weight, 600) var(--fut-t-display-stretch, condensed) 14px var(--display); font-variant-numeric: tabular-nums; }
table.scrap .field.qty { width: 100px; height: 32px; font-size: 14px; }
table.scrap .unit-label span { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
table.scrap td.unit { padding: 2px 6px 2px 2px; }
table.scrap .unit-label { display: flex; align-items: center; gap: 10px; width: 100%; min-height: 34px; padding: 2px 8px 2px 3px; border: 1px solid transparent; border-radius: calc(6px * var(--fut-t-round, 1)); background: none; color: var(--text); font: 14px var(--body); text-align: left; cursor: pointer; }
@media (hover: hover) and (pointer: fine) { table.scrap .unit-label:hover { border-color: var(--line); } }
table.scrap .unit-label[aria-pressed="true"] { border-color: var(--accent); background: var(--accent-soft); }
.scrap-total { display: grid; gap: 8px; }
.scrap-total .part { display: flex; flex-direction: column; min-width: 0; }
.scrap-total .part:not(.sum) { flex-direction: row; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 0 8px; min-height: 24px; }
.scrap-total .part:not(.sum) .store { flex: 1 0 100%; }
.scrap-total .store:empty { display: none; }
.scrap-total .part-head { display: inline-flex; align-items: center; gap: 6px; color: var(--label); font: 12px var(--body); }
.scrap-total small { font: inherit; }
.scrap-total b { font: var(--fut-t-display-weight, 600) var(--fut-t-display-stretch, condensed) 16px/20px var(--display); font-variant-numeric: tabular-nums; }
.scrap-total .sum { order: -1; }
.scrap-total .sum b { font-size: 32px; line-height: 36px; }
.scrap-total b.m { color: var(--m); } .scrap-total b.c { color: var(--c); } .scrap-total b.d { color: var(--d); }
.scrap-total .msu { margin: 0; color: var(--text); }
.scrap-total .store { color: var(--label); font-size: 12px; }
.scrap-total .store.over { color: var(--warn); font-weight: 600; }
@container (max-width: 640px) {
  /* 16px in the fields: a phone does not zoom the page when one takes focus. */
  .scrap-card .field, table.scrap .field.qty, .inv-opts .field.rate { font-size: 16px; }
  table.scrap .field.qty { width: 68px; padding: 0 6px; }
  table.scrap th, table.scrap td { padding-left: 4px; padding-right: 4px; }
  table.scrap .unit-label { gap: 8px; padding-right: 4px; }
  /* What each unit gives back: the total fields below carry it, the table keeps unit, owned and amount. */
  table.scrap .ret { display: none; }
  /* Fixed columns: a long name («Cupola scudo grande») goes on two lines instead of pushing the amount out of
     the card; cut short, the two domes would read the same. */
  table.scrap th:nth-child(2) { width: 64px; }
  table.scrap th:nth-child(3) { width: 78px; }
  table.scrap .unit-label span { min-width: 0; white-space: normal; overflow-wrap: anywhere; line-height: 1.2; text-align: left; }
}
.msu { color: var(--accent); margin-left: 4px; }
/* Under 1000px: one column, the result first; the Rottamatore's result last, after the amounts it is made of. */
@container (max-width: 1000px) {
  .pair { grid-template-columns: minmax(0, 1fr); }
  .side { position: static; }
  .main { border-left: 0; border-top: 1px solid var(--line); }
  .scrap-card { display: flex; flex-direction: column; }
  .scrap-card .side { display: contents; }
  .scrap-card .scrap-bar { order: 1; border-top: 0; } .scrap-card .main { order: 2; } .scrap-card .scrap-total { order: 3; border-top: 1px solid var(--line); }
  .levels { grid-template-columns: repeat(auto-fill, minmax(56px, 1fr)); }
}
@container (max-width: 640px) {
  .cols { grid-template-columns: minmax(0, 1fr); }
  .cols > .checks { border-left: 0; border-top: 1px solid var(--line); }
  .choices .opts-btn { display: inline-flex; }
  .choices .table-head { margin: 0; } .choices h3 { display: none; }
  .inv-opts[hidden] { display: none; }
  .inv-opts { margin-top: 12px; }
  /* Fingers: 40px to press, drawn smaller where many stand together (the ring around them answers too). */
  .chip, .opts-btn, .kind, .field, .scrap-card .chip, .scrap-card .field, .scrap-card .bpick-btn, table.scrap .field.qty, .seg button, .opt-rates .field.rate { height: 40px; }
  table.scrap .unit-label { min-height: 40px; }
  .pls { gap: 8px; }
  .pl, .inv-where .pl { position: relative; height: 32px; padding: 0 10px; }
  .pl::after, .fut-bell::after, .head-toggle::after { content: ''; position: absolute; inset: -4px; }
  .fut-bell, .head-toggle { position: relative; }
  .fut-bell { width: 32px; height: 32px; }
  .needs p { gap: 8px; }
  /* Planet tables: the coordinates under the name, so two more columns fit beside it. */
  .matrix:not(.lf) td.name { width: 88px; min-width: 88px; max-width: 88px; white-space: normal; overflow-wrap: anywhere; }
  .matrix:not(.lf) .name .coords { display: block; margin: 0; }
  .matrix:not(.lf) th.col { min-width: 38px; }
  .matrix:not(.lf) td { padding: 4px 3px; }
}
/* The three spans: the week large, the others a line each, the figure on the right. */
.pair .spans { display: grid; gap: 12px; }
.pair .kpi { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 0 8px; padding: 0; background: none; outline: 0; box-shadow: none; }
.kpi .label { color: var(--text-2); font-size: 13px; }
.kpi .value { font: var(--fut-t-display-weight, 600) var(--fut-t-display-stretch, condensed) 16px/20px var(--display); font-variant-numeric: tabular-nums; }
.kpi .note { grid-column: 1 / -1; color: var(--muted); font-size: 12px; }
.kpi.lead { order: -1; grid-template-columns: minmax(0, 1fr); }
.kpi.lead .label { color: var(--muted); font-size: 12px; }
.kpi.lead .value { font-size: 32px; line-height: 36px; }
.charts { display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap: 16px 24px; }
.chart { margin: 0; min-width: 0; }
.chart figcaption { margin-bottom: 6px; color: var(--text); font: var(--fut-t-display-weight, 600) var(--fut-t-display-stretch, condensed) 14px var(--display); }
.plot { position: relative; }
.chart svg { display: block; width: 100%; height: auto; overflow: visible; }
.chart .grid { stroke: var(--line-soft); stroke-width: 1; }
.chart .axis { fill: var(--muted); font: 15px var(--mono); }
/* The chart is drawn 520 wide and shrinks with its place: its figures are drawn larger, to land near 12px. */
@container (max-width: 560px) { .chart .axis { font-size: 20px; } }
.chart .line { fill: none; stroke: var(--accent); stroke-width: 2; stroke-linejoin: round; stroke-linecap: round; }
.chart .cross { stroke: var(--faint); stroke-width: 1; }
.chart .dot { fill: var(--accent); stroke: var(--surface); stroke-width: 2; }
.chart .tip { position: absolute; top: -4px; transform: translateX(-50%); padding: 3px 7px; border-radius: calc(4px * var(--fut-t-round, 1)); background: var(--raised); border: 1px solid var(--line); color: var(--text); font: 12px var(--mono); white-space: nowrap; pointer-events: none; }
.kpi .value.neg, td.neg { color: var(--bad); }
td.pos { color: var(--ok); }
/* Queues: one small card per planet or moon, its queues soonest first. Tapes on one hour scale:
   the length is the time still needed, in the game's queue colour; past the scale the tape stays open. */
.q-scale { margin-left: 8px; color: var(--quiet); font: 400 12px var(--body); }
.qgrid { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(300px, 100%), 1fr)); gap: 0 16px; }
.qbody { padding: 8px 0; border-bottom: 1px solid var(--line-soft); min-width: 0; }
.qbody .name { margin-bottom: 4px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.qbody .name a { color: var(--text); text-decoration: none; font: var(--fut-t-display-weight, 600) var(--fut-t-display-stretch, condensed) 14px var(--display); }
@media (hover: hover) and (pointer: fine) { .qbody .name a:hover { color: var(--accent-hi); } }
.qbody.moon .name a { font-weight: 400; color: var(--text-2); }
.qline { display: grid; grid-template-columns: minmax(0, 1fr) auto auto; grid-template-areas: "what left bell" "tape end bell"; column-gap: 8px; row-gap: 3px; align-items: center; padding: 5px 0; }
.qline + .qline { border-top: 1px solid var(--line-soft); }
.qwhat { grid-area: what; min-width: 0; overflow-wrap: anywhere; color: var(--text-2); font-size: 12px; }
.qwhat b { font: var(--fut-t-display-weight, 600) var(--fut-t-display-stretch, condensed) 12px var(--display); margin-right: 2px; }
.qleft { grid-area: left; text-align: right; color: var(--text); font: var(--fut-t-display-weight, 600) var(--fut-t-display-stretch, condensed) 14px var(--display); font-variant-numeric: tabular-nums; white-space: nowrap; }
.qend { grid-area: end; text-align: right; color: var(--muted); font: var(--fut-t-display-stretch, condensed) 12px var(--display); font-variant-numeric: tabular-nums; white-space: nowrap; }
.qline .tape { grid-area: tape; }
.qline .qbell { grid-area: bell; }
.tape { height: 6px; background: var(--line-soft); }
.tape i { display: block; height: 100%; background: color-mix(in srgb, currentColor 30%, transparent); box-shadow: inset 0 0 0 1px currentColor; }
.tape.over i { box-shadow: inset 1px 0 0 currentColor, inset 0 1px 0 currentColor, inset 0 -1px 0 currentColor; }
.tape.q-building { color: var(--q-building); } .tape.q-research { color: var(--q-research); } .tape.q-ship { color: var(--q-ship); }
.tape.q-lfbuilding { color: var(--q-lfbuilding); } .tape.q-lfresearch { color: var(--q-lfresearch); }
.fut-bell { display: inline-flex; align-items: center; justify-content: center; width: 24px; height: 24px; border-radius: calc(6px * var(--fut-t-round, 1)); border: 1px solid var(--line); background: var(--bg); color: var(--muted); cursor: pointer; transition: transform 160ms var(--ease-out); }
.fut-bell:active { transform: scale(0.97); }
@media (prefers-reduced-motion: reduce) { .fut-bell, .fut-bell:active { transition: none; transform: none; } }
.fut-bell:hover, .fut-bell:focus-visible { border-color: var(--accent); color: var(--text); }
.fut-bell.on { border-color: var(--accent); background: var(--accent-soft); color: var(--accent); }
table.history td { height: 28px; padding: 0 8px; font: var(--fut-t-display-weight, 600) var(--fut-t-display-stretch, condensed) 14px/16px var(--display); font-variant-numeric: tabular-nums; color: var(--text-2); }
table.history td.neg { color: var(--bad); } table.history td.pos { color: var(--ok); }
table.history th, table.history td { text-align: right; }
table.history th:first-child, table.history td:first-child { padding-left: 0; text-align: left; }
table.history th:last-child, table.history td:last-child { padding-right: 0; }
`;
