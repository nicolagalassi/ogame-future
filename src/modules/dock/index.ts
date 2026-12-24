import { FLAG_COLORS, RES_COLORS, SOURCE_COLORS, WINDOW_TOKENS } from '../../core/sheet';
/**
 * Future's dock: a small panel in the free space under the game's left menu, as OGLight does with
 * its own. Two things that say something before they are opened: the journal (today's gain, from the
 * sources the player chose in Settings) and the targets (how many players per flag),
 * by default a line of the toolbar over the planets: under the menu they fell below the screen (Nicola, 2026-12-24).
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
 * What the journal card says under today's gain (Settings › Menu pianeti): where it came from, which resources, or
 * yesterday beside it. One thing at a time, every figure with its name: seven bare figures could not be read
 * (Nicola, 2026-12-24). The rest is said on hover, and the click opens the whole journal.
 */
export type DockShow = 'sources' | 'resources' | 'yesterday';
export interface DockJournal {
  show: DockShow;
  /** Which sources count in the gain. */
  sources: Source[];
}
export const DOCK_JOURNAL_KEY = 'dock.journal';
export const DOCK_SHOWS: DockShow[] = ['sources', 'resources', 'yesterday'];

/** The stored choice, unknown or missing parts back to the default; one made before 1.40.0 (view, res) becomes the nearest. */
export function dockJournal(raw: unknown): DockJournal {
  const r = (raw ?? {}) as { show?: unknown; view?: unknown; res?: unknown; sources?: unknown };
  const picked = SOURCES.filter((k) => Array.isArray(r.sources) && r.sources.includes(k));
  const before: DockShow = r.view === 'standard' ? 'yesterday' : r.view === 'today' && r.res !== 'off' ? 'resources' : 'sources';
  return {
    show: DOCK_SHOWS.includes(r.show as DockShow) ? (r.show as DockShow) : before,
    sources: picked.length ? picked : ['expedition'],
  };
}
/** With a single source «where it came from» would print the total twice: the resources stand in. */
export const shownPart = (p: DockJournal): DockShow => (p.show === 'sources' && p.sources.length < 2 ? 'resources' : p.show);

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

