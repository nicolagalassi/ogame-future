/**
 * Sync between the player's devices, joined by a sync code (Settings › Sync).
 *
 * The code is 120 random bits. From it each device derives, on its own, the vault's address on Future's sync
 * server and two keys the server never gets: one encrypts every value (AES-GCM, after compression), the other
 * hides every key's name (HMAC). The server keeps only those hashes and ciphertexts (sync/vault.ts).
 *
 * What travels and how two devices' values are joined: engines/sync-plan.ts (statistics record by record,
 * nothing a device logged is ever lost). Secrets (PTRE's team key, OStats' token, the code itself) never go.
 *
 * COMPLIANCE (AGENTS.md §1.9, §4): data leaves the browser only after the player made or entered a code, after
 * reading what goes; encrypted on the device. Calls go through core/guard.ts: while the page loads (at most once
 * every few minutes, never from a timer) or on the player's click.
 * GRAY AREA: requires ToolDev approval before publishing — see AGENTS.md §3 (a server of Future's own).
 */
import { DEVICE_SYNC_BASE, type CallReason, type NetworkGuard } from '../core/guard';
import type { KeyValueStore } from '../core/storage';
import { baseOf, isSynced, plan, settle, type Base } from '../engines/sync-plan';

/** The sync's own state on this device (never synced, never in a backup: it holds the code). */
export const SYNC_STATE_KEY = 'future:sync.state';
const LOCK_KEY = 'future:sync.lock';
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
  /** Values sent and received by the last sync. */
  sent?: number;
  got?: number;
  /** How long the last sync took (ms), the part spent waiting for the server, and the bytes sent and received:
   * shown in Settings, to tell a slow network from a slow device. */
  took?: number;
  net?: number;
  bytes?: number;
}

export interface SyncDeps {
  guard: Pick<NetworkGuard, 'request'>;
  kv: KeyValueStore;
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
const fromBase64 = (s: string): Uint8Array => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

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
export async function seal(keys: VaultKeys, name: string, value: unknown): Promise<string> {
  const plain = await through(utf8.encode(JSON.stringify({ n: name, v: value })), new CompressionStream('deflate-raw'));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, keys.data, plain as BufferSource));
  const out = new Uint8Array(iv.length + ct.length);
  out.set(iv);
  out.set(ct, iv.length);
  return `a${toBase64(out)}`;
}

/** What `seal` made, back; null when it is not ours to read (another code, damaged). */
export async function unseal(keys: VaultKeys, blob: string): Promise<{ n: string; v: unknown } | null> {
  try {
    if (!blob.startsWith('a')) return null;
    const raw = fromBase64(blob.slice(1));
    const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: raw.subarray(0, 12) as BufferSource }, keys.data, raw.subarray(12) as BufferSource);
    const out = JSON.parse(fromUtf8.decode(await through(new Uint8Array(plain), new DecompressionStream('deflate-raw')))) as { n?: unknown; v?: unknown };
    return typeof out.n === 'string' ? { n: out.n, v: out.v } : null;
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
  return !!s && (!!s.pending || now - (s.at || 0) >= SYNC_EVERY);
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
 * One sync: what changed here goes up, what changed on the other devices comes down and is joined.
 * `reason`: 'page-load' while the page loads (only when due), 'user-sync' from the player's click.
 */
