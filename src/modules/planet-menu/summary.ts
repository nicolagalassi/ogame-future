/**
 * The account's summary by the planet list: what it holds, what it makes a day, what is in flight and what the fleet is
 * worth. Four forms of the same figures (the player picks one in the settings):
 * - bar: the total on the band, one bar split by what each resource counts for, the three figures under it;
 * - deeds: one tile per resource, its strip filled as the planets' storages are, then the total;
 * - ribbon: two lines; a click turns the three figures from stock to daily production;
 * - table: a line per resource.
 * Pure drawing on data already read: no network call, no game action.
 */
import type { AccountSnapshot, Resources } from '../../data/account-info';
import { formatSigned, formatUnits } from '../../core/format';
import { RES_COLORS, themed } from '../../core/sheet';
import { effectiveStorage, estimateResources, totals } from '../../engines/resources';
import { iconSvg, type IconName } from '../fleet/icons';
import type { SummaryView } from './prefs';

const KEYS = ['metal', 'crystal', 'deuterium'] as const;
const CLS = { metal: 'fut-m', crystal: 'fut-c', deuterium: 'fut-d' } as const;
const WORTH = { msu: { metal: 1, crystal: 1.5, deuterium: 3 }, sum: { metal: 1, crystal: 1, deuterium: 1 } } as const;

export interface SummaryOptions {
  doc: Document;
  snapshot: AccountSnapshot;
  now: number;
  locale: string;
  t: (key: string, vars?: Record<string, string | number>) => string;
  /** Cargo of the player's fleets in flight: still the player's, counted in the stock. */
  flying: Resources;
  /** What every ship is worth, or null when the player keeps it off. */
  fleet: number | null;
  totalView: 'msu' | 'sum';
  view: SummaryView;
}

/** Whether the ribbon shows the daily production: kept when the menu is drawn again. */
let ribbonDay = false;

/** How full the planets' storages are, all together, 0..1 (null when no capacity is known). */
export function accountFill(snapshot: AccountSnapshot, now: number): Record<(typeof KEYS)[number], number | null> {
  const held = { metal: 0, crystal: 0, deuterium: 0 };
  const room = { metal: 0, crystal: 0, deuterium: 0 };
  for (const body of snapshot.bodies) {
    if (body.type !== 'planet') continue;
    const cap = effectiveStorage(body);
    const has = estimateResources(body, now);
    for (const k of KEYS) {
      if (cap[k] <= 0) continue;
      held[k] += Math.min(has[k], cap[k]);
      room[k] += cap[k];
    }
  }
  const share = (k: (typeof KEYS)[number]) => (room[k] > 0 ? held[k] / room[k] : null);
  return { metal: share('metal'), crystal: share('crystal'), deuterium: share('deuterium') };
}

