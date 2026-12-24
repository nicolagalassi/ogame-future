import { SPECIES_COLORS, tint } from '../../core/sheet';
/** Dashboard styles. They live inside the panel's Shadow DOM, so the game's CSS cannot reach them. */
export const DASHBOARD_CSS = `
:host { --panel-w: 1120px; }
/* The Dashboard is the tallest window: closer to the top of the screen than the others (40px), so a 1080p screen shows more of it. */
.backdrop { padding-top: 16px; padding-bottom: 16px; }
.moon-ico { margin-right: 4px; vertical-align: -1px; color: var(--muted); }
.kpis { grid-template-columns: repeat(6, minmax(0, 1fr)); }

.cols { display: grid; grid-template-columns: minmax(0, 0.9fr) minmax(0, 1.4fr) minmax(0, 0.9fr); gap: 2px; }
/* Resource tokens: discs in the game's resource colours, the way a board game prints costs. */
.tok { display: inline-flex; flex: none; vertical-align: -2px; }
.tok svg { display: block; }
.tok.m { color: var(--m); } .tok.c { color: var(--c); } .tok.d { color: var(--d); }
/* Income tracks: 20 printed cells on one scale, the pawn on today's income, an outline on the next rung. */
.prod { margin-bottom: 14px; }
.prod-top { display: flex; justify-content: space-between; align-items: baseline; gap: 8px; margin-bottom: 6px; }
.prod-name { display: inline-flex; align-items: center; gap: 7px; font: var(--fut-t-display-weight, 600) var(--fut-t-display-stretch, condensed) 14px var(--display); color: var(--text); }
.prod-val { font: var(--fut-t-display-weight, 600) var(--fut-t-display-stretch, condensed) 18px var(--display); color: var(--text); }
.prod-val small { margin-left: 2px; font: 12px var(--body); color: var(--label); }
.prod-val small.next { margin-left: 8px; }
.prod-total { margin: 14px 0 0; color: var(--label); font-size: 12px; }
.prod-total b { font: var(--fut-t-display-weight, 600) var(--fut-t-display-stretch, condensed) 18px var(--display); color: var(--text); margin-right: 2px; }
/* The account's figures as one printed score line, each labelled once. */
.facts { display: flex; flex-wrap: wrap; gap: 4px 22px; margin-top: 2px; margin-bottom: 0; color: var(--label); font-size: 12px; }
.facts b { font: var(--fut-t-display-weight, 600) var(--fut-t-display-stretch, condensed) 18px var(--display); color: var(--text); }
.fact { cursor: default; }
.track { display: grid; grid-template-columns: repeat(20, minmax(0, 1fr)); gap: 2px; height: 18px; }
.track i { background: var(--raised); box-shadow: inset 0 0 0 1px var(--line-strong); }
.track i.f { background: var(--faint); box-shadow: none; }
.track i.me { background: var(--accent); }
.track i.gh { box-shadow: inset 0 0 0 1.5px var(--accent); }
.scale { display: flex; justify-content: space-between; margin-top: -8px; color: var(--quiet); font-size: 11px; }
.ok { margin: 0; color: var(--ok); }
/* To check: a field each, its kind printed as the top edge (orange = act on it, blue = worth a look). */
.alert { display: flex; flex-direction: column; gap: 2px; margin-bottom: 2px; padding: 10px 12px; background: var(--raised); box-shadow: inset 0 3px 0 var(--c); }
.alert.warn { box-shadow: inset 0 3px 0 var(--warn); }
.alert .dot { display: none; }
.alert div { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
.alert strong { font: var(--fut-t-display-weight, 600) var(--fut-t-display-stretch, condensed) 14px var(--display); color: var(--text); }
.alert span { color: var(--label); font-size: 12px; }
.alert.go { box-shadow: inset 0 3px 0 var(--ok); }
/* Housekeeping (data to refresh): no edge, quieter title, after everything that asks for action. */
.alert.quiet { box-shadow: none; }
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
  height: 26px; padding: 0 10px; border-radius: calc(4px * var(--fut-t-round, 1)); border: 1px solid var(--line-strong); background: none;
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
.tag { margin-left: 6px; padding: 0 5px; border-radius: calc(3px * var(--fut-t-round, 1)); box-shadow: inset 0 0 0 1px var(--warn); color: var(--warn); font-size: 11px; }
td.m { color: var(--m); } td.c { color: var(--c); } td.d { color: var(--d); }
td.full { color: var(--warn) !important; font-weight: 700; }
.age.fresh { color: var(--fresh); } .age.warm { color: var(--warm); } .age.old { color: var(--old); }
tfoot td { border-top: 1px solid var(--line); border-bottom: 0; font-weight: 700; }

/* The investment ladder: one printed rung per step, its cost in tokens, the payback large on the right.
   The rung under the pointer stays full, the others step down a tone. */
.move { display: flex; align-items: center; gap: 10px; padding: 8px 10px; background: var(--raised); transition: opacity 140ms ease; }
.move + .move { margin-top: 2px; }
@media (hover: hover) and (pointer: fine) { .card:hover > .move:not(:hover) { opacity: 0.72; } }
.move .n { width: 22px; height: 22px; flex-shrink: 0; border-radius: 50%; background: var(--accent); color: var(--on-accent); font: var(--fut-t-display-weight, 600) var(--fut-t-display-stretch, condensed) 12px var(--display); display: flex; align-items: center; justify-content: center; }
.move-text { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
.move-text strong { font: var(--fut-t-display-weight, 600) var(--fut-t-display-stretch, condensed) 14px var(--display); color: var(--text); }
.move-text .meta { display: flex; align-items: center; flex-wrap: wrap; gap: 4px 6px; color: var(--label); font-size: 12px; white-space: nowrap; }
.cost { display: inline-flex; flex-wrap: wrap; gap: 4px 10px; }
.cost > span { display: inline-flex; align-items: center; gap: 4px; color: var(--text-2); }
.roi { flex: none; font: var(--fut-t-display-weight, 600) var(--fut-t-display-stretch, condensed) 22px/1 var(--display); color: var(--text); white-space: nowrap; text-align: right; }
.roi small { margin-left: 3px; font: 12px var(--body); color: var(--label); }
td.queue { white-space: nowrap; }
.q { display: inline-block; margin-right: 4px; padding: 1px 6px; border-radius: calc(4px * var(--fut-t-round, 1)); font-size: 11px; border: 1px solid color-mix(in srgb, currentColor 45%, transparent); background: none; }
.q-building { color: var(--q-building); } .q-research { color: var(--q-research); } .q-ship { color: var(--q-ship); }
.q-lfbuilding { color: var(--q-lfbuilding); } .q-lfresearch { color: var(--q-lfresearch); }
.tab-body { display: flex; flex-direction: column; gap: 12px; min-width: 0; }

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
.matrix .col-name { display: block; font-size: 11px; font-weight: 600; color: var(--muted); text-decoration: none; overflow-wrap: normal; hyphens: auto; }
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
.sp-chip { display: inline-block; padding: 1px 6px; border-radius: calc(3px * var(--fut-t-round, 1)); color: var(--sp); background: color-mix(in srgb, var(--sp) 14%, transparent); box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--sp) 40%, transparent); font: var(--fut-t-display-weight, 600) var(--fut-t-display-stretch, condensed) 12px var(--display); white-space: nowrap; }
${SPECIES_COLORS.map((c, i) => `.sp-${i + 1} { --sp: ${c}; }`).join(' ')}
.matrix.lf th.col { min-width: 0; max-width: none; padding: 6px 0 4px; vertical-align: bottom; }
/* Upright names, read bottom to top, never cut inside a word; a very long one ends in an ellipsis (full name in the title). */
.matrix.lf .col-name { display: inline-block; max-height: 104px; writing-mode: vertical-rl; transform: rotate(180deg); font-size: 11px; line-height: 1.1; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; text-align: left; }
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

/* Research: one tile per technology, its picture over its level. */
.levels { display: grid; grid-template-columns: repeat(auto-fill, minmax(52px, 1fr)); gap: 2px; }
.lv { display: flex; flex-direction: column; align-items: center; gap: 3px; padding: 6px 2px 5px; background: var(--raised); min-width: 0; }
.lv b { font: var(--fut-t-display-weight, 600) var(--fut-t-display-stretch, condensed) 14px var(--display); color: var(--text); }
.lv .lv-name { height: 40px; display: flex; align-items: center; text-align: center; color: var(--text-2); font-size: 10px; line-height: 1.15; overflow: hidden; }
.lv.zero { opacity: 0.45; } .lv.zero b { color: var(--muted); }
.move .pic { border-radius: calc(5px * var(--fut-t-round, 1)); }
/* A title that is a button keeps a theme's mark («> ») on its line: the button's words wrap, not the button. */
h3:has(> .head-toggle) { display: flex; align-items: baseline; }
h3:has(> .head-toggle)::before { white-space: pre; }
.head-toggle { display: inline-flex; align-items: center; gap: 6px; padding: 0; text-align: left; border: 0; background: none; color: inherit; font: inherit; cursor: pointer; }
.head-toggle:hover, .head-toggle:focus-visible { color: var(--accent); }
.needs { margin: 0 0 12px; padding: 8px 12px; background: var(--surface); box-shadow: inset 0 3px 0 var(--c); color: var(--text-2); font-size: 13px; }
.needs p { margin: 4px 0; display: flex; flex-wrap: wrap; align-items: center; gap: 6px; }
.needs .chip { display: inline-flex; align-items: center; height: 26px; text-decoration: none; }
.move-text .guess { color: var(--warm); font-style: normal; }
.move-text .ok { color: var(--fresh); font-style: normal; }
.move.done { opacity: 0.55; }
.pls { display: flex; flex-wrap: wrap; gap: 4px; margin: 3px 0 2px; }
.pl { display: inline-flex; align-items: center; height: 20px; padding: 0 7px; border: 1px solid var(--line-strong); border-radius: calc(3px * var(--fut-t-round, 1)); background: none; color: var(--text-2); font-size: 12px; text-decoration: none; white-space: nowrap; }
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
.opts-btn { display: inline-flex; align-items: center; gap: 6px; height: 30px; font-size: 13px; }
.opts-btn[aria-expanded="true"] { border-color: var(--accent); background: var(--accent-soft); color: var(--text); }
.inv-opts { display: flex; flex-wrap: wrap; gap: 14px 36px; margin: 0 0 14px; padding: 12px 14px; background: var(--surface); }
.inv-opts[hidden] { display: none; }
.opt-group { display: flex; flex-direction: column; gap: 6px; min-width: 0; }
.opt-title { color: var(--label); font: var(--fut-t-display-weight, 600) var(--fut-t-display-stretch, condensed) 13px var(--display); }
.opt-rates { display: flex; align-items: center; gap: 6px; }
.opt-rate { display: inline-flex; align-items: center; gap: 6px; }
.opt-sep { color: var(--muted); }
.opt-rates .field.rate { width: 54px; height: 32px; font-size: 14px; }
.kinds { display: flex; flex-wrap: wrap; gap: 6px; }
.kind { display: inline-flex; align-items: center; gap: 8px; height: 32px; padding: 0 12px 0 10px; border: 1px solid var(--line-strong); border-radius: calc(6px * var(--fut-t-round, 1)); background: none; color: var(--muted); font: 13px var(--body); cursor: pointer; }
.kind:focus-visible { border-color: var(--line-hover); color: var(--text); }
@media (hover: hover) and (pointer: fine) { .kind:hover { border-color: var(--line-hover); color: var(--text); } }
.kind, .opts-btn { transition: transform 160ms var(--ease-out); }
.kind:active, .opts-btn:active { transform: scale(0.97); }
@media (prefers-reduced-motion: reduce) { .kind, .opts-btn { transition: none; } .kind:active, .opts-btn:active { transform: none; } }
.kind .box { flex: none; width: 14px; height: 14px; border-radius: calc(3px * var(--fut-t-round, 1)); box-shadow: inset 0 0 0 1.5px var(--faint); }
.kind[aria-pressed="true"] { color: var(--text); }
.kind[aria-pressed="true"] .box { background: var(--accent); box-shadow: none; }
.kind[aria-pressed="true"] .box::after { content: ''; display: block; width: 4px; height: 8px; margin: 1px 0 0 5px; border: solid var(--on-accent); border-width: 0 2px 2px 0; transform: rotate(45deg); }
.needs .chip.more { cursor: pointer; }
.inv-list { display: flex; flex-direction: column; }
.inv-row { display: grid; grid-template-columns: 28px minmax(190px, 1.2fr) minmax(0, 2fr) 228px 120px; align-items: center; column-gap: 14px; padding: 9px 8px; border-bottom: 1px solid var(--line-soft); }
.inv-head { padding-top: 0; padding-bottom: 6px; border-bottom-color: var(--line); color: var(--label); font: var(--fut-t-display-weight, 600) var(--fut-t-display-stretch, condensed) 13px var(--display); }
@media (hover: hover) and (pointer: fine) { .inv-row:not(.inv-head):hover { background: var(--hover); } }
.inv-row.done { opacity: 0.55; }
.inv-n { color: var(--muted); font: var(--fut-t-display-weight, 600) var(--fut-t-display-stretch, condensed) 15px var(--display); font-variant-numeric: tabular-nums; text-align: right; }
.inv-head + .inv-row .inv-n { color: var(--accent); }
.inv-what { display: flex; align-items: center; gap: 10px; min-width: 0; }
.inv-name { display: flex; flex-direction: column; gap: 1px; min-width: 0; }
.inv-name strong { font: var(--fut-t-display-weight, 600) var(--fut-t-display-stretch, condensed) 15px/1.2 var(--display); color: var(--text); }
.inv-lv { color: var(--label); font: var(--fut-t-display-stretch, condensed) 13px var(--display); font-variant-numeric: tabular-nums; }
.inv-where { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 8px; min-width: 0; }
.inv-where .pls { margin: 0; }
.inv-where .pl { height: 24px; font-size: 13px; }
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
  .inv-row:not(.inv-head) > .roi { font-size: 18px; }
  .inv-name strong { overflow-wrap: anywhere; }
  .inv-row > .inv-where { grid-area: where; }
  .inv-row > .inv-cost { grid-area: cost; display: flex; flex-wrap: wrap; gap: 4px 16px; }
  .inv-res { justify-content: flex-start; }
  .inv-res.none { display: none; }
  .inv-row:not(.inv-head) .inv-res > :first-child:not(:only-child) { display: inline-flex; }
  .inv-opts { gap: 14px; }
}

/* Planets | moons switch on the ships and defence pages. */
.seg { display: inline-flex; border: 1px solid var(--line); border-radius: calc(7px * var(--fut-t-round, 1)); overflow: hidden; }
.seg button { display: inline-flex; align-items: center; gap: 6px; height: 28px; padding: 0 12px; border: 0; background: var(--bg); color: var(--muted); font: 12px var(--body); cursor: pointer; }
.seg button + button { border-left: 1px solid var(--line); }
.seg button i { font-style: normal; font-size: 11px; color: var(--muted); }
@media (hover: hover) and (pointer: fine) { .seg button:hover { color: var(--text); } }
.seg button[aria-pressed="true"] { background: var(--accent-soft); color: var(--text); font-weight: 700; box-shadow: inset 0 -2px 0 var(--accent); }
.seg button[aria-pressed="true"] i { color: var(--accent); font-weight: 400; }
/* A narrow window (a phone): the choices wrap, each its own pill, instead of running off the edge. */
@container (max-width: 560px) {
  .seg { display: flex; flex-wrap: wrap; gap: 4px; border: 0; border-radius: 0; overflow: visible; }
  .seg button { flex: 1 1 auto; justify-content: center; height: 34px; border: 1px solid var(--line); border-radius: calc(7px * var(--fut-t-round, 1)); }
  .seg button + button { border-left: 1px solid var(--line); }
}
.seg button i { margin-left: 2px; }
.seg .seg-ico { flex: none; color: var(--muted); }
.seg button[aria-pressed="true"] .seg-ico { color: var(--text); }


/* Scrap calculator */
.scrap-bar { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; margin: 8px 0; }
.field { height: 28px; padding: 0 8px; border: 1px solid var(--line); border-radius: calc(6px * var(--fut-t-round, 1)); background: var(--surface); color: var(--text); font: 12px var(--body); }
.field:focus { border-color: var(--accent); outline: none; }
.field-label { display: inline-flex; align-items: center; gap: 6px; color: var(--muted); font-size: 12px; }
.field.rate { width: 44px; text-align: center; }
.field.qty { width: 110px; text-align: right; font-family: var(--mono); font-variant-numeric: tabular-nums; }
/* Rottamatore: tall enough for the planet list to open whole; three labelled control groups; ships and defences
   side by side (one column on a narrow window) in rows a finger can hit; the total as one field per resource. */
.scrap-card { min-height: 480px; }
.scrap-card .scrap-bar { gap: 12px 28px; align-items: flex-start; margin: 2px 0 14px; }
.scrap-group { display: flex; flex-direction: column; gap: 6px; min-width: 0; }
.scrap-row { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; }
.scrap-card .chip { height: 32px; padding: 0 12px; font-size: 13px; }
.scrap-card .field-label { color: var(--label); font-size: 13px; }
.scrap-card .field { height: 32px; font-size: 14px; }
.scrap-card .field.rate { width: 56px; }
.scrap-card .bpick-btn { height: 32px; font-size: 14px; }
/* The whole fleet's table alone: the whole row, as wide as its columns (not stretching the names across it). */
.scrap-cols { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(460px, 100%), 1fr)); gap: 16px; align-items: start; }
.scrap-cols > .table-wrap:only-child { grid-column: 1 / -1; }
.scrap-cols > .table-wrap:only-child table.scrap { width: auto; }
/* «Tutta la flotta» and «Automatico (…)» are choices, not empty pickers: written like a chosen body. */
.scrap-bar .bpick-btn b.none { font-weight: 600; color: var(--text); margin-right: auto; }
table.scrap { width: 100%; font-size: 14px; }
table.scrap th { padding: 4px 5px 6px; font-size: 13px; }
table.scrap td { padding: 3px 5px; }
table.scrap td.num { font: var(--fut-t-display-weight, 600) var(--fut-t-display-stretch, condensed) 15px var(--display); font-variant-numeric: tabular-nums; }
table.scrap .field.qty { width: 92px; height: 30px; font-size: 14px; }
table.scrap .unit-label span { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
table.scrap td.unit { padding: 2px 6px 2px 2px; }
table.scrap .unit-label { display: flex; align-items: center; gap: 10px; width: 100%; min-height: 34px; padding: 2px 8px 2px 3px; border: 1px solid transparent; border-radius: calc(6px * var(--fut-t-round, 1)); background: none; color: var(--text); font: 14px var(--body); text-align: left; cursor: pointer; }
@media (hover: hover) and (pointer: fine) { table.scrap .unit-label:hover { border-color: var(--line); } }
table.scrap .unit-label[aria-pressed="true"] { border-color: var(--accent); background: var(--accent-soft); }
.scrap-total { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 2px; margin-top: 14px; }
.scrap-total .part { display: flex; flex-direction: column; gap: 4px; min-width: 0; padding: 10px 12px; background: var(--surface); }
.scrap-total .part-head { display: inline-flex; align-items: center; gap: 6px; color: var(--label); font: 12px var(--body); }
.scrap-total small { font: inherit; }
.scrap-total b { font: var(--fut-t-display-weight, 600) var(--fut-t-display-stretch, condensed) 24px/1.1 var(--display); font-variant-numeric: tabular-nums; }
.scrap-total b.m { color: var(--m); } .scrap-total b.c { color: var(--c); } .scrap-total b.d { color: var(--d); }
.scrap-total .msu { margin: 0; color: var(--text); }
.scrap-total .store { min-height: 16px; color: var(--label); font-size: 12px; }
.scrap-total .store.over { color: var(--warn); font-weight: 600; }
@container (max-width: 640px) {
  .scrap-total { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  /* 16px in the fields: a phone does not zoom the page when one takes focus. */
  .scrap-card .field, table.scrap .field.qty, .inv-opts .field.rate { font-size: 16px; }
  table.scrap .field.qty { width: 68px; padding: 0 6px; }
  table.scrap th, table.scrap td { padding-left: 4px; padding-right: 4px; }
  table.scrap .unit-label { gap: 8px; padding-right: 4px; }
  /* What each unit gives back: the total fields below carry it, the table keeps unit, owned and amount. */
  table.scrap .ret { display: none; }
  /* Fixed columns: a long name («Cupola scudo grande») goes on two lines instead of pushing the amount out of
     the card; cut short, the two domes would read the same. */
  .scrap-cols > .table-wrap table.scrap, .scrap-cols > .table-wrap:only-child table.scrap { width: 100%; table-layout: fixed; }
  table.scrap th:nth-child(2) { width: 64px; }
  table.scrap th:nth-child(3) { width: 78px; }
  table.scrap .unit-label span { min-width: 0; white-space: normal; overflow-wrap: anywhere; line-height: 1.2; text-align: left; }
}
.msu { color: var(--accent); margin-left: 4px; }
@container (max-width: 1100px) { .kpis { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
@container (max-width: 900px) {
  .kpis { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .cols { grid-template-columns: 1fr; }
    }
.charts { grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap: 12px; margin-top: 12px; }
.chart { margin: 0; padding: 12px 14px; background: var(--surface); }
.chart figcaption { margin-bottom: 6px; color: var(--text); font: var(--fut-t-display-weight, 600) var(--fut-t-display-stretch, condensed) 14px var(--display); }
.plot { position: relative; }
.chart svg { display: block; width: 100%; height: auto; overflow: visible; }
.chart .grid { stroke: var(--line-soft); stroke-width: 1; }
.chart .axis { fill: var(--muted); font: 11px var(--mono); }
/* The chart is drawn 520 wide and shrinks with its card: on a phone its figures are drawn larger, to land at 11px. */
@container (max-width: 560px) { .chart .axis { font-size: 20px; } }
.chart .line { fill: none; stroke: var(--accent); stroke-width: 2; stroke-linejoin: round; stroke-linecap: round; }
.chart .cross { stroke: var(--faint); stroke-width: 1; }
.chart .dot { fill: var(--accent); stroke: var(--surface); stroke-width: 2; }
.chart .tip { position: absolute; top: -4px; transform: translateX(-50%); padding: 3px 7px; border-radius: calc(3px * var(--fut-t-round, 1)); background: var(--raised); border: 1px solid var(--line); color: var(--text); font: 11px var(--mono); white-space: nowrap; pointer-events: none; }
.kpi .value.neg, td.neg { color: var(--bad); }
td.pos { color: var(--ok); }
/* Queues: one small card per planet or moon, its queues soonest first. Tapes on one hour scale:
   the length is the time still needed, in the game's queue colour; past the scale the tape stays open. */
.q-scale { margin-left: 8px; color: var(--quiet); font: 400 11px var(--body); }
.qgrid { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(300px, 100%), 1fr)); gap: 2px; }
.qbody { padding: 7px 10px 8px; background: var(--raised); min-width: 0; }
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
`;
