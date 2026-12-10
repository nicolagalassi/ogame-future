import { describe, expect, it } from 'vitest';
import { dayTotals, raidRes, raidShare, raidStats, raidTargets, recordHarvest, recordRaid, recordSuffered, setRaidShare, sourceTotals, type Journal } from '../src/engines/expeditions';
import { mergeJournal } from '../src/engines/merge';

const AT = 1_793_891_482_000;
const loot = (metal: number) => ({ metal, crystal: 0, deuterium: 0 });

describe('raids suffered and shares of shared raids', () => {
  it('keeps a raid suffered only when it cost something, with what was taken as negative amounts', () => {
    let j: Journal = {};
    j = recordSuffered(j, 's1', AT, { metal: -300_000, crystal: 5, deuterium: 0 }, { 401: 30 }, '1:2:3').journal;
    expect(j.s1).toMatchObject({ kind: 'raid', suffered: true, res: { metal: -300_000, crystal: 0 }, lost: { 401: 30 } });
    expect(recordSuffered(j, 's1', AT, loot(-1), {}, null).added).toBe(0);
    expect(recordSuffered(j, 's2', AT, loot(0), {}, null).added).toBe(0);
    expect(recordSuffered(j, 's3', AT, loot(0), { 204: 1 }, null).added).toBe(1);
  });

  it("counts the player's share of the loot and the debris, never of a raid suffered", () => {
    let j: Journal = {};
    j = recordRaid(j, 'r1', AT, loot(400_000), { 204: 10 }, '1:1:1').journal;
    j = recordHarvest(j, 'h1', AT, loot(100_000), '1:1:1').journal;
    j = recordSuffered(j, 's1', AT, loot(-50_000), {}, '1:9:9').journal;
    expect(setRaidShare(j, 'nope', 50, AT)).toBe(j);
    expect(setRaidShare(j, 's1', 50, AT)).toBe(j);
    expect(setRaidShare(j, 'r1', Number.NaN, AT)).toBe(j);
    expect(setRaidShare({ e: { ...j.r1!, kind: 'expedition' } }, 'e', 50, AT).e!.share).toBeUndefined();
    j = setRaidShare(j, 'r1', 24.6, AT);
    j = setRaidShare(j, 'h1', -5, AT);
    expect(j.r1!.share).toEqual({ pct: 25, at: AT });
    expect(raidShare(j.h1!)).toBe(0);
    expect(raidShare({ ...j.r1!, share: { pct: 300, at: AT } })).toBe(1);
    expect(raidShare({ ...j.s1!, share: { pct: 10, at: AT } })).toBe(1);
    expect(raidRes(j.r1!)).toEqual(loot(100_000));
    const s = raidStats(Object.values(j));
    expect(s).toMatchObject({ count: 1, suffered: 1, res: { metal: 100_000 }, debris: { metal: 0 }, taken: { metal: 50_000 }, sufferedLost: 0 });
    expect(s.netMsu).toBe(100_000 - 50_000 - s.lostValue.metal - s.lostValue.crystal * 1.5 - s.lostValue.deuterium * 3);
    // Targets: the player's part of each raid; a raid suffered is no target.
    expect(raidTargets(Object.values(j))).toEqual([{ coords: '1:1:1', count: 1, msu: 100_000 }]);
    // The day's total and the dock: what was taken comes off the raids' net.
    const range: [number, number] = [AT - 1, AT + 1];
    expect(sourceTotals(Object.values(j), [], range).raid.msu).toBe(s.netMsu);
    expect(sourceTotals(Object.values(j), [], range).raid.res.metal).toBe(100_000 - 50_000 - s.lostValue.metal);
    expect(dayTotals(Object.values(j), [], range).sum.raid).toBe(s.netMsu);
  });

  it('the units lost in raids suffered are kept apart, for the average of the own raids', () => {
    const j = recordSuffered({}, 's', AT, loot(0), { 204: 2 }, null).journal;
    expect(raidStats(Object.values(j)).sufferedLost).toBe(2 * (3000 + 1000 * 1.5));
  });

  it('two devices: the later share of a raid wins', () => {
    const base = recordRaid({}, 'r', AT, loot(1_000), {}, '1:1:1').journal;
    const early = setRaidShare(base, 'r', 30, 1);
    const late = setRaidShare(base, 'r', 60, 2);
    expect(mergeJournal(early, late).r!.share).toEqual({ pct: 60, at: 2 });
    expect(mergeJournal(late, early).r!.share).toEqual({ pct: 60, at: 2 });
    expect(mergeJournal(base, late).r!.share).toEqual({ pct: 60, at: 2 });
    expect(mergeJournal(late, base).r!.share).toEqual({ pct: 60, at: 2 });
    // A share without a time is not trusted.
    expect(mergeJournal(base, { r: { ...base.r!, share: { pct: 5 } as never } }).r!.share).toBeUndefined();
  });
});
