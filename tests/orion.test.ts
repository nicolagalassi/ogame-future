import { describe, expect, it } from 'vitest';
import {
  fleetCapacity, shipsFor,
  budgetOf, iasProduction, maxRatio, MAX_WAVES, paidRates, trustedMults, waveBonus, type Mults,
  balance, collectedOnly, emptyArchive, importLegacy, launchPlan, noRewards, noteBattle, noteFuel, orionEvents, orionTotals, otherSummary, poolAt, profit, projectMission, scansPossible, fromWaves, settle, shipMatcher, syncArchive, syncLedger, dueList,
  type Archive, type LedgerRecord, type Lithium, type PendingMap, type Rewards,
} from '../src/engines/orion';
import { learnYields } from '../src/engines/orion-yield';
import { durationHours, parseGameDate, readCollectDialog, readMissionCard, readScanCard, readWaveFleet } from '../src/data/orion';
import { prefillLink, waveSimPrefill } from '../src/engines/sim-links';

const H = 3_600_000;
const NOW = new Date(2026, 10, 14, 12, 0, 0).getTime();
const rec = (coords: string, cost: number, endH: number, lithium = 0): LedgerRecord => ({ coords, name: coords, cost, lithium, endAt: NOW + endH * H, source: 'mission', at: NOW });
const rw = (r: Partial<Rewards>): Rewards => ({ ...noRewards(), ...r });

describe('orion profitability', () => {
  it('ranks by MSU per lithium («×6»); free ones first', () => {
    const p = profit(1_000_000, rw({ metal: 3_000_000, crystal: 2_000_000 }), 100_000);
    expect(p.msu).toBe(6_000_000);
    expect(p.index).toBe(6);
    expect(p.hours).toBe(10);
    const free = profit(1_000, rw({ metal: 10, lithium: 2_000 }), 100);
    expect(free.free).toBe(true);
    expect(free.index).toBeGreaterThan(p.index);
    expect(profit(0, rw({ metal: 5 }), 100).index).toBe(-1);
    // Without the production the same figure; only the hours are unknown.
    expect(profit(1_000_000, rw({ metal: 3_000_000 }), 0)).toMatchObject({ index: 3, hours: 0 });
  });
});

