/**
 * Expedition journal window: what expeditions brought per period, outcomes, ships found and
 * lost, day by day. Shadow DOM, like the planner. Stored data only: no network, no game action.
 */
import { icon } from '../../core/icons';
import { helpButton } from '../../core/tour';
import { CHART_COLORS, OUTCOME_COLORS, WINDOW_SHEET } from '../../core/sheet';
import type { Store } from '../../core/storage';
import { formatUnits } from '../../core/format';
import { SHIPS_INFO_KEY, type ShipsInfo } from '../../data/fleet-dispatcher';
import type { Outcome } from '../../data/messages';
import { breakdown, byDay, dayTotals, daySeries, entriesIn, hourSeries, JOURNAL_KEY, msu, periodRange, periodStats, raidDays, raidHours, raidStats, raidTargets, valueMix, type Bucket, type Journal, type Period, type PeriodStats } from '../../engines/expeditions';
import { resIconSvg } from '../../core/res-icons';
import { iconSvg } from '../fleet/icons';
import { FOLD_KEY } from './index';
import { shipIcon, shipName } from '../../data/ship-icons';
import { techName } from '../../data/tech-names';
import type { T } from '../../core/i18n';
import { JOURNAL_CSS } from './style';
import { clearOrion, hasOrion, loadOrion, ORION_CSS, orionCount, orionCsv, orionData, orionState, orionValues, orionView } from './orion-view';
import { followViewport, revealActiveTabs } from '../../core/viewport';

export const JOURNAL_ID = 'fut-journal';
const PERIOD_KEY = 'exp.period';
const KIND_KEY = 'exp.kind';
/** Expeditions, discovery missions (artefacts, lifeform XP), imported raids and Orion anomalies, each its own tab, and the total of them all last. */
export type Kind = 'total' | 'expedition' | 'discovery' | 'raid' | 'orion';
const PERIODS: Period[] = ['today', 'yesterday', 'week', 'month', 'all'];
const ORDER: Outcome[] = ['resource', 'darkmatter', 'ship', 'item', 'trader', 'early', 'late', 'pirate', 'alien', 'blackhole', 'nothing', 'artefact', 'lifeform', 'unknown'];

export interface JournalOptions {
  doc: Document;
  store: Store;
  now: number;
  locale: string;
  t: T;
  /** The tab to open on (the Orion pages open the Orion one). */
  kind?: Kind;
  /** The «?» in the head: this window's own guide (modules/guide). */
  onHelp?: () => void;
}

let keyHandler: ((e: KeyboardEvent) => void) | null = null;

function h<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text?: string): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text !== undefined) node.textContent = text;
  return node;
}

export function closeJournal(doc: Document): void {
  doc.getElementById(JOURNAL_ID)?.remove();
  if (keyHandler) doc.removeEventListener('keydown', keyHandler, true);
  keyHandler = null;
}

