import { RES_COLORS, tint, WINDOW_TOKENS } from '../../core/sheet';

/** Cost panel (inside the game's details panel, prefixed classes) and planner window (Shadow DOM). */
export const TECH_CSS = `
/* Window tokens (core/sheet.ts) for every surface this sheet styles. */
#technologydetails, .fut-tp, .fut-tp-tools, .fut-tp-grid, .fut-tp-h, .fut-tp-k, .fut-tp-v, .fut-tp-sum, .fut-tp-short, .fut-tp-ok, .fut-tp-miss, .fut-tp-chips, .fut-tp-chip, .fut-tp-pack-gap, .fut-tp-energy, .fut-tp-start, .fut-tp-disc, .fut-tp-pop, .fut-tp-lack, .fut-tp-sat, .fut-tp-lab, .fut-tp-sat-link { ${WINDOW_TOKENS} }
/* The game's own cost list and detail lines give way to the panel (their data is in it). */
#technologydetails.fut-tp-on .content .costs,
#technologydetails.fut-tp-on .content .information > ul { display: none !important; }
/* The game's dark matter button ("Inizia con MO") is much bigger than the normal one. */
#technologydetails.fut-tp-on .build-it_wrap .build-it_premium { transform: scale(0.72); transform-origin: right bottom; }
/* Research and buildings: the game's build button one size down (as OGLight does), so it stays in the 138px the panel
   leaves on the right and never covers the panel's last column. Units keep theirs (their panel leaves 158px).
   The dark matter button inside keeps its 0.72 overall (0.8 × 0.9). */
#technologydetails.fut-tp-on:not(.fut-tp-unit) .build-it_wrap { transform: scale(0.8); transform-origin: right bottom; }
#technologydetails.fut-tp-on:not(.fut-tp-unit) .build-it_wrap .build-it_premium { transform: scale(0.9); }
#technologydetails.fut-tp-on .content .information .level { color: var(--accent); font-weight: 700; }
/* Units: shipyard choice on one line under the title, amount field over the build button. */
/* Shipyard choice: a two-way switch (the game's radios stay, hidden but focusable; the labels are the buttons). */
#technologydetails.fut-tp-unit .content .shipyardSelection { position: absolute; top: 26px; left: 6px; right: 158px; width: auto; height: 20px;
  display: flex; align-items: stretch; gap: 0; margin: 0; padding: 0; white-space: nowrap; overflow: hidden; }
#technologydetails.fut-tp-unit .content .shipyardSelection input { position: absolute; opacity: 0; width: 1px; height: 1px; margin: 0; pointer-events: none; }
#technologydetails.fut-tp-unit .content .shipyardSelection label { float: none; display: flex; align-items: center; margin: 0; padding: 0 10px; width: auto;
  border: 0; background: ${tint('raised', 92)}; color: var(--label); font: var(--fut-t-display-weight, 600) var(--fut-t-display-stretch, condensed) 13px/20px var(--display); cursor: pointer; }
#technologydetails.fut-tp-unit .content .shipyardSelection label::before, #technologydetails.fut-tp-unit .content .shipyardSelection label::after { display: none !important; }
#technologydetails.fut-tp-unit .content .shipyardSelection label:first-of-type { border-radius: calc(4px * var(--fut-t-round, 1)) 0 0 calc(4px * var(--fut-t-round, 1)); }
#technologydetails.fut-tp-unit .content .shipyardSelection label:last-of-type { border-radius: 0 calc(4px * var(--fut-t-round, 1)) calc(4px * var(--fut-t-round, 1)) 0; }
#technologydetails.fut-tp-unit .content .shipyardSelection label + input + label { margin-left: 2px; }
@media (hover: hover) and (pointer: fine) { #technologydetails.fut-tp-unit .content .shipyardSelection label:hover { color: var(--text); } }
#technologydetails.fut-tp-unit .content .shipyardSelection input:checked + label { background: ${tint('hover', 96)}; color: var(--text); box-shadow: inset 0 2px 0 var(--accent); }
#technologydetails.fut-tp-unit .content .shipyardSelection input:focus-visible + label { outline: 2px solid var(--accent); outline-offset: -2px; }
#technologydetails.fut-tp-unit .content .build_amount { position: absolute; top: 104px; right: 6px; width: 146px; height: 28px; margin: 0; padding: 0;
  display: flex; align-items: center; gap: 4px; }
#technologydetails.fut-tp-unit .content .build_amount label { display: none; }
#technologydetails.fut-tp-unit .content .build_amount input, #technologydetails.fut-tp-unit #build_amount { position: static; float: none; flex: 1; min-width: 0; width: auto; height: 26px; margin: 0; padding: 0 6px; box-sizing: border-box;
  border: 0; border-radius: calc(4px * var(--fut-t-round, 1)); background: ${tint('raised', 92)} none; color: var(--text); font: var(--fut-t-display-weight, 600) var(--fut-t-display-stretch, condensed) 15px var(--display); text-align: right; box-shadow: none; }
#technologydetails.fut-tp-unit #build_amount:focus { outline: none; box-shadow: inset 0 0 0 1px var(--accent); }
#technologydetails.fut-tp-unit .content .build_amount .maximum { position: static; float: none; flex: 0 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; width: auto; height: 26px; margin: 0; padding: 0 4px;
  background: ${tint('raised', 92)} none !important; border: 0; border-radius: calc(4px * var(--fut-t-round, 1)); color: var(--label); font: 12px var(--body); cursor: pointer; }
#technologydetails.fut-tp-unit .content .build_amount .maximum::before, #technologydetails.fut-tp-unit .content .build_amount .maximum::after { display: none !important; }
#technologydetails.fut-tp-unit .content .build_amount .maximum:hover { background: ${tint('hover', 96)} none !important; color: var(--text); }
#technologydetails.fut-tp-unit .fut-tp { right: 158px; }
#technologydetails.fut-tp-unit:has(.shipyardSelection) .fut-tp { top: 52px; }
.fut-tp, .fut-tp-tools {
  /* The window tokens come from the block at the top (core/sheet.ts); only energy is the tech page's own. */
  --energy: ${RES_COLORS.energy}; --mono: var(--display);
}
.fut-tp { position: absolute; top: 24px; left: 6px; right: 138px; bottom: 6px; display: flex; flex-direction: column; gap: 6px;
  font: 12px/15px var(--body); color: var(--text); text-align: left; }
/* The ledger, printed on the board: hairlines between rows, figures right-aligned in the board's face. */
.fut-tp-grid { display: grid; align-content: start; border-radius: calc(4px * var(--fut-t-round, 1)); background: ${tint('raised', 92)}; padding: 2px 0; }
.fut-tp-grid > span { min-width: 0; padding: 3px 8px; border-bottom: 1px solid var(--line-soft); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.fut-tp-h { color: var(--label); font: 12px/15px var(--body); text-align: right; }
.fut-tp-h:first-child { text-align: left; }
.fut-tp-k { display: flex; align-items: center; gap: 6px; font: var(--fut-t-display-weight, 600) var(--fut-t-display-stretch, condensed) 14px/16px var(--display); color: var(--text-2); }
.fut-tp-k svg { flex: none; }
.fut-tp-k > span { overflow: hidden; text-overflow: ellipsis; }
.fut-tp-k.fut-m { color: var(--m); } .fut-tp-k.fut-c { color: var(--c); } .fut-tp-k.fut-d { color: var(--d); } .fut-tp-k.fut-e { color: var(--energy); }
.fut-tp-v { font: var(--fut-t-display-weight, 600) var(--fut-t-display-stretch, condensed) 14px/16px var(--display); font-variant-numeric: tabular-nums; color: var(--text-2); text-align: right; }
.fut-tp-sum { color: var(--text); }
.fut-tp-short { color: var(--warn); }
.fut-tp-ok { color: var(--ok); display: flex; align-items: center; justify-content: flex-end; }
/* The total row closes the ledger: a firmer rule above, no rule below. */
.fut-tp-grid > .fut-tp-total { border-top: 1px solid var(--line); border-bottom: 0; }
.fut-tp-k.fut-tp-msu { color: var(--label); }
/* What is missing: a column band, orange when something lacks (to do, as in the Plan), green when nothing does. */
.fut-tp-miss { background: ${tint('warn', 8)}; }
.fut-tp-miss.fut-tp-none { background: ${tint('ok', 7)}; }
.fut-tp-h.fut-tp-miss { color: var(--warn); } .fut-tp-h.fut-tp-none { color: var(--ok); }
.fut-tp-chips { display: flex; flex-wrap: wrap; gap: 4px; margin-top: auto; }
.fut-tp-pack-gap { color: var(--warn); }
/* The build time beside the costs, in the room the game leaves over its button (the panel stops 138px short of the edge). */
.fut-tp-when { position: absolute; top: 0; left: calc(100% + 6px); width: 126px; box-sizing: border-box; display: flex; flex-direction: column; gap: 2px;
  padding: 6px 8px; border-radius: calc(4px * var(--fut-t-round, 1)); background: ${tint('raised', 92)}; color: var(--text-2); font: 12px/16px var(--body); font-variant-numeric: tabular-nums; }
.fut-tp-when > span { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.fut-tp-when-t { display: flex; align-items: center; gap: 5px; color: var(--text); font: var(--fut-t-display-weight, 600) var(--fut-t-display-stretch, condensed) 14px/18px var(--display); }
.fut-tp-when-t svg { flex: none; color: var(--muted); }
.fut-tp-when-t > span { overflow: hidden; text-overflow: ellipsis; }
.fut-tp-when-sum { color: var(--label); }
/* Chips past the panel's foot (issue 373, makeRoom in index.ts): first tighter ledger rows… */
.fut-tp.fut-tp-tight { gap: 4px; bottom: 2px; }
.fut-tp-tight .fut-tp-grid > span { padding-top: 1px; padding-bottom: 1px; }
/* …then a taller panel, the game's description text moved down as much. */
#technologydetails.fut-tp-spill .content { padding-bottom: var(--fut-tp-spill); z-index: 2; }
#technologydetails.fut-tp-spill .description .txt_box { margin-top: var(--fut-tp-spill); }
.fut-tp-chip { display: inline-flex; align-items: center; gap: 5px; height: 22px; box-sizing: border-box; padding: 0 8px; border: 1px solid transparent; border-radius: calc(4px * var(--fut-t-round, 1));
  background: ${tint('raised', 92)}; color: var(--text-2); font: 12px/20px var(--body); font-variant-numeric: tabular-nums; white-space: nowrap; max-width: 100%; overflow: hidden; text-overflow: ellipsis; }
.fut-tp-chip svg { flex: none; color: var(--muted); }
.fut-tp-energy svg { color: var(--energy); } .fut-tp-start svg { color: var(--accent); }
.fut-tp-disc { color: var(--muted); }
.fut-tp-pop svg { color: #E58CDB; }
.fut-tp-lack { border-color: var(--warn); color: var(--warn); } .fut-tp-lack svg { color: var(--warn); }
.fut-tp-sat { border-color: color-mix(in srgb, ${RES_COLORS.energy} 35%, transparent); color: var(--energy); cursor: pointer; } .fut-tp-sat svg { color: var(--energy); }
@media (hover: hover) and (pointer: fine) { .fut-tp-sat:hover { border-color: var(--energy); } }
.fut-tp-lab { border-color: var(--accent-line); color: var(--text, var(--text-2)); }
.fut-tp-sat-link { display: inline-flex; max-width: 100%; text-decoration: none; }
/* Tools over the picture: one stepper (− / the jump printed large / +) and the plan button with its word,
   as the board's rung track. Filled pawn yellow to add; outlined with a tick once it is in the plan. */
.fut-tp-tools { position: absolute; top: 4px; left: 4px; right: 4px; display: flex; gap: 4px; z-index: 2; }
#technologydetails .fut-tp-btn { height: 26px; display: flex; align-items: center; justify-content: center; gap: 4px; padding: 0 6px; margin: 0;
  border: 0; border-radius: calc(4px * var(--fut-t-round, 1)); background: ${tint('raised', 92)}; color: var(--text-2); font: var(--fut-t-display-weight, 600) var(--fut-t-display-stretch, condensed) 13px var(--display); cursor: pointer; }
#technologydetails .fut-tp-btn:hover:not(:disabled) { background: ${tint('hover', 96)}; color: var(--text); }
#technologydetails .fut-tp-btn:disabled { color: var(--quiet); cursor: default; }
#technologydetails .fut-tp-btn:focus-visible { outline: 2px solid var(--accent); outline-offset: 1px; }
#technologydetails .fut-tp-stepper { flex: 1; min-width: 0; display: flex; gap: 2px; }
#technologydetails .fut-tp-step { flex: none; width: 26px; padding: 0; }
#technologydetails .fut-tp-range { flex: 1; min-width: 0; gap: 5px; color: var(--text); }
#technologydetails .fut-tp-range:disabled { color: var(--text); }
#technologydetails .fut-tp-range b { font: var(--fut-t-display-weight, 600) var(--fut-t-display-stretch, condensed) 15px var(--display); }
#technologydetails .fut-tp-range .fut-tp-arrow { color: var(--label); font-weight: 400; }
#technologydetails .fut-tp-range .fut-tp-to { color: var(--accent); }
#technologydetails .fut-tp-plan { flex: none; padding: 0 9px 0 7px; background: var(--accent); color: var(--on-accent); }
@media (hover: hover) and (pointer: fine) { #technologydetails .fut-tp-plan:hover:not(:disabled) { background: var(--accent-hi); color: var(--on-accent); } }
#technologydetails .fut-tp-plan.on { background: ${tint('raised', 92)}; box-shadow: inset 0 0 0 1px var(--accent); color: var(--accent); }
#technologydetails .fut-tp-plan.on:hover { background: ${tint('hover', 96)}; color: var(--accent); }
/* Our amount (for the plan) over the picture: same dark field as the game's one, beating the game's input skin. */
/* The game's field stays (it is what the game reads to build) but ours is the one shown. */
#technologydetails .fut-tp-gamefield { display: none !important; }
#technologydetails .fut-tp-tools .fut-tp-amount { flex: 1; min-width: 0; }
#technologydetails .fut-tp-tools .fut-tp-amount, #technologydetails .build_amount .fut-tp-amount { flex: 1 0 84px; min-width: 84px; height: 26px; box-sizing: border-box; margin: 0; padding: 0 5px; border: 0; border-radius: calc(4px * var(--fut-t-round, 1));
  background: ${tint('raised', 92)} none; color: var(--text); font: var(--fut-t-display-weight, 600) var(--fut-t-display-stretch, condensed) 15px var(--display); text-align: right; box-shadow: none; }
#technologydetails .fut-tp-tools .fut-tp-amount:focus, #technologydetails .build_amount .fut-tp-amount:focus { outline: none; box-shadow: inset 0 0 0 1px var(--accent); }
`;

