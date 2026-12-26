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
    const pts = units[mode] ?? [];
    const last = pts.at(-1);
    const point: [number, number] = [now, u];
    if (!last || !near(u, last[1], SAME)) all[mode] = [...pts, point].slice(-MAX_POINTS);
    // Still the same an hour later: said again, or a claim made meanwhile under another class would pass for today's.
    else if (now - last[0] > 3_600_000) all[mode] = [...(pts.length > 1 && near(pts.at(-2)![1], u, SAME) ? pts.slice(0, -1) : pts), point].slice(-MAX_POINTS);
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

// ---------- where a × comes from ----------

/** MSU per lithium of a multiplier of 1, before class, bonuses and waves (docs/ORION-NOTES.md). */
export const BASE_YIELD = 0.306;

export interface YieldParts {
  /** What the mode and the class multiply by: PvP 2, PvE 1; with the General 2 + 2(1 + b), 1 + 0.5(1 + b). */
  modeX: number;
  /** All the bonuses to the rewards together: they add up. */
  bonus: number;
  /** Of which the active Orion resource amplifier; 0 when none is known. */
  item: number;
  /** Of which the control centre's buildings; 0 when not known. */
  lab: number;
}

/**
 * The account's part of a ×, taken from the unit read on the offers: what mode and class do not explain are bonuses.
 * `boost`: the class booster of the lifeforms. Null when the figures do not add up (a class changed since they were read).
 */
export function yieldParts(u: number | undefined, mode: string, general: boolean, boost: number, item: number, lab = 0): YieldParts | null {
  if (!u) return null;
  const modeX = modeFactor(mode, general, boost);
  const bonus = u / BASE_YIELD / modeX - 1;
  if (bonus < -0.02 || bonus > 5) return null;
  const amp = item > 0 && item <= bonus + 0.02 ? item : 0;
  return { modeX, bonus: Math.max(0, bonus), item: amp, lab: lab > 0 && amp + lab <= bonus + 0.02 ? lab : 0 };
}
const modeFactor = (mode: string, general: boolean, boost: number) =>
  mode.trim().toLowerCase() === 'pvp' ? 2 + (general ? 2 * (1 + boost) : 0) : 1 + (general ? 0.5 * (1 + boost) : 0);

/** The control centre's buildings: metal, crystal and deuterium rewards; ships. */
export const LAB_RES = [4003, 4004, 4006];
export const LAB_SHIPS = [4001];
/** +0.2% a level, every planet's added up (the game's own summary: 15 planets at level 15 make 45%). Null: levels not known. */
export function labBonus(bodies: readonly { levels: Record<string, number> }[], ids: readonly number[]): number | null {
  if (!bodies.some((b) => ids.some((id) => b.levels[id] !== undefined))) return null;
  return bodies.reduce((sum, b) => sum + ids.reduce((s, id) => s + (b.levels[id] ?? 0), 0), 0) * 0.002 / ids.length;
}

/** The unit the bonuses read from the game make, mode by mode. */
export const expectedUnits = (general: boolean, boost: number, bonus: number): Record<string, number> =>
  Object.fromEntries(['pve', 'pvp'].map((mode) => [mode, BASE_YIELD * modeFactor(mode, general, boost) * (1 + bonus)]));

/**
 * How recent the sum of the bonuses is: as its oldest reading (one left behind makes the whole sum old), or as the
 * last amplifier that ended since.
 */
export const knownSince = (readAt: readonly number[], ends: readonly (number | null)[], now: number): number =>
  Math.max(Math.min(...readAt), ...ends.map((e) => (e && e <= now ? e : 0)));

/**
 * The bonuses were read at `changedAt` and nothing was seen since: the unit they make stands in until an offer or a claim
 * says otherwise (an observation always wins over the sum). Null when there is nothing to change.
 */
export function followBonuses(mults: Mults, units: Units, story: Units, expected: Record<string, number>, changedAt: number): { mults: Mults; units: Units } | null {
  const out = { ...mults };
  const all: Units = { ...units };
  let moved = false;
  for (const [mode, u] of Object.entries(expected)) {
    const last = story[mode]?.at(-1);
    if (last && (last[0] >= changedAt || near(last[1], u, 0.005))) continue;
    moved = true;
    all[mode] = [...(units[mode] ?? []), [changedAt, u] as [number, number]].slice(-MAX_POINTS);
    for (const key of Object.keys(out)) {
      if (modeOfKey(key) !== mode) continue;
      const m = typeM(nameOfKey(key));
      if (m) out[key] = m * u;
      else if (last) out[key] = (out[key]! * u) / last[1];
    }
  }
  return moved ? { mults: out, units: all } : null;
}

