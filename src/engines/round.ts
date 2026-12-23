/**
 * The round of a whole target list: M goes through the planets of every player of one list, player by player in the
 * list's order and by coordinates within each, one system per press, each system once however many targets it holds.
 * Pure functions over Future's own data: no DOM, no network. A press is the player's: nothing here moves by itself.
 */
import type { PlanetLine } from './positions';

export interface Round {
  on: boolean;
  /** The list it goes through (a flag, or the players opened lately). */
  tab: string;
  /** The players in the order the list had when the round began: sorting or reading must not shuffle a round under way. */
  order: number[];
  /** Systems ("g:s") shown since the round began. */
  done: string[];
  start: number;
  /** Leave out who cannot be attacked: on vacation or banned. */
  skipAway: boolean;
  /** Leave out what the galaxy showed less than this many minutes before the round began (0: nothing). */
  fresh: number;
}

/** Kept on this device, like the positions it walks. */
export const ROUND_KEY = 'marks.round';
export const FRESH_CHOICES = [0, 15, 60, 360, 1440] as const;

export const loadRound = (stored: Partial<Round> | null): Round => ({
  on: stored?.on ?? false, tab: stored?.tab ?? '', order: stored?.order ?? [], done: stored?.done ?? [], start: stored?.start ?? 0,
  skipAway: stored?.skipAway ?? true, fresh: stored?.fresh ?? 0,
});

export const beginRound = (r: Round, tab: string, order: number[], now: number): Round => ({ ...r, on: true, tab, order, done: [], start: now });

/** The system on screen counts as seen. The same round when it already did. */
export const visit = (r: Round, system: string | null): Round => (!system || r.done.includes(system) ? r : { ...r, done: [...r.done, system] });

export interface Stop {
  player: number;
  system: string;
  coords: string;
}

export interface RoundPlan {
  stops: Stop[];
  done: number;
  /** The first system not shown yet; null when the round is over. */
  next: Stop | null;
  /** Players left out because they are away. */
  away: number;
}

const systemOf = (coords: string): string => coords.slice(0, coords.lastIndexOf(':'));

/**
 * The round as it stands: `players` are the list's players now (one added since goes last, one removed is out),
 * `planets` a player's planets in coordinate order, `away` who is on vacation or banned.
 */
export function planRound(r: Round, players: readonly number[], planets: (id: number) => readonly PlanetLine[], away: (id: number) => boolean): RoundPlan {
  const listed = new Set(players);
  const order = [...r.order.filter((id) => listed.has(id)), ...players.filter((id) => !r.order.includes(id))];
  const done = new Set(r.done);
  const taken = new Set<string>();
  const stops: Stop[] = [];
  let left = 0;
  for (const player of order) {
    if (r.skipAway && away(player)) {
      left++;
      continue;
    }
    for (const p of planets(player)) {
      const system = systemOf(p.coords);
      if (taken.has(system)) continue;
      if (!done.has(system)) {
        const before = p.seen ? r.start - p.seen.at : -1;
        if (before >= 0 && before < r.fresh * 60_000) continue;
      }
      taken.add(system);
      stops.push({ player, system, coords: p.coords });
    }
  }
  return { stops, done: stops.filter((s) => done.has(s.system)).length, next: stops.find((s) => !done.has(s.system)) ?? null, away: left };
}