export function buildSummary(o: SummaryOptions): HTMLElement {
  const { doc, t, locale } = o;
  const node = (tag: 'div' | 'span' | 'b' | 'button', cls: string, text?: string) => {
    const e = doc.createElement(tag);
    e.className = cls;
    if (text !== undefined) e.textContent = text;
    return e;
  };
  const glyph = (name: IconName, cls = 'fut-tico') => {
    const e = node('span', cls);
    e.innerHTML = iconSvg(name, 13);
    return e;
  };
  const worth = WORTH[o.totalView];
  const add = (r: Resources) => KEYS.reduce((sum, k) => sum + r[k] * worth[k], 0);
  const base = totals(o.snapshot, o.now);
  const stock = { metal: base.stock.metal + o.flying.metal, crystal: base.stock.crystal + o.flying.crystal, deuterium: base.stock.deuterium + o.flying.deuterium };
  const day = { metal: base.perHour.metal * 24, crystal: base.perHour.crystal * 24, deuterium: base.perHour.deuterium * 24 };
  const flying = add(o.flying);
  const fmt = (n: number) => formatUnits(n, locale);
  const signed = (n: number) => formatSigned(n, locale);
  const name = (k: (typeof KEYS)[number]) => t(`res.${k}`);
  const totalName = o.totalView === 'sum' ? t('totals.sum') : 'MSU';
  const flyHint = t('totals.flyingHint', { metal: fmt(o.flying.metal), crystal: fmt(o.flying.crystal), deuterium: fmt(o.flying.deuterium) });

  const box = node('div', `fut-totals fut-sum-${o.view}`);
  if (o.view === 'table') return table();
  box.setAttribute('role', 'group');
  box.setAttribute('aria-label', t('settings.totals'));

  /** What a figure is, on hover and for screen readers: the row of names is gone. */
  const says = (e: HTMLElement, text: string) => {
    e.title = text;
    e.setAttribute('role', 'img');
    e.setAttribute('aria-label', text);
    return e;
  };
  const about = (k: (typeof KEYS)[number]) => `${name(k)}: ${fmt(stock[k])} · ${t('totals.perDay', { v: signed(day[k]) })}`;
  const head = () => {
    const line = node('div', 'fut-sum-head');
    const sum = node('span', 'fut-sum-total');
    sum.append(node('b', '', fmt(add(stock))), node('span', 'fut-sum-unit', totalName));
    line.append(says(sum, `${totalName}: ${fmt(add(stock))}`), node('span', 'fut-sum-day', t('totals.perDay', { v: signed(add(day)) })));
    return line;
  };
  /** In flight and the fleet's worth, each only when there is one. */
  const extras = (words: boolean) => {
    const list: HTMLElement[] = [];
    const one = (icon: IconName, word: string, value: number, hint: string, cls: string) => {
      const e = node('span', `fut-sum-extra ${cls}`);
      e.append(glyph(icon));
      if (words) e.append(node('span', 'fut-sum-word', word));
      e.append(node('b', '', fmt(value)));
      list.push(says(e, hint));
    };
    if (flying > 0) one('transport', t('totals.flying'), flying, `${t('totals.flying')}: ${fmt(flying)}. ${flyHint}`, 'fut-flyrow');
    if (o.fleet !== null) one('fleetValue', t('planetMenu.fleet'), o.fleet, `${t('planetMenu.fleet')}: ${fmt(o.fleet)}`, 'fut-fleetrow');
    return list;
  };
  const foot = () => {
    const list = extras(true);
    if (!list.length) return [];
    const line = node('div', 'fut-sum-foot');
    line.append(...list);
    return [line];
  };
  const figures = (k: (typeof KEYS)[number], cls: string) => {
    const e = node('div', `${cls} ${CLS[k]}`);
    e.append(node('b', '', fmt(stock[k])), node('span', 'fut-sum-day', signed(day[k])));
    return says(e, about(k));
  };

  if (o.view === 'bar') {
    const bar = node('div', 'fut-sum-split');
    bar.setAttribute('aria-hidden', 'true');
    const all = add(stock);
    for (const k of KEYS) {
      const part = node('span', CLS[k]);
      part.style.flexGrow = String(all > 0 ? Math.max(0.02, (stock[k] * worth[k]) / all) : 1);
      if (!(all > 0)) part.classList.add('fut-none');
      bar.append(part);
    }
    const line = node('div', 'fut-sum-three');
    line.append(...KEYS.map((k) => figures(k, 'fut-sum-res')));
    box.append(head(), bar, line, ...foot());
  } else if (o.view === 'deeds') {
    const fill = accountFill(o.snapshot, o.now);
    const line = node('div', 'fut-sum-tiles');
    for (const k of KEYS) {
      const deed = figures(k, 'fut-sum-deed');
      const full = fill[k];
      deed.style.setProperty('--fut-fill', `${Math.round((full ?? 1) * 100)}%`);
      if (full !== null) says(deed, `${about(k)} · ${t('totals.storage', { pct: Math.round(full * 100) })}`);
      line.append(deed);
    }
    box.append(line, head(), ...foot());
  } else {
    const line = node('div', 'fut-sum-head');
    const sum = node('span', 'fut-sum-total');
    sum.append(node('b', '', fmt(add(stock))), node('span', 'fut-sum-day', signed(add(day))));
    line.append(says(sum, `${totalName}: ${fmt(add(stock))} · ${t('totals.perDay', { v: signed(add(day)) })}`), ...extras(false));
    const turn = node('button', 'fut-sum-turn') as HTMLButtonElement;
    turn.type = 'button';
    const show = () => {
      turn.replaceChildren(...KEYS.map((k) => {
        const e = node('span', `fut-sum-res ${CLS[k]}`);
        e.append(glyph(k), node('b', '', ribbonDay ? signed(day[k]) : fmt(stock[k])));
        return e;
      }));
      turn.setAttribute('aria-pressed', String(ribbonDay));
      const now = `${t(ribbonDay ? 'totals.day' : 'totals.stock')}. ${KEYS.map(about).join('; ')}`;
      turn.title = `${KEYS.map(about).join('\n')}\n${t('totals.turn')}`;
      turn.setAttribute('aria-label', now);
    };
    turn.addEventListener('click', () => {
      ribbonDay = !ribbonDay;
      show();
    });
    show();
    box.append(line, turn);
  }
  return box;

  /** A small table: what the whole account holds now and makes in a day; the total sums the three. */
  function table(): HTMLElement {
    box.setAttribute('role', 'table');
    const row = (cls: string, cells: [string, string, string], icon: IconName) => {
      const r = node('div', `fut-trow ${cls}`);
      r.setAttribute('role', 'row');
      cells.forEach((text, i) => {
        const c = node('span', i ? 'fut-tnum' : 'fut-tname');
        c.setAttribute('role', 'cell');
        // No header row (the box stays compact): each figure says what it is on hover and to screen readers.
        if (i && text) {
          c.title = t(i === 1 ? 'totals.stock' : 'totals.day');
          c.setAttribute('aria-label', `${c.title}: ${text}`);
        }
        if (!i) c.append(glyph(icon));
        c.append(node('span', 'fut-tlabel', text));
        r.append(c);
      });
      box.append(r);
      return r;
    };
    for (const k of KEYS) row(CLS[k], [name(k), fmt(stock[k]), signed(day[k])], k);
    row('fut-msu', [totalName, fmt(add(stock)), signed(add(day))], 'total');
    if (flying > 0) row('fut-flyrow', [t('totals.flying'), fmt(flying), ''], 'transport').title = flyHint;
    if (o.fleet !== null) row('fut-fleetrow', [t('planetMenu.fleet'), fmt(o.fleet), ''], 'fleetValue');
    return box;
  }
}