// ---------- why the yield moved ----------

export const LOG_KEY = 'orion.log';
/**
 * What the account was, written down only when it changes: by field, [when it was read, value], oldest first. Each
 * value carries the time of its own reading, so a device with an old one puts it in its place, not on top.
 * cls: character class; res, ships: Orion amplifiers; lab: control centre; boost: the lifeforms' bonus to the General;
 * scan: the best scanner's level (it changes the offers, not the yield).
 */
export type LogField = 'cls' | 'res' | 'ships' | 'lab' | 'boost' | 'scan';
export type AccountLog = Partial<Record<LogField, [at: number, v: number][]>>;
const LOG_POINTS = 200;

const tidy = (pts: [number, number][]): [number, number][] =>
  [...pts].sort((a, b) => a[0] - b[0] || a[1] - b[1]).filter((p, i, all) => !i || Math.abs(p[1] - all[i - 1]![1]) > 1e-9).slice(-LOG_POINTS);

/** The readings of a page put in the log; null when nothing is new. */
export function noteAccount(log: AccountLog, readings: readonly (readonly [field: LogField, at: number, v: number])[]): AccountLog | null {
  const out: AccountLog = { ...log };
  let moved = false;
  for (const [k, at, v] of readings) {
    if (!Number.isFinite(at) || !Number.isFinite(v)) continue;
    const pts = out[k] ?? [];
    const next = tidy([...pts, [at, v]]);
    if (JSON.stringify(next) === JSON.stringify(pts)) continue;
    out[k] = next;
    moved = true;
  }
  return moved ? out : null;
}

/** Two devices' logs made one: every change of both, in order, each once. */
export function mergeLog(a: AccountLog, b: AccountLog): AccountLog {
  const out: AccountLog = {};
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)]) as Set<LogField>) out[k] = tidy([...(a[k] ?? []), ...(b[k] ?? [])]);
  return out;
}

export interface AccountState { general: boolean; boost: number; lab: number; item: number }
/** «growth»: the control centre or the lifeforms, the figures fit both. */
export type Cause = 'class' | 'item' | 'lab' | 'boost' | 'growth' | 'scan';
export interface YieldChange {
  at: number;
  /** The unit before and after; null for a change that does not touch the yield. */
  from: number | null;
  to: number | null;
  /** Empty: not known. */
  causes: { cause: Cause; from: number; to: number }[];
  /** Read from the game (true) or worked out from the figures (false). */
  sure: boolean;
}

/** The amplifiers the game sells. */
export const AMPLIFIERS = [0, 0.1, 0.15, 0.2, 0.25, 0.3, 0.35, 0.4];
/** A change this big is a change of the account; under it, the slow growth of buildings and technologies. */
const JUMP = 0.01;
const MAX_BOOST = 0.6;
const HOUR = 3_600_000;
const CAUSE: Partial<Record<LogField, Cause>> = { cls: 'class', res: 'item', lab: 'lab', boost: 'boost', scan: 'scan' };

/**
 * Every jump of the yield with what made it, oldest first. The log says it when it saw it; before there was one, the
 * figures do: from today's known account back, a jump is explained only when a single change gives exactly that yield.
 */
