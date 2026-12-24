/**
 * What every tab of the journal is made of: the result with its drawing, the lines it adds up from, the small chart
 * over time, the ships, the tables. One layout for all (approved by Nicola, 2026-12-24): the result on the left, its
 * details on the right; a tab only says which figures go where.
 */
import { formatUnits } from '../../core/format';
import type { T } from '../../core/i18n';
import { resIconSvg } from '../../core/res-icons';
import { CHART_COLORS, MIX_COLORS, SOURCE_COLORS, SPECIES_COLORS, STATE_COLORS } from '../../core/sheet';
import type { ShipsInfo } from '../../data/fleet-dispatcher';
import { shipIcon, shipName } from '../../data/ship-icons';
import { techName } from '../../data/tech-names';
import type { Period } from '../../engines/expeditions';

/** Expeditions, discovery missions (artefacts, lifeform XP), raids and Orion anomalies, each its own tab, and the total of them all. */
export type Kind = 'total' | 'expedition' | 'discovery' | 'raid' | 'orion';
export const RES3 = ['metal', 'crystal', 'deuterium'] as const;
export type Res3 = Record<(typeof RES3)[number], number>;

/** One drawing per source (64x64), in the hand of the Dashboard's links: --sp the colour, --lo darker, --hi a glint, --ink dark details. */
const PICS: Record<Kind, string> = {
  expedition: '<path d="M22 44c-7 1-10 6-10 13 7 0 12-3 13-9z" fill="var(--hi)"/><path d="M20 32l-11 6 3-13 11-4zM32 44l-6 11 13-3 4-11z" fill="var(--lo)"/><path d="M18 34C22 18 36 7 57 7c0 21-11 35-27 39z" fill="var(--sp)"/><circle cx="40" cy="24" r="8" fill="var(--ink)"/><circle cx="37.5" cy="23" r="1.7" fill="var(--hi)"/><circle cx="43" cy="23" r="1.7" fill="var(--hi)"/><path d="M38 27c1.5 1.3 3 1.3 4.5 0" stroke="var(--hi)" stroke-width="1.5" fill="none" stroke-linecap="round"/>',
  raid: '<path d="M32 6c14 0 23 9 23 22 0 8-4 13-9 16v9a4 4 0 0 1-4 4H22a4 4 0 0 1-4-4v-9c-5-3-9-8-9-16C9 15 18 6 32 6z" fill="var(--sp)"/><path d="M9 24c14-5 32-5 46 0l-1-6C50 10 42 6 32 6S14 10 10 18z" fill="var(--lo)"/><path d="M15 29h15v5a7.5 7.5 0 0 1-15 0z" fill="var(--ink)"/><circle cx="42" cy="33" r="5" fill="var(--ink)"/><circle cx="43.5" cy="31.5" r="1.6" fill="var(--hi)"/><path d="M26 57v-7M32 57v-7M38 57v-7" stroke="var(--ink)" stroke-width="3"/>',
  orion: '<circle cx="32" cy="32" r="19" fill="var(--sp)"/><path d="M14 38c10 5 27 4 36-3-2 9-9 16-18 16-8 0-15-5-18-13z" fill="var(--lo)"/><path d="M14 26C6 29 2 34 4 37c3 5 18 4 33-1s26-13 24-17c-1-3-6-3-13-2" fill="none" stroke="var(--hi)" stroke-width="4" stroke-linecap="round"/><circle cx="27" cy="25" r="2.5" fill="var(--ink)"/><circle cx="37" cy="25" r="2.5" fill="var(--ink)"/>',
  discovery: '<path d="M22 8h20v7c0 4 12 9 12 22 0 12-9 20-22 20S10 49 10 37c0-13 12-18 12-22z" fill="var(--sp)"/><path d="M19 6h26v7H19zM11 40c12 5 30 5 42 0-2 11-10 17-21 17S13 51 11 40z" fill="var(--lo)"/><circle cx="26" cy="31" r="2.5" fill="var(--ink)"/><circle cx="38" cy="31" r="2.5" fill="var(--ink)"/><path d="M29 35c2 2 4 2 6 0" stroke="var(--ink)" stroke-width="2" fill="none" stroke-linecap="round"/>',
  total: '<path d="M14 6h34a5 5 0 0 1 5 5v42a5 5 0 0 1-5 5H14z" fill="var(--sp)"/><path d="M14 6h7v52h-7a4 4 0 0 1-4-4V10a4 4 0 0 1 4-4z" fill="var(--lo)"/><path d="M40 6h7v18l-3.5-3-3.5 3z" fill="var(--hi)"/><circle cx="31" cy="34" r="2.5" fill="var(--ink)"/><circle cx="43" cy="34" r="2.5" fill="var(--ink)"/><path d="M34 39c2 2 4 2 6 0" stroke="var(--ink)" stroke-width="2" fill="none" stroke-linecap="round"/>',
};
export const KIND_COLORS: Record<Kind, string> = { ...SOURCE_COLORS, discovery: SPECIES_COLORS[0], total: STATE_COLORS.accent };

