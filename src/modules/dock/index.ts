import { FLAG_COLORS, RES_COLORS, WINDOW_TOKENS } from '../../core/sheet';
/**
 * Future's dock: a small panel in the free space under the game's left menu, as OGLight does with
 * its own. Two cards that say something before they are opened: the journal (today and yesterday, by
 * resource, from the sources the player chose in Settings) and the targets (how many players per flag).
 *
 * COMPLIANCE: page only. It is appended after the game's menu, which is neither moved, resized
 * nor covered (AGENTS.md §1.7: Merchant, Recruit Officers and Shop stay where they are). No
 * request is made here; a click opens Future's own journal window or targets side bar.
 */
import { icon, type IconName } from '../../core/icons';
import { formatUnits } from '../../core/format';
import { FLAGS, type Flag, type Marks } from '../../engines/marks';
import { addSources, SOURCES, type Source, type SourceTotals } from '../../engines/expeditions';
import { markIcon } from '../marks/picker';
import { el } from '../../core/dom';

export const DOCK_ID = 'fut-dock';

/**
 * How the journal card reads (Settings › Menu pianeti › Diario): today and yesterday, today alone, or today
 * split by source; which sources count (expeditions alone by default, as before 0.3.226); the resources as
 * three chips, one per line, or not at all. Nicola, 2026-12-03.
 */
export type DockView = 'standard' | 'today' | 'sources';
export type DockRes = 'chips' | 'rows' | 'off';
export interface DockJournal {
  view: DockView;
  sources: Source[];
  res: DockRes;
}
export const DOCK_JOURNAL_KEY = 'dock.journal';
export const DOCK_VIEWS: DockView[] = ['standard', 'today', 'sources'];
export const DOCK_RES: DockRes[] = ['chips', 'rows', 'off'];

/** The stored choice, with anything unknown or missing back to the default. */
export function dockJournal(raw: Partial<DockJournal> | null | undefined): DockJournal {
  const sources = SOURCES.filter((k) => raw?.sources?.includes(k));
  return {
    view: DOCK_VIEWS.includes(raw?.view as DockView) ? (raw!.view as DockView) : 'standard',
    sources: sources.length ? sources : ['expedition'],
    res: DOCK_RES.includes(raw?.res as DockRes) ? (raw!.res as DockRes) : 'chips',
  };
}

const STYLE_ID = 'fut-dock-style';

export interface DockOptions {
  doc: Document;
  t: (key: string, vars?: Record<string, string | number>) => string;
  locale: string;
  /** Today and yesterday by source (journal and Orion), and how the player wants them shown. */
  journal: { today: SourceTotals; yesterday: SourceTotals; prefs: DockJournal };
  marks: Marks;
  onOpenJournal: () => void;
  /** Opens or closes the targets side bar; with a view, opens it there. */
  onOpenTargets: (view?: { flagTab?: Flag }) => void;
}

