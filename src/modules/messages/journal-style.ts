/**
 * The journal window's sheet (Shadow DOM): one layout for its five tabs. Spacing on steps of 4, three sizes of figures
 * (32, 16, 14), the display face for every number.
 */
import { CHART_COLORS, RARITY_COLORS, themed, figure, round, MOUSE } from '../../core/sheet';


export const JOURNAL_CSS = `
:host { --panel-w: 860px; }
/* The same height whatever the tab and the period: only the sheet inside scrolls. */
.panel { gap: 0; padding: 0; height: min(680px, calc(100vh - 80px)); }
.head + .tabs { margin-top: 0; }
.backdrop[style*="scale"] .panel { height: auto; }
.gi { display: inline-flex; flex: none; vertical-align: -3px; }
.r-metal, .m .gi { color: var(--m); } .r-crystal, .c .gi { color: var(--c); } .r-deuterium, .d .gi { color: var(--d); } .r-darkMatter { color: var(--dm); }
.pic { flex: none; display: inline-block; width: 24px; height: 24px; --lo: color-mix(in srgb, var(--sp) 62%, var(--bg)); --hi: color-mix(in srgb, var(--sp) 30%, ${themed('glare')}); --ink: var(--bg); }
.pic svg { display: block; width: 100%; height: 100%; }
.pic.big { width: 48px; height: 48px; }

/* The sources as tabs with their drawing; the periods, a lighter choice, under them. */
.kinds .tab { display: inline-flex; align-items: center; gap: 8px; height: 40px; padding: 0 12px 0 8px; }
.kinds .tab small { font: ${figure(13, 16)}; color: var(--label); }
.periods { gap: 4px; padding: 12px 12px 0; background: none; }
.periods .tab { height: 28px; padding: 0 12px; border-radius: ${round(4)}; background: none; box-shadow: none; color: var(--on-band); font: 13px/1 var(--body); }
.periods .tab:hover { background: var(--hover); }
.periods .tab[aria-pressed="true"] { background: var(--accent-soft); color: var(--text); box-shadow: inset 0 -2px 0 var(--accent); }

/* One sheet: the result on the left, always in sight; its details on the right; what needs the whole width below. */
.panel > .sheet { flex: 1; min-height: 0; display: flex; flex-direction: column; margin: 12px 12px 0; overflow-y: auto; overscroll-behavior: contain; background: ${themed('zone-fill')}; border-radius: ${themed('zone-radius')}; outline: ${themed('zone-outline')}; outline-offset: -1px; box-shadow: ${themed('zone-shadow')}; }
/* The result and its details in a row of their own: the result stays in sight until that row ends, never over the zone below. */
.pair { flex: 1 0 auto; display: grid; grid-template-columns: 264px minmax(0, 1fr); }
.side { position: sticky; top: 0; align-self: start; min-width: 0; }
.main { min-width: 0; border-left: 1px solid var(--line); }
.pair:not(:last-child) .main { padding-bottom: 8px; }
.wide { flex: none; min-width: 0; border-top: 1px solid var(--line); }
.sec { padding: 16px; min-width: 0; }
.side .sec + .sec { border-top: 1px solid var(--line); }
.main .sec + .sec { padding-top: 8px; }
.card-head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 4px 8px; min-height: 24px; margin-bottom: 8px; }
.card-head h3 { margin: 0; }
.card-head .act { height: 24px; padding: 0 8px; }
.none { margin: 0; color: var(--muted); }
.nothing { display: flex; flex-direction: column; align-items: center; gap: 12px; padding: 96px 24px; text-align: center; color: var(--text-2); }
.nothing p { max-width: 380px; margin: 0; }
.nothing .pic.big { width: 72px; height: 72px; }

/* The result. */
.hero-top { display: flex; align-items: center; gap: 12px; }
.hero-net { min-width: 0; }
.hero-v { display: block; font: ${figure(32, 36)}; color: var(--text); white-space: nowrap; }
.hero-v.neg { color: var(--bad); }
.hero-v small { margin-left: 4px; font: 12px var(--body); color: var(--muted); }
.hero-sub { margin: 0; color: var(--muted); font-size: 12px; }
.hero-sub b { color: var(--text-2); font-weight: 400; }
.res-tiles { display: grid; gap: 8px; margin-top: 16px; }
.res-tile { display: grid; grid-template-columns: 16px 1fr auto; align-items: center; gap: 8px; line-height: 20px; color: var(--text-2); }
.res-tile b, .ln b { font: ${figure(16, 20)}; font-variant-numeric: tabular-nums; color: var(--text); white-space: nowrap; }
.res-tile b.neg, .ln b.neg { color: var(--bad); }

/* What it is made of: name and figure, the bar under them, on one scale. */
.lines { display: grid; gap: 12px; }
.ln { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center; gap: 4px 8px; }
.ln-k { display: flex; align-items: center; gap: 8px; min-width: 0; color: var(--text-2); }
.ln .track { grid-column: 1 / -1; }
.ln-n { grid-column: 1 / -1; color: var(--muted); font-size: 11px; }
.track { display: block; height: 4px; border-radius: ${round(2)}; background: var(--line-soft); overflow: hidden; }
.track i { display: block; height: 100%; min-width: 3px; border-radius: ${round(2)}; }
.track i.loss { background: repeating-linear-gradient(135deg, var(--bad) 0 3px, transparent 3px 6px); }

/* Over time: small, a click shows that column's details. */
.when { margin: 0; color: var(--muted); font-size: 12px; }
.chart { display: grid; grid-template-columns: repeat(var(--n), minmax(0, 1fr)); gap: 4px; height: 88px; }
.chart.dense { gap: 2px; height: 72px; }
.col { display: flex; flex-direction: column; min-width: 0; padding: 0; border: 0; background: none; cursor: pointer; font: inherit; color: inherit; }
.col .tot { height: 16px; display: flex; justify-content: center; font: ${figure(11, 16)}; color: var(--text); white-space: nowrap; }
.col .tot.neg { color: var(--bad); }
.col .area { flex: var(--up) 1 0; display: flex; align-items: flex-end; min-height: 0; border-bottom: 1px solid var(--line-strong); }
.col.empty .area { border-bottom-color: var(--line); }
.col .stack { display: flex; flex-direction: column-reverse; width: 100%; border-radius: ${round(2)} ${round(2)} 0 0; overflow: hidden; }
.col .stack i { display: block; flex: 0 1 0; }
.col .loss { flex: var(--down) 1 0; min-height: 0; }
.col .loss i { display: block; width: 100%; background: ${CHART_COLORS.down}; border-radius: 0 0 ${round(2)} ${round(2)}; }
/* A label may overhang its neighbours, which have none: centred on its own column. */
.col .lbl { height: 16px; display: flex; justify-content: center; color: var(--muted); font-size: 11px; line-height: 16px; white-space: nowrap; }
@media ${MOUSE} { .col:hover { background: var(--hover); } .col:hover .lbl { color: var(--text); } }
.col:focus-visible, .go:focus-visible { outline: 1px solid var(--accent); outline-offset: 1px; border-radius: ${round(2)}; }
.col.on { background: var(--accent-soft); box-shadow: 0 0 0 1px var(--accent); }
.col.on .lbl { color: var(--accent); }
.chart-legend { display: flex; align-items: center; gap: 4px; margin-top: 4px; color: var(--muted); font-size: 11px; }
.chart-legend i { width: 8px; height: 8px; border-radius: ${round(2)}; }

/* Outcomes and raid targets: name, bar, figure. */
.outs { display: grid; grid-template-columns: max-content minmax(40px, 1fr) auto 48px; align-items: center; gap: 8px 12px; color: var(--text-2); }
.outs .track { height: 8px; border-radius: ${round(4)}; }
.outs .o-n { text-align: right; font: ${figure(16, 20)}; font-variant-numeric: tabular-nums; color: var(--text); }
.outs .o-p { text-align: right; color: var(--muted); font-size: 12px; font-variant-numeric: tabular-nums; }
.outs.raids { grid-template-columns: max-content max-content minmax(40px, 1fr) auto; }
.unsure { margin-top: 8px; display: grid; grid-template-columns: minmax(0, 1fr) auto auto auto; align-items: center; gap: 8px 12px; } .unsure .un-in { color: var(--muted); }
@container (max-width: 640px) { .unsure { grid-template-columns: minmax(0, 1fr) auto; } .unsure .act { min-height: 40px; } }
.outs .o-x { color: var(--muted); font-size: 12px; }
.outs a.o-l { color: var(--link); text-decoration: none; font-variant-numeric: tabular-nums; }
@media ${MOUSE} { .outs a.o-l:hover { color: var(--text); text-decoration: underline; } }
.sizes { display: flex; flex-wrap: wrap; gap: 4px 16px; margin-top: 12px; }
${RARITY_COLORS.map((c, i) => `.rar-${i} { --rar: ${c}; }`).join(' ')}
.sizes .sz { color: var(--rar); font-size: 12px; } .sizes .sz b { font-variant-numeric: tabular-nums; }
.sizes .sz-p { margin-left: 4px; color: var(--muted); }
.ships { display: grid; grid-template-columns: repeat(auto-fill, minmax(156px, 1fr)); gap: 8px 12px; }
.ship { display: flex; align-items: center; gap: 8px; min-width: 0; }
.ship-img { width: 28px; height: 28px; flex: none; border-radius: 50%; object-fit: cover; background: var(--line-soft); }
.ship-img-none { display: flex; align-items: center; justify-content: center; color: var(--muted); font-size: 11px; }
.ship-info { display: flex; flex-direction: column; min-width: 0; }
.ship-info b { font: ${figure(14, 16)}; font-variant-numeric: tabular-nums; }
.ship-name { color: var(--muted); font-size: 12px; line-height: 16px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }

table { width: 100%; border-collapse: collapse; }
th { padding: 0 4px 4px; text-align: right; font-weight: 400; font-size: 12px; color: var(--muted); border-bottom: 1px solid var(--line); white-space: nowrap; }
td { height: 28px; padding: 0 4px; text-align: right; font: ${figure(14, 16)}; font-weight: 500; font-variant-numeric: tabular-nums; color: var(--text-2); border-bottom: 1px solid var(--line-soft); white-space: nowrap; }
th:first-child, td:first-child { padding-left: 0; text-align: left; } th:last-child, td:last-child { padding-right: 0; }
td:first-child { font: 12px var(--body); color: var(--text-2); }
td.neg { color: var(--bad); } td.hi { color: var(--text); font-weight: 600; }
tr.on td { background: var(--accent-soft); }
tr.sum td { height: 32px; border-bottom: 0; border-top: 1px solid var(--line-strong); font-weight: 600; color: var(--text); } tr.sum td.neg { color: var(--bad); }
.scroll { overflow-x: auto; }
.sources td { height: 36px; font-size: 16px; }
.go:active { transform: scale(0.97); }
@media (prefers-reduced-motion: reduce) { .go:active { transform: none; } }
.go { transition: transform 140ms var(--ease-out); display: inline-flex; align-items: center; gap: 8px; height: 32px; padding: 0; border: 0; background: none; color: var(--text-2); font: 13px var(--body); cursor: pointer; }
@media ${MOUSE} { .go:hover { color: var(--text); text-decoration: underline; } }
.foot { display: flex; justify-content: flex-end; }
.panel > .foot { margin: 0; padding: 12px; }
.acts { display: flex; flex-wrap: wrap; gap: 8px; }

/* Narrow: one column, the result first; the sources as five equal tabs, always all in sight. */
@container (max-width: 640px) {
  .panel > .sheet { flex: none; overflow: visible; }
  .pair { grid-template-columns: minmax(0, 1fr); }
  .side { position: static; }
  .main { border-left: 0; border-top: 1px solid var(--line); }
  .backdrop .kinds.tabs { padding: 4px 4px 0; gap: 2px; }
  .backdrop .panel .kinds .tab { flex: 1 1 0; min-width: 0; height: 56px; padding: 0; display: grid; grid-template-columns: auto auto; grid-template-rows: 24px 16px; place-content: center; gap: 4px; font-size: 12px; }
  .kinds .pic:not(:has(~ small)) { grid-column: 1 / -1; justify-self: center; }
  .kinds .tab-k { grid-column: 1 / -1; grid-row: 2; line-height: 16px; text-align: center; }
  .kinds .tab small { grid-row: 1; grid-column: 2; align-self: center; }
  .backdrop .panel .periods .tab { flex: 1 0 auto; height: 40px; padding: 0 8px; }
  .chart, .chart.dense { height: 104px; }
  .go { height: 40px; }
  .nothing { padding: 48px 24px; }
}
@container (min-width: 320px) and (max-width: 640px) { .res-tiles { grid-template-columns: repeat(3, auto); justify-content: space-between; } .res-tile { grid-template-columns: 16px auto; gap: 0 8px; } .res-tile .gi { grid-row: 1 / 3; } .res-tile .rt-k { font-size: 12px; line-height: 16px; } }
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
`;