export function yieldChanges(points: readonly [number, number][], mode: string, today: AccountState | null, log: AccountLog): YieldChange[] {
  const unit = (s: AccountState) => BASE_YIELD * modeFactor(mode, s.general, s.boost) * (1 + s.lab + s.item);
  const boostFor = (u: number, s: AccountState) => {
    const x = u / BASE_YIELD / (1 + s.lab + s.item);
    return mode.trim().toLowerCase() === 'pvp' ? (x - 2) / 2 - 1 : (x - 1) / 0.5 - 1;
  };
  const labFor = (u: number, s: AccountState) => u / BASE_YIELD / modeFactor(mode, s.general, s.boost) - 1 - s.item;
  const okBoost = (b: number) => b > -0.01 && b <= MAX_BOOST;
  /** The slow growth: the lifeforms' bonus takes it, or the control centre once that is at nothing. */
  const settle = (u: number, s: AccountState): AccountState | null => {
    const b = boostFor(u, s);
    if (s.general && okBoost(b)) return { ...s, boost: Math.max(0, b) };
    const lab = labFor(u, s.general ? { ...s, boost: 0 } : s);
    return lab > -0.01 && lab <= s.lab + 0.02 ? { ...s, boost: s.general ? 0 : s.boost, lab: Math.max(0, lab) } : null;
  };
  const at = (k: LogField, t: number) => (log[k] ?? []).filter((p) => p[0] <= t).at(-1)?.[1];
  const said = (k: LogField, from: number, to: number) => (log[k] ?? []).flatMap((p, i, all) => (i && p[0] > from && p[0] <= to ? [{ at: p[0], from: all[i - 1]![1], to: p[1] }] : []));
  const used = new Set<string>();
  const out: YieldChange[] = [];
  let state = today && points.length && near(unit(today), points.at(-1)![1], 0.015) ? today : null;
  for (let i = points.length - 1; i > 0; i--) {
    const [t0, u0] = points[i - 1]!;
    const [t1, u1] = points[i]!;
    if (Math.abs(u1 / u0 - 1) <= JUMP) {
      state = state && settle(u0, state);
      continue;
    }
    // Days without a scan: more than one thing may have changed, the figures alone would name the wrong one.
    const after: AccountState | null = t1 - t0 <= 72 * HOUR ? state : null;
    // The game's own word: it may be read a little after the offers that already show it.
    const until = Math.min(t1 + 24 * HOUR, points[i + 1]?.[0] ?? Infinity);
    const seen = (['cls', 'res', 'lab', 'boost'] as const).flatMap((k) => { const c = said(k, t0 - HOUR, Math.max(until, t1)); return c.length ? [{ k, from: c[0]!.from, to: c.at(-1)!.to, all: c }] : []; });
    if (seen.length) {
      const was = (k: LogField) => seen.find((c) => c.k === k)?.from ?? at(k, t1);
      const [cls, res, lab, boost] = [was('cls'), was('res'), was('lab'), was('boost')];
      if (cls !== undefined && res !== undefined && lab !== undefined && boost !== undefined) {
        const before = { general: cls === 2, item: res, lab, boost };
        if (near(unit(before), u0, 0.02)) {
          for (const c of seen) for (const x of c.all) used.add(`${c.k}${x.at}`);
          out.push({ at: t1, from: u0, to: u1, sure: true, causes: seen.map((c) => ({ cause: CAUSE[c.k]!, from: c.from, to: c.to })) });
          state = before;
          continue;
        }
      }
    }
    const fits: { cause: Cause; from: number; to: number; before: AccountState }[] = [];
    if (after) {
      const { general, item, lab, boost } = after;
      const b = boostFor(u0, after);
      if (general) {
        if (near(BASE_YIELD * modeFactor(mode, false, 0) * (1 + lab + item), u0, 0.01)) fits.push({ cause: 'class', from: 0, to: 2, before: { ...after, general: false } });
        if (okBoost(b)) fits.push({ cause: 'boost', from: Math.max(0, b), to: boost, before: { ...after, boost: Math.max(0, b) } });
      } else {
        const g = boostFor(u0, { ...after, general: true });
        if (okBoost(g)) fits.push({ cause: 'class', from: 2, to: 0, before: { ...after, general: true, boost: Math.max(0, g) } });
      }
      for (const a of AMPLIFIERS) {
        if (Math.abs(a - item) < 0.001) continue;
        const s = { ...after, item: a };
        const same = general ? Math.abs(boostFor(u0, s) - boost) <= 0.012 : near(unit(s), u0, 0.01);
        if (same) fits.push({ cause: 'item', from: a, to: item, before: general ? { ...s, boost: Math.max(0, boostFor(u0, s)) } : s });
      }
      const l = labFor(u0, after);
      // Buildings only grow.
      if (l > -0.01 && l < lab) fits.push({ cause: 'lab', from: Math.max(0, l), to: lab, before: { ...after, lab: Math.max(0, l) } });
    }
    // A class or an amplifier gives one yield and no other: matched, it goes before the bonuses that can be any figure.
    const exact = fits.filter((f) => f.cause === 'class' || f.cause === 'item');
    const free = fits.filter((f) => !exact.includes(f));
    const one = exact.length ? (exact.length === 1 ? exact[0]! : null) : free.length === 2 ? { ...free.find((f) => f.cause === 'boost')!, cause: 'growth' as const } : free[0] ?? null;
    out.push({ at: t1, from: u0, to: u1, sure: false, causes: one ? [{ cause: one.cause, from: one.from, to: one.to }] : [] });
    state = one?.before ?? null;
  }
  // What the log saw and no jump shows: a class tried between two scans, a better scanner.
  const from = points[0]?.[0] ?? 0;
  for (const k of ['cls', 'res', 'scan'] as const)
    for (const c of said(k, from, Infinity)) if (!used.has(`${k}${c.at}`)) out.push({ at: c.at, from: null, to: null, sure: true, causes: [{ cause: CAUSE[k]!, from: c.from, to: c.to }] });
  return out.sort((a, b) => a.at - b.at);
}
