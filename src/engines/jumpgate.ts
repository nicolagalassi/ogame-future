/**
 * Jump gate recharge: after a jump both moons (departure and arrival) wait before the next one.
 * The time is OGLight's fit of the game's table, in minutes: 0.25·L² − 7.57·L + 67.34, divided by
 * the universe's war fleet speed (level 1 ≈ 60 min, level 15 ≈ 10 min at speed 1). The fit turns
 * upward past level 15, so higher levels count as 15. ASSUMPTION: not read from the game itself.
 * Pure: the caller records the jump (modules/fleet/jumpgate.ts) and shows the time left.
 */

/** Moon id → when its gate is ready again (local clock, ms). */
export type GateTimers = Record<string, number>;
export const GATE_KEY = 'jumpgate.ready';
const LEVEL_CAP = 15;

/** How long a gate of this level recharges, in ms; null when the level is not known. */
export function gateCooldownMs(level: number | null | undefined, warSpeed: number): number | null {
  if (!level || !Number.isFinite(level) || level < 1) return null;
  const l = Math.min(Math.floor(level), LEVEL_CAP);
  const minutes = 0.25 * l * l - 7.57 * l + 67.34;
  return Math.round((minutes / (warSpeed > 0 ? warSpeed : 1)) * 60_000);
}

/** The timers still running at `now`. */
export function liveTimers(timers: GateTimers | null | undefined, now: number): GateTimers {
  const out: GateTimers = {};
  for (const [id, until] of Object.entries(timers ?? {})) if (until > now) out[id] = until;
  return out;
}

/** The timers after a jump at `now` between these moons (a moon whose level is unknown is left out). */
export function afterJump(timers: GateTimers | null | undefined, now: number, moons: { id: number; level: number | null }[], warSpeed: number): GateTimers {
  const out = liveTimers(timers, now);
  for (const { id, level } of moons) {
    const ms = gateCooldownMs(level, warSpeed);
    if (id > 0 && ms) out[String(id)] = now + ms;
  }
  return out;
}

/** Time left as a clock: "9:05", "1:00:01". */
export function gateClock(until: number, now: number): string {
  const s = Math.max(0, Math.ceil((until - now) / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const ss = String(s % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`;
}

/** The same in one unit, for a line shared with fleets in flight: "13m", under a minute "0:45". */
export function gateShort(until: number, now: number): string {
  const s = Math.max(0, Math.ceil((until - now) / 1000));
  return s < 60 ? `0:${String(s).padStart(2, '0')}` : `${Math.ceil(s / 60)}m`;
}
