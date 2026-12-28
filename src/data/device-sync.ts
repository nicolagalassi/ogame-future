/**
 * Sync between the player's devices, joined by a sync code (Settings › Sync).
 *
 * The code is 120 random bits. From it each device derives, on its own, the vault's address on Future's sync
 * server and two keys the server never gets: one encrypts every value (AES-GCM, after compression), the other
 * hides every key's name (HMAC). The server keeps only those hashes and ciphertexts (sync/vault.ts).
 *
 * What travels and how two devices' values are joined: engines/sync-plan.ts (statistics record by record,
 * nothing a device logged is ever lost); between two daily wholes only their news, engines/news-keys.ts. Secrets (PTRE's team key, OStats' token, the code itself) never go.
 *
 * COMPLIANCE (AGENTS.md §1.9, §4): data leaves the browser only after the player made or entered a code, after
 * reading what goes; encrypted on the device. Calls go through core/guard.ts: started by a page load (at most once
 * every few minutes, never from a timer; it may finish after the page is drawn, its own calls only, through the
 * guard's sync pass), by a report the player opened that was not logged yet (syncAfterReading), or on the player's click.
 * GRAY AREA: requires ToolDev approval before publishing — see AGENTS.md §3 (a server of Future's own).
 */
import { DEVICE_SYNC_BASE, type CallReason, type NetworkGuard } from '../core/guard';
import type { KeyValueStore } from '../core/storage';
import { recordError } from '../core/errors';
import { accountOf, ACCOUNT_NAMES_KEY, ACCOUNTS_KEY, baseFor, baseOf, changedHere, hashOf, idsOf, isKept, isOff, isSynced, loadAccounts, loadOff, memoHashes, OFF_KEY, ownCopy, partOf, PARTS, plan, settle, shortName, vanished, type Accounts, type Base, type BaseEntry, type Context, type Off, type Part } from '../engines/sync-plan';
import { EMPTIED_KEY, ERASED_KEY, joinErased, loadErased, type Erased } from '../engines/erased';
import { isStatsKey, mergeStored } from '../engines/merge';
import { joinNews, newsName, newsOf, newsToTell } from '../engines/news-keys';

/** The sync's own state on this device (never synced, never in a backup: it holds the code). */
export const SYNC_STATE_KEY = 'future:sync.state';
const LOCK_KEY = 'future:sync.lock';
/**
 * What a sync in the background received, kept aside: written into Future's keys only on the next page load,
 * before anything of Future reads them (applyInbox). A module open on the page holds its own copies and would
 * write them back over values changed under it.
 */
export const INBOX_PREFIX = 'future:sync.inbox:';
/** One key for everything kept aside (1.32.3–1.32.4): read once and split into one key per value. */
const OLD_INBOX = 'future:sync.inbox';
/** As kept until 1.35.11: the other device's value, still to be joined. */
interface Kept {
  v: unknown;
  rev: number;
  /** When it was written, if known. */
  t?: number;
}
/**
 * Joined already, in the background: on the page load it is only written. Kept as text, which every userscript
 * manager hands back at once.
 */
interface Ready {
  rev: number;
  /** The value to write (null deletes the key); absent when this device's stays as it is. */
  v?: unknown;
  /** The other device's value when it is not `v` and is small: joined again if the key was written meanwhile. */
  theirs?: unknown;
  /** When this device's part of the joined value was written, for the mark it gets. */
  t?: number;
  base: BaseEntry;
  /** This device has something the server lacks. */
  pending: boolean;
}
/** Up to this many characters a value is joined again on the page load itself; a larger one is asked for again. */
const SMALL = 20_000;
/** The stored keys whose values from the other devices wait to be joined here. */
export const inboxNames = (kv: KeyValueStore): string[] =>
  kv.keys().filter((k) => k.startsWith(INBOX_PREFIX)).map((k) => k.slice(INBOX_PREFIX.length));
/** What was kept aside belongs to its vault: dropped when the vault changes. */
function clearInbox(kv: KeyValueStore): void {
  kv.delete(OLD_INBOX);
  for (const name of inboxNames(kv)) kv.delete(INBOX_PREFIX + name);
}
/**
 * A key written since a sync last read it: the next sync reads and fingerprints only those, not the whole
 * store, so a sync with nothing new costs the page next to nothing. Everything is read again from the start,
 * when an account is chosen, and once a day (a write this page could not see: another tab of an older version).
 */
export const MARK_PREFIX = 'future:sync.dirty:';
/** Counts the readings of new reports not yet through a sync: the next page load then syncs at once. */
const READ_KEY = 'future:sync.read';
const FULL_EVERY = 24 * 3_600_000;
/** The daily full read: this much (ms) on each sync, at least one key, until it has gone round. */
const FULL_SLICE = 150;
/** markWrites' store: `tracking` while sync is on (turned on by a sync, off by leaving it). */
type Marking = KeyValueStore & { tracking?: boolean };
const track = (kv: KeyValueStore, on: boolean) => {
  if ('tracking' in kv) (kv as Marking).tracking = on;
};
const markNames = (kv: KeyValueStore): string[] => kv.keys().filter((k) => k.startsWith(MARK_PREFIX)).map((k) => k.slice(MARK_PREFIX.length));
function clearMarks(kv: KeyValueStore): void {
  for (const name of markNames(kv)) kv.delete(MARK_PREFIX + name);
  for (const k of kv.keys()) if (k.startsWith(GONE_PREFIX)) kv.delete(k);
}
/**
 * A mark: WRITTEN since a sync read the key, or READ by one whose answer has not come. It goes only when the
 * server has the value, so a page left mid-sync loses nothing. It says when, too: the time of the write (ms),
 * negative once read; plain WRITTEN and READ (until 1.40.1, and for the statistics) have no time.
 */
const WRITTEN = 1;
const READ = 2;
/** Written, and being joined with a value received: still written if the page is left before the join is kept. */
const JOINING = 3;
const markOf = (kv: KeyValueStore, name: string) => kv.get<number>(MARK_PREFIX + name, 0);
const isWritten = (kv: KeyValueStore, name: string) => {
  const m = markOf(kv, name);
  return m === WRITTEN || m > READ;
};
/** When the key was last written here, as far as its mark says. */
const writtenAt = (kv: KeyValueStore, name: string): number | undefined => {
  const at = Math.abs(markOf(kv, name));
  return at > JOINING ? at : undefined;
};
/** Joined with the others' value and still to send: nothing lost is left to ask for. */
const markJoined = (kv: KeyValueStore, name: string, at: number) => {
  mark(kv, name, at || undefined);
  if (goneOf(kv, name) === WAS_MISSING) kv.delete(GONE_PREFIX + name);
};
const mark = (kv: KeyValueStore, name: string, at?: number) => {
  // The statistics join record by record: no time to keep, one write of the mark for many of theirs.
  const next = isStatsKey(name) ? WRITTEN : (at ?? writtenAt(kv, name) ?? WRITTEN);
  if (markOf(kv, name) !== next) kv.set(MARK_PREFIX + name, next);
};
/** Before the key is read: a write after it shows. */
const markRead = (kv: KeyValueStore, name: string) => {
  if (isWritten(kv, name)) kv.set(MARK_PREFIX + name, -(writtenAt(kv, name) ?? -READ));
};
/** The server has the value read: the mark goes, unless the key was written again. */
const unmark = (kv: KeyValueStore, name: string) => {
  if (isWritten(kv, name)) return;
  if (markOf(kv, name) !== 0) kv.delete(MARK_PREFIX + name);
  if (goneOf(kv, name)) kv.delete(GONE_PREFIX + name);
};
/** The key now holds what the sync wrote: nothing of it to send. */
const clean = (kv: KeyValueStore, name: string) => {
  kv.delete(MARK_PREFIX + name);
  if (goneOf(kv, name)) kv.delete(GONE_PREFIX + name);
};
/**
 * Keys Future itself deleted here (DELETED_HERE): one missing without this was lost by the browser, and is asked
 * for again. WAS_MISSING: a setting written when there was none; what the others had in it was lost, not taken out.
 */
