/**
 * What a device sync sends and what it makes of what comes back, without the network or the encryption
 * (src/data/device-sync.ts does those).
 *
 * Each synced key has a base: the value both this device and the server last agreed on (its hash, the
 * server's revision of it and, for the statistics, the ids of its records). Against it a sync tells:
 * - changed here only: sent, written on the server if nobody wrote it meanwhile;
 * - changed elsewhere only: the other device's value is taken as it is;
 * - changed on both: the statistics are joined record by record (engines/merge), minus the records either
 *   side's player deleted since the base (engines/erased); settings kept as one object join field by field; for the rest (and a field
 *   set on both) the later choice stands (this device's, when the other's time is not known), except right
 *   after joining a sync code, when the settings already shared win.
 * A statistics record that vanished on one side without the player deleting it is not a deletion: it comes back.
 *
 * COMPLIANCE (AGENTS.md §1.9): local data only, no network.
 */
import { isStatsKey, mergeStored } from './merge';
import { joinQueued, QUEUED_KEY, queuedIds, type Queued } from './planner';
import { ARCHIVE_KEY } from './orion';
import { HISTORY_KEY } from './history';
import { JOURNAL_KEY, KEEP_MS, MAX_ENTRIES } from './expeditions';
import { ALL, ERASED_KEY, type Erased } from './erased';

/** The value a key had when both sides last agreed. */
export interface BaseEntry {
  /** Hash of the value (DELETED when the key was gone). */
  h: string;
  /** The server's revision of the key. */
  rev: number;
  /** The statistics' record ids at that point, to tell a deletion from a record the other side has not seen. */
  ids?: string[];
  /** For values kept as one object (fleet.settings, marks, planner…): the hash of each field, and of the fields
   * of the objects inside down to DEPTH levels (path joined by PATH), to join two devices' changes. */
  f?: Record<string, string>;
  /** When the value was written, by the clock of the device that wrote it (absent: not known). */
  t?: number;
  /** For the records only the player deletes: when both sides agreed, by this device's clock. */
  at?: number;
}
export type Base = Record<string, BaseEntry>;
export const DELETED = '-';
const isPlain = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/**
 * Keys that stay on this device: secrets, its own errors and settings about this browser, the sync's own state,
 * and what the game gives again on every page or session (caches, reading of the account, public data).
 */
const DEVICE_ONLY = new Set([
  'errors', 'exp.recent', 'theme', 'keys.touch', 'remind.desktop', 'settings.tab', 'msg.foreignAt',
  'account.snapshot', 'account.score', 'bodies.visitedAt', 'fleet.events', 'fleet.inFlight', 'fleet.travel', 'fleet.expeditionMax',
  'galaxy.players', 'hs.ranks', 'importexport', 'items.active', 'jumpgate.ready', 'lf.bonuses', 'lf.levels', 'lf.slots', 'lf.locked',
  'marks.round', 'planetMoves', 'player.status', 'positions', 'positions.sure', 'queues', 'satEnergy', 'server.data', 'ships.info', 'tech.icons', 'tech.names', 'tech.seen',
  'universe.players', 'universe.ranks', 'spy.board',
]);
/** Whole families kept here: the two teams' services (keys, tokens, what was sent from this device) and the sync. */
const DEVICE_PREFIXES = ['ptre.', 'ostatsSync.', 'ostats.', 'sync.'];

const STORED = /^future:[^:]+:\d+:(.+)$/;
/** The key's own name, without `future:` and the universe and player. */
export const shortName = (name: string): string => STORED.exec(name)?.[1] ?? name.slice('future:'.length);

/**
 * The game accounts (universe and player, `s284-it.ogame.gameforge.com:100049`) whose data goes to the other
 * devices: one field per account, true to sync it. Chosen when the code is made, changed from any device; an
 * account never chosen stays on its device. A synced key itself, joined account by account.
 */
export const ACCOUNTS_KEY = 'future:synced.accounts';
export type Accounts = Record<string, boolean>;
/** The names the accounts were seen with (universe · player), for the lists in Settings: synced, never sent anywhere else. */
export const ACCOUNT_NAMES_KEY = 'future:synced.names';

const ACCOUNT = /^future:([^:]+:\d+):/;
/** The account a stored key belongs to; null for the keys of the whole browser. */
export const accountOf = (name: string): string | null => ACCOUNT.exec(name)?.[1] ?? null;

