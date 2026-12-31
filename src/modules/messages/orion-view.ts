/**
 * The journal's Orion tab: the anomalies taken on (archive kept by modules/orion), per period like
 * the expeditions: balance, a column per hour or day (rewards above the line, costs below), ships
 * received and lost, and the anomalies that appeared in the period with the period's own figures.
 * Stored data only: no network, no game action.
 */
import { dayKey } from '../../engines/history';
import { icon } from '../../core/icons';
import type { Store } from '../../core/storage';
import { SHIPS_INFO_KEY, type ShipsInfo } from '../../data/fleet-dispatcher';
import { shipName } from '../../data/ship-icons';
import { SHIPS, TECH_NAMES_KEY, techName, type TechNames } from '../../data/tech-names';
import { dayStart, JOURNAL_KEY, msu, periodRange, raidRes, type Journal, type JournalEntry, type OrionValue, type Period } from '../../engines/expeditions';
import { compare, ENOUGH, FLIGHTS_KEY, foretold, mark, type Flight, type Flights } from '../../engines/flights';
import { workerSource, type FleetResult } from '../../engines/wave-sim';
import { noteErased } from '../../engines/erased';
import { ARCHIVE_KEY, balance, balanceRes, emptyArchive, inferredEntries, shareTier, shownStatus, loadArchive, orionEvents, orionTotals, otherSummary, shipMatcher, splitHarvests, type Archive, type Entry, type OrionEvent, type OrionTotals } from '../../engines/orion';
import { themed, round } from '../../core/sheet';
import { resIconSvg } from '../../core/res-icons';
import { h, KIND_COLORS, RES3, svg, type Line, type Parts, type View } from './journal-parts';