const GONE_PREFIX = 'future:sync.gone:';
const DELETED_HERE = 1;
const WAS_MISSING = 2;
const goneOf = (kv: KeyValueStore, name: string) => kv.get<number>(GONE_PREFIX + name, 0);
/** The store every module writes through, while sync is on: each key that travels is marked as it is written. */
export function markWrites(kv: KeyValueStore, now: () => number = Date.now): KeyValueStore {
  const written = (name: string, gone: boolean) => {
    if (!out.tracking || !isSynced(name)) return;
    mark(kv, name, now());
    if (gone) kv.set(GONE_PREFIX + name, DELETED_HERE);
  };
  const out: Marking = {
    tracking: !!loadSyncState(kv),
    get: <T>(k: string, f: T) => kv.get<T>(k, f),
    set: (k, v) => {
      if (out.tracking && isSynced(k) && !isStatsKey(k) && kv.get<unknown>(k, null) === null && !goneOf(kv, k)) kv.set(GONE_PREFIX + k, WAS_MISSING);
      kv.set(k, v);
      written(k, v === null || v === undefined);
    },
    keys: () => kv.keys(),
    delete: (k) => {
      kv.delete(k);
      written(k, true);
    },
  };
  return out;
}

/** A pause for the page between two pieces of work, so a long sync never freezes the game (not a timer). */
let sliceFrom = 0;

/** Where a sync's time goes on this device (ms): what no pause can split is one step, so the longest is kept with its kind. */
export interface SyncPhases {
  read: number;
  write: number;
  hash: number;
  crypto: number;
  merge: number;
  longest: number;
  worst: '' | 'read' | 'write' | 'hash' | 'crypto' | 'merge';
}
type Phase = Exclude<SyncPhases['worst'], ''>;
let meter: SyncPhases | null = null;
const newMeter = (): SyncPhases => ({ read: 0, write: 0, hash: 0, crypto: 0, merge: 0, longest: 0, worst: '' });
/** Runs one step, its time counted under its kind while a sync measures. */
function timed<T>(phase: Phase, step: () => T): T {
  if (!meter) return step();
  const t = performance.now();
  try {
    return step();
  } finally {
    count(phase, performance.now() - t);
  }
}
function count(phase: Phase, took: number): void {
  if (!meter) return;
  meter[phase] += took;
  if (took > meter.longest) {
    meter.longest = took;
    meter.worst = phase;
  }
}
/** The store as the sync sees it: each read and write timed. */
const metered = (kv: KeyValueStore): KeyValueStore => ({
  get: <T>(k: string, f: T) => timed('read', () => kv.get<T>(k, f)),
  set: (k, v) => timed('write', () => kv.set(k, v)),
  keys: () => timed('read', () => kv.keys()),
  delete: (k) => timed('write', () => kv.delete(k)),
});
const rounded = (m: SyncPhases): SyncPhases => ({ read: Math.round(m.read), write: Math.round(m.write), hash: Math.round(m.hash), crypto: Math.round(m.crypto), merge: Math.round(m.merge), longest: Math.round(m.longest), worst: m.worst });
async function breathe(): Promise<void> {
  if (performance.now() - sliceFrom < 12) return;
  await new Promise<void>((done) => {
    const c = new MessageChannel();
    c.port1.onmessage = () => {
      c.port1.close();
      done();
    };
    c.port2.postMessage(0);
  });
  sliceFrom = performance.now();
}
/** A page load syncs when the last sync is older than this, or when something is still to send. */
export const SYNC_EVERY = 5 * 60_000;
/** Another tab syncing: wait for it (or for this long, if it died). */
const LOCK_FOR = 60_000;

export interface SyncState {
  code: string;
  /** The vault's revision this device has seen. */
  since: number;
  base: Base;
  /** The first sync after entering a code: the settings already shared win. */
  joining: boolean;
  /** Last attempt and last success (ms). */
  at: number;
  ok?: number;
  error?: string;
  /** Something of this device still waits to be sent. */
  pending?: boolean;
  /** The accounts whose keys this device has followed up to `since`: one chosen since is read again from the start. */
  accounts?: string[];
  /** The parts on here up to `since` (all when absent): one turned on since is read again from the start. */
  parts?: Part[];
  /** Values sent and received by the last sync. */
  sent?: number;
  got?: number;
  /** How long the last sync took (ms), the part spent waiting for the server, and the bytes sent and received:
   * shown in Settings, to tell a slow network from a slow device. */
  took?: number;
  net?: number;
  bytes?: number;
  /** The last sync's time on this device, by kind of work, and the longest single step. */
  phases?: SyncPhases;
  /** The last page load's joining of what was kept aside (ms, and its longest step). */
  boot?: { ms: number; longest: number; n: number };
  /** When every key was last read (MARK_PREFIX): until then, and once a day, a sync reads them all. */
  full?: number;
  /** A full read under way in the background, a slice per page: the last key read. */
  fullFrom?: string;
  /** This device's name in the keys of its news (engines/news-keys), made once per code. */
  device?: string;
  /** Statistics that go whole at the next sync, their daily whole not taken by the server yet. */
  whole?: string[];
  /** The news kept here are joined once more on the next page load: once a day, after the full read. */
  sweep?: boolean;
}

export interface SyncDeps {
  guard: Pick<NetworkGuard, 'request'>;
  kv: KeyValueStore;
  /** The account open on this page (`universe:player`): synced unless a device left it out, from the join on. */
  open?: string;
  /** The sync's time (ms) instead of LOAD_WAIT / CLICK_WAIT (tests). */
  wait?: number;
  /**
   * After the page is drawn: what comes in is kept aside for the next page load (INBOX_PREFIX), nothing of
   * Future's keys is written, so nothing the player sees changes under them.
   */
  background?: boolean;
  /** Started by reports just read: only the Journal and Orion go, and the page loads keep their own pace. */
  read?: boolean;
  /** The time (ms) a sync gives the daily full read, instead of FULL_SLICE (tests). */
  slice?: number;
  now?: () => number;
}

// ---------- the code ----------

/** Crockford's base 32: no I, L, O, U, so a code copied by hand stays right. */
const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const CODE_BYTES = 15;

const toBase32 = (bytes: Uint8Array): string => {
  let bits = 0;
  let acc = 0;
  let out = '';
  for (const b of bytes) {
    acc = ((acc << 8) | b) & 0xffff;
    bits += 8;
    while (bits >= 5) {
      bits -= 5;
      out += ALPHABET[(acc >> bits) & 31];
    }
  }
  return out;
};

const checkChar = (body: string) => ALPHABET[[...body].reduce((s, c, i) => s + ALPHABET.indexOf(c) * (i + 1), 0) % 32] as string;
const grouped = (raw: string) => raw.match(/.{5}/g)!.join('-');

