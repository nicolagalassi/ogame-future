/**
 * Future's card on the planet list, in place of the game's hover card (as OGLight 5.4.2 does in
 * `updatePlanetMenuTooltip`, option `disablePlanetTooltips`: docs/OGLIGHT-RULES.md rule 13).
 *
 * GRAY AREA: requires ToolDev approval before publishing — see AGENTS.md §3 (and §1.5: it changes the
 * game's own card). Information only, from data Future already holds (account snapshot, queues, events
 * list, gate and relocation timers): no network call, no game action. The links are the game's own,
 * copied from its card exactly as the game wrote them (data/planet-list readGameCard): the same pages,
 * one click each. The card opens to the left of the whole row, so it never covers the moon or the
 * banner beside the menu (§1.7). Pointers that can hover and the keyboard only: a tap still opens
 * the planet, as the game hides its card on phones too.
 */
import type { OwnBody } from '../../data/account-info';
import type { GameCard, GameCardLink } from '../../data/planet-list';
import { MINES, MOON_FACILITIES, PLANET_FACILITIES } from '../../data/tech-names';
import { resIconSvg } from '../../core/res-icons';
import type { CardPart } from './prefs';

export const CARD_ID = 'fut-planet-card';
/** The small cards opened from a row: the plan, the fleets in flight, a relocation. */
export const TIP_ID = 'fut-plan-tip';

/** One line of what is going on at the body: a fleet, a construction, the gate, a relocation. */
export interface CardLine {
  text: string;
  tone?: 'bad' | 'warn';
}

export interface CardData {
  moon: boolean;
  name: string;
  coords: string;
  /** The body's picture in the list (copied, never moved). */
  pic: HTMLImageElement | null;
  game: GameCard | null;
  body: OwnBody | undefined;
  activity: CardLine[];
}

export interface CardText {
  t: (key: string, vars?: Record<string, string | number>) => string;
  techName: (id: number) => string;
  parts: CardPart[];
}