export const loadAccounts = (value: unknown): Accounts =>
  isPlain(value) ? Object.fromEntries(Object.entries(value).filter(([, on]) => typeof on === 'boolean')) as Accounts : {};

/** What the player can keep out of the sync on a device (Settings › Sync): the data, then the settings. */
export const DATA_PARTS = ['journal', 'orion', 'history', 'marks', 'plans'] as const;
export const SETTING_PARTS = ['menu', 'fleet', 'inbox', 'galaxy', 'keys'] as const;
export const PARTS = [...DATA_PARTS, ...SETTING_PARTS] as const;
export type Part = (typeof PARTS)[number];

/**
 * The part each key belongs to, the first that matches. A key in none always travels: what the sync itself needs
 * (synced.*) and what was already shown once (news, tours, welcome). tests/sync-plan.test.ts fails on a new one.
 */
const PART_OF: [RegExp, Part][] = [
  [/^exp\.journal$/, 'journal'],
  [/^orion\.(sort|folded|board|look|from|simSkip|shifts)$/, 'inbox'],
  [/^orion\./, 'orion'],
  [/^account\.history$/, 'history'],
  [/^(marks|galaxy\.targets|rivals\..+|spy\.dismissed)$/, 'marks'],
  [/^(planner|plan\..+|reminders)$/, 'plans'],
  [/^(planetMenu|dock)\./, 'menu'],
  [/^fleet\./, 'fleet'],
  [/^((msg|spy|exp)\..+|sim\.tool)$/, 'inbox'],
  [/^(galaxy\.bigDebris|marks\.view|dash\..+)$/, 'galaxy'],
  [/^keys\.map$/, 'keys'],
];
/** A statistic's news (engines/news-keys) go with it. */
const NEWS_LEAD = /^synced\.new\.[a-z0-9]+\./;
export function partOf(name: string): Part | null {
  const short = shortName(name).replace(NEWS_LEAD, '');
  return PART_OF.find(([re]) => re.test(short))?.[1] ?? null;
}

/** The parts off on this device (a list of them; `sync.` keys never travel, so each device has its own). */
export const OFF_KEY = 'sync.off';
export type Off = ReadonlySet<Part>;
export const loadOff = (value: unknown): Off => new Set(Array.isArray(value) ? PARTS.filter((p) => value.includes(p)) : []);
export const isOff = (name: string, off: Off | undefined): boolean => {
  if (!off?.size) return false;
  const part = partOf(name);
  return part !== null && off.has(part);
};

/** Whether a stored key goes to the player's other devices; with `accounts`, only an account chosen there; with `off`, no part off here. */
export function isSynced(name: string, accounts?: Accounts, off?: Off): boolean {
  if (!name.startsWith('future:')) return false;
  const short = shortName(name);
  if (DEVICE_ONLY.has(short) || DEVICE_PREFIXES.some((p) => short.startsWith(p))) return false;
  if (isOff(name, off)) return false;
  const account = accounts && accountOf(name);
  return !account || accounts[account] === true;
}

/**
 * The base without the keys not synced: they are not followed, and never read as deleted here. Of a part off here
 * the statistics keep theirs: once it is on again, it still tells what the player deleted elsewhere meanwhile.
 */
export const baseFor = (base: Base, accounts: Accounts, off?: Off): Base =>
  Object.fromEntries(Object.entries(base).filter(([name]) => isSynced(name, accounts) && (isKept(name) || !isOff(name, off))));

/** While a sync runs, each value's hash is worked out once: the values it reads are its own copies, never changed. */
let memo: WeakMap<object, string> | null = null;
let memoUsers = 0;
export function memoHashes(on: boolean): void {
  memoUsers = Math.max(0, memoUsers + (on ? 1 : -1));
  if (!memoUsers) memo = null;
  else memo ??= new WeakMap();
}

/** A short hash of a value's JSON (cyrb53): enough to tell a changed value, never sent anywhere. */
export function hashOf(value: unknown): string {
  if (value === undefined || value === null) return DELETED;
  const known = memo && typeof value === 'object' ? memo.get(value) : undefined;
  if (known) return known;
  const h = hashText(JSON.stringify(value));
  if (memo && typeof value === 'object') memo.set(value, h);
  return h;
}

