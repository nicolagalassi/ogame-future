/**
 * Points and ranks read on the game's highscore page, kept per player and category with the time of
 * the reading. The public API's player file changes about once an hour; what the player saw on the
 * highscore since is newer, so the player sheet and card show it instead, category by category.
 * Pure functions over Future's own data: no DOM, no network.
 */
import type { PlayerScores, ScoreType } from '../data/player-api';

export const RANKS_KEY = 'hs.ranks';
/** Players kept: the most recently read ones. */
const KEEP = 2000;

export interface SeenRank {
  points: number;
  rank: number;
  at: number;
}
export type SeenRanks = Record<string, Partial<Record<ScoreType, SeenRank>>>;

/** The rows of one highscore page, for one category, into the memory. */
export function recordRanks(db: SeenRanks, type: ScoreType, rows: readonly { playerId: number; rank: number; score: number }[], now: number): SeenRanks {
  const next: SeenRanks = { ...db };
  for (const r of rows) {
    if (!r.playerId || !r.rank) continue;
    next[String(r.playerId)] = { ...next[String(r.playerId)], [type]: { points: r.score, rank: r.rank, at: now } };
  }
  const ids = Object.keys(next);
  if (ids.length > KEEP) {
    const newest = (id: string) => Math.max(0, ...Object.values(next[id] ?? {}).map((s) => s?.at ?? 0));
    for (const id of ids.sort((a, b) => newest(b) - newest(a)).slice(KEEP)) delete next[id];
  }
  return next;
}

/**
 * The API's scores with every category the highscore showed later put in their place. `fromPage`
 * says, per category taken from the page, when it was read.
 */
export function latestScores(api: Pick<PlayerScores, 'at' | 'updated' | 'scores'>, seen: SeenRanks[string] | undefined): { scores: PlayerScores['scores']; fromPage: Partial<Record<ScoreType, number>> } {
  const apiAt = api.updated ?? api.at;
  const scores = { ...api.scores };
  const fromPage: Partial<Record<ScoreType, number>> = {};
  for (const [key, s] of Object.entries(seen ?? {}) as [ScoreType, SeenRank | undefined][]) {
    if (!s || s.at <= apiAt) continue;
    scores[key] = { points: s.points, rank: s.rank };
    fromPage[key] = s.at;
  }
  return { scores, fromPage };
}
