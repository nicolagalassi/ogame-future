/**
 * What the account's anomalies pay today. Each type has a fixed multiplier m; everything else that moves the MSU
 * per lithium (class, technologies, the Orion resource amplifier…) moves all the types of a mode together: the unit
 * u, with k = m × u. Found on 140 claims of a real account (2026-12-26, docs/ORION-NOTES.md): with u taken away the
 * types fall on whole numbers (12, 13, 14, 18, 20, 25), while u itself went from 0.6 to 1.25 in a month. So a figure learned on another day
 * is only good today once carried from that day's unit to today's.
 */
import { typeM } from '../data/orion-rarity';
import { msu } from './expeditions';
import { median, multKey, orionEvents, waveBonus, type Archive, type Mults, type Rewards } from './orion';

export const UNITS_KEY = 'orion.units';
/** The unit over time, by mode («pve», «pvp»): [when, u], oldest first. */
export type Units = Record<string, [at: number, u: number][]>;
const MAX_POINTS = 400;
/** The multipliers known go from 11 to 25: past this a figure is a misread card, not a type. */
const MAX_M = 40;
const SAME = 0.001;

const modeOfKey = (key: string) => key.slice(key.lastIndexOf('|') + 1);
const nameOfKey = (key: string) => key.slice(0, key.lastIndexOf('|'));
const near = (a: number, b: number, by: number) => Math.abs(a / b - 1) <= by;

export interface PureCard { name: string; mode: string; cost: number; waves: number; rewards: Rewards }

/**
 * Today's k of every type, from the scanner's offers whose rewards are all resources: they give the mode's unit (the
 * middle one, so a misread card does not move it), and the unit gives every type known, those not on screen too.
 * Null when nothing changed.
 */
export function learnYields(mults: Mults, units: Units, cards: readonly PureCard[], now: number): { mults: Mults; units: Units } | null {
  const seen: Record<string, [key: string, k: number][]> = {};
  for (const c of cards) {
    const value = msu(c.rewards);
    const mode = c.mode.trim().toLowerCase();
    if (!c.name || !c.cost || !c.waves || !value || c.rewards.other.length) continue;
    (seen[mode] ??= []).push([multKey(c.name, mode), value / (c.cost * waveBonus(c.waves))]);
  }
  const out = { ...mults };
  const all: Units = { ...units };
  for (const [mode, ks] of Object.entries(seen)) {
    const before = units[mode]?.at(-1)?.[1];
    const mOf = (key: string) => typeM(nameOfKey(key)) ?? (before && mults[key] ? mults[key]! / before : undefined);
    const us = ks.flatMap(([key, k]) => { const m = mOf(key); return m ? [k / m] : []; });
    // No type known yet (a language whose names are not listed): the first offer sets the scale, as a common one.
    const u = us.length ? median(us) : before ?? ks[0]![1] / 13;
    for (const key of Object.keys(out)) {
      if (modeOfKey(key) !== mode) continue;
      const m = mOf(key);
      if (m) out[key] = m * u;
    }
    for (const [key, k] of ks) {
      const m = mOf(key);
      if (m) out[key] = m * u;
      else if (k / u <= MAX_M) out[key] = k;
    }
    if (!before || !near(u, before, SAME)) all[mode] = [...(units[mode] ?? []), [now, u] as [number, number]].slice(-MAX_POINTS);
  }
  const moved = Object.keys(out).some((k) => mults[k] === undefined || !near(out[k]!, mults[k]!, 1e-6));
  return moved || Object.keys(all).some((k) => all[k] !== units[k]) ? { mults: out, units: all } : null;
}

/** The unit's whole story: what the scanner showed, and the claims of known types paid in resources alone. */
export function unitStory(units: Units, archive: Archive, now: number): Units {
  const out: Units = Object.fromEntries(Object.entries(units).map(([k, v]) => [k, [...v]]));
  for (const ev of orionEvents(archive, new Set(), now)) {
    const e = archive.entries[ev.entry];
    if (ev.kind !== 'collect' || !e || !ev.c.cost || ev.c.other.length || Object.keys(ev.c.ships ?? {}).length) continue;
    const m = typeM(e.name);
    const value = msu(ev.c);
    if (m && value) (out[e.mode.trim().toLowerCase()] ??= []).push([ev.c.at, value / (ev.c.cost * waveBonus(e.waves)) / m]);
  }
  for (const v of Object.values(out)) v.sort((a, b) => a[0] - b[0]);
  return out;
}

/** What a figure of `at` is multiplied by to be today's; 1 when the story does not say. */
export function toToday(story: Units, mode: string, at: number): number {
  const pts = story[mode.trim().toLowerCase()];
  if (!pts?.length) return 1;
  let then = pts[0]!;
  for (const p of pts) {
    if (p[0] > at) break;
    then = p;
  }
  return pts.at(-1)![1] / then[1];
}

/** Two devices' stories made one: every point once, in order. */
export function mergeUnits(a: Units, b: Units): Units {
  const out: Units = {};
  for (const mode of new Set([...Object.keys(a), ...Object.keys(b)])) {
    const at = new Map([...(b[mode] ?? []), ...(a[mode] ?? [])].map((p) => [p[0], p]));
    out[mode] = [...at.values()].sort((x, y) => x[0] - y[0]).slice(-MAX_POINTS);
  }
  return out;
}