/**
 * The sync's own copy of a stored value, its hash worked out on the way, a piece at a time: `pause` runs between
 * two pieces, so a journal of thousands of records never holds the page. The copy also matters for speed: what a
 * userscript manager gives back can be slow to walk (each access crosses from its world to the script's), and a
 * sync walks a value several times; its own copy is walked at full speed.
 */
export async function ownCopy<T>(value: T, pause: () => Promise<void>): Promise<T> {
  if (!value || typeof value !== 'object') return value;
  const mix: Mix = [0xdeadbeef, 0x41c6ce57];
  const copy = await copyInto(mix, value, pause, true);
  memo?.set(copy, mixed(mix));
  return copy as T;
}

/** More entries than this inside a value (Orion's anomalies, the players of the marks): copied one by one too. */
const LARGE = 64;
async function copyInto(mix: Mix, value: object, pause: () => Promise<void>, top: boolean): Promise<object> {
  const list = Array.isArray(value);
  const copy: unknown[] | Record<string, unknown> = list ? [] : {};
  mixText(mix, list ? '[' : '{');
  let first = true;
  // The same text JSON.stringify gives for the whole value, so the same hash.
  for (const k of Object.keys(value)) {
    const v = (value as Record<string, unknown>)[k];
    const lead = `${first ? '' : ','}${list ? '' : `${JSON.stringify(k)}:`}`;
    if (top && v && typeof v === 'object' && Object.keys(v).length > LARGE) {
      mixText(mix, lead);
      (copy as Record<string, unknown>)[k] = await copyInto(mix, v, pause, false);
    } else {
      const text = JSON.stringify(v) as string | undefined;
      if (text === undefined && !list) continue;
      mixText(mix, lead + (text ?? 'null'));
      (copy as Record<string, unknown>)[k] = JSON.parse(text ?? 'null');
    }
    first = false;
    await pause();
  }
  mixText(mix, list ? ']' : '}');
  return copy;
}

type Mix = [number, number];
function mixText(m: Mix, s: string): void {
  let [h1, h2] = m;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 2654435761);
    h2 = Math.imul(h2 ^ c, 1597334677);
  }
  m[0] = h1;
  m[1] = h2;
}
function hashText(s: string): string {
  const m: Mix = [0xdeadbeef, 0x41c6ce57];
  mixText(m, s);
  return mixed(m);
}
function mixed([h1, h2]: Mix): string {
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
}

const isMap = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
const isArchive = (name: string) => shortName(name) === ARCHIVE_KEY;

const isHistory = (name: string) => shortName(name) === HISTORY_KEY;
/** The statistics whose records only the player deletes; the others (the anomalies under way…) Future itself prunes. */
export const isKept = (name: string) => isArchive(name) || isHistory(name) || shortName(name) === JOURNAL_KEY;
/** Orion's records that are not anomalies, told apart in one list of ids. */
const BATTLE = 'b\u0001';
const REWARD = 'r\u0001';
const FUEL = 'f\u0001';
const fuelId = (f: unknown) => (isMap(f) ? `${FUEL}${String(f.at)}|${String(f.coords)}` : FUEL);

/** The records of a statistics value by id: the entries of a journal-like map, the days of the history, Orion's
 * anomalies with its battles, rewards and fuel. */
export function records(name: string, value: unknown): Record<string, unknown> | null {
  if (!isStatsKey(name)) return null;
  if (isHistory(name)) return Array.isArray(value) ? Object.fromEntries(value.filter(isMap).map((d) => [String(d.day), d])) : null;
  if (!isMap(value)) return null;
  if (!isArchive(name)) return value;
  const out: Record<string, unknown> = isMap(value.entries) ? { ...value.entries } : {};
  if (isMap(value.battles)) for (const [id, b] of Object.entries(value.battles)) out[BATTLE + id] = b;
  if (isMap(value.rewards)) for (const [id, r] of Object.entries(value.rewards)) out[REWARD + id] = r;
  if (Array.isArray(value.fuel)) for (const f of value.fuel) out[fuelId(f)] = f;
  return out;
}

