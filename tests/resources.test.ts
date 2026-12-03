import { describe, expect, it } from 'vitest';
import { formatUnits } from '../src/core/format';
import { applyPageResources, estimateResources, mergeNewerResources, storageAfter, storageCapacity, storageFill, totals, leftAfterSend } from '../src/engines/resources';
import { SNAPSHOT, body } from './fixtures';
import type { OwnBody } from '../src/data/account-info';

describe('formatUnits', () => {
  it('shortens with the Italian decimal mark', () => {
    expect(formatUnits(415_900, 'it')).toBe('416k');
    expect(formatUnits(38_300_000, 'it')).toBe('38,3M');
    expect(formatUnits(9_500_000_000, 'it')).toBe('9,5G');
    expect(formatUnits(839, 'it')).toBe('839');
  });

  it('moves to the next unit instead of printing 1000', () => {
    expect(formatUnits(999_960_000, 'it')).toBe('1,0G');
    expect(formatUnits(999_400_000, 'it')).toBe('999M');
    expect(formatUnits(999.6, 'it')).toBe('1,0k');
    expect(formatUnits(-999_700, 'it')).toBe('-1,0M');
  });
});

describe('estimateResources', () => {
  it('adds hourly production on planets, pro rata', () => {
    const p = body({ id: 1, type: 'planet', production: { metal: 3600, crystal: 0, deuterium: 0 } });
    expect(estimateResources(p, 60_000).metal).toBe(60);
    expect(estimateResources(p, 3_600_000).metal).toBe(3600);
  });

  it('stops at storage but never lowers an amount already above it', () => {
    const p = body({ id: 1, type: 'planet', production: { metal: 36_000, crystal: 0, deuterium: 0 },
      resources: { metal: 950, crystal: 2000, deuterium: 0 }, storage: { metal: 1000, crystal: 1000, deuterium: 0 } });
    const r = estimateResources(p, 60_000);
    expect(r.metal).toBe(1000);
    expect(r.crystal).toBe(2000);
  });

  it('moons do not produce', () => {
    const m = body({ id: 2, type: 'moon', production: { metal: 10, crystal: 0, deuterium: 0 } });
    expect(estimateResources(m, 60_000).metal).toBe(0);
  });

  it('computes storage from the storage building levels (22/23/24)', () => {
    expect(storageCapacity(0)).toBe(10_000);
    expect(storageCapacity(1)).toBe(20_000);
    expect(storageCapacity(10)).toBe(5_355_000);
    const b = body({ id: 9, type: 'planet', levels: { '22': 1, '23': 0, '24': 0 } });
    expect(storageFill(b, { metal: 10_000, crystal: 10_000, deuterium: 0 })).toEqual({ metal: 0.5, crystal: 1, deuterium: 0 });
  });

  it('storageFill is null when storage is unknown', () => {
    expect(storageFill(body({ id: 9, type: 'planet' }), { metal: 1, crystal: 1, deuterium: 1 })).toBeNull();
  });
});

describe('applyPageResources and totals', () => {
  it('overwrites the viewed body and sums planets and moons', () => {
    const snap = structuredClone(SNAPSHOT);
    expect(applyPageResources(snap, 1, { metal: 5, crystal: 6, deuterium: 7 }, 0)).toBe(true);
    const { stock, perHour } = totals(snap, 0);
    expect(stock.metal).toBe(5 + 292_600_000);
    expect(perHour.metal).toBe(10);
  });
});

describe('mergeNewerResources', () => {
  it('keeps what another tab saved later and adds what this page read', () => {
    const stored = structuredClone(SNAPSHOT);
    const mine = structuredClone(SNAPSHOT);
    const [a, b] = [stored.bodies[0]!.id, stored.bodies[1]!.id];
    applyPageResources(stored, b, { metal: 9, crystal: 9, deuterium: 9 }, 2_000); // other tab, later
    applyPageResources(mine, a, { metal: 5, crystal: 6, deuterium: 7 }, 1_000); // this page
    mine.bodies[1]!.resourcesAt = 500; // this tab's copy of b is older
    const out = mergeNewerResources(stored, mine);
    expect(out.bodies.find((x) => x.id === a)!.resources.metal).toBe(5);
    expect(out.bodies.find((x) => x.id === b)!.resources.metal).toBe(9);
  });
});