export async function runSync(d: SyncDeps, reason: Extract<CallReason, 'page-load' | 'user-sync'>): Promise<SyncOutcome> {
  const now = d.now ?? Date.now;
  const state = loadSyncState(d.kv);
  if (!state) return { ok: false, sent: 0, got: 0, error: 'off' };
  // One tab at a time: another tab's sync of a moment ago covers this one.
  const lock = d.kv.get<number | null>(LOCK_KEY, null);
  if (lock !== null && now() - lock < LOCK_FOR) return { ok: false, sent: 0, got: 0, error: 'busy' };
  d.kv.set(LOCK_KEY, now());
  const t0 = performance.now();
  try {
    const keys = await vaultKeys(state.code);
    const local = new Map<string, unknown>();
    for (const name of d.kv.keys()) if (isSynced(name)) local.set(name, d.kv.get<unknown>(name, null));
    const pushes = plan(local, state.base);
    const names = new Map<string, string>();
    const items = [];
    for (const p of pushes) {
      const k = await hiddenName(keys, p.name);
      names.set(k, p.name);
      items.push({ k, v: p.value === null ? null : await seal(keys, p.name, p.value), ifRev: p.ifRev });
    }
    const body = JSON.stringify({ since: state.since, items });
    const tNet = performance.now();
    const res = await d.guard.request(`${DEVICE_SYNC_BASE}vault/${keys.id}/sync`, reason, {
      method: 'POST',
      // Plain text, not JSON: a "simple" request goes without the browser's preflight, one round trip less.
      headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
      body,
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const text = await res.text();
    const net = Math.round(performance.now() - tNet);
    const bytes = body.length + text.length;
    const answer = JSON.parse(text) as Answer;
    if (!Number.isSafeInteger(answer.rev) || !answer.accepted || !Array.isArray(answer.items)) throw new Error('bad answer');
    // The vault was deleted from the server (another device chose to): everything goes up again next time.
    if (answer.rev < state.since) {
      d.kv.set(SYNC_STATE_KEY, { ...state, since: 0, base: {}, joining: false, at: now(), pending: true, error: undefined } satisfies SyncState);
      return { ok: true, sent: 0, got: 0 };
    }
    const base: Base = { ...state.base };
    for (const [k, rev] of Object.entries(answer.accepted)) {
      const name = names.get(k);
      if (name !== undefined) base[name] = baseOf(name, local.get(name) ?? null, rev);
    }
    let pending = false;
    let got = 0;
    const answered = new Set(answer.items.map((it) => it.k));
    for (const it of answer.items) {
      const opened = it.v === null ? null : await unseal(keys, it.v);
      // A deletion carries no name: it is known only for a key this device has sent or seen.
      const name = opened?.n ?? names.get(it.k) ?? (await findName(keys, it.k, base));
      if (name === undefined || !isSynced(name) || (opened && (await hiddenName(keys, name)) !== it.k)) continue;
      // Read again now: the player may have changed it while the sync was under way.
      const settled = settle(name, d.kv.get<unknown>(name, null), opened ? opened.v : null, it.rev, base[name], state.joining);
      if (settled.write === null) d.kv.delete(name);
      else if (settled.write !== undefined) d.kv.set(name, settled.write);
      if (settled.write !== undefined) got++;
      base[name] = settled.base;
      pending ||= settled.pending;
    }
    // A write refused without its newer value coming back: tried again on the next sync.
    for (const k of names.keys()) if (!Object.hasOwn(answer.accepted, k) && !answered.has(k)) pending = true;
    const sent = Object.keys(answer.accepted).length;
    const took = Math.round(performance.now() - t0);
    d.kv.set(SYNC_STATE_KEY, { ...state, since: answer.rev, base, joining: false, at: now(), ok: now(), pending, sent, got, took, net, bytes, error: undefined } satisfies SyncState);
    return { ok: true, sent, got };
  } catch (e) {
    const error = e instanceof Error ? e.message : String(e);
    d.kv.set(SYNC_STATE_KEY, { ...state, at: now(), error } satisfies SyncState);
    return { ok: false, sent: 0, got: 0, error };
  } finally {
    d.kv.delete(LOCK_KEY);
  }
}

/** The stored key a hidden name stands for, among those this device has synced before. */
async function findName(keys: VaultKeys, k: string, base: Base): Promise<string | undefined> {
  for (const name of Object.keys(base)) if ((await hiddenName(keys, name)) === k) return name;
  return undefined;
}

/** Sync turned on with a new code (this device's data goes up first). */
export async function startSync(d: SyncDeps, code = newCode()): Promise<SyncOutcome> {
  d.kv.set(SYNC_STATE_KEY, { code, since: 0, base: {}, joining: false, at: 0 } satisfies SyncState);
  return runSync(d, 'user-sync');
}

/** Sync turned on with a code made on another device: its data comes down and is joined with this one's. */
export async function joinSync(d: SyncDeps, text: string): Promise<SyncOutcome> {
  const code = parseCode(text);
  if (!code) return { ok: false, sent: 0, got: 0, error: 'code' };
  d.kv.set(SYNC_STATE_KEY, { code, since: 0, base: {}, joining: true, at: 0 } satisfies SyncState);
  return runSync(d, 'user-sync');
}

/** Sync off on this device; `wipe`: the vault is deleted from the server too (every device stops syncing). */
export async function leaveSync(d: SyncDeps, wipe: boolean): Promise<boolean> {
  const state = loadSyncState(d.kv);
  if (state && wipe) {
    const keys = await vaultKeys(state.code);
    const res = await d.guard.request(`${DEVICE_SYNC_BASE}vault/${keys.id}`, 'user-sync', { method: 'DELETE' });
    if (!res.ok) return false;
  }
  d.kv.delete(SYNC_STATE_KEY);
  return true;
}