/** The value with only the records `keep` accepts. */
export function only(name: string, value: unknown, keep: (id: string) => boolean): unknown {
  const pick = (map: unknown, prefix = '') => (isMap(map) ? Object.fromEntries(Object.entries(map).filter(([id]) => keep(prefix + id))) : {});
  if (isHistory(name)) return Array.isArray(value) ? value.filter((d) => isMap(d) && keep(String(d.day))) : value;
  if (!isArchive(name)) return pick(value);
  const a = isMap(value) ? value : {};
  return { ...a, entries: pick(a.entries), battles: pick(a.battles, BATTLE), rewards: pick(a.rewards, REWARD), fuel: Array.isArray(a.fuel) ? a.fuel.filter((f) => keep(fuelId(f))) : [] };
}

/** When a record happened; an anomaly, when it was last seen. */
export const timeOf = (r: unknown): number => {
  if (!isMap(r)) return 0;
  for (const t of [r.at, r.lastSeen, r.firstSeen]) if (typeof t === 'number' && t > 0) return t;
  return 0;
};

/**
 * What this device held at the base and no longer has, without a deletion that says so: lost by the browser, not
 * deleted by the player. `mark`: 1 when Future deleted the key here, 2 when it wrote it finding none. Such a key is asked for again, never sent.
 */
export function vanished(name: string, value: unknown, base: BaseEntry | undefined, erased: Erased, mark: number): boolean {
  if (!base || base.h === DELETED) return false;
  const gone = value === null || value === undefined;
  if (isKept(name)) {
    if (!changedHere(value, base)) return false;
    const here = records(name, value) ?? {};
    const known = erased[shortName(name)] ?? {};
    return (base.ids ?? []).some((id) => !Object.hasOwn(here, id) && known[id] === undefined);
  }
  if (gone) return mark !== 1;
  if (mark === 2) return true;
  return addOnly(name) && isMap(value) && Object.keys(base.f ?? {}).some((k) => !k.includes(PATH) && !Object.hasOwn(value, k));
}
/** Objects nothing is ever taken out of: the accounts' choices and names, and the deletions themselves. */
const addOnly = (name: string) => name === ACCOUNTS_KEY || name === ACCOUNT_NAMES_KEY || shortName(name) === ERASED_KEY;

/** The levels waiting in the game's queues: lists of records too, but Future lets go of them by itself. */
const isQueued = (name: string, value: unknown): value is Queued => shortName(name) === QUEUED_KEY && isPlain(value) && Object.values(value).every(Array.isArray);

/** The record ids a base keeps for a statistics value and the queued levels (none for the others). */
export function idsOf(name: string, value: unknown): string[] | undefined {
  if (isQueued(name, value)) return queuedIds(value);
  const r = records(name, value);
  return r ? Object.keys(r).sort() : undefined;
}

export const baseOf = (name: string, value: unknown, rev: number, t?: number): BaseEntry => {
  const at = t === undefined ? {} : { t };
  const ids = idsOf(name, value);
  if (ids) return { h: hashOf(value), rev, ids, ...at };
  if (isPlain(value)) return { h: hashOf(value), rev, f: fieldHashes(value), ...at };
  return { h: hashOf(value), rev, ...at };
};

/** Whether this device changed the key since the base. */
export const changedHere = (value: unknown, base: BaseEntry | undefined): boolean => hashOf(value) !== (base?.h ?? DELETED);

export interface Push {
  name: string;
  /** null: deleted here. */
  value: unknown;
  ifRev: number;
}

/** What to send: every synced key changed here since the base, deletions included. */
/** `only`: the keys read for this sync (the others unchanged since the last); all of them when absent. */
export function plan(local: Map<string, unknown>, base: Base, accounts?: Accounts, only?: Iterable<string>): Push[] {
  const out: Push[] = [];
  const names = new Set(only ? [...only] : [...local.keys(), ...Object.keys(base)]);
  for (const name of [...names].sort()) {
    if (!isSynced(name, accounts)) continue;
    const value = local.has(name) ? local.get(name) : null;
    if (changedHere(value, base[name])) out.push({ name, value: value ?? null, ifRev: base[name]?.rev ?? 0 });
  }
  return out;
}

export interface Settled {
  /** The value to keep here: undefined leaves it as it is, null deletes it. */
  write: unknown;
  base: BaseEntry;
  /** This device still has something the server lacks: sync again soon. */
  pending: boolean;
  /** What this device had and the value written no longer has: a copy is kept (data/device-sync). */
  removed?: unknown;
}

