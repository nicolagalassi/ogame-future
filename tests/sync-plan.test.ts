import { describe, expect, it } from 'vitest';
import { SECRETS } from '../src/core/backup';
import { baseOf, DELETED, hashOf, idsOf, isSynced, loadOff, memoHashes, partOf, PARTS, plan, settle, shortName, type Base, ownCopy } from '../src/engines/sync-plan';

declare global {
  interface ImportMeta { glob(pattern: string, options: { query: '?raw'; import: 'default'; eager: true }): Record<string, string> }
}
const SOURCES = import.meta.glob('../src/**/*.ts', { query: '?raw', import: 'default', eager: true });

const NS = 'future:s1-it.ogame.gameforge.com:42:';
const JOURNAL = `${NS}exp.journal`;
const ARCHIVE = `${NS}orion.archive`;
const FLEET = `${NS}fleet.settings`;
const exp = (at: number) => ({ at, kind: 'exp', res: [at, 0, 0] });

describe('device sync: which keys travel', () => {
  it('no secret a backup leaves out ever travels, in a universe or shared', () => {
    for (const secret of SECRETS) {
      expect(isSynced(`${NS}${secret}`)).toBe(false);
      expect(isSynced(`future:${secret}`)).toBe(false);
    }
  });

  it('statistics and settings go, secrets, caches and this browser\'s own choices stay', () => {
    expect(shortName(JOURNAL)).toBe('exp.journal');
    expect(shortName('future:tour.seen')).toBe('tour.seen');
    for (const k of [JOURNAL, ARCHIVE, FLEET, `${NS}marks`, 'future:tour.seen']) expect(isSynced(k)).toBe(true);
    for (const k of [`${NS}ptre.teamKey`, `${NS}ostatsSync.token`, `${NS}account.snapshot`, `${NS}universe.players`, 'future:theme', 'future:errors', 'future:sync.state', 'other:key']) expect(isSynced(k)).toBe(false);
  });

  it('a part off keeps its keys here, news included; the rest goes', () => {
    const off = loadOff(['journal', 'fleet', 'nonsense']);
    expect([...off]).toEqual(['journal', 'fleet']);
    for (const k of [JOURNAL, `${NS}synced.new.ab12.exp.journal`, FLEET, `${NS}fleet.profiles`]) expect(isSynced(k, undefined, off)).toBe(false);
    for (const k of [ARCHIVE, `${NS}synced.new.ab12.orion.archive`, `${NS}exp.kind`, `${NS}marks`, `${NS}synced.erased`, 'future:synced.accounts']) expect(isSynced(k, undefined, off)).toBe(true);
    expect(loadOff(null).size).toBe(0);
    expect(isSynced('future:sync.off')).toBe(false);
  });

  it('every key Future keeps and syncs belongs to a part the player can turn off', () => {
    const text = Object.values(SOURCES).join('\n');
    const keys = new Set([...text.matchAll(/(?:_KEY|_VIEW) = '([a-zA-Z]+(?:\.[a-zA-Z.]+)?)'|(?:store|shared|kv)\.(?:get|set)(?:<[^(]*>)?\('([^']+)'/g)].map((m) => (m[1] ?? m[2])!));
    expect(keys.size).toBeGreaterThan(60);
    const always = [...keys].filter((k) => isSynced(`${NS}${k}`) && partOf(`${NS}${k}`) === null).sort();
    // Nothing to choose: what the sync needs, and what was shown once.
    expect(always).toEqual(['news.seen', 'synced.erased', 'tour.later', 'tour.offer', 'tour.seen', 'welcome']);
    const used = new Set([...keys, 'planetMenu.size'].map((k) => partOf(`${NS}${k}`)));
    for (const p of PARTS) expect(used).toContain(p);
  });

  it('hashes tell a change, and a missing value from any value', () => {
    expect(hashOf({ a: 1 })).toBe(hashOf({ a: 1 }));
    expect(hashOf({ a: 1 })).not.toBe(hashOf({ a: 2 }));
    expect(hashOf(null)).toBe(DELETED);
    expect(hashOf(undefined)).toBe(DELETED);
    expect(idsOf(JOURNAL, { b: 1, a: 2 })).toEqual(['a', 'b']);
    expect(idsOf(ARCHIVE, { entries: { x: {} }, fuel: [] })).toEqual(['x']);
    expect(idsOf(FLEET, { a: 1 })).toBeUndefined();
    expect(baseOf(FLEET, { a: 1 }, 3)).toEqual({ h: hashOf({ a: 1 }), rev: 3, f: { a: hashOf(1) } });
    expect(baseOf(FLEET, { o: { p: 1 } }, 3).f).toEqual({ o: hashOf({ p: 1 }), 'o\u0001p': hashOf(1) });
    expect(baseOf(`${NS}planetMenu.mode`, 'wide', 3)).toEqual({ h: hashOf('wide'), rev: 3 });
  });
});

describe('device sync: what is sent', () => {
  it('only what changed since the last sync, deletions too, against the revision last seen', () => {
    const base: Base = { [FLEET]: baseOf(FLEET, { speed: 5 }, 4), [`${NS}marks`]: baseOf(`${NS}marks`, { a: 1 }, 2) };
    const local = new Map<string, unknown>([[FLEET, { speed: 5 }], [JOURNAL, { r1: exp(1) }], [`${NS}account.snapshot`, { big: true }]]);
    expect(plan(local, base)).toEqual([
      { name: JOURNAL, value: { r1: exp(1) }, ifRev: 0 },
      { name: `${NS}marks`, value: null, ifRev: 2 },
    ]);
  });
});

describe('device sync: what comes back', () => {
  it('a key changed only on the other device is taken as it is, a deletion too', () => {
    const base = baseOf(FLEET, { speed: 5 }, 1);
    expect(settle(FLEET, { speed: 5 }, { speed: 9 }, 2, base, false)).toEqual({ write: { speed: 9 }, base: baseOf(FLEET, { speed: 9 }, 2), pending: false });
    expect(settle(FLEET, { speed: 5 }, null, 2, base, false)).toEqual({ write: null, base: { h: DELETED, rev: 2 }, pending: false, removed: { speed: 5 } });
  });

  it('a setting changed on both: this device\'s choice stays and goes up, except right after joining', () => {
    const base = baseOf(FLEET, { speed: 5 }, 1);
    expect(settle(FLEET, { speed: 7 }, { speed: 9 }, 2, base, false)).toEqual({ write: { speed: 7 }, base: baseOf(FLEET, { speed: 9 }, 2), pending: true });
    expect(settle(FLEET, { speed: 7 }, { speed: 9 }, 2, undefined, true).write).toEqual({ speed: 9 });
    // A setting that is not an object: the same, whole.
    const MODE = `${NS}planetMenu.mode`;
    expect(settle(MODE, 'wide', 'narrow', 2, baseOf(MODE, 'auto', 1), false)).toEqual({ write: undefined, base: baseOf(MODE, 'narrow', 2), pending: true });
    expect(settle(MODE, 'wide', 'narrow', 2, undefined, true).write).toBe('narrow');
    // Both made the same change: nothing to do.
    expect(settle(FLEET, { speed: 9 }, { speed: 9 }, 2, base, false)).toEqual({ write: undefined, base: baseOf(FLEET, { speed: 9 }, 2), pending: false });
  });

  it('marks added on two devices, one player marked on both: every player stays, each field from where it changed', () => {
    const MARKS = `${NS}marks`;
    const base = baseOf(MARKS, { players: { a: { c: 'red', n: 'x' } }, lastFlag: 1 }, 1);
    const mine = { players: { a: { c: 'red', n: 'farm' }, b: { c: 'blue' } }, lastFlag: 2 };
    const theirs = { players: { a: { c: 'green', n: 'x' }, d: { c: 'red' } }, lastFlag: 3 };
    expect(settle(MARKS, mine, theirs, 2, base, false).write).toEqual({ players: { a: { c: 'green', n: 'farm' }, b: { c: 'blue' }, d: { c: 'red' } }, lastFlag: 2 });
    // Joining, without a base: both lists of players; a field set differently on the two is the one already shared.
    expect(settle(MARKS, mine, theirs, 2, undefined, true).write).toEqual({ players: { a: { c: 'green', n: 'x' }, b: { c: 'blue' }, d: { c: 'red' } }, lastFlag: 3 });
  });

  it('two fields of the same settings changed on two devices: both stay', () => {
    const base = baseOf(FLEET, { speed: 5, repeat: true }, 1);
    const out = settle(FLEET, { speed: 5, repeat: false }, { speed: 4, repeat: true }, 2, base, false);
    expect(out.write).toEqual({ speed: 4, repeat: false });
    expect(out.pending).toBe(true);
    // The same field on both: this device's choice; a field removed on the other side goes, one added here stays.
    expect(settle(FLEET, { speed: 7, repeat: true, x: 1 }, { speed: 9 }, 2, base, false).write).toEqual({ speed: 7, x: 1 });
    expect(settle(FLEET, { speed: 7, repeat: true }, { speed: 9, repeat: true }, 2, base, true).write).toEqual({ speed: 9, repeat: true });
    // A base without fields: what only one side has stays, a field set on both is this device's.
    expect(settle(FLEET, { speed: 7, a: 1 }, { speed: 9, b: 2 }, 2, { h: hashOf({ speed: 5 }), rev: 1 }, false).write).toEqual({ speed: 7, a: 1, b: 2 });
  });

  it('expeditions logged on both devices are all kept, once each, and the result goes up', () => {
    const base = baseOf(JOURNAL, { r1: exp(1) }, 1);
    const s = settle(JOURNAL, { r1: exp(1), r2: exp(2) }, { r1: exp(1), r3: exp(3) }, 2, base, false);
    expect(Object.keys(s.write as object).sort()).toEqual(['r1', 'r2', 'r3']);
    expect(s.pending).toBe(true);
    expect(s.base.ids).toEqual(['r1', 'r3']);
  });

  it('a record deleted on one side since the last sync does not come back from the other', () => {
    const base = baseOf(JOURNAL, { r1: exp(1), r2: exp(2) }, 1);
    // Here r1 was deleted and r4 logged; there r3 was logged.
    const s = settle(JOURNAL, { r2: exp(2), r4: exp(4) }, { r1: exp(1), r2: exp(2), r3: exp(3) }, 2, base, false, { erased: { 'exp.journal': { r1: 5 } } });
    expect(Object.keys(s.write as object).sort()).toEqual(['r2', 'r3', 'r4']);
    // Orion's anomalies are joined the same way, inside the archive.
    const a = (ids: string[]) => ({ entries: Object.fromEntries(ids.map((id) => [id, { id, status: 'running', collections: [], lastSeen: 1, endedAt: 0, firstSeen: 1, wave: 1 }])), fuel: [], battles: {}, rewards: {} });
    const sa = settle(ARCHIVE, a(['x', 'z']), a(['x', 'y']), 2, baseOf(ARCHIVE, a(['x', 'y']), 1), false, { erased: { 'orion.archive': { y: 5 } } });
    // What is here is already right: nothing to write, only to send.
    expect(sa).toMatchObject({ write: undefined, pending: true });
  });

  it('statistics are never lost to a deletion on the other side: they go back up', () => {
    const base = baseOf(JOURNAL, { r1: exp(1) }, 1);
    expect(settle(JOURNAL, { r1: exp(1), r2: exp(2) }, null, 2, base, false)).toEqual({ write: undefined, base: { h: DELETED, rev: 2 }, pending: true });
    // Deleted here while the other device logged more: its records come back.
    expect(settle(JOURNAL, null, { r1: exp(1), r2: exp(2) }, 2, base, false).write).toEqual({ r1: exp(1), r2: exp(2) });
  });
});

describe('device sync: hashes', () => {
  it('a value is hashed once while a sync runs, and never remembered outside it', () => {
    const v: Record<string, number> = { a: 1 };
    const first = hashOf(v);
    v.a = 2;
    expect(hashOf(v)).not.toBe(first);
    memoHashes(true);
    const during = hashOf(v);
    v.a = 3;
    // Inside a sync the value is its own copy: the hash worked out once stands.
    expect(hashOf(v)).toBe(during);
    memoHashes(true);
    memoHashes(false);
    expect(hashOf(v)).toBe(during);
    memoHashes(false);
    expect(hashOf(v)).not.toBe(during);
    expect(hashOf({ a: 3 })).toBe(hashOf(v));
  });
});

describe('the sync\'s own copy', () => {
  it('is the same value with the same hash as the whole, whatever it holds, and pauses between pieces', async () => {
    const values = [{}, [], { b: 1, a: [1, null, { x: 'è "q"' }], 10: 'n', 2: undefined, gone: undefined }, [undefined, 1, [2]], { deep: { a: { b: [] } } }, 'text', 7, null];
    for (const v of values) {
      const plain = hashOf(v);
      memoHashes(true);
      let pauses = 0;
      const copy = await ownCopy<unknown>(v, async () => void pauses++);
      expect(hashOf(copy)).toBe(plain);
      memoHashes(false);
      expect(hashOf(copy)).toBe(plain);
      expect(copy).toEqual(JSON.parse(JSON.stringify(v)));
      if (v && typeof v === 'object' && Object.keys(v).length) expect(pauses).toBeGreaterThan(0);
    }
  });
});
