// @vitest-environment node
import { DatabaseSync } from 'node:sqlite';
import { expect, it } from 'vitest';
import { NetworkGuard } from '../src/core/guard';
import { MemoryStore, Store } from '../src/core/storage';
import * as current from '../src/data/device-sync';
import { noteErased } from '../src/engines/erased';
import { parseRequest, Vault, type Sql } from '../sync/vault';

/**
 * Random histories of two to four devices on one code: records logged, settings changed, deletions, values lost by
 * the browser, pages left halfway, answers lost, a full store, clocks off by days. At the end every device holds
 * every record nobody deleted. The seed is fixed: a failure names the history to run again (SYNC_SIM_FROM).
 * SYNC_SIM_OLD: the folder of an older Future, which then runs some of the devices. It has losses of its own, so
 * there the promise is about the others: what one of them logged is on all of them.
 */
const env = (globalThis as unknown as { process: { env: Record<string, string | undefined> } }).process.env;
const RUNS = Number(env.SYNC_SIM_RUNS ?? 60);
const FROM = Number(env.SYNC_SIM_FROM ?? 1);
const OLD = env.SYNC_SIM_OLD;
const NS = 'future:s1-it.ogame.gameforge.com:42';
const [J, H, A, F, M] = ['exp.journal', 'account.history', 'orion.archive', 'fleet.settings', 'marks'].map((k) => `${NS}:${k}`) as [string, string, string, string, string];
const HOUR = 3_600_000;
type Sync = typeof current;

