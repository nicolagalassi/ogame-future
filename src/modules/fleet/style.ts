import { MISSION_TONES, PAGE_TOKENS, STATE_COLORS, themed, tint, toneRules, WINDOW_TOKENS_NO_LINES } from '../../core/sheet';

/** The action tiles with a colour of their own (every kind in MISSION_TONES). */
const TONED = Object.keys(MISSION_TONES).map((k) => `.fut-fact[data-mode="${k}"]`).join(', ');

/** Styles for the action bars on the game's fleet page (scoped by fut- class names). */
export const FLEET_CSS = `
/* Window tokens (core/sheet.ts) for every surface this sheet styles. */
.fut-fbar, .fut-fhelp, .fut-fmenu, .fut-frow, .fut-facts, .fut-fact, .fut-fsecond, .fut-fskip, #fleet1, .fut-mainship, .fut-finv, .fut-fedit, .fut-ftool, .fut-frules, .fut-fread, .fut-fask, .fut-fask-q, .fut-fask-b, .fut-finfo, .fut-fsend, .fut-fdest, .fut-fres, .fut-fin, .fut-fpick, .fut-fseg, .fut-fresin, .fut-fchips, .fut-fclear, .fut-fall, .fut-fcap, .fut-fexpwarn, .fut-fcargo, .fut-fcl, .fut-fcaret, .fut-fcollect, .fut-fmhead, .fut-fmsub, .fut-fmain { ${WINDOW_TOKENS_NO_LINES} }
/* The fleet bar speaks the inbox's language: Verdana 11px, tabular numbers, one set of tokens. */
.fut-fbar, .fut-fmenu {
  ${PAGE_TOKENS} --line: var(--line-strong); --line-soft: ${themed('line-soft')};
  /* The player's board (DESIGN.md): buttons are fields printed on the board, the one in use marked by the pawn's edge. */
  --tile: var(--surface); --tile-hi: var(--hover); --tile-line: var(--line-strong); --ico: var(--txt); --ico-hi: var(--hi);
  --track: ${themed('faint')}; --knob-on: var(--on-accent); --on-line: var(--accent-line); --on-bg: var(--accent-soft); --field: var(--bg);
  --display: Bahnschrift, "DIN Alternate", "Roboto Condensed", "sans-serif-condensed", "Liberation Sans Narrow", "Arial Narrow", "DejaVu Sans Condensed", sans-serif;
}
.fut-fbar {
  display: flex; flex-direction: column; gap: 8px; margin: 6px 10px; padding: 8px; min-width: 0; box-sizing: border-box;
  border: 0; border-radius: calc(6px * var(--fut-t-round, 1)); background: var(--raised);
  font: 11px/1.35 Verdana, Arial, sans-serif; color: var(--txt); font-variant-numeric: tabular-nums;
}
.fut-fbar button { font: inherit; cursor: pointer; }
.fut-fbar button:focus-visible, .fut-fmenu button:focus-visible { outline: 2px solid var(--accent); outline-offset: 1px; }

/* Two rows: what to send (and the editors), then what to keep back (and the readout). */
.fut-frow { display: flex; align-items: center; gap: 8px; min-width: 0; }

/* Actions: a hotbar of filled icons on solid tiles, the key in the corner. Dashed = still to set up.
   Silver on slate; only the three kinds Future runs whole carry a colour, as on the touch bar. */
.fut-facts { display: flex; flex-wrap: wrap; align-items: center; gap: 4px; }
.fut-fact {
  position: relative; flex: none; display: inline-flex; flex-direction: column; align-items: center; justify-content: center; gap: 3px; width: 68px; height: 48px; padding: 4px 4px 3px;
  border: 0; border-radius: calc(4px * var(--fut-t-round, 1)); background: var(--tile); color: var(--ico);
}
@media (hover: hover) and (pointer: fine) { .fut-fact:hover { background: var(--tile-hi); color: var(--ico-hi); } }
.fut-fact:active { transform: translateY(1px); }
.fut-fact .ico { display: inline-flex; }
/* Every action in its colour (core/sheet MISSION_TONES): Trasporto and Schiera as the game's own mission buttons,
   expedition blue, fleetsave violet, Ultima orange, Accentra green. Icon and a bottom line in the colour, the tile
   faintly tinted; the name stays silver, readable. */
${toneRules((k) => `.fut-fact[data-mode="${k}"]`)}
${TONED} {
  background: color-mix(in srgb, var(--tone) 12%, var(--tile)); box-shadow: inset 0 -2px 0 var(--tone); }
${TONED.split(', ').map((x) => `${x} .ico`).join(', ')} { color: var(--tone); }
${TONED.split(', ').map((x) => `${x}:hover`).join(', ')} {
  background: color-mix(in srgb, var(--tone) 22%, var(--tile-hi)); }
/* The name under the icon: what the button does, readable without pointing at it. Every tile is as wide as
   the longest name in the four languages (Stationieren, 59px), so the row reads as one even set. */
.fut-fact .name { max-width: 100%; overflow: hidden; text-overflow: ellipsis; font: var(--fut-t-display-weight, 600) var(--fut-t-display-stretch, condensed) 12px/1 var(--display); white-space: nowrap; color: inherit; }
/* Zone labels: what a group of buttons is for, printed once at its head. */
.fut-fzone { color: var(--label); font: var(--fut-t-display-weight, 600) var(--fut-t-display-stretch, condensed) 13px var(--display); white-space: nowrap; }
/* «?» beside a zone's name: what the zone does (modules/guide). Quiet until pointed at. */
.fut-fzone { display: inline-flex; align-items: center; gap: 2px; }
.fut-fhelp { display: inline-flex; align-items: center; justify-content: center; width: 20px; height: 20px; padding: 0; border: 0; border-radius: calc(4px * var(--fut-t-round, 1));
  background: none; color: var(--dim); cursor: pointer; }
@media (hover: hover) and (pointer: fine) { .fut-fhelp:hover { color: var(--hi); background: var(--tile-hi); } }
.fut-fhelp:focus-visible { outline: 2px solid var(--accent); outline-offset: 1px; }
@media (pointer: coarse) { .fut-fhelp { width: 30px; height: 30px; margin: -5px 0; } }
.fut-fzonebox { display: inline-flex; flex-direction: column; gap: 4px; }
.fut-ftiles { display: inline-flex; gap: 4px; }
.fut-fgroup .fut-fzone { margin-right: 4px; }
.fut-fact kbd { position: absolute; top: 3px; right: 4px; color: var(--dim); font: 11px/11px Verdana, Arial, sans-serif; }
@media (hover: hover) and (pointer: fine) { .fut-fact:hover kbd { color: var(--mute); } }
.fut-fact.dim { background: none; box-shadow: none; outline: 1px dashed var(--line-strong); outline-offset: -1px; color: var(--dim); }
/* Secondary tools (moon, expedition collection): set apart and quieter. */
.fut-fsecond { display: inline-flex; gap: 4px; margin-left: 6px; padding-left: 12px; border-left: 2px solid var(--bg); }
.fut-fsecond .fut-fact { background: none; box-shadow: inset 0 0 0 1px var(--line-strong); color: var(--mute); }
@media (hover: hover) and (pointer: fine) { .fut-fsecond .fut-fact:hover { background: var(--tile); color: var(--ico-hi); } }
.fut-fsecond .fut-fact[data-mode="collect"] { box-shadow: inset 0 -2px 0 var(--tone), inset 0 0 0 1px var(--line-strong); }
.fut-fskip { display: contents; }
.fut-fskip[hidden] { display: none; }
/* Salta: the one action of the round row, printed in the pawn's colour. */
.fut-fchip.fut-fgo { border-color: var(--accent-line); color: var(--hi); }
.fut-fchip.fut-fgo .ico { color: var(--accent); opacity: 1; }
.fut-fchip.fut-fgo kbd { color: var(--dim); font: 11px Verdana, Arial, sans-serif; }
.fut-fbar[hidden] { display: none; }
/* The game's ships in two rows: combat five across, civil three across, side by side (the game's 80px tiles;
   it puts four and three across, and the combat ships need three rows). Nicola, 2026-12-10. */
#fleet1 #technologies #battleships { width: 412px; }
#fleet1 #technologies #civilships { width: 252px; }
#fleet1 #technologies #battleships ul, #fleet1 #technologies #civilships ul { padding: 0 6px; }
/* Main cargo ship, picked on the ship itself (top right; the game keeps the top left). */
#fleet1 #technologies li[data-technology] { position: relative; }
.fut-mainship { position: absolute; top: 2px; right: 2px; z-index: 2; width: 20px; height: 20px; padding: 0; display: inline-flex; align-items: center; justify-content: center; border: 1px solid var(--accent-soft); border-radius: calc(5px * var(--fut-t-round, 1)); background: ${tint('veil', 85)}; color: var(--muted); cursor: pointer; opacity: 0.75; }
.fut-mainship:hover { opacity: 1; color: var(--hi); border-color: var(--accent); }
.fut-mainship.on { opacity: 1; color: var(--surface); background: var(--accent); border-color: var(--accent); cursor: default; }
/* "Opens a list" mark, in the corner where the others have their key. */
.fut-fact .more-mark { position: absolute; right: 3px; bottom: 3px; width: 0; height: 0; border-left: 5px solid transparent; border-bottom: 5px solid currentColor; opacity: 0.7; }

/* On the game's ship tiles: inverts that ship's selection. */
#fleet1 #technologies li[data-technology] { position: relative; }
.fut-finv { position: absolute; top: 2px; left: 2px; z-index: 3; display: inline-flex; align-items: center; justify-content: center; width: 20px; height: 20px; padding: 0;
  border: 1px solid var(--line-strong); border-radius: calc(4px * var(--fut-t-round, 1)); background: rgba(8, 13, 20, 0.85); color: var(--txt); cursor: pointer; opacity: 0.75; }
.fut-finv:hover, .fut-finv:focus-visible { opacity: 1; border-color: var(--line-hover); color: var(--hi); }
@media (pointer: coarse) { .fut-finv { width: 26px; height: 26px; opacity: 1; } .fut-mainship { width: 26px; height: 26px; } }

/* Editors, pushed to the far end of the first row: on the tiles' line (not centred on label + tiles, which left
   them floating half a label too high, Nicola) and as tall as the tiles. */
.fut-fedit { display: inline-flex; gap: 2px; margin-left: auto; align-self: flex-end; }
.fut-fedit .fut-ftool { height: 48px; }
.fut-ftool { display: inline-flex; align-items: center; justify-content: center; gap: 6px; min-width: 32px; height: 32px; padding: 0 10px 0 8px; border: 0; border-radius: calc(5px * var(--fut-t-round, 1));
  background: var(--tile); box-shadow: inset 0 0 0 1px var(--line-strong); color: var(--ico-hi); cursor: pointer; }
.fut-ftool .name { font: var(--fut-t-display-weight, 600) var(--fut-t-display-stretch, condensed) 12px/1 var(--display); white-space: nowrap; color: var(--hi); }
@media (hover: hover) and (pointer: fine) { .fut-ftool:hover { background: var(--tile-hi); color: var(--hi); } }
.fut-ftool:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }

/* Rules: the rule's icon beside a switch track, so on and off read without a word. */
.fut-frules { flex: 1; display: flex; flex-wrap: wrap; align-items: center; gap: 6px 18px; min-width: 0; }
/* Riserve and Giro one under the other, in two shared columns: the labels in the first, as wide as the
   longer one, the switches in the second, so both rows of chips start on the same line (Nicola). */
.fut-freserves .fut-frules { display: grid; grid-template-columns: max-content minmax(0, 1fr); align-items: start; gap: 6px 8px; }
.fut-freserves .fut-frules > .fut-fgroup { display: grid; grid-column: 1 / -1; grid-template-columns: subgrid; align-items: start; }
.fut-freserves .fut-frules > .fut-fgroup > .fut-fzone { margin-right: 0; }
/* Regole beside the first row, not floating halfway down a row of chips that wrapped. */
.fut-freserves .fut-frow > .fut-frules-open { align-self: flex-start; }
/* Reserves and round: a strip of their own under the ships, apart from the actions. */
.fut-freserves { margin-top: 8px; }
.fut-fgroup { display: inline-flex; flex-wrap: wrap; align-items: center; gap: 4px; max-width: 100%; }
/* A labelled group: the label stays on the first line, the switches wrap in their own column beside it. */
.fut-fgroup:has(> .fut-fchips) { flex-wrap: nowrap; align-items: flex-start; }
.fut-fgroup > .fut-fzone { line-height: 28px; }
.fut-fchips { display: flex; flex-wrap: wrap; align-items: center; gap: 4px; min-width: 0; }
/* A rule as a printed chip: pip filled when on, its name, what it keeps back. Off = outline only. */
.fut-fchip { display: inline-flex; align-items: center; gap: 6px; height: 28px; padding: 0 10px 0 8px; border: 1px solid var(--tile-line); border-radius: calc(4px * var(--fut-t-round, 1)); background: none; color: var(--mute); }
.fut-fchip .ico { display: inline-flex; opacity: 0.8; }
.fut-fchip b { font: var(--fut-t-display-weight, 600) var(--fut-t-display-stretch, condensed) 12px var(--display); }
.fut-fchip .val { color: var(--dim); }
/* The chip's switch: the same as in the settings (core/sheet .sw-track), a size smaller to sit in a 28px chip. */
.fut-fchip .pip { position: relative; flex: none; width: 24px; height: 14px; border-radius: calc(7px * var(--fut-t-round, 1)); background: var(--track); transition: background-color 120ms ease-out; }
.fut-fchip .pip::after { content: ""; position: absolute; top: 2px; left: 2px; width: 10px; height: 10px; border-radius: 50%; background: var(--txt); transition: transform 120ms ease-out; }
@media (hover: hover) and (pointer: fine) { .fut-fchip:hover { border-color: var(--line-hover); color: var(--hi); } }
.fut-fchip[aria-checked="true"] { border-color: var(--accent-line); background: var(--tile-hi); color: var(--hi); }
.fut-fchip[aria-checked="true"] .pip { background: var(--accent); }
.fut-fchip[aria-checked="true"] .pip::after { transform: translateX(10px); background: var(--knob-on); }
.fut-fchip[aria-checked="true"] .val { color: var(--txt); }
.fut-fchip .toks { display: inline-flex; gap: 8px; }
.fut-fchip .toks > span { display: inline-flex; align-items: center; gap: 3px; }
.fut-fbar .tok { display: inline-flex; flex: none; vertical-align: -2px; }
.fut-fbar .tok svg { display: block; }
.fut-fbar .tok.m { color: var(--m); } .fut-fbar .tok.c { color: var(--c); } .fut-fbar .tok.d { color: var(--d); }

/* Readout: the last outcome, or what the control under the pointer does. Two lines at most, in a box of
   fixed size: one line or two (or a long word) never moves the page. In the reserves strip it sits in a
   column, where flex: 1 used to replace the height with the text's own (one line or two). */
.fut-fread { flex: 1 1 0; min-width: 0; width: 100%; max-width: 100%; height: 30px; min-height: 30px; max-height: 30px; box-sizing: border-box; overflow: hidden; display: flex; align-items: center; }
.fut-fbar > .fut-fread { flex: none; }
.fut-fread span { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow: hidden; min-width: 0; overflow-wrap: anywhere; }
.fut-fread .tip { color: var(--mute); }
/* Speed changed during a round: "also for the next ones?", with its two answers. */
.fut-fask { flex: none; display: flex; align-items: center; gap: 6px; height: 30px; padding: 0 4px 0 10px; border: 1px solid #6B5A1E; border-radius: calc(8px * var(--fut-t-round, 1)); background: ${tint('amber', 8)}; }
.fut-fask[hidden] { display: none; }
.fut-fask-q { color: #F5D9A0; white-space: nowrap; }
.fut-fask-b { height: 22px; padding: 0 10px; border: 1px solid var(--line-strong); border-radius: calc(5px * var(--fut-t-round, 1)); background: var(--surface); color: var(--text-2); font: 12px Arial, Helvetica, sans-serif; cursor: pointer; }
.fut-fask-b.yes { border-color: var(--warn); color: var(--warn); font-weight: 700; }
.fut-fask-b:hover { color: ${themed('glare')}; border-color: var(--accent); }
.fut-fask-b:focus-visible { outline: 1px solid var(--accent); outline-offset: 1px; }
.fut-fread .tip b { color: var(--hi); }
.fut-fread .tip:empty { display: none; }
.fut-fread .tip:not(:empty) + .fut-finfo { display: none; }
.fut-finfo { color: var(--mute); }
.fut-finfo.err { color: var(--neg); }

/* Trasporto / Schiera on: the tile stays lit until pressed again. */
.fut-fact[aria-pressed="true"], .fut-fact.used { background: var(--tile-hi); box-shadow: inset 0 3px 0 var(--accent); color: var(--ico-hi); }
${TONED.split(', ').map((x) => `${x}.used, ${x}[aria-pressed="true"]`).join(', ')} {
  background: color-mix(in srgb, var(--tone) 22%, var(--tile-hi)); box-shadow: inset 0 3px 0 var(--accent), inset 0 -2px 0 var(--tone); }
.fut-fsecond .fut-fact.used { box-shadow: inset 0 3px 0 var(--accent), inset 0 0 0 1px var(--line-strong); }
.fut-fact[aria-pressed="true"] kbd, .fut-fact.used kbd { color: var(--accent); }

/* Their panel: destination over resources, labels in one column; the cargo tiles on the right, as tall as both rows. */
.fut-fsend {
  display: grid; grid-template-columns: auto minmax(0, 1fr) auto; align-items: center; gap: 6px 10px;
  padding: 8px 8px 8px 10px; border: 1px solid var(--line); border-radius: calc(6px * var(--fut-t-round, 1)); background: var(--surface);
}
.fut-fsend .lbl { grid-column: 1; color: var(--mute); }
.fut-fdest { grid-column: 2; grid-row: 1; display: inline-flex; align-items: center; gap: 3px; }
/* Metal, crystal and deuterium one under the other, «all» and the eraser beside deuterium (Nicola, 2026-12-09). */
.fut-fres { grid-column: 2; grid-row: 2; display: grid; grid-template-columns: repeat(2, max-content); justify-content: start; align-items: center; gap: 4px 6px; }
.fut-fresin { grid-column: 1; }
.fut-fresact { grid-column: 2; grid-row: 3; display: inline-flex; align-items: center; gap: 4px; }
.fut-fdest .colon { color: var(--dim); }
.fut-fdest .fut-fpick { margin: 0 4px 0 2px; }
.fut-fin { box-sizing: border-box; height: 26px; padding: 0 6px; border: 1px solid var(--line); border-radius: calc(5px * var(--fut-t-round, 1)); background: var(--field); color: var(--hi); font: 11px/1 Verdana, Arial, sans-serif; font-variant-numeric: tabular-nums; }
.fut-fin::placeholder { color: var(--dim); }
.fut-fin:focus { outline: none; border-color: var(--accent); }
.fut-fin.bad { border-color: var(--neg); }
.fut-fin.g, .fut-fin.p { width: 34px; text-align: center; }
.fut-fin.s { width: 46px; text-align: center; }
.fut-fin.amount { width: calc(13ch + 14px); text-align: right; }
.fut-fpick { width: 24px; height: 26px; padding: 0; display: inline-flex; align-items: center; justify-content: center; border: 1px solid var(--line); border-radius: calc(5px * var(--fut-t-round, 1)); background: var(--tile); color: var(--mute); }
@media (hover: hover) and (pointer: fine) { .fut-fpick:hover { border-color: var(--line-hover); color: var(--hi); } }
.fut-fseg { display: inline-flex; border: 1px solid var(--line); border-radius: calc(5px * var(--fut-t-round, 1)); overflow: hidden; }
.fut-fseg button { display: inline-flex; align-items: center; justify-content: center; gap: 6px; min-width: 30px; height: 24px; padding: 0 7px; border: 0; background: none; color: var(--dim); }
.fut-fseg button + button { border-left: 1px solid var(--line); }
@media (hover: hover) and (pointer: fine) { .fut-fseg button:hover { color: var(--txt); } }
.fut-fseg button[aria-pressed="true"] { background: var(--tile-hi); box-shadow: inset 0 2px 0 var(--accent); color: var(--hi); font-weight: bold; }
.fut-fresin { display: inline-flex; align-items: center; gap: 2px; }
.fut-fresin .sym { display: inline-flex; align-items: center; justify-content: center; width: 24px; height: 26px; padding: 0; border: 1px solid transparent; border-radius: calc(5px * var(--fut-t-round, 1)); background: none; }
@media (hover: hover) and (pointer: fine) { .fut-fresin .sym:hover { border-color: var(--line); background: var(--tile); } }
.fut-fresin.metal .sym { color: var(--m); }
.fut-fresin.crystal .sym { color: var(--c); }
.fut-fresin.deuterium .sym { color: var(--d); }
.fut-fclear { width: 26px; height: 26px; padding: 0; display: inline-flex; align-items: center; justify-content: center; border: 1px solid var(--line); border-radius: calc(5px * var(--fut-t-round, 1)); background: var(--tile); color: var(--mute); }
@media (hover: hover) and (pointer: fine) { .fut-fclear:hover { border-color: var(--line-hover); color: var(--hi); } }
/* «Tutto»: every resource here in the three fields, beside the eraser. */
.fut-fall { width: 24px; height: 26px; padding: 0; display: inline-flex; align-items: center; justify-content: center; border: 1px solid var(--line); border-radius: calc(5px * var(--fut-t-round, 1)); background: var(--tile); cursor: pointer; }
.fut-fall .l1 { fill: var(--m); } .fut-fall .l2 { fill: var(--c); } .fut-fall .l3 { fill: var(--d); }
@media (hover: hover) and (pointer: fine) { .fut-fall:hover { border-color: var(--line-hover); color: var(--hi); } }
/* Ships reserve on a ship tile (page 1): how many stay here, bottom left over the picture. */
#fleet1 #technologies li .fut-fkeep { position: absolute; left: 2px; bottom: 24px; z-index: 2; padding: 0 4px; border-radius: calc(3px * var(--fut-t-round, 1)); background: ${tint('veil', 88)}; color: ${themed('amber')}; font: 700 10px/14px Verdana, Arial, sans-serif; pointer-events: auto; cursor: help; }
/* Cargo room of the ships picked, in the reserves strip. */
.fut-fcap { flex: none; display: inline-flex; align-items: center; gap: 6px; margin-left: auto; padding: 4px 10px; border-radius: calc(4px * var(--fut-t-round, 1));
  background: ${tint('accent', 10)}; box-shadow: inset 0 0 0 1px ${themed('accent-line')}, 0 0 10px ${tint('accent', 18)};
  color: ${themed('accent-hi')}; font: 700 12px Verdana, Arial, sans-serif; white-space: nowrap; text-shadow: 0 0 6px ${tint('accent-hi', 35)}; }
.fut-fcap .ico { display: inline-flex; color: ${themed('accent')}; }
/* An expedition short of cargo: the room in red, the cargo ships picked outlined, a line over the send button on page 2. */
.fut-fexpwarn, #fleet1 #technologies li.fut-fshort { --neg: ${STATE_COLORS.bad}; }
.fut-fcap.short { background: color-mix(in srgb, var(--neg) 14%, transparent); box-shadow: inset 0 0 0 1px var(--neg); color: var(--neg); text-shadow: none; }
.fut-fcap.short .ico { color: var(--neg); }
#fleet1 #technologies li.fut-fshort::after { content: ''; position: absolute; inset: -3px -3px 27px; z-index: 4; pointer-events: none; border-radius: calc(4px * var(--fut-t-round, 1));
  box-shadow: inset 0 0 0 2px var(--neg), 0 0 0 1px var(--neg), 0 0 12px color-mix(in srgb, var(--neg) 70%, transparent); }
#fleet1 #technologies li.fut-fshort input { box-shadow: 0 0 0 2px var(--neg) !important; }
#fleet1 #technologies li .fut-fmissing { position: absolute; left: 50%; top: 22px; z-index: 5; transform: translateX(-50%); padding: 1px 6px; border-radius: calc(3px * var(--fut-t-round, 1)); background: var(--neg); color: ${themed('glare')}; font: 700 10px/13px Verdana, Arial, sans-serif; white-space: nowrap; pointer-events: auto; cursor: help; box-shadow: 0 1px 4px ${tint('shade', 60)}; }
.fut-fexpwarn { margin: 6px 0; padding: 6px 10px; border-radius: calc(4px * var(--fut-t-round, 1)); background: color-mix(in srgb, var(--neg) 14%, transparent); box-shadow: inset 0 0 0 1px var(--neg); color: var(--neg); font: 700 12px/1.4 Verdana, Arial, sans-serif; }
.fut-fexpwarn[hidden] { display: none; }
.fut-fcap:empty { display: none; }
.fut-ffoot { align-items: center; }
/* Resources reserve next to the game's resource field (page 2). */
.fut-fkeephost { position: relative; }
.fut-fkeepres { position: absolute; left: 2px; bottom: 2px; z-index: 2; padding: 0 4px; border-radius: calc(3px * var(--fut-t-round, 1)); background: ${tint('veil', 88)}; color: ${themed('amber')}; font: 700 10px/14px Verdana, Arial, sans-serif; white-space: nowrap; pointer-events: auto; cursor: help; }
/* Cargo tiles (CL, CP, Pathfinder, Recycler): the game's ship pictures, short name in the corner, ships going along the bottom. */
.fut-fcargo { grid-column: 3; grid-row: 1 / span 2; display: flex; align-items: center; gap: 4px; padding-left: 10px; border-left: 1px solid var(--line-soft); }
.fut-fcl { position: relative; width: 48px; height: 48px; padding: 0; overflow: hidden; border: 1px solid var(--tile-line); border-radius: calc(6px * var(--fut-t-round, 1)); background: var(--tile); color: var(--hi); }
.fut-fcl .pic { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; opacity: 0.85; }
.fut-fcl b { position: absolute; top: 2px; left: 2px; padding: 0 3px; border-radius: calc(3px * var(--fut-t-round, 1)); background: rgba(8, 13, 20, 0.8); font-size: 10px; line-height: 14px; }
.fut-fcl .n { position: absolute; left: 0; right: 0; bottom: 0; padding: 1px 0; background: rgba(8, 13, 20, 0.82); color: var(--hi); font-size: 10px; line-height: 13px; text-align: center; }
.fut-fcl .n:empty { display: none; }
@media (hover: hover) and (pointer: fine) { .fut-fcl:hover { border-color: var(--accent); } }
.fut-fcl:hover .pic { opacity: 1; }
.fut-fcl.short .n { color: var(--neg); }
.fut-fcl.none { border-style: dashed; }
.fut-fcl.none .pic { opacity: 0.3; filter: grayscale(1); }
.fut-fcl.none .n { color: var(--neg); }
/* Lit tiles: framed in the accent, their place in the mix in the top-right corner (1 used first). */
.fut-fcl { transition: transform 120ms cubic-bezier(0.23, 1, 0.32, 1); }
.fut-fcl:active { transform: scale(0.97); }
.fut-fcl[aria-pressed="true"] { border-color: var(--accent); box-shadow: inset 0 0 0 1px var(--accent); }
.fut-fcl[aria-pressed="true"] .pic { opacity: 1; }
.fut-fcl .ord { position: absolute; top: 2px; right: 2px; min-width: 14px; height: 14px; border-radius: calc(7px * var(--fut-t-round, 1)); background: var(--accent); color: var(--on-accent);
  font-size: 10px; font-style: normal; font-weight: 700; line-height: 14px; text-align: center; }
/* The planet list picks the destination (ships chosen): a crosshair on the other bodies, a dashed yellow frame (the bar's accent) on the one picked. */
#planetList.fut-fpickdest a.planetlink:not(.active), #planetList.fut-fpickdest a.moonlink:not(.active) { cursor: crosshair; }
#planetbarcomponent #planetList a.fut-fpicked { outline: 2px dashed ${themed('accent')}; outline-offset: -3px; }

/* Fingers: bigger targets, no key letters. */
@media (pointer: coarse) {
  .fut-fact { height: 52px; }
  .fut-fcaret { width: 30px; height: 46px; }
  .fut-fact kbd { display: none; }
  .fut-fact:has(kbd) .ico { margin: 0; }
  .fut-ftool { min-width: 44px; height: 44px; }
  .fut-fedit .fut-ftool { height: 52px; }
  .fut-frow { flex-wrap: wrap; }
  .fut-frules { flex-wrap: wrap; gap: 6px; }
  /* Riserve and Giro one under the other: one column of switches beside the labels. */
  .fut-fgroup > .fut-fzone { min-width: 4em; }
  .fut-fread { flex-basis: 100%; }
  .fut-fclear, .fut-fpick { height: 40px; }
  /* The fields keep the game's own look (its input[type=text] rule outranks the bare class, colours included);
     only their height follows the 40px keys beside them, on a touch screen. */
  input.fut-fin { box-sizing: border-box; height: 40px; }
  .fut-fall, .fut-fclear { width: 40px; height: 40px; }
  .fut-fsend { grid-template-columns: minmax(0, 1fr); }
  .fut-fsend .lbl { display: none; }
  .fut-fdest, .fut-fres, .fut-fcargo { grid-column: 1; grid-row: auto; }
  .fut-fcargo { padding-left: 0; border-left: 0; }
  .fut-fcl { width: 52px; height: 52px; }
  .fut-fseg button { height: 38px; min-width: 44px; }
  .fut-fsecond { margin-left: 0; padding-left: 0; border-left: 0; }
}

/* Destination list of Trasporto / Schiera. */
.fut-fmenu {
  position: fixed; z-index: 1000002; min-width: 240px; max-height: 320px; overflow-y: auto; overscroll-behavior: contain;
  display: grid; grid-template-columns: minmax(0, 1fr) 40px; gap: 2px; padding: 4px; border: 1px solid var(--line); border-radius: calc(6px * var(--fut-t-round, 1)); background: var(--bg);
  box-shadow: 0 10px 30px ${tint('shade', 60)}; font: 11px/1.35 Verdana, Arial, sans-serif;
}
.fut-fmenu .fut-fbtn {
  display: flex; align-items: center; gap: 8px; min-height: 30px; padding: 0 8px; border: 1px solid transparent; border-radius: calc(4px * var(--fut-t-round, 1)); background: var(--tile);
  color: var(--txt); font: inherit; cursor: pointer; white-space: nowrap; text-align: left;
}
.fut-fmenu .fut-fbtn small { margin-left: auto; color: var(--dim); font-size: 11px; }
.fut-fmenu .fut-fbtn.moon { justify-content: center; padding: 0; color: var(--mute); }
@media (hover: hover) and (pointer: fine) { .fut-fmenu .fut-fbtn:hover { border-color: var(--accent); background: var(--tile-hi); color: var(--hi); } }
.fut-fmenu .fut-fbtn.on { border-color: var(--warn); color: var(--warn); }
.fut-fmenu .fut-fbtn:disabled { background: none; color: var(--dim); opacity: 0.5; cursor: default; border-color: transparent; }
.fut-fmenu .fut-fbtn.moon svg { color: var(--mute); }
/* Collection menu: the two sends to the favourite, then how to pick another body (the planet list). */
.fut-fcollect { min-width: 280px; }
.fut-fmhead, .fut-fmsub { grid-column: 1 / -1; margin: 4px 4px 2px; color: var(--mute); }
.fut-fmhead { color: var(--hi); font-weight: 700; }
.fut-fmsub { margin-top: 8px; max-width: 32ch; line-height: 1.35; }
.fut-fmenu .fut-fmain { grid-column: 1 / -1; min-height: 40px; gap: 10px; }
.fut-fmain .ico { display: inline-flex; color: var(--ico); }
.fut-fmain .txt { display: flex; flex-direction: column; gap: 1px; min-width: 0; }
.fut-fmain .txt b { color: var(--hi); font-weight: 700; }
.fut-fmain .txt span { color: var(--mute); }
.fut-fmain kbd { margin-left: auto; color: var(--dim); font: 11px Verdana, Arial, sans-serif; }
.fut-fmain.dim { opacity: 0.7; }
@media (pointer: coarse) { .fut-fmenu { grid-template-columns: minmax(0, 1fr) 48px; max-height: 60vh; } .fut-fmenu .fut-fbtn { min-height: 44px; } }
@media (prefers-reduced-motion: reduce) { .fut-fact:active { transform: none; } .fut-fchip .pip, .fut-fchip .pip::after { transition: none; } }
`;

