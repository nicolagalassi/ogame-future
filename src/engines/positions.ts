/**
 * Positions Future has seen in the galaxy view, as OGLight keeps them: who owns each planet, the
 * moon, the debris and the activity, with the time of the reading. The public API lists a player's
 * planets only once a week; this memory adds the colonies seen since and drops the ones gone.
 *
 * Kept only for the positions the player cares about (marked or lately opened players, and the
 * positions the API still gives them) and for the ones already kept, so that an emptied position is noticed.
 * Pure functions over Future's own data: no DOM, no network.
 */
import type { Activity } from '../data/galaxy';

/** A position's activity as remembered: the game's reading, or '?' when the source did not say (OStats Sync). */
export type SeenActivity = Activity | '?';

export interface Seen {
  /** Owner's id when last seen; 0 = the position was empty. */
  player: number;
  /** Planet name. */
  name: string;
  moon: boolean;
  /** Debris on the position: metal + crystal + deuterium. */
  debris: number;
  /** Activity of the planet and of the moon. */
  act: [SeenActivity, SeenActivity];
  at: number;
  /** Debris and time of the reading before this one, when the debris has changed since. */
  was?: { debris: number; at: number };
  /** Taken from the team's PTRE, not seen here: its activity is not known. */
  ptre?: boolean;
  /**
   * Taken from the player's OStats Sync teams, not seen here: owner, moon, debris and activity as a team
   * member's tool read them at `at` ('?' where it did not say).
   */
  ostats?: boolean;
}

export type Positions = Record<string, Seen>;

export const POSITIONS_KEY = 'positions';
/**
 * Since when the galaxy readings can be trusted (ms). Before 1.35.17 a fast move could store a system under the next
 * one's coordinates (issue 449): a planet set aside by such a reading goes back in the list, to be checked again.
 */
export const POSITIONS_SURE_KEY = 'positions.sure';
const MAX = 4000;

export interface SeenRow {
  position: number;
  playerId: number | null;
  planetId: number | null;
  planetName: string;
  moonId: number | null;
  debris: number;
  activity: { planet: Activity; moon: Activity };
}

/**
 * Takes the system on screen into the memory. `keep` says which owners or positions are worth keeping.
 * Returns null when nothing changed (no write needed).
 */
export function recordSystem(db: Positions, galaxy: number, system: number, rows: SeenRow[], keep: (playerId: number, coords: string) => boolean, now: number): Positions | null {
  let next: Positions | null = null;
  const put = (coords: string, seen: Seen | null) => {
    next ??= { ...db };
    if (seen) next[coords] = seen;
    else delete next[coords];
  };
  const byPos = new Map(rows.map((r) => [r.position, r]));
  for (let p = 1; p <= 15; p++) {
    const coords = `${galaxy}:${system}:${p}`;
    const r = byPos.get(p);
    const owner = r?.planetId && r.playerId ? r.playerId : 0;
    if (owner && (keep(owner, coords) || db[coords])) {
      const old = db[coords];
      const debris = Math.round(r!.debris);
      // The same table read twice (a player flagged on it) is one look, not two.
      const was = old?.player !== owner ? undefined : old.at === now ? old.was : old.debris !== debris ? { debris: old.debris, at: old.at } : undefined;
      put(coords, { player: owner, name: r!.planetName, moon: !!r!.moonId, debris, act: [r!.activity.planet, r!.moonId ? r!.activity.moon : null], at: now, ...(was ? { was } : {}) });
    } else if (!owner && (db[coords] || keep(0, coords))) {
      // Emptied (or destroyed): remembered as empty until the API stops listing it. `keep(0, …)` asks
      // for positions never stored that the API still gives to a player the player follows. One already known
      // empty takes the new time: it has been checked again.
      put(coords, { player: 0, name: '', moon: false, debris: Math.round(r?.debris ?? 0), act: [null, null], at: now });
    }
  }
  if (!next) return null;
  const all: Positions = next;
  const keys = Object.keys(all);
  if (keys.length > MAX) for (const k of keys.sort((a, b) => all[a]!.at - all[b]!.at).slice(0, keys.length - MAX)) delete all[k];
  return all;
}

export interface PlanetLine {
  coords: string;
  name: string;
  moon: boolean;
  /** The galaxy reading, when Future has one for this owner. */
  seen: Seen | null;
  /** True when only the galaxy view knows it (newer than the API). */
  fresh: boolean;
  /** Not sure it is still theirs: the galaxy must show it again (a doubtful old reading, or the API stopped listing it). */
  recheck: boolean;
}

export const coordsValue = (c: string): number => c.split(':').reduce((s, n) => s * 1000 + Number(n), 0);