/** A new code, in five groups of five: 24 characters of secret and one that catches a typo. */
export function newCode(random: (n: number) => Uint8Array = (n) => crypto.getRandomValues(new Uint8Array(n))): string {
  const body = toBase32(random(CODE_BYTES));
  return grouped(`${body}${checkChar(body)}`);
}

/** A code as typed or pasted (spaces, dashes, lower case, O for 0): the code, or null when it is not one. */
export function parseCode(text: string): string | null {
  const raw = text.toUpperCase().replace(/[^0-9A-Z]/g, '').replace(/O/g, '0').replace(/[IL]/g, '1');
  if (raw.length !== 25 || raw.includes('U')) return null;
  const body = raw.slice(0, 24);
  return checkChar(body) === raw[24] ? grouped(raw) : null;
}

const codeBytes = (code: string): Uint8Array => {
  const out = new Uint8Array(CODE_BYTES);
  let acc = 0;
  let bits = 0;
  let i = 0;
  for (const c of code.replace(/-/g, '').slice(0, 24)) {
    acc = ((acc << 5) | ALPHABET.indexOf(c)) & 0xffff;
    bits += 5;
    if (bits >= 8) {
      bits -= 8;
      out[i++] = (acc >> bits) & 255;
    }
  }
  return out;
};

// ---------- keys and encryption ----------

const utf8 = new TextEncoder();
const fromUtf8 = new TextDecoder();
const hex = (b: ArrayBuffer) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');

function toBase64(bytes: Uint8Array): string {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}
function fromBase64(s: string): Uint8Array {
  const text = atob(s);
  const out = new Uint8Array(text.length);
  for (let i = 0; i < text.length; i++) out[i] = text.charCodeAt(i);
  return out;
}

async function through(bytes: Uint8Array, stream: CompressionStream | DecompressionStream): Promise<Uint8Array> {
  const out = new Response(new Blob([bytes as BlobPart]).stream().pipeThrough(stream));
  return new Uint8Array(await out.arrayBuffer());
}

export interface VaultKeys {
  /** The vault's address on the server (hex). */
  id: string;
  data: CryptoKey;
  names: CryptoKey;
}

/** The vault's address and the two keys, all from the code; the same on every device. */
export async function vaultKeys(code: string): Promise<VaultKeys> {
  const secret = await crypto.subtle.importKey('raw', codeBytes(code) as BufferSource, 'HKDF', false, ['deriveBits', 'deriveKey']);
  const hkdf = (info: string) => ({ name: 'HKDF', hash: 'SHA-256', salt: utf8.encode('future-sync-v1'), info: utf8.encode(info) });
  const id = hex(await crypto.subtle.deriveBits(hkdf('vault'), secret, 128));
  const data = await crypto.subtle.deriveKey(hkdf('data'), secret, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  const names = await crypto.subtle.deriveKey(hkdf('names'), secret, { name: 'HMAC', hash: 'SHA-256', length: 256 }, false, ['sign']);
  return { id, data, names };
}

/** The name the server sees for a stored key: a keyed hash, the same on every device of the code. */
export async function hiddenName(keys: VaultKeys, name: string): Promise<string> {
  const mac = new Uint8Array(await crypto.subtle.sign('HMAC', keys.names, utf8.encode(name)));
  return toBase64(mac).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '').slice(0, 32);
}

/** A stored key and its value, compressed and encrypted: what the server keeps. */
export async function seal(keys: VaultKeys, name: string, value: unknown, t?: number): Promise<string> {
  const plain = await through(timed('crypto', () => utf8.encode(JSON.stringify({ n: name, v: value, t }))), new CompressionStream('deflate-raw'));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, keys.data, plain as BufferSource));
  const out = new Uint8Array(iv.length + ct.length);
  out.set(iv);
  out.set(ct, iv.length);
  return `a${toBase64(out)}`;
}

/** What `seal` made, back; null when it is not ours to read (another code, damaged). */
export async function unseal(keys: VaultKeys, blob: string): Promise<{ n: string; v: unknown; t?: number } | null> {
  try {
    if (!blob.startsWith('a')) return null;
    const raw = fromBase64(blob.slice(1));
    const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: raw.subarray(0, 12) as BufferSource }, keys.data, raw.subarray(12) as BufferSource);
    const flat = await through(new Uint8Array(plain), new DecompressionStream('deflate-raw'));
    const out = timed('crypto', () => JSON.parse(fromUtf8.decode(flat))) as { n?: unknown; v?: unknown; t?: unknown };
    return typeof out.n === 'string' ? { n: out.n, v: out.v, ...(typeof out.t === 'number' ? { t: out.t } : {}) } : null;
  } catch {
    return null;
  }
}

// ---------- the sync ----------

export const loadSyncState = (kv: KeyValueStore): SyncState | null => {
  const s = kv.get<SyncState | null>(SYNC_STATE_KEY, null);
  return s && typeof s.code === 'string' && parseCode(s.code) ? s : null;
};

/** A page load syncs when sync is on and the last one is old enough, or something waits to go. */
export function syncDue(kv: KeyValueStore, now: number): boolean {
  const s = loadSyncState(kv);
  return !!s && (!!s.pending || kv.get<number>(READ_KEY, 0) > 0 || now - (s.at || 0) >= SYNC_EVERY);
}

interface Pulled {
  k: string;
  v: string | null;
  rev: number;
}
interface Answer {
  rev: number;
  accepted: Record<string, number>;
  items: Pulled[];
}

export interface SyncOutcome {
  ok: boolean;
  sent: number;
  got: number;
  error?: string;
}

/**
 * The time a sync has, all its requests together. While the page loads Future waits for it before drawing
 * itself: a server or network that does not answer must not hold the page, so it gives up and tries again on a
 * later page. A click waits longer: the player asked for it and sees it under way.
 */
export const LOAD_WAIT = 4_000;
const CLICK_WAIT = 30_000;
/** In the background nothing waits for it: a slow network gets its time. */
const BACKGROUND_WAIT = 30_000;

/** Requests of one sync at most: a join reads before it sends, and what a join or a newly chosen account brings goes up at once. */
const ROUNDS = 3;
type SyncReason = Extract<CallReason, 'page-load' | 'user-sync' | 'report-read'>;

/**
 * One sync: what changed here goes up, what changed on the other devices comes down and is joined.
 * `reason`: 'page-load' started by the page load (only when due; in the background, `d.background`, it finishes
 * after the page is drawn), 'user-sync' from the player's click.
 */
export async function runSync(d: SyncDeps, reason: SyncReason): Promise<SyncOutcome> {
  // This tab's own sync still running (the page load's, in the background): this one waits its turn.
  while (running) await running.catch(() => undefined);
  const run = syncOnce(d, reason);
  running = run;
  try {
    return await run;
  } finally {
    if (running === run) running = null;
  }
}

/** Reports logged here that still have to go, of what this device syncs. */
const toTell = (kv: KeyValueStore): string[] => {
  const accounts = loadAccounts(kv.get<unknown>(ACCOUNTS_KEY, null));
  const off = partsOff(kv);
  return markNames(kv).filter((n) => isReport(n) && isSynced(n, accounts, off));
};
const isReport = (name: string) => ['journal', 'orion'].includes(partOf(name) ?? '');

let waiting = false;
/**
 * The player opened reports Future had not logged: they go at once, so they are on the other devices even if the
 * page is closed next. One sync at a time; whatever is read while one runs goes in a single one after it.
 * COMPLIANCE (AGENTS.md §4): never from a timer, nothing retried, nothing to the game; without something new, no call.
 * GRAY AREA: requires ToolDev approval before publishing — it can start after the page has loaded.
 */
