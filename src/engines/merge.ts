/**
 * Two copies of the same account's statistics made one, record by record: what one device logged is
 * never lost because another device's copy came in (a backup restored, later a sync between devices).
 * A whole stored value is never replaced by the other copy's when both hold records: expedition and
 * raid journal, account history and Project Orion's archive, ledger, learned multipliers, scanner offers and ignored
 * anomalies. Any other key (settings, caches) has no records to join: the incoming copy wins, as before.
 *
 * Merging a into b gives what merging b into a gives, and merging twice changes nothing. The transport
 * (a file today, a sync service later) only moves values; this file decides what they become.
 *
 * COMPLIANCE (AGENTS.md §1.9): local data only, no network.
 */
import { dayStart, JOURNAL_KEY, type Journal } from './expeditions';
import { HISTORY_KEY, HISTORY_MAX, type History, type HistoryDay } from './history';
import { LOG_KEY, mergeLog, mergeUnits, UNITS_KEY, type AccountLog, type Units } from './orion-yield';
import { mergeOffers, OFFERS_KEY, type Offers } from '../data/orion-rarity';
import { FLIGHTS_KEY, mergeFlights, type Flights } from './flights';
import { ARCHIVE_KEY, IGNORED_KEY, LEDGER_KEY, loadArchive, MULT_KEY, type Archive, type Collection, type Entry, type Fuel, type Ignored, type Ledger, type Mults } from './orion';

const isMap = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
const isTime = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

// ---------- expedition and raid journal ----------

/** An OGLight day summary (oglight-import) of expeditions or discoveries, which the player's own reports of that day replace. */
const summaryOf = (id: string) => id.startsWith('ogl-expe-') || id.startsWith('ogl-disc-');
/** Reports Future logged itself, by day (its own expeditions and discoveries, not raids). */
const ownByDay = (j: Journal): Map<number, string[]> => {
  const out = new Map<number, string[]>();
  for (const [id, e] of Object.entries(j)) {
    if (id.startsWith('ogl-') || !isMap(e) || e.kind === 'raid' || !isTime(e.at)) continue;
    const day = dayStart(e.at);
    const list = out.get(day);
    if (list) list.push(id);
    else out.set(day, [id]);
  }
  return out;
};

/** How many figures a report holds, those inside its groups included. */
const figures = (v: unknown): number => (v && typeof v === 'object' ? Object.values(v).reduce<number>((n, x) => n + figures(x), 0) : v === undefined ? 0 : 1);

/**
 * Every report of either copy once, by its message id (issue 351: two expeditions can be alike in every
 * figure, so the content does not tell one report from another). An OGLight
 * day summary stays only if a copy holding it also holds every own report of that day: otherwise the
 * other device logged that day itself and the summary would count its expeditions twice
 * (the rule of convertOglightStats, which skips days Future already logged).
 */
export function mergeJournal(mine: Journal, theirs: Journal): Journal {
  const next = { ...theirs, ...mine };
  // Day summaries are rare (an old import): the reports are grouped by day only when there is one to check.
  const summaries = Object.keys(next).filter(summaryOf);
  if (summaries.length) {
    const own = ownByDay(next);
    const holds = (side: Journal) => (id: string) => !!side[id];
    const sides = [mine, theirs].map((side) => ({ side, has: holds(side) }));
    for (const id of summaries) {
      const e = next[id];
      if (!isMap(e) || !isTime(e.at)) continue;
      const reports = own.get(dayStart(e.at));
      if (reports && !sides.some(({ side, has }) => side[id] && reports.every(has))) delete next[id];
    }
  }
  for (const [id, e] of Object.entries(theirs)) {
    // Read by both devices, one of them less of it (an older Future): the fuller report stays.
    const own = mine[id];
    if (own && next[id] && isMap(e) && figures({ ...e, share: 0, side: 0 }) > figures({ ...own, share: 0, side: 0 })) next[id] = { ...e, ...(own.share ? { share: own.share } : {}), ...(own.side ? { side: own.side } : {}) };
    // A raid's share or a harvest's side set on both devices: the later setting.
    for (const k of ['share', 'side'] as const) {
      const kept = next[id];
      const set = isMap(e) ? e[k] : undefined;
      if (isMap(set) && isTime(set.at) && kept && (!kept[k] || set.at > kept[k].at)) next[id] = { ...kept, [k]: set };
    }
  }
  return next;
}

// ---------- account history ----------

/** One entry per day; the later reading of a day wins, a figure it lacks comes from the other (as recordDay). */
export function mergeHistory(mine: History, theirs: History): History {
  const days = new Map<string, HistoryDay>();
  for (const d of [...theirs, ...mine]) {
    if (!isMap(d) || typeof d.day !== 'string') continue;
    const prev = days.get(d.day);
    if (!prev) {
      days.set(d.day, d);
      continue;
    }
    const [late, early] = (d.at ?? 0) >= (prev.at ?? 0) ? [d, prev] : [prev, d];
    days.set(d.day, { ...late, prodDay: late.prodDay || early.prodDay || 0, fleet: late.fleet || early.fleet || 0 });
  }
  return [...days.values()].sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : 0)).slice(-HISTORY_MAX);
}

// ---------- Project Orion ----------

const seenAt = (e: Entry) => Math.max(e.lastSeen || 0, e.endedAt || 0);
const collectionKey = (c: Collection) => `${c.at}|${c.wave}`;
const fuelKey = (f: Fuel) => `${f.at}|${f.coords}|${f.deut}|${f.mission}`;

