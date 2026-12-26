import { describe, expect, it, vi } from 'vitest';
import { NetworkGuard } from '../src/core/guard';
import { MemoryStore, Store } from '../src/core/storage';
import { hydrateAccountOncePerSession, parseAccountInfo } from '../src/data/account-info';
import { itemsFromAccountInfo } from '../src/data/bonuses';

const sample = {
  planets: {
    '1': { id: 1, name: 'Yolen', galaxy: 5, system: 185, position: 2, siblingId: 2,
      production: { metal: 100, crystal: 50, deuterium: 20 }, buildings: { '1': 45 } },
  },
  moons: {
    '2': { id: 2, name: 'Luna', galaxy: 5, system: 185, position: 2, siblingId: 1, production: {} },
  },
  researches: { '122': 20 },
};

class FakeSession {
  private m = new Map<string, string>();
  getItem(k: string) { return this.m.get(k) ?? null; }
  setItem(k: string, v: string) { this.m.set(k, v); }
}

describe('parseAccountInfo', () => {
  it('maps planets and moons with coords and siblings', () => {
    const s = parseAccountInfo(sample, 0);
    expect(s.bodies).toHaveLength(2);
    expect(s.bodies[0]).toMatchObject({ type: 'planet', name: 'Yolen', coords: '5:185:2', siblingId: 2 });
    expect(s.bodies[0]?.levels['1']).toBe(45);
    expect(s.bodies[0]?.resourcesAt).toBe(0);
    expect(s.bodies[1]).toMatchObject({ type: 'moon', siblingId: 1 });
    expect(s.researches['122']).toBe(20);
  });

  it('turns missing values into 0, never NaN', () => {
    const s = parseAccountInfo({ planets: [{ id: 3, production: { metal: 'x' } }] }, 0);
    expect(s.bodies[0]?.production.metal).toBe(0);
    expect(s.bodies[0]?.coords).toBe('0:0:0');
  });

  it('survives an empty or broken response', () => {
    expect(parseAccountInfo(null, 0).bodies).toEqual([]);
  });
});

describe('the active items in accountInfo', () => {
  it('lists each once, leaves out the ended ones and reads the Orion amplifier with its end', () => {
    const buff = (itemUuid: string, name: string, effectEnd: number) => ({ itemUuid, name, effectEnd });
    const on = [buff('a', 'Potenziatore risorse Orion Epico +35%', 200), buff('b', 'Slot flotte Oro', 300), buff('c', 'Computer delle anomalie Oro (100 % – 140 %)', 50)];
    const got = itemsFromAccountInfo({ planets: { 1: { buffs: on }, 2: { buffs: on } }, moons: { 3: { buffs: [] } } }, 100_000)!;
    expect(got.uuids).toEqual(['a', 'b']);
    expect(got.orion).toEqual([{ kind: 'res', by: 0.35, until: 200_000 }]);
    // An answer that does not list them says nothing about them.
    expect(itemsFromAccountInfo(sample, 0)).toBeNull();
  });
});

describe('hydrateAccountOncePerSession', () => {
  it('reads accountInfo only once per session', async () => {
    const fetchImpl = vi.fn(async (_url: string, _init?: RequestInit) => new Response(JSON.stringify(sample)));
    const deps = {
      guard: new NetworkGuard(fetchImpl, 'https://s1-it.ogame.gameforge.com'),
      store: new Store(new MemoryStore(), 'future:test:1'),
      session: new FakeSession(),
    };
    await hydrateAccountOncePerSession(deps);
    const again = await hydrateAccountOncePerSession(deps);
    expect(fetchImpl).toHaveBeenCalledOnce();
    expect(again?.bodies).toHaveLength(2);
    expect(String(fetchImpl.mock.calls[0]?.[0])).not.toContain('cp=');
  });

  it.each([['An error has occured!\n'], [JSON.stringify({ planets: [], moons: [] })]])('keeps the stored snapshot and does not retry when the game answers %j', async (body) => {
    const fetchImpl = vi.fn(async (_url: string, _init?: RequestInit) => new Response(body));
    const store = new Store(new MemoryStore(), 'future:test:1');
    const good = parseAccountInfo(sample, 1);
    store.set('account.snapshot', good);
    const deps = { guard: new NetworkGuard(fetchImpl, 'https://s1-it.ogame.gameforge.com'), store, session: new FakeSession() };
    await expect(hydrateAccountOncePerSession(deps)).rejects.toThrow(/accountInfo/);
    expect(store.get('account.snapshot', null)).toEqual(good);
    expect(await hydrateAccountOncePerSession(deps)).toEqual(good);
    expect(fetchImpl).toHaveBeenCalledOnce();
  });
});

import { LF_BONUS_KEY, hydrateLfOncePerSession } from '../src/data/bonuses';

describe('lifeform bonuses on page load', () => {
  it.each([['An error has occured!\n'], [JSON.stringify({ data: {} })]])('keeps the stored bonus and does not retry when the game answers %j', async (body) => {
    const fetchImpl = vi.fn(async (_url: string, _init?: RequestInit) => new Response(body));
    const store = new Store(new MemoryStore(), 'future:test:1');
    store.set(LF_BONUS_KEY, { expedition: 1.21, at: 1 });
    const deps = { guard: new NetworkGuard(fetchImpl, 'https://s1-it.ogame.gameforge.com'), store, session: new FakeSession() };
    await expect(hydrateLfOncePerSession(deps)).rejects.toThrow(/speciesBonuses/);
    expect(store.get(LF_BONUS_KEY, null)).toEqual({ expedition: 1.21, at: 1 });
    expect(await hydrateLfOncePerSession(deps)).toEqual({ expedition: 1.21, at: 1 });
    expect(fetchImpl).toHaveBeenCalledOnce();
  });
});
