/**
 * Expedition journal: every expedition (and discovery) report the player has opened in the
 * inbox, kept locally, with totals per period. Pure functions: no DOM, no network.
 * Data stays on the player's machine (AGENTS.md §1.9).
 */
import type { ExpeditionMessage, Outcome } from '../data/messages';
import { rawCost } from './tech';

export const JOURNAL_KEY = 'exp.journal';
const DAY = 86_400_000;
/** Older entries leave the journal: about a year and a half of play. */
export const KEEP_MS = 550 * DAY;
export const MAX_ENTRIES = 25_000;

export type JournalEntry = Omit<ExpeditionMessage, 'id' | 'kind'> & {
  /** 'raid': the player's own attacks (combat reports, attacker side) and the debris they harvested, also
   *  from an OGLight import. */
  kind: ExpeditionMessage['kind'] | 'raid';
  /** Losses from the combat report at position 16 (pirates/aliens), not a separate expedition. */
  combat?: boolean;
  /** Debris harvested at position 16 by the expedition's pathfinders (recycling report): resources, not an expedition. As OGLight. */
  debris?: boolean;
  /** A whole day from OGLight's statistics: how many reports it stands for, and their outcomes. */
  summary?: { count: number; outcomes: Partial<Record<Outcome, number>> };
  /** A raid suffered (combat report, defender side): `res` is what was taken, as negative amounts, `lost` the
   *  units lost after the repairs. Not a raid of the player's: out of the count, the average and the targets. */
  suffered?: boolean;
  /** The player's part of a shared raid or harvest (ACS), in percent, and when it was set: the later setting
   *  wins when two devices' journals join. Only the loot or the debris: the losses are the player's own already. */
  share?: { pct: number; at: number };
  /** Debris left in space by this raid's battle, as its report gives it (tells whose field a harvest emptied). */
  field?: { metal: number; crystal: number; deuterium: number };
  /** A harvest the player put with the raids or with Orion themselves, and when: the later choice wins (as `share`). */
  side?: { to: 'raid' | 'orion'; at: number };
};
export type Journal = Record<string, JournalEntry>;

export type Res4 = { metal: number; crystal: number; deuterium: number; darkMatter: number };
const ZERO = (): Res4 => ({ metal: 0, crystal: 0, deuterium: 0, darkMatter: 0 });

/**
 * Adds new reports; a report already in the journal is not counted twice. A report is its message id, the game's
 * own and unique: two expeditions of one wave that brought nothing arrive in the same second at the same spot
 * with every figure alike, so their content does not tell them apart (issue 351).
 */
export function record(journal: Journal, messages: ExpeditionMessage[]): { journal: Journal; added: number } {
  let added = 0;
  let next = journal;
  for (const { id, ...entry } of messages) {
    if (next[id]) continue;
    if (next === journal) next = { ...journal };
    next[id] = entry;
    added++;
  }
  return { journal: next, added };
}

/** Debris the expedition's pathfinders harvested at position 16: their resources count with the expeditions. */
export function recordDebris(journal: Journal, id: string, at: number, res: { metal: number; crystal: number; deuterium: number }, coords: string | null): { journal: Journal; added: number } {
  if (journal[id] || res.metal + res.crystal + res.deuterium <= 0) return { journal, added: 0 };
  const entry: JournalEntry = {
    kind: 'expedition',
    at,
    result: 'unknown',
    size: -1,
    depletion: 0,
    res: { metal: res.metal, crystal: res.crystal, deuterium: res.deuterium, darkMatter: 0, food: 0 },
    ships: {},
    lost: {},
    item: null,
    lfXp: 0,
    lifeform: 0,
    artefacts: 0,
    coords,
    debris: true,
  };
  return { journal: { ...journal, [id]: entry }, added: 1 };
}