describe('after a send', () => {
  it('leaves on the body what was there minus the cargo and the deuterium burnt, never below zero', () => {
    expect(leftAfterSend({ metal: 1000, crystal: 500, deuterium: 300 }, { metal: 800, crystal: 500, deuterium: 100 }, 50)).toEqual({ metal: 200, crystal: 0, deuterium: 150 });
    expect(leftAfterSend({ metal: 10, crystal: 0, deuterium: 20 }, { metal: 0, crystal: 0, deuterium: 15 }, 30)).toEqual({ metal: 10, crystal: 0, deuterium: 0 });
  });
});

describe('storageAfter', () => {
  const at = 1_000_000;
  const planet = (partial: Partial<OwnBody> = {}): OwnBody => ({
    id: 1, type: 'planet', name: 'P', coords: '1:1:1', siblingId: null,
    production: { metal: 0, crystal: 0, deuterium: 0 },
    resources: { metal: 1_000_000, crystal: 0, deuterium: 0 },
    storage: { metal: 0, crystal: 0, deuterium: 0 },
    resourcesAt: at, levels: { 22: 10, 23: 10 }, ...partial,
  });

  it('names the lowest storage level that holds stock plus the gain', () => {
    const r = storageAfter(planet(), at, { metal: 5_000_000, crystal: 0, deuterium: 0 });
    expect(r.metal.after).toBe(6_000_000);
    expect(r.metal.cap).toBe(storageCapacity(10));
    expect(r.metal.level).toBe(10);
    expect(storageCapacity(r.metal.need! - 1)).toBeLessThan(6_000_000);
    expect(storageCapacity(r.metal.need!)).toBeGreaterThanOrEqual(6_000_000);
  });

  it('no need when the gain fits, when there is no gain, or when the capacity is unknown', () => {
    const r = storageAfter(planet(), at, { metal: 10, crystal: 0, deuterium: 9e9 });
    expect(r.metal.need).toBeNull();
    expect(r.crystal.need).toBeNull();
    // Deuterium: no level and no capacity from the game.
    expect(r.deuterium).toEqual({ after: 9e9, cap: 0, level: null, need: null });
  });

  it("carries the game's capacity bonus over the formula to the level asked", () => {
    // The game says 2× the formula (a bonus): the same gain takes a lower level.
    const plain = storageAfter(planet(), at, { metal: 20_000_000, crystal: 0, deuterium: 0 }).metal.need!;
    const boosted = storageAfter(planet({ storage: { metal: storageCapacity(10) * 2, crystal: 0, deuterium: 0 } }), at, { metal: 20_000_000, crystal: 0, deuterium: 0 }).metal;
    expect(boosted.need).toBeLessThan(plain);
    expect(storageCapacity(boosted.need!) * 2).toBeGreaterThanOrEqual(boosted.after);
  });

  it('a moon, with a capacity from the game and no level; a gain past any level finds none', () => {
    const moon = planet({ type: 'moon', levels: {}, storage: { metal: 100_000, crystal: 0, deuterium: 0 }, resources: { metal: 0, crystal: 0, deuterium: 0 } });
    // No level known: the formula as it is, from level 1 up.
    const need = storageAfter(moon, at, { metal: 200_000, crystal: 0, deuterium: 0 }).metal.need!;
    expect(storageCapacity(need)).toBeGreaterThanOrEqual(200_000);
    expect(storageCapacity(need - 1)).toBeLessThan(200_000);
    expect(storageAfter(planet(), at, { metal: 1e30, crystal: 0, deuterium: 0 }).metal.need).toBeNull();
  });
});
