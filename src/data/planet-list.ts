/**
 * Reads the game's own planet list (#planetList). Pure DOM read: no network call.
 * Future decorates these elements instead of replacing them, so every click still
 * goes through the game's own planet and moon links (AGENTS.md §1.5, OGLight rule 6).
 */

import type { AccountSnapshot, OwnBody } from './account-info';

export interface PlanetListEntry {
  element: HTMLElement;
  planetLink: HTMLAnchorElement | null;
  moonLink: HTMLAnchorElement | null;
  planetId: number | null;
  moonId: number | null;
  name: string;
  coords: string;
  current: 'planet' | 'moon' | null;
  /** The game's own construction icons on this entry (planet / moon), if something is being built. */
  construction: { planet: HTMLAnchorElement | null; moon: HTMLAnchorElement | null };
}

/** The planet or moon id a planet-list link opens (its `cp`), or null. */
export const idFromLink = (a: HTMLAnchorElement | null): number | null => {
  // Read as text: the list is read several times a page, two links a planet.
  const id = Number(/[?&]cp=(\d+)(?=[&#]|$)/.exec(a?.getAttribute('href') ?? '')?.[1]);
  return id > 0 ? id : null;
};

export function readPlanetList(doc: Document): PlanetListEntry[] {
  return Array.from(doc.querySelectorAll<HTMLElement>('#planetList .smallplanet')).map((element) => {
    const planetLink = element.querySelector<HTMLAnchorElement>('a.planetlink');
    const moonLink = element.querySelector<HTMLAnchorElement>('a.moonlink');
    const coords = (element.querySelector('.planet-koords')?.textContent ?? '').replace(/[[\]\s]/g, '');
    const current = element.classList.contains('hightlightMoon')
      ? 'moon'
      : element.classList.contains('hightlightPlanet')
        ? 'planet'
        : null;
    return {
      element,
      planetLink,
      moonLink,
      planetId: idFromLink(planetLink),
      moonId: idFromLink(moonLink),
      name: element.querySelector('.planet-name')?.textContent?.trim() ?? '',
      coords,
      current,
      construction: {
        planet: element.querySelector<HTMLAnchorElement>('a.constructionIcon:not(.moon)'),
        moon: element.querySelector<HTMLAnchorElement>('a.constructionIcon.moon'),
      },
    };
  });
}

/** Bodies in the planet-list order, planet then its moon. */
export function orderedBodies(snapshot: AccountSnapshot | null, entries: PlanetListEntry[]): OwnBody[] {
  if (!snapshot) return [];
  const byId = new Map(snapshot.bodies.map((b) => [b.id, b]));
  const list: OwnBody[] = [];
  for (const e of entries) {
    for (const id of [e.planetId, e.moonId]) {
      const b = id ? byId.get(id) : undefined;
      // accountInfo can leave names empty: the game's planet list always has the planet's name.
      if (b) list.push(b.name ? b : { ...b, name: e.name });
    }
  }
  // Bodies the planet list does not show (should not happen) go last.
  const listed = new Set(list.map((b) => b.id));
  for (const b of snapshot.bodies) if (!listed.has(b.id)) list.push(b);
  return list;
}

/** Resources of the body the player is looking at, read from the game's resource bar. */
export function readCurrentResources(doc: Document): { metal: number; crystal: number; deuterium: number } | null {
  const raw = (id: string): number | null => {
    const el = doc.getElementById(id);
    const value = el?.getAttribute('data-raw') ?? el?.textContent?.replace(/\D/g, '');
    const n = Number(value);
    return value != null && value !== '' && Number.isFinite(n) ? n : null;
  };
  const metal = raw('resources_metal');
  const crystal = raw('resources_crystal');
  const deuterium = raw('resources_deuterium');
  return metal == null || crystal == null || deuterium == null ? null : { metal, crystal, deuterium };
}

/** Energy balance of the body on screen (production − consumption), signed, from the resource bar. */
export function readCurrentEnergy(doc: Document): number | null {
  const el = doc.getElementById('resources_energy');
  const value = el?.getAttribute('data-raw') ?? el?.textContent?.replace(/[^\d-]/g, '');
  const n = Number(value);
  return value != null && value !== '' && Number.isFinite(n) ? n : null;
}

/**
 * Max temperature of the planet on screen, from its tooltip in the game's planet list
 * ("da 27°C a 67°C"): the second value. Null on a moon or when the list does not say.
 */
export function currentMaxTemperature(doc: Document): number | null {
  if (doc.querySelector('meta[name="ogame-planet-type"]')?.getAttribute('content') === 'moon') return null;
  const id = currentBodyId(doc);
  return maxTemperatureOf(id ? doc.querySelector<HTMLElement>(`#planet-${id} .planetlink`) : null);
}

/** Max temperature of any planet, from its link's tooltip in the planet list; null when it does not say. */
export function maxTemperatureOf(link: Element | null): number | null {
  const tip = link?.getAttribute('data-tooltip-title') ?? link?.getAttribute('title') ?? '';
  const temps = Array.from(tip.matchAll(/(-?\d+)\s*°\s*C/g), (m) => Number(m[1]));
  return temps.length >= 2 ? Math.max(...temps.slice(0, 2)) : null;
}

export function currentBodyId(doc: Document): number | null {
  const id = Number(doc.querySelector('meta[name="ogame-planet-id"]')?.getAttribute('content'));
  return Number.isFinite(id) && id > 0 ? id : null;
}

/** One of the game's own links on its planet or moon card, and which page it opens. */
export interface GameCardLink {
  href: string;
  text: string;
  /** The page's `component` (overview, supplies, lfbuildings, facilities…); `jumpgate` for the moon's gate. */
  page: string;
}

/** What the game's hover card on a planet or moon says: its plain lines (lifeform, size, fields, temperature) and its links. */
export interface GameCard {
  facts: string[];
  links: GameCardLink[];
}

/** The game's card of a link as the game wrote it (HTML text), cheap to keep: read into lines only when needed. */
export function gameCardSource(link: HTMLElement | null): string | null {
  if (!link) return null;
  const tippy = (link as HTMLElement & { _tippy?: { props?: { content?: unknown } } })._tippy?.props?.content;
  return [link.getAttribute('title'), link.getAttribute('data-tooltip-title'), typeof tippy === 'string' ? tippy : tippy instanceof Element ? tippy.innerHTML : null].find((s): s is string => !!s && s.includes('<')) ?? null;
}

/**
 * The game's card on a planet-list link, read from where the game keeps it: the `title` before its
 * tooltip is built, `data-tooltip-title`, or the tooltip's own content after (as OGLight reads it).
 * Text and addresses are copied out of a detached document, never inserted as HTML; only links to
 * this game's own pages are kept, exactly as the game wrote them. Null when the game gave no card.
 */
export function readGameCard(link: HTMLElement | null, raw = gameCardSource(link)): GameCard | null {
  if (!link) return null;
  const View = link.ownerDocument.defaultView;
  if (!raw || !View) return null;
  const parsed = new View.DOMParser().parseFromString(raw, 'text/html');
  const base = link.ownerDocument.location?.href || 'https://localhost/';
  const origin = new URL(base).origin;
  const links: GameCardLink[] = [];
  for (const a of Array.from(parsed.querySelectorAll('a'))) {
    // Out of the text either way: a link is never one of the card's lines.
    a.remove();
    let url: URL;
    try {
      url = new URL(a.getAttribute('href') ?? '', base);
    } catch {
      continue;
    }
    const page = url.searchParams.get('component');
    if (url.origin !== origin || !page) continue;
    links.push({ href: url.href, text: a.textContent?.trim() ?? '', page: url.searchParams.get('opengate') ? 'jumpgate' : page });
  }
  // The rest, line by line (the game separates them with <br>): the first is the name and coordinates.
  parsed.querySelectorAll('br').forEach((br) => br.replaceWith('\n'));
  const facts = (parsed.body.textContent ?? '').split('\n').map((s) => s.trim()).filter(Boolean).slice(1);
  return { facts, links };
}