/** Losses of a combat at an expedition position: they count against the expeditions. */
export function recordCombat(journal: Journal, id: string, at: number, lost: Record<number, number>, coords: string | null): { journal: Journal; added: number } {
  if (journal[id] || !Object.keys(lost).length) return { journal, added: 0 };
  const entry: JournalEntry = {
    kind: 'expedition',
    at,
    result: 'unknown',
    size: -1,
    depletion: 0,
    res: { metal: 0, crystal: 0, deuterium: 0, darkMatter: 0, food: 0 },
    ships: {},
    lost,
    item: null,
    lfXp: 0,
    lifeform: 0,
    artefacts: 0,
    coords,
    combat: true,
  };
  return { journal: { ...journal, [id]: entry }, added: 1 };
}

/** Espionage probe: a combat that only cost probes and brought nothing is a spy mission, not a raid. */
const PROBE = 210;

/**
 * The player's own attack (combat report, attacker side): the loot brought home and the ships lost. Not at
 * an expedition position (pirates and aliens count with the expeditions) nor a probe shot down while spying.
 */
export function recordRaid(journal: Journal, id: string, at: number, loot: { metal: number; crystal: number; deuterium: number }, lost: Record<number, number>, coords: string | null, field?: JournalEntry['field']): { journal: Journal; added: number } {
  const res = { metal: Math.max(0, loot.metal), crystal: Math.max(0, loot.crystal), deuterium: Math.max(0, loot.deuterium) };
  const onlyProbes = Object.keys(lost).every((u) => Number(u) === PROBE) && res.metal + res.crystal + res.deuterium === 0;
  if (journal[id] || onlyProbes) return { journal, added: 0 };
  return { journal: { ...journal, [id]: { ...raidEntry(at, res, lost, coords), ...(field ? { field } : {}) } }, added: 1 };
}

/**
 * A raid on the player (combat report, defender side): what was taken (`loot`, negative) and the units lost.
 * Kept only when it cost something: an enemy probe shot down is not a raid.
 */
export function recordSuffered(journal: Journal, id: string, at: number, loot: { metal: number; crystal: number; deuterium: number }, lost: Record<number, number>, coords: string | null, field?: JournalEntry['field']): { journal: Journal; added: number } {
  const res = { metal: Math.min(0, loot.metal), crystal: Math.min(0, loot.crystal), deuterium: Math.min(0, loot.deuterium) };
  if (journal[id] || (!Object.keys(lost).length && res.metal + res.crystal + res.deuterium === 0)) return { journal, added: 0 };
  return { journal: { ...journal, [id]: { ...raidEntry(at, res, lost, coords), suffered: true, ...(field ? { field } : {}) } }, added: 1 };
}

/** The player's part of a raid or harvest, 0 to 1 (all of it unless they set a share). */
export const raidShare = (e: JournalEntry): number => (e.share && !e.suffered ? Math.min(100, Math.max(0, e.share.pct)) / 100 : 1);

/** A raid's or harvest's resources counted for the player: their share of them. */
export function raidRes(e: JournalEntry): { metal: number; crystal: number; deuterium: number } {
  const k = raidShare(e);
  return { metal: e.res.metal * k, crystal: e.res.crystal * k, deuterium: e.res.deuterium * k };
}

/** Sets the player's share (percent) of one raid or harvest; the journal as it was when there is none to set. */
export function setRaidShare(journal: Journal, id: string, pct: number, at: number): Journal {
  const e = journal[id];
  if (!e || e.kind !== 'raid' || e.suffered || !Number.isFinite(pct)) return journal;
  return { ...journal, [id]: { ...e, share: { pct: Math.min(100, Math.max(0, Math.round(pct))), at } } };
}

/** Puts one harvest with the raids or with Orion, as the player says. */
export function setHarvestSide(journal: Journal, id: string, to: 'raid' | 'orion', at: number): Journal {
  const e = journal[id];
  return e?.kind === 'raid' && e.debris ? { ...journal, [id]: { ...e, side: { to, at } } } : journal;
}

