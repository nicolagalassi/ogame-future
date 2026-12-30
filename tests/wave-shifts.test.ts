import { describe, expect, it } from 'vitest';
import { waveLab, type Fleet, type SearchState, type Shift, type WaveInput } from '../src/engines/wave-sim';

const lab = waveLab();
const VALUE: Record<string, number> = { 204: 4, 206: 29, 207: 67.5, 213: 147.5, 215: 122.5, 218: 145 };
const SHIPS = { 204: { fuel: 10, speed: 40620 }, 206: { fuel: 150, speed: 48000 }, 207: { fuel: 250, speed: 57496 }, 213: { fuel: 500, speed: 30311 }, 215: { fuel: 125, speed: 57496 }, 218: { fuel: 550, speed: 40247 } };
const side = (units: Fleet, at: number) => ({ tech: [15, 15, 15] as [number, number, number], units: Object.fromEntries(Object.entries(units).map(([id, n]) => [id, { n }])), at });
const input = (waves: WaveInput['waves'], distance = 5000): WaveInput => ({
  me: { tech: [16, 16, 16], units: Object.fromEntries(Object.keys(VALUE).map((id) => [id, { n: 0 }])) }, waves, value: VALUE,
  flight: { ships: SHIPS, distance, fleetSpeed: 4, end: waves.at(-1)!.at! + 600 },
});

let seed = 11;
const rnd = (n: number) => { seed = (Math.imul(seed, 1103515245) + 12345) >>> 0; return (seed >>> 8) % n; };

/** What no plan may do: ships in two places, a late arrival, two fleets at one wave. */
function check(i: WaveInput, most: Fleet, plan: Shift[]) {
  const at = (k: number) => i.waves[k]!.at!;
  plan.forEach((s, k) => {
    expect(s.send).toBeGreaterThanOrEqual(0);
    expect([1, 2, 4, 8, 16, 32]).toContain(s.hold);
    expect(s.leave).toBeGreaterThan(at(s.to));
    expect(s.leave).toBeLessThanOrEqual(s.arrive + s.hold * 3600);
    expect(s.home).toBe(s.leave + s.arrive - s.send);
    if (k) expect(s.arrive).toBeLessThan(at(s.from));
    if (k) expect(s.from).toBe(plan[k - 1]!.to + 1);
    if (plan[k + 1]) expect(s.leave).toBeLessThan(at(s.to + 1));
    // At every departure: what is out and what leaves are ships the player has.
    for (const id of Object.keys(s.fleet)) {
      const out = plan.slice(0, k).reduce((n, o) => n + (o.home > s.send ? (o.fleet[id] ?? 0) : 0), 0);
      expect(out + s.fleet[id]!).toBeLessThanOrEqual(most[id] ?? 0);
    }
  });
  expect(plan[0]!.from).toBe(0);
  expect(plan.at(-1)!.to).toBe(i.waves.length - 1);
}

describe('waves in shifts', () => {
  it('2,000 random plans: no ship in two places, no fleet late, none left for the next wave', () => {
    let done = 0;
    let recalled = 0;
    let natural = 0;
    for (let n = 0; n < 2000; n++) {
      const count = 2 + rnd(6);
      let t = 1800 + rnd(9000);
      const i = input(Array.from({ length: count }, () => { t += 200 + rnd(9000); return side({ 204: 10 }, t); }), 1000 + rnd(40_000));
      const most = Object.fromEntries(Object.keys(VALUE).map((id) => [id, rnd(3) ? rnd(500) : 0]));
      const parts: { from: number; to: number; fleet: Fleet }[] = [];
      let from = 0;
      for (let k = 0; k < count; k++) if (k === count - 1 || rnd(2)) {
        parts.push({ from, to: k, fleet: Object.fromEntries(Object.entries(most).filter(([, x]) => x && rnd(2)).map(([id, x]) => [id, 1 + rnd(x)])) });
        from = k + 1;
      }
      const plan = lab.schedule(i, most, parts);
      if (!plan) continue;
      done++;
      check(i, most, plan);
      for (const s of plan.slice(0, -1)) { if (s.recall) recalled++; else natural++; }
    }
    expect(done).toBeGreaterThan(300);
    // Both ways to free the wave are used: calling the fleet back, and a hold that simply ends in time.
    expect(recalled).toBeGreaterThan(50);
    expect(natural).toBeGreaterThan(50);
  });

  it('a ship lost in one shift never fights in another', () => {
    // The first wave wipes out whatever meets it: the second shift asks for ships that are gone.
    const i = input([side({ 214: 500 }, 20_000), side({ 204: 1 }, 90_000)]);
    const most = { 207: 100 };
    const plan = lab.schedule(i, most, [{ from: 0, to: 0, fleet: { 207: 80 } }, { from: 1, to: 1, fleet: { 207: 100 } }])!;
    const r = lab.play(i, most, plan, 4);
    expect(r.waves[0]!.lost[207]).toBe(80);
    expect(r.shifts!.map((s) => s.fleet[207])).toEqual([80, 20]);
    expect(r.won).toBe(0);
  });

  it('one shift for every wave is the single fleet, to the last figure', () => {
    const i = input([side({ 204: 900 }, 20_000), side({ 207: 60 }, 24_000)]);
    const most = { 207: 200, 213: 40 };
    const one = lab.simulate(i, most, 10);
    const { shifts: _s, ...plan } = lab.play(i, most, lab.schedule(i, most, [{ from: 0, to: 1, fleet: most }])!, 10);
    expect(plan).toEqual(one);
  });

  it('the search without shifts is what it was; with them it weighs every division', () => {
    const i = input([side({ 204: 3000 }, 20_000), side({ 207: 100 }, 24_000), side({ 204: 3000 }, 28_000), side({ 215: 60 }, 32_000)]);
    const run = (shifts: boolean): SearchState => { let last!: SearchState; lab.search(i, { 206: 800, 207: 500, 213: 200, 215: 300 }, (s) => { last = s; }, 1500, 60, shifts); return last; };
    const a = run(false);
    expect(a).not.toHaveProperty('plan');
    const b = { ...run(true) };
    expect(b.best).toEqual(a.best);
    expect(b.splits).toBe(7);
    expect(b.plan!.shifts!.length).toBeGreaterThan(1);
    check(i, { 206: 800, 207: 500, 213: 200, 215: 300 }, b.plan!.shifts!);
  }, 60_000);
});