/** Settings window: inside a Shadow DOM, so the game's CSS cannot reach these rules. */
/** The rules of the planets and moons, inside the settings window (its Shadow DOM). */
export const RULES_CSS = `
.fut-frules-panel { color: var(--text-2); font-size: 12px; }
.fut-frules-panel > .fut-fnote:first-child { margin: 4px 2px 8px; }
/* Every body on one line: name, then what each rule keeps; the empty ones in the quiet dashed look. */
.fut-fbodies { display: flex; flex-direction: column; border: 1px solid var(--line); border-radius: calc(7px * var(--fut-t-round, 1)); overflow: hidden; background: var(--raised); }
.fut-fbodies .fut-fbrow + .fut-fbrow { border-top: 1px solid var(--line-soft); }
.fut-fbrow { display: grid; grid-template-columns: minmax(110px, 1.3fr) repeat(2, minmax(0, 1fr)); align-items: center; gap: 8px; min-height: 40px; padding: 4px 10px;
  border: 0; border-radius: 0; background: none; color: var(--text-2); font: 12px ${themed('body')}; text-align: left; cursor: pointer; }
@media (hover: hover) and (pointer: fine) { .fut-fbrow:not(.head):hover { background: var(--hover); } }
.fut-fbrow:active { background: var(--hover); }
.fut-fbodies.moons .fut-fbrow { grid-template-columns: minmax(110px, 1.3fr) repeat(3, minmax(0, 1fr)); }
/* Fleetsave tab: target, mission, speed, then the ships and resources it leaves home. */
.fut-fbodies.saves .fut-fbrow { grid-template-columns: minmax(110px, 1.2fr) minmax(0, 1.1fr) minmax(0, 1fr) minmax(0, .6fr) repeat(2, minmax(0, .8fr)); }
/* Planets / Moons: the settings window's own pills, each with its symbol and how many. */
.fut-fscope .seg { display: inline-flex; align-items: center; gap: 6px; height: 32px; }
.fut-fscope .seg i { font-style: normal; color: var(--muted); font-size: 11px; }
.fut-fscope .seg[aria-pressed="true"] i { color: var(--accent); }
.fut-fbrow.head:active { background: none; }
.fut-fbrow:focus-visible { outline: 2px solid var(--accent); outline-offset: -2px; }
.fut-fbrow.head { min-height: 0; padding: 6px 10px 4px; background: var(--surface); color: var(--muted); font-size: 11px; cursor: default; }
.fut-fbrow .nm { display: flex; flex-direction: column; min-width: 0; }
.fut-fbrow .nm b { overflow: hidden; color: var(--text); text-overflow: ellipsis; white-space: nowrap; }
.fut-fbrow .nm small { color: var(--muted); font-size: 11px; }
.fut-fbrow .set { color: var(--text); font-variant-numeric: tabular-nums; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.fut-fbrow .unset { color: var(--muted); font-style: italic; }
.fut-fbrow .unset.all { grid-column: 2 / -1; }
@container (max-width: 560px) {
  /* Phone: the name on its own line, then the rules side by side, each with its small label above. */
  .fut-fbrow { grid-template-columns: repeat(2, minmax(0, 1fr)); row-gap: 4px; padding: 8px 10px; }
  .fut-fbodies.moons .fut-fbrow, .fut-fbodies.saves .fut-fbrow { grid-template-columns: repeat(3, minmax(0, 1fr)); }
  .fut-fbrow .nm { grid-column: 1 / -1; flex-direction: row; align-items: baseline; gap: 8px; }
  .fut-fbrow.head { display: none; }
  .fut-fbrow .set { white-space: normal; }
  .fut-fbrow > span:not(.nm)::before { content: attr(data-l); display: block; color: var(--muted); font-size: 11px; font-style: normal; }
  .fut-fbrow .unset.all { grid-column: 1 / -1; }
  .fut-fbrow .unset.all::before { content: none; }
}
.fut-fbtop { display: flex; align-items: center; gap: 10px; margin: 2px 0 8px; }
.fut-fsaved { color: var(--ok); font-size: 11px; }
.fut-moon-ico { margin-right: 4px; vertical-align: -1px; color: var(--muted); }
.fut-fback { display: inline-flex; align-items: center; gap: 6px; }
.fut-fbtn {
  height: 28px; padding: 0 12px; border-radius: calc(7px * var(--fut-t-round, 1)); border: 1px solid var(--line-strong); background: var(--surface);
  color: var(--text); font: 12px ${themed('body')}; cursor: pointer;
}
@media (hover: hover) and (pointer: fine) { .fut-fbtn:hover { border-color: var(--accent); } }
.fut-fbtn.primary { border-color: var(--accent); background: var(--accent-soft); font-weight: 700; }
.fut-feditor h4 { margin: 0 0 4px; font-size: 14px; color: var(--text); }
.fut-feditor h5 { margin: 16px 0 6px; font-size: 12px; font-weight: 700; color: var(--text-2); }
.fut-feditor > h5:first-child { margin-top: 0; }
.fut-fgrid { display: grid; grid-template-columns: repeat(auto-fill, minmax(200px, 1fr)); gap: 4px 14px; }
.fut-ffield { display: grid; grid-template-columns: minmax(0, 1fr) 96px; align-items: center; gap: 8px; min-height: 28px; color: var(--text-2); font-size: 11px; }
.fut-ffield span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.fut-ffield select { width: 96px; }
.fut-fgrid.wide .fut-ffield { grid-template-columns: minmax(0, 1fr) 130px; }
.fut-fgrid.wide .fut-ffield select { width: 130px; }
.fut-ffield input { text-align: right; font-variant-numeric: tabular-nums; }
.fut-ffield[hidden] { display: none; }
.fut-ffield input[aria-invalid] { border-color: var(--bad); }
/* Schieramento: the own body picker over the whole row, on the grid's own columns; its button starts where the
   values of the left column start (130px + the 14px gap before the second column), as wide as it needs. */
.fut-fgrid.wide .fut-ffield.fut-fpickto { grid-column: 1 / -1; grid-template-columns: subgrid; column-gap: 14px; }
.fut-fpickto > span { grid-column: 1; max-width: calc(100% - 138px); }
.fut-fpickto > :last-child { grid-column: 2 / -1; justify-self: start; margin-left: -144px; }
.fut-fpickto .bpick, .fut-fpickto .bpick-btn { min-width: 0; max-width: 100%; }
.fut-fpickto .bpick-btn { width: 260px; }
.fut-fpickto .bpick-btn b { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
/* The grid is its own container: the picker follows how many columns the grid has (one below 414px:
   2 × 200 + the gap), not the width of the window around it. */
.fut-fgrid.wide { container: fgrid / inline-size; }
@container fgrid (max-width: 413px) {
  /* One column: the label on its line, the button under it across the row. */
  .fut-fgrid.wide .fut-ffield.fut-fpickto { grid-template-columns: minmax(0, 1fr); gap: 4px; }
  .fut-fpickto > span { max-width: none; }
  .fut-fpickto > :last-child { grid-column: 1; justify-self: stretch; margin-left: 0; }
  .fut-fpickto .bpick, .fut-fpickto .bpick-btn { width: 100%; }
}
.fut-ffield input, .fut-ffield select {
  height: 26px; padding: 0 6px; border-radius: calc(6px * var(--fut-t-round, 1)); border: 1px solid var(--line-strong); background: var(--surface); color: var(--text); font: 12px ${themed('body')};
}
.fut-ffield input:focus, .fut-ffield select:focus { outline: none; border-color: var(--accent); }
.fut-fcheck { display: flex; align-items: center; gap: 6px; color: var(--text-2); font-size: 12px; align-self: end; min-height: 26px; }
.fut-freserve { margin-top: 6px; border: 1px solid var(--line); border-radius: calc(7px * var(--fut-t-round, 1)); background: var(--raised); }
.fut-freserve[open] { padding-bottom: 10px; }
.fut-frulebody { padding: 0 12px; }
.fold { display: inline-flex; color: var(--muted); transform: rotate(-90deg); transition: transform 120ms ease-out; }
.fut-freserve[open] .fold { transform: none; }
@media (prefers-reduced-motion: reduce) { .fold { transition: none; } }
.fut-freserve h5 { margin: 0; }
.fut-frulehead { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; min-height: 40px; padding: 0 12px; cursor: pointer; list-style: none; }
.fut-frulehead::-webkit-details-marker { display: none; }
.fut-frulehead:focus-visible { outline: 1px solid var(--accent); outline-offset: -1px; border-radius: calc(7px * var(--fut-t-round, 1)); }
.fut-fruleico { display: inline-flex; color: var(--accent); }
input[type="checkbox"] { accent-color: var(--accent); }
.fut-fbadge { padding: 1px 7px; border-radius: calc(9px * var(--fut-t-round, 1)); border: 1px solid var(--line-strong); color: var(--muted); font-size: 11px; cursor: default; }
.fut-fbadge.on { border-color: var(--fresh); color: var(--fresh); }
.fut-fbadge.off { border-color: #C9853A; color: #FFB15C; }
/* Riserve tab, top: headings of its three parts, the switches for every body, where each reserve holds. */
.fut-frules-panel h5.fut-fsec { display: flex; align-items: center; gap: 7px; margin: 12px 0 6px; padding: 0 2px; font-size: 12px; font-weight: 700; color: var(--text); }
.fut-frules-panel h5.fut-fsec .gi { display: inline-flex; color: var(--accent); }
.fut-frules-panel > .fut-fnote + h5.fut-fsec { margin-top: 8px; }
.fut-fbtop h5.fut-fsec { margin: 0; }
.fut-fmasters { display: flex; flex-wrap: wrap; gap: 6px; }
.fut-fmaster { display: inline-flex; align-items: center; gap: 8px; min-height: 40px; padding: 0 6px 0 12px; border: 1px solid var(--line); border-radius: calc(7px * var(--fut-t-round, 1)); background: var(--raised); color: var(--text); }
.fut-fmaster .switch { margin-left: 4px; }
/* One line per action: its name and what it does, then a column per rule (a switch, «sempre» or —). */
.fut-fuses { border: 1px solid var(--line); border-radius: calc(7px * var(--fut-t-round, 1)); overflow: hidden; background: var(--raised); }
.fut-fuse { display: grid; grid-template-columns: minmax(0, 1fr) 72px 72px; align-items: center; gap: 8px; min-height: 44px; padding: 4px 10px; }
.fut-fuse + .fut-fuse { border-top: 1px solid var(--line-soft); }
.fut-fuses.one .fut-fuse { grid-template-columns: minmax(0, 1fr) 72px; }
.fut-fuse.head { min-height: 0; padding: 6px 10px 4px; background: var(--surface); color: var(--muted); font-size: 11px; }
.fut-fuse.head span { text-align: center; }
.fut-fuse.sect { display: block; min-height: 0; padding: 8px 10px 2px; color: var(--muted); font-size: 11px; font-weight: 700; letter-spacing: 0.04em; text-transform: uppercase; }
.fut-fuse.sect + .fut-fuse { border-top: 0; }
.fut-fuse .nm { display: flex; flex-direction: column; gap: 1px; min-width: 0; }
.fut-fuse .nm b { color: var(--text); font-size: 12px; }
.fut-fuse .nm small { color: var(--muted); font-size: 11px; line-height: 1.35; }
.fut-fuse .cell { display: flex; justify-content: center; }
.fut-fuse .cell.fixed { color: var(--muted); font-size: 11px; }
/* That rule is off for every body: the column steps back, its choices stay. */
.fut-fuse .cell.off { opacity: 0.4; }
/* "Copia su…" of one rule, in its head; the picker opens under its fields. */
.fut-frulehead .fut-fcopyopen { margin-left: auto; height: 28px; }
.fut-frulehead .fut-fcopyopen[aria-expanded="true"] { border-color: var(--accent); }
.fut-fcopy { margin-top: 10px; padding: 10px 12px 12px; border-radius: calc(7px * var(--fut-t-round, 1)); background: var(--surface); transition: opacity 150ms cubic-bezier(0.23, 1, 0.32, 1), transform 150ms cubic-bezier(0.23, 1, 0.32, 1); }
@starting-style { .fut-fcopy { opacity: 0; transform: translateY(-4px); } }
@media (prefers-reduced-motion: reduce) { .fut-fcopy { transition: none; } }
.fut-fcopy h6:first-child { margin: 0 0 2px; color: var(--text); font-size: 12px; font-weight: 700; }
.fut-fcopysrc { margin: 0 0 8px; color: var(--text-2); font-size: 11px; }
.fut-fnote.warn { margin: 0 0 8px; color: var(--warn); }
.fut-fcopyquick { display: flex; flex-wrap: wrap; gap: 6px; }
.fut-fcopylist { display: flex; flex-direction: column; border: 1px solid var(--line); border-radius: calc(7px * var(--fut-t-round, 1)); overflow: hidden; background: var(--raised); }
.fut-fcopyrow { display: grid; grid-template-columns: 18px minmax(110px, 1fr) minmax(0, 1.4fr); align-items: center; gap: 10px; min-height: 40px; padding: 2px 10px; cursor: pointer; }
.fut-fcopyrow + .fut-fcopyrow { border-top: 1px solid var(--line-soft); }
@media (hover: hover) and (pointer: fine) { .fut-fcopyrow:hover { background: var(--hover); } }
/* The yellow checkbox already says chosen: no fill (Printed Edge Rule); thirteen filled rows read as a wall. */
.fut-fcopyrow:active { background: var(--hover); }
.fut-fcopyrow .nm { display: flex; align-items: baseline; gap: 8px; min-width: 0; }
.fut-fcopyrow .nm b { overflow: hidden; color: var(--text); text-overflow: ellipsis; white-space: nowrap; }
.fut-fcopyrow .nm small { color: var(--muted); font-size: 11px; }
.fut-fcopyrow .now { min-width: 0; overflow: hidden; color: var(--text-2); font-size: 11px; text-overflow: ellipsis; white-space: nowrap; }
.fut-fcopyrow .now.unset { color: var(--muted); font-style: italic; }
.fut-fcopyrow .now.same { color: var(--fresh); }
/* With thirty bodies the button would sit far below: only the list scrolls, the button stays right under it.
   (The settings window clips its panel, so a sticky button cannot work there.) */
.fut-fcopyscroll { max-height: min(55vh, 440px); margin-top: 8px; overflow-y: auto; overscroll-behavior: contain; }
.fut-fcopyscroll > h6:first-child { margin-top: 0; }
.fut-fcopy .fut-factions { margin-top: 10px; }
.fut-fbtn:disabled { opacity: 0.45; cursor: not-allowed; }
@media (pointer: coarse) { .fut-fcopyrow { min-height: 44px; } .fut-fcopyquick .fut-fbtn, .fut-frulehead .fut-fcopyopen { min-height: 36px; } }
@container (max-width: 560px) {
  /* Phone: the action's description under its name stays; the two columns narrow. */
  .fut-fuse { grid-template-columns: minmax(0, 1fr) 56px 56px; gap: 6px; }
  .fut-fcopyrow { grid-template-columns: 18px minmax(0, 1fr); row-gap: 0; padding: 6px 10px; }
  .fut-fcopyrow .now { grid-column: 2; white-space: normal; }
  /* «Valori per corpo» on its own line: beside it, Pianeti / Lune broke onto two lines. */
  .fut-fbtop:has(> h5.fut-fsec) { flex-wrap: wrap; row-gap: 6px; }
  .fut-fbtop > h5.fut-fsec { flex: 1 0 100%; }
}
.fut-feditor h6 { margin: 10px 0 4px; font-size: 11px; font-weight: 400; color: var(--muted); }
.fut-fnote { margin: 6px 0 0; color: var(--muted); font-size: 11px; }
.fut-factions { display: flex; align-items: center; gap: 8px; margin-top: 14px; }
`;