const FIGURE = 'var(--fut-t-display-weight, 600) var(--fut-t-display-stretch, condensed)';
/** The three new forms (the table's own rules are in style.ts, with the box they share). */
export const SUMMARY_CSS = `
.fut-totals .fut-m { --res: ${RES_COLORS.metal}; } .fut-totals .fut-c { --res: ${RES_COLORS.crystal}; } .fut-totals .fut-d { --res: ${RES_COLORS.deuterium}; }
.fut-totals.fut-sum-bar, .fut-totals.fut-sum-deeds, .fut-totals.fut-sum-ribbon { padding: 0; }
.fut-totals b { font: ${FIGURE} 16px/18px var(--display); color: var(--text); white-space: nowrap; }
.fut-sum-day, .fut-sum-unit { font: 400 var(--fut-t-display-stretch, condensed) 13px/15px var(--display); color: var(--label); white-space: nowrap; }
.fut-sum-head { display: flex; align-items: baseline; justify-content: space-between; gap: 6px; padding: 5px 8px 4px; background: var(--band-2); }
.fut-sum-head .fut-sum-day { color: var(--on-band); }
.fut-sum-total { display: inline-flex; align-items: baseline; gap: 5px; min-width: 0; }
.fut-sum-total b { font-size: 21px; line-height: 22px; }
.fut-sum-foot { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 0 8px; padding: 3px 8px 5px; }
.fut-sum-extra { display: inline-flex; align-items: center; gap: 5px; white-space: nowrap; }
.fut-sum-extra.fut-flyrow { color: var(--on-band); } .fut-totals .fut-sum-extra.fut-flyrow { font-size: inherit; }
.fut-sum-extra.fut-fleetrow .fut-tico { color: var(--old); }
.fut-sum-extra b { font-size: 14px; line-height: 16px; }
.fut-sum-word { font: 11px/14px var(--body); color: var(--label); }
/* The bar: each resource as long as what it counts for in the total. */
.fut-sum-split { display: flex; gap: 2px; height: 7px; background: var(--bg); }
.fut-sum-split span { flex: 1 1 0; background: var(--res); }
.fut-sum-split .fut-none { opacity: 0.25; }
.fut-sum-three { display: grid; grid-template-columns: repeat(3, 1fr); padding: 5px 8px 3px; }
.fut-sum-three .fut-sum-res { display: flex; flex-direction: column; }
.fut-sum-three .fut-sum-res b { color: var(--res); }
.fut-sum-three .fut-sum-res:nth-child(2) { align-items: center; } .fut-sum-three .fut-sum-res:nth-child(3) { align-items: flex-end; }
/* The deeds: a card per resource, as on the board; the strip on top is full when the storages are. */
.fut-totals.fut-sum-deeds { display: flex; flex-direction: column; gap: 3px; background: none; border-radius: 0; }
.fut-sum-tiles { display: grid; grid-template-columns: repeat(3, 1fr); gap: 3px; }
.fut-sum-deed { position: relative; display: flex; flex-direction: column; align-items: center; padding: 9px 2px 4px; border-radius: calc(5px * var(--fut-t-round, 1)); background: ${themed('panel-fill')}; overflow: hidden; }
.fut-sum-deed::before { content: ''; position: absolute; inset: 0 0 auto; height: 5px; background: linear-gradient(90deg, var(--res) var(--fut-fill), color-mix(in srgb, var(--res) 25%, transparent) var(--fut-fill)); }
.fut-sum-deeds > .fut-sum-head, .fut-sum-deeds > .fut-sum-foot { border-radius: calc(5px * var(--fut-t-round, 1)); }
.fut-sum-deeds > .fut-sum-foot { padding-top: 5px; background: ${themed('panel-fill')}; }
/* The ribbon: the second line is a key, it turns from stock to daily production. */
.fut-sum-ribbon .fut-sum-head { align-items: center; }
.fut-sum-ribbon .fut-sum-extra { gap: 3px; } .fut-sum-ribbon .fut-sum-extra b { font-weight: 400; font-size: 13px; color: var(--on-band); }
.fut-totals .fut-sum-turn { display: flex; justify-content: space-between; gap: 4px; width: 100%; margin: 0; padding: 5px 8px 6px; border: 0; background: none; color: inherit; font: inherit; cursor: pointer; }
.fut-sum-turn .fut-sum-res { display: inline-flex; align-items: center; gap: 5px; }
.fut-sum-turn .fut-tico { color: var(--res); } .fut-sum-turn b { font-size: 15px; line-height: 17px; }
.fut-sum-turn[aria-pressed="true"] b { color: var(--res); }
@media (hover: hover) and (pointer: fine) { .fut-totals .fut-sum-turn:hover { background: var(--hover); } }
.fut-totals .fut-sum-turn:active { background: var(--hover); } .fut-totals .fut-sum-turn:focus-visible { outline: 1px solid var(--accent); outline-offset: -2px; }
`;