/** The dock on the page, and the journal's previews in the settings window. */
const AT = `:is(#${DOCK_ID}, .fut-dock-still)`;
export const DOCK_CSS = `
/* Window tokens (core/sheet.ts) for every surface this sheet styles. */
${AT} { ${WINDOW_TOKENS} }
${AT} {
  box-sizing: border-box; clear: both; display: flex; flex-direction: column; gap: 6px; width: 150px;
  font: 12px/1.3 var(--body); color: var(--text-2); font-variant-numeric: tabular-nums; text-align: left;
}
#${DOCK_ID} { margin: 10px 0 0 13px; }
${AT} * { box-sizing: border-box; }
${AT} button { margin: 0; font: inherit; color: inherit; cursor: pointer; text-align: left; }
${AT} button:focus-visible { outline: 1px solid var(--accent); outline-offset: -2px; }
/* Padding, margin and height said in full: the settings window has cards and heads of its own. */
${AT} .card { display: block; margin: 0; padding: 0; border: 0; border-radius: calc(6px * var(--fut-t-round, 1)); background: var(--raised); overflow: hidden; }
/* Head: on the board's band, like a window's; what the card is and, on the right, its one number. */
${AT} .head { display: flex; align-items: center; gap: 6px; width: 100%; height: 28px; min-height: 0; margin: 0; padding: 0 8px; border: 0; border-radius: 0; background: var(--band); }
${AT} .head b { flex: 1; min-width: 0; color: var(--text); font: var(--fut-t-display-weight, 600) var(--fut-t-display-stretch, condensed) 14px var(--display); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
${AT} .head svg { flex: none; color: var(--on-band); }
${AT} .head .n { color: var(--on-band); font: var(--fut-t-display-stretch, condensed) 13px var(--display); }
/* Hover only where there is a pointer (a tap would leave it stuck on a phone); pressing shows on touch too. */
@media (hover: hover) and (pointer: fine) {
  ${AT} .head:hover { background: var(--band-2); }
  ${AT} .jday:hover { background: var(--hover); }
  ${AT} .flag:hover { background: var(--hover); box-shadow: inset 0 0 0 1px currentColor; }
}
${AT} .head:active { background: var(--band-2); }
${AT} .jday:active, ${AT} .flag:active { background: var(--hover); }
${AT} .flag { transition: transform 120ms cubic-bezier(0.23, 1, 0.32, 1); }
${AT} .flag:active { transform: scale(0.97); }
@media (prefers-reduced-motion: reduce) { ${AT} .flag:active { transform: none; } }
/* Journal: today's gain in the head; under it one bar split in proportion, and each part's name over its figure. */
${AT} .gain { flex: none; font: var(--fut-t-display-weight, 600) var(--fut-t-display-stretch, condensed) 17px var(--display); color: var(--text); white-space: nowrap; }
${AT} .gain.none { color: var(--quiet); }
${AT} .unit { flex: none; align-self: flex-end; margin: 0 0 7px -3px; font: 500 var(--fut-t-display-stretch, condensed) 11px/13px var(--display); color: var(--on-band); }
${AT} .jday { display: block; width: 100%; padding: 6px 8px 5px; border: 0; background: none; }
${AT} .bar { display: flex; gap: 2px; height: 6px; margin-bottom: 3px; }
${AT} .bar i { flex: 1 1 0; min-width: 4px; border-radius: calc(2px * var(--fut-t-round, 1)); background: var(--k); }
/* What was lost is striped as well as red: it reads without the colour. */
${AT} .bar i.lost { background: repeating-linear-gradient(135deg, var(--bad) 0 2px, transparent 2px 4px); }
${AT} .parts { display: flex; justify-content: space-between; gap: 4px; }
${AT} .part { display: flex; flex-direction: column; flex: none; white-space: nowrap; }
${AT} .part + .part:last-child { text-align: right; }
${AT} .part b { font: 500 var(--fut-t-display-stretch, condensed) 12px/13px var(--display); color: var(--k, var(--label)); }
${AT} .part i { font: normal var(--fut-t-display-weight, 600) var(--fut-t-display-stretch, condensed) 14px/16px var(--display); color: var(--text); }
/* Three side by side: a size down, so three long losses still fit. */
${AT} .part:nth-last-child(3) i, ${AT} .part:nth-last-child(3) ~ .part i { font-size: 13px; }
${AT} .gain.neg, ${AT} .part i.neg { color: var(--bad); }
${AT} .quiet { display: block; font-size: 12px; line-height: 17px; color: var(--text-2); }
/* Targets under the menu: the lists in use on one line, the mark over its count. */
${AT} .flags { display: flex; gap: 1px; padding: 3px 4px 4px; }
${AT} .flag { display: flex; flex: 1; flex-direction: column; align-items: center; gap: 1px; min-width: 0; height: 31px; padding: 3px 0 2px; border: 0; border-radius: calc(4px * var(--fut-t-round, 1)); background: none; }
${AT} .flag i { font: normal var(--fut-t-display-weight, 600) var(--fut-t-display-stretch, condensed) 13px/14px var(--display); color: var(--text); }
${AT} .hint { margin: 0; padding: 8px; color: var(--label); font-size: 12px; line-height: 1.4; }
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
    style.textContent = DOCK_CSS;
    doc.head.append(style);
  }
  if (where === 'top') bar!.append(targetsLine(o));
  const cards = [...(where === 'menu' ? [targetsCard(o)] : []), ...(journalOn ? [journalCard(o, o.onOpenJournal)] : [])];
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

const SOURCE_LABEL: Record<Source, string> = { expedition: 'exp.kind.expedition', raid: 'exp.kind.raid', orion: 'exp.totalOrion' };
const RES = ['metal', 'crystal', 'deuterium'] as const;
/** Each resource's weight in the gain (MSU 3:2:1): the bar is split by what it is worth. */
const WORTH = { metal: 1, crystal: 1.5, deuterium: 3 };

/** A source with something in it that day. */
const seen = (d: SourceTotals, k: Source) => (k === 'expedition' ? d.count > 0 || d.expedition.msu !== 0 : d[k].msu !== 0);

type JournalCard = Pick<DockOptions, 'doc' | 't' | 'locale' | 'journal'>;

/** Journal: today's gain from the chosen sources, and one thing about it. `open` left out: a picture of it, for the settings. */
function journalCard(o: JournalCard, open?: () => void): HTMLElement {
  const { doc, t } = o;
  const { today, yesterday, prefs } = o.journal;
  const amount = (n: number) => `${n < 0 ? '−' : ''}${formatUnits(Math.abs(n), o.locale)}`;
  const signed = (n: number) => `${n > 0 ? '+' : ''}${amount(n)}`;
  const sum = addSources(today, prefs.sources);
  const before = addSources(yesterday, prefs.sources);
  const used = prefs.sources.filter((k) => seen(today, k));
  const hadBefore = prefs.sources.some((k) => seen(yesterday, k));
  // Every figure of the day, whatever the card shows.
  const said = [
    t('dock.journalHint', { n: today.count }),
    ...(prefs.sources.length > 1 ? prefs.sources.map((k) => `${t(SOURCE_LABEL[k])}: ${seen(today, k) ? signed(today[k].msu) : '—'}`) : []),
    ...(used.length ? RES.map((k) => `${t(`res.${k}`)}: ${signed(sum.res[k])}`) : []),
    `${t('exp.period.yesterday')}: ${hadBefore ? signed(before.msu) : '—'}`,
  ].join('\n');
  const area = (cls: string) => (open ? button(doc, cls, said, open) : el(doc, 'div', cls));

  const card = el(doc, 'section', 'card');
  card.dataset.futDock = 'journal';
  const top = area('head');
  top.append(icon(doc, 'chart', 14), el(doc, 'b', '', t('dock.today')));
  top.append(el(doc, 'span', `gain${used.length ? (sum.msu < 0 ? ' neg' : '') : ' none'}`, used.length ? signed(sum.msu) : '—'));
  if (used.length) top.append(el(doc, 'span', 'unit', 'MSU'));
  const body = area('jday');
  card.append(top, body);

  const bar = (parts: [worth: number, colour: string][]) => {
    const all = parts.reduce((n, [v]) => n + Math.abs(v), 0);
    if (!all) return;
    const box = el(doc, 'span', 'bar');
    for (const [v, colour] of parts) {
      if (!v) continue;
      const i = el(doc, 'i', v < 0 ? 'lost' : '');
      i.style.flexGrow = String(Math.abs(v) / all);
      i.style.setProperty('--k', colour);
      box.append(i);
    }
    body.append(box);
  };
  const parts = (list: [name: string, value: number, colour: string][]) => {
    const box = el(doc, 'span', 'parts');
    for (const [name, value, colour] of list) {
      const p = el(doc, 'span', 'part');
      p.style.setProperty('--k', colour);
      p.append(el(doc, 'b', '', name), el(doc, 'i', value < 0 ? 'neg' : '', amount(value)));
      box.append(p);
    }
    body.append(box);
  };
  const show = shownPart(prefs);
  const calm = 'var(--label)';
  const was: [string, number, string] = [t('exp.period.yesterday'), before.msu, calm];
  if (!used.length) {
    // Nothing yet: yesterday alone where it was asked for, else a line saying so.
    if (show === 'yesterday' && hadBefore) parts([was]);
    else body.append(el(doc, 'span', 'quiet', t('dock.nothingYet')));
  } else if (show === 'sources') {
    bar(used.map((k) => [today[k].msu, SOURCE_COLORS[k]]));
    parts(used.map((k) => [t(k === 'expedition' ? 'dock.expeditions' : SOURCE_LABEL[k]), today[k].msu, SOURCE_COLORS[k]]));
  } else if (show === 'resources') {
    bar(RES.map((k) => [sum.res[k] * WORTH[k], RES_COLORS[k]]));
    parts(RES.map((k) => [t(`res.${k}`), sum.res[k], RES_COLORS[k]]));
  } else {
    const more = sum.msu - before.msu;
    const colour = more < 0 ? 'var(--bad)' : 'var(--ok)';
    // What both days reached, then how far today went past it (or fell short of it).
    bar([[Math.min(sum.msu, before.msu), calm], [more, colour]]);
    parts([was, [t(more < 0 ? 'dock.less' : 'dock.more'), Math.abs(more), colour]]);
  }
  return card;
}

/** An example day, for a preview with nothing of the player's own to show. */
const EXAMPLE = (() => {
  const of = (metal: number, crystal: number, deuterium: number) => ({ msu: metal * WORTH.metal + crystal * WORTH.crystal + deuterium * WORTH.deuterium, res: { metal, crystal, deuterium } });
  const day = (k: number): SourceTotals => ({ expedition: of(12e7 * k, 6e7 * k, 2e7 * k), raid: of(7e7 * k, 3e7 * k, 1e7 * k), orion: of(3e7 * k, 1e7 * k, 5e6 * k), artefacts: 0, count: 12 });
  return { today: day(1), yesterday: day(0.6) };
})();

/** The journal card as it would be with `show`, not clickable: with today's figures, or the example if there are none to split. */
export function journalPreview(o: JournalCard, show: DockShow): HTMLElement {
  const { today, prefs } = o.journal;
  const own = prefs.sources.some((k) => seen(today, k)) && (show !== 'sources' || prefs.sources.length > 1);
  const journal = own ? { ...o.journal, prefs: { ...prefs, show } } : { ...EXAMPLE, prefs: { show, sources: prefs.sources.length > 1 ? prefs.sources : SOURCES } };
  const box = el(o.doc, 'div', 'fut-dock-still');
  box.inert = true;
  box.setAttribute('aria-hidden', 'true');
  box.append(journalCard({ ...o, journal }));
  return box;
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
