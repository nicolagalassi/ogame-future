/**
 * The journal window: what expeditions, raids, Orion and discoveries brought per period. Every tab has the same
 * layout (journal-parts.ts): the result and what made it on the left, its details on the right. Shadow DOM, like the
 * planner. Stored data only: no network, no game action.
 */
import { icon } from '../../core/icons';
import { helpButton } from '../../core/tour';
import { OUTCOME_COLORS, WINDOW_SHEET } from '../../core/sheet';
import type { Store } from '../../core/storage';
import { SHIPS_INFO_KEY, type ShipsInfo } from '../../data/fleet-dispatcher';
import type { Outcome } from '../../data/messages';
import { breakdown, byDay, dayTotals, daySeries, entriesIn, hourSeries, JOURNAL_KEY, msu, periodRange, periodStats, raidDays, raidHours, raidRes, raidStats, raidTargets, setHarvestSide, sourceTotals, valueMix, type Journal, type JournalEntry, type Period, type PeriodStats } from '../../engines/expeditions';
import { noteErased } from '../../engines/erased';
import { resIconSvg } from '../../core/res-icons';
import type { T } from '../../core/i18n';
import { JOURNAL_CSS } from './journal-style';
import { h, journalParts, KIND_COLORS, picture, RES3, svg, type Kind, type Line, type View } from './journal-parts';
import { clearOrion, hasOrion, journalSplit, loadOrion, ORION_CSS, orionCount, orionCsv, orionData, orionState, orionValues, orionView } from './orion-view';
import { followViewport, revealActiveTabs } from '../../core/viewport';

