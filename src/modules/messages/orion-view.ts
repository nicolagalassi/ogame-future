/**
 * The journal's Orion tab: the anomalies taken on (archive kept by modules/orion), per period like
 * the expeditions: balance, a column per hour or day (rewards above the line, costs below), ships
 * received and lost, and the anomalies that appeared in the period with the period's own figures.
 * Stored data only: no network, no game action.
 */
import { formatUnits } from '../../core/format';
import { icon } from '../../core/icons';
import type { Store } from '../../core/storage';
import { SHIPS_INFO_KEY, type ShipsInfo } from '../../data/fleet-dispatcher';
import { SHIPS, TECH_NAMES_KEY, techName, type TechNames } from '../../data/tech-names';
import { dayStart, msu, periodRange, type OrionValue, type Period } from '../../engines/expeditions';
import { noteErased } from '../../engines/erased';
import { ARCHIVE_KEY, balance, balanceRes, emptyArchive, inferredEntries, shareTier, shownStatus, loadArchive, orionEvents, orionTotals, otherSummary, shipMatcher, type Archive, type Entry, type OrionEvent, type OrionTotals } from '../../engines/orion';
import type { T } from '../../core/i18n';
import { CHART_COLORS, MIX_COLORS, themed } from '../../core/sheet';
import { resIconSvg } from '../../core/res-icons';
import { iconSvg } from '../fleet/icons';