export function h<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text?: string): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text !== undefined) node.textContent = text;
  return node;
}

export const svg = (html: string, cls = ''): HTMLElement => {
  const span = h('span', `gi${cls ? ` ${cls}` : ''}`);
  span.innerHTML = html;
  return span;
};

export function picture(kind: Kind, cls = ''): HTMLElement {
  const box = h('span', `pic${cls ? ` ${cls}` : ''}`);
  box.style.setProperty('--sp', KIND_COLORS[kind]);
  box.innerHTML = `<svg viewBox="0 0 64 64" aria-hidden="true">${PICS[kind]}</svg>`;
  return box;
}

/** What a tab shows: the result and what made it (left), the details (right), a table that needs the whole width (below). */
export interface View {
  side: HTMLElement[];
  main: HTMLElement[];
  wide?: HTMLElement[];
}

/** A line of the result: a name, its bar on the same scale as the others, the figure. */
export interface Line {
  name: string;
  value: number;
  /** The bar's colour; without one the line has no bar (a figure that is not MSU). */
  color?: string;
  /** The figure as written, when it is not MSU. */
  text?: string;
  glyph?: HTMLElement;
  /** What the figure is made of, small under it. */
  note?: string;
  title?: string;
}

/** A column of the chart: what it brought by colour (MSU), what it cost (below the line), its net. */
export interface Column {
  start: number;
  up: { color: string; name: string; msu: number }[];
  down: number;
  net: number;
  /** «12 spedizioni»: the column's tooltip. */
  what: string;
  busy: boolean;
}

export interface PartsContext {
  doc: Document;
  t: T;
  locale: string;
  period: Period;
  ships: ShipsInfo;
}

export type Parts = ReturnType<typeof journalParts>;

