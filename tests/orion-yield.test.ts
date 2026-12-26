import { describe, expect, it } from 'vitest';
import { gradeModel, LEARN_GRADE, typeM, type Offers } from '../src/data/orion-rarity';
import { emptyArchive, paidRates, waveBonus, type Mults } from '../src/engines/orion';
import { learnYields, mergeUnits, toToday, unitStory, type PureCard, type Units } from '../src/engines/orion-yield';

const rw = (metal: number, other: string[] = []) => ({ metal, crystal: 0, deuterium: 0, lithium: 0, other });
const card = (name: string, k: number, waves = 1, mode = 'PvP'): PureCard => ({ name, mode, waves, cost: 1_000_000, rewards: rw(k * 1_000_000 * waveBonus(waves)) });

describe('what the anomalies pay today', () => {
  it('one offer carries every type to today, those not on screen too', () => {
    const old: Mults = { 'Consegna: Metallo|pvp': 26.319, 'Incontro alieno|pvp': 36.442, 'Incontro alieno|pve': 13.1 };
    const r = learnYields(old, { pvp: [[1, 26.319 / 13]] }, [card('Consegna: Metallo', 32.98, 5)], 2)!;
    expect(r.mults['Incontro alieno|pvp']).toBeCloseTo((32.98 / 13) * 18, 6);
    expect(r.mults['Incontro alieno|pve']).toBe(13.1);
    expect(r.units.pvp).toHaveLength(2);
    expect(learnYields(r.mults, r.units, [card('Consegna: Metallo', 32.98, 5)], 3)).toBeNull();
    // Confirmed later, the last point moves on; it does not pile up.
    const again = learnYields(r.mults, r.units, [card('Consegna: Metallo', 32.98, 5)], 4_000_000)!;
    const more = learnYields(again.mults, again.units, [card('Consegna: Metallo', 32.98, 5)], 9_000_000)!;
    expect(more.units.pvp!.map((p) => p[0])).toEqual([1, 2, 9_000_000]);
  });

  it('an absurd figure already stored is put right, and a misread card teaches nothing', () => {
    const r = learnYields({ 'Incontro alieno piccolo|pvp': 119.83 }, {}, [card('Risorsa: Metallo', 26.319), card('Consegna: Deuterio', 26.319), card('Incontro alieno piccolo', 119.83), card('Mai sentito', 400)], 1)!;
    expect(r.mults['Incontro alieno piccolo|pvp']).toBeCloseTo((26.319 / 13) * 12, 6);
    expect(r.mults['Mai sentito|pvp']).toBeUndefined();
  });

  it('works with names in a language not listed: the types keep their proportions', () => {
    const a = learnYields({}, {}, [card('Foo', 26), card('Bar', 36)], 1)!;
    const b = learnYields(a.mults, a.units, [card('Foo', 32.5)], 2)!;
    expect(b.mults['Bar|pvp']).toBeCloseTo(45, 6);
  });

  it('a claim of before a bonus counts for what it would pay today', () => {
    const c = (at: number, metal: number, ships?: Record<string, number>) => ({ at, wave: 1, waves: 1, cost: 1_000_000, ...rw(metal), ...(ships ? { ships } : {}) });
    const e = (id: string, name: string, col: ReturnType<typeof c>) => ({ id, name, coords: `1:1:${id}`, level: 600, stars: 1, mode: 'PvP', kind: '', spawnedAt: 0, wave: 1, waves: 1, firstSeen: col.at, lastSeen: col.at, status: 'collected' as const, endedAt: col.at, collections: [col], located: true });
    const archive = { ...emptyArchive(), entries: { 1: e('1', 'Incontro alieno', c(1_000, 36_442_000)), 2: e('2', 'Missione Caos', c(2_000, 40_000_000, { 204: 1 })), 3: e('3', 'Incontro alieno', c(9_000, 45_670_000)) } } as unknown as ReturnType<typeof emptyArchive>;
    const story = unitStory({}, archive, 10_000);
    expect(story.pvp).toHaveLength(2);
    expect(toToday(story, 'PvP', 2_000)).toBeCloseTo(45.67 / 36.442, 6);
    const was = paidRates(archive, 10_000)['Missione Caos|pvp']!.k;
    expect(paidRates(archive, 10_000, (m, at) => toToday(story, m, at))['Missione Caos|pvp']!.k).toBeCloseTo((was * 45.67) / 36.442, 6);
  });

  it('grades compare like with like after a bonus', () => {
    const offers: Offers = Object.fromEntries(Array.from({ length: LEARN_GRADE }, (_, i) => [`o${i}`, ['A', 1, 20 + i / 10]]));
    // The poorest offer of yesterday, 25% up, is still among the poorest today.
    expect(gradeModel(offers).of(25)!.better).toBeLessThan(0.6);
    expect(gradeModel(offers, () => 1.25).of(25)!.grade).toBe('C');
  });

  it('two devices make one story, and an unknown day changes nothing', () => {
    const a: Units = { pvp: [[1, 2], [3, 2.5]] };
    expect(mergeUnits(a, { pvp: [[2, 2.2]], pve: [[1, 0.7]] })).toEqual({ pvp: [[1, 2], [2, 2.2], [3, 2.5]], pve: [[1, 0.7]] });
    expect(toToday({}, 'PvP', 5)).toBe(1);
    expect(typeM('Missione Caos')).toBe(25);
    expect(typeM('Squadrone di caccia')).toBeUndefined();
  });
});
