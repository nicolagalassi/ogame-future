/**
 * The round of a whole target list: M goes through the planets of every player of one list, player by player in the
 * list's order and by coordinates within each, one system per press. Every system of every player, whenever it was last
 * seen: one shared by two targets comes up in the turn of each (Nicola, 2026-12-24).
 * Pure functions over Future's own data: no DOM, no network. A press is the player's: nothing here moves by itself.
 */
import type { PlanetLine } from './positions';

export interface Round {
  on: boolean;
  /** The list it goes through (a flag, or the players opened lately). */
  tab: string;
  /** The players in the order the list had when the round began: sorting or reading must not shuffle a round under way. */
  order: number[];
  /** Stops ("player g:s") made since the round began. */
  done: string[];
  /** The stop M asked the game for, until its system is drawn. */
  going: string | null;
  start: number;
  /** Leave out who cannot be attacked: on vacation or banned. */
  skipAway: boolean;
}

/** Kept on this device, like the positions it walks. */
export const ROUND_KEY = 'marks.round';

export const loadRound = (stored: Partial<Round> | null): Round => ({
  on: stored?.on ?? false, tab: stored?.tab ?? '', order: stored?.order ?? [], done: stored?.done ?? [], going: stored?.going ?? null, start: stored?.start ?? 0,
  skipAway: stored?.skipAway ?? true,
});

export const beginRound = (r: Round, tab: string, order: number[], now: number): Round => ({ ...r, on: true, tab, order, done: [], going: null, start: now });

export interface Stop {
  player: number;
  system: string;
  coords: string;
}

const keyOf = (s: Stop): string => `${s.player} ${s.system}`;

/** M asked the game for this stop. */
export const goTo = (r: Round, stop: Stop): Round => ({ ...r, going: keyOf(stop) });

/** This stop is made. */
export const visit = (r: Round, stop: Stop): Round => ({ ...r, done: [...r.done, keyOf(stop)], going: null });

/** The galaxy drew a system: the stop asked for is made if it is that one. Any other was opened by hand and keeps its turn. */
export const arrive = (r: Round, system: string | null): Round =>
  (r.going && system && r.going.endsWith(` ${system}`) ? { ...r, done: [...r.done, r.going], going: null } : r);

/** The stop on screen: of the players who share the system, the one whose turn came last. */
export const stopAt = (r: Round, stops: readonly Stop[], system: string | null): Stop | undefined => {
  const here = stops.filter((s) => s.system === system);
  return here.reduce<Stop | undefined>((a, b) => (a && r.done.indexOf(keyOf(a)) >= r.done.indexOf(keyOf(b)) ? a : b), undefined);
};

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
  const stops: Stop[] = [];
  let left = 0;
  for (const player of order) {
    if (r.skipAway && away(player)) {
      left++;
      continue;
    }
    const taken = new Set<string>();
    for (const p of planets(player)) {
      const system = systemOf(p.coords);
      if (taken.has(system)) continue;
      taken.add(system);
      stops.push({ player, system, coords: p.coords });
    }
  }
  return { stops, done: stops.filter((s) => done.has(keyOf(s))).length, next: stops.find((s) => !done.has(keyOf(s))) ?? null, away: left };
}
