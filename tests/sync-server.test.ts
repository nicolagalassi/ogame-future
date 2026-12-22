// @vitest-environment node
import { DatabaseSync } from 'node:sqlite';
import { describe, expect, it } from 'vitest';
import { CHUNK, MAX_VAULT, parseRequest, Vault, VaultError, type Sql } from '../sync/vault';

/** The Durable Object's SQL storage, played by Node's own SQLite. */
function memorySql(): Sql {
  const db = new DatabaseSync(':memory:');
  // Run at once, as the Durable Object's exec does; the rows are read when asked for.
  return {
    exec: (q, ...b) => {
      const rows = db.prepare(q).all(...b) as Record<string, unknown>[];
      return { toArray: () => rows };
    },
  };
}
const K = (n: number) => `key${String(n).padStart(20, '0')}`;

describe('sync vault (server)', () => {
  it('a new key is written, another device gets it, the writer does not get its own write back', () => {
    const v = new Vault(memorySql());
    const a = v.sync({ since: 0, items: [{ k: K(1), v: 'one', ifRev: 0 }] });
    expect(a).toEqual({ rev: 1, accepted: { [K(1)]: 1 }, items: [] });
    expect(v.sync({ since: 0, items: [] })).toEqual({ rev: 1, accepted: {}, items: [{ k: K(1), v: 'one', rev: 1 }] });
    expect(v.sync({ since: 1, items: [] }).items).toEqual([]);
  });

  it('a device that did not see the newer value cannot overwrite it: it gets that value back instead', () => {
    const v = new Vault(memorySql());
    v.sync({ since: 0, items: [{ k: K(1), v: 'phone', ifRev: 0 }] });
    const pc = v.sync({ since: 0, items: [{ k: K(1), v: 'pc', ifRev: 0 }] });
    expect(pc.accepted).toEqual({});
    expect(pc.items).toEqual([{ k: K(1), v: 'phone', rev: 1 }]);
    // Joined and sent again against the revision it now knows: it goes through.
    expect(v.sync({ since: 1, items: [{ k: K(1), v: 'joined', ifRev: 1 }] }).accepted).toEqual({ [K(1)]: 2 });
  });

  it('a deletion reaches the other devices as null', () => {
    const v = new Vault(memorySql());
    v.sync({ since: 0, items: [{ k: K(1), v: 'x', ifRev: 0 }] });
    v.sync({ since: 1, items: [{ k: K(1), v: null, ifRev: 1 }] });
    expect(v.sync({ since: 1, items: [] }).items).toEqual([{ k: K(1), v: null, rev: 2 }]);
  });

  it('a value longer than one row is kept in parts and comes back whole', () => {
    const v = new Vault(memorySql());
    const big = 'a'.repeat(CHUNK) + 'b'.repeat(CHUNK) + 'c';
    v.sync({ since: 0, items: [{ k: K(1), v: big, ifRev: 0 }] });
    expect(v.sync({ since: 0, items: [] }).items[0]?.v).toBe(big);
    // Shorter again: no part of the old value is left behind.
    v.sync({ since: 1, items: [{ k: K(1), v: 'short', ifRev: 1 }] });
    expect(v.sync({ since: 0, items: [] }).items[0]?.v).toBe('short');
  });

  it('refuses what is not a sync request, and a vault grown past its ceiling', () => {
    expect(() => parseRequest({ since: -1, items: [] })).toThrow(VaultError);
    expect(() => parseRequest({ since: 0, items: [{ k: 'short', v: 'x', ifRev: 0 }] })).toThrow('bad key');
    expect(() => parseRequest({ since: 0, items: [{ k: K(1), v: 1, ifRev: 0 }] })).toThrow('value too large');
    expect(() => parseRequest({ since: 0, items: [{ k: K(1), v: 'x', ifRev: 0 }, { k: K(1), v: 'y', ifRev: 0 }] })).toThrow('bad key');
    expect(parseRequest({ since: 3, items: [{ k: K(1), v: null, ifRev: 2, extra: 1 }] })).toEqual({ since: 3, items: [{ k: K(1), v: null, ifRev: 2 }] });
    const v = new Vault(memorySql());
    const half = 'z'.repeat(MAX_VAULT / 2);
    v.sync({ since: 0, items: [{ k: K(1), v: half, ifRev: 0 }, { k: K(2), v: half, ifRev: 0 }] });
    expect(() => v.sync({ since: 0, items: [{ k: K(3), v: 'one more', ifRev: 0 }] })).toThrow('vault full');
  });
});
