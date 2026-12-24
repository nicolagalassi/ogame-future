import { FLAG_COLORS, RES_COLORS, WINDOW_TOKENS } from '../../core/sheet';
/**
 * Future's dock: a small panel in the free space under the game's left menu, as OGLight does with
 * its own. Two things that say something before they are opened: the journal (today and yesterday, by
 * resource, from the sources the player chose in Settings) and the targets (how many players per flag),
 * by default a line of the toolbar over the planets: under the menu they fell below the screen (Nicola, 2026-12-24).
 *
 * COMPLIANCE: page only. It is appended after the game's menu, which is neither moved, resized
 * nor covered (AGENTS.md §1.7: Merchant, Recruit Officers and Shop stay where they are). No
 * request is made here; a click opens Future's own journal window or targets side bar.
 */
import { icon, type IconName } from '../../core/icons';
import { iconSvg } from '../fleet/icons';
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

/** Where the targets show: a line over the planets, always in sight (default); a card under the menu; nowhere. */
export type DockTargets = 'top' | 'menu' | 'off';
export const DOCK_TARGETS: DockTargets[] = ['top', 'menu', 'off'];
export const DOCK_TARGETS_KEY = 'dock.targets';
/** The journal card, on unless switched off. */
export const DOCK_JOURNAL_ON_KEY = 'dock.journalOn';
export const dockTargets = (raw: unknown): DockTargets => (DOCK_TARGETS.includes(raw as DockTargets) ? (raw as DockTargets) : 'top');

const STYLE_ID = 'fut-dock-style';