describe('orion lithium timeline', () => {
  const l = (o: Partial<Lithium> = {}): Lithium => ({ now: 1_000, perHour: 100, stopsIn: Infinity, cap: Infinity, ...o });

  it('adds production, pays each anomaly at its end, stops with the conversion and at full storage', () => {
    const due = dueList([rec('1:1:1', 500, 2, 100)], NOW);
    expect(poolAt(l(), due, 1)).toBe(1_100);
    expect(poolAt(l(), due, 3)).toBe(1_000 + 300 - 400);
    expect(poolAt(l({ stopsIn: 1 }), due, 3)).toBe(1_100 - 400);
    expect(poolAt(l({ cap: 1_150 }), [], 10)).toBe(1_150);
    // Over the storage (a reward), production stays off until it falls below.
    expect(poolAt(l({ now: 2_000, cap: 1_150 }), [], 5)).toBe(2_000);
  });

  it('keeps back what the anomalies under way need, and finds the earliest launch that covers every wave', () => {
    const records = [rec('2:2:2', 1_500, 4)];
    const plan = launchPlan({ cost: 1_000, lithium: 0, msu: 10_000 }, 2, 4, l(), records, '9:9:9', NOW)!;
    // At 2h: 1200 in the bar, but at 4h the other one takes 1500 of 1400: 1400 − 1500 = −100 free.
    expect(plan.free).toBe(-100);
    expect(plan.covered).toBe(0);
    expect(plan.wait).not.toBeNull();
    const later = launchPlan({ cost: 1_000, lithium: 0, msu: 10_000 }, 2 + plan.wait!, 4, l(), records, '9:9:9', NOW)!;
    expect(later.covered).toBe(4);
    // Its own coordinates are not held back for itself.
    expect(launchPlan({ cost: 1_000, lithium: 0, msu: 10_000 }, 2, 4, l(), records, '2:2:2', NOW)!.covered).toBe(4);
    // The conversion stops first: never.
    expect(launchPlan({ cost: 5_000, lithium: 0, msu: 1 }, 1, 1, l({ stopsIn: 1 }), [], '', NOW)!.wait).toBeNull();
  });

  it('plans without production too (the bar only goes down), and reads the mission details for the real total', () => {
    const idle = l({ perHour: 0 });
    expect(launchPlan({ cost: 500, lithium: 0, msu: 1 }, 2, 2, idle, [], '', NOW)).toMatchObject({ free: 1_000, covered: 2, wait: 0 });
    expect(launchPlan({ cost: 2_000, lithium: 0, msu: 1 }, 2, 2, idle, [], '', NOW)!.wait).toBeNull();
    const ledger = syncLedger({ '5:5:5': { ...rec('5:5:5', 10, 1), source: 'scanner', msu: 99 } }, [{ coords: '5:5:5', name: 'X', cost: 0, lithium: 0, incoming: 1, total: 6, seconds: 60, totalCost: 2_826_000, possible: rw({ metal: 18_520_704 }) }], NOW);
    expect(ledger['5:5:5']).toMatchObject({ cost: 2_826_000, partial: false, msu: 18_520_704 });
  });

  it('counts the scans the bar can pay without starving the anomalies under way', () => {
    expect(scansPossible(l(), [], 300, NOW)).toEqual({ cost: 300, free: 1_000, count: 3 });
    expect(scansPossible(l(), [rec('1:1:1', 1_000, 1)], 300, NOW)!.count).toBe(0);
    expect(scansPossible(l(), [rec('1:1:1', 1_000, 1)], 300, NOW)!.free).toBe(100);
  });

  it('projects a mission onto its last wave; the largest figure ever seen wins', () => {
    expect(projectMission({ cost: 2_567_018, lithium: 0 }, { incoming: 2, total: 7 }, 3600, undefined, NOW)).toEqual({ cost: 17_969_126, lithium: 0, partial: false, endAt: NOW + H });
    expect(projectMission({ cost: 100, lithium: 0 }, { incoming: 1, total: 7 }, 0, undefined, NOW).partial).toBe(true);
    expect(projectMission({ cost: 100, lithium: 0 }, { incoming: 1, total: 7 }, 0, rec('1:1:1', 700, 5), NOW).cost).toBe(700);
    const ledger = syncLedger({ a: { ...rec('3:3:3', 1, 1), source: 'scanner' }, b: rec('4:4:4', 1, 1) }, [{ coords: '5:5:5', name: 'X', cost: 10, lithium: 0, incoming: 2, total: 2, seconds: 60 }], NOW);
    expect(Object.keys(ledger).sort()).toEqual(['5:5:5', 'a']);
  });
});