export function openJournal(o: JournalOptions): void {
  const { doc, t, locale, store } = o;
  closeJournal(doc);
  const host = doc.createElement('div');
  host.id = JOURNAL_ID;
  const root = host.attachShadow({ mode: 'open' });
  const style = h('style');
  style.textContent = WINDOW_SHEET + JOURNAL_CSS + ORION_CSS;
  const backdrop = h('div', 'backdrop');
  const panel = h('div', 'panel');
  backdrop.append(panel);
  root.append(style, backdrop);
  doc.body.append(host);
  // On a phone showing the page zoomed out: the window over the whole screen, at the phone's own size.
  followViewport(doc, backdrop, 'cover');

  const fmt = (n: number) => formatUnits(n, locale);
  const ships = store.get<ShipsInfo>(SHIPS_INFO_KEY, {});
  let period = store.get<Period>(PERIOD_KEY, 'week');
  if (!PERIODS.includes(period)) period = 'week';
  let confirmClear = false;
  let kind = o.kind ?? store.get<Kind>(KIND_KEY, 'expedition');
  /** Filters, sorting and the column picked on the Orion tab: kept while the window is open. */
  const orion = orionState();
  /** The chart column picked (its start), whose outcomes and ships are shown; null = the whole period. */
  let focus: number | null = null;
  /** Expeditions: the «In depth» page (rarity by outcome) in place of the statement. */
  let deep = false;
  const MIX_COLORS = { metal: 'var(--m)', crystal: 'var(--c)', deuterium: 'var(--d)', ships: CHART_COLORS.ships } as const;
  const svg = (html: string) => {
    const span = h('span', 'gi');
    span.innerHTML = html;
    return span;
  };

  const pct = (share: number) => share.toLocaleString(locale, { style: 'percent', minimumFractionDigits: 1, maximumFractionDigits: 1 });

  /**
   * The size the report gives, as the game's rarity (normal common, big rare, huge epic) in the inbox colours: how many,
   * and their share of the reports that have a size («Niente» and imported days have none).
   */
  const sizeLine = (sizes: PeriodStats['sizes']): HTMLElement | null => {
    const sized = sizes[0] + sizes[1] + sizes[2];
    if (!sized) return null;
    const line = h('div', 'sizes');
    for (const i of [2, 1, 0] as const) {
      const sz = h('span', `sz rar-${i}`, `${t(`msg.size.${i}`)} `);
      sz.append(h('b', '', sizes[i].toLocaleString(locale)), h('span', 'sz-p', pct(sizes[i] / sized)));
      line.append(sz);
    }
    return line;
  };

  /** Ship tiles, found or lost: picture, how many, name. */
  const shipGrid = (units: [string, number][], lost: boolean) => {
    const list = h('div', `ships${lost ? ' lost' : ''}`);
    for (const [id, n] of units.sort((x, y) => Number(x[0]) - Number(y[0]))) {
      // Defences (raids suffered) have no ship name: the technology's.
      const name = Number(id) >= 400 ? techName(Number(id), locale, {}, t) : shipName(Number(id), ships, t);
      const tile = h('div', 'ship');
      const info = h('div', 'ship-info');
      info.append(h('b', lost ? 'neg' : 'pos', `${lost ? '−' : '+'}${n.toLocaleString(locale)}`), h('span', 'ship-name', name));
      tile.append(shipIcon(doc, Number(id), name, 'ship-img'), info);
      list.append(tile);
    }
    return list;
  };

  /**
   * Expeditions in depth: each outcome split into common, rare and epic (with its share of the row), resources by kind,
   * what a find brings on average at each rarity, and the items found. The period's, from the reports kept.
   */
  const deepView = (entries: Parameters<typeof breakdown>[0]): HTMLElement[] => {
    const b = breakdown(entries);
    const card = h('div', 'card deep');
    const head = h('div', 'card-head deep-head');
    head.append(h('h3', '', `${t('exp.deep')} · ${t(`exp.period.${period}`)}`));
    const back = h('button', 'act ghost deep-back', t('exp.deepBack'));
    back.type = 'button';
    back.addEventListener('click', () => {
      deep = false;
      draw();
      root.querySelector<HTMLElement>('.deep-open')?.focus();
    });
    head.append(back);
    card.append(head);
    const SIZES = [2, 1, 0] as const;
    const sum = (n: readonly number[]) => n[0]! + n[1]! + n[2]!;
    const rarityHead = (first: string) => {
      const tr = h('tr');
      tr.append(h('th', '', first));
      for (const i of SIZES) tr.append(h('th', `rar-${i}`, t(`msg.size.${i}`)));
      tr.append(h('th', '', t('exp.kind.total')));
      return tr;
    };
    const named = (label: string, res?: 'metal' | 'crystal' | 'deuterium' | 'darkMatter') => {
      const c = h('td');
      if (res) {
        // In the resource's own colour, as the game shows it.
        const ic = svg(resIconSvg(res, 13));
        ic.classList.add(`r-${res}`);
        c.append(ic, ' ');
      }
      c.append(label);
      return c;
    };
    // How many of each rarity, and their share of the row; `count`, when given, is the row's total with what has no rarity;
    // `of`, the expeditions of the period: the total's share of them (how often a black hole comes, Nicola 2026-12-21).
    const countRow = (cell: HTMLTableCellElement, n: readonly number[], cls = '', count = sum(n), of = 0) => {
      const tr = h('tr', cls);
      tr.append(cell);
      const all = sum(n);
      for (const i of SIZES) {
        const td = h('td', n[i] ? '' : 'nil pc');
        if (n[i]) td.append(h('b', '', n[i]!.toLocaleString(locale)), h('small', '', pct(n[i]! / all)));
        else td.textContent = '—';
        tr.append(td);
      }
      const total = h('td', 'hi');
      total.append(h('b', '', count.toLocaleString(locale)));
      if (of) total.append(h('small', '', pct(count / of)));
      tr.append(total);
      return tr;
    };
    const has = (k: Outcome) => !!b.outcomes[k] && sum(b.outcomes[k]!.n) > 0;
    // Outcomes that are one thing to the player go in one row, each kept below it: early and late returns, pirates and aliens.
    const GROUPS: Partial<Record<Outcome, [string, Outcome[]]>> = { early: ['exp.deepReturn', ['early', 'late']], pirate: ['exp.deepFight', ['pirate', 'alien']] };
    const inGroup = new Set(Object.values(GROUPS).flatMap(([, ks]) => ks));
    type Res3 = 'metal' | 'crystal' | 'deuterium';
    // One block per row of the table: the row, then what it splits into.
    const blocks: { label: string; n: number[]; count?: number; subs: [string, readonly number[], Res3?][] }[] = [];
    for (const k of ORDER) {
      const group = GROUPS[k];
      if (group) {
        const ks = group[1].filter(has);
        if (!ks.length) continue;
        const n = [0, 1, 2].map((i) => ks.reduce((a, x) => a + b.outcomes[x]!.n[i]!, 0));
        blocks.push({ label: t(group[0]), n, subs: ks.map((x): [string, readonly number[]] => [t(`msg.out.${x}`), b.outcomes[x]!.n]) });
      } else if (!inGroup.has(k) && has(k)) {
        const subs = k !== 'resource' ? [] : (['metal', 'crystal', 'deuterium'] as const).filter((r) => sum(b.res[r].n)).map((r): [string, readonly number[], Res3] => [t(`msg.res.${r}`), b.res[r].n, r]);
        blocks.push({ label: t(`msg.out.${k}`), n: [...b.outcomes[k]!.n], subs });
      } else if (b.plain[k]) {
        // The trader, a black hole, «Niente»: the game gives them no rarity, only how many (issue 376).
        blocks.push({ label: t(`msg.out.${k}`), n: [0, 0, 0], count: b.plain[k], subs: [] });
      }
    }
    if (!blocks.length) card.append(h('p', 'empty', t('exp.deepEmpty')));
    else {
      card.append(h('h4', '', t('exp.deepByOutcome')));
      const table = h('table', 'rt');
      const thead = h('thead');
      thead.append(rarityHead(t('exp.deepOutcome')));
      table.append(thead);
      const totals = [0, 0, 0];
      const all = blocks.reduce((a, x) => a + (x.count ?? sum(x.n)), 0);
      for (const { label, n, count, subs } of blocks) {
        for (const i of SIZES) totals[i]! += n[i]!;
        const body = h('tbody');
        body.append(countRow(named(label), n, '', count, all));
        for (const [name, sn, res] of subs) body.append(countRow(named(name, res), sn, 'sub', sum(sn), all));
        table.append(body);
      }
      const foot = h('tbody', 'sum');
      // The shares stay those of the expeditions with a rarity; the count is every expedition (100%, aligned with the rows).
      foot.append(countRow(named(t('exp.kind.total')), totals, 'sum', all, all));
      table.append(foot);
      const scroll = h('div', 'scroll');
      scroll.append(table);
      card.append(scroll);

      // What one find brings, by rarity: resources in their own unit, dark matter in DM, ships in MSU.
      const avgRows: [string, 'metal' | 'crystal' | 'deuterium' | 'darkMatter' | undefined, { n: readonly number[]; value: readonly number[] } | undefined][] = [
        [t('msg.res.metal'), 'metal', b.res.metal],
        [t('msg.res.crystal'), 'crystal', b.res.crystal],
        [t('msg.res.deuterium'), 'deuterium', b.res.deuterium],
        [t('msg.res.darkMatter'), 'darkMatter', b.outcomes.darkmatter],
        [`${t('msg.out.ship')} · MSU`, undefined, b.outcomes.ship],
      ];
      const shown = avgRows.filter(([, , r]) => r && sum(r.n));
      if (shown.length) {
        card.append(h('h4', '', t('exp.deepAvg')));
        const avg = h('table', 'rt');
        const avgHead = h('thead');
        avgHead.append(rarityHead(''));
        avg.append(avgHead);
        for (const [label, res, r] of shown) {
          const tr = h('tr');
          tr.append(named(label, res));
          for (const i of SIZES) tr.append(h('td', r!.n[i] ? '' : 'nil', r!.n[i] ? fmt(r!.value[i]! / r!.n[i]!) : '—'));
          // Every find of the kind, whatever its rarity.
          tr.append(h('td', 'hi', fmt(sum(r!.value) / sum(r!.n))));
          avg.append(tr);
        }
        const wrap = h('div', 'scroll');
        wrap.append(avg);
        card.append(wrap);
      }
    }
    if (b.items.length) {
      card.append(h('h4', '', t('exp.deepItems')));
      const list = h('table');
      for (const [name, n] of b.items) {
        const tr = h('tr');
        tr.append(h('td', '', name), h('td', 'hi', n.toLocaleString(locale)));
        list.append(tr);
      }
      card.append(list);
    }
    if (b.unsized) card.append(h('p', 'deep-note', t('exp.deepUnsized', { n: b.unsized.toLocaleString(locale) })));
    return [card];
  };

  /**
   * Expeditions, as a statement: the net gain first and where it came from; then one column per
   * hour (a single day) or per day (longer periods), a click showing that column's outcomes and
   * ships; the days in a table at the end.
   */
  const expeditionView = (entries: Parameters<typeof periodStats>[0], s: PeriodStats): HTMLElement[] => {
    const out: HTMLElement[] = [];
    const sign = (n: number) => `${n < 0 ? '−' : ''}${fmt(Math.abs(n))}`;

    // Net gain, and where it came from.
    const hero = h('div', 'card hero');
    const top = h('div', 'hero-top');
    const net = h('div', 'hero-net');
    net.append(h('span', 'hero-k', `${t('exp.net')} · ${t(`exp.period.${period}`)}`));
    const big = h('b', `hero-v${s.netMsu < 0 ? ' neg' : ''}`, sign(s.netMsu));
    big.append(h('small', '', 'MSU'));
    net.append(big);
    const sub = h('p', 'hero-sub');
    sub.append(
      h('b', '', s.count.toLocaleString(locale)), ` ${t('exp.heroCount')} · `,
      h('b', '', s.count ? fmt(s.netMsu / s.count) : '—'), ` ${t('exp.heroAvg')}`,
    );
    net.append(sub);
    // The total split in two: what the resources brought, what the fleet brought (found − lost).
    const part = (label: string, value: number, note?: HTMLElement) => {
      const p = h('div', 'hero-part');
      const v = h('b', `hero-pv${value < 0 ? ' neg' : ''}`, sign(value));
      v.append(h('small', '', 'MSU'));
      p.append(h('span', 'hero-k', label), v);
      if (note) p.append(note);
      return p;
    };
    const resMsu = msu(s.res);
    const fleetMsu = msu(s.shipsValue) - msu(s.lostValue);
    const lostNote = h('span', 'hero-note');
    lostNote.append(`${t('exp.heroFound')} `, h('b', '', fmt(msu(s.shipsValue))));
    if (msu(s.lostValue)) lostNote.append(` · ${t('exp.heroLostShort')} `, h('b', 'neg', `−${fmt(msu(s.lostValue))}`));
    const debrisNote = s.debris ? h('span', 'hero-note') : undefined;
    debrisNote?.append(`${t('exp.heroDebris')} `, h('b', '', fmt(s.debris)));
    top.append(net, part(t('exp.heroRes'), resMsu, debrisNote), part(t('exp.heroFleet'), fleetMsu, lostNote));
    const mix = valueMix(s);
    const mixTotal = mix.metal + mix.crystal + mix.deuterium + mix.ships;
    const bar = h('div', 'mix');
    for (const k of ['metal', 'crystal', 'deuterium', 'ships'] as const) {
      if (!mix[k]) continue;
      const seg = h('i');
      seg.style.width = `${(mix[k] / (mixTotal || 1)) * 100}%`;
      seg.style.background = MIX_COLORS[k];
      seg.title = `${k === 'ships' ? t('exp.shipsFound') : t(`msg.res.${k}`)}: ${fmt(mix[k])} MSU (${Math.round((mix[k] / (mixTotal || 1)) * 100)}%)`;
      bar.append(seg);
    }
    const keys = h('div', 'mix-keys');
    const key = (glyph: HTMLElement, label: string, value: string, cls: string) => {
      const k = h('span', `mix-key ${cls}`);
      k.append(glyph, h('span', 'mk-l', label), h('b', '', value));
      keys.append(k);
    };
    key(svg(resIconSvg('metal', 15)), t('msg.res.metal'), fmt(s.res.metal), 'm');
    key(svg(resIconSvg('crystal', 15)), t('msg.res.crystal'), fmt(s.res.crystal), 'c');
    key(svg(resIconSvg('deuterium', 15)), t('msg.res.deuterium'), fmt(s.res.deuterium), 'd');
    key(svg(iconSvg('fleetValue', 15)), t('exp.shipsFound'), `${fmt(msu(s.shipsValue))} MSU`, 'sh');
    if (s.res.darkMatter) key(svg(resIconSvg('darkMatter', 15)), t('msg.res.darkMatter'), fmt(s.res.darkMatter), 'dm');
    hero.append(top);
    if (mixTotal) hero.append(bar);
    hero.append(keys);
    out.push(hero);

    // One column per hour (a single day) or per day.
    const single = period === 'today' || period === 'yesterday';
    const [from] = periodRange(period, o.now);
    const buckets: Bucket[] = single ? hourSeries(entries, from) : daySeries(entries, o.now, period === 'week' ? 7 : 30);
    const label = (b: Bucket, short: boolean) => {
      const d = new Date(b.start);
      if (single) return short ? (d.getHours() % 3 === 0 ? String(d.getHours()) : '') : `${String(d.getHours()).padStart(2, '0')}:00`;
      if (buckets.length <= 7) return d.toLocaleDateString(locale, { weekday: 'short', day: '2-digit' });
      return short ? (buckets.length - 1 - buckets.indexOf(b)) % 5 === 0 ? String(d.getDate()) : '' : d.toLocaleDateString(locale, { weekday: 'short', day: '2-digit', month: '2-digit' });
    };
    if (focus !== null && !buckets.some((b) => b.start === focus)) focus = null;
    const chartCard = h('div', 'card');
    const chartHead = h('div', 'card-head');
    chartHead.append(h('h3', '', t(single ? 'exp.byHour' : 'exp.byDay')));
    if (focus !== null) {
      const all = h('button', 'act ghost', t('exp.focusAll'));
      all.addEventListener('click', () => {
        focus = null;
        draw();
      });
      chartHead.append(all);
    }
    chartCard.append(chartHead);
    const chart = h('div', `chart${buckets.length > 14 ? ' dense' : ''}`);
    chart.style.setProperty('--n', String(buckets.length));
    const max = Math.max(1, ...buckets.map((b) => { const m = valueMix(b.stats); return m.metal + m.crystal + m.deuterium + m.ships; }));
    const losses = lossScale(chart, buckets.map((b) => msu(b.stats.lostValue)), max, t('exp.lost'));
    for (const b of buckets) {
      const m = valueMix(b.stats);
      const tot = m.metal + m.crystal + m.deuterium + m.ships;
      const col = h('button', `col${focus === b.start ? ' on' : ''}${b.stats.count ? '' : ' empty'}`);
      col.type = 'button';
      col.title = `${label(b, false)} · ${b.stats.count.toLocaleString(locale)} ${t('exp.heroCount')} · ${sign(b.stats.netMsu)} MSU`;
      col.setAttribute('aria-pressed', String(focus === b.start));
      // Net, as in the table below; the column's height is what was found, the ships lost go below the line.
      if (buckets.length <= 14) col.append(h('span', `tot${b.stats.netMsu < 0 ? ' neg' : ''}`, b.stats.count ? sign(b.stats.netMsu) : ''));
      const stack = h('span', 'stack');
      stack.style.height = `${Math.round((tot / max) * 100)}%`;
      for (const k of ['metal', 'crystal', 'deuterium', 'ships'] as const) {
        if (!m[k]) continue;
        const seg = h('i');
        seg.style.height = `${(m[k] / tot) * 100}%`;
        seg.style.background = MIX_COLORS[k];
        stack.append(seg);
      }
      const area = h('span', 'area');
      area.append(stack);
      col.append(area, ...losses(msu(b.stats.lostValue)), h('span', 'lbl', label(b, true)));
      col.addEventListener('click', () => {
        focus = focus === b.start ? null : b.start;
        draw();
      });
      chart.append(col);
    }
    chartCard.append(chart);
    if (losses.legend) chartCard.append(losses.legend);
    out.push(chartCard);

    // Outcomes and ships: of the column picked, or of the whole period.
    const picked = focus !== null ? buckets.find((b) => b.start === focus)! : null;
    const fs = picked ? picked.stats : s;
    const suffix = picked ? ` · ${label(picked, false)}` : '';
    const two = h('div', 'two');
    const outs = h('div', 'card');
    const outsHead = h('div', 'card-head');
    outsHead.append(h('h3', '', `${t('exp.outcomes')}${suffix}`));
    // Rarity by outcome, resources by kind, items: one click away, for whoever wants it.
    if (s.sizes[0] + s.sizes[1] + s.sizes[2]) {
      const more = h('button', 'act ghost deep-open', t('exp.deep'));
      more.type = 'button';
      more.addEventListener('click', () => {
        deep = true;
        focus = null;
        draw();
        // The button is gone with the redraw: the keyboard goes on from the way back.
        root.querySelector<HTMLElement>('.deep-back')?.focus();
      });
      outsHead.append(more);
    }
    outs.append(outsHead);
    const rows = ORDER.filter((k) => fs.outcomes[k]).sort((a, b) => (fs.outcomes[b] ?? 0) - (fs.outcomes[a] ?? 0));
    const total = rows.reduce((a, k) => a + (fs.outcomes[k] ?? 0), 0);
    const top1 = Math.max(1, ...rows.map((k) => fs.outcomes[k] ?? 0));
    if (!rows.length) outs.append(h('p', 'empty', t('exp.noneHere')));
    const list = h('div', 'outs');
    for (const k of rows) {
      const n = fs.outcomes[k] ?? 0;
      const track = h('span', 'track');
      const fill = h('i');
      fill.style.width = `${(n / top1) * 100}%`;
      fill.style.background = OUTCOME_COLORS[k] ?? OUTCOME_COLORS.unknown;
      track.append(fill);
      list.append(h('span', 'o-l', t(`msg.out.${k}`)), track, h('span', 'o-n', n.toLocaleString(locale)), h('span', 'o-p', pct(n / total)));
    }
    if (rows.length) outs.append(list);
    const sizes = sizeLine(fs.sizes);
    if (sizes) outs.append(sizes);
    const shipsCard = h('div', 'card');
    shipsCard.append(h('h3', '', `${t('exp.shipsFound')}${suffix}`));
    const found = Object.entries(fs.shipsFound);
    const lost = Object.entries(fs.lost);
    if (found.length) shipsCard.append(shipGrid(found, false));
    else shipsCard.append(h('p', 'empty', t('exp.noneHere')));
    if (lost.length) {
      shipsCard.append(h('h4', 'lost', t('exp.lost')));
      shipsCard.append(shipGrid(lost, true));
    }
    two.append(outs, shipsCard);
    out.push(two);

    // The days, in a table (longer periods only: a single day is the chart above).
    if (!single) {
      const card = h('div', 'card');
      card.append(h('h3', '', t('exp.daysTable')));
      const scroll = h('div', 'scroll');
      const table = h('table');
      const hr = h('tr');
      const th = (content: string | HTMLElement, title = '') => {
        const c = h('th');
        c.append(content);
        if (title) c.title = title;
        hr.append(c);
      };
      th(t('exp.day'));
      th(t('exp.countShort'));
      th(svg(resIconSvg('metal', 13)), t('msg.res.metal'));
      th(svg(resIconSvg('crystal', 13)), t('msg.res.crystal'));
      th(svg(resIconSvg('deuterium', 13)), t('msg.res.deuterium'));
      th(svg(resIconSvg('darkMatter', 13)), t('msg.res.darkMatter'));
      th(svg(iconSvg('fleetValue', 13)), t('exp.shipsShort'));
      th('MSU');
      th('');
      table.append(hr);
      const days = byDay(entries, 31);
      const top = Math.max(1, ...days.map((d) => d.stats.netMsu));
      for (const { day, stats } of days) {
        const tr = h('tr');
        if (focus === day) tr.className = 'on';
        const spark = h('td', 'spark-cell');
        const sp = h('i', 'spark');
        sp.style.width = `${Math.max(0, (stats.netMsu / top) * 100)}%`;
        spark.append(sp);
        tr.append(
          h('td', '', new Date(day).toLocaleDateString(locale, { weekday: 'short', day: '2-digit', month: '2-digit' })),
          h('td', '', String(stats.count)),
          h('td', 'm', fmt(stats.res.metal)),
          h('td', 'c', fmt(stats.res.crystal)),
          h('td', 'd', fmt(stats.res.deuterium)),
          h('td', 'dm', fmt(stats.res.darkMatter)),
          h('td', 'pos', fmt(msu(stats.shipsValue) - msu(stats.lostValue))),
          h('td', stats.netMsu < 0 ? 'neg' : 'hi', fmt(stats.netMsu)),
          spark,
        );
        table.append(tr);
      }
      scroll.append(table);
      card.append(scroll);
      out.push(card);
    }
    return out;
  };

  /**
   * Raids, as the expeditions: the net first (loot and harvested debris, minus the ships lost); one column
   * per hour or day, a click showing that column's targets and losses; the days in a table.
   */
  const raidView = (entries: Parameters<typeof raidStats>[0]): HTMLElement[] => {
    const out: HTMLElement[] = [];
    const r = raidStats(entries);
    const sign = (n: number) => `${n < 0 ? '−' : ''}${fmt(Math.abs(n))}`;
    const hero = h('div', 'card hero');
    const top = h('div', 'hero-top');
    const net = h('div', 'hero-net');
    net.append(h('span', 'hero-k', `${t('exp.raidNet')} · ${t(`exp.period.${period}`)}`));
    const big = h('b', `hero-v${r.netMsu < 0 ? ' neg' : ''}`, sign(r.netMsu));
    big.append(h('small', '', 'MSU'));
    const sub = h('p', 'hero-sub');
    // The average of the player's own raids: what the raids suffered cost stays out of it.
    const ownNet = r.netMsu + msu(r.taken) + r.sufferedLost;
    sub.append(h('b', '', r.count.toLocaleString(locale)), ` ${t('exp.raidHeroCount')} · `, h('b', '', r.count ? fmt(ownNet / r.count) : '—'), ` ${t('exp.raidAvg')}`);
    net.append(big, sub);
    const part = (label: string, value: number, note?: HTMLElement) => {
      const p = h('div', 'hero-part');
      const v = h('b', `hero-pv${value < 0 ? ' neg' : ''}`, sign(value));
      v.append(h('small', '', 'MSU'));
      p.append(h('span', 'hero-k', label), v);
      if (note) p.append(note);
      return p;
    };
    const debrisNote = msu(r.debris) ? h('span', 'hero-note') : undefined;
    debrisNote?.append(`${t('exp.raidDebris')} `, h('b', '', fmt(msu(r.debris))));
    top.append(net, part(t('exp.raidLoot'), msu(r.res), debrisNote), part(t('exp.raidLost'), -msu(r.lostValue)));
    // Raids on the player: what they took (their losses are with the units lost).
    if (r.suffered) top.append(part(t('exp.raidSuffered'), -msu(r.taken), h('span', 'hero-note', t('exp.raidSufferedNote', { n: r.suffered.toLocaleString(locale) }))));
    // The loot by resource, in MSU, as the expeditions' bar.
    const mix = { metal: r.res.metal, crystal: r.res.crystal * 1.5, deuterium: r.res.deuterium * 3 };
    const mixTotal = mix.metal + mix.crystal + mix.deuterium;
    const bar = h('div', 'mix');
    for (const k of ['metal', 'crystal', 'deuterium'] as const) {
      if (!mix[k]) continue;
      const seg = h('i');
      seg.style.width = `${(mix[k] / mixTotal) * 100}%`;
      seg.style.background = MIX_COLORS[k];
      seg.title = `${t(`msg.res.${k}`)}: ${fmt(mix[k])} MSU (${Math.round((mix[k] / mixTotal) * 100)}%)`;
      bar.append(seg);
    }
    const keys = h('div', 'mix-keys');
    for (const [k, cls] of [['metal', 'm'], ['crystal', 'c'], ['deuterium', 'd']] as const) {
      const key = h('span', `mix-key ${cls}`);
      key.append(svg(resIconSvg(k, 15)), h('span', 'mk-l', t(`msg.res.${k}`)), h('b', '', fmt(r.res[k])));
      keys.append(key);
    }
    hero.append(top);
    if (mixTotal) hero.append(bar);
    hero.append(keys);
    out.push(hero);

    // One column per hour (a single day) or per day: the loot's height, by resource.
    const single = period === 'today' || period === 'yesterday';
    const [from] = periodRange(period, o.now);
    const buckets = single ? raidHours(entries, from) : raidDays(entries, o.now, period === 'week' ? 7 : 30);
    const label = (start: number, short: boolean) => {
      const d = new Date(start);
      if (single) return short ? (d.getHours() % 3 === 0 ? String(d.getHours()) : '') : `${String(d.getHours()).padStart(2, '0')}:00`;
      if (buckets.length <= 7) return d.toLocaleDateString(locale, { weekday: 'short', day: '2-digit' });
      return short ? ((buckets.length - 1 - buckets.findIndex((b) => b.start === start)) % 5 === 0 ? String(d.getDate()) : '') : d.toLocaleDateString(locale, { weekday: 'short', day: '2-digit', month: '2-digit' });
    };
    if (focus !== null && !buckets.some((b) => b.start === focus)) focus = null;
    const chartCard = h('div', 'card');
    const chartHead = h('div', 'card-head');
    chartHead.append(h('h3', '', t(single ? 'exp.byHour' : 'exp.byDay')));
    if (focus !== null) {
      const all = h('button', 'act ghost', t('exp.focusAll'));
      all.addEventListener('click', () => {
        focus = null;
        draw();
      });
      chartHead.append(all);
    }
    chartCard.append(chartHead);
    const chart = h('div', `chart${buckets.length > 14 ? ' dense' : ''}`);
    chart.style.setProperty('--n', String(buckets.length));
    const max = Math.max(1, ...buckets.map((b) => msu(b.stats.res)));
    const losses = lossScale(chart, buckets.map((b) => msu(b.stats.lostValue)), max, t('exp.raidLost'));
    for (const b of buckets) {
      const tot = msu(b.stats.res);
      const busy = b.stats.count || tot;
      const col = h('button', `col${focus === b.start ? ' on' : ''}${busy ? '' : ' empty'}`);
      col.type = 'button';
      col.title = `${label(b.start, false)} · ${b.stats.count.toLocaleString(locale)} ${t('exp.raidHeroCount')} · ${sign(b.stats.netMsu)} MSU`;
      col.setAttribute('aria-pressed', String(focus === b.start));
      if (buckets.length <= 14) col.append(h('span', `tot${b.stats.netMsu < 0 ? ' neg' : ''}`, busy ? sign(b.stats.netMsu) : ''));
      const stack = h('span', 'stack');
      stack.style.height = `${Math.round((tot / max) * 100)}%`;
      const m = { metal: b.stats.res.metal, crystal: b.stats.res.crystal * 1.5, deuterium: b.stats.res.deuterium * 3 };
      for (const k of ['metal', 'crystal', 'deuterium'] as const) {
        if (!m[k]) continue;
        const seg = h('i');
        seg.style.height = `${(m[k] / tot) * 100}%`;
        seg.style.background = MIX_COLORS[k];
        stack.append(seg);
      }
      const area = h('span', 'area');
      area.append(stack);
      col.append(area, ...losses(msu(b.stats.lostValue)), h('span', 'lbl', label(b.start, true)));
      col.addEventListener('click', () => {
        focus = focus === b.start ? null : b.start;
        draw();
      });
      chart.append(col);
    }
    chartCard.append(chart);
    if (losses.legend) chartCard.append(losses.legend);
    out.push(chartCard);

    // Targets and losses: of the column picked, or of the whole period.
    const picked = focus !== null ? buckets.find((b) => b.start === focus)! : null;
    const span = picked ? entries.filter((e) => e.at >= picked.start && e.at < picked.start + (single ? 3_600_000 : 86_400_000)) : entries;
    const suffix = picked ? ` · ${label(picked.start, false)}` : '';
    const two = h('div', 'two');
    const targetsCard = h('div', 'card');
    targetsCard.append(h('h3', '', `${t('exp.raidTargets')}${suffix}`));
    const targets = raidTargets(span).slice(0, 10);
    if (!targets.length) targetsCard.append(h('p', 'empty', t('exp.noneHere')));
    const list = h('div', 'outs raids');
    const best = Math.max(1, ...targets.map((x) => x.msu));
    for (const x of targets) {
      const [g, sys] = x.coords.split(':');
      const link = h('a', 'o-l', `[${x.coords}]`) as HTMLAnchorElement;
      link.href = `/game/index.php?page=ingame&component=galaxy&galaxy=${g}&system=${sys}`;
      const track = h('span', 'track');
      const fill = h('i');
      fill.style.width = `${(x.msu / best) * 100}%`;
      fill.style.background = 'var(--m)';
      track.append(fill);
      list.append(link, track, h('span', 'o-n', `×${x.count.toLocaleString(locale)}`), h('span', 'o-p', `${fmt(x.msu)} MSU`));
    }
    if (targets.length) targetsCard.append(list);
    const lostCard = h('div', 'card');
    lostCard.append(h('h3', '', `${t('exp.raidLost')}${suffix}`));
    const lost = Object.entries(raidStats(span).lost);
    lostCard.append(lost.length ? shipGrid(lost, true) : h('p', 'empty', t('exp.noneHere')));
    two.append(targetsCard, lostCard);
    out.push(two);

    // The days with raids, in a table (longer periods only: a single day is the chart above).
    if (!single) {
      const card = h('div', 'card');
      card.append(h('h3', '', t('exp.daysTable')));
      const scroll = h('div', 'scroll');
      const table = h('table');
      const hr = h('tr');
      const th = (content: string | HTMLElement, title = '') => {
        const c = h('th');
        c.append(content);
        if (title) c.title = title;
        hr.append(c);
      };
      th(t('exp.day'));
      th(t('exp.countShort'));
      th(svg(resIconSvg('metal', 13)), t('msg.res.metal'));
      th(svg(resIconSvg('crystal', 13)), t('msg.res.crystal'));
      th(svg(resIconSvg('deuterium', 13)), t('msg.res.deuterium'));
      th(t('exp.raidDebris'));
      th(t('exp.raidLost'));
      th('MSU');
      th('');
      table.append(hr);
      const days = buckets.filter((b) => b.stats.count || b.stats.suffered || msu(b.stats.res)).reverse();
      const most = Math.max(1, ...days.map((d) => d.stats.netMsu));
      for (const { start, stats } of days) {
        const tr = h('tr');
        if (focus === start) tr.className = 'on';
        const spark = h('td', 'spark-cell');
        const sp = h('i', 'spark');
        sp.style.width = `${Math.max(0, (stats.netMsu / most) * 100)}%`;
        spark.append(sp);
        const lostMsu = msu(stats.lostValue);
        tr.append(
          h('td', '', new Date(start).toLocaleDateString(locale, { weekday: 'short', day: '2-digit', month: '2-digit' })),
          h('td', '', String(stats.count)),
          h('td', 'm', fmt(stats.res.metal)),
          h('td', 'c', fmt(stats.res.crystal)),
          h('td', 'd', fmt(stats.res.deuterium)),
          h('td', '', fmt(msu(stats.debris))),
          h('td', lostMsu ? 'neg' : '', lostMsu ? `−${fmt(lostMsu)}` : '—'),
          h('td', stats.netMsu < 0 ? 'neg' : 'hi', fmt(stats.netMsu)),
          spark,
        );
        table.append(tr);
      }
      scroll.append(table);
      card.append(scroll);
      out.push(card);
    }
    return out;
  };

  /**
   * Totale: what the period brought from every source, in MSU (expeditions, raids, Orion), and day by day with
   * the sum of each column; artefacts counted apart, never in the total (they have no MSU value). Nicola, 2026-11-29.
   */
  const totalView = (journal: Journal, hasRaids: boolean, hasAnomalies: boolean): HTMLElement[] => {
    const range = periodRange(period, o.now);
    const orionMsu = hasAnomalies ? orionValues(doc, store, locale, o.now) : [];
    const { days, sum } = dayTotals(Object.values(journal), orionMsu, range);
    if (!days.length) return [h('p', 'empty', Object.keys(journal).length || hasAnomalies ? t('exp.emptyPeriod') : t('exp.empty'))];
    const sign = (n: number) => `${n < 0 ? '−' : ''}${fmt(Math.abs(n))}`;
    const cols: { key: 'expedition' | 'raid' | 'artefacts' | 'orion'; label: string }[] = [
      { key: 'expedition', label: t('exp.kind.expedition') },
      ...(hasRaids ? [{ key: 'raid' as const, label: t('exp.kind.raid') }] : []),
      ...(hasAnomalies ? [{ key: 'orion' as const, label: t('exp.totalOrion') }] : []),
      { key: 'artefacts', label: t('exp.artefacts') },
    ];
    // The net on the left; its MSU sources in equal columns on the right, artefacts last and set apart (no MSU).
    const hero = h('div', 'card hero total-hero');
    const top = h('div', 'total-top');
    const net = h('div', 'hero-net');
    net.append(h('span', 'hero-k', `${t('exp.totalNet')} · ${t(`exp.period.${period}`)}`));
    const big = h('b', `hero-v${sum.total < 0 ? ' neg' : ''}`, sign(sum.total));
    big.append(h('small', '', 'MSU'));
    net.append(big);
    const parts = h('div', 'total-parts');
    top.style.setProperty('--n', String(cols.length));
    for (const c of cols) {
      const p = h('div', `hero-part${c.key === 'artefacts' ? ' apart' : ''}`);
      const value = sum[c.key];
      const v = h('b', `hero-pv${value < 0 ? ' neg' : ''}`, c.key === 'artefacts' ? value.toLocaleString(locale) : sign(value));
      if (c.key !== 'artefacts') v.append(h('small', '', 'MSU'));
      p.append(h('span', 'hero-k', c.label), v);
      parts.append(p);
    }
    top.append(net, parts);
    hero.append(top);
    // The total by resource (ships found and lost at their cost, Orion's fuel taken off), each in its own tile.
    const tiles = h('div', 'res-tiles');
    for (const [k, cls] of [['metal', 'm'], ['crystal', 'c'], ['deuterium', 'd']] as const) {
      const tile = h('div', `res-tile ${cls}`);
      const name = h('span', 'rt-k');
      name.append(svg(resIconSvg(k, 16)), t(`msg.res.${k}`));
      tile.append(name, h('b', sum.res[k] < 0 ? 'neg' : '', sign(sum.res[k])));
      tiles.append(tile);
    }
    hero.append(tiles);

    const card = h('div', 'card');
    card.append(h('h3', '', t('exp.byDay')));
    const scroll = h('div', 'scroll');
    const table = h('table', 'totals');
    const hr = h('tr');
    for (const label of [t('exp.day'), ...cols.map((c) => c.label), t('msg.res.metal'), t('msg.res.crystal'), t('msg.res.deuterium'), t('exp.totalMsu')]) hr.append(h('th', '', label));
    table.append(hr);
    const line = (first: string, row: (typeof days)[number], cls = '') => {
      const tr = h('tr', cls);
      tr.append(h('td', '', first));
      for (const c of cols) {
        const n = row[c.key];
        tr.append(h('td', c.key === 'artefacts' ? 'art' : n < 0 ? 'neg' : '', c.key === 'artefacts' ? (n ? n.toLocaleString(locale) : '—') : n ? sign(n) : '—'));
      }
      for (const [k, c] of [['metal', 'm'], ['crystal', 'c'], ['deuterium', 'd']] as const) tr.append(h('td', row.res[k] < 0 ? 'neg' : c, sign(row.res[k])));
      tr.append(h('td', row.total < 0 ? 'neg' : 'hi', sign(row.total)));
      return tr;
    };
    for (const d of days) table.append(line(new Date(d.day).toLocaleDateString(locale, { weekday: 'short', day: '2-digit', month: '2-digit' }), d));
    // The sum of every column, as the last line, when there is more than one day.
    if (days.length > 1) table.append(line(t('exp.total'), sum, 'sum'));
    scroll.append(table);
    card.append(scroll);
    return [hero, card];
  };

  const draw = () => {
    const journal = store.get<Journal>(JOURNAL_KEY, {});
    const inPeriod = entriesIn(journal, periodRange(period, o.now));
    const hasRaids = Object.values(journal).some((e) => e.kind === 'raid');
    if (kind === 'raid' && !hasRaids) kind = 'expedition';
    const hasAnomalies = hasOrion(store);
    if (kind === 'orion' && !hasAnomalies) kind = 'expedition';
    const entries = inPeriod.filter((e) => e.kind === kind);
    const s = periodStats(entries);
    const isDisc = kind === 'discovery';

    const head = h('div', 'head');
    const titles = h('div', 'titles');
    titles.append(h('h2', '', t(kind === 'orion' ? 'orion.title' : 'exp.title')));
    const close = h('button', 'close');
    close.append(icon(doc, 'close', 16));
    close.title = t('fleet.close');
    close.addEventListener('click', () => closeJournal(doc));
    head.append(titles);
    if (o.onHelp) head.append(helpButton(doc, t('tour.help'), o.onHelp));
    head.append(close);

    const tabs = h('div', 'tabs');
    for (const p of PERIODS) {
      const b = h('button', 'tab', t(`exp.period.${p}`));
      b.setAttribute('aria-pressed', String(p === period));
      b.addEventListener('click', () => {
        period = p;
        focus = null;
        orion.focus = null;
        store.set(PERIOD_KEY, p);
        draw();
      });
      tabs.append(b);
    }

    const kinds = h('div', 'tabs');
    for (const k of ['expedition', 'discovery', ...(hasRaids ? ['raid'] : []), ...(hasAnomalies ? ['orion'] : []), 'total'] as Kind[]) {
      const n = periodStats(inPeriod.filter((e) => e.kind === k));
      const count = k === 'orion' ? orionCount(store, period, o.now) : k === 'raid' ? raidStats(inPeriod).count : k === 'discovery' ? n.discoveries : n.count;
      // Totale: no count, its own name (the MSU are in the tab itself).
      const b = h('button', 'tab', k === 'total' ? t('exp.kind.total') : `${t(`exp.kind.${k}`)} · ${count.toLocaleString(locale)}`);
      b.setAttribute('aria-pressed', String(k === kind));
      b.addEventListener('click', () => {
        kind = k;
        focus = null;
        deep = false;
        orion.focus = null;
        store.set(KIND_KEY, k);
        draw();
      });
      kinds.append(b);
    }

    const parts: HTMLElement[] = [head, kinds, tabs];
    if (kind === 'orion') {
      parts.push(...orionView({ doc, store, t, locale, now: o.now, period, state: orion, redraw: draw, shipGrid }));
    } else if (kind === 'total') {
      parts.push(...totalView(journal, hasRaids, hasAnomalies));
    } else if (!entries.length) {
      parts.push(h('p', 'empty', Object.keys(journal).length ? t('exp.emptyPeriod') : t('exp.empty')));
    } else if (kind === 'expedition') {
      parts.push(...(deep ? deepView(entries) : expeditionView(entries, s)));
    } else if (kind === 'raid') {
      parts.push(...raidView(entries));
    } else {
      const kpis = h('div', 'kpis');
      const kpi = (label: string, value: string, cls = '', detail?: HTMLElement) => {
        const box = h('div', 'kpi');
        box.append(h('span', 'label', label), h('span', `value ${cls}`, value));
        if (detail) box.append(detail);
        kpis.append(box);
      };
      const triple = (r: { metal: number; crystal: number; deuterium: number }) => {
        const d = h('div', 'detail');
        d.append(h('span', 'm', fmt(r.metal)), h('span', 'c', fmt(r.crystal)), h('span', 'd', fmt(r.deuterium)));
        return d;
      };
      if (isDisc) {
        kpi(t('exp.kind.discovery'), s.discoveries.toLocaleString(locale));
        kpi(t('exp.artefacts'), s.artefacts.toLocaleString(locale), 'pos');
        kpi(t('exp.lfXp'), s.lfXp.toLocaleString(locale));
        kpi(t('exp.artefactsAvg'), s.discoveries ? (s.artefacts / s.discoveries).toLocaleString(locale, { maximumFractionDigits: 2 }) : '—');
      }
      parts.push(kpis);

      // Outcomes: one bar, then each outcome with count and share.
      const outs = h('div', 'card');
      outs.append(h('h3', '', t('exp.outcomes')));
      const total = Object.values(s.outcomes).reduce((a, b) => a + (b ?? 0), 0) || 1;
      const bar = h('div', 'bar');
      const legend = h('div', 'legend');
      for (const key of ORDER) {
        const n = s.outcomes[key];
        if (!n) continue;
        const seg = h('span');
        seg.style.width = `${(n / total) * 100}%`;
        seg.style.background = OUTCOME_COLORS[key] ?? OUTCOME_COLORS.unknown;
        seg.title = `${t(`msg.out.${key}`)}: ${n}`;
        bar.append(seg);
        const row = h('div');
        const dot = h('span', 'dot');
        dot.style.background = OUTCOME_COLORS[key] ?? OUTCOME_COLORS.unknown;
        row.append(dot, h('span', '', t(`msg.out.${key}`)), h('span', 'n', n.toLocaleString(locale)), h('span', 'pct', (n / total).toLocaleString(locale, { style: 'percent', minimumFractionDigits: 1, maximumFractionDigits: 1 })));
        legend.append(row);
      }
      outs.append(bar, legend);
      const sizes = sizeLine(s.sizes);
      if (sizes) outs.append(sizes);
      parts.push(outs);

      // Day by day.
      const days = byDay(entries, 31);
      if ((days.length > 1 || period !== 'today')) {
        const card = h('div', 'card');
        card.append(h('h3', '', t('exp.byDay')));
        const scroll = h('div', 'scroll');
        const table = h('table');
        const hr = h('tr');
        const labels = isDisc ? [t('exp.day'), t('exp.countShort'), t('exp.artefacts'), t('exp.lfXp')] : [t('exp.day'), t('exp.countShort'), t('msg.res.metal'), t('msg.res.crystal'), t('msg.res.deuterium'), t('exp.dmShort'), t('exp.shipsShort'), 'MSU'];
        for (const label of labels) hr.append(h('th', '', label));
        table.append(hr);
        for (const { day, stats } of days) {
          const tr = h('tr');
          if (isDisc) {
            tr.append(
              h('td', '', new Date(day).toLocaleDateString(locale, { weekday: 'short', day: '2-digit', month: '2-digit' })),
              h('td', '', stats.discoveries.toLocaleString(locale)),
              h('td', 'pos', stats.artefacts.toLocaleString(locale)),
              h('td', '', stats.lfXp.toLocaleString(locale)),
            );
            table.append(tr);
            continue;
          }
          tr.append(
            h('td', '', new Date(day).toLocaleDateString(locale, { weekday: 'short', day: '2-digit', month: '2-digit' })),
            h('td', '', String(stats.count)),
            h('td', 'm', fmt(stats.res.metal)),
            h('td', 'c', fmt(stats.res.crystal)),
            h('td', 'd', fmt(stats.res.deuterium)),
            h('td', 'dm', fmt(stats.res.darkMatter)),
            h('td', 'pos', fmt(msu(stats.shipsValue) - msu(stats.lostValue))),
            h('td', stats.netMsu < 0 ? 'neg' : '', fmt(stats.netMsu)),
          );
          table.append(tr);
        }
        scroll.append(table);
        card.append(scroll);
        parts.push(card);
      }
    }

    // Options and data.
    const foot = h('div', 'foot');
    const opt = h('label', 'opt');
    const box = h('input');
    box.type = 'checkbox';
    box.className = 'sw';
    box.setAttribute('role', 'switch');
    box.checked = store.get<boolean>(FOLD_KEY, true);
    box.addEventListener('change', () => store.set(FOLD_KEY, box.checked));
    opt.append(box, h('i', 'sw-track'), document.createTextNode(t('exp.fold')));
    const acts = h('div', 'acts');
    const exp = h('button', 'act', t('exp.export'));
    exp.title = t('exp.exportHint');
    exp.addEventListener('click', () => {
      const blob = new Blob([JSON.stringify({ app: 'future', kind: 'expedition-journal', exportedAt: o.now, entries: journal }, null, 1)], { type: 'application/json' });
      const a = doc.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `future-spedizioni-${new Date(o.now).toISOString().slice(0, 10)}.json`;
      doc.body.append(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    });
    // Two clicks, no browser dialog: the first arms the button.
    const clear = h('button', confirmClear ? 'act danger' : 'act ghost', confirmClear ? t('exp.clearConfirm') : t('exp.clear'));
    clear.addEventListener('click', () => {
      if (!confirmClear) {
        confirmClear = true;
        draw();
        return;
      }
      confirmClear = false;
      store.set(JOURNAL_KEY, {});
      draw();
    });
    if (kind === 'orion') {
      // The Orion archive: a CSV per day and the whole archive as JSON (files on this computer, only on a click).
      const save = (name: string, text: string, type: string) => {
        const a = doc.createElement('a');
        a.href = URL.createObjectURL(new Blob([text], { type }));
        a.download = name;
        doc.body.append(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      };
      const csv = h('button', 'act', t('orion.csv'));
      csv.addEventListener('click', () => {
        const d = orionData(doc, store, locale, o.now);
        save('orion-anomalies-per-day.csv', orionCsv(d.events, d.shipOf), 'text/csv');
      });
      const json = h('button', 'act', t('orion.json'));
      json.addEventListener('click', () => save('orion-anomalies.json', JSON.stringify(loadOrion(store), null, 1), 'application/json'));
      const wipe = h('button', confirmClear ? 'act danger' : 'act ghost', confirmClear ? t('exp.clearConfirm') : t('orion.clear'));
      wipe.addEventListener('click', () => {
        if (!confirmClear) {
          confirmClear = true;
          draw();
          return;
        }
        confirmClear = false;
        clearOrion(store);
        draw();
      });
      acts.append(csv, json, wipe);
    } else if (Object.keys(journal).length) acts.append(exp, clear);
    foot.append(opt, acts);
    parts.push(foot);

    panel.replaceChildren(...parts);
    // On a phone the tab strips scroll sideways: the ones in use stay in sight.
    if (panel.isConnected) revealActiveTabs(panel);
  };

  backdrop.addEventListener('click', (e) => {
    if (e.target === backdrop) closeJournal(doc);
  });
  keyHandler = (e: KeyboardEvent) => {
    if (e.key === 'Escape') closeJournal(doc);
  };
  doc.addEventListener('keydown', keyHandler, true);
  draw();
}

/**
 * The part of a day chart below the line: what was lost (ships, units), in its own colour and with a legend,
 * so a day at a loss never looks like a gain. Nothing below the line when nothing was lost in the period.
 * The bar for one column, from its loss in MSU.
 */
/** The column's part below the line, and the key to it (null without losses), to go under the chart. */
type Losses = ((msu: number) => HTMLElement[]) & { legend: HTMLElement | null };
function lossScale(chart: HTMLElement, lost: number[], maxUp: number, word: string): Losses {
  const maxDown = Math.max(0, ...lost);
  if (!maxDown) return Object.assign(() => [], { legend: null });
  // One scale for both sides, so a loss reads as large as it was; only losses: a strip above for the totals.
  const up = maxUp > 0 ? maxUp / (maxUp + maxDown) : 0.15;
  chart.classList.add('signed');
  chart.style.setProperty('--up', up.toFixed(3));
  chart.style.setProperty('--down', (1 - up).toFixed(3));
  const legend = document.createElement('div');
  legend.className = 'chart-legend';
  const sw = document.createElement('i');
  sw.style.background = CHART_COLORS.down;
  legend.append(sw, `${word} (MSU)`);
  // Under the bars: a key to them, not a subtitle.
  return Object.assign((value: number) => {
    const box = document.createElement('span');
    box.className = 'loss';
    if (value > 0) {
      const bar = document.createElement('i');
      bar.style.height = `max(2px, ${Math.round((value / maxDown) * 100)}%)`;
      box.append(bar);
    }
    return [box];
  }, { legend });
}