export const ORION_CSS = `
/* The balance, as the scanner's cards: the net in green, the yield on its tag (grey when the balance is a loss), the gain in one coloured bar, then its parts. */
.ohero .hero-top { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px 20px; }
.ohero .hero-v { font-size: 42px; }
.hero-v.pos { color: var(--ok); }
.ohero .hero-sub { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; margin: 0; }
.oyield { --y: var(--ok); display: inline-flex; align-items: stretch; height: 32px; border-radius: calc(4px * var(--fut-t-round, 1)) calc(9px * var(--fut-t-round, 1)) calc(9px * var(--fut-t-round, 1)) calc(4px * var(--fut-t-round, 1)); background: color-mix(in srgb, var(--y) 20%, var(--bg)); box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--y) 60%, transparent); white-space: nowrap; }
.oyield > * { align-self: center; }
.ohero .oyield > b { padding-left: 11px; font: 700 23px/1 var(--mono); color: var(--y); }
.oyield > span:not(.opay) { padding: 0 10px 0 6px; font-size: 11px; }
.opay { display: inline-flex; align-items: center; gap: 5px; height: 100%; padding: 0 11px; color: var(--link); }
.oyield > span + .opay { border-left: 1.5px dashed color-mix(in srgb, var(--y) 60%, transparent); }
.ohero .opay b { font: 700 17px/1 var(--mono); color: var(--text); }
.oyield.low { --y: var(--muted); }
.opill { display: inline-flex; align-items: center; gap: 5px; height: 26px; padding: 0 11px; border-radius: calc(13px * var(--fut-t-round, 1)); background: var(--hover); white-space: nowrap; }
.ohero .opill b { font: 700 15px/1 var(--mono); color: var(--text); }
.oparts { display: grid; grid-template-columns: 1.1fr 0.9fr 1.6fr; }
.oparts .hero-part:first-child { padding-left: 0; border-left: 0; }
.ochips { display: flex; flex-wrap: wrap; gap: 3px 12px; min-height: 18px; }
.ochip { display: inline-flex; align-items: center; gap: 4px; font-size: 11px; color: var(--muted); white-space: nowrap; }
.ochip svg, .ochip b { color: var(--k, var(--text-2)); }
.ochip b { font: 700 14px/18px var(--mono); }
.ochip.m { --k: var(--m); } .ochip.c { --k: var(--c); } .ochip.d { --k: var(--d); } .ochip.sh { --k: ${MIX_COLORS.ships}; } .ochip.lost { --k: var(--bad); }
.ochip.sh b { color: var(--text-2); }
@container (max-width: 640px) {
  .oparts { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 14px 0; }
  .oparts .hero-part:last-child { grid-column: 1 / -1; padding-left: 0; border-left: 0; }
  .ohero .hero-v { font-size: 34px; }
  .oyield > span:not(.opay) { padding-right: 7px; }
  .opay { padding: 0 8px; }
}
.och { display: grid; grid-template-columns: repeat(var(--n), minmax(0, 1fr)); gap: 6px; height: 200px; }
.och.dense { gap: 3px; }
.och .col { display: grid; grid-template-rows: 15px var(--up) var(--down) 14px; gap: 0; }
.och .up { display: flex; align-items: flex-end; justify-content: center; border-bottom: 1px solid var(--line); }
.och .down { display: flex; align-items: flex-start; justify-content: center; }
.och .up i, .och .down i { display: block; width: 72%; max-width: 34px; }
.och .up i { background: ${CHART_COLORS.up}; border-radius: calc(3px * var(--fut-t-round, 1)) calc(3px * var(--fut-t-round, 1)) 0 0; }
.och .down i { background: ${CHART_COLORS.down}; border-radius: 0 0 calc(3px * var(--fut-t-round, 1)) calc(3px * var(--fut-t-round, 1)); }
.och .col.on .up i, .och .col.on .down i { box-shadow: 0 0 0 2px var(--accent); }
.otypes { display: grid; grid-template-columns: minmax(0, max-content) auto minmax(120px, 1fr) auto; gap: 6px 14px; align-items: center; font-size: 12px; }
.otypes .on { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--text); }
.otypes .oc { color: var(--muted); white-space: nowrap; }
.otypes .obar { display: flex; align-items: center; gap: 8px; }
.otypes .obar span { flex: 1; height: 6px; border-radius: calc(3px * var(--fut-t-round, 1)); background: var(--line); overflow: hidden; }
.otypes .obar i { display: block; height: 100%; background: color-mix(in srgb, var(--t) 55%, var(--bg)); }
.otypes .obar b { min-width: 44px; }
/* The verdict's colour, as on the Orion page: share of the best type of the period. */
.ot-top { --t: var(--accent); } .ot-good { --t: var(--ok); } .ot-fair { --t: color-mix(in srgb, var(--ok) 35%, var(--muted)); } .ot-poor { --t: var(--muted); }
/* Tinted as on the Orion page: dark ground veiled in the verdict's colour, a fine ring, the figure in the colour. */
.otx { display: inline-block; padding: 1px 7px; border-radius: calc(4px * var(--fut-t-round, 1)) calc(8px * var(--fut-t-round, 1)) calc(8px * var(--fut-t-round, 1)) calc(4px * var(--fut-t-round, 1)); background: color-mix(in srgb, var(--t, var(--line)) 20%, var(--bg)); box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--t, var(--line)) 60%, transparent); color: var(--t, var(--text)); font: 700 13px/18px var(--mono); text-align: center; white-space: nowrap; }
.ot-poor.otx { color: var(--text); }
/* The anomalies as cards on a narrow window: the table needs a wide one. */
.olist { display: none; flex-direction: column; }
.ocard { display: grid; grid-template-columns: 16px minmax(0, 1fr) auto; align-items: center; gap: 3px 10px; padding: 10px 2px; }
.ocard + .ocard { border-top: 1px solid var(--line); }
.ocard .ost { justify-self: center; }
.ocard .oname { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--text); font-weight: 700; }
.ocard .ometa { grid-column: 2 / -1; display: flex; flex-wrap: wrap; align-items: center; gap: 3px 8px; color: var(--muted); font-size: 11px; }
.ocard .onet { grid-column: 2; margin-top: 2px; font: 700 18px/1.2 var(--mono); color: var(--text); }
.ocard .onet small { margin-left: 4px; font: 400 11px ${themed('body')}; color: var(--muted); }
.ocard .onet.neg { color: var(--bad); }
.ocard .onet.open { color: var(--muted); }
.ocard .ofig > span { white-space: nowrap; }
.ocard .ofig { grid-column: 2 / -1; color: var(--muted); font-size: 11px; line-height: 1.5; }
.ocard .ofig b { color: var(--text-2); font-family: var(--mono); font-weight: 700; }
.ocard .odel { grid-column: 3; grid-row: 3; justify-self: end; min-width: 40px; min-height: 40px; }
.osort { display: none; }
@container (max-width: 640px) {
  .scroll:has(> .otable) { display: none; }
  .olist { display: flex; }
  .osort { display: inline-flex; align-items: center; gap: 6px; }
  .ofilters input { width: 100%; }
  .ofilters input, .ofilters select { height: 36px; font-size: 16px; }
  .ofilters label { flex: 1 1 140px; }
}
.otypes .ov { text-align: right; font-family: var(--mono); white-space: nowrap; }
.otypes .ov.neg { color: var(--bad); }
@container (max-width: 640px) {
  .otypes { grid-template-columns: auto minmax(0, 1fr) auto; row-gap: 2px; }
  .otypes .on { grid-column: 1 / -1; margin-top: 6px; }
}
.olegend { display: flex; flex-wrap: wrap; gap: 14px; margin: 0 0 8px; color: var(--muted); font-size: 11px; }
.olegend i { display: inline-block; width: 10px; height: 10px; margin-right: 5px; border-radius: calc(2px * var(--fut-t-round, 1)); vertical-align: -1px; }
.ofilters { display: flex; flex-wrap: wrap; gap: 6px 12px; align-items: center; margin-bottom: 8px; font-size: 12px; color: var(--muted); }
.ofilters input, .ofilters select { height: 24px; padding: 0 6px; border: 1px solid var(--line); border-radius: calc(5px * var(--fut-t-round, 1)); background: var(--bg); color: var(--text); font: 12px ${themed('body')}; }
.ofilters input { width: 200px; }
/* Headers wrap at their spaces («Litio / pagato»): the figures under them are short. */
.otable th { cursor: pointer; white-space: normal; vertical-align: bottom; line-height: 1.25; }
.otable td { white-space: nowrap; }
/* Many columns: a narrower gutter between them, so the table fits the window more often. */
.otable th, .otable td { padding-left: 4px; padding-right: 4px; }
.ostars { display: inline-flex; align-items: center; gap: 2px; }
.otype { display: inline-flex; gap: 3px; }
.otable td.num, .otable th.num { text-align: right; font-family: var(--mono); }
.otag { padding: 0 5px; border-radius: calc(3px * var(--fut-t-round, 1)); background: var(--line); color: ${themed('glare')}; }
.otag.pvp { background: #7A2A22; } .otag.pve { background: #24563A; }
.ost { display: inline-flex; vertical-align: -2px; } .ost-running { color: #E0B25A; } .ost-collected { color: var(--ok); } .ost-expired { color: var(--muted); }
.otable tr[title] { cursor: default; }
.odel { padding: 0 6px; border: 0; background: none; color: var(--quiet); font-weight: 700; cursor: pointer; }
.odel:hover, .odel:focus-visible { color: var(--bad); }
.odel.armed { color: ${themed('glare')}; background: var(--bad); border-radius: calc(3px * var(--fut-t-round, 1)); }
.oother { margin: 6px 0 0; color: var(--text-2); font-size: 12px; line-height: 1.6; }
`;