describe('orion archive', () => {
  const seen = (id: string, coords = '1:1:1') => ({ id, name: 'Chaos', coords, level: 300, stars: 2, mode: 'PvE', kind: 'Battaglia', spawnedAt: NOW - H, wave: 1, waves: 3 });

  it('writes the anomalies listed and closes the ones gone', () => {
    let a = syncArchive(emptyArchive(), [seen('A'), seen('B', '2:2:2')], NOW);
    expect(a.entries.A).toMatchObject({ status: 'running', located: true, level: 300, wave: 1 });
    a = syncArchive(a, [{ ...seen('A'), level: 0, wave: 0 }], NOW + 1);
    expect(a.entries.A!.level).toBe(300);
    expect(a.entries.A!.wave).toBe(1);
    expect(a.entries.B).toMatchObject({ status: 'expired', endedAt: NOW + 1 });
  });

  it('counts only what really left the card', () => {
    const r = collectedOnly(rw({ metal: 100, crystal: 50, other: ['Caccia leggero 120', 'Esperienza 10'] }), rw({ metal: 100, crystal: 50, other: ['Caccia leggero 120', 'Esperienza 10'] }), rw({ metal: 40, crystal: 0, other: ['Caccia leggero 20'] }));
    expect(r).toMatchObject({ metal: 60, crystal: 50 });
    expect(r.other).toEqual(['Caccia leggero 100', 'Esperienza 10']);
  });

  it('settles a collect once the card cost went down, or the card stayed gone', () => {
    const archive: Archive = syncArchive(emptyArchive(), [seen('A')], NOW);
    const pending: PendingMap = { A: { at: NOW, via: 'dialog', cost: 500, rewards: rw({ metal: 1_000 }), before: rw({ metal: 1_000 }), cardCost: 500, cardValue: 1_000, wave: 2, waves: 2 } };
    // A wave arrived meanwhile (cost up): not a payout.
    let s = settle(pending, archive, new Map([['A', { cost: 800, value: 1_500, rewards: rw({ metal: 1_500 }) }]]), () => false, NOW + 1_000);
    expect(s.pending.A).toBeDefined();
    expect(s.archive.entries.A!.collections).toHaveLength(0);
    s = settle(pending, archive, new Map([['A', { cost: 0, value: 0, rewards: rw({}) }]]), () => false, NOW + 1_000);
    expect(s.archive.entries.A!.collections[0]).toMatchObject({ cost: 500, metal: 1_000, wave: 2 });
    // Gone: noted, then counted once it stayed gone.
    s = settle(pending, archive, new Map(), () => false, NOW + 1_000);
    expect(s.pending.A!.goneSince).toBe(NOW + 1_000);
    s = settle(s.pending, archive, new Map(), () => false, NOW + 5_000);
    expect(s.archive.entries.A!.collections).toHaveLength(1);
    // The card button with a dialog after it: Accept will be the collection.
    expect(settle({ A: { ...pending.A!, via: 'card' } }, archive, new Map(), () => true, NOW).pending).toEqual({});
  });

  it('writes a combat collection as it came, with no roll; a roll saved by an older version is not counted', () => {
    const archive: Archive = syncArchive(emptyArchive(), [seen('A')], NOW);
    const pending: PendingMap = { A: { at: NOW, via: 'dialog', cost: 500, rewards: rw({ metal: 375 }), before: rw({ metal: 375 }), cardCost: 500, cardValue: 375, wave: 2, waves: 2 } };
    const c = settle(pending, archive, new Map([['A', { cost: 0, value: 0, rewards: rw({}) }]]), () => false, NOW + 1_000).archive.entries.A!.collections[0]!;
    expect(c).toMatchObject({ cost: 500, metal: 375 });
    expect(c).not.toHaveProperty('roll');
    const old = { at: NOW, wave: 1, waves: 1, cost: 10, lithium: 0, metal: 375, crystal: 0, deuterium: 0, other: [], roll: 'low' };
    const a: Archive = { ...archive, entries: { A: { ...archive.entries.A!, collections: [old] } } };
    const t = orionTotals(orionEvents(a, new Set(), NOW), shipMatcher([]));
    expect(t.collections).toBe(1);
    expect(t).not.toHaveProperty('lowRolls');
    expect(t).not.toHaveProperty('rolled');
  });

  it('notes fuel to anomalies and battles at them, sums a period', () => {
    let a: Archive = syncArchive(emptyArchive(), [seen('A', '5:100:8')], NOW);
    expect(noteFuel(a, { at: NOW, coords: '1:1:1', type: 1, mission: 3, deut: 100 })).toBeNull();
    a = noteFuel(a, { at: NOW, coords: '5:100:8', type: 1, mission: 3, deut: 1_000 })!;
    a = noteFuel(a, { at: NOW, coords: '6:6:6', type: 4, mission: 14, deut: 500 })!;
    expect(a.fuel).toHaveLength(2);
    expect(noteBattle(a, { id: 'm1', at: NOW, coords: '1:2:3', targetType: 'planet', lost: { 204: 1 }, won: false, draw: false }, NOW)).toBeNull();
    a = noteBattle(a, { id: 'm2', at: NOW, coords: '5:100:8', targetType: 'anomaly', targetId: 'A', lost: { 204: 10 }, won: true, draw: false }, NOW)!;
    expect(noteBattle(a, { id: 'm2', at: NOW, coords: '5:100:8', lost: {}, won: true, draw: false }, NOW)).toBeNull();
    a = { ...a, entries: { ...a.entries, A: { ...a.entries.A!, collections: [{ at: NOW, wave: 1, waves: 1, cost: 10, lithium: 2, metal: 1_000, crystal: 0, deuterium: 0, other: ['Caccia leggero 2', 'Esperienza 5', 'Esperienza 7'] }] } } };
    const shipOf = shipMatcher([[204, 'Caccia leggero'], [215, 'Incrociatore da battaglia'], [206, 'Incrociatore']]);
    expect(shipOf('Incrociatore da battaglia 3')).toEqual({ id: 215, n: 3 });
    // A flight to the player's own planet without the anomaly mission is not anomaly fuel.
    const t = orionTotals(orionEvents(a, new Set(['6:6:6']), NOW), shipOf);
    expect(t).toMatchObject({ collections: 1, paid: 10, back: 2, gain: 1_000, gotN: 2, gotMsu: 2 * 4_500, fuel: 1_500, battles: 1, lostN: 10, lostMsu: 45_000 });
    expect(balance(t)).toBe(1_000 + 9_000 - 45_000 - 4_500);
    expect(otherSummary(t.other, 'it')).toBe('Esperienza 12');
    expect(orionTotals(orionEvents(a, new Set(['5:100:8']), NOW), shipOf).fuel).toBe(500);
  });

  it('imports the Orion Calculator data once, what Future has wins', () => {
    const cur = { archive: syncArchive(emptyArchive(), [seen('A')], NOW), ledger: {}, ignored: {} };
    const out = importLegacy(cur, {
      archive: { entries: { A: { name: 'old' }, B: { name: 'Beta', coords: '2:2:2', collections: [{ at: 1, metal: 5 }] } }, fuel: [{ at: 1, coords: '2:2:2', deut: 9 }], battles: { x: { at: 1, lost: {} }, y: { v: 2, at: 2, entry: 'B', lost: { 204: 1 } } } },
      ledger: { '7:7:7': rec('7:7:7', 5, 1) },
      ignored: { '7:7:7': true },
    });
    expect(out.archive.entries.A!.name).toBe('Chaos');
    expect(out.archive.entries.B!.collections[0]).toMatchObject({ metal: 5, crystal: 0 });
    expect(out.archive.fuel).toHaveLength(1);
    expect(Object.keys(out.archive.battles)).toEqual(['y']);
    expect(out.ledger['7:7:7']).toBeDefined();
    expect(out.ignored['7:7:7']).toBe(true);
  });
});

