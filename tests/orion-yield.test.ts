import { describe, expect, it } from 'vitest';
import { gradeModel, LEARN_GRADE, typeM, type Offers } from '../src/data/orion-rarity';
import { emptyArchive, paidRates, waveBonus, type Mults, noRewards, realValue, restValue, SHIP_RATE } from '../src/engines/orion';
import { BASE_YIELD, expectedUnits, followBonuses, knownSince, LAB_RES, labBonus, yieldParts, learnYields, mergeUnits, toToday, unitStory, type PureCard, type Units } from '../src/engines/orion-yield';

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

describe('a mission half done, resources and ships (a real «Missione Caos», 26 December 2026)', () => {
  const possible = { ...noRewards(), metal: 706_966_700, crystal: 311_065_345, deuterium: 80_122_890, other: ['5.520 – 53.934'] };
  const cost = 43_639_920;
  const budget = 25 * 2.2032 * waveBonus(10) * cost;
  // +35% on the resources only: 0.75 × 1.45 / 1.8.
  const rate = (SHIP_RATE * 1.45) / 1.8;
  const two = { msu: 565_000_000, cost: 8_727_984, res: 565_000_000 };
  const x = (parts: { msu: number; cost: number; res: number }[]) => realValue(parts, cost, 10, (c, r) => restValue(possible, budget, rate, cost, c, r))!.whole / cost;
  it('does not take two waves of resources for ten: the ships still to come pay less', () => {
    expect(two.msu / two.cost).toBeCloseTo(64.7, 1);
    expect(x([two])).toBeCloseTo(52, 0);
    // The offer, before any wave, says the same.
    expect(restValue(possible, budget, rate, cost, cost, 0)! / cost).toBeCloseTo(x([two]), 1);
  });
  it('falls back on the waves done when the ships cannot be valued, and stays exact on resources alone', () => {
    expect(realValue([two], cost, 10, (c, r) => restValue(possible, null, rate, cost, c, r))!.whole / cost).toBeCloseTo(64.7, 1);
    expect(restValue({ ...possible, other: [] }, null, rate, cost, cost - two.cost, two.res)).toBeCloseTo(706_966_700 + 311_065_345 * 1.5 + 80_122_890 * 3 - 565_000_000, 0);
  });
});

describe('the bonuses read from the game (a real account, 26 December 2026)', () => {
  const planets = Array.from({ length: 15 }, () => ({ levels: { 4001: 15, 4003: 15, 4004: 15, 4006: 15 } }));
  it('adds the control centre up as the game does, and says when it does not know', () => {
    expect(labBonus(planets, LAB_RES)).toBeCloseTo(0.45, 9);
    expect(labBonus([{ levels: { 1: 40 } }], LAB_RES)).toBeNull();
  });
  it('makes the unit the scanner showed: General, no lifeform booster, 45% + 35%', () => {
    const e = expectedUnits(true, 0, 0.8);
    expect(e.pve).toBeCloseTo(0.8261999716, 6);
    expect(e.pvp! * 13).toBeCloseTo(28.6416, 3);
    expect(yieldParts(e.pvp, 'PvP', true, 0, 0.35, 0.45)).toMatchObject({ modeX: 4, item: 0.35, lab: 0.45, bonus: expect.closeTo(0.8, 6) });
    expect(BASE_YIELD).toBe(0.306);
  });
  it('is as old as its oldest reading: a booster left from days before does not override what the scanner showed', () => {
    expect(knownSince([5, 100, 90], [null, 500], 200)).toBe(5);
    expect(followBonuses({}, {}, { pve: [[50, 0.8262]] }, { pve: 0.9037 }, 5)).toBeNull();
    // An amplifier that ended meanwhile is a change by itself.
    expect(knownSince([5, 100, 90], [150], 200)).toBe(150);
  });
  it('follows a change at once, and lets what was seen after it win', () => {
    const e = expectedUnits(true, 0, 0.8);
    const units: Units = { pvp: [[10, 2.538]] };
    const r = followBonuses({ 'Consegna: Metallo|pvp': 33, 'Foo|pvp': 33, 'Consegna: Metallo|pve': 9 }, units, { ...units, pve: [[10, 0.8262]] }, e, 20)!;
    expect(r.units.pvp!.at(-1)).toEqual([20, e.pvp]);
    expect(r.mults['Consegna: Metallo|pvp']).toBeCloseTo(28.6416, 3);
    expect(r.mults['Foo|pvp']).toBeCloseTo((33 * e.pvp!) / 2.538, 6);
    // PvE agreed already: untouched.
    expect(r.mults['Consegna: Metallo|pve']).toBe(9);
    expect(r.units.pve).toBeUndefined();
    expect(followBonuses(r.mults, r.units, { ...r.units, pve: [[10, 0.8262]] }, e, 20)).toBeNull();
    // Seen after the change: the game is right, not the sum.
    expect(followBonuses({}, {}, { pvp: [[30, 2.9]], pve: [[30, 1]] }, e, 20)).toBeNull();
  });
});