/**
 * M in the side bar: the first coordinates after the system on screen ("g:s"), round to the first. Every
 * planet of the system on screen is skipped, so a planet gone from that system (listed apart) does not
 * send the round back to the start. Null for an empty list.
 */
export function nextCoords(list: readonly string[], here: string | null): string | null {
  if (!list.length) return null;
  const sorted = [...list].sort((a, b) => coordsValue(a) - coordsValue(b));
  if (!here) return sorted[0]!;
  const limit = coordsValue(`${here}:999`);
  return sorted.find((c) => coordsValue(c) > limit) ?? sorted[0]!;
}

type PlayerApi = { at: number; updated?: number; planetsSince?: number; planets?: { coords: string; name: string; moon: unknown }[] } | null;

/**
 * The galaxy beats the API until the API's planet list changes (its weekly release): a position seen
 * empty, or someone else's, after the list last changed is not this player's any more.
 */
const listedAt = (api: PlayerApi): number => api?.planetsSince ?? api?.updated ?? api?.at ?? 0;
function lostSince(api: PlayerApi): (id: number, seen: Seen | undefined) => boolean {
  const listAt = listedAt(api);
  return (id, seen) => !!seen && seen.player !== id && seen.at > listAt;
}
/** A reading of Future's own from before `sure` proves nothing (a team's reading was never wrong that way). */
const doubtful = (seen: Seen | undefined, sure: number): boolean => !!seen && !seen.ptre && !seen.ostats && seen.at < sure;

/**
 * A player's planets: the API list, minus the positions the galaxy has shown empty or owned by
 * someone else since that list last changed, plus the ones the galaxy has shown and the API does not list yet. In coordinate order.
 */
export function planetsOf(id: number, api: PlayerApi, db: Positions, sure = 0): PlanetLine[] {
  const out = new Map<string, PlanetLine>();
  const apiAt = api?.updated ?? api?.at ?? 0;
  const lost = lostSince(api);
  for (const p of api?.planets ?? []) {
    const seen = db[p.coords];
    const gone = lost(id, seen);
    if (gone && !doubtful(seen, sure)) continue;
    out.set(p.coords, { coords: p.coords, name: seen?.player === id ? seen.name || p.name : p.name, moon: seen?.player === id && seen.at > apiAt ? seen.moon : !!p.moon, seen: seen?.player === id ? seen : null, fresh: false, recheck: gone });
  }
  for (const [coords, seen] of Object.entries(db)) {
    if (seen.player === id && !out.has(coords)) out.set(coords, { coords, name: seen.name, moon: seen.moon, seen, fresh: true, recheck: !!api && seen.at < listedAt(api) });
  }
  return [...out.values()].sort((a, b) => coordsValue(a.coords) - coordsValue(b.coords));
}

/** `planetsOf` for many players at once: the memory is gone through once, not once per player. */
export function planetsByPlayer(db: Positions, sure = 0): (id: number, api: PlayerApi) => PlanetLine[] {
  const own = new Map<number, Positions>();
  for (const [coords, seen] of Object.entries(db)) {
    if (!seen.player) continue;
    const mine = own.get(seen.player) ?? {};
    mine[coords] = seen;
    own.set(seen.player, mine);
  }
  return (id, api) => {
    const part: Positions = { ...own.get(id) };
    for (const p of api?.planets ?? []) if (db[p.coords]) part[p.coords] = db[p.coords]!;
    return planetsOf(id, api, part, sure);
  };
}

export interface GoneLine {
  coords: string;
  /** The planet's name in the API's list. */
  name: string;
  moon: boolean;
  /** What the galaxy showed there: empty (player 0) or someone else's. */
  seen: Seen;
}

/**
 * The planets planetsOf leaves out: the API still gives them to the player, but the galaxy has shown the
 * position empty (destroyed, abandoned, relocated) or someone else's since. In coordinate order.
 */
export function gonePlanetsOf(id: number, api: PlayerApi, db: Positions, sure = 0): GoneLine[] {
  const lost = lostSince(api);
  const out: GoneLine[] = [];
  for (const p of api?.planets ?? []) {
    const seen = db[p.coords];
    if (seen && lost(id, seen) && !doubtful(seen, sure)) out.push({ coords: p.coords, name: p.name, moon: !!p.moon, seen });
  }
  return out.sort((a, b) => coordsValue(a.coords) - coordsValue(b.coords));
}

/** Short age of a reading: "5m", "3h", "2g" (the unit letters come from the caller). */
export function ageParts(ms: number): { n: number; unit: 'm' | 'h' | 'd' } {
  const min = Math.max(0, Math.floor(ms / 60_000));
  if (min < 60) return { n: min, unit: 'm' };
  if (min < 48 * 60) return { n: Math.floor(min / 60), unit: 'h' };
  return { n: Math.floor(min / 1440), unit: 'd' };
}