export interface DockOptions {
  doc: Document;
  t: (key: string, vars?: Record<string, string | number>) => string;
  locale: string;
  /** Today and yesterday by source (journal and Orion), and how the player wants them shown. */
  journal: { today: SourceTotals; yesterday: SourceTotals; prefs: DockJournal };
  marks: Marks;
  /** Left out: the targets over the planets, the journal shown. */
  targets?: DockTargets;
  journalOn?: boolean;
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
#${DOCK_ID} .jday { position: relative; display: flex; flex-direction: column; gap: 1px; width: 100%; padding: 5px 8px 6px; border: 0; background: none; }
#${DOCK_ID} .jday .row { display: flex; align-items: baseline; gap: 6px; }
#${DOCK_ID} .jday .k { flex: 1; min-width: 0; color: var(--label); font-size: 11px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
#${DOCK_ID} .v { font: var(--fut-t-display-weight, 600) var(--fut-t-display-stretch, condensed) 14px var(--display); color: var(--text-2); white-space: nowrap; }
#${DOCK_ID} .jday.today > .row .v { font-size: 18px; line-height: 20px; color: var(--text); }
#${DOCK_ID} .head .v { flex: none; font-size: 16px; color: var(--text); }
#${DOCK_ID} .v.neg, #${DOCK_ID} .head .v.neg { color: var(--bad); } #${DOCK_ID} .v.none, #${DOCK_ID} .head .v.none { color: var(--quiet); font-weight: 400; }
#${DOCK_ID} .src .row .v { font-size: 12px; line-height: 15px; }
/* Compact: the figures alone in their colours, side by side; the names stay for hover and screen readers. */
#${DOCK_ID} .res:not(.rows), #${DOCK_ID} .src { display: flex; flex-direction: row; justify-content: space-between; gap: 2px; }
#${DOCK_ID} .res:not(.rows) span { display: inline-flex; white-space: nowrap; }
#${DOCK_ID} .res:not(.rows) i { font: normal var(--fut-t-display-weight, 600) var(--fut-t-display-stretch, condensed) 13px/15px var(--display); color: var(--rc); }
#${DOCK_ID} .res:not(.rows) b, #${DOCK_ID} .src .k, #${DOCK_ID} .today > .row .k { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
#${DOCK_ID} .src .row { position: relative; align-items: center; gap: 1px; }
#${DOCK_ID} .src .row svg { flex: none; color: var(--on-band); }
/* Yesterday at the end of today's line, quieter. */
#${DOCK_ID} .days { position: relative; }
#${DOCK_ID} .days .yesterday { position: absolute; top: 5px; right: 0; width: auto; padding: 0 8px; }
#${DOCK_ID} .days .yesterday .row { gap: 3px; line-height: 20px; }
#${DOCK_ID} .days .yesterday .k { flex: none; }
#${DOCK_ID} .days .yesterday .v { font-weight: 400; font-size: 12px; color: var(--label); }
/* Or one per line: the name with its colour mark, the figure on the right. */
#${DOCK_ID} .res.rows { display: flex; flex-direction: column; gap: 2px; }
#${DOCK_ID} .res.rows span { display: flex; align-items: baseline; gap: 6px; min-width: 0; padding: 2px 6px 2px 8px; background: var(--surface); box-shadow: inset 2px 0 0 var(--rc); white-space: nowrap; overflow: hidden; }
#${DOCK_ID} .res.rows b { flex: 1; min-width: 0; font: 11px var(--body); color: var(--label); overflow: hidden; text-overflow: ellipsis; }
#${DOCK_ID} .res.rows i { font: normal var(--fut-t-display-weight, 600) var(--fut-t-display-stretch, condensed) 14px/16px var(--display); color: var(--text); }
#${DOCK_ID} .res:not(.rows) i.neg, #${DOCK_ID} .res.rows i.neg { color: var(--bad); }
/* Targets under the menu: the lists in use on one line, the mark over its count. */
#${DOCK_ID} .flags { display: flex; gap: 1px; padding: 3px 4px 4px; }
#${DOCK_ID} .flag { display: flex; flex: 1; flex-direction: column; align-items: center; gap: 1px; min-width: 0; height: 31px; padding: 3px 0 2px; border: 0; border-radius: calc(4px * var(--fut-t-round, 1)); background: none; }
#${DOCK_ID} .flag i { font: normal var(--fut-t-display-weight, 600) var(--fut-t-display-stretch, condensed) 13px/14px var(--display); color: var(--text); }
#${DOCK_ID} .hint { margin: 0; padding: 8px; color: var(--label); font-size: 12px; line-height: 1.4; }
/* Targets over the planets: a line of the toolbar (planet-menu/style.ts), a key per list. */
#planetbarcomponent .fut-tgline { grid-column: 1 / -1; box-sizing: border-box; display: flex; align-items: stretch; height: 30px; padding: 0 4px 0 0; border-top: 2px solid var(--bg); }
#planetbarcomponent .fut-tgline button { box-sizing: border-box; display: inline-flex; align-items: center; justify-content: center; gap: 3px; margin: 0; padding: 0; border: 0; background: none; color: inherit; cursor: pointer; }
#planetbarcomponent .fut-tgline .fut-tgopen { flex: none; gap: 6px; padding: 0 6px 0 8px; font: 11px/14px var(--body); color: var(--on-band); }
#planetbarcomponent .fut-tgline .flag { flex: 1; min-width: 0; border-radius: calc(4px * var(--fut-t-round, 1)); }
#planetbarcomponent .fut-tgline .flag i { font: normal var(--fut-t-display-weight, 600) var(--fut-t-display-stretch, condensed) 13px/14px var(--display); font-variant-numeric: tabular-nums; color: var(--text); }
#planetbarcomponent .fut-tgline svg { flex: none; }
#planetbarcomponent .fut-tgline button:focus-visible { outline: 1px solid var(--accent); outline-offset: -2px; }
#planetbarcomponent .fut-tgline button:active { background: var(--band-2); }
@media (hover: hover) and (pointer: fine) { #planetbarcomponent .fut-tgline button:hover { background: var(--band-2); } }
`;

/** What the dock on the page was drawn from. */
const drawn = new WeakMap<Document, string>();

export function renderDock(o: DockOptions): void {
  const { doc, t } = o;
  const journalOn = o.journalOn ?? true;
  const bar = doc.querySelector('.fut-toolbar');
  // Without the toolbar (the planet menu could not be drawn) the targets go back under the menu.
  const where = o.targets === 'off' || o.targets === 'menu' ? o.targets : bar ? 'top' : 'menu';
  const looks = JSON.stringify([o.locale, o.journal, Object.values(o.marks.players).map((p) => p.flag), where, journalOn]);
  const old = doc.getElementById(DOCK_ID);
  const oldLine = doc.querySelector('.fut-tgline');
  // Redrawn with the planet menu, most often with nothing new: what is on the page is already right.
  if (drawn.get(doc) === looks && !!old === (journalOn || where === 'menu') && !!oldLine === (where === 'top')) return;
  drawn.set(doc, looks);
  old?.remove();
  oldLine?.remove();
  if (!doc.getElementById(STYLE_ID)) {
    const style = el(doc, 'style');
    style.id = STYLE_ID;
    style.textContent = CSS;
    doc.head.append(style);
  }
  if (where === 'top') bar!.append(targetsLine(o));
  const cards = [...(where === 'menu' ? [targetsCard(o)] : []), ...(journalOn ? [journalCard(o)] : [])];
  // Under the game's menu; on a layout without it, under the planet list.
  const home = doc.getElementById('links') ?? doc.getElementById('myPlanets');
  if (!home || !cards.length) return;
  const dock = el(doc, 'div');
  dock.id = DOCK_ID;
  dock.append(...cards);
  home.append(dock);
}

function button(doc: Document, cls: string, title: string, onClick: () => void): HTMLButtonElement {
  const b = el(doc, 'button', cls);
  b.type = 'button';
  b.title = title;
  b.addEventListener('click', (e) => {
    e.preventDefault();
    onClick();
  });
  return b;
}

function head(doc: Document, glyph: IconName, name: string, title: string, onClick: () => void, count: string): HTMLButtonElement {
  const b = button(doc, 'head', title, onClick);
  b.append(icon(doc, glyph, 14), el(doc, 'b', '', name));
  if (count) b.append(el(doc, 'span', 'n', count));
  return b;
}

/** Journal: what the chosen sources brought today (in MSU and per resource), split by source or with yesterday's to compare. */
function journalCard(o: DockOptions): HTMLElement {
  const { doc, t } = o;
  const { today, yesterday, prefs } = o.journal;
  const fmt = (n: number) => formatUnits(n, o.locale);
  const card = el(doc, 'section', 'card');
  card.dataset.futDock = 'journal';
  const signed = (n: number) => `${n >= 0 ? '+' : '−'}${fmt(Math.abs(n))}`;
  // A source with nothing in it reads as a dash, as a day with nothing.
  const seen = (d: SourceTotals, k: Source) => (k === 'expedition' ? d.count > 0 || d.expedition.msu !== 0 : d[k].msu !== 0);
  const line = (label: string, value: number, any: boolean) => {
    const row = el(doc, 'span', 'row');
    row.append(el(doc, 'span', 'k', label), el(doc, 'span', `v${any ? (value < 0 ? ' neg' : '') : ' none'}`, any ? signed(value) : '—'));
    return row;
  };
  const SOURCE_LABEL: Record<Source, string> = { expedition: 'exp.kind.expedition', raid: 'exp.kind.raid', orion: 'exp.totalOrion' };
  /** What each source counted brought: said on hover in every view, so the total is never a mystery. */
  const split = (d: SourceTotals) => (prefs.sources.length > 1 ? `\n${prefs.sources.map((k) => `${t(SOURCE_LABEL[k])}: ${seen(d, k) ? signed(d[k].msu) : '—'}`).join('\n')}` : '');
  const day = (cls: string, label: string, d: SourceTotals) => {
    const sum = addSources(d, prefs.sources);
    const b = button(doc, `jday ${cls}`, `${t('dock.journalHint', { n: d.count })}${split(d)}`, o.onOpenJournal);
    b.append(line(label, sum.msu, prefs.sources.some((k) => seen(d, k))));
    return { b, sum };
  };
  const days = el(doc, 'div', 'days');
  const todayDay = day('today', t('dock.today'), today);
  // With yesterday beside it today's gain has its own line; alone, it stands in the head and the card is a line shorter.
  const alone = prefs.view !== 'standard';
  const gain = todayDay.b.querySelector<HTMLElement>('.v')!;
  const top = head(doc, 'chart', t('dock.journal'), alone ? `${t('exp.title')}\n${todayDay.b.title}` : t('exp.title'), o.onOpenJournal, !alone && today.count ? String(today.count) : '');
  if (alone) {
    todayDay.b.replaceChildren();
    top.append(gain);
  }
  card.append(top);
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
  // The sources side by side, each with its mark; with a single source it would print the total twice (DESIGN.md, Printed Once).
  if (prefs.view === 'sources' && prefs.sources.length > 1) {
    const src = el(doc, 'span', 'src');
    for (const k of prefs.sources) {
      const row = line(t(SOURCE_LABEL[k]), today[k].msu, seen(today, k));
      row.title = `${t(SOURCE_LABEL[k])}: ${seen(today, k) ? signed(today[k].msu) : '—'}`;
      if (k === 'expedition') row.insertAdjacentHTML('afterbegin', iconSvg('expedition', 11));
      else row.prepend(icon(doc, k === 'raid' ? 'sword' : 'orbit', 11));
      src.append(row);
    }
    todayDay.b.append(src);
  }
  if (todayDay.b.childElementCount) days.append(todayDay.b);
  if (!alone) days.append(day('yesterday', t('exp.period.yesterday'), yesterday).b);
  if (days.childElementCount) card.append(days);
  return card;
}

/** Flagged players per flag; each key opens the side bar on its own list. */
function flagKeys(o: DockOptions): HTMLElement[] {
  const { doc, t } = o;
  const players = Object.values(o.marks.players);
  return FLAGS.flatMap((f) => {
    const n = players.filter((p) => p.flag === f).length;
    if (!n) return [];
    const b = button(doc, 'flag', `${t(`mark.flag.${f}`)}: ${n}`, () => o.onOpenTargets({ flagTab: f }));
    b.style.color = FLAG_COLORS[f];
    b.setAttribute('aria-label', b.title);
    b.append(markIcon(doc, f, 13), el(doc, 'i', '', String(n)));
    return [b];
  });
}

function targetsCard(o: DockOptions): HTMLElement {
  const { doc, t } = o;
  const card = el(doc, 'section', 'card');
  card.dataset.futDock = 'targets';
  const keys = flagKeys(o);
  card.append(head(doc, 'target', t('bar.targets'), t('bar.targetsHint'), () => o.onOpenTargets(), String(Object.keys(o.marks.players).length || '')));
  if (keys.length) {
    const flags = el(doc, 'div', 'flags');
    flags.append(...keys);
    card.append(flags);
  } else card.append(el(doc, 'p', 'hint', t('dock.targetsEmpty')));
  return card;
}

/** The same lists as a line of the toolbar. The name stands beside the mark while there is room for it. */
function targetsLine(o: DockOptions): HTMLElement {
  const { doc, t } = o;
  const line = el(doc, 'div', 'fut-tgline');
  line.dataset.futDock = 'targets';
  const keys = flagKeys(o);
  const n = Object.keys(o.marks.players).length;
  const open = button(doc, 'head fut-tgopen', `${t('bar.targets')}${n ? `: ${n}` : ''} · ${t(n ? 'bar.targetsHint' : 'dock.targetsEmpty')}`, () => o.onOpenTargets());
  open.setAttribute('aria-label', `${t('bar.targets')}${n ? `: ${n}` : ''}`);
  open.append(icon(doc, 'target', 14));
  if (keys.length < 4) open.append(el(doc, 'span', '', t('bar.targets')));
  line.append(open, ...keys);
  return line;
}
