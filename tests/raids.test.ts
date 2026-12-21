import { describe, expect, it } from 'vitest';
import type { SpyMessage } from '../src/data/messages';
import { distance, dropDeleted, flightSeconds, rememberSpies, SPY_MAX_AGE, targetRows, type SpyBoard, type Universe } from '../src/engines/raids';
import { sortRows } from '../src/modules/messages/spy-table';

const U: Universe = { galaxies: 9, systems: 499, donutGalaxy: true, donutSystem: true, fleetSpeed: 2 };
const spy = (over: Partial<SpyMessage>): SpyMessage => ({
  kind: 'spy', id: '1', at: 1000, coords: '1:476:11', moon: false, playerId: 5, playerName: 'Bob', statuses: ['inactive'], counter: false,
  sourceId: 0, sourceName: '', sourceCoords: '', activity: 60, res: { metal: 1000, crystal: 1000, deuterium: 1000, food: 0 }, loot: 0.5, fleetValue: 0, defValue: 0, attacked: false, apiKey: `sr-en-808-${over.id ?? '1'}`, ...over,
});

describe('spy board', () => {
  it('keeps every report (Nicola: a list of the spies), marks the newest per planet or moon, skips counter-espionage', () => {
    const board: SpyBoard = {};
    rememberSpies(board, [spy({ id: 'a', at: 2000 }), spy({ id: 'b', at: 1000 }), spy({ id: 'c', moon: true }), spy({ id: 'd', counter: true, coords: '2:2:2' })], 3000);
    expect(Object.keys(board).sort()).toEqual(['a', 'b', 'c']);
    // Read again: nothing new.
    expect(rememberSpies(board, [spy({ id: 'a', at: 2000 }), spy({ id: 'b', at: 1000 })], 3000)).toBe(0);
    const latest = Object.fromEntries(targetRows(board, [], { capacity: 1000, speed: 0, universe: U, now: 3000 }).map((r) => [r.entry.id, r.latest]));
    expect(latest).toEqual({ a: true, b: false, c: true });
    expect(rememberSpies(board, [], 2000 + SPY_MAX_AGE + 1)).toBe(3);
    // The ships and defences go on the board when the report showed some.
    const withUnits: SpyBoard = {};
    rememberSpies(withUnits, [spy({ id: 'u', fleet: { 202: 3 }, defense: {} } as never)], 3000);
    expect(Object.values(withUnits)[0]).toMatchObject({ fleet: { 202: 3 } });
    expect(Object.values(withUnits)[0]!.defense).toEqual({});
    expect(board).toEqual({});
  });

  it('rekeys a board saved by target (before 2026-12-06) by report, and adds the newer report beside it', () => {
    const board: SpyBoard = {};
    rememberSpies(board, [spy({ id: 'a', at: 1000 })], 1000);
    const legacy: SpyBoard = { '1:476:11': board.a! };
    rememberSpies(legacy, [spy({ id: 'a', at: 1000 }), spy({ id: 'z', at: 2000 })], 3000);
    expect(Object.keys(legacy).sort()).toEqual(['a', 'z']);
  });

  it('hides reports past three days even while no new report comes to clear them (an empty inbox)', () => {
    const board: SpyBoard = {};
    rememberSpies(board, [spy({ id: 'old', at: 1000 }), spy({ id: 'new', coords: '2:2:2', at: 2000 })], 2000);
    const rows = targetRows(board, [], { capacity: 1000, speed: 0, universe: U, now: 1000 + SPY_MAX_AGE + 1 });
    expect(rows.map((r) => r.entry.id)).toEqual(['new']);
    expect(rows[0]!.latest).toBe(true);
  });

  it('takes off the board the own reports a page of the inbox shows gone, never the shared ones', () => {
    const fill = () => {
      const board: SpyBoard = {};
      rememberSpies(board, [100, 200, 300, 400, 500].map((at) => spy({ id: String(at), coords: `1:1:${at / 100}`, at })), 600);
      rememberSpies(board, [spy({ id: 'ally', coords: '2:2:2', at: 300 })], 600, true);
      return board;
    };
    // A middle page with 200 and 400: 300 sat between them and is gone; 100 and 500 may be on other pages.
    const mid = fill();
    expect(dropDeleted(mid, { ids: new Set(['200', '400']), min: 200, max: 400, oldestEnd: false, newestEnd: false })).toBe(1);
    expect(Object.keys(mid).sort()).toEqual(['100', '200', '400', '500', 'ally']);
    // The page holding the oldest reports: nothing older is left in the game.
    const oldest = fill();
    dropDeleted(oldest, { ids: new Set(['200', '300']), min: 200, max: 300, oldestEnd: true, newestEnd: false });
    expect(Object.keys(oldest).sort()).toEqual(['200', '300', '400', '500', 'ally']);
    // Newest end too, and the same second as the page's edge stays (it can be on the next page).
    const newest = fill();
    dropDeleted(newest, { ids: new Set(['300']), min: 400, max: 400, oldestEnd: false, newestEnd: true });
    expect(Object.keys(newest).sort()).toEqual(['100', '200', '300', '400', 'ally']);
    // An empty tab: every own report is gone.
    const empty = fill();
    dropDeleted(empty, { ids: new Set(), min: 0, max: 0, oldestEnd: true, newestEnd: true });
    expect(Object.keys(empty)).toEqual(['ally']);
  });

  it('page 1 of several: older reports beyond what the next pages can hold are gone, oldest first', () => {
    const board: SpyBoard = {};
    rememberSpies(board, [100, 200, 300, 400, 500, 600].map((at) => spy({ id: String(at), coords: `1:1:${at / 100}`, at })), 700);
    rememberSpies(board, [spy({ id: 'ally', coords: '2:2:2', at: 100 })], 700, true);
    // Page 1 of 2 shows 600 and 500 (two per page): one more page, two messages at most, so of 100–400 only the
    // two newest can still be in the game.
    expect(dropDeleted(board, { ids: new Set(['600', '500']), min: 500, max: 600, oldestEnd: false, newestEnd: true, olderSlots: 2 })).toBe(2);
    expect(Object.keys(board).sort()).toEqual(['300', '400', '500', '600', 'ally']);
    // Room for all of them: nothing goes.
    expect(dropDeleted(board, { ids: new Set(['600', '500']), min: 500, max: 600, oldestEnd: false, newestEnd: true, olderSlots: 4 })).toBe(0);
  });

  it('the alliance shared reports leave from their own tab, the player own stay', () => {
    const board: SpyBoard = {};
    rememberSpies(board, [spy({ id: 'own', coords: '1:1:1', at: 100 })], 700);
    rememberSpies(board, [100, 200, 300].map((at) => spy({ id: `a${at}`, coords: `2:2:${at / 100}`, at })), 700, true);
    // The shared tab, one page with a200 only: a100 and a300 are gone there; the player's report is not in that tab.
    expect(dropDeleted(board, { ids: new Set(['a200']), min: 200, max: 200, oldestEnd: true, newestEnd: true, shared: true })).toBe(2);
    expect(Object.keys(board).sort()).toEqual(['a200', 'own']);
    // The shared tab emptied: the shared ones go, the player's stays.
    dropDeleted(board, { ids: new Set(), min: 0, max: 0, oldestEnd: true, newestEnd: true, shared: true });
    expect(Object.keys(board)).toEqual(['own']);
  });

  it('keeps a report shared with the alliance once, as the player own (same API key, another message id)', () => {
    const board: SpyBoard = {};
    // Own first, then its copy from the shared tab: the copy adds nothing.
    rememberSpies(board, [spy({ id: '548413', apiKey: 'sr-it-284-a1' })], 2000);
    expect(rememberSpies(board, [spy({ id: '553311', apiKey: 'sr-it-284-a1' })], 2000, true)).toBe(0);
    expect(Object.keys(board)).toEqual(['548413']);
    expect(board['548413']!.shared).toBeUndefined();
    // Shared copy first: the own report replaces it.
    const other: SpyBoard = {};
    rememberSpies(other, [spy({ id: '553311', apiKey: 'sr-it-284-a1' })], 2000, true);
    rememberSpies(other, [spy({ id: '548413', apiKey: 'sr-it-284-a1' })], 2000);
    expect(Object.keys(other)).toEqual(['548413']);
    // A board saved with both copies (before this fix) keeps the own one at the next read.
    const saved: SpyBoard = { '553311': { ...board['548413']!, id: '553311', shared: true }, '548413': board['548413']! };
    expect(rememberSpies(saved, [], 2000)).toBe(1);
    expect(Object.keys(saved)).toEqual(['548413']);
  });

  it('measures distance like the game, with donut galaxies and systems', () => {
    expect(distance('1:473:7', '1:476:11', U)).toBe(2985);
    expect(distance('1:1:1', '9:1:1', U)).toBe(20_000);
    expect(distance('1:1:1', '1:499:1', U)).toBe(2_795);
    expect(distance('1:1:1', '1:1:9', U)).toBe(1_040);
    expect(distance('1:1:1', '1:1:1', U)).toBe(5);
  });

  it('times flights as the game does (values from fleetHelper.calcDuration, s808)', () => {
    expect(flightSeconds(2985, 28180, U)).toBe(1806);
    expect(flightSeconds(80_000, 28180, U)).toBe(9329);
    expect(flightSeconds(2700 + 95 * 200, 28180, U)).toBe(4861);
  });

  it('ranks targets by loot per hour of flight from the nearest base', () => {
    const board: SpyBoard = {};
    rememberSpies(board, [spy({ coords: '1:476:11' }), spy({ id: '2', coords: '5:100:1', res: { metal: 4000, crystal: 0, deuterium: 0, food: 0 } })], 1000);
    const bases = [{ id: 1, name: 'Home', coords: '1:473:7', moon: false }, { id: 2, name: 'Far', coords: '4:1:1', moon: false }];
    const rows = targetRows(board, bases, { capacity: 1000, speed: 28180, universe: U, now: 61_000 });
    const near = rows.find((r) => r.entry.coords === '1:476:11')!;
    expect(near).toMatchObject({ lootRes: 1500, lootMsu: 2750, ships: 2, flight: 1806, ageMinutes: 1 });
    expect(near.base?.name).toBe('Home');
    expect(near.msuPerHour).toBeCloseTo(2750 / ((2 * 1806) / 3600));
    // Sorted by the resources you can carry away: the far target has more.
    const sorted = sortRows(rows, { sort: 'loot', desc: true });
    expect(sorted[0]!.entry.coords).toBe('5:100:1');
    expect(targetRows(board, bases, { capacity: 1000, speed: 0, universe: U, now: 0 })[0]!.msuPerHour).toBeNull();
  });

  it('sorts by age to the second: spies of the same minute stay in the order they were made', () => {
    const board: SpyBoard = {};
    // Three reports within one minute (12:00:05, 12:00:40, 12:00:20), all shown as «0m».
    rememberSpies(board, [spy({ id: 'a', coords: '1:1:1', at: 5_000 }), spy({ id: 'b', coords: '1:1:2', at: 40_000 }), spy({ id: 'c', coords: '1:1:3', at: 20_000 })], 50_000);
    const rows = targetRows(board, [], { capacity: 1000, speed: 0, universe: U, now: 50_000 });
    // Rounded to minutes, «a» and «c» tie: the minutes alone could not order them.
    expect(rows.find((r) => r.entry.id === 'a')!.ageMinutes).toBe(rows.find((r) => r.entry.id === 'c')!.ageMinutes);
    expect(sortRows(rows, { sort: 'age', desc: false }).map((r) => r.entry.id)).toEqual(['b', 'c', 'a']);
    expect(sortRows(rows, { sort: 'age', desc: true }).map((r) => r.entry.id)).toEqual(['a', 'c', 'b']);
  });
});