describe('orion reward model (s808, General)', () => {
  it('learns k per type and mode: the same at every level, stars and waves', () => {
    // Incontro alieno medio PvP: level 390 · 2 waves · 2 stars, and level 342 · 1 wave · 1 star.
    const m = learnYields({}, {}, [{ name: 'Incontro alieno medio', mode: 'PvP', cost: 484_794, waves: 2, rewards: rw({ metal: 1_966_324, crystal: 865_182, deuterium: 1_533_732 }) }], 1)!.mults;
    const k = m['Incontro alieno medio|pvp']!;
    expect(Object.keys(m)).toEqual(['Incontro alieno medio|pvp']);
    expect(1_691_159 / (106_282 * waveBonus(1))).toBeCloseTo(k, 1);
    expect(k).toBeCloseTo(0.306 * 13 * 4, 1);
    // Not from a card with other rewards.
    expect(learnYields({}, {}, [{ name: 'Incontro alieno piccolo', mode: 'PvP', cost: 258_246, waves: 3, rewards: rw({ metal: 1_313_955, deuterium: 437_985, other: ['Navi casuali 32'] }) }], 1)).toBeNull();
    // Its budget at k = 0.306 × 12 × 4: the resources take 2/3, the rest went to the 32 ships.
    const b = budgetOf(0.306 * 12 * 4, 258_246, 3, rw({ metal: 1_313_955, deuterium: 437_985 }))!;
    expect(b.budget).toBeCloseTo(3_941_867, 0);
    expect(b.extra).toBeCloseTo(b.budget - 2_627_910, 0);
  });

  it('gives the best MSU per lithium the types learned can reach: the best k at the most waves', () => {
    expect(maxRatio({})).toBeNull();
    const best = maxRatio({ 'Consegna: Metallo|pve': 0.306 * 13 * 1.5, 'Incontro alieno medio|pvp': 0.306 * 13 * 4, 'Senza modo|': 1 })!;
    expect(best).toMatchObject({ name: 'Incontro alieno medio', mode: 'pvp' });
    // 10 waves: +17.6%.
    expect(MAX_WAVES).toBe(10);
    expect(best.x).toBeCloseTo(0.306 * 13 * 4 * (1 + 9 / 51), 6);
  });

  it('learns what each type paid per lithium from the waves whose ships were read, before the wave bonus', () => {
    const c = { at: 1, wave: 1, waves: 10, cost: 2_000_000, lithium: 0, metal: 1_000_000, crystal: 0, deuterium: 0, other: [] };
    const e = (id: string, name: string, collections: object[]) => ({ id, name, coords: '1:1:1', level: 1, stars: 1, mode: 'PvP', kind: '', spawnedAt: 0, wave: 1, waves: 10, firstSeen: 0, lastSeen: 0, status: 'collected', endedAt: 0, collections });
    const archive = { entries: {
      a: e('a', 'Squadrone di caccia', [{ ...c, ships: { 204: 1_000 } }, c]),
      b: e('b', '', [{ ...c, ships: { 204: 1 } }]),
    }, fuel: [], battles: {}, rewards: {} } as unknown as Archive;
    // 1M of metal and 1.000 light fighters (4.500 MSU each); the wave without its ships read is left out, and the one with no name.
    expect(paidRates(archive, 0)).toEqual({ 'Squadrone di caccia|pvp': { k: 5_500_000 / (2_000_000 * waveBonus(10)), n: 1 } });
  });

  it('learns what a type paid from the claims joined to their reward reports, as the journal counts them (#384)', () => {
    // The claim noted at its button (lithium paid, no ships) and the game's reward report (the ships) a minute later.
    const at = 1_000_000_000;
    const note = { at, wave: 1, waves: 2, cost: 1_000_000, lithium: 0, metal: 0, crystal: 0, deuterium: 0, other: [], note: true };
    const entry = { id: 'h', name: 'Squadrone di caccia', coords: '1:2:3', level: 700, stars: 5, mode: 'PvP', kind: '', spawnedAt: at - 3_600_000, wave: 1, waves: 2, located: true, firstSeen: at - 3_600_000, lastSeen: at, status: 'running', endedAt: 0, collections: [note] };
    const report = { at: at + 60_000, coords: '1:2:3', lithium: 0, metal: 0, crystal: 0, deuterium: 0, ships: { 204: 1_000 }, other: [] };
    const archive = { entries: { h: entry }, fuel: [], battles: {}, rewards: { m1: report } } as unknown as Archive;
    expect(paidRates(archive, at + 120_000)).toEqual({ 'Squadrone di caccia|pvp': { k: 4_500_000 / (1_000_000 * waveBonus(2)), n: 1 } });
  });

  it('takes a type\'s typical claim, the median: one lucky claim does not move it (Nicola, 2026-12-22)', () => {
    const c = (metal: number) => ({ at: 1, wave: 1, waves: 1, cost: 1_000_000, lithium: 0, metal, crystal: 0, deuterium: 0, other: [], ships: {} });
    const e = { id: 'a', name: 'Missione Caos', coords: '1:1:1', level: 1, stars: 1, mode: 'PvP', kind: '', spawnedAt: 0, wave: 1, waves: 1, firstSeen: 0, lastSeen: 0, status: 'collected', endedAt: 0,
      collections: [c(45_000_000), c(46_000_000), c(200_000_000), c(44_000_000)] };
    const archive = { entries: { a: e }, fuel: [], battles: {}, rewards: {} } as unknown as Archive;
    // 44, 45, 46 and a lucky 200 per lithium: the middle two, not the mean (83,75).
    expect(paidRates(archive, 0)).toEqual({ 'Missione Caos|pvp': { k: 45.5, n: 4 } });
  });

  it('takes for the best what a type really paid only from 3 claims and only when it is more than its offers', () => {
    const offers = { 'Missione Caos|pvp': 22.2, 'Consegna: Metallo|pvp': 26.3 };
    const rates = { 'Missione Caos|pvp': { k: 45.6, n: 6 }, 'Consegna: Metallo|pvp': { k: 25.8, n: 5 }, 'Difendere|pvp': { k: 26.1, n: 1 } };
    // Caos pays about twice its offer; Metallo a little less than its exact card (kept); one claim of Difendere is not enough.
    expect(trustedMults(offers, rates)).toEqual({ 'Missione Caos|pvp': 45.6, 'Consegna: Metallo|pvp': 26.3 });
  });

  it('gives the scanner production', () => {
    // Community table "new" (economy 10, shifted by one row): level 1 → 168, 9 → 3.259, 50 → 901.561 at row 51.
    expect(iasProduction(1, 10)).toBe(168);
    expect(iasProduction(9, 10)).toBe(3_259);
    expect(iasProduction(50, 10)).toBe(901_561);
    expect(iasProduction(0, 10)).toBe(0);
  });
});