export const JOURNAL_ID = 'fut-journal';
const PERIOD_KEY = 'exp.period';
const KIND_KEY = 'exp.kind';
export type { Kind };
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
  /** The parts every tab is made of, for the period in use. */
  let ui = journalParts({ doc, t, locale, period, ships });
  const pct = (share: number) => ui.pct(share);
  const fmt = (n: number) => ui.fmt(n);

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

  /**
   * Expeditions in depth: each outcome split into common, rare and epic (with its share of the row), resources by kind,
   * what a find brings on average at each rarity, and the items found. The period's, from the reports kept.
   */
  const deepView = (entries: JournalEntry[]): HTMLElement => {
    const b = breakdown(entries);
    const card = h('section', 'sec deep');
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
    return card;
  };

  const pick = (start: number | null) => {
    focus = start;
    draw();
  };
  /** The column picked, still among those drawn; otherwise none. */
  const pickedOf = <B extends { start: number }>(buckets: B[]): B | null => {
    const found = buckets.find((b) => b.start === focus) ?? null;
    if (!found) focus = null;
    return found;
  };
  const suffix = (picked: { start: number } | null) => (picked ? ` · ${ui.when(picked.start)}` : '');

  /** How it went, report by report: a bar for each outcome with how many and their share, then the rarities. */
  const outcomes = (s: PeriodStats, title: string, action?: HTMLElement): HTMLElement => {
    const rows = ORDER.filter((k) => s.outcomes[k]).sort((a, b) => (s.outcomes[b] ?? 0) - (s.outcomes[a] ?? 0));
    const total = rows.reduce((a, k) => a + (s.outcomes[k] ?? 0), 0);
    const top = Math.max(1, ...rows.map((k) => s.outcomes[k] ?? 0));
    const list = h('div', 'outs');
    for (const k of rows) {
      const n = s.outcomes[k] ?? 0;
      list.append(h('span', 'o-l', t(`msg.out.${k}`)), track(n / top, OUTCOME_COLORS[k] ?? OUTCOME_COLORS.unknown), h('b', 'o-n', ui.count(n)), h('span', 'o-p', pct(n / total)));
    }
    const sizes = sizeLine(s.sizes);
    return ui.section(title, [rows.length ? list : h('p', 'none', t('exp.noneHere')), ...(sizes ? [sizes] : [])], action);
  };
  const track = (share: number, color: string): HTMLElement => {
    const box = h('span', 'track');
    const fill = h('i');
    fill.style.width = `${share * 100}%`;
    fill.style.background = color;
    box.append(fill);
    return box;
  };

  const expeditionView = (entries: JournalEntry[], s: PeriodStats): View => {
    const [from] = periodRange(period, o.now);
    const buckets = ui.single ? hourSeries(entries, from) : daySeries(entries, o.now, period === 'week' ? 7 : 30);
    const picked = pickedOf(buckets);
    const found = msu(s.shipsValue);
    const lost = msu(s.lostValue);
    const fleet = lost ? `${t('exp.heroFleet')}: ${ui.msuWord(found - lost)}` : undefined;
    const color = KIND_COLORS.expedition;
    const made: Line[] = [
      { name: t('exp.heroRes'), value: msu(s.res), color, ...(s.debris ? { note: `${t('exp.heroDebris')} ${fmt(s.debris)}` } : {}) },
      { name: t('exp.shipsFound'), value: found, color, title: [ui.shareOf(t('exp.shipsFound'), found, msu(s.res) + found), fleet].filter(Boolean).join(' · ') },
      ...(lost ? [{ name: t('exp.lost'), value: -lost, color, title: fleet! }] : []),
      ...(s.res.darkMatter ? [{ name: t('msg.res.darkMatter'), value: 1, text: fmt(s.res.darkMatter), glyph: svg(resIconSvg('darkMatter', 16), 'r-darkMatter') }] : []),
    ];
    const cols = buckets.map((b) => ({ start: b.start, up: ui.mixParts(valueMix(b.stats), t('exp.shipsFound')), down: msu(b.stats.lostValue), net: b.stats.netMsu, what: `${ui.count(b.stats.count)} ${t('exp.heroCount')}`, busy: b.stats.count > 0 || b.stats.netMsu !== 0 }));

    // Rarity by outcome, resources by kind, items: one click away, for whoever wants it.
    let more: HTMLButtonElement | undefined;
    if (s.sizes[0] + s.sizes[1] + s.sizes[2]) {
      more = h('button', 'act ghost deep-open', t('exp.deep'));
      more.type = 'button';
      more.addEventListener('click', () => {
        deep = true;
        focus = null;
        draw();
        // The button is gone with the redraw: the keyboard goes on from the way back.
        root.querySelector<HTMLElement>('.deep-back')?.focus();
      });
    }
    const fs = picked ? picked.stats : s;
    const got = Object.entries(fs.shipsFound);
    const gone = Object.entries(fs.lost);
    const main = [outcomes(fs, `${t('exp.outcomes')}${suffix(picked)}`, more)];
    main.push(ui.section(`${t('exp.shipsFound')}${suffix(picked)}`, [got.length ? ui.shipGrid(got, false) : h('p', 'none', t('exp.noneHere'))]));
    if (gone.length) main.push(ui.section(`${t('exp.lost')}${suffix(picked)}`, [ui.shipGrid(gone, true)]));
    // The days, in a table (longer periods only: a single day is the chart).
    if (!ui.single) {
      main.push(ui.section(t('exp.daysTable'), [ui.table(
        [t('exp.day'), t('exp.countShort'), ...RES3.map(ui.resHead), ui.resHead('darkMatter'), t('exp.shipsShort'), 'MSU'],
        byDay(entries, 31).map(({ day, stats }) => ({ cls: focus === day ? 'on' : '', cells: [ui.day(day), ui.count(stats.count), ...RES3.map((k) => ui.cell(stats.res[k], k[0])), ui.cell(stats.res.darkMatter, 'dm'), ui.cell(msu(stats.shipsValue) - msu(stats.lostValue)), ui.cell(stats.netMsu, 'hi')] })),
      )]));
    }
    return {
      side: [
        ui.hero({ kind: 'expedition', value: s.netMsu, res: s.res, ships: found, sub: ui.words([ui.count(s.count), t('exp.heroCount')], [s.count ? fmt(s.netMsu / s.count) : '—', t('exp.heroAvg')]) }),
        ui.lines(made),
        ...ui.timeline(cols, focus, pick, t('exp.lost')),
      ],
      main,
    };
  };

  const raidView = (entries: JournalEntry[], unsure: [string, JournalEntry][]): View => {
    const r = raidStats(entries);
    const [from] = periodRange(period, o.now);
    const buckets = ui.single ? raidHours(entries, from) : raidDays(entries, o.now, period === 'week' ? 7 : 30);
    const picked = pickedOf(buckets);
    // The average of the player's own raids: what the raids suffered cost stays out of it.
    const ownNet = r.netMsu + msu(r.taken) + r.sufferedLost;
    const debris = msu(r.debris);
    const both = `${t('exp.raidLoot')}: ${ui.msuWord(msu(r.res))}`;
    const color = KIND_COLORS.raid;
    const made: Line[] = [
      { name: t('exp.loot'), value: msu(r.res) - debris, color, title: both },
      ...(debris ? [{ name: t('exp.debris'), value: debris, color, title: both }] : []),
      { name: t('exp.raidLost'), value: -msu(r.lostValue), color },
      // Raids on the player: what they took (their losses are with the units lost).
      ...(r.suffered ? [{ name: t('exp.raidSuffered'), value: -msu(r.taken), color, note: t('exp.raidSufferedNote', { n: ui.count(r.suffered) }) }] : []),
    ];
    const cols = buckets.map(({ start, stats }) => ({ start, up: ui.mixParts({ metal: stats.res.metal, crystal: stats.res.crystal * 1.5, deuterium: stats.res.deuterium * 3 }, ''), down: msu(stats.lostValue), net: stats.netMsu, what: `${ui.count(stats.count)} ${t('exp.raidHeroCount')}`, busy: stats.count > 0 || stats.suffered > 0 || msu(stats.res) > 0 }));

    const next = picked ? buckets[buckets.indexOf(picked) + 1]?.start ?? Infinity : Infinity;
    const span = picked ? entries.filter((e) => e.at >= picked.start && e.at < next) : entries;
    const targets = raidTargets(span).slice(0, 10);
    const best = Math.max(1, ...targets.map((x) => x.msu));
    const list = h('div', 'outs raids');
    for (const x of targets) {
      const [g, sys] = x.coords.split(':');
      const link = h('a', 'o-l', `[${x.coords}]`);
      link.href = `/game/index.php?page=ingame&component=galaxy&galaxy=${g}&system=${sys}`;
      list.append(link, h('span', 'o-x', `×${ui.count(x.count)}`), track(x.msu / best, color), h('b', 'o-n', fmt(x.msu)));
    }
    const gone = Object.entries(raidStats(span).lost);
    const main = [
      ui.section(`${t('exp.raidTargets')}${suffix(picked)}`, [targets.length ? list : h('p', 'none', t('exp.noneHere'))]),
      ui.section(`${t('exp.raidUnits')}${suffix(picked)}`, [gone.length ? ui.shipGrid(gone, true) : h('p', 'none', t('exp.noneHere'))]),
    ];
    if (unsure.length) {
      const rows = h('div', 'unsure');
      for (const [id, e] of unsure) {
        const orion = e.side?.to === 'orion';
        const b = h('button', 'act ghost', t(orion ? 'exp.toRaid' : 'exp.toOrion'));
        b.type = 'button';
        b.dataset.key = `side-${id}`;
        b.addEventListener('click', () => {
          store.set(JOURNAL_KEY, setHarvestSide(store.get<Journal>(JOURNAL_KEY, {}), id, orion ? 'raid' : 'orion', Date.now()));
          draw();
        });
        rows.append(h('span', '', `${new Date(e.at).toLocaleString(locale, { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })} · [${e.coords?.replace(/[[\]]/g, '')}]`), h('b', '', `${fmt(msu(raidRes(e)))} MSU`), h('span', 'un-in', t(`exp.kind.${orion ? 'orion' : 'raid'}`)), b);
      }
      main.push(ui.section(t('exp.unsure'), [h('p', 'none', t('exp.unsureHint')), rows]));
    }
    if (!ui.single) {
      main.push(ui.section(t('exp.daysTable'), [ui.table(
        [t('exp.day'), t('exp.countShort'), ...RES3.map(ui.resHead), t('exp.debris'), t('exp.raidLost'), 'MSU'],
        buckets.filter((b) => b.stats.count || b.stats.suffered || msu(b.stats.res)).reverse().map(({ start, stats }) => ({ cls: focus === start ? 'on' : '', cells: [ui.day(start), ui.count(stats.count), ...RES3.map((k) => ui.cell(stats.res[k], k[0])), ui.cell(msu(stats.debris)), ui.cell(-msu(stats.lostValue)), ui.cell(stats.netMsu, 'hi')] })),
      )]));
    }
    return {
      side: [
        ui.hero({ kind: 'raid', value: r.netMsu, res: r.res, sub: ui.words([ui.count(r.count), t('exp.raidHeroCount')], [r.count ? fmt(ownNet / r.count) : '—', t('exp.raidAvg')]) }),
        ui.lines(made),
        ...ui.timeline(cols, focus, pick, t('exp.raidLost')),
      ],
      main,
    };
  };

  /**
   * Totale: what the period brought from every source, in MSU and by resource, and day by day with the sum of each
   * column; artefacts counted apart, never in the total (they have no MSU value). Nicola, 2026-11-29.
   */
  const totalView = (rest: JournalEntry[], hasRaids: boolean, hasAnomalies: boolean): View | null => {
    const range = periodRange(period, o.now);
    const orionMsu = hasAnomalies ? orionValues(doc, store, locale, o.now) : [];
    const { days, sum } = dayTotals(rest, orionMsu, range);
    if (!days.length) return null;
    const sources = (['expedition', 'raid', 'orion'] as const).filter((k) => k === 'expedition' || (k === 'raid' ? hasRaids : hasAnomalies));
    const of = sourceTotals(rest, orionMsu, range);
    const made: Line[] = [
      ...sources.map((k) => ({ name: t(`exp.kind.${k}`), value: sum[k], color: KIND_COLORS[k], glyph: picture(k) })),
      { name: t('exp.kind.discovery'), value: sum.artefacts, text: ui.count(sum.artefacts), glyph: picture('discovery') },
    ];
    const main = [ui.section(t('exp.bySource'), [ui.table(
      ['', ...RES3.map((k) => t(`msg.res.${k}`))],
      sources.map((k) => {
        // The source's name opens its tab.
        const go = h('button', 'go', t(`exp.kind.${k}`));
        go.type = 'button';
        go.prepend(picture(k));
        go.addEventListener('click', () => show(k));
        return { cells: [go, ...RES3.map((r) => ui.cell(of[k].res[r], r[0]))] };
      }), 'sources',
    )])];
    // One day is the figures on the left again: the table starts from two.
    if (days.length > 1) {
      const row = (first: string, d: (typeof days)[number], cls = '') => ({ cls, cells: [first, ...sources.map((k) => ui.cell(d[k])), { text: d.artefacts ? ui.count(d.artefacts) : '—', cls: 'art' }, ...RES3.map((k) => ui.cell(d.res[k], k[0])), ui.cell(d.total, 'hi')] });
      main.push(ui.section(t('exp.byDay'), [ui.table(
        [t('exp.day'), ...sources.map((k) => t(`exp.kind.${k}`)), t('exp.kind.discovery'), ...RES3.map(ui.resHead), t('exp.totalMsu')],
        [...days.map((d) => row(ui.day(d.day), d)), row(t('exp.total'), sum, 'sum')], 'totals',
      )]));
    }
    return { side: [ui.hero({ kind: 'total', value: sum.total, res: sum.res, sub: ui.words([ui.count(days.length), t(days.length === 1 ? 'exp.dayOne' : 'exp.dayMany')]) }), ui.lines(made)], main };
  };

  const discoveryView = (entries: JournalEntry[], s: PeriodStats): View => {
    const avg = s.discoveries ? (s.artefacts / s.discoveries).toLocaleString(locale, { maximumFractionDigits: 2 }) : '—';
    const main = [outcomes(s, t('exp.outcomes'))];
    const days = byDay(entries, 31);
    if (days.length > 1) {
      main.push(ui.section(t('exp.byDay'), [ui.table(
        [t('exp.day'), t('exp.countShort'), t('exp.artefacts'), t('exp.lfXp')],
        days.map(({ day, stats }) => ({ cells: [ui.day(day), ui.count(stats.discoveries), { text: ui.count(stats.artefacts), cls: 'hi' }, ui.count(stats.lfXp)] })),
      )]));
    }
    return {
      side: [
        ui.hero({ kind: 'discovery', value: s.artefacts, unit: t('exp.artefactsWord'), sub: ui.words([ui.count(s.discoveries), t('exp.discCount')], [avg, t('exp.discAvg')]) }),
        ui.lines([{ name: t('exp.lfXp'), value: s.lfXp, text: ui.count(s.lfXp) }]),
      ],
      main,
    };
  };

  /** Nothing to show: the tab's drawing, what is missing and how it fills; a period with nothing offers the whole of it. */
  const emptyView = (some: boolean): HTMLElement => {
    const box = h('div', 'nothing');
    box.append(picture(kind, 'big'), h('p', '', some ? t('exp.emptyPeriod') : t(kind === 'orion' ? 'orion.empty' : kind === 'discovery' ? 'exp.emptyDiscovery' : 'exp.empty')));
    if (some && period !== 'all') {
      const all = h('button', 'act ghost', t('exp.showAll'));
      all.addEventListener('click', () => {
        store.set(PERIOD_KEY, (period = 'all'));
        draw();
      });
      box.append(all);
    }
    return box;
  };

  const show = (k: Kind) => {
    kind = k;
    focus = null;
    deep = false;
    orion.focus = null;
    store.set(KIND_KEY, k);
    draw();
  };

  /** The tab, period and page drawn last: drawn again, they keep their place in the scroll. */
  let drawn = '';
  const draw = () => {
    ui = journalParts({ doc, t, locale, period, ships });
    const journal = store.get<Journal>(JOURNAL_KEY, {});
    // A harvest at an anomaly is Orion's, not a raid's (issue 576).
    const split = journalSplit(store, o.now, Object.values(journal));
    const range = periodRange(period, o.now);
    const inPeriod = split.rest.filter((e) => e.at >= range[0] && e.at < range[1]);
    const hasRaids = split.rest.some((e) => e.kind === 'raid') || split.unsure.length > 0;
    if (kind === 'raid' && !hasRaids) kind = 'expedition';
    const hasAnomalies = hasOrion(store);
    if (kind === 'orion' && !hasAnomalies) kind = 'expedition';
    const entries = inPeriod.filter((e) => e.kind === kind);
    const s = periodStats(entries);

    const head = h('div', 'head');
    const titles = h('div', 'titles');
    titles.append(h('h2', '', t('exp.title')));
    const close = h('button', 'close');
    close.append(icon(doc, 'close', 16));
    close.title = t('fleet.close');
    close.addEventListener('click', () => closeJournal(doc));
    head.append(titles);
    if (o.onHelp) head.append(helpButton(doc, t('tour.help'), o.onHelp));
    head.append(close);

    const kinds = h('div', 'tabs kinds');
    for (const k of ['total', 'expedition', ...(hasRaids ? ['raid'] : []), ...(hasAnomalies ? ['orion'] : []), 'discovery'] as Kind[]) {
      const b = h('button', 'tab');
      b.dataset.key = `kind-${k}`;
      b.append(picture(k), h('span', 'tab-k', t(`exp.kind.${k}`)));
      // Totale: no count, its own name (the MSU are in the tab itself).
      if (k !== 'total') {
        const n = periodStats(inPeriod.filter((e) => e.kind === k));
        const many = k === 'orion' ? orionCount(store, period, o.now) : k === 'raid' ? raidStats(inPeriod).count : k === 'discovery' ? n.discoveries : n.count;
        b.append(h('small', '', ui.count(many)));
        b.setAttribute('aria-label', `${t(`exp.kind.${k}`)} · ${ui.count(many)}`);
      }
      b.setAttribute('aria-pressed', String(k === kind));
      b.addEventListener('click', () => show(k));
      kinds.append(b);
    }

    const periods = h('div', 'tabs periods');
    for (const p of PERIODS) {
      const b = h('button', 'tab', t(`exp.period.${p}`));
      b.dataset.key = `period-${p}`;
      b.setAttribute('aria-pressed', String(p === period));
      b.addEventListener('click', () => {
        period = p;
        focus = null;
        orion.focus = null;
        store.set(PERIOD_KEY, p);
        draw();
      });
      periods.append(b);
    }

    const unsure = Object.entries(journal).filter(([, e]) => split.unsure.includes(e) && e.at >= range[0] && e.at < range[1]).sort((a, b) => b[1].at - a[1].at);
    let view: View | null = null;
    if (kind === 'orion') view = orionView({ doc, store, locale, now: o.now, period, state: orion, redraw: draw, ui });
    else if (kind === 'total') view = totalView(split.rest, hasRaids, hasAnomalies);
    else if (entries.length || (kind === 'raid' && unsure.length)) view = kind === 'raid' ? raidView(entries, unsure) : kind === 'discovery' ? discoveryView(entries, s) : expeditionView(entries, s);
    const sheet = h('div', 'sheet');
    if (deep && kind === 'expedition' && entries.length) sheet.append(deepView(entries));
    else if (!view) sheet.append(emptyView(kind === 'total' ? Object.keys(journal).length > 0 || hasAnomalies : kind === 'orion' || Object.values(journal).some((e) => e.kind === kind)));
    else {
      const side = h('div', 'side');
      side.append(...view.side);
      const main = h('div', 'main');
      main.append(...view.main);
      const pair = h('div', 'pair');
      pair.append(side, main);
      sheet.append(pair);
      if (view.wide) {
        const wide = h('div', 'wide');
        wide.append(...view.wide);
        sheet.append(wide);
      }
    }

    // Data: export and clear. How the inbox reads is chosen in the settings.
    const foot = h('div', 'foot');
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
      noteErased(store, JOURNAL_KEY, Date.now());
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
    foot.append(acts);

    // Drawn again in place (a column, a filter): the same scroll, and the keyboard where it was.
    const place = `${kind} ${period} ${deep}`;
    const top = drawn === place ? (panel.querySelector('.sheet')?.scrollTop ?? 0) : 0;
    const key = (root.activeElement as HTMLElement | null)?.dataset.key;
    drawn = place;
    panel.replaceChildren(head, kinds, periods, sheet, foot);
    sheet.scrollTop = top;
    if (key) root.querySelector<HTMLElement>(`[data-key="${key}"]`)?.focus({ preventScroll: true });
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
