/**
 * One fleet against every wave of an Orion anomaly, and the search for a cheaper fleet.
 *
 * The battle is the statistical engine of Osims (MIT License, © 2026 Bozzy; portions derived from TrashSim,
 * © 2023 Klaas Van Parys), rewritten: ships of a type are kept as groups with the same hull and shield, so a
 * battle costs the same with a hundred ships or a million.
 *
 * COMPLIANCE (AGENTS.md §1.2): figures only, on the player's click. No request, nothing filled in or sent.
 */
export interface Unit { n: number; weapon?: number; shield?: number; armor?: number }
/** Weapons, shielding and armour levels, and the units by id with their bonuses (fractions). */
export interface Side { tech: [number, number, number]; units: Record<string, Unit> }
export type Fleet = Record<string, number>;
export interface WaveInput {
  me: Side;
  /** `at`: seconds until it strikes; a fleet still flying then misses it. */
  waves: (Side & { at?: number })[];
  /** What one ship is worth, in MSU. */
  value: Record<string, number>;
  /** `end`: seconds the anomaly has left, the fleet holds until then. Null when the ships' speeds are not known yet. */
  flight: { ships: Record<string, { fuel: number; speed: number }>; distance: number; fleetSpeed: number; end: number } | null;
}
export interface WaveResult { won: number; lost: Fleet; msu: number; missed: boolean }
export interface FleetResult {
  fleet: Fleet;
  waves: WaveResult[];
  /** How often every wave it is there for was beaten (0..1). */
  won: number;
  lost: number;
  worst: number;
  /** Waves that strike before the fleet is there. */
  missed: number;
  /** One-way flight, and the hours of hold. */
  seconds: number;
  hold: number;
  deut: number;
  /** Losses and deuterium together, MSU. */
  total: number;
}
/** `late`: none of those tried gets there before the last wave. */
export interface SearchState { tried: number; best: FleetResult[]; done: boolean; late?: boolean }

