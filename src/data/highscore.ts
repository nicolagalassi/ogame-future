/**
 * Reads the game's highscore page (component=highscore, players tab). Pure DOM read (and the page's
 * own `currentType`, to tell the military ranking from its sub-rankings).
 */
import type { ScoreType } from './player-api';
import { pageWindow } from './fleet-dispatcher';

export interface HighscoreRow {
  row: HTMLElement;
  playerId: number;
  rank: number;
  name: string;
  score: number;
  mine: boolean;
}

export interface Highscore {
  /** Active category button id: points, economy, research, fleet, lifeform, achievement. */
  category: string;
  /** The public API's score this ranking is, null for the others (achievements, military sub-rankings). */
  type: ScoreType | null;
  rows: HighscoreRow[];
}

const BY_BUTTON: Record<string, ScoreType> = { points: 'total', economy: 'economy', research: 'research', lifeform: 'lifeform' };

function scoreType(category: string): ScoreType | null {
  if (BY_BUTTON[category]) return BY_BUTTON[category]!;
  // Military points share their button with built, destroyed and lost points and honour: only the
  // page's own type (3 = military points, as OGLight reads it) tells them apart.
  if (category === 'fleet') return Number((pageWindow() as Window & { currentType?: unknown }).currentType) === 3 ? 'military' : null;
  return null;
}

const int = (text: string | null | undefined) => Number((text ?? '').replace(/[^\d]/g, '')) || 0;

/** The players' table on screen, or null on the alliances tab or when the table is not there. */
export function readHighscore(doc: Document): Highscore | null {
  const table = doc.getElementById('ranks');
  if (!table || !doc.querySelector('#player.active')) return null;
  // Category buttons (points, economy, …) are the .stat_filter ones; #categoryButtons holds player/alliance.
  const category = doc.querySelector('a.stat_filter.active')?.id ?? '';
  const rows: HighscoreRow[] = [];
  for (const row of table.querySelectorAll<HTMLElement>('tbody tr[id^="position"]')) {
    const playerId = int(row.id);
    if (!playerId) continue;
    rows.push({
      row,
      playerId,
      rank: int(row.querySelector('td.position')?.textContent),
      name: row.querySelector('.playername')?.textContent?.trim() ?? '',
      // The cell's own text only: Future adds its figures inside the same cell.
      score: int([...(row.querySelector('td.score')?.childNodes ?? [])].filter((n) => n.nodeType === 3).map((n) => n.textContent).join('')),
      mine: row.classList.contains('myrank'),
    });
  }
  return { category, type: scoreType(category), rows };
}

