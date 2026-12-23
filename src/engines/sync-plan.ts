/**
 * What a device sync sends and what it makes of what comes back, without the network or the encryption
 * (src/data/device-sync.ts does those).
 *
 * Each synced key has a base: the value both this device and the server last agreed on (its hash, the
 * server's revision of it and, for the statistics, the ids of its records). Against it a sync tells:
 * - changed here only: sent, written on the server if nobody wrote it meanwhile;
 * - changed elsewhere only: the other device's value is taken as it is;
 * - changed on both: the statistics are joined record by record (engines/merge), minus the records either
 *   side deleted since the base; settings kept as one object join field by field; for the rest (and a field
 *   set on both) this device's choice stands, except right after joining a sync code, when the settings
 *   already shared win.
 *
 * COMPLIANCE (AGENTS.md §1.9): local data only, no network.
 */
import { isStatsKey, mergeStored } from './merge';
import { ARCHIVE_KEY } from './orion';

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

/** Whether a stored key goes to the player's other devices; with `accounts`, only an account chosen there. */
export function isSynced(name: string, accounts?: Accounts): boolean {
  if (!name.startsWith('future:')) return false;
  const short = shortName(name);
  if (DEVICE_ONLY.has(short) || DEVICE_PREFIXES.some((p) => short.startsWith(p))) return false;
  const account = accounts && accountOf(name);
  return !account || accounts[account] === true;
}

/** The base without the keys of accounts not synced: they are not followed, and never read as deleted here. */
export const baseFor = (base: Base, accounts: Accounts): Base =>
  Object.fromEntries(Object.entries(base).filter(([name]) => isSynced(name, accounts)));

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
  const list = Array.isArray(value);
  const copy: unknown[] | Record<string, unknown> = list ? [] : {};
  const mix: Mix = [0xdeadbeef, 0x41c6ce57];
  mixText(mix, list ? '[' : '{');
  let first = true;
  // The same text JSON.stringify gives for the whole value, so the same hash.
  for (const k of Object.keys(value)) {
    const text = JSON.stringify((value as Record<string, unknown>)[k]) as string | undefined;
    if (text === undefined && !list) continue;
    mixText(mix, `${first ? '' : ','}${list ? '' : `${JSON.stringify(k)}:`}${text ?? 'null'}`);
    first = false;
    (copy as Record<string, unknown>)[k] = JSON.parse(text ?? 'null');
    await pause();
  }
  mixText(mix, list ? ']' : '}');
  memo?.set(copy, mixed(mix));
  return copy as T;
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

/** The records of a statistics value by id: Orion's anomalies, or the entries of a journal-like map. */
function records(name: string, value: unknown): Record<string, unknown> | null {
  if (!isStatsKey(name) || !isMap(value)) return null;
  if (isArchive(name)) return isMap(value.entries) ? value.entries : null;
  return value;
}

/** The record ids a base keeps for a statistics value (none for the others). */
export function idsOf(name: string, value: unknown): string[] | undefined {
  const r = records(name, value);
  return r ? Object.keys(r).sort() : undefined;
}

export const baseOf = (name: string, value: unknown, rev: number): BaseEntry => {
  const ids = idsOf(name, value);
  if (ids) return { h: hashOf(value), rev, ids };
  if (isPlain(value)) return { h: hashOf(value), rev, f: fieldHashes(value) };
  return { h: hashOf(value), rev };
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
}

/**
 * Another device's value of `name` (null: it deleted the key) at revision `rev`, against this device's
 * current value and the base. `joining`: the first sync after entering a sync code.
 */
export function settle(name: string, mine: unknown, theirs: unknown, rev: number, base: BaseEntry | undefined, joining: boolean): Settled {
  const next = baseOf(name, theirs, rev);
  const local = mine ?? null;
  const remote = theirs ?? null;
  if (!changedHere(local, base)) return { write: remote, base: next, pending: false };
  if (hashOf(local) === hashOf(remote)) return { write: undefined, base: next, pending: false };
  if (isStatsKey(name)) {
    // A deletion on the other side never takes records this device has: they go back up.
    if (remote === null || local === null) return { write: local === null ? remote : undefined, base: next, pending: local !== null };
    const joined = mergeStored(name, local, remote);
    const gone = new Set((base?.ids ?? []).filter((id) => !(id in (records(name, local) ?? {})) || !(id in (records(name, remote) ?? {}))));
    const recs = records(name, joined);
    if (recs && gone.size) {
      const kept = Object.fromEntries(Object.entries(recs).filter(([id]) => !gone.has(id)));
      const out = isArchive(name) ? { ...(joined as Record<string, unknown>), entries: kept } : kept;
      return { write: out, base: next, pending: hashOf(out) !== next.h };
    }
    return { write: joined, base: next, pending: hashOf(joined) !== next.h };
  }
  // A setting changed on both. Settings kept as one object (fleet.settings…) join field by field, so a choice
  // made on the phone and another made on the PC both stay; where both set the same field, as for any other
  // value: the settings already shared on joining, else the choice made here.
  if (isPlain(local) && isPlain(remote)) {
    const out = joinFields(local, remote, base?.f, joining);
    return { write: out, base: next, pending: hashOf(out) !== next.h };
  }
  if (joining) return { write: remote, base: next, pending: false };
  return { write: undefined, base: next, pending: true };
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
