/**
 * One sync vault: what the devices sharing a sync code keep in common, as the server holds it.
 *
 * The server never sees a name or a value: each key is a keyed hash of the stored key's name and each value
 * is encrypted on the device (src/data/device-sync.ts). It keeps them, with a revision per key, and answers
 * every device with what changed since its last look.
 *
 * A write goes through only when the device saw the key's last revision (ifRev): a device that has not seen
 * another's newer value cannot overwrite it. It gets that value back instead, joins it with its own and
 * sends the result on its next sync, so no record of either device is ever lost on the server.
 *
 * Runs inside a Durable Object (sync/worker.ts), one per vault, so two devices' writes never interleave.
 */

/** The part of the Durable Object's SQL storage used here (node:sqlite in the tests). */
export interface Sql {
  exec(query: string, ...bindings: (string | number | null)[]): { toArray(): Record<string, unknown>[] };
}

export interface PushItem {
  k: string;
  /** The encrypted value; null deletes the key (other devices are told). */
  v: string | null;
  /** The key's revision the device last saw (0: never). */
  ifRev: number;
}
export interface SyncRequest {
  since: number;
  items: PushItem[];
}
export interface PulledItem {
  k: string;
  v: string | null;
  rev: number;
}
export interface SyncResponse {
  /** The vault's revision: the device asks for what is newer next time. */
  rev: number;
  /** The keys written, with their new revision. */
  accepted: Record<string, number>;
  /** What changed since `since` and was not written by this request: other devices' values, and the
   *  current value of every key this request could not write. */
  items: PulledItem[];
}

/** Every key is a hash in base64url: nothing else is kept. */
const KEY = /^[A-Za-z0-9_-]{16,64}$/;
/** A value is split in rows of this many characters (a row holds at most 2 MB). */
export const CHUNK = 1_000_000;
/** One value at most (an expedition journal of years, compressed, stays far below). */
export const MAX_VALUE = 16_000_000;
/** All of a vault: a ceiling against misuse, far above any account's data. */
export const MAX_VAULT = 64_000_000;
export const MAX_ITEMS = 2000;

export class VaultError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

/** The request as sent, checked; anything else is refused before it touches the storage. */
export function parseRequest(body: unknown): SyncRequest {
  const b = body as Partial<SyncRequest> | null;
  if (!b || typeof b !== 'object' || !Number.isSafeInteger(b.since) || (b.since as number) < 0 || !Array.isArray(b.items) || b.items.length > MAX_ITEMS) throw new VaultError(400, 'bad request');
  const seen = new Set<string>();
  for (const it of b.items as unknown[]) {
    const i = it as Partial<PushItem> | null;
    if (!i || typeof i.k !== 'string' || !KEY.test(i.k) || seen.has(i.k)) throw new VaultError(400, 'bad key');
    if (i.v !== null && (typeof i.v !== 'string' || i.v.length > MAX_VALUE)) throw new VaultError(413, 'value too large');
    if (!Number.isSafeInteger(i.ifRev) || (i.ifRev as number) < 0) throw new VaultError(400, 'bad revision');
    seen.add(i.k);
  }
  return { since: b.since as number, items: (b.items as PushItem[]).map((i) => ({ k: i.k, v: i.v, ifRev: i.ifRev })) };
}

export class Vault {
  constructor(private readonly sql: Sql) {
    sql.exec('CREATE TABLE IF NOT EXISTS meta (k TEXT PRIMARY KEY, v INTEGER NOT NULL)');
    sql.exec('CREATE TABLE IF NOT EXISTS items (k TEXT PRIMARY KEY, rev INTEGER NOT NULL, size INTEGER NOT NULL, parts INTEGER NOT NULL)');
    sql.exec('CREATE INDEX IF NOT EXISTS items_rev ON items (rev)');
    sql.exec('CREATE TABLE IF NOT EXISTS chunks (k TEXT NOT NULL, i INTEGER NOT NULL, d TEXT NOT NULL, PRIMARY KEY (k, i))');
  }

  private meta(k: string): number {
    const row = this.sql.exec('SELECT v FROM meta WHERE k = ?', k).toArray()[0];
    return Number(row?.v ?? 0);
  }

  private setMeta(k: string, v: number): void {
    this.sql.exec('INSERT INTO meta (k, v) VALUES (?, ?) ON CONFLICT (k) DO UPDATE SET v = excluded.v', k, v);
  }

  /** Writes what the device may write, then gives back what it has not seen. Call inside one transaction. */
  sync(req: SyncRequest): SyncResponse {
    let rev = this.meta('rev');
    let bytes = this.meta('bytes');
    const accepted: Record<string, number> = {};
    for (const it of req.items) {
      const cur = this.sql.exec('SELECT rev, size FROM items WHERE k = ?', it.k).toArray()[0];
      // Someone wrote it since this device last looked: it gets the newer value below, not a write.
      if (Number(cur?.rev ?? 0) !== it.ifRev) continue;
      const size = it.v?.length ?? 0;
      const grown = bytes - Number(cur?.size ?? 0) + size;
      if (grown > MAX_VAULT) throw new VaultError(413, 'vault full');
      rev += 1;
      bytes = grown;
      this.sql.exec('DELETE FROM chunks WHERE k = ?', it.k);
      const parts = it.v === null ? 0 : Math.max(1, Math.ceil(it.v.length / CHUNK));
      for (let i = 0; i < parts; i++) this.sql.exec('INSERT INTO chunks (k, i, d) VALUES (?, ?, ?)', it.k, i, (it.v as string).slice(i * CHUNK, (i + 1) * CHUNK));
      this.sql.exec('INSERT INTO items (k, rev, size, parts) VALUES (?, ?, ?, ?) ON CONFLICT (k) DO UPDATE SET rev = excluded.rev, size = excluded.size, parts = excluded.parts', it.k, rev, size, parts);
      accepted[it.k] = rev;
    }
    this.setMeta('rev', rev);
    this.setMeta('bytes', bytes);
    const items: PulledItem[] = [];
    for (const row of this.sql.exec('SELECT k, rev, parts FROM items WHERE rev > ? ORDER BY rev', req.since).toArray()) {
      const k = String(row.k);
      if (Object.hasOwn(accepted, k)) continue;
      const v = Number(row.parts) === 0 ? null : this.sql.exec('SELECT d FROM chunks WHERE k = ? ORDER BY i', k).toArray().map((c) => String(c.d)).join('');
      items.push({ k, v, rev: Number(row.rev) });
    }
    return { rev, accepted, items };
  }
}
