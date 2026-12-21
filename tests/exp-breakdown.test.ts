import { describe, expect, it } from 'vitest';
import { breakdown, type JournalEntry } from '../src/engines/expeditions';

const res = (r: Partial<JournalEntry['res']> = {}) => ({ metal: 0, crystal: 0, deuterium: 0, darkMatter: 0, food: 0, ...r });
const e = (result: JournalEntry['result'], size: number, more: Partial<JournalEntry> = {}): JournalEntry => ({
  kind: 'expedition', at: 1, result, size, depletion: 0, res: res(), ships: {}, lost: {}, item: null, lfXp: 0, lifeform: 0, artefacts: 0, coords: '1:1:16', ...more,
});

describe('expedition breakdown by rarity', () => {
  it('counts each outcome by rarity, resources by kind, with what a find brings on average', () => {
    const b = breakdown([
      e('resource', 2, { res: res({ metal: 100 }) }),
      e('resource', 2, { res: res({ metal: 300 }) }),
      e('resource', 1, { res: res({ metal: 1000 }) }),
      e('resource', 0, { res: res({ crystal: 5000 }) }),
      e('darkmatter', 2, { res: res({ darkMatter: 700 }) }),
      // A small cargo: 2 000 metal + 2 000 crystal = 5 000 MSU.
      e('ship', 1, { ships: { 202: 1 } }),
      e('late', 2),
      e('item', 2, { item: 'Booster' }),
      e('item', 1, { item: 'Booster' }),
      e('nothing', -1),
      e('trader', -1),
      e('blackhole', -1, { lost: { 202: 1 } }),
      e('nothing', -1),
    ]);
    expect(b.outcomes.resource).toEqual({ n: [1, 1, 2], value: [0, 0, 0], unsized: 0 });
    expect(b.res.metal).toEqual({ n: [0, 1, 2], value: [0, 1000, 400], unsized: 0 });
    expect(b.res.crystal).toEqual({ n: [1, 0, 0], value: [5000, 0, 0], unsized: 0 });
    expect(b.res.deuterium.n).toEqual([0, 0, 0]);
    expect(b.outcomes.darkmatter).toEqual({ n: [0, 0, 1], value: [0, 0, 700], unsized: 0 });
    expect(b.outcomes.ship).toEqual({ n: [0, 1, 0], value: [0, 5000, 0], unsized: 0 });
    expect(b.outcomes.late?.n).toEqual([0, 0, 1]);
    expect(b.outcomes.item?.n).toEqual([0, 1, 1]);
    // «Niente», the trader and a black hole have no size: not a rarity row, only counted (issue 376).
    expect(b.outcomes.nothing).toBeUndefined();
    expect(b.plain).toEqual({ nothing: 2, trader: 1, blackhole: 1 });
    expect(b.items).toEqual([['Booster', 2]]);
    expect(b.unsized).toBe(0);
  });

  it('leaves out what is not an expedition, and counts what has no size apart', () => {
    const b = breakdown([
      e('resource', -1, { res: res({ deuterium: 50 }) }),
      e('unknown', -1, { combat: true, lost: { 202: 1 } }),
      e('unknown', -1, { debris: true, res: res({ metal: 9 }) }),
      e('artefact', 1, { kind: 'discovery', artefacts: 3 }),
      e('unknown', -1, { kind: 'raid', res: res({ metal: 9 }) }),
      e('unknown', -1, { summary: { count: 40, outcomes: { resource: 30, nothing: 10 } } }),
    ]);
    expect(b.outcomes.resource).toEqual({ n: [0, 0, 0], value: [0, 0, 0], unsized: 1 });
    expect(b.res.deuterium.unsized).toBe(1);
    expect(b.outcomes.artefact).toBeUndefined();
    expect(b.outcomes.unknown).toBeUndefined();
    // One report without a size, and 40 from imported days.
    expect(b.unsized).toBe(41);
  });
});