/** Debris the player's recyclers harvested away from expeditions: it counts with the raids, not as one more raid. */
export function recordHarvest(journal: Journal, id: string, at: number, res: { metal: number; crystal: number; deuterium: number }, coords: string | null): { journal: Journal; added: number } {
  if (journal[id] || res.metal + res.crystal + res.deuterium <= 0) return { journal, added: 0 };
  return { journal: { ...journal, [id]: { ...raidEntry(at, res, {}, coords), debris: true } }, added: 1 };
}

const raidEntry = (at: number, res: { metal: number; crystal: number; deuterium: number }, lost: Record<number, number>, coords: string | null): JournalEntry => ({
  kind: 'raid',
  at,
  result: 'unknown',
  size: -1,
  depletion: 0,
  res: { metal: res.metal, crystal: res.crystal, deuterium: res.deuterium, darkMatter: 0, food: 0 },
  ships: {},
  lost,
  item: null,
  lfXp: 0,
  lifeform: 0,
  artefacts: 0,
  coords,
});

export function trim(journal: Journal, now: number): Journal {
  const entries = Object.entries(journal).filter(([, e]) => e.at > now - KEEP_MS);
  if (entries.length > MAX_ENTRIES) entries.sort((a, b) => b[1].at - a[1].at).splice(MAX_ENTRIES);
  return entries.length === Object.keys(journal).length ? journal : Object.fromEntries(entries);
}

/** Resource value of units (ships found or lost), at base cost. */
export function unitsValue(units: Record<number, number>): Res4 {
  const out = ZERO();
  for (const [id, n] of Object.entries(units)) {
    const c = rawCost(Number(id), 1);
    out.metal += c.metal * n;
    out.crystal += c.crystal * n;
    out.deuterium += c.deuterium * n;
  }
  return out;
}

/** Metal-standard units: 1 crystal = 1.5 metal, 1 deuterium = 3 metal (as in the cost panel). */
export const msu = (r: { metal: number; crystal: number; deuterium: number }): number => r.metal + r.crystal * 1.5 + r.deuterium * 3;

export interface PeriodStats {
  /** Expeditions (without discoveries and combat entries). */
  count: number;
  discoveries: number;
  outcomes: Partial<Record<Outcome, number>>;
  res: Res4;
  shipsFound: Record<number, number>;
  shipsValue: Res4;
  lost: Record<number, number>;
  lostValue: Res4;
  lfXp: number;
  artefacts: number;
  items: string[];
  sizes: [number, number, number];
  /** Of the resources: debris harvested at position 16, in MSU. */
  debris: number;
  /** Resources + ships found − ships lost, in MSU. */
  netMsu: number;
}

export function periodStats(entries: JournalEntry[]): PeriodStats {
  const s: PeriodStats = {
    count: 0,
    discoveries: 0,
    outcomes: {},
    res: ZERO(),
    shipsFound: {},
    shipsValue: ZERO(),
    lost: {},
    lostValue: ZERO(),
    lfXp: 0,
    artefacts: 0,
    items: [],
    sizes: [0, 0, 0],
    debris: 0,
    netMsu: 0,
  };
  for (const e of entries) {
    if (e.kind === 'raid') continue;
    const n = e.summary ? e.summary.count : 1;
    if (e.kind === 'discovery') s.discoveries += n;
    else if (!e.combat && !e.debris) s.count += n;
    if (e.summary) for (const [k, v] of Object.entries(e.summary.outcomes)) s.outcomes[k as Outcome] = (s.outcomes[k as Outcome] ?? 0) + (v ?? 0);
    else if (!e.combat && !e.debris) s.outcomes[e.result] = (s.outcomes[e.result] ?? 0) + 1;
    // Ship finds saved by older versions may hold the ships' value as resources too: ships only.
    const res = !e.summary && e.result === 'ship' ? { metal: 0, crystal: 0, deuterium: 0 } : e.res;
    s.res.metal += res.metal;
    s.res.crystal += res.crystal;
    s.res.deuterium += res.deuterium;
    s.res.darkMatter += e.res.darkMatter;
    if (e.debris) s.debris += msu(e.res);
    for (const [id, n] of Object.entries(e.ships)) s.shipsFound[Number(id)] = (s.shipsFound[Number(id)] ?? 0) + n;
    for (const [id, n] of Object.entries(e.lost)) s.lost[Number(id)] = (s.lost[Number(id)] ?? 0) + n;
    s.lfXp += e.lfXp;
    s.artefacts += e.artefacts;
    if (e.item) s.items.push(e.item);
    if (e.size >= 0 && e.size <= 2) s.sizes[e.size]!++;
  }
  s.shipsValue = unitsValue(s.shipsFound);
  s.lostValue = unitsValue(s.lost);
  s.netMsu = msu(s.res) + msu(s.shipsValue) - msu(s.lostValue);
  return s;
}