export const PLANNER_CSS = `
:host { --panel-w: 820px; }
.head .act { flex: none; }
.kpis { grid-template-columns: repeat(3, minmax(0, 1fr)); }
.kpi-line { display: flex; gap: 12px; font: 700 14px/18px var(--mono); }
.kpi.warn .label { color: var(--warn); }
.kpi.ok .label { color: var(--ok); }
.okv { color: var(--ok); }
.groups { display: flex; flex-direction: column; gap: 3px; }
/* One tile per technology, the planet menu's rows. */
.group { border: 1px solid var(--line); border-radius: calc(7px * var(--fut-t-round, 1)); background: var(--raised); overflow: hidden; }
.ghead, .grow { display: grid; grid-template-columns: 28px minmax(0, 1fr) 70px 70px 70px 68px; gap: 8px; align-items: center; padding: 4px 6px; }
.grow { grid-template-columns: minmax(0, 1fr) 70px 70px 70px 68px; min-height: 26px; padding: 2px 6px 2px 42px; border-top: 1px solid var(--line-soft); background: var(--surface); }
.ghead.clickable .gname { cursor: pointer; }
@media (hover: hover) and (pointer: fine) { .ghead.clickable .gname:hover .gtitle { color: var(--accent); } }
.gname { display: flex; flex-direction: column; min-width: 0; }
.gtitle { font-weight: 700; color: var(--text); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.gmeta { color: var(--muted); font-size: 11px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.gbody { display: flex; gap: 8px; align-items: baseline; min-width: 0; color: var(--text-2); }
.gbody > span:first-child { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.lv { color: var(--accent); font-size: 11px; white-space: nowrap; }
.num { text-align: right; font-family: var(--mono); white-space: nowrap; }
.num.short { color: var(--warn) !important; }
.acts { display: flex; justify-content: flex-end; align-items: center; gap: 2px; min-width: 0; }
.ib, .x { width: 22px; height: 22px; padding: 0; display: inline-flex; align-items: center; justify-content: center; border: 1px solid transparent; border-radius: calc(5px * var(--fut-t-round, 1)); background: none; color: var(--muted); cursor: pointer; font: 11px var(--body); }
@media (hover: hover) and (pointer: fine) { .ib:hover { border-color: var(--accent); color: var(--text); } }
.ib.bring { color: var(--warn); }
@media (hover: hover) and (pointer: fine) { .x:hover { border-color: var(--bad); color: var(--bad); } }
.ib.copy.on { border-color: var(--accent); color: var(--text); }
.copyrow { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; padding: 6px 10px 8px 14px; border-top: 1px dashed var(--line); }
.copy-label { color: var(--muted); font-size: 12px; }
.pchip.copy-to, .pchip.copy-all { padding: 0 8px; font-family: inherit; }
.pchip.copy-to b, .pchip.copy-all b { color: var(--ok); font: 700 11px var(--mono); }
.pchip.copy-to:disabled { opacity: 0.45; cursor: default; border-color: var(--line); color: var(--muted); }
.pchip.copy-to:disabled b { color: var(--muted); }
.pchip.copy-all { border-color: var(--accent); }
.sent { display: inline-flex; color: var(--accent); }
.okmark { display: inline-flex; width: 22px; justify-content: center; color: var(--ok); }
/* By planet | by technology. */
.seg { align-self: flex-start; display: inline-flex; border: 1px solid var(--line); border-radius: calc(7px * var(--fut-t-round, 1)); overflow: hidden; }
.seg button { height: 26px; padding: 0 12px; border: 0; background: var(--bg); color: var(--muted); font: 12px var(--body); cursor: pointer; }
.seg button + button { border-left: 1px solid var(--line); }
@media (hover: hover) and (pointer: fine) { .seg button:hover { color: var(--text); } }
.seg button[aria-pressed="true"] { background: var(--accent-soft); color: var(--text); font-weight: 700; box-shadow: inset 0 -2px 0 var(--accent); }
/* Planet view: one line per planet. Who, what is planned (a picture and a level each, picked with a
   click), what it costs, the one button that brings it. Tiles sit flush, as rows of one list. */
.groups:has(.group.body) { gap: 0; border: 1px solid var(--line); border-radius: calc(7px * var(--fut-t-round, 1)); overflow: hidden; }
.group.body { border: 0; border-radius: 0; }
.group.body + .group.body { border-top: 1px solid var(--line-soft); }
.group.body .ghead, .group.body .grow { grid-template-columns: minmax(130px, 1fr) minmax(0, 1.1fr) 62px 62px 62px 172px; min-height: 32px; padding: 2px 6px 2px 10px; }
@media (hover: hover) and (pointer: fine) { .group.body .ghead:hover { background: var(--line); } }
.group.body .gtitle { display: flex; align-items: center; gap: 5px; font-weight: 700; }
.group.body .gtitle svg { flex: none; color: var(--muted); }
.pchips { display: flex; flex-wrap: wrap; align-items: center; gap: 3px; min-width: 0; }
.pchip { display: inline-flex; align-items: center; gap: 5px; height: 24px; padding: 0 7px 0 2px; border: 1px solid var(--line); border-radius: calc(5px * var(--fut-t-round, 1)); background: var(--surface); color: var(--text-2); font: 12px var(--mono); cursor: pointer; }
@media (hover: hover) and (pointer: fine) { .pchip:hover { border-color: var(--accent); color: var(--text); } }
.pchip[aria-pressed="true"] { border-color: var(--accent); background: var(--accent-soft); color: var(--text); font-weight: 700; }
.group.body .grow { background: var(--surface); border-top: 1px solid var(--line-soft); }
.group.body .grow .gbody { grid-column: 1 / span 1; }
.bring-all { display: inline-flex; align-items: center; gap: 6px; min-width: 0; max-width: 100%; height: 24px; padding: 0 9px; border: 1px solid var(--warn); border-radius: calc(6px * var(--fut-t-round, 1)); background: ${tint('amber', 10)}; color: var(--warn); font: 700 12px var(--body); white-space: nowrap; cursor: pointer; }
/* The label never spills over the figures beside it: a longer one ends with … (the whole text is in the title). */
.bring-all span { min-width: 0; overflow: hidden; text-overflow: ellipsis; }
.bring-all:hover { background: ${tint('amber', 20)}; color: var(--text); }
button.gbody { align-items: center; padding: 2px 6px 2px 2px; border: 1px solid transparent; border-radius: calc(5px * var(--fut-t-round, 1)); background: none; font: 12px var(--body); text-align: left; cursor: pointer; }
@media (hover: hover) and (pointer: fine) { button.gbody:hover { border-color: var(--line); color: var(--text); } }
.grow.pick.on { background: var(--accent-soft); box-shadow: inset 3px 0 0 var(--accent); }
.grow.pick.on button.gbody { color: var(--text); font-weight: 700; }
/* Planet view sections: to supply, arriving, unknown, ready. The caption says what the numbers are. */
.sec { display: grid; grid-template-columns: minmax(130px, 1fr) minmax(0, 1.1fr) 62px 62px 62px 172px; gap: 8px; align-items: center; padding: 5px 6px 4px 10px; background: var(--bg); color: var(--muted); font: 700 11px var(--body); }
.group.body + .sec { border-top: 1px solid var(--line); }
.sec-name { grid-column: 1 / span 2; color: var(--text-2); }
.sec-missing .sec-name { color: var(--warn); }
.sec-ready .sec-name { color: var(--ok); }
.sec-arriving .sec-name { color: var(--accent); }
.sec-col { grid-column: 3 / span 3; text-align: right; font-weight: 400; }
/* The body whose badge opened the window. */
.group.body.focus { box-shadow: inset 3px 0 0 var(--accent); background: var(--accent-soft); }
.group.body.focus .gtitle { color: var(--accent); }
.group.body:focus { outline: none; }
.bring-all:focus-visible { outline: 2px solid var(--accent); outline-offset: 1px; }
/* Levels queued in the game, resources held back. */
.pchip.qchip { border-style: dashed; background: none; color: var(--muted); cursor: default; }
@media (hover: hover) and (pointer: fine) { .pchip.qchip:hover { border-color: var(--line); color: var(--muted); } }
/* Under way: paid for, it leaves the plan when it is built. */
.pchip.qchip.run, .pchip.qchip.run:hover, .run .qtag { border-style: solid; border-color: var(--ok); color: var(--ok); }
.grow.queued .gbody { align-items: center; padding-left: 2px; color: var(--muted); white-space: nowrap; }
.grow.queued .gbody > span { white-space: nowrap; }
.qtag { padding: 0 5px; border: 1px dashed var(--line); border-radius: calc(4px * var(--fut-t-round, 1)); color: var(--muted); font-size: 11px; white-space: nowrap; }
@container (max-width: 640px) { .kpis { grid-template-columns: 1fr; } }
/* A narrow window (phone): the planet line needs about 560px, so it stacks. Name on top, the planned
   things under it, then the three figures with the buttons at their right. Section captions wrap. */
@container (max-width: 600px) {
  .group.body .ghead, .group.body .grow { grid-template-columns: repeat(3, minmax(0, 1fr)) auto; row-gap: 6px; padding: 6px 6px 6px 10px; }
  .group.body .ghead > .gname, .group.body .ghead > .pchips, .group.body .grow > .gbody { grid-column: 1 / -1; }
  .group.body .grow > .gbody + span:empty { display: none; }
  .group.body .ghead > .acts, .group.body .grow > .acts { grid-column: 4; }
  .sec { grid-template-columns: minmax(0, 1fr); row-gap: 2px; }
  .sec-name, .sec-col { grid-column: 1; text-align: left; }
}
`;
