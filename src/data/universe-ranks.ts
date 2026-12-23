/**
 * Ranks and points of every player of the universe, from the public API (`/api/highscore.xml?category=1&type=N`),
 * so the targets list shows up-to-date ranks without opening each player's card. The total (type 0) for the
 * ranks; economy, research, military and lifeform (1, 2, 3, 8) for each player's fleet points (engines/military).
 *
 * COMPLIANCE (AGENTS.md §4, §6): read when the targets list is shown (the player's click, or the bar
 * restored with the page), reason 'user-view', public API, no cookies; cached an hour: the game
 * updates the file about hourly. Never on a timer.
 */
import type { NetworkGuard } from '../core/guard';
import type { Store } from '../core/storage';
import { SCORE_TYPES, type ScoreType } from './player-api';

export interface UniverseRanks {
  at: number;
  /** id → [rank, points]. */
  ranks: Record<string, [number, number]>;
}

export const UNIVERSE_RANKS_KEY = 'universe.ranks';
/** Where each type is kept: the total under the old key, the others beside it. */
export const ranksKey = (type: ScoreType): string => (type === 'total' ? UNIVERSE_RANKS_KEY : `${UNIVERSE_RANKS_KEY}.${type}`);
const TTL = 3_600_000;

/** `allowEmpty`: a list with no player is an answer (a universe without lifeforms), not a failure. */
export function parseHighscoreXml(xml: string, now: number, allowEmpty = false): UniverseRanks | null {
  if (!/<highscore[\s>]/.test(xml)) return null;
  const ranks: UniverseRanks['ranks'] = {};
  // A flat list of thousands of <player …/>: read as text, a page's worth of elements is never built.
  for (const [tag] of xml.matchAll(/<player\s[^>]*>/g)) {
    const id = /\sid="([^"]*)"/.exec(tag)?.[1];
    const rank = Number(/\sposition="([^"]*)"/.exec(tag)?.[1]);
    const points = Number(/\sscore="([^"]*)"/.exec(tag)?.[1]);
    if (id && rank > 0) ranks[id] = [rank, Number.isFinite(points) ? Math.floor(points) : 0];
  }
  return Object.keys(ranks).length || allowEmpty ? { at: now, ranks } : null;
}

/** When each file was last asked for on this page: a failed one is not asked again before the hour. */
const asked = new Map<string, number>();

/** The cached ranks of one type when younger than an hour; otherwise asks the API once (at most once an hour per page). */
export async function universeRanks(deps: { guard: NetworkGuard; store: Store; origin: string; now?: number }, type: ScoreType = 'total'): Promise<UniverseRanks | null> {
  const now = deps.now ?? Date.now();
  const key = ranksKey(type);
  const cached = deps.store.get<UniverseRanks | null>(key, null);
  if (cached && now - cached.at < TTL) return cached;
  const ask = `${deps.origin} ${type}`;
  if (now - (asked.get(ask) ?? -Infinity) < TTL) return cached;
  asked.set(ask, now);
  const res = await deps.guard.request(`${deps.origin}/api/highscore.xml?category=1&type=${SCORE_TYPES[type]}`, 'user-view');
  const fresh = res.ok ? parseHighscoreXml(await res.text(), now, type === 'lifeform') : null;
  if (!fresh) return cached;
  deps.store.set(key, fresh);
  return fresh;
}
