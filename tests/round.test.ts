import { describe, expect, it } from 'vitest';
import { arrive, beginRound, loadRound, planRound, stopAt, visit, type Round } from '../src/engines/round';
import { planetsByPlayer, planetsOf, recordSystem, type PlanetLine, type Positions } from '../src/engines/positions';
import { latestSpies, type SpyEntry } from '../src/engines/raids';

const line = (coords: string, at?: number): PlanetLine => ({ coords, name: '', moon: false, seen: at === undefined ? null : { player: 1, name: '', moon: false, debris: 0, act: [null, null], at }, fresh: false, recheck: false });
const WORLD: Record<number, PlanetLine[]> = {
  1: [line('4:10:4'), line('4:10:9'), line('5:1:1')],
  2: [line('1:20:4'), line('4:10:7'), line('2:30:4', 950)],
  3: [line('1:5:4')],
};
const planets = (id: number) => WORLD[id] ?? [];
const nobody = () => false;
const start = (over: Partial<Round> = {}) => ({ ...beginRound(loadRound(null), 'target', [1, 2, 3], 1000), ...over });
const walk = (r: Round, away: (id: number) => boolean = nobody) => {
  const out: string[] = [];
  for (let i = 0; i < 50; i++) {
    const { next } = planRound(r, [1, 2, 3], planets, away);
    if (!next) return out;
    out.push(`${next.player} ${next.system}`);
    r = visit(r, next);
  }
  throw new Error('never ends');
};

describe('the round of the whole list', () => {
  it('goes player by player in the list order, every system of each, also one another player had', () => {
    expect(walk(start())).toEqual(['1 4:10', '1 5:1', '2 1:20', '2 4:10', '2 2:30', '3 1:5']);
  });
  it('leaves out who is away unless told otherwise, never what was read lately (#461)', () => {
    expect(walk(start(), (id) => id === 1)).toEqual(['2 1:20', '2 4:10', '2 2:30', '3 1:5']);
    expect(planRound(start(), [1], planets, () => true)).toEqual({ stops: [], done: 0, next: null, away: 1 });
    expect(walk(start({ skipAway: false }), (id) => id === 1)[0]).toBe('1 4:10');
    // 2:30 was read just before the start, and a time to leave out may still be stored from 1.36.2.
    expect(walk({ ...start(), ...loadRound({ ...start(), fresh: 15 } as Partial<Round>) })).toContain('2 2:30');
  });
  it('counts a stop only when the system it asked for is drawn: one opened by hand keeps its turn', () => {
    const plan = (r: Round) => planRound(r, [1, 2, 3], planets, nobody);
    expect(arrive(start(), '1:20')).toEqual(start());
    const going = { ...start(), going: '1 4:10' };
    expect(arrive(going, '1:20')).toBe(going);
    expect(arrive(going, null)).toBe(going);
    const there = arrive(going, '4:10');
    expect(plan(there)).toMatchObject({ done: 1, next: { player: 1, system: '5:1' } });
    // Drawn again: the other player's stop in the same system is not used up.
    expect(arrive(there, '4:10')).toBe(there);
  });
  it('a shared system on screen belongs to the player whose turn it is', () => {
    const { stops } = planRound(start(), [1, 2, 3], planets, nobody);
    const second = stops.find((s) => s.player === 2 && s.system === '4:10')!;
    expect(stopAt(start(), stops, '4:10')?.player).toBe(1);
    expect(stopAt(visit(visit(start(), stops[0]!), second), stops, '4:10')?.player).toBe(2);
    expect(stopAt(start(), stops, '9:9')).toBeUndefined();
  });
  it('sorting the list under way changes nothing; a new player goes last, a removed one is out', () => {
    expect(planRound(start(), [3, 2, 1], planets, nobody).next).toMatchObject({ player: 1 });
    expect(planRound(start({ order: [1, 2] }), [3, 2], planets, nobody).stops.map((s) => s.player)).toEqual([2, 2, 2, 3]);
  });
  it('200 random lists: every system of every player once, players never mixed', () => {
    let seed = 7;
    const rnd = (n: number) => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed % n; };
    for (let i = 0; i < 200; i++) {
      const world = new Map(Array.from({ length: 1 + rnd(12) }, (_, id) => [id + 1, Array.from({ length: rnd(9) }, () => line(`${1 + rnd(3)}:${1 + rnd(20)}:${1 + rnd(15)}`))]));
      const ids = [...world.keys()];
      let r = beginRound(loadRound(null), 't', ids, 1);
      const seen: string[] = [];
      const who: number[] = [];
      for (let p = planRound(r, ids, (id) => world.get(id)!, nobody); p.next; p = planRound(r, ids, (id) => world.get(id)!, nobody)) {
        seen.push(`${p.next.player} ${p.next.system}`);
        who.push(p.next.player);
        r = visit(r, p.next);
      }
      expect(new Set(seen).size).toBe(seen.length);
      expect([...seen].sort()).toEqual([...new Set([...world].flatMap(([id, ls]) => ls.map((l) => `${id} ${l.coords.replace(/:\d+$/, '')}`)))].sort());
      expect(who).toEqual([...who].sort((a, b) => a - b));
    }
  });
});

describe('what the planet table is made of', () => {
  const row = (debris: number) => [{ position: 4, playerId: 7, planetId: 1, planetName: 'P', moonId: null, debris, activity: { planet: null, moon: null } }];
  it('debris: the reading before is kept only while it differs', () => {
    let db: Positions = recordSystem({}, 1, 1, row(100), () => true, 10)!;
    expect(db['1:1:4']!.was).toBeUndefined();
    db = recordSystem(db, 1, 1, row(500), () => true, 20)!;
    expect(db['1:1:4']!.was).toEqual({ debris: 100, at: 10 });
    db = recordSystem(db, 1, 1, row(500), () => true, 20)!;
    expect(db['1:1:4']!.was).toEqual({ debris: 100, at: 10 });
    db = recordSystem(db, 1, 1, row(500), () => true, 30)!;
    expect(db['1:1:4']!.was).toBeUndefined();
  });
  it('many players at once read the same as one by one', () => {
    const seen = (player: number, at: number) => ({ player, name: `n${at}`, moon: false, debris: 0, act: [null, null] as [null, null], at });
    const db: Positions = { '1:1:1': seen(7, 50), '1:2:1': seen(8, 500), '1:3:1': seen(0, 500), '1:4:1': seen(7, 5) };
    const api = { at: 100, updated: 100, planets: ['1:1:1', '1:2:1', '1:3:1', '1:9:9'].map((coords) => ({ coords, name: 'a', moon: null })) };
    const all = planetsByPlayer(db, 200);
    for (const id of [7, 8, 9]) for (const a of [api, null]) expect(all(id, a)).toEqual(planetsOf(id, a, db, 200));
  });
  it('spy reports: the newest per body, none past 72 hours', () => {
    const H = 3_600_000;
    const e = (id: string, at: number, moon = false, playerId = 7) => ({ id, at, moon, playerId, coords: '1:1:4' }) as SpyEntry;
    const now = 100 * H;
    const got = latestSpies({ a: e('a', now - H), b: e('b', now - 2 * H), c: e('c', now - 3 * H, true), d: e('d', now - 80 * H, true), x: e('x', now, false, 9) }, 7, now);
    expect([...got].map(([k, v]) => [k, v.id])).toEqual([['1:1:4', 'a'], ['1:1:4:m', 'c']]);
  });
});