/** What `settle` knows besides the values. */
export interface Context {
  /** What the player deleted, on any device. */
  erased?: Erased;
  /** When the player emptied this key on this device. */
  emptiedAt?: number;
  now?: number;
  /** When each side wrote its value (ms); absent when not known. */
  mineAt?: number;
  theirsAt?: number;
  /** This device's value is missing though nothing deleted it (`vanished`). */
  lost?: boolean;
}

/**
 * Another device's value of `name` (null: it deleted the key) at revision `rev`, against this device's
 * current value and the base. `joining`: the first sync after entering a sync code.
 */
export function settle(name: string, mine: unknown, theirs: unknown, rev: number, base: BaseEntry | undefined, joining: boolean, ctx: Context = {}): Settled {
  const next = baseOf(name, theirs, rev, ctx.theirsAt);
  if (isKept(name) && ctx.now !== undefined) next.at = ctx.now;
  const local = mine ?? null;
  const remote = theirs ?? null;
  if (isKept(name)) return settleRecords(name, local, remote, base, next, ctx);
  const removed = local !== null && remote === null ? { removed: local } : {};
  if (!changedHere(local, base) && !(addOnly(name) && remote !== local)) return { write: remote, base: next, pending: false, ...removed };
  if (hashOf(local) === hashOf(remote)) return { write: undefined, base: next, pending: false };
  if (local === null && ctx.lost) return { write: remote, base: next, pending: false };
  // Written anew over a value lost: what is missing here was not taken out, both sides' fields stay.
  if (ctx.lost) base = undefined;
  if (addOnly(name) && (isPlain(local) || local === null) && (isPlain(remote) || remote === null)) {
    // Joined against no base: a field only one side has is new there, never one taken out on the other.
    const out = joinFields(local ?? {}, remote ?? {}, undefined, joining);
    if (base?.f) for (const k of Object.keys(out)) if (local && remote && k in local && k in remote) out[k] = joinFields({ [k]: local[k] }, { [k]: remote[k] }, base.f, joining)[k] ?? out[k];
    return { write: out, base: next, pending: hashOf(out) !== next.h };
  }
  if (isStatsKey(name)) {
    // A deletion on the other side never takes records this device has: they go back up.
    if (remote === null || local === null) return { write: local === null ? remote : undefined, base: next, pending: local !== null };
    const joined = mergeStored(name, local, remote);
    const [l, r] = [records(name, local) ?? {}, records(name, remote) ?? {}];
    const gone = new Set((base?.ids ?? []).filter((id) => !Object.hasOwn(l, id) || !Object.hasOwn(r, id)));
    const out = gone.size && isMap(joined) ? only(name, joined, (id) => !gone.has(id)) : joined;
    return { write: out, base: next, pending: hashOf(out) !== next.h };
  }
  // Level by level: one let go of on a device does not come back with the other's list of that planet.
  if (isQueued(name, local) && isQueued(name, remote) && base?.ids) {
    const out = joinQueued(local, remote, base.ids);
    return { write: out, base: next, pending: hashOf(out) !== next.h };
  }
  // Both sides chose: the later choice, when the time of both is known.
  const theirsWins = joining || (ctx.mineAt !== undefined && ctx.theirsAt !== undefined && ctx.theirsAt > ctx.mineAt);
  // A setting changed on both. Settings kept as one object (fleet.settings…) join field by field, so a choice
  // made on the phone and another made on the PC both stay; where both set the same field, as for any other
  // value: the settings already shared on joining, else the choice made here.
  if (isPlain(local) && isPlain(remote)) {
    const out = joinFields(local, remote, base?.f, theirsWins);
    return { write: out, base: next, pending: hashOf(out) !== next.h };
  }
  if (theirsWins) return { write: remote, base: next, pending: false, ...removed };
  return { write: undefined, base: next, pending: true };
}

/**
 * The journal, the history and Orion's archive: every record of either side, minus those both had at the base
 * and the player deleted on one (or that aged out, as the journal's own trim does).
 */