describe('orion page readers', () => {
  it('reads a scanner card as the game draws it (s808, 13.x)', () => {
    document.body.innerHTML = `<div class="scannerResultCard"><div class="scannerResultName">Risorsa: Metallo</div>
      <div class="scannerResultTable"><div class="scannerResultRow header"></div><div class="scannerResultRow">
      <div class="cell">306</div><div class="cell"><a>[9:249:10]</a></div><div class="cell">1g 2o 40m</div><div class="cell">3</div><div class="cell">20.000</div><div class="cell">Battaglia</div>
      <div class="cell" data-tooltip-title="158.095"><lithium-icon></lithium-icon>158K</div></div></div>
      <div class="scannerResultRewardsList"><div class="rewardLine"><resource-icon class="metal"></resource-icon><span class="rewardName">Metallo</span><span class="rewardAmount">≈943.352</span></div>
      <div class="rewardLine"><lithium-icon></lithium-icon><span class="rewardName">Litio</span><span class="rewardAmount">1.000</span></div>
      <div class="rewardLine"><span class="rewardName">Caccia leggero</span><span class="rewardAmount">10 - 20</span></div></div></div>`;
    expect(readScanCard(document.querySelector('.scannerResultCard')!)).toEqual({ coords: '9:249:10', name: 'Risorsa: Metallo', cost: 158_095, rewards: { metal: 943_352, crystal: 0, deuterium: 0, lithium: 1_000, other: ['Caccia leggero 10 - 20'] }, hours: 26 + 40 / 60, waves: 3, level: 306, stars: 0, mode: '', type: 'Battaglia' });
  });

  it('reads a mission card and the collect dialog', () => {
    document.body.innerHTML = `<div class="anomalyMission pvp" data-space-object-id="777"><span class="missionNameText">Chaos</span><span class="missionLevel">Liv. 120</span>
      <div class="missionDifficultyStars"><img><img></div><div class="missionDetailsSubtitle"><span class="titleTypeIcon">PvP</span><span class="titleTypeIcon">Battaglia</span></div>
      <div class="spawnedCell">02.10.2026 09:05:49</div><div class="missionRouteLabels"><div class="routeLabelCell"><span class="nodeCoords">[1:2:3]</span></div><div class="routeLabelCell"><span class="nodeCoords">[4:5:6]</span></div></div>
      <span class="nodeWave">Ondata: 2 / 7</span><span id="despawn_777" data-seconds="7200"></span>
      <div class="rewardsCell"><div class="rewardLine"><resource-icon class="crystal"></resource-icon><span class="rewardAmount">2.000</span></div></div>
      <div class="missionActionBar"><button class="collectRewards"><span class="btnSub">Costi del litio: 2.567.018</span></button></div></div>
      <div class="orionCollectRewards" data-space-object-id="777"><div class="collectWaveRow affordable"><span class="cwWave">1</span><div class="cwRewards"><div class="rewardLine"><resource-icon class="metal"></resource-icon><span class="rewardAmount">500</span></div></div></div>
      <div class="collectWaveRow"><span class="cwWave">2</span></div><span class="collectTotalValue">1.234</span></div>`;
    expect(readMissionCard(document.querySelector('.anomalyMission')!)).toMatchObject({ id: '777', name: 'Chaos', coords: '4:5:6', cost: 2_567_018, incoming: 2, total: 7, seconds: 7200, level: 120, stars: 2, mode: 'PvP', kind: 'Battaglia', spawnedAt: parseGameDate('02.10.2026 09:05:49'), rewards: { crystal: 2_000 } });
    expect(readCollectDialog(document.querySelector('.orionCollectRewards')!)).toEqual({ id: '777', waves: [1], rewards: { metal: 500, crystal: 0, deuterium: 0, lithium: 0, other: [] }, cost: 1_234 });
    expect(durationHours('45m 10s')).toBeCloseTo(0.75 + 10 / 3600);
  });
});