export function journalParts({ doc, t, locale, period, ships }: PartsContext) {
  const fmt = (n: number) => formatUnits(n, locale);
  const sign = (n: number) => `${n < 0 ? '−' : ''}${fmt(Math.abs(n))}`;
  const count = (n: number) => n.toLocaleString(locale);
  const pct = (share: number) => share.toLocaleString(locale, { style: 'percent', minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const msuWord = (n: number) => `${sign(n)} MSU`;
  /** Today and yesterday go by the hour, the longer periods by the day. */
  const single = period === 'today' || period === 'yesterday';
  const day = (at: number) => new Date(at).toLocaleDateString(locale, { weekday: 'short', day: '2-digit', month: '2-digit' });
  const when = (start: number) => (single ? `${String(new Date(start).getHours()).padStart(2, '0')}:00` : day(start));

  /** A zone of the sheet, with its title and, beside it, what can be done there. */
  const section = (title: string, body: HTMLElement[], action?: HTMLElement, cls = ''): HTMLElement => {
    const box = h('section', `sec${cls ? ` ${cls}` : ''}`);
    if (title) {
      const head = h('div', 'card-head');
      head.append(h('h3', '', title));
      if (action) head.append(action);
      box.append(head);
    }
    box.append(...body);
    return box;
  };

  /** «55 spedizioni · 34,2M a spedizione»: figures and words in turn. */
  const words = (...pairs: [string, string][]): HTMLElement => {
    const p = h('p', 'hero-sub');
    pairs.forEach(([n, word], i) => p.append(i ? ' · ' : '', h('b', '', n), ` ${word}`));
    return p;
  };

  /**
   * The result: its drawing, the figure, how many missions made it, and metal, crystal and deuterium, always alike;
   * each one's share of what came in is in its tooltip, `ships` (MSU) counted in the whole.
   */
  const hero = (o: { kind: Kind; value: number; unit?: string; sub: HTMLElement; res?: Res3; ships?: number; title?: string }): HTMLElement => {
    const box = h('section', 'sec hero');
    const top = h('div', 'hero-top');
    const figure = h('div', 'hero-net');
    const v = h('b', `hero-v${o.value < 0 ? ' neg' : ''}`, `${o.value > 0 ? '+' : ''}${o.unit ? count(o.value) : sign(o.value)}`);
    v.append(h('small', '', o.unit ?? 'MSU'));
    if (o.title) v.title = o.title;
    figure.append(v, o.sub);
    top.append(picture(o.kind, 'big'), figure);
    box.append(top);
    if (o.res) {
      const worth = { metal: o.res.metal, crystal: o.res.crystal * 1.5, deuterium: o.res.deuterium * 3 };
      const all = RES3.reduce((a, k) => a + Math.abs(worth[k]), o.ships ?? 0);
      const tiles = h('div', 'res-tiles');
      for (const k of RES3) {
        const tile = h('div', `res-tile ${k[0]}`);
        tile.append(svg(resIconSvg(k, 16)), h('span', 'rt-k', t(`msg.res.${k}`)), h('b', o.res[k] < 0 ? 'neg' : '', sign(o.res[k])));
        if (all) tile.title = `${t(`msg.res.${k}`)}: ${msuWord(worth[k])} (${Math.round((Math.abs(worth[k]) / all) * 100)}%)`;
        tiles.append(tile);
      }
      box.append(tiles);
    }
    return box;
  };

  const lines = (list: Line[]): HTMLElement => {
    const box = h('section', 'sec lines');
    const max = Math.max(1, ...list.filter((l) => l.color).map((l) => Math.abs(l.value)));
    for (const l of list) {
      const row = h('div', 'ln');
      const name = h('span', 'ln-k');
      if (l.glyph) name.append(l.glyph);
      name.append(l.name);
      row.append(name, h('b', l.value < 0 ? 'neg' : '', l.text ?? sign(l.value)));
      if (l.color) {
        const track = h('span', 'track');
        // A loss is striped: told from a gain without its colour.
        const fill = h('i', l.value < 0 ? 'loss' : '');
        fill.style.width = `${(Math.abs(l.value) / max) * 100}%`;
        fill.style.background = l.value < 0 ? '' : l.color;
        if (l.value) track.append(fill);
        row.append(track);
      }
      if (l.note) row.append(h('small', 'ln-n', l.note));
      if (l.title) row.title = l.title;
      box.append(row);
    }
    return box;
  };

  /** Ship tiles, found or lost: picture, how many, name. */
  const shipGrid = (units: [string, number][], lost: boolean): HTMLElement => {
    const list = h('div', `ships${lost ? ' lost' : ''}`);
    for (const [id, n] of units.sort((x, y) => Number(x[0]) - Number(y[0]))) {
      // Defences (raids suffered) have no ship name: the technology's.
      const name = Number(id) >= 400 ? techName(Number(id), locale, {}, t) : shipName(Number(id), ships, t);
      const tile = h('div', 'ship');
      tile.title = name;
      const info = h('div', 'ship-info');
      info.append(h('b', lost ? 'neg' : 'pos', `${lost ? '−' : '+'}${count(n)}`), h('span', 'ship-name', name));
      tile.append(shipIcon(doc, Number(id), name, 'ship-img'), info);
      list.append(tile);
    }
    return list;
  };

  /**
   * The period over time, small: a column per hour or day, what was lost below the line; a click shows that column's
   * details. When it all happened in one column there is nothing to compare: a line says when.
   */
  const timeline = (cols: Column[], focus: number | null, pick: (start: number | null) => void, lossWord: string): HTMLElement[] => {
    const busy = cols.filter((c) => c.busy);
    if (!busy.length) return [];
    // «Tutto» goes further back than the chart's days: one column of them may not be all.
    if (busy.length === 1 && period !== 'all') {
      const p = h('p', 'when', t(single ? 'exp.allAtHour' : 'exp.allOnDay', { when: when(busy[0]!.start) }));
      return [section('', [p], undefined, 'time')];
    }
    let all: HTMLElement | undefined;
    if (focus !== null) {
      all = h('button', 'act ghost', t('exp.focusAll'));
      all.addEventListener('click', () => pick(null));
    }
    const wide = cols.length > 7;
    const label = (c: Column, i: number) => {
      const d = new Date(c.start);
      if (single) return d.getHours() % 6 === 0 ? String(d.getHours()) : '';
      if (!wide) return d.toLocaleDateString(locale, { weekday: 'short' });
      return (cols.length - 1 - i) % 7 === 0 ? String(d.getDate()) : '';
    };
    const upOf = (c: Column) => c.up.reduce((a, x) => a + x.msu, 0);
    const maxUp = Math.max(0, ...cols.map(upOf));
    const maxDown = Math.max(0, ...cols.map((c) => c.down));
    const chart = h('div', `chart${wide ? ' dense' : ''}`);
    chart.style.setProperty('--n', String(cols.length));
    // One scale for both sides, so a loss reads as large as it was.
    chart.style.setProperty('--up', String(maxUp || (maxDown ? 0 : 1)));
    chart.style.setProperty('--down', String(maxDown));
    cols.forEach((c, i) => {
      const on = focus === c.start;
      const col = h('button', `col${on ? ' on' : ''}${c.busy ? '' : ' empty'}`);
      col.type = 'button';
      col.dataset.key = `col-${c.start}`;
      const parts = c.up.filter((x) => x.msu).map((x) => `${x.name} ${fmt(x.msu)}`);
      if (c.down) parts.push(`${lossWord} −${fmt(c.down)}`);
      col.title = [when(c.start), c.what, msuWord(c.net), ...parts].join(' · ');
      col.setAttribute('aria-label', col.title);
      col.setAttribute('aria-pressed', String(on));
      if (!wide) col.append(h('span', `tot${c.net < 0 ? ' neg' : ''}`, c.busy ? sign(c.net) : ''));
      const stack = h('span', 'stack');
      stack.style.height = `${maxUp ? (upOf(c) / maxUp) * 100 : 0}%`;
      for (const x of c.up) {
        if (!x.msu) continue;
        const seg = h('i');
        seg.style.flexGrow = String(x.msu);
        seg.style.background = x.color;
        stack.append(seg);
      }
      const area = h('span', 'area');
      area.append(stack);
      col.append(area);
      if (maxDown) {
        const loss = h('span', 'loss');
        if (c.down) {
          const bar = h('i');
          bar.style.height = `max(2px, ${(c.down / maxDown) * 100}%)`;
          loss.append(bar);
        }
        col.append(loss);
      }
      col.append(h('span', 'lbl', label(c, i)));
      col.addEventListener('click', () => pick(on ? null : c.start));
      chart.append(col);
    });
    const body = [chart];
    if (maxDown) {
      const legend = h('div', 'chart-legend');
      const sw = h('i');
      sw.style.background = CHART_COLORS.down;
      legend.append(sw, `${lossWord} (MSU)`);
      body.push(legend);
    }
    return [section(t(single ? 'exp.byHour' : 'exp.byDay'), body, all, 'time')];
  };

  /** The colours and names of what a column or a mix is made of, resources then ships. */
  const mixParts = (mix: Res3 & { ships?: number }, shipsWord: string): Column['up'] => [
    ...RES3.map((k) => ({ color: MIX_COLORS[k], name: t(`msg.res.${k}`), msu: mix[k] })),
    ...(mix.ships ? [{ color: MIX_COLORS.ships, name: shipsWord, msu: mix.ships }] : []),
  ];

  /** A table whose first column is a name; a cell is a text or one with its own class. */
  type Cell = string | HTMLElement | { text: string; cls: string };
  const table = (heads: (string | HTMLElement)[], rows: { cells: Cell[]; cls?: string }[], cls = ''): HTMLElement => {
    const tbl = h('table', cls);
    const hr = h('tr');
    for (const x of heads) {
      const th = h('th');
      th.append(x);
      hr.append(th);
    }
    tbl.append(hr);
    for (const r of rows) {
      const tr = h('tr', r.cls ?? '');
      for (const c of r.cells) {
        const td = h('td', typeof c === 'object' && 'text' in c && 'cls' in c ? c.cls : '');
        td.append(typeof c === 'object' && 'text' in c && 'cls' in c ? c.text : (c as string | HTMLElement));
        tr.append(td);
      }
      tbl.append(tr);
    }
    const scroll = h('div', 'scroll');
    scroll.append(tbl);
    return scroll;
  };
  /** A resource's symbol as a column head, its name for the pointer and screen readers. */
  const resHead = (k: 'metal' | 'crystal' | 'deuterium' | 'darkMatter') => {
    const x = svg(resIconSvg(k, 14), `r-${k}`);
    x.title = t(`msg.res.${k}`);
    x.setAttribute('role', 'img');
    x.setAttribute('aria-label', x.title);
    return x;
  };
  /** A figure of a table: red below zero, a dash when there is none. */
  const cell = (n: number, cls = ''): Cell => ({ text: n ? sign(n) : '—', cls: n < 0 ? 'neg' : cls });

  /** «Navi trovate: 464M MSU (24%)»: a figure's share of all that came in. */
  const shareOf = (name: string, value: number, all: number) => `${name}: ${msuWord(value)}${all ? ` (${Math.round((value / all) * 100)}%)` : ''}`;

  return { t, locale, single, shareOf, fmt, sign, count, pct, msuWord, day, when, section, words, hero, lines, shipGrid, timeline, mixParts, table, resHead, cell };
}
