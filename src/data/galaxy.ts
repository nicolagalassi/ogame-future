/**
 * Reads the solar system the game shows in the galaxy view (#galaxyContent), as the game drew it.
 * Pure DOM reads: the game loads each system itself when the player moves; Future only reads.
 */

export type PlayerStatus = 'vacation' | 'banned' | 'longinactive' | 'inactive' | 'noob' | 'strong' | 'honorableTarget' | 'outlaw' | 'admin' | 'active';

export interface Debris {
  metal: number;
  crystal: number;
  deuterium: number;
}

export interface GalaxyRow {
  position: number;
  row: Element;
  planetId: number | null;
  planetName: string;
  moonId: number | null;
  playerId: number | null;
  playerName: string;
  statuses: PlayerStatus[];
  /** Overall rank from the game's player tooltip. */
  rank: number | null;
  alliance: string;
  debris: Debris | null;
  /** Activity the game shows on the planet and on the moon (the moon's only means something with a moonId). */
  activity: { planet: Activity; moon: Activity };
}

/** '*' = active in the last 15 minutes, a number = minutes since (15–59), null = nothing in the hour. */
export type Activity = '*' | number | null;

export interface GalaxySystem {
  /**
   * The rows themselves say they belong to this system. The fields above the table do not: the game writes the next
   * coordinates there at once and fills the rows only when the answer comes. False: good to look at, never to store.
   */
  proven: boolean;
  galaxy: number;
  system: number;
  rows: GalaxyRow[];
  /** Debris in deep space (position 16), when the game shows any. */
  deepDebris: Debris | null;
}

const KNOWN: PlayerStatus[] = ['vacation', 'banned', 'longinactive', 'inactive', 'noob', 'strong', 'honorableTarget', 'outlaw', 'admin', 'active'];

const int = (text: string | null | undefined): number | null => {
  const digits = (text ?? '').replace(/[^\d]/g, '');
  return digits ? Number(digits) : null;
};

/** Metal, crystal and deuterium from the game's debris list items (".debris-content"). */
export function readDebris(container: Element | null): Debris | null {
  const items = [...(container?.querySelectorAll('.debris-content') ?? [])];
  if (!items.length) return null;
  const [metal, crystal, deuterium] = items.map((li) => int(li.textContent) ?? 0);
  const d = { metal: metal ?? 0, crystal: crystal ?? 0, deuterium: deuterium ?? 0 };
  return d.metal + d.crystal + d.deuterium > 0 ? d : null;
}

function statusesOf(cell: Element | null): PlayerStatus[] {
  const found = new Set<PlayerStatus>();
  for (const node of cell?.querySelectorAll('[class*="status_abbr_"]') ?? []) {
    for (const cls of node.classList) {
      const s = cls.replace('status_abbr_', '') as PlayerStatus;
      if (cls.startsWith('status_abbr_') && KNOWN.includes(s)) found.add(s);
    }
  }
  if (found.size > 1) found.delete('active');
  return KNOWN.filter((s) => found.has(s));
}

/** The game's activity mark inside a planet or moon cell ("minute15", or "showMinutes" with the minutes). */
export function readActivity(cell: Element | null): Activity {
  const a = cell?.querySelector('.activity');
  if (!a) return null;
  if (a.classList.contains('minute15')) return '*';
  const min = int(a.textContent);
  return min !== null && min > 0 ? min : null;
}