function el<K extends keyof HTMLElementTagNameMap>(doc: Document, tag: K, className: string, text?: string) {
  const node = doc.createElement(tag);
  node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

/** A game link, as the game wrote it. */
function gameLink(doc: Document, link: GameCardLink, className: string, text = link.text): HTMLAnchorElement {
  const a = el(doc, 'a', className, text);
  a.href = link.href;
  return a;
}

/** A section: its title (the game's own link to that page when there is one) and its body. */
function section(doc: Document, title: string, link: GameCardLink | undefined, body: HTMLElement): HTMLElement {
  const box = el(doc, 'div', 'fut-pc-sec');
  box.append(link ? gameLink(doc, link, 'fut-pc-h', title) : el(doc, 'div', 'fut-pc-h', title), body);
  return box;
}

/** Built levels as name and level, in two columns; nothing built, nothing shown. */
function levels(doc: Document, ids: readonly number[], body: OwnBody, x: CardText): HTMLElement | null {
  const grid = el(doc, 'div', 'fut-pc-grid');
  for (const id of ids) {
    const level = body.levels[String(id)] ?? 0;
    if (!level) continue;
    const name = x.techName(id);
    const cell = el(doc, 'span', 'fut-pc-lv');
    cell.title = `${name} ${level}`;
    cell.append(el(doc, 'span', 'n', name), el(doc, 'b', '', String(level)));
    grid.append(cell);
  }
  return grid.childElementCount ? grid : null;
}

export function buildCard(doc: Document, d: CardData, x: CardText): HTMLElement {
  const card = el(doc, 'div', `fut-pcard${d.moon ? ' fut-pcard-moon' : ''}`);
  card.id = CARD_ID;
  card.setAttribute('role', 'group');
  card.setAttribute('aria-label', `${d.name} [${d.coords}]`);
  const links = d.game?.links ?? [];
  const page = (p: string) => links.find((l) => l.page === p);
  const has = (p: CardPart) => x.parts.includes(p);

  // Head: picture, name, coordinates, then the game's own lines (size, fields, temperature).
  // The lifeform line (the only one with a colon) becomes the link to the lifeform page.
  const head = el(doc, 'div', 'fut-pc-head');
  if (d.pic) {
    const pic = d.pic.cloneNode(false) as HTMLImageElement;
    pic.removeAttribute('id');
    pic.className = 'fut-pc-pic';
    pic.alt = '';
    head.append(pic);
  }
  const who = el(doc, 'div', 'fut-pc-who');
  who.append(el(doc, 'b', '', d.name), el(doc, 'span', 'fut-pc-co', `[${d.coords}]`));
  for (const fact of d.game?.facts ?? []) {
    if (!fact.includes(':')) who.append(el(doc, 'span', 'fut-pc-fact', fact));
    else if (has('lifeform')) {
      const lf = page('lfbuildings');
      who.append(lf ? gameLink(doc, lf, 'fut-pc-fact fut-pc-lf', fact) : el(doc, 'span', 'fut-pc-fact fut-pc-lf', fact));
    }
  }
  head.append(who);
  card.append(head);

  if (has('activity') && d.activity.length) {
    const list = el(doc, 'ul', 'fut-pc-act');
    for (const line of d.activity) list.append(el(doc, 'li', line.tone ? `fut-pc-${line.tone}` : '', line.text));
    card.append(section(doc, x.t('card.activity'), undefined, list));
  }

  const body = d.body;
  if (body && has('mines') && !d.moon) {
    const row = el(doc, 'div', 'fut-pc-mines');
    (['metal', 'crystal', 'deuterium'] as const).forEach((k, i) => {
      const id = MINES[i]!;
      const cell = el(doc, 'span', `fut-pc-${k}`);
      cell.title = x.techName(id);
      cell.innerHTML = resIconSvg(k, 12);
      cell.append(doc.createTextNode(String(body.levels[String(id)] ?? 0)));
      row.append(cell);
    });
    const supplies = page('supplies');
    const energy = levels(doc, [4, 12], body, x);
    const box = el(doc, 'div', '');
    box.append(row);
    if (energy) box.append(energy);
    card.append(section(doc, supplies?.text || x.techName(1), supplies, box));
  }
  if (body && has('facilities')) {
    const grid = levels(doc, d.moon ? MOON_FACILITIES : PLANET_FACILITIES, body, x);
    const facilities = page('facilities');
    if (grid) card.append(section(doc, facilities?.text || x.techName(14), facilities, grid));
  }

  if (has('links') && links.length) {
    const nav = el(doc, 'nav', 'fut-pc-links');
    for (const link of links) nav.append(gameLink(doc, link, 'fut-pc-a'));
    card.append(nav);
  }
  return card;
}

/* ------------------------------------------------------------------ */
/* Opening and closing                                                 */
/* ------------------------------------------------------------------ */

/** Builds the card for a planet or moon link of the list (null: no card for it). Set on every redraw. */
let builder: ((link: HTMLAnchorElement) => HTMLElement | null) | null = null;
let openFor: HTMLAnchorElement | null = null;
let openTimer = 0;
let closeTimer = 0;
let escBound = false;

export function closeCard(doc: Document): void {
  const view = doc.defaultView;
  view?.clearTimeout(openTimer);
  view?.clearTimeout(closeTimer);
  doc.getElementById(CARD_ID)?.remove();
  openFor = null;
}

/** How many times larger the player has the menu, its cards included (index.ts sets it on the page). */
export const menuZoom = (doc: Document): number => Number(doc.body.style.getPropertyValue('--fut-zoom')) || 1;

/** Left of the whole row (never over the moon or the banner), its top level with the row, inside the screen. */
function place(doc: Document, card: HTMLElement, link: HTMLElement): void {
  const row = (link.closest('.smallplanet') ?? link).getBoundingClientRect();
  const vh = doc.defaultView?.innerHeight ?? 800;
  const zoom = menuZoom(doc);
  card.style.left = `${Math.max(4, row.left - 8 - card.offsetWidth * zoom) / zoom}px`;
  card.style.top = `${Math.max(4, Math.min(row.top - 6, vh - card.offsetHeight * zoom - 4)) / zoom}px`;
}

function show(doc: Document, link: HTMLAnchorElement, instant = false): void {
  if (openFor === link && doc.getElementById(CARD_ID)) return;
  // From one planet to the next, or from the keyboard, the card is simply there: no entrance again.
  const swap = !!doc.getElementById(CARD_ID);
  closeCard(doc);
  const card = builder?.(link);
  if (!card) return;
  if (swap || instant) card.classList.add('fut-pc-instant');
  const view = doc.defaultView!;
  // Kept open while the pointer travels from the planet to the card's links.
  card.addEventListener('mouseenter', () => view.clearTimeout(closeTimer));
  card.addEventListener('mouseleave', () => later(doc));
  card.addEventListener('focusout', (e) => {
    const to = e.relatedTarget as Node | null;
    if (!to || (!card.contains(to) && to !== openFor)) later(doc);
  });
  doc.body.append(card);
  place(doc, card, link);
  openFor = link;
}

function later(doc: Document): void {
  const view = doc.defaultView!;
  view.clearTimeout(closeTimer);
  closeTimer = view.setTimeout(() => closeCard(doc), 220);
}

/**
 * Hover and keyboard focus on the list's planet and moon links open the card; leaving both the link
 * and the card closes it. Bound once per list (the game replaces the list when it reloads the bar);
 * `build` is replaced on every redraw so the card always reads the latest data.
 */
export function watchPlanetCards(doc: Document, list: HTMLElement, build: typeof builder): void {
  builder = build;
  const view = doc.defaultView;
  if (!view || list.dataset.futCard) return;
  list.dataset.futCard = '1';
  const target = (e: Event) => (e.target as Element | null)?.closest?.<HTMLAnchorElement>('a.planetlink, a.moonlink') ?? null;
  // Pointers that can hover only: on a phone a tap opens the planet, as without Future.
  const hoverable = () => !view.matchMedia || view.matchMedia('(hover: hover)').matches;
  list.addEventListener('mouseover', (e) => {
    const link = target(e);
    if (!link || !builder || !hoverable()) return;
    view.clearTimeout(closeTimer);
    view.clearTimeout(openTimer);
    // From one planet to the next the card follows at once; the first opens after a short rest.
    if (doc.getElementById(CARD_ID)) show(doc, link);
    else openTimer = view.setTimeout(() => show(doc, link), 160);
  });
  list.addEventListener('mouseout', (e) => {
    const link = target(e);
    const to = (e as MouseEvent).relatedTarget as Node | null;
    if (!link || (to && link.contains(to))) return;
    view.clearTimeout(openTimer);
    later(doc);
  });
  list.addEventListener('focusin', (e) => {
    const link = target(e);
    // The keyboard only: a finger or a mouse button focuses the link too, on its way to opening the planet.
    if (link && builder && link.matches(':focus-visible')) show(doc, link, true);
  });
  list.addEventListener('focusout', (e) => {
    const to = (e as FocusEvent).relatedTarget as Node | null;
    if (!to || !doc.getElementById(CARD_ID)?.contains(to)) later(doc);
  });
  if (escBound) return;
  escBound = true;
  doc.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    if (doc.getElementById(CARD_ID)) closeCard(doc);
    doc.getElementById(TIP_ID)?.remove();
  });
}