export interface OrionState {
  q: string;
  mode: string;
  kind: string;
  stars: string;
  status: string;
  sort: string;
  desc: boolean;
  /** The chart column picked (its start): the anomalies and details of that column only. */
  focus: number | null;
  /** The × armed for this anomaly id: a second click removes it (no browser dialog). */
  armed: string | null;
}

export const orionState = (): OrionState => ({ q: '', mode: '', kind: '', stars: '', status: '', sort: 'date', desc: true, focus: null, armed: null });

export interface OrionViewContext {
  doc: Document;
  store: Store;
  t: T;
  locale: string;
  now: number;
  period: Period;
  state: OrionState;
  redraw: () => void;
  shipGrid: (units: [string, number][], lost: boolean) => HTMLElement;
}

function h<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text?: string): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text !== undefined) node.textContent = text;
  return node;
}

/** The game's anomaly type as a badge: its first word, cut to three letters when long («Battaglia» → «Bat»). */
export const kindShort = (kind: string): string => {
  const w = kind.trim().split(/[\s:]+/)[0] ?? '';
  return w.length > 4 ? w.slice(0, 3) : w;
};

/** Running and collected as icons; expired a dash, not a cross: the row's × already deletes. */
const STATUS_ICON: Partial<Record<string, 'clock' | 'check'>> = { running: 'clock', collected: 'check' };

export const loadOrion = (store: Store): Archive => loadArchive(store.get<Archive | null>(ARCHIVE_KEY, null));
export const hasOrion = (store: Store): boolean => {
  const a = loadOrion(store);
  return Object.keys(a.entries).length > 0 || a.fuel.length > 0 || Object.keys(a.rewards).length > 0 || Object.keys(a.battles).length > 0;
};

/** The anomalies of the journal: those the Orion page showed and those only the inbox tells of. */
const anomalies = (archive: Archive, now: number): Entry[] => [...Object.values(archive.entries), ...inferredEntries(archive, now)];

/** Ship names in the game's language (fleet page, technology pages, Future's own) and in English, for the ship rewards. */
export function matcher(store: Store, locale: string, t?: (key: string) => string) {
  const info = store.get<ShipsInfo>(SHIPS_INFO_KEY, {});
  const learned = store.get<TechNames>(TECH_NAMES_KEY, {});
  const names: [number, string][] = [];
  for (const id of SHIPS) {
    if (info[String(id)]?.name) names.push([id, info[String(id)]!.name]);
    names.push([id, techName(id, locale, learned, t)], [id, techName(id, 'en')]);
  }
  return shipMatcher(names);
}

/** Every dated event, with the player's own planets known (a flight home is not anomaly fuel). */
export function orionData(doc: Document, store: Store, locale: string, now: number) {
  const archive = loadOrion(store);
  const home = new Set(Array.from(doc.querySelectorAll('#planetList .planet-koords')).map((el) => /\d+:\d+:\d+/.exec(el.textContent ?? '')?.[0] ?? ''));
  return { archive, events: orionEvents(archive, home, now), shipOf: matcher(store, locale) };
}

/** Every Orion event valued on its own (MSU and by resource, fuel taken off): the journal's Totale and the dock. */
export function orionValues(doc: Document, store: Store, locale: string, now: number): OrionValue[] {
  const { events, shipOf } = orionData(doc, store, locale, now);
  return events.map((ev) => {
    const one = orionTotals([ev], shipOf);
    return { at: ev.at, msu: balance(one), res: balanceRes(one) };
  });
}

/** Today's balance in MSU, for the journal tab's count. */
export function orionCount(store: Store, period: Period, now: number): number {
  const [from, to] = periodRange(period, now);
  return anomalies(loadOrion(store), now).filter((e) => { const at = e.spawnedAt || e.firstSeen; return at >= from && at < to; }).length;
}

const inRange = (events: OrionEvent[], from: number, to: number) => events.filter((e) => e.at >= from && e.at < to);
/** Rewards and ships received per lithium spent (net of what came back), one decimal. */
const times = (x: OrionTotals, locale: string) => ((x.gain + x.gotMsu) / (x.paid - x.back)).toLocaleString(locale, { maximumFractionDigits: 1 });