/** Self-contained (nothing from outside the function): its own source is what the worker runs. */
export function waveLab() {
  /** Weapon, shield, structure. */
  const STATS: Record<string, [number, number, number]> = {
    202: [5, 10, 4e3], 203: [5, 25, 12e3], 204: [50, 10, 4e3], 205: [150, 25, 1e4], 206: [400, 50, 27e3], 207: [1e3, 200, 6e4],
    208: [50, 100, 3e4], 209: [1, 10, 16e3], 210: [0.01, 0.01, 1e3], 211: [1e3, 500, 75e3], 213: [2e3, 500, 11e4], 214: [2e5, 5e4, 9e6],
    215: [700, 400, 7e4], 218: [2800, 700, 14e4], 219: [200, 100, 23e3],
    401: [80, 20, 2e3], 402: [100, 25, 2e3], 403: [250, 100, 8e3], 404: [1100, 200, 35e3], 405: [150, 500, 8e3], 406: [3e3, 300, 1e5], 407: [1, 2e3, 2e4], 408: [1, 1e4, 1e5],
  };
  /** Rapid fire: shooter → target → shots. Every ship but the probe has 5 against probes. */
  const RAPID: Record<string, Record<string, number>> = {
    205: { 202: 3 }, 206: { 204: 6, 401: 10 }, 207: { 219: 5 }, 211: { 401: 20, 402: 20, 403: 10, 404: 5, 405: 10, 406: 5 }, 213: { 402: 10, 215: 2 },
    214: { 210: 250, 202: 250, 203: 250, 208: 250, 209: 250, 204: 200, 205: 100, 206: 33, 207: 30, 211: 25, 213: 5, 215: 15, 218: 10, 219: 30, 401: 200, 402: 200, 403: 100, 404: 50, 405: 100 },
    215: { 202: 3, 203: 3, 205: 4, 206: 4, 207: 7 }, 218: { 207: 7, 211: 4, 213: 3 }, 219: { 206: 3, 204: 3, 205: 2 }, 405: { 218: 2 },
  };
  const rapid = (from: string, to: string) => RAPID[from]?.[to] ?? (to === '210' && from !== '210' && Number(from) < 400 ? 5 : 1);
  const ROUNDS = 6;
  /** A hull at 70% or less may explode at every hit. */
  const FRAGILE = 0.7;
  const HULL_BINS = 48;
  const SHIELD_BINS = 32;

  interface Cell { hull: number; shield: number; count: number }
  interface Group { id: string; attack: number; shield: number; hull: number; cells: Cell[] }

  let state = 1;
  const random = () => {
    state = (Math.imul(state, 747796405) + 2891336453) >>> 0;
    const x = Math.imul((state >>> ((state >>> 28) + 4)) ^ state, 277803737) >>> 0;
    return ((x >>> 22) ^ x) >>> 0;
  };
  const uniform = () => random() / 2 ** 32;
  const binomial = (n: number, p: number) => {
    if (n <= 0 || p <= 0) return 0;
    if (p >= 1) return n;
    if (n <= 128) {
      let hits = 0;
      for (let i = 0; i < n; i++) if (uniform() < p) hits++;
      return hits;
    }
    const gauss = Math.sqrt(-2 * Math.log(Math.max(1e-12, uniform()))) * Math.cos(2 * Math.PI * uniform());
    return Math.max(0, Math.min(n, Math.round(n * p + Math.sqrt(n * p * (1 - p)) * gauss)));
  };

  const arm = (side: Side, fleet?: Fleet): Group[] => {
    const out: Group[] = [];
    for (const [id, u] of Object.entries(side.units)) {
      const s = STATS[id];
      const count = fleet ? (fleet[id] ?? 0) : u.n;
      if (!s || count <= 0) continue;
      const grown = (base: number, level: number, bonus = 0) => Math.floor(base * (1 + level * 0.1 + bonus));
      const shield = grown(s[1], side.tech[1], u.shield);
      const hull = grown(s[2] * 0.1, side.tech[2], u.armor);
      out.push({ id, attack: grown(s[0], side.tech[0], u.weapon), shield, hull, cells: [{ hull, shield, count }] });
    }
    return out;
  };
  const size = (g: Group) => g.cells.reduce((n, c) => n + c.count, 0);

  /** How many hits a ship takes when the average is `mean`: [hits, probability], fewest first. */
  const hitChances = (mean: number): [number, number][] => {
    const out: [number, number][] = [];
    if (mean > 120) {
      const weights = [0.06136, 0.24477, 0.38774, 0.24477, 0.06136];
      weights.forEach((w, i) => out.push([Math.round(mean + (i - 2) * Math.sqrt(mean)), w]));
      return out;
    }
    let p = Math.exp(-mean);
    let left = 1;
    const last = Math.ceil(mean + 7 * Math.sqrt(mean) + 6);
    for (let k = 0; k <= last; k++) {
      if (k) p *= mean / k;
      left -= p;
      out.push([k, k === last ? p + Math.max(0, left) : p]);
    }
    return out;
  };

  /** Ships alike enough become one group, at their average. */
  const merge = (into: Map<number, Cell>, key: number, c: Cell) => {
    const b = into.get(key);
    if (!b) return void into.set(key, c);
    const n = b.count + c.count;
    b.hull = (b.hull * b.count + c.hull * c.count) / n;
    b.shield = (b.shield * b.count + c.shield * c.count) / n;
    b.count = n;
  };

  /** Every ship of `target` takes `mean` hits of `damage` on average. */
  const strike = (target: Group, damage: number, mean: number) => {
    const chances = hitChances(mean);
    const grid = new Map<number, Cell>();
    const keep = (hull: number, shield: number, count: number) => {
      const s = shield <= 0 ? 0 : shield >= target.shield * (1 - 1e-5) ? SHIELD_BINS - 1 : 1 + Math.min(SHIELD_BINS - 3, Math.floor((shield / target.shield) * (SHIELD_BINS - 2)));
      merge(grid, hullBin(hull, target.hull) * SHIELD_BINS + s, { hull, shield, count });
    };
    // A shield takes whole hundredths of itself: a shot under 1% bounces off.
    const percent = Math.floor((damage / target.shield) * 100);
    for (const cell of target.cells) {
      const ends: { hull: number; shield: number; p: number }[] = [];
      let { hull, shield } = cell;
      let alive = 1;
      let hits = 0;
      let survive = 0;
      for (const [k, p] of chances) {
        for (; hits < k && alive > 0; hits++) {
          if (shield <= 0 || damage >= target.shield) {
            hull -= Math.max(0, damage - Math.max(0, shield));
            shield = 0;
          } else if (percent >= 1) {
            const worn = percent * 0.01 * target.shield;
            if (worn > shield) hull -= Math.max(0, damage - shield);
            shield = Math.max(0, shield - worn);
          }
          if (hull <= 0) alive = 0;
          else if (hull <= target.hull * FRAGILE) alive *= hull / target.hull;
          if (alive < 1e-15) alive = 0;
        }
        if (alive <= 0) break;
        ends.push({ hull, shield, p: p * alive });
        survive += p * alive;
      }
      let count = cell.count - binomial(cell.count, 1 - survive);
      let rest = survive;
      ends.forEach((e, i) => {
        if (count <= 0) return;
        const n = i === ends.length - 1 || rest <= e.p ? count : binomial(count, e.p / rest);
        rest -= e.p;
        count -= n;
        if (n) keep(e.hull, e.shield, n);
      });
    }
    target.cells = [...grid.values()];
  };
  /** Finer above the 70% where explosions begin. */
  const hullBin = (hull: number, max: number) => {
    const r = Math.min(1, hull / max);
    return r <= FRAGILE ? Math.min(39, Math.floor((r / FRAGILE) * 40)) : 40 + Math.min(HULL_BINS - 41, Math.floor(((r - FRAGILE) / (1 - FRAGILE)) * (HULL_BINS - 40)));
  };

  /** One side fires: `counts` are its ships at the start of the round. */
  const volley = (shooters: Group[], counts: number[], targets: Group[]) => {
    const sizes = targets.map(size);
    const all = sizes.reduce((a, b) => a + b, 0);
    if (!all) return;
    const shots = shooters.map((g, i) => {
      let again = 0;
      targets.forEach((t, k) => { again += ((sizes[k]! / all) * (rapid(g.id, t.id) - 1)) / rapid(g.id, t.id); });
      return counts[i]! / (1 - again);
    });
    targets.forEach((t, k) => {
      if (!sizes[k]) return;
      shooters.forEach((g, i) => { if (shots[i] && t.cells.length) strike(t, g.attack, shots[i]! / all); });
      // The shields come back whole: only the hull tells the ships apart.
      const byHull = new Map<number, Cell>();
      for (const c of t.cells) merge(byHull, hullBin(c.hull, t.hull), { ...c, shield: t.shield });
      t.cells = [...byHull.values()];
    });
  };

  /** The fleet after one battle, and whether the wave was wiped out. */
  const battle = (me: Side, fleet: Fleet, wave: Side): { left: Fleet; won: boolean } => {
    const mine = arm(me, fleet);
    const theirs = arm(wave);
    for (let r = 0; r < ROUNDS; r++) {
      const a = mine.map(size);
      const b = theirs.map(size);
      if (!a.some(Boolean) || !b.some(Boolean)) break;
      volley(mine, a, theirs);
      volley(theirs, b, mine);
    }
    const left: Fleet = {};
    for (const g of mine) if (size(g)) left[g.id] = size(g);
    return { left, won: Object.keys(left).length > 0 && !theirs.some(size) };
  };

  /**
   * The game's own formulas (fleet page): the flight at full speed, the shortest hold it offers that lasts until
   * the anomaly ends (its own default), and the fuel for the trip there and back plus the hold.
   */
  const journey = (fleet: Fleet, f: WaveInput['flight']): { seconds: number; hold: number; deut: number } => {
    const ships = f ? Object.entries(fleet).filter(([id, n]) => n > 0 && f.ships[id]).map(([id, n]) => ({ n, ...f.ships[id]! })) : [];
    if (!f || !ships.length) return { seconds: 0, hold: 0, deut: 0 };
    const slowest = Math.min(...ships.map((s) => s.speed));
    const seconds = Math.max(1, Math.round((3500 * Math.sqrt((f.distance * 10) / slowest) + 10) / f.fleetSpeed));
    const hours = [1, 2, 4, 8, 16, 32].find((h) => h * 3600 >= f.end - seconds) ?? 32;
    const pace = Math.max(0.5, seconds * f.fleetSpeed - 10);
    let trip = 0;
    let hold = 0;
    for (const s of ships) {
      trip += ((s.fuel * s.n * f.distance) / 35000) * ((3500 / pace) * Math.sqrt((f.distance * 10) / s.speed) + 1) ** 2;
      hold += s.fuel * s.n * hours;
    }
    return { seconds, hold: hours, deut: Math.round(trip) + Math.floor(hold / 10) };
  };

  /** `times` runs through all the waves: ships lost in one are missing in the next. */
  const simulate = (input: WaveInput, fleet: Fleet, times: number): FleetResult => {
    const trip = journey(fleet, input.flight);
    const waves = input.waves.map((w): WaveResult => ({ won: 0, lost: {}, msu: 0, missed: (w.at ?? Infinity) < trip.seconds }));
    const missed = waves.filter((w) => w.missed).length;
    let lost = 0;
    let worst = 0;
    let won = 0;
    for (let i = 0; i < times; i++) {
      state = (0x9e3779b9 * (i + 1)) >>> 0 || 1;
      let now = fleet;
      let run = 0;
      let all = missed < waves.length;
      input.waves.forEach((wave, k) => {
        const w = waves[k]!;
        if (w.missed) return;
        const r = battle(input.me, now, wave);
        if (r.won) w.won += 1 / times;
        else all = false;
        for (const [id, n] of Object.entries(now)) {
          const gone = n - (r.left[id] ?? 0);
          if (!gone) continue;
          w.lost[id] = (w.lost[id] ?? 0) + gone / times;
          w.msu += (gone * (input.value[id] ?? 0)) / times;
          run += gone * (input.value[id] ?? 0);
        }
        now = r.left;
      });
      lost += run / times;
      worst = Math.max(worst, run);
      if (all) won += 1 / times;
    }
    return { fleet, waves, won, lost, worst, missed, ...trip, total: lost + trip.deut * 3 };
  };

  /**
   * Fleets made of the player's own ships, the ones entered being the most of each: first the plain ideas (all,
   * one type only, all but one, a part of everything), then changes to the best found. `tell` gets the state of the
   * search now and then; the last one is `done`. Not a proof: the best of those tried.
   */
  const search = (input: WaveInput, most: Fleet, tell: (s: SearchState) => void, ms = 7000, limit = 400): void => {
    const ids = Object.keys(most).filter((id) => most[id]! > 0 && STATS[id]);
    // A fleet that lets a wave through, or gets there after it, comes after every fleet that beats them all.
    const score = (r: FleetResult) => r.total + (r.won > 0.99 ? 0 : (1 + r.waves.reduce((n, w) => n + 1 - w.won, 0)) * 1e15) + r.missed * 1e15;
    const seen = new Set<string>();
    let found: FleetResult[] = [];
    /** The best of each mix of ship types: five near copies of one fleet would tell nothing. Only fleets that can beat every wave. */
    const mixes = new Map<string, FleetResult>();
    let late = true;
    const top = (n: number) => [...mixes.values()].sort((a, b) => score(a) - score(b)).slice(0, n);
    const attempt = (part: number[]) => {
      const fleet: Fleet = {};
      ids.forEach((id, i) => { const n = Math.round(most[id]! * Math.max(0, Math.min(1, part[i]!))); if (n) fleet[id] = n; });
      const key = JSON.stringify(fleet);
      if (key === '{}' || seen.has(key)) return;
      seen.add(key);
      const r = simulate(input, fleet, 2);
      found = [...found, r].sort((a, b) => score(a) - score(b)).slice(0, 12);
      const mix = Object.keys(fleet).join();
      if (r.missed < input.waves.length) late = false;
      const best = mixes.get(mix);
      if (r.won && (!best || score(r) < score(best))) mixes.set(mix, r);
    };
    const end = Date.now() + ms;
    const plain: number[][] = [ids.map(() => 1)];
    ids.forEach((_, i) => plain.push(ids.map((_id, k) => (k === i ? 0 : 1)), ids.map((_id, k) => (k === i ? 1 : 0))));
    for (const p of [0.75, 0.5, 0.35, 0.2]) plain.push(ids.map(() => p));
    state = 7;
    let last = Date.now();
    for (let i = 0; i < limit * 3 && seen.size < limit && Date.now() < end; i++) {
      const start = plain[i];
      // The battles reseed the generator: the search walks on its own number.
      state = (Math.imul(i + 1, 2654435761) >>> 0) || 1;
      if (start) attempt(start);
      else {
        const from = found[Math.floor(uniform() ** 2 * found.length)]!.fleet;
        attempt(ids.map((id) => {
          const now = (from[id] ?? 0) / most[id]!;
          const dice = uniform();
          return dice < 0.5 ? now : dice < 0.62 ? 0 : dice < 0.7 ? 1 : now + (uniform() - 0.5) * 0.5;
        }));
      }
      if (Date.now() - last > 250) {
        last = Date.now();
        tell({ tried: seen.size, best: top(5), done: false });
      }
    }
    // Two runs are enough to pick, not to print: the finalists fight again.
    const best = top(10).map((r) => simulate(input, r.fleet, 12)).filter((r) => r.won).sort((a, b) => score(a) - score(b)).slice(0, 5);
    tell({ tried: seen.size, best, done: true, late });
  };
  return { simulate, search };
}

/** What the worker runs: the lab's own readable source and its two orders. */
export const workerSource = (): string => `const lab = (${waveLab.toString()})();
onmessage = ({ data }) => {
  if (data.find) lab.search(data.input, data.fleet, (state) => postMessage(state));
  else postMessage(lab.simulate(data.input, data.fleet, data.times));
};`;
