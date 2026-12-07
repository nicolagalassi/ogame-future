/**
 * Fleet and defences inside a player's military score, from the public highscore alone (no spy
 * report). The game's rules (highscore help): the total counts every resource once; economy counts
 * buildings and defences; military counts warships and defences; half of civil ships, phalanx and
 * jump gate go to economy and half to military; research and lifeforms have their own scores.
 * Defences are the one part counted twice, so:
 *   defences = economy + research + military + lifeform − total,   fleet = military − defences.
 * Points are 1 per 1,000 resources. An estimate: the scores are read at slightly different moments
 * and rounded by the game, so it is clamped between 0 and the military score.
 */
export interface MilitarySplit {
  fleet: number;
  defence: number;
}

type Scores = Partial<Record<'total' | 'economy' | 'research' | 'military' | 'lifeform', { points: number }>>;

export function splitMilitary(scores: Scores): MilitarySplit | null {
  const { total, economy, research, military } = scores;
  if (!total || !economy || !research || !military) return null;
  // Lifeforms count in the total: a universe without them simply has no lifeform score (0).
  const raw = economy.points + research.points + military.points + (scores.lifeform?.points ?? 0) - total.points;
  const defence = Math.min(military.points, Math.max(0, raw));
  return { fleet: military.points - defence, defence };
}

/** Ranks and points of a whole universe by score type (data/universe-ranks): id → [rank, points]. */
type UniverseTables = Partial<Record<'total' | 'economy' | 'research' | 'military' | 'lifeform', { ranks: Record<string, [number, number]> } | null>>;

/**
 * A player's fleet points from the universe's score tables, the same estimate as the player's card. Null until
 * every table is there: a missing lifeform table would count the defences as fleet. A player absent from the
 * lifeform table has no lifeform points.
 */
export function fleetOf(tables: UniverseTables, id: number): number | null {
  const { total, economy, research, military, lifeform } = tables;
  if (!total || !economy || !research || !military || !lifeform) return null;
  const k = String(id);
  const pts = (x: { ranks: Record<string, [number, number]> }) => (x.ranks[k] ? { points: x.ranks[k]![1] } : undefined);
  const split = splitMilitary({ total: pts(total), economy: pts(economy), research: pts(research), military: pts(military), lifeform: pts(lifeform) ?? { points: 0 } });
  return split ? split.fleet : null;
}