export function orionView(c: OrionViewContext): HTMLElement[] {
  const { t, locale, now, period, state } = c;
  const fmt = (n: number) => formatUnits(n, locale);
  const sign = (n: number) => `${n < 0 ? '−' : ''}${fmt(Math.abs(n))}`;
  const { archive, events, shipOf } = orionData(c.doc, c.store, locale, now);
  const out: HTMLElement[] = [];
  // A device that only read the reports (never the Orion page) has rewards and battles without anomalies.
  if (!Object.keys(archive.entries).length && !archive.fuel.length && !Object.keys(archive.rewards).length && !Object.keys(archive.battles).length) return [h('p', 'empty', t('orion.empty'))];

  // The columns: hours of the day (today / yesterday), else days (7, or the last 30).
  const [pFrom, pTo] = periodRange(period, now);
  const single = period === 'today' || period === 'yesterday';
  const starts: number[] = [];
  if (single) for (let i = 0; i < 24; i++) starts.push(new Date(pFrom).setHours(i, 0, 0, 0));
  else {
    let d = dayStart(now);
    for (let i = 0; i < (period === 'week' ? 7 : 30); i++) {
      starts.unshift(d);
      d = dayStart(d - 1);
    }
  }
  const endOf = (s: number, i: number) => starts[i + 1] ?? (single ? new Date(s).setHours(24, 0, 0, 0) : dayStart(s + 36 * 3_600_000));
  if (state.focus !== null && !starts.includes(state.focus)) state.focus = null;
  const fi = state.focus !== null ? starts.indexOf(state.focus) : -1;
  const [from, to] = fi >= 0 ? [starts[fi]!, endOf(starts[fi]!, fi)] : [pFrom, pTo];
  const label = (s: number, short: boolean) => {
    const d = new Date(s);
    if (single) return short ? (d.getHours() % 3 === 0 ? String(d.getHours()) : '') : `${String(d.getHours()).padStart(2, '0')}:00`;
    if (starts.length <= 7) return d.toLocaleDateString(locale, { weekday: 'short', day: '2-digit' });
    return short ? ((starts.length - 1 - starts.indexOf(s)) % 5 === 0 ? String(d.getDate()) : '') : d.toLocaleDateString(locale, { weekday: 'short', day: '2-digit', month: '2-digit' });
  };
  const tot: OrionTotals = orionTotals(inRange(events, from, to), shipOf);
  const net = balance(tot);

  // Balance, and where it came from.
  const hero = h('div', 'card hero ohero');
  const top = h('div', 'hero-top');
  const main = h('div', 'hero-net');
  main.append(h('span', 'hero-k', `${t('orion.balance')} · ${fi >= 0 ? label(from, false) : t(`exp.period.${period}`)}`));
  const big = h('b', `hero-v${net < 0 ? ' neg' : net > 0 ? ' pos' : ''}`, sign(net));
  big.append(h('small', '', 'MSU'));
  main.title = t('orion.balanceHint');
  main.append(big);
  // A symbol and its amount, in the resource's colour, as the scanner writes its rewards.
  const chip = (cls: string, glyph: string, value: string, word = '', title = '') => {
    const x = h('span', `ochip ${cls}`);
    x.innerHTML = glyph;
    x.append(h('b', '', value));
    if (word) x.append(` ${word}`);
    x.title = title;
    return x;
  };
  const part = (k: string, value: number, chips: HTMLElement[], neg = false) => {
    const p = h('div', 'hero-part');
    const v = h('b', `hero-pv${neg && value ? ' neg' : ''}`, `${neg && value ? '−' : ''}${fmt(value)}`);
    v.append(h('small', '', 'MSU'));
    const row = h('span', 'ochips');
    row.append(...chips);
    p.append(h('span', 'hero-k', k), v, row);
    return p;
  };
  // What the lithium spent returned, as the scanner reckons its offers: rewards and ships received per lithium. On the
  // scanner's own tag, with the lithium it took; what was paid and what came back in its tooltip.
  const strip = h('p', 'hero-sub');
  const spent = tot.paid - tot.back;
  if (spent) {
    const tag = h('span', `oyield${net < 0 ? ' low' : ''}`);
    if (spent > 0) tag.append(h('b', '', `×${times(tot, locale)}`), ' ', h('span', '', t('orion.unitX')));
    const cell = h('span', 'opay');
    cell.innerHTML = resIconSvg('lithium', 15);
    cell.append(h('b', '', spent > 0 ? fmt(spent) : `+${fmt(-spent)}`));
    tag.append(cell);
    tag.title = `${t('orion.lithiumNet')} ${sign(spent)} (${t('orion.paid')} ${fmt(tot.paid)} · ${t('orion.back')} ${fmt(tot.back)})`;
    strip.append(tag);
  }
  const count = (n: number, word: string) => {
    const x = h('span', 'opill');
    x.append(h('b', '', n.toLocaleString(locale)), ` ${word}`);
    return x;
  };
  strip.append(count(tot.collections, t('orion.collectionsN')), count(tot.waves, t('orion.wavesN')));
  top.append(main, strip);

  // Where the gain came from, in one bar: each resource and the ships, in their colours (MSU).
  const none = { metal: 0, crystal: 0, deuterium: 0 };
  const mix = { metal: msu({ ...none, metal: tot.res.metal }), crystal: msu({ ...none, crystal: tot.res.crystal }), deuterium: msu({ ...none, deuterium: tot.res.deuterium }), ships: tot.gotMsu };
  const mixTotal = tot.gain + tot.gotMsu;
  const bar = h('div', 'mix');
  for (const k of ['metal', 'crystal', 'deuterium', 'ships'] as const) {
    if (!mix[k]) continue;
    const seg = h('i');
    const pct = (mix[k] / mixTotal) * 100;
    seg.style.width = `${pct}%`;
    seg.style.background = MIX_COLORS[k];
    seg.title = `${k === 'ships' ? t('orion.shipsGot') : t(`msg.res.${k}`)}: ${fmt(mix[k])} MSU (${Math.round(pct)}%)`;
    bar.append(seg);
  }
  const parts = h('div', 'oparts');
  const RES = [['metal', 'm'], ['crystal', 'c'], ['deuterium', 'd']] as const;
  const fleet = iconSvg('fleetValue', 15);
  parts.append(
    part(t('orion.rewardsK'), tot.gain, RES.filter(([k]) => tot.res[k]).map(([k, cls]) => chip(cls, resIconSvg(k, 14), fmt(tot.res[k]), '', t(`msg.res.${k}`)))),
    part(t('orion.shipsGot'), tot.gotMsu, tot.gotN ? [chip('sh', fleet, fmt(tot.gotN), t('orion.shipsN'))] : []),
    part(t('orion.costs'), tot.lostMsu + tot.fuelMsu, [
      ...(tot.battles || tot.lostN ? [chip('lost', fleet, fmt(tot.lostMsu), `${fmt(tot.lostN)} ${t('orion.shipsN')} · ${tot.battles} ${t('orion.battlesN')}`, `${t('orion.lost')} (MSU)`)] : []),
      ...(tot.fuel ? [chip('d', resIconSvg('deuterium', 14), fmt(tot.fuel), locale.startsWith('de') ? t('orion.fuel') : t('orion.fuel').toLowerCase(), `${t('orion.fuel')}: ${fmt(tot.fuelMsu)} MSU`)] : []),
    ], true),
  );
  hero.append(top);
  if (mixTotal) hero.append(bar);
  hero.append(parts);
  out.push(hero);

  // One column per hour or day: rewards + ships received above the line, ships lost + fuel below.
  const cols = starts.map((s, i) => {
    const x = orionTotals(inRange(events, s, endOf(s, i)), shipOf);
    return { s, x, up: x.gain + x.gotMsu, down: x.lostMsu + x.fuelMsu };
  });
  const maxUp = Math.max(0, ...cols.map((x) => x.up));
  const maxDown = Math.max(0, ...cols.map((x) => x.down));
  const H = 165;
  const upH = maxUp + maxDown ? Math.max(30, Math.round((H * maxUp) / (maxUp + maxDown))) : H;
  const downH = Math.max(0, H - upH);
  const card = h('div', 'card');
  const head = h('div', 'card-head');
  head.append(h('h3', '', t(single ? 'exp.byHour' : 'exp.byDay')));
  if (state.focus !== null) {
    const all = h('button', 'act ghost', t('exp.focusAll'));
    all.addEventListener('click', () => {
      state.focus = null;
      c.redraw();
    });
    head.append(all);
  }
  const legend = h('div', 'olegend');
  const key = (color: string, text: string) => {
    const s = h('span');
    const sw = h('i');
    sw.style.background = color;
    s.append(sw, text);
    legend.append(s);
  };
  key(CHART_COLORS.up, t('orion.legendUp'));
  key(CHART_COLORS.down, t('orion.legendDown'));
  card.append(head, legend);
  const chart = h('div', `och${cols.length > 14 ? ' dense' : ''}`);
  chart.style.setProperty('--n', String(cols.length));
  chart.style.setProperty('--up', `${upH}px`);
  chart.style.setProperty('--down', `${downH}px`);
  for (const col of cols) {
    const b = h('button', `col${state.focus === col.s ? ' on' : ''}`);
    b.type = 'button';
    b.setAttribute('aria-pressed', String(state.focus === col.s));
    b.title = [label(col.s, false), `${t('orion.rewardsK')}: ${fmt(col.x.gain)} MSU`, `${t('orion.shipsGot')}: ${fmt(col.x.gotMsu)} MSU`, `${t('orion.lost')}: ${fmt(col.x.lostMsu)} MSU`, `${t('orion.fuel')}: ${fmt(col.x.fuel)} D`, `${t('orion.balance')}: ${sign(balance(col.x))} MSU`].join('\n');
    const up = h('span', 'up');
    const down = h('span', 'down');
    if (col.up > 0) {
      const i = h('i');
      i.style.height = `${Math.max(2, Math.round((upH * col.up) / (maxUp || 1)))}px`;
      up.append(i);
    }
    if (col.down > 0) {
      const i = h('i');
      i.style.height = `${Math.max(2, Math.round((downH * col.down) / (maxDown || 1)))}px`;
      down.append(i);
    }
    b.append(h('span', 'tot', cols.length <= 14 && (col.up || col.down) ? sign(balance(col.x)) : ''), up, down, h('span', 'lbl', label(col.s, true)));
    b.addEventListener('click', () => {
      state.focus = state.focus === col.s ? null : col.s;
      c.redraw();
    });
    chart.append(b);
  }
  card.append(chart);
  out.push(card);

  // Which types pay: per type of anomaly, what the period's redemptions returned per lithium (the scanner's
  // estimate, checked), how many, and the balance; the best first.
  const names = new Map(anomalies(archive, now).map((e) => [e.id, e.name]));
  const byName = new Map<string, OrionEvent[]>();
  for (const ev of inRange(events, from, to)) {
    const name = ev.entry ? names.get(ev.entry) : undefined;
    if (!name) continue;
    byName.set(name, [...(byName.get(name) ?? []), ev]);
  }
  const types = [...byName].map(([name, evs]) => ({ name, x: orionTotals(evs, shipOf) })).filter((r) => r.x.paid - r.x.back > 0);
  if (types.length) {
    const rate = (x: OrionTotals) => (x.gain + x.gotMsu) / (x.paid - x.back);
    types.sort((a, b) => rate(b.x) - rate(a.x));
    const top = rate(types[0]!.x) || 1;
    const card = h('div', 'card');
    const head = h('div', 'card-head');
    const title = h('h3', '', t('orion.byType'));
    title.title = t('orion.byTypeHint');
    head.append(title);
    card.append(head);
    const list = h('div', 'otypes');
    for (const r of types) {
      const n = balance(r.x);
      const bar = h('span', `obar ot-${shareTier(rate(r.x) / top)}`);
      const track = h('span');
      const fill = h('i');
      fill.style.width = `${Math.max(2, Math.round((rate(r.x) / top) * 100))}%`;
      track.append(fill);
      bar.append(track, h('b', 'otx', `×${times(r.x, locale)}`));
      bar.title = `${t('orion.unitX')}: ×${times(r.x, locale)}`;
      list.append(h('span', 'on', r.name), h('span', 'oc', `${r.x.collections} ${t('orion.collectionsN')}`), bar, h('span', `ov${n < 0 ? ' neg' : ''}`, `${sign(n)} MSU`));
    }
    card.append(list);
    out.push(card);
  }

  // Ships received and lost, other rewards.
  const got = Object.entries(tot.got);
  const lost = Object.entries(tot.lost);
  if (got.length || lost.length || tot.other.length) {
    const two = h('div', 'two');
    const a = h('div', 'card');
    a.append(h('h3', '', t('orion.shipsGot')));
    a.append(got.length ? c.shipGrid(got, false) : h('p', 'empty', t('exp.noneHere')));
    if (tot.other.length) a.append(h('p', 'oother', `${t('orion.other')}: ${otherSummary(tot.other, locale)}`));
    const b = h('div', 'card');
    b.append(h('h3', '', t('orion.lost')));
    b.append(lost.length ? c.shipGrid(lost, true) : h('p', 'empty', t('exp.noneHere')));
    two.append(a, b);
    out.push(two);
  }

  // The anomalies that appeared in the period (or column), with that period's own figures.
  const all = anomalies(archive, now);
  const q = state.q.toLowerCase();
  type Row = Entry & { date: number; x: OrionTotals };
  const rows: Row[] = all
    .filter((e) => { const at = e.spawnedAt || e.firstSeen || 0; return at >= from && at < to; })
    .map((e) => ({ ...e, status: shownStatus(e, events), date: e.spawnedAt || e.firstSeen || 0, x: orionTotals(inRange(events, from, to).filter((ev) => ev.entry === e.id), shipOf) }))
    .filter((r) => (!q || `${r.name} ${r.coords}`.toLowerCase().includes(q)) && (!state.mode || r.mode === state.mode) && (!state.kind || r.kind === state.kind) && (!state.stars || String(r.stars) === state.stars) && (!state.status || r.status === state.status));
  // MSU per lithium of each anomaly, its tag coloured by its share of the period's best (as on the Orion page).
  const yieldOf = (r: Row) => (r.x.paid - r.x.back > 0 ? (r.x.gain + r.x.gotMsu) / (r.x.paid - r.x.back) : null);
  // The best of the whole period, not of the rows the filters leave: a tag keeps its colour whatever is filtered.
  const periodYield = (e: Entry) => { const x = orionTotals(inRange(events, from, to).filter((ev) => ev.entry === e.id), shipOf); return x.paid - x.back > 0 ? (x.gain + x.gotMsu) / (x.paid - x.back) : 0; };
  const best = Math.max(0, ...all.filter((e) => { const at = e.spawnedAt || e.firstSeen || 0; return at >= from && at < to; }).map(periodYield));
  const yieldTag = (r: Row) => {
    const y = yieldOf(r);
    if (y === null || !best) return '';
    const tag = h('span', `otx ot-${shareTier(y / best)}`, `×${times(r.x, locale)}`);
    tag.title = `${t('orion.unitX')}: ×${times(r.x, locale)}`;
    return tag;
  };
  const statusIcon = (r: Row) => { const s = h('span', `ost ost-${r.status}`); const word = t(`orion.status.${r.status}`); s.title = word; s.setAttribute('role', 'img'); s.setAttribute('aria-label', word); const ic = STATUS_ICON[r.status]; s.append(ic ? icon(document, ic, 14) : '–'); return s; };
  const COLS: { k: string; label: string; num?: boolean; v: (r: Row) => number | string; show: (r: Row) => string | HTMLElement }[] = [
    { k: 'date', label: t('orion.col.spawned'), num: true, v: (r) => r.date, show: (r) => (r.date ? new Date(r.date).toLocaleString(locale, { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '') },
    { k: 'coords', label: t('orion.col.coords'), v: (r) => r.coords, show: (r) => r.coords },
    { k: 'level', label: t('orion.col.level'), num: true, v: (r) => r.level, show: (r) => (r.level ? String(r.level) : '') },
    { k: 'stars', label: t('orion.col.stars'), num: true, v: (r) => r.stars, show: (r) => { if (!r.stars) return ''; const s = h('span', 'ostars', String(r.stars)); s.append(icon(document, 'star', 11)); return s; } },
    // Mode and type in one cell, two badges: «PvP» and the type cut short (full in the tooltip).
    { k: 'kind', label: t('orion.col.kind'), v: (r) => `${r.mode} ${r.kind}`, show: (r) => {
      if (!r.mode && !r.kind) return '';
      const cell = h('span', 'otype');
      if (r.mode) cell.append(h('span', `otag ${r.mode.toLowerCase()}`, r.mode));
      if (r.kind) { const k = h('span', 'otag', kindShort(r.kind)); k.title = r.kind; cell.append(k); }
      return cell;
    } },
    { k: 'wave', label: t('orion.col.waves'), num: true, v: (r) => r.wave, show: (r) => (r.waves ? `${r.wave}/${r.waves}` : '') },
    { k: 'status', label: t('orion.col.status'), v: (r) => r.status, show: statusIcon },
    { k: 'paid', label: t('orion.col.paid'), num: true, v: (r) => r.x.paid, show: (r) => (r.x.paid ? fmt(r.x.paid) : '') },
    { k: 'back', label: t('orion.col.back'), num: true, v: (r) => r.x.back, show: (r) => (r.x.back ? fmt(r.x.back) : '') },
    { k: 'gain', label: t('orion.rewardsK'), num: true, v: (r) => r.x.gain, show: (r) => (r.x.gain ? fmt(r.x.gain) : '') },
    { k: 'got', label: t('orion.shipsGot'), num: true, v: (r) => r.x.gotMsu, show: (r) => (r.x.gotN ? `${fmt(r.x.gotMsu)} (${fmt(r.x.gotN)})` : '') },
    { k: 'fuel', label: t('orion.fuel'), num: true, v: (r) => r.x.fuel, show: (r) => (r.x.fuel ? fmt(r.x.fuel) : '') },
    { k: 'lost', label: t('orion.lost'), num: true, v: (r) => r.x.lostMsu, show: (r) => (r.x.lostN ? `${fmt(r.x.lostMsu)} (${fmt(r.x.lostN)})` : '') },
    { k: 'net', label: t('orion.balance'), num: true, v: (r) => balance(r.x), show: (r) => { const n = balance(r.x); return r.x.gain || r.x.gotMsu || r.x.lostMsu || r.x.fuelMsu ? h('span', n < 0 ? 'neg' : '', sign(n)) : ''; } },
    { k: 'yield', label: t('orion.col.yield'), num: true, v: (r) => yieldOf(r) ?? -1, show: yieldTag },
    { k: 'other', label: t('orion.other'), v: (r) => otherSummary(r.x.other, locale), show: (r) => otherSummary(r.x.other, locale) },
  ];
  const sortCol = COLS.find((x) => x.k === state.sort) ?? COLS[0]!;
  rows.sort((a, b) => {
    const x = sortCol.v(a);
    const y = sortCol.v(b);
    const d = typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y));
    return state.desc ? -d : d;
  });

  const tcard = h('div', 'card');
  tcard.append(h('h3', '', `${t('orion.anomalies')} · ${rows.length}`));
  const filters = h('div', 'ofilters');
  const search = h('input');
  search.type = 'search';
  search.placeholder = t('orion.search');
  search.value = state.q;
  search.addEventListener('change', () => {
    state.armed = null;
    state.q = search.value;
    c.redraw();
  });
  filters.append(search);
  const select = (k: 'mode' | 'kind' | 'stars' | 'status', values: string[], text: (v: string) => string = (v) => v) => {
    const l = h('label', '', `${t(`orion.col.${k}`)} `);
    const s = h('select');
    for (const v of ['', ...[...new Set(values.filter(Boolean))].sort()]) {
      const opt = h('option', '', v ? text(v) : t('orion.all'));
      opt.value = v;
      opt.selected = v === state[k];
      s.append(opt);
    }
    s.addEventListener('change', () => {
      state.armed = null;
      state[k] = s.value;
      c.redraw();
    });
    l.append(s);
    filters.append(l);
  };
  select('mode', all.map((e) => e.mode));
  select('kind', all.map((e) => e.kind));
  select('stars', all.map((e) => (e.stars ? String(e.stars) : '')));
  select('status', ['running', 'collected', 'expired'], (v) => t(`orion.status.${v}`));
  // On a narrow window the cards have no headers to click: the order as a menu.
  const sortBy = h('label', 'osort', `${t('orion.sortK')} `);
  const sortSel = h('select');
  for (const col of COLS.filter((x) => x.num || x.k === 'kind')) {
    const opt = h('option', '', col.label);
    opt.value = col.k;
    opt.selected = col.k === state.sort;
    sortSel.append(opt);
  }
  sortSel.addEventListener('change', () => {
    state.armed = null;
    state.sort = sortSel.value;
    state.desc = !!COLS.find((x) => x.k === sortSel.value)?.num;
    c.redraw();
  });
  sortBy.append(sortSel);
  filters.append(sortBy, h('span', '', t('orion.rowsHint')));
  tcard.append(filters);
  if (!rows.length) tcard.append(h('p', 'empty', t('orion.noneInPeriod')));
  else {
    // Two clicks, no browser dialog: the first arms the ×.
    const delButton = (r: Row) => {
      const del = h('button', `odel${state.armed === r.id ? ' armed' : ''}`, state.armed === r.id ? t('orion.delConfirm') : undefined);
      if (state.armed !== r.id) del.append(icon(document, 'close', 12));
      del.type = 'button';
      del.title = t('orion.del');
      del.setAttribute('aria-label', state.armed === r.id ? t('orion.delConfirm') : t('orion.del'));
      del.addEventListener('click', () => {
        if (state.armed !== r.id) {
          state.armed = r.id;
          return c.redraw();
        }
        state.armed = null;
        const a = loadOrion(c.store);
        const { [r.id]: _gone, ...entries } = a.entries;
        noteErased(c.store, ARCHIVE_KEY, Date.now(), [r.id]);
        c.store.set(ARCHIVE_KEY, { ...a, entries });
        c.redraw();
      });
      return del;
    };
    const scroll = h('div', 'scroll');
    const table = h('table', 'otable');
    // A figure no anomaly shown has (lithium, rewards, ships…) is not a column: fewer columns to scroll past.
    const cols = COLS.filter((col) => rows.some((r) => col.show(r) !== ''));
    const hr = h('tr');
    for (const col of cols) {
      const th = h('th', col.num ? 'num' : '', `${col.label}${state.sort === col.k ? (state.desc ? ' ▾' : ' ▴') : ''}`);
      th.addEventListener('click', () => {
        state.desc = state.sort === col.k ? !state.desc : !!col.num;
        state.sort = col.k;
        c.redraw();
      });
      hr.append(th);
    }
    hr.append(h('th'));
    table.append(hr);
    for (const r of rows) {
      const tr = h('tr');
      // The name lives in the row's tooltip: the coordinates and the type already tell the anomalies apart.
      if (r.name) tr.title = r.name;
      else if (r.inferred) tr.title = t('orion.inferred');
      for (const col of cols) {
        const td = h('td', col.num ? 'num' : '');
        td.append(col.show(r));
        tr.append(td);
      }
      // Known only from the inbox: nothing stored to take away (its reports stay in the inbox).
      if (r.inferred) {
        tr.append(h('td'));
        table.append(tr);
        continue;
      }
      const td = h('td');
      td.append(delButton(r));
      tr.append(td);
      table.append(tr);
    }
    scroll.append(table);
    // The same rows as cards for a narrow window (CSS picks one): name, tag, balance big, the figures in a line.
    const list = h('div', 'olist');
    for (const r of rows) {
      const card = h('div', 'ocard');
      const name = h('span', 'oname', r.name || (r.inferred ? t('orion.inferred') : r.coords));
      if (r.name) name.title = r.name;
      card.append(statusIcon(r), name, yieldTag(r) || h('span'));
      const meta = h('span', 'ometa');
      const date = COLS[0]!.show(r);
      for (const bit of [date, `[${r.coords}]`, COLS[3]!.show(r), COLS[4]!.show(r), r.waves && r.wave < r.waves ? `${t('orion.col.waves')} ${r.wave}/${r.waves}` : '']) if (bit) meta.append(typeof bit === 'string' ? h('span', '', bit) : bit);
      card.append(meta);
      const n = balance(r.x);
      if (r.x.gain || r.x.gotMsu || r.x.lostMsu || r.x.fuelMsu) {
        // Under way the rewards are still to come: its balance so far is not a loss yet.
        const net = h('b', `onet${r.status === 'running' ? ' open' : n < 0 ? ' neg' : ''}`, sign(n));
        net.append(h('small', '', 'MSU'));
        net.title = t('orion.balance');
        card.append(h('span'), net);
      }
      const figs: [string, string][] = [
        [t('orion.col.paid'), r.x.paid ? fmt(r.x.paid) : ''],
        [t('orion.rewardsK'), r.x.gain ? fmt(r.x.gain) : ''],
        [t('orion.shipsGot'), r.x.gotN ? `${fmt(r.x.gotMsu)} (${fmt(r.x.gotN)})` : ''],
        [t('orion.fuel'), r.x.fuel ? fmt(r.x.fuel) : ''],
        [t('orion.lost'), r.x.lostN ? `${fmt(r.x.lostMsu)} (${fmt(r.x.lostN)})` : ''],
      ];
      const shown = figs.filter(([, v]) => v);
      if (shown.length) {
        const fig = h('span', 'ofig');
        shown.forEach(([k, v], i) => {
          const pair = h('span', '', `${k} `);
          pair.append(h('b', '', v));
          fig.append(i ? ' · ' : '', pair);
        });
        card.append(fig);
      }
      if (!r.inferred) card.append(delButton(r));
      list.append(card);
    }
    tcard.append(scroll, list);
  }
  out.push(tcard);
  return out;
}