/**
 * One anomaly seen by two devices. The later look decides its state (the missions tab reopens an anomaly
 * it lists again, syncArchive), every collection either device recorded is kept once, and nothing known
 * on one side is blanked by the other (its own coordinates, the first sighting, the possible rewards).
 */
export function mergeEntry(a: Entry, b: Entry): Entry {
  const [late, early] = seenAt(a) > seenAt(b) || (seenAt(a) === seenAt(b) && a.collections.length >= b.collections.length) ? [a, b] : [b, a];
  const collections = new Map<string, Collection>();
  for (const c of [...early.collections, ...late.collections]) collections.set(collectionKey(c), c);
  const firsts = [a.firstSeen, b.firstSeen].filter((t) => t > 0);
  const located = late.located ? late : early.located ? early : null;
  // Never blank what was known (as syncArchive): a copy may hold '' or 0 where the other read the card.
  const known = Object.fromEntries(Object.entries(late).filter(([, v]) => v !== '' && v !== 0 && v !== undefined));
  const out: Entry = {
    ...early,
    ...known,
    // Its state is the later look's, a running anomaly's endedAt 0 included.
    status: late.status,
    endedAt: late.endedAt,
    lastSeen: Math.max(a.lastSeen || 0, b.lastSeen || 0),
    wave: Math.max(a.wave || 0, b.wave || 0),
    firstSeen: firsts.length ? Math.min(...firsts) : 0,
    collections: [...collections.values()].sort((x, y) => x.at - y.at),
  };
  if (located) {
    out.coords = located.coords;
    out.located = true;
  }
  // An anomaly that ended with a collection is collected (as syncArchive settles it).
  if (out.status === 'expired' && out.collections.length) out.status = 'collected';
  return out;
}

/** Anomalies by the game's id, battles and reward reports by their message's id, fuel by every figure of the fleet sent. */
export function mergeArchive(mine: Archive, theirs: Archive): Archive {
  const entries: Record<string, Entry> = { ...theirs.entries };
  for (const [id, e] of Object.entries(mine.entries)) entries[id] = entries[id] ? mergeEntry(e, entries[id]) : e;
  const fuel = new Map<string, Fuel>();
  for (const f of [...mine.fuel, ...theirs.fuel]) if (!fuel.has(fuelKey(f))) fuel.set(fuelKey(f), f);
  return { entries, fuel: [...fuel.values()].sort((x, y) => x.at - y.at), battles: { ...theirs.battles, ...mine.battles }, rewards: { ...(theirs.rewards ?? {}), ...(mine.rewards ?? {}) } };
}

/** The anomalies under way: per coordinates, the later reading wins. */
export function mergeLedger(mine: Ledger, theirs: Ledger): Ledger {
  const out: Ledger = { ...theirs };
  for (const [k, r] of Object.entries(mine)) if (!out[k] || (r?.at ?? 0) >= (out[k].at ?? 0)) out[k] = r;
  return out;
}

// ---------- by stored key ----------

type Merger = (mine: unknown, theirs: unknown) => unknown;
/** Both values hold records of the expected shape, or the one that does stands alone. */
const both =
  <T>(valid: (v: unknown) => v is T, join: (mine: T, theirs: T) => T): Merger =>
  (mine, theirs) => {
    if (!valid(mine)) return theirs;
    if (!valid(theirs)) return mine;
    return join(mine, theirs);
  };
const isArchive = (v: unknown): v is Archive => isMap(v) && (v.entries === undefined || isMap(v.entries));

/** The keys whose records are merged (names within one universe and player). */
export const MERGERS: Record<string, Merger> = {
  [JOURNAL_KEY]: both((v): v is Journal => isMap(v), mergeJournal),
  [HISTORY_KEY]: both((v): v is History => Array.isArray(v), mergeHistory),
  [ARCHIVE_KEY]: both(isArchive, (m, t) => mergeArchive(loadArchive(m), loadArchive(t))),
  [LEDGER_KEY]: both((v): v is Ledger => isMap(v), mergeLedger),
  [MULT_KEY]: both((v): v is Mults => isMap(v), (m, t) => ({ ...t, ...m })),
  [UNITS_KEY]: both((v): v is Units => isMap(v), mergeUnits),
  [LOG_KEY]: both((v): v is AccountLog => isMap(v), mergeLog),
  [IGNORED_KEY]: both((v): v is Ignored => isMap(v), (m, t) => ({ ...t, ...m })),
  // Scanner offers learned for the rarity: each once, so a device's copy never counts them twice.
  [FLIGHTS_KEY]: both((v): v is Flights => isMap(v), mergeFlights),
  [OFFERS_KEY]: both((v): v is Offers => isMap(v), mergeOffers),
};

const STORED = /^future:[^:]+:\d+:(.+)$/;

/** A key of the statistics (journal, history, Orion), whose records join those of another device. */
export const isStatsKey = (key: string): boolean => !!MERGERS[STORED.exec(key)?.[1] ?? ''];

/**
 * The value a stored key (full name, `future:<universe>:<player>:<key>`) gets when another copy brings
 * `theirs`: the records of both for the keys above, otherwise the incoming value.
 */
export function mergeStored(key: string, mine: unknown, theirs: unknown): unknown {
  const merge = MERGERS[STORED.exec(key)?.[1] ?? ''];
  return merge && mine !== undefined && mine !== null ? merge(mine, theirs) : theirs;
}