describe('orion waves in the simulator', () => {
  it('reads the wave the game offers and prefills it: the player attacks, the anomaly defends', () => {
    const json = '{"coords":"9:249:15","characterClassId":0,"allianceClassId":0,"researches":{"109":16,"110":21,"111":16},"defenses":[],"ships":{"202":{"amount":3052,"weapon":0,"shield":0,"armor":0,"cargo":0,"speed":0,"fuel":0},"203":{"amount":567,"weapon":0.1,"shield":0,"armor":0,"cargo":0,"speed":0,"fuel":0}},"bonuses":{"characterClassBooster":{"1":0,"2":0,"3":0}}}';
    document.body.innerHTML = `<button class="waveApiButton" data-tooltip-title="Questi dati possono essere letti:&lt;br/&gt;&lt;input value='${json.replace(/"/g, '&quot;')}' readonly&gt;"></button>`;
    const wave = readWaveFleet(document.querySelector('.waveApiButton')!)!;
    expect(wave.ships!['202']!.amount).toBe(3052);
    const data = JSON.parse(atob(waveSimPrefill('s808', wave, { coords: '1:1:1', researches: { 109: 20, 110: 20, 111: 20 }, classId: 2 })));
    // The anomaly defends (Orion can have defences): its fleet, research and bonuses; no defences in this wave.
    expect(data[1][0]).toMatchObject({ planet: { galaxy: '9', system: '249', position: '15' }, research: { 109: { level: 16 } }, ships: { 202: { count: 3052 }, 203: { count: 567 } }, defence: {} });
    expect(data[1][0].lifeformBonuses.BaseStatsBooster['203'].weapon).toBe(0.1);
    // The player attacks: General +2 on weapons, shielding, armour; from their own coordinates.
    expect(data[0][0]).toMatchObject({ planet: { galaxy: '1', system: '1', position: '1' }, class: 2, research: { 109: { level: 22 } } });
    expect(data[0][0].ships).toBeUndefined();
    // Defences as a map, as a list, or among the ships: all on the defender's side.
    const asMap = JSON.parse(atob(waveSimPrefill('s808', { ...wave, defenses: { 401: { amount: 100, armor: 0.2 }, 402: 5 } }, null)));
    expect(asMap[1][0].defence).toEqual({ 401: { count: 100 }, 402: { count: 5 } });
    expect(asMap[1][0].lifeformBonuses.BaseStatsBooster['401'].armor).toBe(0.2);
    const asList = JSON.parse(atob(waveSimPrefill('s808', { ...wave, defenses: [{ technologyId: 407, amount: 1 }, { id: 408, amount: 0 }], ships: { ...wave.ships, 503: { amount: 20 } } }, null)));
    expect(asList[1][0].defence).toEqual({ 407: { count: 1 }, 503: { count: 20 } });
    expect(asList[1][0].ships['503']).toBeUndefined();
    expect(prefillLink('ogametools', 'it', 'X')).toBe('https://simulator.ogame-tools.com/it#prefill=X');
  });
});