function settleRecords(name: string, local: unknown, remote: unknown, base: BaseEntry | undefined, next: BaseEntry, ctx: Context): Settled {
  if (hashOf(local) === hashOf(remote)) return { write: undefined, base: next, pending: false };
  const mine = records(name, local) ?? {};
  const theirs = records(name, remote) ?? {};
  const known = ctx.erased?.[shortName(name)] ?? {};
  const oldest = (ctx.now ?? 0) - KEEP_MS;
  const journal = shortName(name) === JOURNAL_KEY;
  const full = journal && Math.min(Object.keys(mine).length, Object.keys(theirs).length) >= MAX_ENTRIES;
  const all = known[ALL] ?? -1;
  // Missing here: emptied by the player only if they did it since both sides agreed; an older one says nothing
  // about a record that was still here after it.
  const emptiedHere = (ctx.emptiedAt ?? -1) > (base?.at ?? -1);
  const deleted = (id: string, record: unknown, here: boolean) => {
    const at = timeOf(record);
    return known[id] !== undefined || (at <= all && (here || emptiedHere)) || (journal && (full || at < oldest));
  };
  const gone = new Set<string>();
  for (const id of base?.ids ?? []) {
    const here = Object.hasOwn(mine, id);
    if (here !== Object.hasOwn(theirs, id) && deleted(id, here ? mine[id] : theirs[id], here)) gone.add(id);
  }
  // Never in the whole both had, only among the news: deleted by its id since they agreed.
  const agreed = base?.at;
  if (agreed !== undefined) for (const id of Object.keys(known)) if (Object.hasOwn(mine, id) && !Object.hasOwn(theirs, id) && known[id]! > agreed) gone.add(id);
  // Those are settled: gone from the base too, so the next sync does not look for them again.
  if (gone.size && next.ids) next.ids = next.ids.filter((id) => !gone.has(id));
  const dropped = Object.keys(mine).some((id) => gone.has(id)) ? { removed: only(name, local, (id) => gone.has(id)) } : {};
  // Changed only on the other device, and nothing of this one missing there: taken as it is.
  if (!changedHere(local, base) && !Object.keys(mine).some((id) => !Object.hasOwn(theirs, id) && !gone.has(id))) {
    return { write: remote, base: next, pending: false, ...dropped };
  }
  const joined = local === null ? remote : remote === null ? local : mergeStored(name, local, remote);
  const out = gone.size ? only(name, joined, (id) => !gone.has(id)) : joined;
  return { write: hashOf(out) === hashOf(local) ? undefined : out, base: next, pending: hashOf(out) !== next.h, ...dropped };
}

/** Levels of objects inside objects joined field by field (marks: players › one player › its fields). */
const DEPTH = 3;
const PATH = '\u0001';

function fieldHashes(value: Record<string, unknown>, prefix = '', depth = 1, out: Record<string, string> = {}): Record<string, string> {
  for (const [k, v] of Object.entries(value)) {
    out[prefix + k] = hashOf(v);
    if (depth < DEPTH && isPlain(v)) fieldHashes(v, prefix + k + PATH, depth + 1, out);
  }
  return out;
}

/** Field by field against the fields at the base: the side that changed a field wins it; changed on both, two
 * objects join again one level down, anything else as a whole value. */
function joinFields(local: Record<string, unknown>, remote: Record<string, unknown>, was: Record<string, string> | undefined, joining: boolean, prefix = '', depth = 1) {
  const out: Record<string, unknown> = {};
  for (const k of new Set([...Object.keys(local), ...Object.keys(remote)])) {
    const mine = k in local ? hashOf(local[k]) : DELETED;
    const theirs = k in remote ? hashOf(remote[k]) : DELETED;
    // Without the base's fields, a field only one side has is taken as new there.
    const before = was ? (was[prefix + k] ?? DELETED) : mine === DELETED || theirs === DELETED ? DELETED : undefined;
    const both = mine !== theirs && mine !== before && theirs !== before;
    const l = local[k];
    const r = remote[k];
    if (both && depth < DEPTH && isPlain(l) && isPlain(r)) {
      out[k] = joinFields(l, r, was, joining, prefix + k + PATH, depth + 1);
      continue;
    }
    const takeMine = mine === theirs || theirs === before || (mine !== before && !joining);
    const from = takeMine ? local : remote;
    if (k in from) out[k] = from[k];
  }
  return out;
}
