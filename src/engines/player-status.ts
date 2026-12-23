/**
 * A player's status (vacation, inactive, banned…) from the two places Future reads it: the galaxy the game drew
 * and the universe's public list (players.xml, renewed daily). The newest wins, also when it says «active again».
 * Pure functions over Future's own data: no DOM, no network.
 */
import { statusNames, type UniversePlayers } from '../data/universe-players';

/** Player id → the status the galaxy showed (empty: active) and when. */
export type SeenStatuses = Record<string, { s: string[]; at: number }>;
export const PLAYER_STATUS_KEY = 'player.status';
const MAX = 1000;
const DAY = 24 * 3_600_000;

/** The public list's letters, in the order it writes them. */
const LETTERS: [string, string][] = [['vacation', 'v'], ['banned', 'b'], ['longinactive', 'I'], ['inactive', 'i'], ['outlaw', 'o'], ['admin', 'a']];
const lettersOf = (names: readonly string[]): string => LETTERS.filter(([n]) => names.includes(n)).map(([, l]) => l).join('');

/** Takes the statuses of the system on screen, for the players worth keeping. Null when there is nothing to write. */
export function recordStatuses(db: SeenStatuses, rows: readonly { playerId: number | null; statuses: readonly string[] }[], keep: (id: number) => boolean, at: number): SeenStatuses | null {
  let next: SeenStatuses | null = null;
  for (const r of rows) {
    if (!r.playerId || !keep(r.playerId) || (db[String(r.playerId)]?.at ?? 0) >= at) continue;
    next ??= { ...db };
    next[String(r.playerId)] = { s: LETTERS.map(([n]) => n).filter((n) => r.statuses.includes(n)), at };
  }
  if (!next) return null;
  const all: SeenStatuses = next;
  const ids = Object.keys(all);
  if (ids.length > MAX) for (const id of ids.sort((a, b) => all[a]!.at - all[b]!.at).slice(0, ids.length - MAX)) delete all[id];
  return all;
}

/** What is known of a player now. `at` 0: nobody said anything. `galaxy`: the galaxy's reading won. */
export function statusOf(id: number, seen: SeenStatuses, list: UniversePlayers | null): { names: string[]; letters: string; at: number; galaxy: boolean } {
  const mine = seen[String(id)];
  // A list saved before 1.35.17 does not say when the game wrote it: up to a day before it was read.
  const listAt = list ? list.updated ?? list.at - DAY : -Infinity;
  if (mine && mine.at > listAt) return { names: mine.s, letters: lettersOf(mine.s), at: mine.at, galaxy: true };
  const names = statusNames(list?.players[String(id)]?.[1] ?? '');
  return { names, letters: lettersOf(names), at: list ? Math.max(0, listAt) : 0, galaxy: false };
}