/** Common, rare, epic: indexed by the report's size (2 normal, 1 big, 0 huge). */
export type BySize = [number, number, number];
/** One row of the breakdown: finds by rarity, what they brought in total (to average), and those with no size. */
export interface RarityRow {
  n: BySize;
  /** Resources: that resource's amount; dark matter: its amount; ships: their value in MSU; 0 for the rest. */
  value: BySize;
  unsized: number;
}
export interface Breakdown {
  /** Only outcomes the game gives a size to (not «Niente», trader, black hole). */
  outcomes: Partial<Record<Outcome, RarityRow>>;
  /** The outcomes with no size («Niente», trader, black hole): how many, no rarity to split them by. */
  plain: Partial<Record<Outcome, number>>;
  /** Resource finds by the resource found: an expedition brings one kind. */
  res: Record<'metal' | 'crystal' | 'deuterium', RarityRow>;
  /** Items by name, most found first. */
  items: [string, number][];
  /** Expeditions left out of the rarities: a report of a sized outcome with no size, a day imported as one figure. */
  unsized: number;
}

const UNSIZED: ReadonlySet<Outcome> = new Set(['nothing', 'trader', 'blackhole', 'lifeform', 'unknown']);
const row = (): RarityRow => ({ n: [0, 0, 0], value: [0, 0, 0], unsized: 0 });

/**
 * Expeditions by rarity, for the journal's «In depth» page: each outcome split into common, rare and epic, resources by
 * kind, with what a find brought on average. From the reports already kept: nothing new is stored.
 */
export function breakdown(entries: JournalEntry[]): Breakdown {
  const b: Breakdown = { outcomes: {}, plain: {}, res: { metal: row(), crystal: row(), deuterium: row() }, items: [], unsized: 0 };
  const items = new Map<string, number>();
  for (const e of entries) {
    if (e.kind !== 'expedition' || e.combat || e.debris) continue;
    if (e.summary) {
      b.unsized += e.summary.count;
      continue;
    }
    if (e.item) items.set(e.item, (items.get(e.item) ?? 0) + 1);
    if (UNSIZED.has(e.result)) {
      b.plain[e.result] = (b.plain[e.result] ?? 0) + 1;
      continue;
    }
    const r = (b.outcomes[e.result] ??= row());
    const kind = e.result === 'resource' ? (['metal', 'crystal', 'deuterium'] as const).reduce((a, k) => (e.res[k] > e.res[a] ? k : a)) : null;
    const value = kind ? e.res[kind] : e.result === 'darkmatter' ? e.res.darkMatter : e.result === 'ship' ? msu(unitsValue(e.ships)) : 0;
    const size = e.size;
    if (size !== 0 && size !== 1 && size !== 2) {
      r.unsized++;
      if (kind) b.res[kind].unsized++;
      b.unsized++;
      continue;
    }
    r.n[size]++;
    if (!kind) r.value[size] += value;
    else {
      b.res[kind].n[size]++;
      b.res[kind].value[size] += value;
    }
  }
  b.items = [...items.entries()].sort((x, y) => y[1] - x[1] || x[0].localeCompare(y[0]));
  return b;
}