export async function syncAfterReading(d: SyncDeps & { guard: Pick<NetworkGuard, 'request' | 'reportRead'> }): Promise<SyncOutcome | null> {
  if (!loadSyncState(d.kv) || !toTell(d.kv).length) return null;
  d.kv.set(READ_KEY, d.kv.get<number>(READ_KEY, 0) + 1);
  if (waiting) return null;
  waiting = true;
  await settled();
  waiting = false;
  if (!toTell(d.kv).length) d.kv.delete(READ_KEY);
  else if (d.guard.reportRead()) return runSync({ ...d, background: true, read: true }, 'report-read');
  return null;
}

/** This tab's sync under way, if any. */
let running: Promise<unknown> | null = null;
/** Once this tab's sync is over (a click that changes the sync waits for it, never writes under it). */
async function settled(): Promise<void> {
  while (running) await running.catch(() => undefined);
}

/** The state this sync started from is still the one stored: not turned off or onto another code meanwhile. */
const stillOn = (kv: KeyValueStore, code: string): boolean => loadSyncState(kv)?.code === code;

async function syncOnce(d: SyncDeps, reason: SyncReason): Promise<SyncOutcome> {
  const now = d.now ?? Date.now;
  const state = loadSyncState(d.kv);
  if (!state) return { ok: false, sent: 0, got: 0, error: 'off' };
  // One tab at a time: another tab's sync of a moment ago covers this one.
  const lock = d.kv.get<number | null>(LOCK_KEY, null);
  if (lock !== null && now() - lock < LOCK_FOR) return { ok: false, sent: 0, got: 0, error: 'busy' };
  d.kv.set(LOCK_KEY, now());
  const readings = d.kv.get<number>(READ_KEY, 0);
  let more = false;
  const t0 = performance.now();
  meter = newMeter();
  track(d.kv, true);
  d = { ...d, kv: metered(d.kv) };
  memoHashes(true);
  // Its name is kept at once: a page left early never leaves a second one behind.
  if (!state.device) {
    state.device = Math.random().toString(36).slice(2, 10);
    d.kv.set(SYNC_STATE_KEY, state);
  }
  let s: SyncState = { ...state, base: await own(state.base) };
  const total = { sent: 0, got: 0, net: 0, bytes: 0 };
  const deadline = AbortSignal.timeout(d.wait ?? (d.background ? BACKGROUND_WAIT : reason === 'page-load' ? LOAD_WAIT : CLICK_WAIT));
  try {
    // Written at once (a click, which reloads the page after): what an earlier sync kept aside goes in first,
    // and counts as received, so the page reloads with it.
    if (!d.background) {
      const kept = await applyInbox(d.kv);
      if (kept) {
        s = kept.state;
        total.got += kept.got;
      }
    }
    const keys = await vaultKeys(state.code);
    // A join first only reads: the accounts the other devices chose arrive before anything of this one goes up.
    let readOnly = state.joining;
    for (let round = 1; ; round++) {
      const r = await syncRound(d, keys, s, reason, readOnly, deadline);
      total.sent += r.sent;
      total.got += r.got;
      total.net += r.net;
      total.bytes += r.bytes;
      s = r.state;
      // Turned off or onto another code meanwhile (another tab): nothing of this sync is kept.
      if (!stillOn(d.kv, state.code)) return { ok: false, sent: 0, got: 0, error: 'off' };
      if (r.wiped) {
        d.kv.set(SYNC_STATE_KEY, { ...s, at: now(), error: undefined } satisfies SyncState);
        return { ok: true, sent: 0, got: 0 };
      }
      if (round >= ROUNDS || d.background || !(readOnly || r.again)) break;
      readOnly = false;
    }
    const took = Math.round(performance.now() - t0);
    d.kv.set(SYNC_STATE_KEY, { ...s, at: d.read ? state.at : now(), ok: now(), ...total, took, phases: rounded(meter), error: undefined } satisfies SyncState);
    // Joined with what came back first: it goes from the next page load.
    more = !!d.read && toTell(d.kv).length > 0;
    return { ok: true, sent: total.sent, got: total.got };
  } catch (e) {
    // Out of time: what a finished request brought is kept (s), the rest goes on a later sync.
    const error = deadline.aborted ? 'timeout' : e instanceof Error ? e.message : String(e);
    // The keys read for a round that did not finish: read again next time.
    for (const name of markNames(d.kv)) mark(d.kv, name);
    if (stillOn(d.kv, state.code)) d.kv.set(SYNC_STATE_KEY, { ...s, at: d.read ? state.at : now(), error } satisfies SyncState);
    // What was kept aside and is now written still reloads the page.
    return { ok: false, sent: 0, got: total.got, error };
  } finally {
    memoHashes(false);
    meter = null;
    // Sent, or left to the next page load's own time; those read meanwhile still count.
    if (readings && !more && d.kv.get<number>(READ_KEY, 0) === readings) d.kv.delete(READ_KEY);
    d.kv.delete(LOCK_KEY);
  }
}

interface Round {
  state: SyncState;
  sent: number;
  got: number;
  net: number;
  bytes: number;
  /** Something came back to send at once: a value joined with this device's, or an account newly chosen. */
  again: boolean;
  /** The vault was deleted from the server: everything goes up again next time. */
  wiped: boolean;
}

const chosen = (accounts: Accounts): string[] => Object.keys(accounts).filter((a) => accounts[a]).sort();

/** The parts of the sync off on this device (Settings › Sync). */
export const partsOff = (kv: KeyValueStore): Off => loadOff(kv.get<unknown>(`future:${OFF_KEY}`, null));
const partsOn = (off: Off): Part[] => PARTS.filter((p) => !off.has(p));
/** A part on or off, for this device only. Nothing is deleted: here and on the others the data stay as they are. */
export function choosePart(kv: KeyValueStore, part: Part, on: boolean): void {
  const off = new Set(partsOff(kv));
  if (on) off.delete(part);
  else off.add(part);
  kv.set(`future:${OFF_KEY}`, [...off]);
  // One turned on brings its data on the next sync, not five minutes later.
  const state = loadSyncState(kv);
  if (on && state) kv.set(SYNC_STATE_KEY, { ...state, pending: true } satisfies SyncState);
}

