/**
 * Planet relocations in progress, read from the overview of the planet that is moving: where it goes,
 * when it arrives and whether the game reports a problem (e.g. fleets in flight). Kept until it arrives,
 * so the planet menu shows it on every page.
 *
 * COMPLIANCE: reads only the overview page the player opened (no request, no game action). The cancel
 * link of the game is never touched.
 */

export interface PlanetMove {
  /** Destination, "g:s:p". */
  to: string;
  /** Arrival, ms since epoch on the server clock (as reminders use it). */
  end: number;
  /** The game's warning when something stands in the way (its tooltip text), or null. */
  problem: string | null;
}

/** Relocations by planet id. */
export type PlanetMoves = Record<string, PlanetMove>;
export const PLANET_MOVES_KEY = 'planetMoves';
/** The reminder on a relocation goes off this long before arrival. */
export const MOVE_REMIND_BEFORE = 3_600_000;

const isOverview = (doc: Document) => new URL(doc.location?.href ?? 'http://x/').searchParams.get('component') === 'overview';
const plain = (s: string | null | undefined) => (s ?? '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();

/**
 * What the overview says about the planet shown: its relocation, or null when it is not moving (none
 * planned, cancelled or arrived). Undefined off the overview, or when the page does not say.
 */
export function readPlanetMove(doc: Document): { planetId: string; move: PlanetMove | null } | undefined {
  if (!isOverview(doc)) return undefined;
  const meta = (name: string) => doc.querySelector(`meta[name="${name}"]`)?.getAttribute('content') ?? '';
  const planetId = meta('ogame-planet-id');
  const ts = Number(meta('ogame-timestamp'));
  if (!/^\d+$/.test(planetId) || !ts) return undefined;
  const countdown = doc.querySelector<HTMLElement>('.planetMoveProgress #moveCountdown');
  if (!countdown) return doc.getElementById('planetdata') ? { planetId, move: null } : undefined;
  // The game starts its countdown with the seconds left: `new SimpleCountdownTimer(`#moveCountdown`, 86395, …)`.
  const scripts = Array.from(doc.querySelectorAll('script'), (s) => s.textContent ?? '').join('\n');
  const left = Number(/SimpleCountdownTimer\(\s*[`'"]#moveCountdown[`'"]\s*,\s*(\d+)/.exec(scripts)?.[1] ?? /planetMoveCooldown\s*=\s*(\d+)/.exec(scripts)?.[1] ?? NaN);
  const to = /(\d+:\d+:\d+)/.exec(countdown.getAttribute('data-tooltip-title') ?? countdown.getAttribute('title') ?? '')?.[1];
  if (!Number.isFinite(left) || !to) return undefined;
  const warn = doc.querySelector('.planetMoveProgress .planetMoveBreakup');
  const problem = warn ? plain(warn.getAttribute('data-tooltip-title') ?? warn.getAttribute('title')) || null : null;
  return { planetId, move: { to, end: (ts + left) * 1000, problem } };
}

/**
 * Whether one of the player's own fleets of this planet or its moon (leaving, coming back or landing there)
 * is still flying when the relocation lands: the game then breaks the relocation off (its own warning,
 * «planetMoveBreakUpWarning»). From the event list Future last read; `endLocal` is the arrival on the
 * local clock, as the event list's times.
 */
export function fleetsAfterMove(list: { side: string; arrival: number; from: { coords: string; type: string }; to: { coords: string; type: string } }[], coords: string, endLocal: number): boolean {
  const here = (p: { coords: string; type: string }) => p.coords === coords && p.type !== 'debris';
  return list.some((f) => f.side === 'own' && f.arrival >= endLocal && (here(f.from) || here(f.to)));
}

/** The stored relocations after what the overview said, without the ones already arrived. */
export function recordPlanetMove(moves: PlanetMoves, seen: { planetId: string; move: PlanetMove | null } | undefined, serverNow: number): PlanetMoves {
  const next: PlanetMoves = {};
  for (const [id, m] of Object.entries(moves)) if (m.end > serverNow) next[id] = m;
  if (seen) {
    if (seen.move && seen.move.end > serverNow) next[seen.planetId] = seen.move;
    else delete next[seen.planetId];
  }
  return next;
}
