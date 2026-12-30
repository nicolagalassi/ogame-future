import { describe, expect, it } from 'vitest';
import { recordHarvest, recordRaid, raidStats, setHarvestSide, sourceTotals, type Journal } from '../src/engines/expeditions';
import { balance, balanceRes, emptyArchive, orionTotals, splitHarvests, type Archive, type Entry } from '../src/engines/orion';
import { mergeJournal } from '../src/engines/merge';

const H = 3_600_000;
const NOW = new Date(2026, 11, 20, 20, 0, 0).getTime();
const res = (metal: number) => ({ metal, crystal: metal / 2, deuterium: 0 });
const anomaly = (over: Partial<Entry> = {}): Entry => ({ id: 'A', name: 'Chaos', coords: '7:296:11', level: 5, stars: 1, mode: 'PvE', kind: 'Battaglia', spawnedAt: NOW - 10 * H, wave: 1, waves: 3, located: true, firstSeen: NOW - 9 * H, lastSeen: NOW - H, status: 'expired', endedAt: NOW - 2 * H, collections: [], ...over });
const archive = (over: Partial<Archive> = {}): Archive => ({ ...emptyArchive(), entries: { A: anomaly() }, ...over });
const harvest = (j: Journal, id: string, at: number, coords: string, metal = 1000) => recordHarvest(j, id, at, res(metal), coords).journal;

describe('debris harvested at an anomaly (issue 576)', () => {
  it('counts with Orion, not with the raids, whatever was read first', () => {
    const j = harvest(harvest({}, 'h1', NOW - 5 * H, '[7:296:11]'), 'h2', NOW - 5 * H, '1:2:3');
    // The report came before this device knew of any anomaly: a raid until it does, then Orion's.
    expect(splitHarvests(Object.values(j), emptyArchive(), NOW).orion).toEqual([]);
    const s = splitHarvests(Object.values(j), archive(), NOW);
    expect(s.orion.map((x) => [x.entry, x.e])).toEqual([['A', j.h1]]);
    expect(s.rest).toEqual([j.h2]);
    expect(raidStats(s.rest).res.metal).toBe(1000);
  });

  it('is not an anomaly\'s before it appeared, long after it went, or elsewhere', () => {
    let j: Journal = {};
    for (const [id, at, c] of [['a', NOW - 11 * H, '7:296:11'], ['b', NOW + 11 * H, '7:296:11'], ['c', NOW - 5 * H, '7:296:12']] as const) j = harvest(j, id, at, c);
    expect(splitHarvests(Object.values(j), archive(), NOW + 12 * H).orion).toEqual([]);
  });

  it('with a raid at the same coordinates the size of the fields decides, else it stays with the raids', () => {
    const at = NOW - 4 * H;
    const battle = { at: at - H, coords: '7:296:11', entry: 'A', lost: {}, won: true, draw: false };
    const known = archive({ battles: { b: { ...battle, debris: res(5000) } } });
    const raid = (metal?: number) => harvest(recordRaid({}, 'r', at - 2 * H, res(10), {}, '7:296:11', metal === undefined ? undefined : res(metal)).journal, 'h', at, '7:296:11');
    expect(splitHarvests(Object.values(raid(100)), known, NOW)).toMatchObject({ orion: [{ entry: 'A' }], unsure: [] });
    for (const [j, a] of [[raid(5000), known], [raid(), known], [raid(100), archive({ battles: { b: battle } })]] as const) {
      const s = splitHarvests(Object.values(j), a, NOW);
      expect(s.orion).toEqual([]);
      expect(s.unsure).toEqual([j.h]);
      // Moved by the player, there and back.
      const moved = setHarvestSide(j, 'h', 'orion', NOW);
      expect(splitHarvests(Object.values(moved), a, NOW)).toMatchObject({ orion: [{ entry: 'A' }], unsure: [moved.h] });
      const back = setHarvestSide(moved, 'h', 'raid', NOW + 1);
      expect(splitHarvests(Object.values(back), a, NOW)).toMatchObject({ orion: [], unsure: [back.h] });
      expect(mergeJournal(moved, back).h!.side!.to).toBe('raid');
      expect(mergeJournal(back, moved)).toEqual(mergeJournal(moved, back));
    }
  });

  it('never loses nor doubles a resource: raids and Orion together stay the same (1,000 journals)', () => {
    let seed = 5;
    const rnd = (n: number) => { seed = (Math.imul(seed, 1103515245) + 12345) >>> 0; return (seed >>> 8) % n; };
    for (let k = 0; k < 1000; k++) {
      let j: Journal = {};
      for (let i = 0; i < 12; i++) {
        const at = NOW - rnd(30) * H;
        const coords = rnd(2) ? '7:296:11' : '1:2:3';
        j = rnd(3) ? harvest(j, `m${i}`, at, coords, rnd(9000)) : recordRaid(j, `m${i}`, at, res(rnd(900)), { 204: rnd(4) }, coords, rnd(2) ? res(rnd(9000)) : undefined).journal;
        if (!rnd(5)) j = setHarvestSide(j, `m${i}`, rnd(2) ? 'orion' : 'raid', NOW);
      }
      const all = Object.values(j);
      const range: [number, number] = [0, NOW + H];
      const s = splitHarvests(all, archive(), NOW);
      expect(s.rest.length + s.orion.length).toBe(all.length);
      const orion = s.orion.map(({ e }) => { const x = orionTotals([{ kind: 'debris', at: e.at, entry: '', res: e.res }], () => null); return { at: e.at, msu: balance(x), res: balanceRes(x) }; });
      const before = sourceTotals(all, [], range);
      const after = sourceTotals(s.rest, orion, range);
      expect(after.raid.msu + after.orion.msu).toBeCloseTo(before.raid.msu, 4);
      for (const r of ['metal', 'crystal', 'deuterium'] as const) expect(after.raid.res[r] + after.orion.res[r]).toBeCloseTo(before.raid.res[r], 4);
    }
  });
});