/** One request to the vault and what it brings. */
async function syncRound(d: SyncDeps, keys: VaultKeys, s: SyncState, reason: SyncReason, readOnly: boolean, deadline: AbortSignal): Promise<Round> {
  let accounts = loadAccounts(d.kv.get<unknown>(ACCOUNTS_KEY, null));
  const followed = new Set(s.accounts ?? []);
  // An account chosen since the last sync: its keys were never read, so everything is read again from the start.
  let since = chosen(accounts).some((a) => !followed.has(a)) ? 0 : s.since;
  // The same for a part turned on here; as when a device joins, the settings already shared win.
  const off = partsOff(d.kv);
  const back = new Set(s.parts ? partsOn(off).filter((p) => !s.parts!.includes(p)) : []);
  if (back.size) since = 0;
  const joining = (name: string): boolean => s.joining || (back.size > 0 && back.has(partOf(name)!));
  // The keys written since the last sync, or all of them. Nothing goes up on a join's first round.
  const at = (d.now ?? Date.now)();
  const full = since === 0 || (!d.read && (!s.full || s.fullFrom !== undefined || at - s.full >= FULL_EVERY));
  const marked = readOnly ? [] : markNames(d.kv);
  const local = new Map<string, unknown>();
  const read = async (name: string) => {
    markRead(d.kv, name);
    local.set(name, await own(d.kv.get<unknown>(name, null)));
  };
  // A key with a value waiting to be joined is not read: its mark would say "read", and what was written here since
  // that value was prepared would be written over on the next page. Once joined, it goes.
  const waits = new Set(inboxNames(d.kv));
  const whole = new Set(s.whole);
  // A statistic written since: only its news goes, unless the whole is due or the player deleted some of it.
  const told = new Map<string, string>();
  const tell = async (name: string): Promise<boolean> => {
    if (!isKept(name) || !since || whole.has(name) || marked.includes(`future:${accountOf(name)}:${ERASED_KEY}`)) return false;
    const to = newsName(name, s.device!);
    if (waits.has(to)) return false;
    markRead(d.kv, name);
    const value = d.kv.get<unknown>(name, null);
    const before = d.kv.get<unknown>(to, null);
    const others = d.kv.keys().filter((k) => k !== to && newsOf(k) === name).map((k) => d.kv.get<unknown>(k, null));
    const news = timed('hash', () => newsToTell(name, value, s.base[name], before, others, erasedFor(d.kv, name), at));
    if (news === null) return false;
    // A first key with nothing in it is not made.
    if (before !== null || idsOf(name, news.fresh)?.length || idsOf(name, news.edits)?.length) {
      if (hashOf(news) !== hashOf(before)) d.kv.set(to, news);
      await read(to);
    }
    told.set(name, to);
    return true;
  };
  // After a deletion everything goes together, or the others would put back what was deleted.
  const reportsOnly = d.read && !marked.some((n) => shortName(n) === ERASED_KEY);
  for (const name of marked) {
    if (reportsOnly && !isReport(name)) continue;
    // Of a part off here the mark stays: what was written meanwhile is told once it is on again.
    if (waits.has(name) || local.has(name) || isOff(name, off)) continue;
    if (isSynced(name, accounts)) (await tell(name)) || (await read(name));
    else d.kv.delete(MARK_PREFIX + name);
  }
  // The daily look is a slice of them, from where the last sync stopped: a page left early never starts it over, and a
  // click does not wait for it. All at once only the first time and from the start.
  let fullFrom: string | undefined;
  if (full && !readOnly) {
    const all = [...new Set([...d.kv.keys(), ...Object.keys(s.base)])].filter((n) => isSynced(n, accounts, off)).sort();
    const from = since === 0 ? '' : (s.fullFrom ?? '');
    const t = performance.now();
    let done = 0;
    for (const name of all) {
      if (name <= from) continue;
      if ((d.background || (since > 0 && s.full)) && done && performance.now() - t >= (d.slice ?? FULL_SLICE)) break;
      if (waits.has(name)) isKept(name) && whole.add(name);
      else if (!local.has(name)) await read(name);
      done++;
      fullFrom = name;
    }
    if (fullFrom === all.at(-1)) fullFrom = undefined;
  }
  // Missing here though nothing deleted it: never sent as a deletion, the server's copy is asked for again.
  const lost = new Set<string>();
  for (const [name, value] of local) {
    if (!changedHere(value, s.base[name]) || !vanished(name, value, s.base[name], erasedFor(d.kv, name), goneOf(d.kv, name))) continue;
    lost.add(name);
    const rev = s.base[name]!.rev;
    since = Math.min(since, Math.max(0, rev - 1));
    s = { ...s, base: { ...s.base, [name]: { ...s.base[name]!, rev: Math.max(0, rev - 1) } } };
  }
  /** When this device's value was written: always after the value it was made from, whatever its clock says. */
  const at0 = (name: string) => {
    const t = writtenAt(d.kv, name);
    return t === undefined ? undefined : Math.max(t, (s.base[name]?.t ?? 0) + 1);
  };
  const pushes = readOnly ? [] : plan(local, baseFor(s.base, accounts, off), accounts, [...local.keys()].filter((n) => !lost.has(n)));
  const times = new Map(pushes.map((p) => [p.name, at0(p.name)]));
  const names = new Map<string, string>();
  const items = [];
  for (const p of pushes) {
    const k = await hiddenName(keys, p.name);
    names.set(k, p.name);
    items.push({ k, v: p.value === null ? null : await seal(keys, p.name, p.value, times.get(p.name)), ifRev: p.ifRev });
  }
  const body = JSON.stringify({ since, items });
  const tNet = performance.now();
  const res = await d.guard.request(`${DEVICE_SYNC_BASE}vault/${keys.id}/sync`, reason, {
    method: 'POST',
    // Plain text, not JSON: a "simple" request goes without the browser's preflight, one round trip less.
    headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
    body,
    signal: deadline,
    // Reports just read: the browser finishes the call even if the page is closed (it takes 64 KB at most).
    ...(d.read && body.length < 60_000 ? { keepalive: true } : {}),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const text = await res.text();
  const net = Math.round(performance.now() - tNet);
  const bytes = body.length + text.length;
  const answer = JSON.parse(text) as Answer;
  // Time up while the answer was read: nothing of it is written, the next sync asks again.
  deadline.throwIfAborted();
  if (!Number.isSafeInteger(answer.rev) || !answer.accepted || !Array.isArray(answer.items)) throw new Error('bad answer');
  if (answer.rev < s.since) {
    clearInbox(d.kv);
    return { state: { ...s, since: 0, base: {}, joining: false, pending: true }, sent: 0, got: 0, net, bytes, again: false, wiped: true };
  }
  const base: Base = { ...s.base };
  for (const [k, rev] of Object.entries(answer.accepted)) {
    const name = names.get(k);
    if (name === undefined) continue;
    base[name] = { ...baseOf(name, local.get(name) ?? null, rev, times.get(name)), ...(isKept(name) ? { at } : {}) };
  }
  // Read and either taken by the server or the same as it has: done. One not taken keeps its mark.
  const refused = new Set([...names].filter(([k]) => !Object.hasOwn(answer.accepted, k)).map(([, name]) => name));
  for (const name of local.keys()) {
    if (!refused.has(name) && !lost.has(name)) {
      unmark(d.kv, name);
      whole.delete(name);
    } else if (isKept(name)) whole.add(name);
  }
  // Its news are there: the statistic itself waits for the daily whole. One read whole as well follows its own answer.
  for (const [name, to] of told) if (!local.has(name) && !refused.has(to)) unmark(d.kv, name);
  // Opened first, the choice of accounts first of all: it decides which of the other keys this device takes.
  const opened: { it: Pulled; name: string; value: unknown; t?: number }[] = [];
  for (const it of answer.items) {
    const o = it.v === null ? null : await unseal(keys, it.v);
    // A deletion carries no name: it is known only for a key this device has sent or seen.
    const name = o?.n ?? names.get(it.k) ?? (await knownNames(keys, base)).get(it.k);
    if (name === undefined || (o && (await hiddenName(keys, name)) !== it.k)) continue;
    opened.push({ it, name, value: o ? o.v : null, t: o?.t });
  }
  opened.sort((a, b) => first(b.name) - first(a.name));
  const erasedIn = new Map(opened.filter((o) => shortName(o.name) === ERASED_KEY).map((o) => [o.name, loadErased(o.value)]));
  const before = chosen(accounts);
  let pending = false;
  let again = false;
  let got = 0;
  const answered = new Set(answer.items.map((it) => it.k));
  if (d.background) {
    // Kept aside for the next page load; the choice of accounts that came with them decides what is kept.
    const incoming = opened.find((o) => o.name === ACCOUNTS_KEY);
    const keep: Accounts = { ...accounts };
    for (const [a, on] of Object.entries(loadAccounts(incoming?.value))) keep[a] = keep[a] || on;
    // The small ones first: a page left early has most of them ready.
    const sized = opened.map((o) => ({ ...o, size: o.it.v?.length ?? 0 })).sort((a, b) => first(b.name) - first(a.name) || a.size - b.size);
    for (const { it, name, value, t } of sized) {
      if (!isSynced(name, keep, off)) continue;
      // Prepared, or already written, by a page left before its sync was over.
      const waiting = readKept(d.kv.get<unknown>(INBOX_PREFIX + name, null));
      if ((waiting && waiting.rev >= it.rev) || (base[name]?.rev ?? 0) >= it.rev) continue;
      const theirs = await own(value);
      const { mine, wroteAt } = await readMine(d.kv, name);
      // Already the same here (an account read again from the start): only its revision is taken.
      if (hashOf(mine) === hashOf(theirs)) {
        base[name] = baseOf(name, theirs, it.rev, t);
        d.kv.delete(INBOX_PREFIX + name);
        continue;
      }
      const ctx = context(d.kv, name, mine, base[name], t, at, erasedIn, wroteAt);
      const r = timed('merge', () => settle(name, mine, theirs, it.rev, base[name], joining(name), ctx));
      if (r.removed !== undefined) keepCopy(d.kv, name, r.removed, at);
      const ready: Ready = { rev: it.rev, base: r.base, pending: r.pending, ...(ctx.mineAt === undefined ? {} : { t: ctx.mineAt }), ...(r.write !== undefined ? { v: r.write } : {}) };
      if (r.write !== theirs && (it.v?.length ?? 0) <= SMALL) {
        const text = JSON.stringify(theirs);
        if (text.length <= SMALL) ready.theirs = theirs;
      }
      const text = timed('merge', () => JSON.stringify(ready));
      d.kv.set(INBOX_PREFIX + name, text);
      // Only now is what was read safe in the joined value: a page left before this joins it again.
      if (markOf(d.kv, name) === JOINING) d.kv.set(MARK_PREFIX + name, wroteAt === undefined ? READ : -wroteAt);
      got++;
      await breathe();
    }
  } else {
    const r = await joinReceived(d.kv, opened.map((o) => ({ name: o.name, value: o.value, rev: o.it.rev, t: o.t })), base, joining, accounts, off, at);
    got = r.got;
    pending = r.pending;
    again = r.pending;
    accounts = r.accounts;
  }
  // The account open here, once the choice the other devices made is known: in, unless they left it out.
  if (d.open && accounts[d.open] === undefined) {
    chooseAccount(d.kv, d.open, true);
    accounts = loadAccounts(d.kv.get<unknown>(ACCOUNTS_KEY, null));
  }
  // A write refused without its newer value coming back: this device believes it has seen a value it has not
  // (a page left while it was joined). Everything is read again on the next sync, or it would be refused for ever.
  let stuck = false;
  for (const [k, name] of names) {
    if (Object.hasOwn(answer.accepted, k)) continue;
    // Not taken: read and sent again on the next sync (its mark stays, or one is made for a key of the full read).
    if (markOf(d.kv, name) === 0) d.kv.set(MARK_PREFIX + name, READ);
    if (!answered.has(k)) {
      pending = true;
      stuck = true;
    }
  }
  // Another device chose an account more: its keys are read from the start, at once.
  const now = chosen(accounts);
  if (now.some((a) => !before.includes(a))) {
    again = true;
    pending = true;
  }
  // In the background a join not finished stays one until what it received is joined (applyInbox).
  // With nothing kept aside it is over: the next sync sends this device's data.
  const state: SyncState = { ...s, since: stuck ? 0 : answer.rev, base: baseFor(base, accounts, off), parts: partsOn(off), joining: d.background ? s.joining && got > 0 : false, pending: pending || fullFrom !== undefined || (d.background && s.joining) || (!!d.read && !!s.pending), accounts: before, ...(full && !readOnly ? { fullFrom, ...(fullFrom === undefined ? { full: at, sweep: true } : {}) } : {}), whole: [...whole] };
  return { state, sent: Object.keys(answer.accepted).length, got, net, bytes, again, wiped: false };
}

/** The order values are taken in: the choice of accounts, what the player deleted, then the rest, news last. */
const first = (name: string) => (name === ACCOUNTS_KEY ? 2 : shortName(name) === ERASED_KEY ? 1 : newsOf(name) ? -1 : 0);

/** What the player deleted of the account `name` belongs to: known here, waiting to be joined, or just received. */
function erasedFor(kv: KeyValueStore, name: string, received?: Map<string, Erased>): Erased {
  const account = accountOf(name);
  if (!account || !isStatsKey(name)) return {};
  const key = `future:${account}:${ERASED_KEY}`;
  const waiting = readKept(kv.get<unknown>(INBOX_PREFIX + key, null));
  return joinErased(loadErased(kv.get<unknown>(key, null)), loadErased(waiting?.v), received?.get(key) ?? {});
}

function context(kv: KeyValueStore, name: string, mine: unknown, base: BaseEntry | undefined, theirsAt: number | undefined, now: number, received?: Map<string, Erased>, at = writtenAt(kv, name)): Context {
  const erased = erasedFor(kv, name, received);
  const account = accountOf(name);
  return {
    erased,
    emptiedAt: account && isKept(name) ? kv.get<Record<string, number>>(`future:${account}:${EMPTIED_KEY}`, {})[shortName(name)] : undefined,
    now,
    theirsAt,
    mineAt: at === undefined ? undefined : Math.max(at, (base?.t ?? 0) + 1),
    lost: vanished(name, mine, base, erased, goneOf(kv, name)),
  };
}

/** What a sync takes away here because it was deleted on another device: kept, to be put back from Settings › Sync. */
const COPY_PREFIX = 'future:sync.kept:';
function keepCopy(kv: KeyValueStore, name: string, removed: unknown, at: number): void {
  const before = kv.get<{ v: unknown } | null>(COPY_PREFIX + name, null);
  kv.set(COPY_PREFIX + name, { at, v: before && isStatsKey(name) ? mergeStored(name, before.v, removed) : removed });
}
const copies = (kv: KeyValueStore) => kv.keys().filter((k) => k.startsWith(COPY_PREFIX));
/** When a sync last took something away here (ms), 0 when nothing is kept. */
export const removedAt = (kv: KeyValueStore): number => Math.max(0, ...copies(kv).map((k) => kv.get<{ at: number } | null>(k, null)?.at ?? 0));
/** Everything kept put back: statistics join those of now, a setting returns unless it was set again. How many keys. */
export function restoreRemoved(kv: KeyValueStore): number {
  const kept = copies(kv);
  for (const k of kept) {
    const name = k.slice(COPY_PREFIX.length);
    const old = kv.get<{ v: unknown } | null>(k, null);
    const now = kv.get<unknown>(name, null);
    if (old && isStatsKey(name)) kv.set(name, mergeStored(name, now, old.v));
    else if (old && now === null) kv.set(name, old.v);
    kv.delete(k);
  }
  // Put back for every device, at the next sync.
  const state = loadSyncState(kv);
  if (state && kept.length) kv.set(SYNC_STATE_KEY, { ...state, pending: true, whole: [...new Set([...(state.whole ?? []), ...kept.map((k) => k.slice(COPY_PREFIX.length)).filter(isKept)])] } satisfies SyncState);
  return kept.length;
}

/**
 * Values of the other devices joined with this device's, the choice of accounts first (it decides which of the
 * others this device takes). Writes the keys and the base; how many keys changed.
 */
async function joinReceived(kv: KeyValueStore, items: { name: string; value: unknown; rev: number; t?: number }[], base: Base, joining: (name: string) => boolean, accounts: Accounts, off: Off, now: number) {
  let pending = false;
  let got = 0;
  const ordered = [...items].sort((a, b) => first(b.name) - first(a.name));
  for (const { name, value, rev, t } of ordered) {
    if (!isSynced(name, accounts, off)) continue;
    const theirs = await own(value);
    // Read again if the page wrote it while it was copied, so no write is lost under the joined value.
    let { mine, wroteAt } = await readMine(kv, name);
    for (let i = 0; i < 3 && isWritten(kv, name) && markOf(kv, name) !== JOINING; i++) ({ mine, wroteAt } = await readMine(kv, name));
    const ctx = context(kv, name, mine, base[name], t, now, undefined, wroteAt);
    const settled = timed('merge', () => settle(name, mine, theirs, rev, base[name], joining(name), ctx));
    if (settled.removed !== undefined) keepCopy(kv, name, settled.removed, now);
    // The same value read again (an account read from the start) is neither written nor counted as news.
    if (settled.write !== undefined && timed('hash', () => hashOf(settled.write) !== hashOf(mine))) {
      if (settled.write === null) kv.delete(name);
      else {
        takeNews(kv, name, settled.write);
        kv.set(name, settled.write);
      }
      got++;
    }
    base[name] = settled.base;
    pending ||= settled.pending;
    // What is written here is what the server has: nothing to send, nothing to read again.
    if (settled.pending) markJoined(kv, name, Math.max(ctx.mineAt ?? 0, t ?? 0));
    else clean(kv, name);
    if (name === ACCOUNTS_KEY) accounts = loadAccounts(kv.get<unknown>(ACCOUNTS_KEY, null));
  }
  return { got, pending, accounts };
}

/** Another device's news joined into the statistic they belong to, before they are kept themselves: a page left in between joins them again. */
function takeNews(kv: KeyValueStore, name: string, news: unknown): void {
  const of = newsOf(name);
  if (!of) return;
  const next = timed('merge', () => joinNews(of, kv.get<unknown>(of, null), news, erasedFor(kv, of)));
  if (next === undefined) return;
  const own = markOf(kv, of) !== 0;
  kv.set(of, next);
  // Written, for a value of it still waiting to be joined; else, nothing of this device to send.
  if (own || inboxNames(kv).includes(of)) mark(kv, of);
  else kv.delete(MARK_PREFIX + of);
}

/** This device's value of a key to join, as the sync's own copy, and when it was written; a write from here on shows in its mark. */
async function readMine(kv: KeyValueStore, name: string): Promise<{ mine: unknown; wroteAt: number | undefined }> {
  const wroteAt = writtenAt(kv, name);
  if (isWritten(kv, name)) kv.set(MARK_PREFIX + name, JOINING);
  return { mine: await own(kv.get<unknown>(name, null)), wroteAt };
}
/** A copy to work on, its time counted with the hashes (pauses are not work). */
async function own<T>(value: T): Promise<T> {
  let from = performance.now();
  const lap = () => count('hash', performance.now() - from);
  const copy = await ownCopy(value, async () => {
    lap();
    await breathe();
    from = performance.now();
  });
  lap();
  return copy;
}

const readKept = (raw: unknown): Kept | Ready | null => {
  if (typeof raw !== 'string') return raw as Kept | null;
  return JSON.parse(raw) as Ready;
};
const isReady = (k: Kept | Ready): k is Ready => 'base' in k;

/** Written on a page load before Future draws: past this, what is left waits for the next page. */
export const BOOT_BUDGET = 150;

/**
 * What a sync in the background kept aside, joined into Future's keys: on page load, before anything of Future
 * reads them. No network. `budget` (ms): on a page load the rest waits for the next one, at least one value
 * joined each time; a click joins everything. The new sync state, or null when nothing waited.
 */
export async function applyInbox(kv: KeyValueStore, budget = Infinity): Promise<{ state: SyncState; got: number; left: number } | null> {
  const old = kv.get<Record<string, Kept> | null>(OLD_INBOX, null);
  if (old) {
    for (const [name, it] of Object.entries(old)) kv.set(INBOX_PREFIX + name, it);
    kv.delete(OLD_INBOX);
  }
  const names = inboxNames(kv).sort((a, b) => first(b) - first(a));
  const state = loadSyncState(kv);
  if (!names.length) {
    // Once a day, on a page with nothing else to join, all the news kept here again: some came while an older Future
    // ran, or the browser lost the statistic since.
    if (state?.sweep) {
      const off = partsOff(kv);
      for (const name of kv.keys()) if (newsOf(name) && !isOff(name, off)) takeNews(kv, name, kv.get<unknown>(name, null));
      kv.set(SYNC_STATE_KEY, { ...state, sweep: false } satisfies SyncState);
    }
    return null;
  }
  if (!state) {
    clearInbox(kv);
    return null;
  }
  const t0 = performance.now();
  const base: Base = { ...state.base };
  let accounts = loadAccounts(kv.get<unknown>(ACCOUNTS_KEY, null));
  const off = partsOff(kv);
  let got = 0;
  let pending = false;
  let done = 0;
  let since = state.since;
  let longest = 0;
  // Taken out of the inbox only once the state says they are joined: a page left in between joins them again.
  const over: string[] = [];
  memoHashes(true);
  try {
    for (const name of names) {
      if (done && performance.now() - t0 > budget) break;
      const t1 = performance.now();
      const raw = kv.get<unknown>(INBOX_PREFIX + name, null);
      done++;
      if (raw === null) continue;
      try {
        let it = readKept(raw)!;
        if ((base[name]?.rev ?? 0) >= it.rev) {
          over.push(name);
          continue;
        }
        if (isReady(it)) {
          // Not chosen any more: not this device's to take.
          const taken = isSynced(name, accounts, off);
          if (taken && it.v !== undefined && isWritten(kv, name)) {
            // Written here after the sync prepared it: joined again, now if it is small, else on this page's sync.
            const theirs = it.theirs !== undefined ? it.theirs : JSON.stringify(it.v).length <= SMALL && !it.pending ? it.v : undefined;
            if (theirs === undefined) {
              since = Math.min(since, it.rev - 1);
              pending = true;
              over.push(name);
              continue;
            }
            it = { v: theirs, rev: it.rev, ...(it.base.t === undefined ? {} : { t: it.base.t }) };
          } else {
            if (taken) {
              if (it.v === null) kv.delete(name);
              else if (it.v !== undefined) {
                takeNews(kv, name, it.v);
                kv.set(name, it.v);
              }
              base[name] = it.base;
              pending ||= it.pending;
              if (it.v !== undefined) got++;
              if (it.pending) markJoined(kv, name, Math.max(it.t ?? 0, it.base.t ?? 0));
              else if (it.v !== undefined) clean(kv, name);
              if (name === ACCOUNTS_KEY) accounts = loadAccounts(kv.get<unknown>(ACCOUNTS_KEY, null));
            }
            over.push(name);
            longest = Math.max(longest, performance.now() - t1);
            continue;
          }
        }
        over.push(name);
        // A join whose click did not finish: the settings already shared still win.
        const r = await joinReceived(kv, [{ name, value: it.v, rev: it.rev, t: (it as Kept).t }], base, () => state.joining, accounts, off, Date.now());
        got += r.got;
        pending ||= r.pending;
        accounts = r.accounts;
      } catch (e) {
        // Never in the way of the page: the value is dropped, and the vault read again from the start.
        recordError('sync.inbox', e);
        over.push(name);
        since = 0;
      }
      longest = Math.max(longest, performance.now() - t1);
    }
  } finally {
    memoHashes(false);
  }
  const left = names.length - done;
  const next: SyncState = { ...state, since, base: baseFor(base, accounts, off), parts: (state.parts ?? [...PARTS]).filter((p) => !off.has(p)), joining: state.joining && (left > 0 || state.since === 0), pending: state.pending || pending || left > 0, boot: { ms: Math.round(performance.now() - t0), longest: Math.round(longest), n: done } };
  kv.set(SYNC_STATE_KEY, next);
  for (const name of over) kv.delete(INBOX_PREFIX + name);
  return { state: next, got, left };
}

/** The tab's sync lock let go (the page is left while its sync runs): the next page syncs without waiting a minute. */
export const releaseSyncLock = (kv: KeyValueStore): void => kv.delete(LOCK_KEY);

/** The stored keys this device has synced before, by hidden name: worked out once per vault and base. */
const hidden = new WeakMap<Base, Map<string, string>>();
async function knownNames(keys: VaultKeys, base: Base): Promise<Map<string, string>> {
  let known = hidden.get(base);
  if (!known) {
    known = new Map();
    for (const name of Object.keys(base)) known.set(await hiddenName(keys, name), name);
    hidden.set(base, known);
  }
  return known;
}

/**
 * Sync turned on with a new code (this device's data goes up first). `picked`: the accounts to sync, chosen
 * here for every device (every account on this device when not given); the others are written as not chosen,
 * so no device adds them on its own.
 */
export async function startSync(d: SyncDeps, picked?: string[], code = newCode()): Promise<SyncOutcome> {
  await settled();
  const all = accountsHere(d.kv);
  const take = new Set(picked ?? all);
  d.kv.set(ACCOUNTS_KEY, Object.fromEntries([...new Set([...all, ...take])].map((a) => [a, take.has(a)])) satisfies Accounts);
  // What another vault sent and was kept aside belongs to that vault: never joined into this one.
  clearInbox(d.kv);
  d.kv.set(SYNC_STATE_KEY, { code, since: 0, base: {}, joining: false, at: 0 } satisfies SyncState);
  return runSync(d, 'user-sync');
}

/** The accounts this device keeps data of (`universe:player`). */
export const accountsHere = (kv: KeyValueStore): string[] =>
  [...new Set(kv.keys().map(accountOf).filter((a): a is string => a !== null))].sort();

/** Whether the account's data goes to the other devices. */
export const syncedAccount = (kv: KeyValueStore, account: string): boolean => loadAccounts(kv.get<unknown>(ACCOUNTS_KEY, null))[account] === true;

/** The account chosen or not for every device (Settings › Sync); it goes with the next sync. */
export function chooseAccount(kv: KeyValueStore, account: string, on: boolean): void {
  kv.set(ACCOUNTS_KEY, { ...loadAccounts(kv.get<unknown>(ACCOUNTS_KEY, null)), [account]: on } satisfies Accounts);
}

/**
 * The account open on this page, with sync on: synced from now on, unless a device chose to leave it out.
 * A universe started after the code was made goes to the other devices without a visit to Settings.
 */
export function followOpenAccount(kv: KeyValueStore, account: string): void {
  const state = loadSyncState(kv);
  if (!state) return;
  const accounts = loadAccounts(kv.get<unknown>(ACCOUNTS_KEY, null));
  if (accounts[account] !== undefined) return;
  kv.set(ACCOUNTS_KEY, { ...accounts, [account]: true } satisfies Accounts);
  // Its data goes on this page load, not five minutes later.
  kv.set(SYNC_STATE_KEY, { ...state, pending: true } satisfies SyncState);
}

/** The name the open account is seen with (universe · player), kept for the lists in Settings: written when it changes. */
export function rememberAccountName(kv: KeyValueStore, account: string, name: string): void {
  const names = kv.get<Record<string, string> | null>(ACCOUNT_NAMES_KEY, null) ?? {};
  if (name && names[account] !== name) kv.set(ACCOUNT_NAMES_KEY, { ...names, [account]: name });
}

export interface AccountInfo {
  /** `universe:player`. */
  id: string;
  /** As last seen in the game (Celestia · Dalinar); the server's code and player id (s269-it · 100262) for one never seen with its name. */
  name: string;
  /** Expeditions, raids and discoveries in its journal. */
  records: number;
  /** Its latest record or day of history (ms), 0 when none. */
  last: number;
}

/** The accounts this device keeps data of, the open one first, then the most recently played. */
export function describeAccounts(kv: KeyValueStore, open: string): AccountInfo[] {
  const names = kv.get<Record<string, string> | null>(ACCOUNT_NAMES_KEY, null) ?? {};
  const at = (v: unknown) => (v && typeof v === 'object' && typeof (v as { at?: unknown }).at === 'number' ? (v as { at: number }).at : 0);
  return accountsHere(kv).map((id) => {
    const journal = kv.get<Record<string, unknown> | null>(`future:${id}:exp.journal`, null) ?? {};
    const history = kv.get<unknown[] | null>(`future:${id}:account.history`, null);
    let last = Array.isArray(history) ? Math.max(0, ...history.map(at)) : 0;
    for (const r of Object.values(journal)) last = Math.max(last, at(r));
    return { id, name: names[id] ?? `${id.split('.')[0]} · ${id.split(':')[1]}`, records: Object.keys(journal).length, last };
  }).sort((a, b) => Number(b.id === open) - Number(a.id === open) || b.last - a.last);
}

/**
 * Everything Future keeps of an account on this device (a universe left behind), deleted. The account is left
 * out of the sync first, so the other devices keep their copy: what is deleted here is never read as a deletion
 * to pass on.
 */
export function forgetAccount(kv: KeyValueStore, account: string): number {
  chooseAccount(kv, account, false);
  const prefix = `future:${account}:`;
  const gone = kv.keys().filter((k) => k.startsWith(prefix));
  for (const k of gone) kv.delete(k);
  return gone.length;
}

/** Sync turned on with a code made on another device: its data comes down and is joined with this one's. */
export async function joinSync(d: SyncDeps, text: string): Promise<SyncOutcome> {
  const code = parseCode(text);
  if (!code) return { ok: false, sent: 0, got: 0, error: 'code' };
  await settled();
  clearInbox(d.kv);
  d.kv.set(SYNC_STATE_KEY, { code, since: 0, base: {}, joining: true, at: 0 } satisfies SyncState);
  return runSync(d, 'user-sync');
}

/** Sync off on this device; `wipe`: the vault is deleted from the server too (every device stops syncing). */
export async function leaveSync(d: SyncDeps, wipe: boolean): Promise<boolean> {
  await settled();
  const state = loadSyncState(d.kv);
  if (state && wipe) {
    const keys = await vaultKeys(state.code);
    const res = await d.guard.request(`${DEVICE_SYNC_BASE}vault/${keys.id}`, 'user-sync', { method: 'DELETE' });
    if (!res.ok) return false;
  }
  d.kv.delete(SYNC_STATE_KEY);
  clearInbox(d.kv);
  clearMarks(d.kv);
  track(d.kv, false);
  return true;
}