function random(seed: number) {
  let a = seed * 2654435761;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A browser's store: copies in and out; it can die (page left) or refuse writes (full). */
class Browser extends MemoryStore {
  steps = Infinity;
  full = false;
  private step() {
    if (this.steps-- <= 0) throw new Error('page left');
  }
  override get<T>(k: string, f: T): T {
    this.step();
    const v = super.get<unknown>(k, undefined);
    return v === undefined ? f : (structuredClone(v) as T);
  }
  override set(k: string, v: unknown) {
    this.step();
    if (this.full) throw new Error('store full');
    super.set(k, structuredClone(v));
  }
  override delete(k: string) {
    this.step();
    super.delete(k);
  }
}

async function history(seed: number, old: Sync | null, parts = false, reads = false): Promise<string[]> {
  const rnd = random(seed);
  const int = (n: number) => Math.floor(rnd() * n);
  // Its own dice, so the histories without it stay the same.
  const dice = random(seed + 7919);
  const eye = random(seed + 104729);
  let clock = Date.UTC(2026, 11, 1);
  const db = new DatabaseSync(':memory:');
  const sql: Sql = { exec: (q, ...b) => { const rows = db.prepare(q).all(...b) as Record<string, unknown>[]; return { toArray: () => rows }; } };
  const vault = new Vault(sql);
  let net: 'ok' | 'down' | 'lost' = 'ok';
  let during: (() => void) | null = null;
  const guard = new NetworkGuard(async (_url, init) => {
    if (net === 'down') throw new TypeError('NetworkError');
    const out = JSON.stringify(vault.sync(parseRequest(JSON.parse(String(init?.body)))));
    during?.();
    during = null;
    if (net === 'lost') throw new TypeError('NetworkError');
    return new Response(out);
  }, 'https://s1-it.ogame.gameforge.com', () => clock);

  const devices = Array.from({ length: 2 + int(3) }, (_, i) => {
    const raw = new Browser();
    const skew = rnd() < 0.3 ? (int(96) - 48) * HOUR : 0;
    const now = () => clock + skew;
    const api = old && i > 0 && rnd() < 0.5 ? old : current;
    return { i, raw, api, now, guard, open: '', kv: api.markWrites(raw, now), before: new Map<string, unknown>(), seen: new Set<string>() };
  });
  type Dev = (typeof devices)[number];
  /** Every record logged and still owed to all devices: `key id`. */
  const owed = new Set<string>();
  /** Those the server is known to hold. */
  const safe = new Set<string>();
  const ids = (d: Dev): string[] => {
    const a = d.raw.get<{ entries?: object; battles?: object }>(A, {});
    return [
      ...Object.keys(d.raw.get<object>(J, {})).map((k) => `J ${k}`),
      ...d.raw.get<{ day: string }[]>(H, []).map((x) => `H ${x.day}`),
      ...Object.keys(a.entries ?? {}).map((k) => `E ${k}`),
      ...Object.keys(a.battles ?? {}).map((k) => `B ${k}`),
      ...Object.keys(d.raw.get<{ players?: object }>(M, {}).players ?? {}).map((k) => `M ${k}`),
    ];
  };
  let n = 0;
  const log = (d: Dev) => {
    const id = `${seed}x${n++}`;
    const owe = (k: string) => void (d.api === current && owed.add(k));
    d.before.set(J, d.raw.get(J, null)).set(H, d.raw.get(H, null)).set(A, d.raw.get(A, null)).set(F, d.raw.get(F, null));
    const a = d.raw.get(A, { entries: {}, fuel: [] as unknown[], battles: {}, rewards: {} });
    switch (int(6)) {
      case 0: case 1:
        d.kv.set(J, { ...d.raw.get<object>(J, {}), [id]: { at: clock, kind: 'exp', res: { metal: n } } });
        return owe(`J ${id}`);
      case 2:
        d.kv.set(H, [...d.raw.get<unknown[]>(H, []), { day: `9${String(n).padStart(6, '0')}`, at: clock, points: n, rank: 1, prodDay: 1, fleet: 1 }]);
        return owe(`H 9${String(n).padStart(6, '0')}`);
      case 3:
        d.kv.set(A, { ...a, entries: { ...a.entries, [id]: { id, name: '', coords: '', status: 'running', collections: [], firstSeen: clock, lastSeen: clock, endedAt: 0, wave: 1 } } });
        return owe(`E ${id}`);
      case 4:
        d.kv.set(A, { ...a, battles: { ...a.battles, [id]: { at: clock, coords: '', entry: '', lost: {}, won: true, draw: false } } });
        return owe(`B ${id}`);
      default: {
        const m = d.raw.get<{ players?: object }>(M, {});
        d.kv.set(M, { ...m, players: { ...m.players, [id]: { c: 'red' } } });
        return owe(`M ${id}`);
      }
    }
  };
  const sync = async (d: Dev, background: boolean) => {
    const had = ids(d);
    const r = await d.api.runSync({ ...d, background, open: 's1-it.ogame.gameforge.com:42' }, background ? 'page-load' : 'user-sync');
    // Nothing marked, nothing waiting: the server has all this device has.
    const all = !d.raw.keys().some((k) => k.startsWith('future:sync.dirty:') || k.startsWith('future:sync.inbox:'));
    if (r.ok && all && !d.api.loadSyncState(d.raw)?.pending) for (const id of had) safe.add(id);
    return r;
  };
  const page = async (d: Dev) => {
    await d.api.applyInbox(d.kv, rnd() < 0.3 ? 0 : 150);
    if (d.api.syncDue(d.raw, d.now())) await sync(d, true);
  };
  /** Records only this device had and the server is not known to have cannot come back from anywhere. */
  const lose = (d: Dev, change: () => void) => {
    const had = ids(d);
    change();
    const left = new Set(ids(d));
    const others = new Set(devices.filter((o) => o !== d).flatMap(ids));
    for (const id of had) if (!left.has(id) && !safe.has(id) && !others.has(id)) owed.delete(id);
  };
  const forget = (d: Dev, prefix: string, change: () => void) => {
    // Emptied: everything this device ever showed, what its browser had lost included.
    for (const id of d.seen) if (id.startsWith(prefix)) owed.delete(id);
    change();
  };

  log(devices[0]!);
  await current.startSync({ ...devices[0]!, open: 's1-it.ogame.gameforge.com:42' }, ['s1-it.ogame.gameforge.com:42']);
  const code = current.loadSyncState(devices[0]!.raw)!.code;
  for (const d of devices.slice(1)) {
    if (rnd() < 0.5) log(d);
    await d.api.joinSync({ ...d, open: 's1-it.ogame.gameforge.com:42' }, code);
  }
  // Reports opened in the inbox: logged, then sent at once, the page left at any step of it, the network failing at times.
  const read = async (d: Dev) => {
    const some = 1 + Math.floor(eye() * 3);
    for (let i = 0; i < some; i++) log(d);
    const how = eye();
    net = how < 0.1 ? 'down' : how < 0.25 ? 'lost' : 'ok';
    if (how > 0.5) d.raw.steps = Math.floor(eye() * 90);
    const under = how > 0.4 && how < 0.5 ? current.runSync({ ...d, background: true }, 'user-sync') : null;
    const sent = [d, d].map((x) => current.syncAfterReading(x).catch(() => undefined));
    await Promise.all([...sent, under?.catch(() => undefined)]);
    d.raw.steps = Infinity;
    net = 'ok';
    current.releaseSyncLock(d.raw);
  };
  for (let step = 0; step < 24; step++) {
    clock += int(3 * HOUR);
    if (reads) await read(devices[Math.floor(eye() * devices.length)]!);
    for (const x of devices) for (const id of ids(x)) x.seen.add(id);
    const d = devices[int(devices.length)]!;
    const store = new Store(d.kv, NS);
    // A part of the sync turned off or on again on this device.
    if (parts && dice() < 0.25) {
      const part = (['journal', 'orion', 'history', 'marks', 'fleet'] as const)[Math.floor(dice() * 5)]!;
      current.choosePart(d.kv, part, current.partsOff(d.raw).has(part));
    }
    const what = rnd();
    if (what < 0.34) log(d);
    else if (what < 0.44) d.kv.set(F, { ...d.raw.get<object>(F, {}), [`f${int(3)}`]: n++ });
    else if (what < 0.62) await page(d);
    else if (what < 0.72) await sync(d, false);
    else if (what < 0.76) {
      // The answer never comes, or the network is down.
      net = rnd() < 0.5 ? 'down' : 'lost';
      await sync(d, rnd() < 0.5);
      net = 'ok';
    } else if (what < 0.81) {
      // The page is left at any point: what was written stays, the rest never happens.
      d.raw.steps = int(60);
      await page(d).catch(() => undefined);
      d.raw.steps = Infinity;
      current.releaseSyncLock(d.raw);
    } else if (what < 0.84) {
      d.raw.full = true;
      await page(d).catch(() => undefined);
      d.raw.full = false;
      current.releaseSyncLock(d.raw);
    } else if (what < 0.89) {
      // Another tab writes while the server answers.
      during = () => log(d);
      await sync(d, rnd() < 0.7);
      during = null;
    } else if (what < 0.94 && d.api === current) {
      const key = [J, H, A, M, F][int(5)]!;
      lose(d, () => {
        if (rnd() < 0.5 || !d.before.get(key)) MemoryStore.prototype.delete.call(d.raw, key);
        else if (key !== M && key !== F) MemoryStore.prototype.set.call(d.raw, key, d.before.get(key));
      });
      if (rnd() < 0.5) log(d);
    } else if (what < 0.96) {
      forget(d, 'J ', () => {
        if (d.api === current) noteErased(store, 'exp.journal', d.now());
        d.kv.set(J, {});
      });
    } else if (what < 0.98) {
      const a = d.raw.get<{ entries: Record<string, unknown> } | null>(A, null);
      const id = Object.keys(a?.entries ?? {})[0];
      if (a && id) forget(d, `E ${id}`, () => {
        if (d.api === current) noteErased(store, 'orion.archive', d.now(), [id]);
        const { [id]: _gone, ...entries } = a.entries;
        d.kv.set(A, { ...a, entries });
      });
    }
  }
  if (parts) for (const d of devices) for (const p of current.partsOff(d.raw)) current.choosePart(d.kv, p, true);
  // A quiet week: every device opens the game a few times a day.
  for (let round = 0; round < 6; round++) {
    for (const d of devices) {
      clock += 9 * HOUR;
      await d.api.applyInbox(d.kv);
      const r = await sync(d, false);
      if (!r.ok) return [`history ${seed}: device ${d.i} cannot sync (${r.error})`];
    }
  }
  const out: string[] = [];
  const who = (d: Dev) => `history ${seed}, device ${d.i} of ${devices.length}`;
  for (const d of devices.filter((x) => x.api === current)) {
    const has = new Set(ids(d));
    const missing = [...owed].filter((id) => !has.has(id));
    if (missing.length) out.push(`${who(d)}: missing ${missing.join(', ')}`);
    if (!old && ids(d).sort().join() !== ids(devices[0]!).sort().join()) out.push(`${who(d)}: other records than device 0`);
    const journal = (x: Dev) => JSON.stringify(Object.entries(x.raw.get<object>(J, {})).sort());
    if (reads && journal(d) !== journal(devices[0]!)) out.push(`${who(d)}: other journal than device 0`);
    const sorted = (x: Dev) => JSON.stringify(Object.entries(x.raw.get<object>(F, {})).sort());
    if (!old && sorted(d) !== sorted(devices[0]!)) out.push(`${who(d)}: settings ${sorted(d)} / ${sorted(devices[0]!)}`);
  }
  return out;
}

it(`${RUNS} random histories: no record is lost, every device ends alike`, async () => {
  const old = OLD ? ((await import(/* @vite-ignore */ `${OLD}/src/data/device-sync.ts`)) as Sync) : null;
  const wrong: string[] = [];
  // With the default run, the histories that found a loss while this was written.
  const seeds = [...Array.from({ length: RUNS }, (_, i) => FROM + i), ...(env.SYNC_SIM_RUNS ? [] : [149, 194, 829, 1061, 1537, 1630, 4268, 6890])];
  for (const seed of seeds) wrong.push(...(await history(seed, old)));
  expect(wrong).toEqual([]);
}, 600_000);

it(`${RUNS} random histories with parts turned off and on again: once all are on, the same promise`, async () => {
  const wrong: string[] = [];
  for (let i = 0; i < RUNS; i++) wrong.push(...(await history(FROM + i, null, true)));
  expect(wrong).toEqual([]);
}, 600_000);

it(`${RUNS} random histories with reports sent as they are read, the page left at any step: the same promise`, async () => {
  const wrong: string[] = [];
  for (let i = 0; i < RUNS; i++) wrong.push(...(await history(FROM + i, null, i % 2 === 1, true)));
  expect(wrong).toEqual([]);
}, 600_000);