/** Local midnight of the day `at` falls in. */
export function dayStart(at: number): number {
  const d = new Date(at);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

export type Period = 'today' | 'yesterday' | 'week' | 'month' | 'all';

export function periodRange(period: Period, now: number): [number, number] {
  const today = dayStart(now);
  switch (period) {
    case 'today':
      return [today, Infinity];
    case 'yesterday':
      return [dayStart(today - 1), today];
    case 'week':
      return [dayStart(today - 6 * DAY), Infinity];
    case 'month':
      return [dayStart(today - 29 * DAY), Infinity];
    default:
      return [0, Infinity];
  }
}

export function entriesIn(journal: Journal, [from, to]: [number, number]): JournalEntry[] {
  return Object.values(journal)
    .filter((e) => e.at >= from && e.at < to)
    .sort((a, b) => b.at - a.at);
}

/** One row per day, most recent first, only days with at least one entry. */
export function byDay(entries: JournalEntry[], limit = 14): { day: number; stats: PeriodStats }[] {
  const days = new Map<number, JournalEntry[]>();
  for (const e of entries) {
    if (e.kind === 'raid') continue;
    const key = dayStart(e.at);
    const list = days.get(key) ?? [];
    list.push(e);
    days.set(key, list);
  }
  return [...days.entries()]
    .sort((a, b) => b[0] - a[0])
    .slice(0, limit)
    .map(([day, list]) => ({ day, stats: periodStats(list) }));
}

/** One column of the journal chart: when it starts and what happened in it. */
export interface Bucket {
  start: number;
  stats: PeriodStats;
}

/** The 24 hours of the day starting at `day` (local time), raids left out. */
export function hourSeries(entries: JournalEntry[], day: number): Bucket[] {
  const lists: JournalEntry[][] = Array.from({ length: 24 }, () => []);
  for (const e of entries) {
    if (e.kind === 'raid' || dayStart(e.at) !== day) continue;
    lists[new Date(e.at).getHours()]!.push(e);
  }
  return lists.map((list, h) => ({ start: new Date(day).setHours(h, 0, 0, 0), stats: periodStats(list) }));
}

/** `n` days ending with the day of `last` (local days, oldest first), empty days included, raids left out. */
export function daySeries(entries: JournalEntry[], last: number, n: number): Bucket[] {
  const starts: number[] = [];
  let d = dayStart(last);
  for (let i = 0; i < n; i++) {
    starts.unshift(d);
    d = dayStart(d - 1);
  }
  const lists = new Map(starts.map((s) => [s, [] as JournalEntry[]]));
  for (const e of entries) if (e.kind !== 'raid') lists.get(dayStart(e.at))?.push(e);
  return starts.map((start) => ({ start, stats: periodStats(lists.get(start)!) }));
}

/** Raids of each hour of the day starting at `day`, or of each of the `n` days ending with `last`'s (oldest first). */
export interface RaidBucket {
  start: number;
  stats: RaidStats;
}
export function raidHours(entries: JournalEntry[], day: number): RaidBucket[] {
  const lists: JournalEntry[][] = Array.from({ length: 24 }, () => []);
  for (const e of entries) if (e.kind === 'raid' && dayStart(e.at) === day) lists[new Date(e.at).getHours()]!.push(e);
  return lists.map((list, h) => ({ start: new Date(day).setHours(h, 0, 0, 0), stats: raidStats(list) }));
}
export function raidDays(entries: JournalEntry[], last: number, n: number): RaidBucket[] {
  const starts: number[] = [];
  for (let i = 0, d = dayStart(last); i < n; i++, d = dayStart(d - 1)) starts.unshift(d);
  const lists = new Map(starts.map((s) => [s, [] as JournalEntry[]]));
  for (const e of entries) if (e.kind === 'raid') lists.get(dayStart(e.at))?.push(e);
  return starts.map((start) => ({ start, stats: raidStats(lists.get(start)!) }));
}

/** Where the raids paid: each attacked position with its raids and loot (MSU), best first. Harvests left out. */
export function raidTargets(entries: JournalEntry[]): { coords: string; count: number; msu: number }[] {
  const by = new Map<string, { coords: string; count: number; msu: number }>();
  for (const e of entries) {
    if (e.kind !== 'raid' || e.debris || e.summary || e.suffered || !e.coords) continue;
    const t = by.get(e.coords) ?? { coords: e.coords, count: 0, msu: 0 };
    t.count++;
    t.msu += msu(raidRes(e));
    by.set(e.coords, t);
  }
  return [...by.values()].sort((a, b) => b.msu - a.msu || b.count - a.count);
}

/** A period's net gain per resource: resources found, plus the cost of the ships found, minus that of the ships lost. In MSU it is `netMsu`. */
export function netRes(s: PeriodStats): { metal: number; crystal: number; deuterium: number } {
  const of = (k: 'metal' | 'crystal' | 'deuterium') => s.res[k] + s.shipsValue[k] - s.lostValue[k];
  return { metal: of('metal'), crystal: of('crystal'), deuterium: of('deuterium') };
}

/** Where a period's value came from, in MSU: each resource at its rate, then the ships found (dark matter has no MSU). */
export function valueMix(s: PeriodStats): { metal: number; crystal: number; deuterium: number; ships: number } {
  return { metal: s.res.metal, crystal: s.res.crystal * 1.5, deuterium: s.res.deuterium * 3, ships: msu(s.shipsValue) };
}

/**
 * One day of the journal's Totale tab: the net of each source in MSU and their sum. Artefacts are counted
 * apart (they have no MSU value), so they never enter the total.
 */
export interface DayTotal {
  day: number;
  expedition: number;
  raid: number;
  orion: number;
  artefacts: number;
  total: number;
  /** The total split by resource: what was found or looted, plus the ships found at their cost, minus the ships lost
   * (and Orion's fuel). In MSU it is `total`. */
  res: { metal: number; crystal: number; deuterium: number };
}

type Res3 = { metal: number; crystal: number; deuterium: number };
/** One Orion event already valued: its net in MSU and by resource (fuel taken off). */
export type OrionValue = { at: number; msu: number; res: Res3 };
export type Source = 'expedition' | 'raid' | 'orion';
export const SOURCES: Source[] = ['expedition', 'raid', 'orion'];
/** What each source brought in a stretch of time, in MSU and by resource; artefacts counted apart. */
export type SourceTotals = Record<Source, { msu: number; res: Res3 }> & { artefacts: number; count: number };

/** The sources of entries and Orion events already taken from one stretch of time. */
function sumSources(list: JournalEntry[], orion: OrionValue[]): SourceTotals {
  const exp = periodStats(list.filter((e) => e.kind === 'expedition'));
  const raid = raidStats(list);
  const o = { msu: 0, res: { metal: 0, crystal: 0, deuterium: 0 } };
  for (const v of orion) {
    o.msu += v.msu;
    for (const k of RES3) o.res[k] += v.res[k];
  }
  const raidNet = { metal: 0, crystal: 0, deuterium: 0 };
  for (const k of RES3) raidNet[k] = raid.res[k] - raid.taken[k] - raid.lostValue[k];
  return {
    expedition: { msu: exp.netMsu, res: netRes(exp) },
    raid: { msu: raid.netMsu, res: raidNet },
    orion: o,
    artefacts: periodStats(list.filter((e) => e.kind === 'discovery')).artefacts,
    count: exp.count,
  };
}
const RES3 = ['metal', 'crystal', 'deuterium'] as const;

/** What each source brought in `range` (the dock under the game menu, Settings › Diario). */
export function sourceTotals(entries: JournalEntry[], orion: OrionValue[], [from, to]: [number, number]): SourceTotals {
  const inside = <T extends { at: number }>(x: T) => x.at >= from && x.at < to;
  return sumSources(entries.filter(inside), orion.filter(inside));
}

/** The chosen sources added up: net in MSU and by resource. */
export function addSources(t: SourceTotals, sources: Source[]): { msu: number; res: Res3 } {
  const out = { msu: 0, res: { metal: 0, crystal: 0, deuterium: 0 } };
  for (const s of sources) {
    out.msu += t[s].msu;
    for (const k of RES3) out.res[k] += t[s].res[k];
  }
  return out;
}

/**
 * Every day of `range` with something in it (most recent first) and the sum of them all: expeditions and raids
 * from the journal, Orion from its events already valued in MSU (`orion`: rewards + ships − losses − fuel).
 */
export function dayTotals(entries: JournalEntry[], orion: OrionValue[], [from, to]: [number, number]): { days: DayTotal[]; sum: DayTotal } {
  const blank = (day: number): DayTotal => ({ day, expedition: 0, raid: 0, orion: 0, artefacts: 0, total: 0, res: { metal: 0, crystal: 0, deuterium: 0 } });
  const byDay = new Map<number, { list: JournalEntry[]; orion: OrionValue[] }>();
  const at = (t: number) => {
    const key = dayStart(t);
    let d = byDay.get(key);
    if (!d) byDay.set(key, (d = { list: [], orion: [] }));
    return d;
  };
  for (const e of entries) if (e.at >= from && e.at < to) at(e.at).list.push(e);
  for (const o of orion) if (o.at >= from && o.at < to) at(o.at).orion.push(o);
  const sum = blank(0);
  const days = [...byDay.entries()]
    .sort((a, b) => b[0] - a[0])
    .map(([day, d]) => {
      const t = sumSources(d.list, d.orion);
      const all = addSources(t, SOURCES);
      const row: DayTotal = { day, expedition: t.expedition.msu, raid: t.raid.msu, orion: t.orion.msu, artefacts: t.artefacts, total: all.msu, res: all.res };
      for (const k of ['expedition', 'raid', 'orion', 'artefacts', 'total'] as const) sum[k] += row[k];
      for (const k of RES3) sum.res[k] += row.res[k];
      return row;
    });
  return { days, sum };
}

/**
 * Raids: how many, loot and harvested debris together (`debris` = the harvested part), each at the player's
 * share; units lost (in raids made and suffered); the raids suffered and what they took.
 */
export interface RaidStats {
  count: number;
  res: Res4;
  debris: Res4;
  lost: Record<number, number>;
  lostValue: Res4;
  netMsu: number;
  suffered: number;
  /** Resources taken by the raids suffered (positive amounts). */
  taken: Res4;
  /** What the raids suffered cost in units, MSU (part of `lostValue`). */
  sufferedLost: number;
}

export function raidStats(entries: JournalEntry[]): RaidStats {
  const s: RaidStats = { count: 0, res: ZERO(), debris: ZERO(), lost: {}, lostValue: ZERO(), netMsu: 0, suffered: 0, taken: ZERO(), sufferedLost: 0 };
  for (const e of entries) {
    if (e.kind !== 'raid') continue;
    if (e.suffered) {
      s.suffered++;
      for (const k of RES3) s.taken[k] -= e.res[k];
      s.sufferedLost += msu(unitsValue(e.lost));
    } else {
      if (!e.debris) s.count += e.summary?.count ?? 1;
      const got = raidRes(e);
      for (const r of e.debris ? [s.res, s.debris] : [s.res]) for (const k of RES3) r[k] += got[k];
    }
    for (const [id, n] of Object.entries(e.lost)) s.lost[Number(id)] = (s.lost[Number(id)] ?? 0) + n;
  }
  s.lostValue = unitsValue(s.lost);
  s.netMsu = msu(s.res) - msu(s.taken) - msu(s.lostValue);
  return s;
}