/** The system written in one row ("g:s"), from what the game puts there for its own links; null when none is. */
function rowSystem(row: Element, position: number): string | null {
  const own = (g?: string, s?: string, p?: string) => (g && s && Number(p) === position ? `${Number(g)}:${Number(s)}` : null);
  const tip = /\[(\d+):(\d+):(\d+)\]/.exec(row.querySelector('.galaxyTooltip h1')?.textContent ?? '');
  const byTip = tip && own(tip[1], tip[2], tip[3]);
  if (byTip) return byTip;
  // An empty position has no tooltip, but the game's own actions on it (discover, relocate, colonise) name it.
  for (const e of row.querySelectorAll('[onclick*="system"], [onclick*="sendShips("], a[href*="system="]')) {
    const text = e.getAttribute('onclick') ?? '';
    const ship = /sendShips\(\s*\d+,\s*(\d+),\s*(\d+),\s*(\d+)/.exec(text);
    const field = (k: string) => new RegExp(`['"]?${k}['"]?\\s*:\\s*['"]?(\\d+)`).exec(text)?.[1];
    const query = new URLSearchParams((e.getAttribute('href') ?? '').split('?')[1] ?? '');
    const found = (ship && own(ship[1], ship[2], ship[3])) ?? own(field('galaxy'), field('system'), field('position'))
      ?? own(query.get('galaxy') ?? '', query.get('system') ?? '', query.get('position') ?? '');
    if (found) return found;
  }
  return null;
}

/** The system the table's rows belong to, "g:s"; null when no row says, or two disagree. */
export function tableSystem(doc: Document): string | null {
  let system: string | null = null;
  for (const row of doc.querySelectorAll('#galaxyContent .galaxyRow.ctContentRow')) {
    const position = int(row.querySelector('.cellPosition')?.textContent);
    const one = position ? rowSystem(row, position) : null;
    if (one && system && one !== system) return null;
    system ??= one;
  }
  return system;
}

/** The system on screen, or null when the galaxy table is not there. */
export function readGalaxy(doc: Document): GalaxySystem | null {
  const content = doc.getElementById('galaxyContent');
  if (!content) return null;
  const table = tableSystem(doc)?.split(':').map(Number);
  const galaxy = table?.[0] ?? int((doc.getElementById('galaxy_input') as HTMLInputElement | null)?.value);
  const system = table?.[1] ?? int((doc.getElementById('system_input') as HTMLInputElement | null)?.value);
  if (!galaxy || !system) return null;
  const rows: GalaxyRow[] = [];
  for (const row of content.querySelectorAll('.galaxyRow.ctContentRow')) {
    const position = int(row.querySelector('.cellPosition')?.textContent);
    if (!position) continue;
    const nameCell = row.querySelector('.cellPlayerName');
    const playerSpan = nameCell?.querySelector('.playerName');
    const rel = playerSpan?.getAttribute('rel') ?? '';
    // The span's own text, without the hidden tooltip inside it.
    const playerName = playerSpan ? [...playerSpan.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join('').trim() : '';
    rows.push({
      position,
      row,
      planetId: int(row.querySelector('[data-planet-id]')?.getAttribute('data-planet-id')),
      planetName: row.querySelector('.cellPlanetName')?.textContent?.trim() ?? '',
      moonId: int(row.querySelector('[data-moon-id]')?.getAttribute('data-moon-id')),
      playerId: rel.startsWith('player') ? int(rel) : null,
      playerName,
      statuses: statusesOf(nameCell ?? null),
      rank: int(nameCell?.querySelector('.rank a')?.textContent),
      alliance: [...(row.querySelector('.cellAlliance > span')?.childNodes ?? [])].filter((n) => n.nodeType === 3).map((n) => n.textContent).join('').trim(),
      debris: readDebris(row.querySelector('.cellDebris')),
      activity: { planet: readActivity(row.querySelector('.cellPlanet')), moon: readActivity(row.querySelector('.cellMoon')) },
    });
  }
  return { proven: !!table, galaxy, system, rows, deepDebris: readDebris(doc.getElementById('expeditionDebrisSlotDebrisContainer')) };
}

/** Debris in metal-standard units (metal 1, crystal 1.5, deuterium 3), as elsewhere in Future. */
export const debrisMsu = (d: Debris): number => d.metal + d.crystal * 1.5 + d.deuterium * 3;

/** Debris as it lies in space: metal + crystal + deuterium (what recyclers pick up), as OGLight shows it. */
export const debrisTotal = (d: Debris): number => d.metal + d.crystal + d.deuterium;
