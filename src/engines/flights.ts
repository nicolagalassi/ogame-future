/**
 * What «Simulate waves» foretold of a fleet, beside what then happened to it. Kept from the moment the player
 * prepares the fleet; the ships and the fuel are those of the fleet the game accepted, the losses those of the
 * battle reports in Orion's archive. Pure functions: no DOM, no network (AGENTS.md §1.9).
 */
import { msu, unitsValue } from './expeditions';
import type { Battle } from './orion';
import type { Fleet, WaveInput, WaveResult } from './wave-sim';

export const FLIGHTS_KEY = 'orion.flights';
const HOUR = 3_600_000;
const KEEP = 60;
/** A fleet prepared and not sent by then was given up. */
const GIVEN_UP = 2 * HOUR;
/** The report's time and the wave's, read from the page, are this close. */
const SAME_WAVE = 10 * 60_000;

/** One wave foretold, MSU: the cheapest, the average and the dearest run; `worn`: the average if hulls stay damaged. */
export interface Foretold { low: number; mean: number; high: number; worn: number }
export interface Flight {
  /** When it was prepared, and when the game accepted it (0: not yet). */
  asked: number;
  sent: number;
  coords: string;
  name: string;
  ships: Fleet;
  /** The player sent other ships than those simulated. */
  changed?: boolean;
  /** Deuterium foretold, and the fleet page's own when it left. */
  deut: number;
  used: number;
  waves: { n: number; at: number }[];
  /** What it takes to work the figures out for the ships really sent; gone once they are. */
  input?: WaveInput;
  sim?: Foretold[];
}
export type Flights = Record<string, Flight>;

const newest = (all: Flights): Flights => Object.fromEntries(Object.entries(all).sort((a, b) => b[1].asked - a[1].asked).slice(0, KEEP));

/** A fleet prepared: those never sent are dropped. */
export function keepFlight(all: Flights, f: Flight): Flights {
  const kept = Object.fromEntries(Object.entries(all).filter(([, x]) => x.sent || f.asked - x.asked < GIVEN_UP));
  return newest({ ...kept, [`${f.asked}|${f.coords}`]: f });
}

/** The game accepted a fleet: the last one prepared for those coordinates is that one. Null when none was. */
export function noteSent(all: Flights, s: { at: number; coords: string; ships: Fleet; deut: number; seconds: number }): Flights | null {
  const id = Object.keys(all).filter((k) => !all[k]!.sent && all[k]!.coords === s.coords && s.at - all[k]!.asked < GIVEN_UP).sort((a, b) => all[b]!.asked - all[a]!.asked)[0];
  if (!id) return null;
  const f = all[id]!;
  const there = s.at + s.seconds * 1000;
  // A wave that strikes before the fleet lands is not one of its battles.
  const met = f.waves.map((w) => w.at >= there);
  const same = [...new Set([...Object.keys(f.ships), ...Object.keys(s.ships)])].every((k) => (f.ships[k] ?? 0) === (s.ships[k] ?? 0));
  const next: Flight = { ...f, sent: s.at, ships: s.ships, used: s.deut, waves: f.waves.filter((_, i) => met[i]), ...(same ? {} : { changed: true }), ...(f.input ? { input: { ...f.input, flight: null, waves: f.input.waves.filter((_, i) => met[i]) } } : {}) };
  return { ...all, [id]: next };
}

/** The figures worked out for the ships sent: with the hulls repaired between waves, and without. */
export const foretold = (fresh: WaveResult[], worn: WaveResult[]): Foretold[] => fresh.map((w, i) => ({ low: Number.isFinite(w.low) ? w.low : 0, mean: w.msu, high: w.high, worn: worn[i]?.msu ?? w.msu }));

export const mergeFlights = (mine: Flights, theirs: Flights): Flights => {
  const known = (f: Flight) => (f.sent ? 2 : 0) + (f.sim ? 1 : 0);
  const out = { ...theirs };
  for (const [id, f] of Object.entries(mine)) if (!out[id] || known(f) >= known(out[id])) out[id] = f;
  return newest(out);
};

export interface Compared {
  /** What each wave really cost, MSU; null: its report was not read. */
  real: (number | null)[];
  /** The waves with both figures added up. */
  sim: number;
  lost: number;
  /** Of those, the ones between the cheapest and the dearest run. */
  inside: number;
  known: number;
}
const between = (v: number, s: Foretold) => v >= s.low * 0.999 && v <= s.high * 1.001;

export function compare(f: Flight, battles: Battle[]): Compared {
  const near = battles.filter((b) => b.coords === f.coords);
  const real = f.waves.map((w) => {
    const b = near.filter((x) => Math.abs(x.at - w.at) < SAME_WAVE).sort((x, y) => Math.abs(x.at - w.at) - Math.abs(y.at - w.at))[0];
    return b ? msu(unitsValue(Object.fromEntries(Object.entries(b.lost).map(([k, n]) => [Number(k), n])))) : null;
  });
  const out: Compared = { real, sim: 0, lost: 0, inside: 0, known: 0 };
  real.forEach((v, i) => {
    const s = f.sim?.[i];
    if (v === null || !s) return;
    out.known++;
    out.sim += s.mean;
    out.lost += v;
    if (between(v, s)) out.inside++;
  });
  return out;
}

/** Below this many battles a share would say nothing. */
export const ENOUGH = 20;
/**
 * The simulator's mark over every fleet: the share of the battles that fell where it said. And whether the hulls
 * are repaired between waves: which of the two reckonings came closer, over the battles where they differ.
 */
export function mark(all: Flights, battles: Battle[]): { known: number; inside: number; hulls: 'repaired' | 'worn' | null } {
  let known = 0;
  let inside = 0;
  let told = 0;
  let fresh = 0;
  let worn = 0;
  for (const f of Object.values(all)) {
    if (!f.sent || !f.sim) continue;
    const c = compare(f, battles);
    known += c.known;
    inside += c.inside;
    c.real.forEach((v, i) => {
      const s = f.sim![i]!;
      if (v === null || Math.abs(s.worn - s.mean) < s.mean * 0.02) return;
      told++;
      fresh += Math.abs(v - s.mean) / Math.max(1, s.mean);
      worn += Math.abs(v - s.worn) / Math.max(1, s.mean);
    });
  }
  return { known, inside, hulls: told < ENOUGH ? null : fresh <= worn ? 'repaired' : 'worn' };
}