export const ORION_CSS = `
/* What the lithium returned, under the result. */
.oyield { display: block; margin-top: 4px; }
.oyield b { color: var(--ok); }
.oyield.low b { color: var(--muted); }
.oyield .gi { vertical-align: -3px; margin: 0 4px 0 0; color: var(--link); }
.otypes { display: grid; grid-template-columns: minmax(0, max-content) auto minmax(120px, 1fr) auto; gap: 6px 14px; align-items: center; font-size: 12px; }
.otypes .on { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--text); }
.otypes .oc { color: var(--muted); white-space: nowrap; }
.otypes .obar { display: flex; align-items: center; gap: 8px; }
.otypes .obar span { flex: 1; height: 6px; border-radius: ${round(3)}; background: var(--line); overflow: hidden; }
.otypes .obar i { display: block; height: 100%; background: color-mix(in srgb, var(--t) 55%, var(--bg)); }
.otypes .obar b { min-width: 44px; }
/* The verdict's colour, as on the Orion page: share of the best type of the period. */
.ot-top { --t: var(--accent); } .ot-good { --t: var(--ok); } .ot-fair { --t: color-mix(in srgb, var(--ok) 35%, var(--muted)); } .ot-poor { --t: var(--muted); }
/* Tinted as on the Orion page: dark ground veiled in the verdict's colour, a fine ring, the figure in the colour. */
.otx { display: inline-block; padding: 1px 7px; border-radius: ${round(4)} ${round(8)} ${round(8)} ${round(4)}; background: color-mix(in srgb, var(--t, var(--line)) 20%, var(--bg)); box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--t, var(--line)) 60%, transparent); color: var(--t, var(--text)); font: 700 13px/18px var(--mono); text-align: center; white-space: nowrap; }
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
.ofilters { display: flex; flex-wrap: wrap; gap: 6px 12px; align-items: center; margin-bottom: 8px; font-size: 12px; color: var(--muted); }
.ofilters input, .ofilters select { height: 24px; padding: 0 6px; border: 1px solid var(--line); border-radius: ${round(5)}; background: var(--bg); color: var(--text); font: 12px ${themed('body')}; }
.ofilters input { width: 200px; }
/* Headers wrap at their spaces («Litio / pagato»): the figures under them are short. */
.otable th { cursor: pointer; white-space: normal; vertical-align: bottom; line-height: 1.25; }
.otable td { white-space: nowrap; }
/* Many columns: a narrower gutter between them, so the table fits the window more often. */
.otable th, .otable td { padding-left: 4px; padding-right: 4px; }
.ostars { display: inline-flex; align-items: center; gap: 2px; }
.otype { display: inline-flex; gap: 3px; }
.otable td.num, .otable th.num { text-align: right; font-family: var(--mono); }
.otag { padding: 0 5px; border-radius: ${round(3)}; background: var(--line); color: ${themed('glare')}; }
.otag.pvp { background: #7A2A22; } .otag.pve { background: #24563A; }
.ost { display: inline-flex; vertical-align: -2px; } .ost-running { color: #E0B25A; } .ost-collected { color: var(--ok); } .ost-expired { color: var(--muted); }
.otable tr[title] { cursor: default; }
.odel { padding: 0 6px; border: 0; background: none; color: var(--quiet); font-weight: 700; cursor: pointer; }
.odel:hover, .odel:focus-visible { color: var(--bad); }
.odel.armed { color: ${themed('glare')}; background: var(--bad); border-radius: ${round(3)}; }
.ocmp { margin-top: 10px; } .ocmp summary { min-height: 28px; color: var(--text); font-weight: 700; cursor: pointer; } .ocmp .pos { color: var(--ok); } .ocmp .neg { color: var(--bad); }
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
  locale: string;
  now: number;
  period: Period;
  state: OrionState;
  redraw: () => void;
  /** The parts every tab is made of. */
  ui: Parts;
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

/** The journal's reports with the harvests at anomalies set apart (engines/orion splitHarvests). */
export const journalSplit = (store: Store, now: number, entries: JournalEntry[] = Object.values(store.get<Journal>(JOURNAL_KEY, {}))) => splitHarvests(entries, loadOrion(store), now);

/** Every dated event, with the player's own planets known (a flight home is not anomaly fuel). */
export function orionData(doc: Document, store: Store, locale: string, now: number, harvests = journalSplit(store, now).orion) {
  const archive = loadOrion(store);
  const home = new Set(Array.from(doc.querySelectorAll('#planetList .planet-koords')).map((el) => /\d+:\d+:\d+/.exec(el.textContent ?? '')?.[0] ?? ''));
  const debris = harvests.map(({ entry, e }): OrionEvent => ({ kind: 'debris', at: e.at, entry, res: raidRes(e) }));
  return { archive, events: [...orionEvents(archive, home, now), ...debris], shipOf: matcher(store, locale) };
}

/** Every Orion event valued on its own (MSU and by resource, fuel taken off): the journal's Totale and the dock. */
export function orionValues(doc: Document, store: Store, locale: string, now: number, harvests?: ReturnType<typeof journalSplit>['orion']): OrionValue[] {
  const { events, shipOf } = orionData(doc, store, locale, now, harvests);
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

/** The Orion tab; null when the period has nothing. */
export function orionView(c: OrionViewContext): View | null {
  const { locale, now, period, state, ui } = c;
  const { t, fmt, sign, single } = ui;
  const { archive, events, shipOf } = orionData(c.doc, c.store, locale, now);
  // A device that only read the reports (never the Orion page) has rewards and battles without anomalies.
  if (!Object.keys(archive.entries).length && !archive.fuel.length && !Object.keys(archive.rewards).length && !Object.keys(archive.battles).length) return null;

  // The columns: hours of the day (today / yesterday), else days (7, or the last 30).
  const [pFrom, pTo] = periodRange(period, now);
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
  const tot: OrionTotals = orionTotals(inRange(events, from, to), shipOf);
  const net = balance(tot);

  const inPeriod = (e: Entry) => { const at = e.spawnedAt || e.firstSeen || 0; return at >= from && at < to; };
  const all = anomalies(archive, now);
  if (fi < 0 && !inRange(events, from, to).length && !all.some(inPeriod)) return null;
  const suffix = fi >= 0 ? ` · ${ui.when(from)}` : '';

  // The balance, what made it, and what the lithium spent returned (as the scanner reckons its offers).
  const sub = ui.words([ui.count(tot.collections), t('orion.collectionsN')], [ui.count(tot.waves), t('orion.wavesN')]);
  const spent = tot.paid - tot.back;
  if (spent) {
    const back = h('span', `oyield${net < 0 ? ' low' : ''}`);
    if (spent > 0) back.append(h('b', '', `×${times(tot, locale)}`), ` ${t('orion.unitX')} · `);
    back.append(svg(resIconSvg('lithium', 14)), spent > 0 ? fmt(spent) : `+${fmt(-spent)}`);
    back.title = `${t('orion.lithiumNet')} ${sign(spent)} (${t('orion.paid')} ${fmt(tot.paid)} · ${t('orion.back')} ${fmt(tot.back)})`;
    sub.append(back);
  }
  const color = KIND_COLORS.orion;
  const costs = `${t('orion.costs')}: ${ui.msuWord(-(tot.lostMsu + tot.fuelMsu))}`;
  const made: Line[] = [
    { name: t('orion.rewardsK'), value: tot.gain, color },
    { name: t('orion.shipsGot'), value: tot.gotMsu, color, title: ui.shareOf(t('orion.shipsGot'), tot.gotMsu, tot.gain + tot.gotMsu), ...(tot.gotN ? { note: `${fmt(tot.gotN)} ${t('orion.shipsN')}` } : {}) },
    ...(msu(tot.debris) ? [{ name: t('exp.debris'), value: msu(tot.debris), color }] : []),
    ...(tot.battles || tot.lostN ? [{ name: t('orion.lost'), value: -tot.lostMsu, color, title: costs, note: `${fmt(tot.lostN)} ${t('orion.shipsN')} · ${ui.count(tot.battles)} ${t('orion.battlesN')}` }] : []),
    ...(tot.fuel ? [{ name: t('orion.fuel'), value: -tot.fuelMsu, color, title: costs, note: `${fmt(tot.fuel)} ${t('msg.res.deuterium')}` }] : []),
  ];
  const cols = starts.map((s, i) => {
    const x = orionTotals(inRange(events, s, endOf(s, i)), shipOf);
    return { start: s, up: ui.mixParts({ metal: x.res.metal + x.debris.metal, crystal: (x.res.crystal + x.debris.crystal) * 1.5, deuterium: (x.res.deuterium + x.debris.deuterium) * 3, ships: x.gotMsu }, t('orion.shipsGot')), down: x.lostMsu + x.fuelMsu, net: balance(x), what: `${ui.count(x.collections)} ${t('orion.collectionsN')} · ${t('orion.rewardsK')} ${fmt(x.gain)}`, busy: x.gain + x.gotMsu + x.lostMsu + x.fuelMsu > 0 };
  });
  const pick = (start: number | null) => {
    state.focus = start;
    c.redraw();
  };
  const side = [
    ui.hero({ kind: 'orion', value: net, res: Object.fromEntries(RES3.map((k) => [k, tot.res[k] + tot.debris[k]])) as Record<(typeof RES3)[number], number>, ships: tot.gotMsu, sub, title: t('orion.balanceHint') }),
    ui.lines(made),
    ...ui.timeline(cols, state.focus, pick, t('orion.costs')),
  ];
  const main: HTMLElement[] = [];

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
    const box = ui.section(`${t('orion.byType')}${suffix}`, [list]);
    box.querySelector('h3')!.title = t('orion.byTypeHint');
    main.push(box);
  }

  // Ships received and lost, other rewards.
  const got = Object.entries(tot.got);
  const lost = Object.entries(tot.lost);
  main.push(ui.section(`${t('orion.shipsGot')}${suffix}`, [got.length ? ui.shipGrid(got, false) : h('p', 'none', t('exp.noneHere')), ...(tot.other.length ? [h('p', 'oother', `${t('orion.other')}: ${otherSummary(tot.other, locale)}`)] : [])]));
  if (lost.length) main.push(ui.section(`${t('orion.lost')}${suffix}`, [ui.shipGrid(lost, true)]));

  const both = compareView(c, archive, from, to);
  if (both) main.push(both);

  // The anomalies that appeared in the period (or column), with that period's own figures.
  const q = state.q.toLowerCase();
  type Row = Entry & { date: number; x: OrionTotals };
  const rows: Row[] = all
    .filter(inPeriod)
    .map((e) => ({ ...e, status: shownStatus(e, events), date: e.spawnedAt || e.firstSeen || 0, x: orionTotals(inRange(events, from, to).filter((ev) => ev.entry === e.id), shipOf) }))
    .filter((r) => (!q || `${r.name} ${r.coords}`.toLowerCase().includes(q)) && (!state.mode || r.mode === state.mode) && (!state.kind || r.kind === state.kind) && (!state.stars || String(r.stars) === state.stars) && (!state.status || r.status === state.status));
  // MSU per lithium of each anomaly, its tag coloured by its share of the period's best (as on the Orion page).
  const yieldOf = (r: Row) => (r.x.paid - r.x.back > 0 ? (r.x.gain + r.x.gotMsu) / (r.x.paid - r.x.back) : null);
  // The best of the whole period, not of the rows the filters leave: a tag keeps its colour whatever is filtered.
  const periodYield = (e: Entry) => { const x = orionTotals(inRange(events, from, to).filter((ev) => ev.entry === e.id), shipOf); return x.paid - x.back > 0 ? (x.gain + x.gotMsu) / (x.paid - x.back) : 0; };
  const best = Math.max(0, ...all.filter(inPeriod).map(periodYield));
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
    { k: 'debris', label: t('exp.debris'), num: true, v: (r) => msu(r.x.debris), show: (r) => (msu(r.x.debris) ? fmt(msu(r.x.debris)) : '') },
    { k: 'fuel', label: t('orion.fuel'), num: true, v: (r) => r.x.fuel, show: (r) => (r.x.fuel ? fmt(r.x.fuel) : '') },
    { k: 'lost', label: t('orion.lost'), num: true, v: (r) => r.x.lostMsu, show: (r) => (r.x.lostN ? `${fmt(r.x.lostMsu)} (${fmt(r.x.lostN)})` : '') },
    { k: 'net', label: t('orion.balance'), num: true, v: (r) => balance(r.x), show: (r) => { const n = balance(r.x); return r.x.gain || r.x.gotMsu || msu(r.x.debris) || r.x.lostMsu || r.x.fuelMsu ? h('span', n < 0 ? 'neg' : '', sign(n)) : ''; } },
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

  const tcard = ui.section(`${t('orion.anomalies')} · ${rows.length}${suffix}`, []);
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
  if (!rows.length) tcard.append(h('p', 'none', t('orion.noneInPeriod')));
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
      if (r.x.gain || r.x.gotMsu || msu(r.x.debris) || r.x.lostMsu || r.x.fuelMsu) {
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
        [t('exp.debris'), msu(r.x.debris) ? fmt(msu(r.x.debris)) : ''],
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
  return { side, main, wide: [tcard] };
}

/** The figures for the ships really sent are worked out once, when the journal first shows them. */
let working = false;
function workOut(c: OrionViewContext, id: string, f: Flight): void {
  if (working) return;
  working = true;
  try {
    const url = URL.createObjectURL(new Blob([workerSource()], { type: 'text/javascript' }));
    const worker = new Worker(url);
    URL.revokeObjectURL(url);
    const end = () => { working = false; worker.terminate(); };
    worker.onerror = end;
    worker.onmessage = ({ data: [fresh, worn] }: MessageEvent<[FleetResult, FleetResult]>) => {
      end();
      const all = c.store.get<Flights>(FLIGHTS_KEY, {});
      const { input: _done, ...rest } = all[id] ?? f;
      c.store.set(FLIGHTS_KEY, { ...all, [id]: { ...rest, sim: foretold(fresh.waves, worn.waves) } });
      c.redraw();
    };
    worker.postMessage({ input: f.input, fleet: f.ships, times: 40, worn: true });
  } catch {
    working = false;
  }
}

/** «Simulated and real»: each fleet prepared with the simulator, wave by wave, beside its battle reports. */
function compareView(c: OrionViewContext, archive: Archive, from: number, to: number): HTMLElement | null {
  const { ui, locale, now } = c;
  const { t, fmt, sign } = ui;
  const all = c.store.get<Flights>(FLIGHTS_KEY, {});
  const todo = Object.entries(all).find(([, f]) => f.sent && f.input && !f.sim);
  if (todo) workOut(c, ...todo);
  const battles = Object.values(archive.battles);
  const list = Object.values(all).filter((f) => f.sent >= from && f.sent < to && f.sim).sort((a, b) => b.sent - a.sent).slice(0, 8);
  if (!list.length) return null;
  const m = mark(all, battles);
  const says = m.known < ENOUGH ? t('orion.cmpFew', { n: m.known, m: ENOUGH }) : t('orion.cmpMark', { v: (m.inside / m.known).toLocaleString(locale, { style: 'percent', maximumFractionDigits: 0 }), n: m.known });
  const box = ui.section(t('orion.cmp'), [h('p', 'oother', m.hulls ? `${says} ${t(m.hulls === 'worn' ? 'orion.cmpWorn' : 'orion.cmpRepaired')}` : says)]);
  for (const [i, f] of list.entries()) {
    const r = compare(f, battles);
    const one = h('details', 'ocmp');
    one.open = !i;
    const head = h('summary', '', `${new Date(f.sent).toLocaleString(locale, { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })} · ${f.name || f.coords} [${f.coords}]`);
    const diff = (real: number, sim: number) => h('span', real > sim ? 'neg' : 'pos', `${real > sim ? '+' : ''}${sign(real - sim)}`);
    const rows = f.waves.map((w, k) => {
      const s = f.sim![k]!;
      const real = r.real[k];
      const sim = h('span', '', fmt(s.mean));
      sim.title = t('orion.cmpRange', { a: fmt(s.low), b: fmt(s.high) });
      return { cells: [t('orion.waveN', { n: w.n }), sim, real == null ? t(w.at > now ? 'orion.cmpWait' : 'orion.cmpNone') : fmt(real), real == null ? '' : diff(real, s.mean)] };
    });
    if (r.known) rows.push({ cells: [t('orion.cmpAll'), h('span', '', fmt(r.sim)), fmt(r.lost), diff(r.lost, r.sim)] });
    if (f.deut && f.used) rows.push({ cells: [t('msg.res.deuterium'), h('span', '', fmt(f.deut)), fmt(f.used), diff(f.used, f.deut)] });
    const ships = Object.entries(f.ships).map(([id, n]) => `${fmt(n)} ${shipName(Number(id), c.store.get<ShipsInfo>(SHIPS_INFO_KEY, {}), t)}`).join(' · ');
    one.append(head, h('p', 'oother', ships), ui.table(['', t('orion.cmpSim'), t('orion.cmpReal'), t('orion.cmpDiff')], rows));
    if (f.changed) one.append(h('p', 'oother', t('orion.cmpChanged')));
    box.append(one);
  }
  return box;
}

/** One line per day, the same figures as the strip: lithium, rewards, ships, fuel, balance. */
export function orionCsv(events: OrionEvent[], shipOf: (text: string) => { id: number; n: number } | null): string {
  const days = [...new Set(events.map((e) => dayStart(e.at)))].sort((a, b) => a - b);
  const head = ['day', 'collections', 'waves', 'lithium_paid', 'lithium_back', 'metal', 'crystal', 'deuterium', 'rewards_msu', 'ships_reward', 'ships_reward_msu', 'fuel_deut', 'battles', 'ships_lost', 'ships_lost_msu', 'debris_msu', 'net_msu'];
  const lines = days.map((d) => {
    const x = orionTotals(events.filter((e) => dayStart(e.at) === d), shipOf);
    return [dayKey(d), x.collections, x.waves, x.paid, x.back, x.res.metal, x.res.crystal, x.res.deuterium, Math.round(x.gain), x.gotN, Math.round(x.gotMsu), x.fuel, x.battles, x.lostN, Math.round(x.lostMsu), Math.round(msu(x.debris)), Math.round(balance(x))].join(';');
  });
  return `﻿${[head.join(';'), ...lines].join('\n')}`;
}

export const clearOrion = (store: Store): void => {
  noteErased(store, ARCHIVE_KEY, Date.now());
  store.set(ARCHIVE_KEY, emptyArchive());
  store.set(FLIGHTS_KEY, {});
};
