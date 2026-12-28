/**
 * The device sync in an empty page of a real browser (scripts/sync-bench.mjs), against a local copy of the sync
 * server. Never part of Future: how long a report just read takes to reach the server, and what a page closed at
 * once leaves behind, can only be measured with a browser's own network, encryption and closing.
 */
import { NetworkGuard, DEVICE_SYNC_BASE } from '../src/core/guard';
import type { KeyValueStore } from '../src/core/storage';
import { applyInbox, joinSync, loadSyncState, markWrites, runSync, startSync, syncAfterReading, syncDue } from '../src/data/device-sync';

const ACCOUNT = 's808-en.ogame.gameforge.com:42';
const J = `future:${ACCOUNT}:exp.journal`;
/** Kept as text, as the userscript manager keeps it: every read and write of the journal pays for its size. */
const raw: KeyValueStore = {
  get: <T>(k: string, f: T) => { const v = localStorage.getItem(k); return v === null ? f : (JSON.parse(v) as T); },
  set: (k, v) => localStorage.setItem(k, JSON.stringify(v)),
  delete: (k) => localStorage.removeItem(k),
  keys: () => Object.keys(localStorage),
};
const entry = (i: number) => ({ at: Date.now() - i * 20 * 60_000, kind: 'exp', out: 'res', res: { metal: 1_000_000 + i * 7919, crystal: 0, deuterium: 0 }, coords: `[1:${i % 499}:16]`, ships: {} });

export function open(server: string) {
  const kv = markWrites(raw);
  const guard = new NetworkGuard((url, init) => fetch(url.replace(DEVICE_SYNC_BASE, server), init), location.origin);
  const d = { guard, kv, open: ACCOUNT };
  return {
    /** An account with `n` reports, synced; gives the code. */
    async fill(n: number) {
      kv.set(J, Object.fromEntries(Array.from({ length: n }, (_, i) => [`r${i}`, entry(i)])));
      await startSync(d, [ACCOUNT]);
      for (let i = 0; i < 40; i++) await runSync(d, 'user-sync');
      return loadSyncState(kv)!.code;
    },
    join: (code: string) => joinSync(d, code),
    /** A page load: what came in is joined, and the sync goes when due. */
    async load() {
      await applyInbox(kv);
      if (!syncDue(kv, Date.now())) return 'not due';
      return (await runSync({ ...d, background: true }, 'user-sync')).ok;
    },
    now: () => runSync(d, 'user-sync'),
    /** Reports read in the inbox: logged as the messages module does, then on their way (`send`), as 1.55.0 did not. */
    read(ids: string[], send = true) {
      kv.set(J, { ...kv.get<object>(J, {}), ...Object.fromEntries(ids.map((id) => [id, entry(0)])) });
      const t = performance.now();
      return send ? syncAfterReading(d).then((r) => ({ ...r, took: performance.now() - t })) : null;
    },
    ids: () => Object.keys(kv.get<object>(J, {})),
    due: () => syncDue(kv, Date.now()),
    log: guard.log,
  };
}