describe('orion deliveries', () => {
  it('needs the capacity of each incoming NPC fleet', () => {
    expect(fleetCapacity({ 202: { amount: 4752 } })).toBe(23_760_000);
    expect(fleetCapacity({ 202: { amount: 829 }, 203: { amount: 362 }, 210: { amount: 9468 } })).toBe(829 * 5_000 + 362 * 25_000 + 9468 * 5);
    expect(fleetCapacity({ 203: { amount: 10, cargo: 0.5 } })).toBe(375_000);
    expect(shipsFor(23_760_000, 31_250)).toBe(761);
    expect(shipsFor(1, 0)).toBe(0);
  });
});

describe('orion: a mission valued from its done waves', () => {
  const shipOf = shipMatcher([[204, 'Caccia Leggero'], [206, 'Incrociatore']]);
  it('values the ships ready at build cost, with the resources, and carries them to the whole mission', () => {
    const now = rw({ metal: 1_000, other: ['Caccia Leggero 10', 'Manufatti 3'] });
    // 10 × (3.000 + 1.000 × 1,5) + 1.000 = 46.000 for 100 lithium; the whole costs 300.
    expect(fromWaves(now, 100, 300, shipOf)).toEqual({ now: 46_000, whole: 138_000 });
    // A completed mission: what is waiting is the whole.
    expect(fromWaves(rw({ other: ['Caccia Leggero 28.238', 'Incrociatore 1.091'] }), 18_717_723, 0, shipOf)!.whole).toBe(28_238 * 4_500 + 1_091 * (20_000 + 7_000 * 1.5 + 2_000 * 3));
    // Nothing with a cost, or nothing valued: no figure.
    expect(fromWaves(now, 0, 300, shipOf)).toBeNull();
    expect(fromWaves(rw({ other: ['Manufatti 3'] }), 100, 300, shipOf)).toBeNull();
  });
});