const CSS = `
/* Window tokens (core/sheet.ts) for every surface this sheet styles. */
#${DOCK_ID} { ${WINDOW_TOKENS} }
#${DOCK_ID} {
  box-sizing: border-box; clear: both; display: flex; flex-direction: column; gap: 6px; width: 150px; margin: 10px 0 0 13px;
  font: 12px/1.3 var(--body); color: var(--text-2); font-variant-numeric: tabular-nums; text-align: left;
}
#${DOCK_ID} * { box-sizing: border-box; }
#${DOCK_ID} button { margin: 0; font: inherit; color: inherit; cursor: pointer; text-align: left; }
#${DOCK_ID} button:focus-visible { outline: 1px solid var(--accent); outline-offset: -2px; }
#${DOCK_ID} .card { border: 0; border-radius: calc(6px * var(--fut-t-round, 1)); background: var(--raised); overflow: hidden; }
/* Head: on the board's band, like a window's; what the card is and, on the right, its one number. */
#${DOCK_ID} .head { display: flex; align-items: center; gap: 6px; width: 100%; height: 28px; padding: 0 8px; border: 0; background: var(--band); }
#${DOCK_ID} .head b { flex: 1; min-width: 0; color: var(--text); font: var(--fut-t-display-weight, 600) var(--fut-t-display-stretch, condensed) 14px var(--display); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
#${DOCK_ID} .head svg { flex: none; color: var(--on-band); }
#${DOCK_ID} .head .n { color: var(--on-band); font: var(--fut-t-display-stretch, condensed) 13px var(--display); }
/* Hover only where there is a pointer (a tap would leave it stuck on a phone); pressing shows on touch too. */
@media (hover: hover) and (pointer: fine) {
  #${DOCK_ID} .head:hover { background: var(--band-2); }
  #${DOCK_ID} .jday:hover { background: var(--hover); }
  #${DOCK_ID} .flag:hover { background: var(--hover); box-shadow: inset 0 0 0 1px currentColor; }
}
#${DOCK_ID} .head:active { background: var(--band-2); }
#${DOCK_ID} .jday:active, #${DOCK_ID} .flag:active { background: var(--hover); }
#${DOCK_ID} .flag { transition: transform 120ms cubic-bezier(0.23, 1, 0.32, 1); }
#${DOCK_ID} .flag:active { transform: scale(0.97); }
@media (prefers-reduced-motion: reduce) { #${DOCK_ID} .flag:active { transform: none; } }
/* Journal: today's net gain on one line, its sources and resources under it, then yesterday to compare. */
#${DOCK_ID} .jday { display: flex; flex-direction: column; gap: 4px; width: 100%; padding: 6px 8px; border: 0; background: none; }
#${DOCK_ID} .jday + .jday { padding-top: 0; }
#${DOCK_ID} .jday .row { display: flex; align-items: baseline; gap: 6px; }
#${DOCK_ID} .jday .k { flex: 1; min-width: 0; color: var(--label); font-size: 11px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
#${DOCK_ID} .jday .v { font: var(--fut-t-display-weight, 600) var(--fut-t-display-stretch, condensed) 14px var(--display); color: var(--text-2); white-space: nowrap; }
#${DOCK_ID} .jday.today > .row .v { font-size: 18px; line-height: 20px; color: var(--text); }
#${DOCK_ID} .jday .v.neg { color: var(--bad); } #${DOCK_ID} .jday .v.none { color: var(--quiet); font-weight: 400; }
#${DOCK_ID} .src { display: flex; flex-direction: column; gap: 1px; }
#${DOCK_ID} .src .row .v { font-size: 13px; }
/* Resources as chips: the letter in its colour over the figure, on the surface, a 2px edge in the colour. */
#${DOCK_ID} .res { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 2px; }
#${DOCK_ID} .res span { display: flex; flex-direction: column; align-items: center; gap: 1px; min-width: 0; padding: 3px 2px 4px; background: var(--surface); box-shadow: inset 0 2px 0 var(--rc); white-space: nowrap; overflow: hidden; }
#${DOCK_ID} .res b { font: var(--fut-t-display-weight, 600) var(--fut-t-display-stretch, condensed) 11px var(--display); color: var(--rc); }
#${DOCK_ID} .res i { font: normal var(--fut-t-display-weight, 600) var(--fut-t-display-stretch, condensed) 13px var(--display); color: var(--text); }
#${DOCK_ID} .res i.neg { color: var(--bad); }
/* Or one per line: the name with its colour mark, the figure on the right. */
#${DOCK_ID} .res.rows { display: flex; flex-direction: column; gap: 2px; }
#${DOCK_ID} .res.rows span { flex-direction: row; align-items: baseline; gap: 6px; padding: 3px 6px 3px 8px; box-shadow: inset 2px 0 0 var(--rc); }
#${DOCK_ID} .res.rows b { flex: 1; min-width: 0; font: 11px var(--body); color: var(--label); overflow: hidden; text-overflow: ellipsis; }
#${DOCK_ID} .res.rows i { font-size: 14px; }
/* Targets: one chip per flag in use. */
#${DOCK_ID} .flags { display: grid; grid-template-columns: repeat(3, 1fr); gap: 3px; padding: 6px; }
#${DOCK_ID} .flag { display: flex; align-items: center; justify-content: center; gap: 4px; height: 26px; padding: 0; border: 0; border-radius: calc(4px * var(--fut-t-round, 1)); background: var(--surface); }
#${DOCK_ID} .flag i { font: normal var(--fut-t-display-stretch, condensed) 13px var(--display); color: var(--text); }
#${DOCK_ID} .hint { margin: 0; padding: 8px; color: var(--label); font-size: 12px; line-height: 1.4; }
`;

/** What the dock on the page was drawn from. */
const drawn = new WeakMap<Document, string>();