/** One line per day, the same figures as the strip: lithium, rewards, ships, fuel, balance. */
export function orionCsv(events: OrionEvent[], shipOf: (text: string) => { id: number; n: number } | null): string {
  const days = [...new Set(events.map((e) => dayStart(e.at)))].sort((a, b) => a - b);
  const head = ['day', 'collections', 'waves', 'lithium_paid', 'lithium_back', 'metal', 'crystal', 'deuterium', 'rewards_msu', 'ships_reward', 'ships_reward_msu', 'fuel_deut', 'battles', 'ships_lost', 'ships_lost_msu', 'net_msu'];
  const iso = (d: number) => { const x = new Date(d); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
  const lines = days.map((d) => {
    const x = orionTotals(events.filter((e) => dayStart(e.at) === d), shipOf);
    return [iso(d), x.collections, x.waves, x.paid, x.back, x.res.metal, x.res.crystal, x.res.deuterium, Math.round(x.gain), x.gotN, Math.round(x.gotMsu), x.fuel, x.battles, x.lostN, Math.round(x.lostMsu), Math.round(balance(x))].join(';');
  });
  return `﻿${[head.join(';'), ...lines].join('\n')}`;
}

export const clearOrion = (store: Store): void => {
  noteErased(store, ARCHIVE_KEY, Date.now());
  store.set(ARCHIVE_KEY, emptyArchive());
};