export function renderDock(o: DockOptions): void {
  const { doc, t } = o;
  const looks = JSON.stringify([o.locale, o.journal, Object.values(o.marks.players).map((p) => p.flag)]);
  const old = doc.getElementById(DOCK_ID);
  // Redrawn with the planet menu, most often with nothing new: the cards on the page are already right.
  if (old && drawn.get(doc) === looks) return;
  drawn.set(doc, looks);
  old?.remove();
  // Under the game's menu; on a layout without it, under the planet list.
  const menu = doc.getElementById('links');
  const home = menu ?? doc.getElementById('myPlanets');
  if (!home) return;
  if (!doc.getElementById(STYLE_ID)) {
    const style = el(doc, 'style');
    style.id = STYLE_ID;
    style.textContent = CSS;
    doc.head.append(style);
  }
  const dock = el(doc, 'div');
  dock.id = DOCK_ID;
  const fmt = (n: number) => formatUnits(n, o.locale);
  const button = (cls: string, title: string, onClick: () => void) => {
    const b = el(doc, 'button', cls);
    b.type = 'button';
    b.title = title;
    b.addEventListener('click', (e) => {
      e.preventDefault();
      onClick();
    });
    return b;
  };
  const head = (glyph: IconName, name: string, title: string, onClick: () => void, count = '') => {
    const b = button('head', title, onClick);
    b.append(icon(doc, glyph, 14), el(doc, 'b', '', name));
    if (count) b.append(el(doc, 'span', 'n', count));
    return b;
  };

  // Journal: what the chosen sources brought today (in MSU and per resource), split by source or with yesterday's to compare.
  const { today, yesterday, prefs } = o.journal;
  const journal = el(doc, 'section', 'card');
  journal.append(head('chart', t('dock.journal'), t('exp.title'), o.onOpenJournal, today.count ? String(today.count) : ''));
  const signed = (n: number) => `${n >= 0 ? '+' : '−'}${fmt(Math.abs(n))}`;
  // A source with nothing in it reads as a dash, as a day with nothing.
  const seen = (d: SourceTotals, k: Source) => (k === 'expedition' ? d.count > 0 || d.expedition.msu !== 0 : d[k].msu !== 0);
  const line = (label: string, value: number, any: boolean) => {
    const row = el(doc, 'span', 'row');
    row.append(el(doc, 'span', 'k', label), el(doc, 'span', `v${any ? (value < 0 ? ' neg' : '') : ' none'}`, any ? signed(value) : '—'));
    return row;
  };
  const day = (cls: string, label: string, d: SourceTotals) => {
    const sum = addSources(d, prefs.sources);
    const b = button(`jday ${cls}`, t('dock.journalHint', { n: d.count }), o.onOpenJournal);
    b.append(line(label, sum.msu, prefs.sources.some((k) => seen(d, k))));
    return { b, sum };
  };
  const SOURCE_LABEL: Record<Source, string> = { expedition: 'exp.kind.expedition', raid: 'exp.kind.raid', orion: 'exp.totalOrion' };
  const todayDay = day('today', t('dock.today'), today);
  // One line per source; with a single source it would print the total twice (DESIGN.md, Printed Once).
  if (prefs.view === 'sources' && prefs.sources.length > 1) {
    const src = el(doc, 'span', 'src');
    for (const k of prefs.sources) src.append(line(t(SOURCE_LABEL[k]), today[k].msu, seen(today, k)));
    todayDay.b.append(src);
  }
  if (prefs.res !== 'off' && prefs.sources.some((k) => seen(today, k))) {
    const res = el(doc, 'span', prefs.res === 'rows' ? 'res rows' : 'res');
    for (const k of ['metal', 'crystal', 'deuterium'] as const) {
      const v = todayDay.sum.res[k];
      const cell = el(doc, 'span');
      cell.title = `${t(`res.${k}`)}: ${signed(v)}`;
      cell.style.setProperty('--rc', RES_COLORS[k]);
      // A loss keeps the same minus sign as the totals.
      cell.append(el(doc, 'b', '', t(prefs.res === 'rows' ? `res.${k}` : `res.short.${k}`)), el(doc, 'i', v < 0 ? 'neg' : '', v < 0 ? signed(v) : fmt(v)));
      res.append(cell);
    }
    todayDay.b.append(res);
  }
  journal.append(todayDay.b);
  if (prefs.view === 'standard') journal.append(day('yesterday', t('exp.period.yesterday'), yesterday).b);

  // Targets: flagged players per flag; each opens the side bar on its own list.
  const players = Object.values(o.marks.players);
  const targets = el(doc, 'section', 'card');
  targets.append(head('target', t('bar.targets'), t('bar.targetsHint'), () => o.onOpenTargets(), String(players.length || '')));
  if (!players.length) targets.append(el(doc, 'p', 'hint', t('dock.targetsEmpty')));
  const flags = el(doc, 'div', 'flags');
  for (const f of FLAGS) {
    const n = players.filter((p) => p.flag === f).length;
    if (!n) continue;
    const b = button('flag', `${t(`mark.flag.${f}`)}: ${n}`, () => o.onOpenTargets({ flagTab: f }));
    b.style.color = FLAG_COLORS[f];
    b.setAttribute('aria-label', `${t(`mark.flag.${f}`)}: ${n}`);
    b.append(markIcon(doc, f, 13), el(doc, 'i', '', String(n)));
    flags.append(b);
  }
  if (flags.childElementCount) targets.append(flags);

  dock.append(journal, targets);
  if (menu) menu.append(dock);
  else home.append(dock);
}
