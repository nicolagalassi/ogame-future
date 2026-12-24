/**
 * Planet menu: decorates the game's own planet list.
 * - "Affiancato" (side): planet and moon side by side on one row, resources in a column.
 *   Planet: the game's planet image behind name and coords, storage fill behind each number.
 *   Moon: the game's moon link as its own click target, with its resources (no storage).
 * - Future's toolbar replaces the colony counter at the top: sync, settings.
 * Pure DOM work on data already loaded: the only network call is the Sync button,
 * which runs from a real click (see core/guard.ts).
 */
import { icon } from '../../core/icons';
import type { AccountSnapshot, OwnBody } from '../../data/account-info';
import type { PlanetListEntry } from '../../data/planet-list';
import { activeItems, queueKindKey, queueLabel, type QueueItem, type QueueSnapshot } from '../../data/queues';
import { formatSigned, formatUnits } from '../../core/format';
import { estimateResources, storageFill, totals } from '../../engines/resources';
import { fleetValue } from '../../engines/account';
import type { PlanState } from '../../engines/planner';
import { PLANET_MENU_CSS } from './style';
import { iconSvg, type IconName as FleetIcon } from '../fleet/icons';
import { resIconSvg } from '../../core/res-icons';
import { MISSION_TONES } from '../../core/sheet';
import { setTouchNote } from '../shortcuts';
import type { BodyEvents } from '../../data/events';
import type { PlanetMoves } from '../../data/planet-move';
import { gateClock, type GateTimers } from '../../engines/jumpgate';
import { CARD_PARTS, isOn, type MenuSettings } from './prefs';
import { buildCard, closeCard, TIP_ID, watchPlanetCards, type CardLine } from './card';
import { gameCardSource, readGameCard, type GameCard } from '../../data/planet-list';

export type { MenuSettings } from './prefs';

/**
 * The game's hover card on the planet and moon links (a tippy tooltip with links that stays open):
 * switched off or back on as the player chose. Only that card: the link itself and its click stay.
 */
function setGameTip(link: HTMLElement | null, on: boolean): void {
  if (!link) return;
  const apply = () => {
    const tip = (link as HTMLElement & { _tippy?: { enable(): void; disable(): void; hide(): void } })._tippy;
    if (!tip) return;
    if (on) tip.enable();
    else {
      tip.hide();
      tip.disable();
    }
  };
  apply();
  // The game may build the card only on the first hover: catch it there too.
  if (!on && !link.dataset.futNoTip) {
    link.dataset.futNoTip = '1';
    link.addEventListener('mouseover', () => {
      if (link.dataset.futNoTip === '1') apply();
    }, true);
  }
  if (on) delete link.dataset.futNoTip;
}

export interface PlanetMenuOptions {
  doc: Document;
  entries: PlanetListEntry[];
  snapshot: AccountSnapshot | null;
  /** Production queues per body (null when never read). */
  queues?: QueueSnapshot | null;
  /** When the player last opened each body (data/visits): the age badges count from here. */
  visits?: Record<string, number>;
  /** Cargo of the player's fleets in flight (data/flights), added to the totals. */
  flying?: { metal: number; crystal: number; deuterium: number };
  settings: MenuSettings;
  now: number;
  locale: string;
  t: (key: string, vars?: Record<string, string | number>) => string;
  /** Opens the settings window, with the game's colony count (hidden from the bar) for its notes. */
  onOpenSettings?: (ctx: { colonies: string }) => void;
  /** Runs the user-initiated sync. Only ever called from the Sync button's click. */
  onSync: () => Promise<boolean>;
  /** Opens the account dashboard (Future's own panel, no game action). */
  onOpenDashboard?: () => void;
  /** Opens the construction plan (on `focus`, the body whose badge was clicked); `planCount` items are planned in total. */
  onOpenPlanner?: (focus?: number) => void;
  planCount?: number;
  /** What the plan still misses in MSU (null when no stock is known for its bodies). */
  planGap?: number | null;
  /** Bodies with something in the plan, and where their resources stand. */
  planMarks?: Record<string, PlanMark>;
  /** Fleets in flight per body (data/events, key `coords|p` / `coords|m`): enemies landing, own fleets. */
  events?: Map<string, BodyEvents>;
  /** Relocations in progress by planet id (data/planet-move), with server time minus local time. */
  moves?: PlanetMoves;
  offset?: number;
  /** Jump gates recharging (engines/jumpgate): moon id → when it is ready again (local clock). */
  gates?: GateTimers;
  /** Planet ids whose relocation an own fleet would break (still flying when it lands). */
  moveClash?: Set<string>;
  /** A technology's name in the player's language (learned from the game first), for the card. */
  techName?: (id: number) => string;
}

export interface PlanMark {
  state: PlanState;
  /** "Miniera di metallo liv. 46–48", one per planned technology. */
  items: string[];
  lack: { metal: number; crystal: number; deuterium: number } | null;
  /** Resources on their way (or landed, not yet read) and when the last lands. */
  pending: { metal: number; crystal: number; deuterium: number; arriveAt: number };
}

const STYLE_ID = 'fut-planet-menu-style';

const ICONS = {
  journal: '<path d="M5 3.5h11a3 3 0 0 1 3 3V20.5H8a3 3 0 0 1-3-3z" fill="none" stroke-width="2"/><path d="M5 17.5a3 3 0 0 1 3-3h11" fill="none" stroke-width="2"/><path stroke="none" d="M9.5 6.5l1 2.2 2.3.3-1.7 1.6.4 2.3-2-1.1-2 1.1.4-2.3L6.2 9l2.3-.3z"/>',
  planner: '<path d="M9 6h11M9 12h11M9 18h11" fill="none" stroke-width="2.2"/><path stroke="none" d="M3 4.5h3v3H3zM3 10.5h3v3H3zM3 16.5h3v3H3z"/>',
  dashboard: '<path stroke="none" d="M3 3h8v10H3zM13 3h8v6h-8zM13 11h8v10h-8zM3 15h8v6H3z"/>',
  sync: '<path d="M20 12a8 8 0 0 1-14.3 4.9M4 12a8 8 0 0 1 14.3-4.9" fill="none" stroke-width="2.2"/><path d="M19 3v5h-5M5 21v-5h5" fill="none" stroke-width="2.2"/>',
  settings:
    '<path d="M12 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7z" fill="none" stroke-width="2.2"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1 7 17M17 7l2.1-2.1" fill="none" stroke-width="2.2"/>',
};

function el<K extends keyof HTMLElementTagNameMap>(doc: Document, tag: K, className: string, text?: string) {
  const node = doc.createElement(tag);
  node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function iconButton(doc: Document, icon: keyof typeof ICONS, title: string, onClick: () => void): HTMLButtonElement {
  const button = el(doc, 'button', `fut-tool fut-tool-${icon}`);
  button.type = 'button';
  button.title = title;
  button.setAttribute('aria-label', title);
  button.innerHTML = `<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="currentColor" stroke="currentColor">${ICONS[icon]}</svg>`;
  button.addEventListener('click', (event) => {
    event.preventDefault();
    onClick();
  });
  return button;
}

/**
 * A body's numbers in one column: the three resources (planets get their storage fill painted
 * behind each number), then the fleet pill when asked for.
 */
function resourceColumn(doc: Document, body: OwnBody | undefined, now: number, locale: string, withStorage: boolean): HTMLElement {
  const box = el(doc, 'span', 'fut-res');
  if (!body) {
    for (const cls of ['fut-m', 'fut-c', 'fut-d']) box.append(el(doc, 'span', `fut-cell ${cls} fut-missing`, '—'));
    return box;
  }
  const amount = estimateResources(body, now);
  const fill = withStorage ? storageFill(body, amount) : null;
  const cell = (key: 'metal' | 'crystal' | 'deuterium', cls: string) => {
    const full = fill !== null && fill[key] >= 0.9;
    const node = el(doc, 'span', full ? `fut-cell ${cls} fut-full` : `fut-cell ${cls}`, formatUnits(amount[key], locale));
    if (fill !== null) {
      const pct = Math.round(fill[key] * 100);
      node.style.setProperty('--fut-fill', `${pct}%`);
      node.classList.add('fut-has-fill');
      node.title = `${pct}%`;
    }
    box.append(node);
  };
  cell('metal', 'fut-m');
  cell('crystal', 'fut-c');
  cell('deuterium', 'fut-d');
  return box;
}

/**
 * What the ships are worth, planet and moon. With a mouse it shows only on hover, in the coordinates'
 * place (style.ts), so the row reads name + coordinates; on touch screens, with no hover, it stays as
 * a third line, the moon's part included.
 */
function fleetLine(doc: Document, planet: OwnBody | undefined, moon: OwnBody | undefined, locale: string, t: PlanetMenuOptions['t']): HTMLElement | null {
  const p = planet ? fleetValue(planet) : 0;
  const m = moon ? fleetValue(moon) : 0;
  if (!p && !m) return null;
  const line = el(doc, 'span', 'fut-fleet');
  line.title = t('planetMenu.fleetHint');
  line.dataset.words = `${t('planetMenu.fleet')}: ${[p ? formatUnits(p, locale) : '', m ? `${t('planetMenu.moon')} ${formatUnits(m, locale)}` : ''].filter(Boolean).join(' · ')}`;
  // The fleet symbol says what the number is, now that it shows only on hover.
  if (p || m) line.append(icon(doc, 'fleet', 12));
  if (p) line.append(el(doc, 'span', 'fut-fleet-p', formatUnits(p, locale)));
  if (m) {
    const moonPart = el(doc, 'span', 'fut-fleet-m');
    moonPart.innerHTML = '<svg viewBox="0 0 24 24" width="8" height="8" aria-hidden="true" fill="currentColor"><path d="M14.6 2.6A9.6 9.6 0 1 0 21.4 16 8 8 0 0 1 14.6 2.6z"/></svg>';
    moonPart.append(formatUnits(m, locale));
    line.append(moonPart);
  }
  return line;
}

const MOON_MARK = '<svg viewBox="0 0 24 24" width="12" height="12" aria-hidden="true" fill="currentColor"><path d="M14.6 2.6A9.6 9.6 0 1 0 21.4 16 8 8 0 0 1 14.6 2.6z"/></svg>';

/**
 * The fleet shown on hover, on a fading veil over the planet (style.ts): the planet's own when the
 * planet is hovered, the moon's (with the moon mark) when the moon is. Both are drawn over the planet,
 * away from the pointer: on the narrow moon tile the hand cursor covered the value.
 */
function fleetPeek(doc: Document, value: number, o: PlanetMenuOptions, cls: string, moon = false): HTMLElement {
  const peek = el(doc, 'span', `fut-fleet-peek ${cls}`);
  peek.setAttribute('aria-hidden', 'true');
  const v = el(doc, 'span', 'fut-peek-v');
  v.append(icon(doc, 'fleet', 12));
  if (moon) {
    const mark = el(doc, 'span', 'fut-peek-moonmark');
    mark.innerHTML = MOON_MARK;
    v.append(mark);
  }
  v.append(formatUnits(value, o.locale));
  peek.append(v);
  return peek;
}

/**
 * The game's CDN sometimes answers 502 and the skin vanishes. Fall back once to the
 * image's own 1x address (data-default-src, from the game markup); if that fails too,
 * draw a plain sphere so the row keeps its shape.
 */
export function guardSkin(img: HTMLImageElement): void {
  if (img.dataset.futSkin) return;
  img.dataset.futSkin = '1';
  const fail = () => {
    const fallback = img.dataset.defaultSrc;
    if (fallback && img.dataset.futSkin === '1' && img.getAttribute('src') !== fallback) {
      img.dataset.futSkin = 'retry';
      img.src = fallback;
      return;
    }
    img.classList.add('fut-noskin');
  };
  img.addEventListener('error', fail);
  img.addEventListener('load', () => img.classList.remove('fut-noskin'));
  if (img.complete && img.naturalWidth === 0 && img.getAttribute('src')) fail();
}

/** Age badge text and colour class, like OGLight's timers: minutes, capped at 60. */
export function dataAge(resourcesAt: number, now: number): { text: string; cls: string } {
  const minutes = Math.min(60, Math.max(0, Math.floor((now - resourcesAt) / 60_000)));
  const cls = minutes < 15 ? 'fut-age-fresh' : minutes <= 30 ? 'fut-age-warm' : 'fut-age-old';
  return { text: String(minutes), cls };
}

/** Time since the player last opened the body (not since a sync); a body never opened shows 60, as stale. */
function ageBadge(doc: Document, id: number | null, visits: Record<string, number> | undefined, now: number, t: PlanetMenuOptions['t']): HTMLElement | null {
  if (!id) return null;
  const at = visits?.[String(id)];
  const { text, cls } = at ? dataAge(at, now) : { text: '60', cls: 'fut-age-old' };
  const badge = el(doc, 'span', `fut-age ${cls}`, text);
  if (at) badge.dataset.at = String(at);
  badge.title = t('planetMenu.age');
  return badge;
}

/**
 * Refreshes the age badges once a minute. Display only: it reads the clock and rewrites
 * text already on the page, with no network call and no game action.
 */
let ageTimer: ReturnType<typeof setInterval> | null = null;
function startAgeClock(doc: Document): void {
  if (ageTimer !== null) return;
  ageTimer = setInterval(() => {
    doc.querySelectorAll<HTMLElement>('.fut-age[data-at]').forEach((badge) => {
      const { text, cls } = dataAge(Number(badge.dataset.at), Date.now());
      badge.textContent = text;
      badge.className = `fut-age ${cls}`;
    });
    doc.querySelectorAll<HTMLElement>('.fut-move[data-end] .t').forEach((left) => {
      const chip = left.closest<HTMLElement>('.fut-move')!;
      left.textContent = (chip.dataset.short ? remainingShort : remaining)(Number(chip.dataset.end), Date.now());
    });
  }, 60_000);
}

export function remaining(end: number, now: number): string {
  const min = Math.max(0, Math.round((end - now) / 60_000));
  if (min < 60) return `${min}m`;
  const hours = Math.floor(min / 60);
  return hours < 48 ? `${hours}h ${String(min % 60).padStart(2, '0')}m` : `${Math.floor(hours / 24)}d ${hours % 24}h`;
}

/** The time left in one unit, for a tight line: "23h", "52m", "3d". */
export function remainingShort(end: number, now: number): string {
  const min = Math.max(0, Math.round((end - now) / 60_000));
  if (min < 60) return `${min}m`;
  const hours = Math.floor(min / 60);
  return hours < 48 ? `${hours}h` : `${Math.floor(hours / 24)}d`;
}

/**
 * A relocation in progress on the planet's third line: the move glyph, the time left and, on hover, where
 * it goes and when it lands (with the game's warning when something stands in the way); then the bell
 * that reminds an hour before arrival. `compact` when fleets in flight share the line: the time in one
 * unit and no bell (it stays on the overview), so the fleets keep their room.
 */
function moveChip(doc: Document, planetId: number | null, o: PlanetMenuOptions, compact: boolean): HTMLElement | null {
  const move = planetId ? o.moves?.[String(planetId)] : undefined;
  if (!planetId || !move) return null;
  const end = move.end - (o.offset ?? 0);
  if (end <= o.now) return null;
  const clash = o.moveClash?.has(String(planetId)) ?? false;
  // Icon and time only, the time in orange when something stands in the way: the menu is full enough
  // (Nicola, 2026-12-03). The reason is in the tooltip; the bell lives on the overview and the Dashboard.
  const warn = !!move.problem || clash;
  const box = el(doc, 'span', 'fut-moveline');
  const chip = el(doc, 'span', `fut-move${warn ? ' fut-move-warn' : ''}`);
  chip.dataset.end = String(end);
  if (compact) chip.dataset.short = '1';
  chip.append(icon(doc, 'swap', 11), el(doc, 'span', 't', (compact ? remainingShort : remaining)(end, o.now)));
  const when = new Date(end).toLocaleString(o.locale, { weekday: 'short', hour: '2-digit', minute: '2-digit' });
  const lines = [o.t('move.chip', { to: move.to, time: when })];
  if (clash) lines.push(o.t('move.clash'));
  else if (move.problem) lines.push(move.problem);
  chip.title = lines.join('\n');
  chip.setAttribute('aria-label', lines.join('. '));
  detailsOnTap(doc, chip, () => o.t('settings.moves'), () => [...lines, ...fleetWords(chip)]);
  box.append(chip);
  return box;
}

/**
 * A jump gate recharging (both moons of a jump wait): the gate glyph and the time left, ticking by the
 * second, on a tab of its own so it does not mix with the planet's lines (Nicola, 2026-12-04). The moon's
 * picture dims until the gate is ready (markGate).
 */
function gateTab(doc: Document, until: number, o: PlanetMenuOptions): HTMLElement {
  const tab = el(doc, 'span', 'fut-gate');
  tab.dataset.end = String(until);
  tab.innerHTML = iconSvg('gate', 14);
  tab.append(el(doc, 'span', 't', gateClock(until, o.now)));
  const text = o.t('planetMenu.gateWait', { time: new Date(until).toLocaleTimeString(o.locale, { hour: '2-digit', minute: '2-digit' }) });
  tab.title = text;
  tab.setAttribute('aria-label', text);
  return tab;
}

/**
 * The tab hangs off the row's outer end, in the free space beside the planet bar. Never over the
 * game's banner (AGENTS.md §1.7), never past the screen edge, never where something else is drawn on
 * top: then it sits on the moon tile, over the moon's figures.
 */
function placeGateTab(doc: Document, row: HTMLElement, moon: HTMLElement, tab: HTMLElement): void {
  row.classList.add('fut-gate-out');
  row.append(tab);
  const box = tab.getBoundingClientRect();
  let limit = doc.documentElement.clientWidth;
  const banner = doc.getElementById('bannerskyscrapercomponent')?.getBoundingClientRect();
  if (banner && banner.width > 0 && banner.right > box.left) limit = Math.min(limit, banner.left);
  const hit = box.width > 0 ? doc.elementFromPoint?.(box.left + box.width / 2, box.top + box.height / 2) : null;
  if (box.width > 0 && box.right <= limit && (!hit || tab.contains(hit))) return;
  row.classList.remove('fut-gate-out');
  tab.classList.add('fut-gate-in');
  moon.append(tab);
}

/** The moon link while its gate recharges: dimmed picture, and the time for screen readers (both layouts). */
function markGate(doc: Document, moon: HTMLAnchorElement | null, until: number | undefined, o: PlanetMenuOptions): void {
  if (!moon || !until || until <= o.now) return;
  moon.classList.add('fut-gate-wait');
  moon.dataset.futGate = String(until);
  const sr = el(doc, 'span', 'fut-gate-sr', o.t('planetMenu.gateWait', { time: new Date(until).toLocaleTimeString(o.locale, { hour: '2-digit', minute: '2-digit' }) }));
  moon.append(sr);
}

/**
 * Ticks the gate clocks once a second while any is running, then stops. Display only: it reads the
 * clock and rewrites text already on the page; at zero the chip goes and the moon lights up again.
 */
let gateTimer: ReturnType<typeof setInterval> | null = null;
function startGateClock(doc: Document): void {
  if (gateTimer !== null || !doc.querySelector('[data-fut-gate]')) return;
  gateTimer = setInterval(() => {
    const now = Date.now();
    doc.querySelectorAll<HTMLElement>('.fut-gate[data-end]').forEach((chip) => {
      const end = Number(chip.dataset.end);
      if (end > now) {
        chip.querySelector('.t')!.textContent = gateClock(end, now);
        return;
      }
      chip.closest('.fut-row')?.classList.remove('fut-gate-out');
      chip.remove();
    });
    doc.querySelectorAll<HTMLElement>('[data-fut-gate]').forEach((moon) => {
      if (Number(moon.dataset.futGate) > now) return;
      moon.classList.remove('fut-gate-wait');
      delete moon.dataset.futGate;
      moon.querySelector('.fut-gate-sr')?.remove();
    });
    if (!doc.querySelector('[data-fut-gate]') && gateTimer !== null) {
      clearInterval(gateTimer);
      gateTimer = null;
    }
  }, 1000);
}

/**
 * What is being built on a body: one dot per running queue kind, in OGLight's colours, where the
 * game's wrench was. `building` = the game marks a construction here: when the queues were never
 * read (or are older than it) a single plain dot still says so. Details in the tooltip.
 */
function queueDots(doc: Document, items: QueueItem[], building: HTMLAnchorElement | null, now: number, t: PlanetMenuOptions['t'], locale: string): HTMLElement | null {
  if (!items.length && !building) return null;
  const box = el(doc, 'span', 'fut-queue');
  if (items.length) {
    box.title = items.map((i) => `${t(queueKindKey(i))}: ${queueLabel(i, locale)} · ${remaining(i.end, now)}`).join('\n');
    for (const kind of new Set(items.map((i) => i.kind))) box.append(el(doc, 'span', `fut-q fut-q-${kind}`));
  } else {
    box.title = building?.getAttribute('title') || t('planetMenu.building');
    box.append(el(doc, 'span', 'fut-q fut-q-unknown'));
  }
  return box;
}

/**
 * The plan on a body: the number of planned items and a pip coloured by where its resources stand
 * (orange: missing, blue: on their way, amber: landed but not read yet, green: all there, grey:
 * stock unknown). Hovering shows a card in the game's own style; a click opens the plan.
 */
const PLAN_ICON = '<path d="M3 4h4v4H3zM3 10h4v4H3zM3 16h4v4H3z"/><path d="M9 4.8h12v2.4H9zM9 10.8h12v2.4H9zM9 16.8h12v2.4H9z" opacity=".7"/>';

function planBadge(doc: Document, mark: PlanMark | undefined, o: PlanetMenuOptions, where: { id: number | null; name: string; coords: string; moon: boolean }): HTMLElement | null {
  if (!mark) return null;
  const b = el(doc, 'span', `fut-plan fut-plan-${mark.state}`);
  b.textContent = String(mark.items.length);
  b.tabIndex = 0;
  b.setAttribute('role', 'button');
  b.setAttribute('aria-label', `${o.t('plan.title')}: ${where.name} [${where.coords}] · ${mark.items.join(', ')}`);
  const show = () => showPlanTip(doc, b, mark, o, where);
  const hide = () => doc.getElementById(TIP_ID)?.remove();
  b.addEventListener('mouseenter', show);
  b.addEventListener('focus', show);
  b.addEventListener('mouseleave', hide);
  b.addEventListener('blur', hide);
  b.addEventListener('click', () => {
    hide();
    o.onOpenPlanner?.(where.id ?? undefined);
  });
  b.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      hide();
      o.onOpenPlanner?.(where.id ?? undefined);
    }
  });
  return b;
}

/** The hover card: body, what is planned, where the resources stand, with the game's resource symbols. */
function showPlanTip(doc: Document, anchor: HTMLElement, mark: PlanMark, o: PlanetMenuOptions, where: { name: string; coords: string; moon: boolean }): void {
  doc.getElementById(TIP_ID)?.remove();
  const tip = el(doc, 'div', `fut-plan-tip fut-plan-${mark.state}`);
  tip.id = TIP_ID;
  tip.setAttribute('role', 'tooltip');
  const head = el(doc, 'div', 'fut-pt-head');
  head.append(el(doc, 'b', '', where.name), el(doc, 'span', '', `[${where.coords}]${where.moon ? ` · ${o.t('planetMenu.moon')}` : ''}`));
  const title = el(doc, 'div', 'fut-pt-title');
  title.innerHTML = `<svg viewBox="0 0 24 24" width="12" height="12" aria-hidden="true" fill="currentColor">${PLAN_ICON}</svg>`;
  title.append(doc.createTextNode(o.t('plan.title')));
  const list = el(doc, 'ul', 'fut-pt-items');
  for (const i of mark.items) list.append(el(doc, 'li', '', i));
  const time = (ms: number) => new Date(ms).toLocaleTimeString(o.locale, { hour: '2-digit', minute: '2-digit' });
  const resRow = (r: { metal: number; crystal: number; deuterium: number }) => {
    const row = el(doc, 'div', 'fut-pt-res');
    for (const k of ['metal', 'crystal', 'deuterium'] as const) {
      if (!r[k]) continue;
      const c = el(doc, 'span', `fut-pt-${k}`);
      c.innerHTML = resIconSvg(k, 12);
      c.append(doc.createTextNode(formatUnits(r[k], o.locale)));
      row.append(c);
    }
    return row;
  };
  const status = el(doc, 'div', 'fut-pt-status');
  const say = (text: string) => status.append(el(doc, 'div', 'fut-pt-say', text));
  const sent = mark.pending.metal + mark.pending.crystal + mark.pending.deuterium > 0;
  const sentText = mark.pending.arriveAt > o.now ? o.t('plan.sentArriving', { time: time(mark.pending.arriveAt) }) : o.t('plan.sentArrived');
  if (mark.state === 'ready') say(o.t('plan.readyHere'));
  else if (mark.state === 'unknown') say(o.t('plan.unknownHere'));
  else if (mark.state === 'missing') {
    say(o.t('plan.missingHere'));
    status.append(resRow(mark.lack ?? { metal: 0, crystal: 0, deuterium: 0 }));
  }
  if (mark.state !== 'ready' && mark.state !== 'unknown' && sent) {
    const line = el(doc, 'div', 'fut-pt-say fut-pt-sent', sentText);
    status.append(line, resRow(mark.pending));
  }
  tip.append(head, title, list, status);
  doc.body.append(tip);
  const box = anchor.getBoundingClientRect();
  const view = doc.defaultView;
  const w = tip.offsetWidth;
  const hgt = tip.offsetHeight;
  const vw = view?.innerWidth ?? 1200;
  const vh = view?.innerHeight ?? 800;
  const left = box.right + 10 + w > vw ? box.left - 10 - w : box.right + 10;
  tip.style.left = `${Math.max(4, left)}px`;
  tip.style.top = `${Math.max(4, Math.min(box.top + box.height / 2 - hgt / 2, vh - hgt - 4))}px`;
}

/** Removes everything Future added, so the menu can be redrawn without duplicates. */
export function clearPlanetMenu(doc: Document): void {
  closeCard(doc);
  doc
    .querySelectorAll('.fut-res, .fut-line3, .fut-gate, .fut-fleet, .fut-fleet-peek, .fut-moon-label, .fut-menu-bar, .fut-toolbar, .fut-settings, .fut-totals, .fut-nomoon, .fut-age, .fut-queue, .fut-plancol, #fut-plan-tip')
    .forEach((n) => n.remove());
  doc.querySelectorAll('.fut-name').forEach((wrap) => wrap.replaceWith(...Array.from(wrap.childNodes)));
  doc.querySelectorAll('.fut-row').forEach((n) => n.classList.remove('fut-row', 'fut-current', 'fut-has-flights', 'fut-gate-out'));
  doc.querySelectorAll<HTMLElement>('[data-fut-gate]').forEach((n) => {
    n.classList.remove('fut-gate-wait');
    delete n.dataset.futGate;
  });
  doc.querySelectorAll('.fut-gate-sr').forEach((n) => n.remove());
}

function formatTime(at: number, locale: string): string {
  return new Date(at).toLocaleString(locale, { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
}

/**
 * The game's own colony counter («3/7 Planets», hidden to make room), as a thin line under the toolbar: its word for
 * planets, the planets held out of those astrophysics allows, and how many are still to colonise.
 */
function colonyLine(o: PlanetMenuOptions, colonies: string): HTMLElement {
  const { doc } = o;
  const line = el(doc, 'div', 'fut-colonies');
  const ico = el(doc, 'span', 'fut-cell-i');
  ico.innerHTML = iconSvg('planet', 12);
  const [figures, used, most] = /(\d+)\s*\/\s*(\d+)/.exec(colonies) ?? [];
  if (!figures) {
    line.append(ico, el(doc, 'span', 'fut-cell-k', colonies));
    return line;
  }
  line.title = o.t('bar.coloniesHint');
  line.append(ico, el(doc, 'span', 'fut-cell-k', colonies.replace(figures, '').trim()), el(doc, 'b', '', `${used}/${most}`));
  const free = Number(most) - Number(used);
  if (free > 0) line.append(el(doc, 'span', 'fut-colonies-free', o.t('bar.coloniesFree', { n: free })));
  return line;
}

/**
 * Toolbar: two lines that already say something and open their window (what the account produces
 * a day, what the construction plan still misses); sync and settings stacked on the right.
 * The journal and the targets live in the dock under the game's menu (../dock).
 */
function toolbar(o: PlanetMenuOptions, colonies: string): HTMLElement {
  const { doc, t } = o;
  const bar = el(doc, 'div', 'fut-toolbar');
  const fmt = (n: number) => formatUnits(n, o.locale);
  const msu = (r: { metal: number; crystal: number; deuterium: number }) => r.metal + r.crystal * 1.5 + r.deuterium * 3;

  /** One tile: icon and name on top, the number below with its unit. Two tiles side by side. */
  const cell = (glyph: keyof typeof ICONS, label: string, value: string, unit: string, cls: string, title: string, onClick?: () => void) => {
    const b = el(doc, 'button', 'fut-cell');
    b.type = 'button';
    b.title = title;
    const top = el(doc, 'span', 'fut-cell-t');
    const ico = el(doc, 'span', 'fut-cell-i');
    ico.innerHTML = `<svg viewBox="0 0 24 24" width="12" height="12" aria-hidden="true" fill="currentColor" stroke="currentColor">${ICONS[glyph]}</svg>`;
    top.append(ico, el(doc, 'span', 'fut-cell-k', label));
    const v = el(doc, 'span', `fut-cell-v ${cls}`.trim());
    v.append(value);
    if (unit) v.append(' ', el(doc, 'small', '', unit));
    b.append(top, v);
    if (onClick) b.addEventListener('click', onClick);
    else b.disabled = true;
    bar.append(b);
  };

  const perDay = o.snapshot ? msu(totals(o.snapshot, o.now).perHour) * 24 : null;
  cell('dashboard', t('bar.prod'), perDay === null ? '—' : formatSigned(perDay, o.locale), perDay === null ? '' : t('bar.msuDay'), '', `${t('dash.title')}${perDay === null ? '' : ` · ${t('bar.dashHint')}`}`, o.onOpenDashboard);

  const count = o.planCount ?? 0;
  const gap = o.planGap;
  const known = count > 0 && gap !== null && gap !== undefined;
  // What is still missing, as a negative amount: "−1,2G".
  const planValue = !count ? '—' : !known ? '?' : gap > 0 ? `−${fmt(gap)}` : t('bar.ready');
  cell(
    'planner',
    // The name alone: with the count beside it («Piano · 60») it did not fit the tile; the count is in the title.
    t('bar.planEmpty'),
    planValue,
    '',
    !known ? '' : gap > 0 ? 'fut-warn' : 'fut-ok',
    `${t('plan.title')}${count ? ` · ${t('bar.planItems', { n: count })}` : ''}${known && gap > 0 ? ` · ${t('bar.missing')} ${fmt(gap)}` : ''}${count && gap ? ` · ${t('bar.planHint')}` : ''}`,
    () => o.onOpenPlanner?.(),
  );

  const side = el(doc, 'div', 'fut-side');
  const lastSync = o.snapshot ? t('toolbar.lastSync', { time: formatTime(o.snapshot.fetchedAt, o.locale) }) : '';
  const sync = iconButton(doc, 'sync', [t('sync.button'), lastSync].filter(Boolean).join(' · '), () => {
    if (sync.classList.contains('fut-busy')) return;
    sync.classList.add('fut-busy');
    sync.classList.remove('fut-failed');
    o.onSync()
      .then((ok) => {
        // On success the menu is redrawn; on failure this button stays and says so.
        if (ok) return;
        sync.classList.add('fut-failed');
        sync.title = t('sync.failed');
      })
      .finally(() => sync.classList.remove('fut-busy'));
  });
  // Data older than an hour: the sync button says so.
  if (!o.snapshot || o.now - o.snapshot.fetchedAt > 3_600_000) sync.classList.add('fut-stale');
  const gear = iconButton(doc, 'settings', t('toolbar.settings'), () => o.onOpenSettings?.({ colonies }));
  gear.setAttribute('aria-haspopup', 'dialog');
  side.append(sync, gear);
  bar.append(side);
  if (colonies) bar.append(colonyLine(o, colonies));
  return bar;
}


/**
 * The game reloads the whole planet bar on its own (`reloadComponent('planetbar')`, from its
 * websocket when a construction ends or a fleet event arrives), wiping Future's menu. Watch the
 * bar and redraw when the toolbar is gone. Page only: no network call, no game action.
 */
export function watchPlanetBar(doc: Document, redraw: () => void): void {
  const bar = doc.getElementById('planetbarcomponent');
  const view = doc.defaultView;
  if (!bar || !view) return;
  let queued = false;
  new view.MutationObserver(() => {
    if (queued || bar.querySelector('.fut-toolbar') || !doc.getElementById('planetList')) return;
    queued = true;
    // After the game has finished filling the bar in.
    view.setTimeout(() => {
      queued = false;
      if (!bar.querySelector('.fut-toolbar') && doc.getElementById('planetList')) redraw();
    }, 0);
  }).observe(bar, { childList: true, subtree: true });
}

/* ------------------------------------------------------------------ */
/* Fleets in flight per body (data/events)                             */
/* ------------------------------------------------------------------ */

/** The fleet bar's icon for an own mission, and its colour (core/sheet MISSION_TONES) where it has one. */
const MISSION_LOOK: Record<number, { icon: FleetIcon; tone?: keyof typeof MISSION_TONES }> = {
  1: { icon: 'ships' }, 2: { icon: 'ships' }, 3: { icon: 'transport', tone: 'transport' }, 4: { icon: 'deploy', tone: 'deploy' },
  5: { icon: 'reserve' }, 6: { icon: 'spy' }, 7: { icon: 'planet' }, 8: { icon: 'cargo' }, 9: { icon: 'ships' },
  15: { icon: 'expedition', tone: 'expedition' }, 18: { icon: 'expedition', tone: 'expedition' },
};
/** The way, as the board's own arrows: leaving (→), coming back (←), arriving here (↓). */
const WAY_MARK = { out: { icon: 'next', turn: 0 }, back: { icon: 'back', turn: 0 }, in: { icon: 'chevron', turn: 0 } } as const;

function clock(at: number, locale: string): string {
  return new Date(at).toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

/**
 * The details of a red tile or of the fleets line, in the plan's card style: a title and one line each.
 * Opened by a tap or click on them (a tooltip never shows on a touch screen, and the tap would open the
 * planet); the next tap anywhere closes it.
 */
function showInfoTip(doc: Document, anchor: HTMLElement, title: string, lines: string[]): void {
  doc.getElementById(TIP_ID)?.remove();
  // A phone: on the touch bar, which keeps its size on the zoomed-out page (a card here would be tiny).
  const note = el(doc, 'div', 'fut-info-note');
  const shut = el(doc, 'button', '');
  shut.append(icon(doc, 'close', 16));
  shut.type = 'button';
  shut.setAttribute('aria-label', title);
  shut.addEventListener('click', (e) => {
    e.preventDefault();
    setTouchNote(doc, null);
  });
  noteOf.set(note, anchor);
  const text = el(doc, 'span', 'q');
  text.append(el(doc, 'b', '', title));
  for (const line of lines) text.append(el(doc, 'span', 'l', line));
  note.append(text, shut);
  if (setTouchNote(doc, note)) return;
  const tip = el(doc, 'div', 'fut-plan-tip fut-info-tip');
  tip.id = TIP_ID;
  tip.setAttribute('role', 'tooltip');
  const head = el(doc, 'div', 'fut-pt-head');
  head.append(el(doc, 'b', '', title));
  const list = el(doc, 'ul', 'fut-pt-items');
  for (const line of lines) list.append(el(doc, 'li', '', line));
  tip.append(head, list);
  doc.body.append(tip);
  const box = anchor.getBoundingClientRect();
  const view = doc.defaultView;
  const vw = view?.innerWidth ?? 1200;
  const vh = view?.innerHeight ?? 800;
  const left = box.right + 10 + tip.offsetWidth > vw ? box.left - 10 - tip.offsetWidth : box.right + 10;
  tip.style.left = `${Math.max(4, left)}px`;
  tip.style.top = `${Math.max(4, Math.min(box.top + box.height / 2 - tip.offsetHeight / 2, vh - tip.offsetHeight - 4))}px`;
  const close = (e: Event) => {
    doc.removeEventListener('click', close, true);
    // On the same spot the click is the anchor's own: it closes the card, instead of finding it gone and opening it again.
    if (!anchor.contains(e.target as Node)) tip.remove();
  };
  // After this tap has finished: the next one, anywhere, closes it.
  (view ?? globalThis).setTimeout(() => doc.addEventListener('click', close, true), 0);
}

/** The spot a note on the touch bar was opened from. */
const noteOf = new WeakMap<Element, HTMLElement>();
/** What the ships on this row are worth, for the details: on a crowded touch screen the figure leaves the line. */
const fleetWords = (node: HTMLElement): string[] => {
  const line = node.closest('.fut-line3')?.querySelector<HTMLElement>('.fut-fleet');
  return line?.dataset.words ? [line.dataset.words] : [];
};

/** A tap on `node` (inside the planet's link) shows its details instead of opening the planet; the next one closes them. */
function detailsOnTap(doc: Document, node: HTMLElement, title: () => string, lines: () => string[]): void {
  node.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (doc.getElementById(TIP_ID)) return doc.getElementById(TIP_ID)?.remove();
    const note = doc.querySelector('.fut-info-note');
    if (note && noteOf.get(note) === node) return void setTouchNote(doc, null);
    showInfoTip(doc, node, title(), lines());
  });
}

/**
 * An enemy landing on this planet or moon: the tile lights up red (attack, or espionage a little softer),
 * as Nicola reports OGLight does. Only the red, no symbol on it (Nicola, 2026-11-29); the arrival time stays
 * for screen readers in a hidden line. Painted from the list read when the page loaded: it shows on the
 * player's next page, never by itself (no timer, no alarm: AGENTS.md §1.3, §1.4).
 */
function markThreat(link: HTMLElement | null, ev: BodyEvents | undefined, o: PlanetMenuOptions): void {
  if (!link) return;
  link.classList.remove('fut-attack', 'fut-spy');
  link.querySelector(':scope > .fut-threat')?.remove();
  if (!ev || (ev.attack === null && ev.spy === null)) return;
  const { doc, t } = o;
  link.classList.add(ev.attack !== null ? 'fut-attack' : 'fut-spy');
  const lines: string[] = [];
  if (ev.attack !== null) lines.push(t('threat.attack', { time: clock(ev.attack, o.locale) }));
  if (ev.spy !== null) lines.push(t('threat.spy', { time: clock(ev.spy, o.locale) }));
  link.append(el(doc, 'span', 'fut-threat', lines.join('. ')));
}

/**
 * The player's own fleets tied to this row: one chip per mission and way (→ leaving, ← coming back,
 * ↓ arriving here), with how many fleets; the moon's after a moon mark. Details in the tooltip.
 */
function flightChips(doc: Document, planet: BodyEvents | undefined, moon: BodyEvents | undefined, o: PlanetMenuOptions): HTMLElement | null {
  const groups = [planet?.own ?? [], moon?.own ?? []];
  if (!groups[0]!.length && !groups[1]!.length) return null;
  const line = el(doc, 'span', 'fut-flights');
  const lines: string[] = [];
  const order = { out: 0, in: 1, back: 2 } as const;
  groups.forEach((own, i) => {
    if (!own.length) return;
    if (i === 1) {
      const mark = el(doc, 'span', 'fut-fl-moon');
      mark.innerHTML = MOON_MARK;
      line.append(mark);
      lines.push(o.t('flights.moon'));
    }
    for (const f of [...own].sort((a, b) => order[a.way] - order[b.way] || a.first - b.first)) {
      const look = MISSION_LOOK[f.mission] ?? { icon: 'ships' as FleetIcon };
      const chip = el(doc, 'span', 'fut-fl');
      chip.dataset.way = f.way;
      if (look.tone) chip.style.setProperty('--tone', MISSION_TONES[look.tone]);
      chip.innerHTML = iconSvg(look.icon, 11);
      const way = el(doc, 'span', 'w');
      way.append(icon(doc, WAY_MARK[f.way].icon, 10));
      chip.append(way);
      if (f.count > 1) chip.append(el(doc, 'span', 'n', String(f.count)));
      const text = o.t(`flights.${f.way}`, { mission: o.t(`mission.${f.mission}`), n: f.count, time: clock(f.first, o.locale) });
      chip.title = text;
      lines.push(`${i === 1 ? '  ' : ''}${text}`);
      line.append(chip);
    }
  });
  line.title = lines.join('\n');
  line.setAttribute('aria-label', lines.join('. '));
  line.setAttribute('role', 'button');
  detailsOnTap(doc, line, () => [line.closest('a')?.querySelector('.planet-name')?.textContent?.trim(), o.t('flights.title')].filter(Boolean).join(' · '), () => [...lines, ...fleetWords(line)]);
  return line;
}

/**
 * The third line when it is too full (touch screens, where the fleet's worth stays on it): the moon's worth gives way,
 * then the planet's, whole and never cut (the details on tap still say them); then the fleets in flight draw closer.
 */
function fitThird(doc: Document, third: HTMLElement): void {
  const worth = third.querySelector<HTMLElement>(':scope > .fut-fleet');
  const flights = third.querySelector<HTMLElement>(':scope > .fut-flights');
  const parts = worth ? [worth.querySelector<HTMLElement>('.fut-fleet-p') && worth.querySelector<HTMLElement>('.fut-fleet-m'), worth].filter((x) => x !== null) : [];
  parts.forEach((x) => (x.hidden = false));
  if (flights) fitFlights(doc, flights);
  const over = () => third.scrollWidth > third.clientWidth || !!flights?.querySelector('.fut-fl-more');
  for (const x of parts) {
    if (!over()) return;
    x.hidden = true;
    if (flights) fitFlights(doc, flights);
  }
}

/**
 * Many missions do not fit the name's width: first the chips draw closer, then the last ones give way to
 * a «+N» (the fleets left out); the tooltip and the tap still list them all. Measured when the whole menu
 * is drawn, and again once the board's font has loaded.
 */
function fitFlights(doc: Document, line: HTMLElement): void {
  line.classList.remove('fut-fl-tight');
  line.querySelector('.fut-fl-more')?.remove();
  line.querySelectorAll<HTMLElement>('[hidden]').forEach((n) => (n.hidden = false));
  const over = () => line.scrollWidth > line.clientWidth;
  if (!over()) return;
  line.classList.add('fut-fl-tight');
  if (!over()) return;
  const more = el(doc, 'span', 'fut-fl fut-fl-more');
  line.append(more);
  const shown = [...line.querySelectorAll<HTMLElement>('.fut-fl:not(.fut-fl-more), .fut-fl-moon')];
  let left = 0;
  while (shown.length) {
    const last = shown.pop()!;
    last.hidden = true;
    left += last.classList.contains('fut-fl') ? Number(last.querySelector('.n')?.textContent || 1) : 0;
    // The moon mark never closes the line.
    if (shown.at(-1)?.classList.contains('fut-fl-moon')) shown.pop()!.hidden = true;
    more.textContent = `+${left}`;
    if (!over()) break;
  }
}

/**
 * The game's card per link: its text kept while it is still on the link (`keepGameCard`, cheap), read into
 * lines the first time the card opens, then kept for later redraws.
 */
const gameSources = new WeakMap<HTMLElement, string>();
const gameCards = new WeakMap<HTMLElement, GameCard | null>();
function keepGameCard(link: HTMLElement): void {
  const raw = gameCardSource(link);
  if (raw && raw !== gameSources.get(link)) {
    gameSources.set(link, raw);
    gameCards.delete(link);
  }
}
function gameCardOf(link: HTMLElement): GameCard | null {
  keepGameCard(link);
  if (!gameCards.get(link)) gameCards.set(link, readGameCard(link, gameSources.get(link) ?? null));
  return gameCards.get(link) ?? null;
}

/**
 * What is going on at a body, for the card: enemies landing, own fleets, constructions, the moon's gate,
 * a relocation. Each time as when the card opens (no clock of its own: it is rebuilt on every opening).
 */
function activityOf(entry: PlanetListEntry, moon: boolean, o: PlanetMenuOptions): CardLine[] {
  const now = Date.now();
  const lines: CardLine[] = [];
  const ev = o.events?.get(`${entry.coords}|${moon ? 'm' : 'p'}`);
  if (ev?.attack != null) lines.push({ text: o.t('threat.attack', { time: clock(ev.attack, o.locale) }), tone: 'bad' });
  if (ev?.spy != null) lines.push({ text: o.t('threat.spy', { time: clock(ev.spy, o.locale) }), tone: 'warn' });
  for (const f of ev?.own ?? []) lines.push({ text: o.t(`flights.${f.way}`, { mission: o.t(`mission.${f.mission}`), n: f.count, time: clock(f.first, o.locale) }) });
  const id = moon ? entry.moonId : entry.planetId;
  for (const i of id ? activeItems(o.queues?.bodies[String(id)], now) : []) lines.push({ text: `${o.t(queueKindKey(i))}: ${queueLabel(i, o.locale)} · ${remaining(i.end, now)}` });
  const gate = entry.moonId ? o.gates?.[String(entry.moonId)] : undefined;
  if (gate && gate > now) lines.push({ text: `${o.t('planetMenu.gateWait', { time: new Date(gate).toLocaleTimeString(o.locale, { hour: '2-digit', minute: '2-digit' }) })} · ${gateClock(gate, now)}` });
  const move = !moon && entry.planetId ? o.moves?.[String(entry.planetId)] : undefined;
  const end = move ? move.end - (o.offset ?? 0) : 0;
  if (move && end > now) {
    const when = new Date(end).toLocaleString(o.locale, { weekday: 'short', hour: '2-digit', minute: '2-digit' });
    lines.push({ text: o.t('move.chip', { to: move.to, time: when }) });
    const clash = o.moveClash?.has(String(entry.planetId));
    if (clash || move.problem) lines.push({ text: clash ? o.t('move.clash') : move.problem!, tone: 'warn' });
  }
  return lines;
}

/** Builds Future's card for a planet or moon link of the list, from this redraw's data. */
function cardBuilder(o: PlanetMenuOptions, byId: Map<number, OwnBody>): (link: HTMLAnchorElement) => HTMLElement | null {
  const parts = o.settings.cardParts ?? CARD_PARTS;
  const techName = o.techName ?? ((id: number) => String(id));
  return (link) => {
    const entry = o.entries.find((e) => e.planetLink === link || e.moonLink === link);
    if (!entry) return null;
    const moon = link === entry.moonLink;
    const id = moon ? entry.moonId : entry.planetId;
    const body = id ? byId.get(id) : undefined;
    const pic = link.querySelector<HTMLImageElement>(moon ? 'img.icon-moon' : 'img.planetPic');
    const name = (moon ? pic?.getAttribute('alt') || body?.name : entry.name) || entry.name;
    return buildCard(o.doc, { moon, name, coords: entry.coords, pic, game: gameCardOf(link), body, activity: activityOf(entry, moon, o) }, { t: o.t, techName, parts });
  };
}

/** What the menu on the page was drawn from. */
const drawn = new WeakMap<Document, string>();
const minute = (at: number) => Math.floor(at / 60_000);
/**
 * Everything the menu shows, as text: the same as last time and the menu on the page is already right (each page
 * load asks for it again when its reads land, most often with nothing new). Moments count by the minute and
 * amounts as they are written: production moves them every second, never what the player reads.
 */
function looksOf(o: PlanetMenuOptions): string {
  const amounts = (r: { metal: number; crystal: number; deuterium: number } | null) => r && [r.metal, r.crystal, r.deuterium].map((n) => formatUnits(n, o.locale));
  return JSON.stringify([
    minute(o.now), o.locale, o.settings, o.offset, o.visits, o.flying, o.moves, o.gates, o.planCount,
    o.planGap == null ? null : formatUnits(o.planGap, o.locale),
    o.snapshot && { ...o.snapshot, bodies: o.snapshot.bodies.map((b) => ({ ...b, resourcesAt: minute(b.resourcesAt) })) },
    o.queues?.bodies,
    [...(o.events ?? [])],
    [...(o.moveClash ?? [])],
    Object.entries(o.planMarks ?? {}).map(([id, m]) => [id, m.state, m.items, amounts(m.lack), amounts(m.pending), m.pending.arriveAt]),
    o.entries.map((e) => [e.planetId, e.moonId, e.name, e.coords, e.current, !!e.construction.planet, !!e.construction.moon]),
    o.doc.getElementById('countColonies')?.textContent,
  ]);
}

export function renderPlanetMenu(o: PlanetMenuOptions): void {
  const { doc } = o;
  const list = doc.getElementById('planetList');
  if (!list) return;
  const looks = looksOf(o);
  if (drawn.get(doc) === looks && doc.querySelector('.fut-toolbar') && o.entries.every((e) => e.element.classList.contains('fut-row'))) return;
  drawn.set(doc, looks);

  if (!doc.getElementById(STYLE_ID)) {
    const style = el(doc, 'style', '');
    style.id = STYLE_ID;
    style.textContent = PLANET_MENU_CSS;
    doc.head.append(style);
  }

  clearPlanetMenu(doc);
  // The side-by-side menu always takes the extra width and shifts the banner by as much, whatever the window
  // (Nicola, 2026-12-08: on a narrow window the menu went back to the game's list). A banner the shift pushes
  // past the edge stays whole, reached by scrolling, as on a phone; OGLight shifts it 150px on every screen
  // (docs/OGLIGHT-RULES.md rule 16).
  doc.getElementById('planetbarcomponent')?.classList.add('fut-wide');
  doc.body.classList.add('fut-banner-shift', 'fut-on');
  list.classList.add('fut-menu');

  const byId = new Map((o.snapshot?.bodies ?? []).map((b) => [b.id, b]));
  const view = { fleet: o.settings.showFleet === true, t: o.t };
  list.style.removeProperty('--fut-row-h');

  const cardMode = o.settings.card ?? 'future';
  const showGate = isOn(o.settings, 'showGate');
  const crowded: HTMLElement[] = [];
  // Enemies landing: on the game's own planet and moon links, whichever layout is on.
  for (const entry of o.entries) {
    markThreat(entry.planetLink, o.events?.get(`${entry.coords}|p`), o);
    markThreat(entry.moonLink, o.events?.get(`${entry.coords}|m`), o);
    if (showGate) markGate(doc, entry.moonLink, entry.moonId ? o.gates?.[String(entry.moonId)] : undefined, o);
    // The game's card stays only when the player picked it; Future's card (or none) takes its place.
    // Its text and links are read first, for Future's card.
    for (const l of [entry.planetLink, entry.moonLink]) if (l) keepGameCard(l);
    setGameTip(entry.planetLink, cardMode === 'game');
    setGameTip(entry.moonLink, cardMode === 'game');
  }
  watchPlanetCards(doc, list, cardMode === 'future' ? cardBuilder(o, byId) : null);
  for (const entry of o.entries) {
    entry.element.classList.add('fut-row');
    if (entry.current) entry.element.classList.add('fut-current');

    const link = entry.planetLink;
    if (link) {
      const wrap = el(doc, 'span', 'fut-name');
      link.querySelectorAll('.planet-name, .planet-koords').forEach((n) => wrap.append(n));
      const planetBody = entry.planetId ? byId.get(entry.planetId) : undefined;
      // Third line: the fleet's worth (touch screens) and the fleets in flight, side by side so the row
      // keeps its height.
      const third = el(doc, 'span', 'fut-line3');
      const flights = !isOn(o.settings, 'showFlights') ? null : flightChips(doc, o.events?.get(`${entry.coords}|p`), entry.moonId ? o.events?.get(`${entry.coords}|m`) : undefined, o);
      // A relocation leads the line; with fleets in flight it shrinks so they keep their room.
      const moving = !isOn(o.settings, 'showMoves') ? null : moveChip(doc, entry.planetId, o, !!flights);
      if (moving) {
        third.append(moving);
        entry.element.classList.add('fut-has-flights');
      }
      if (view.fleet) {
        const line = fleetLine(doc, planetBody, entry.moonId ? byId.get(entry.moonId) : undefined, o.locale, o.t);
        if (line) third.append(line);
      }
      if (flights) {
        third.append(flights);
        entry.element.classList.add('fut-has-flights');
      }
      if (third.childElementCount) wrap.append(third);
      link.append(wrap, resourceColumn(doc, planetBody, o.now, o.locale, isOn(o.settings, 'showStorage')));
      if (third.childElementCount) crowded.push(third);
      // The planet's fleet: on hover a veil over the whole planet, fading in from the planet's picture,
      // with the value on the right (pointer devices; touch screens keep the third line above). Only
      // when the planet itself has ships.
      const pf = planetBody && view.fleet ? fleetValue(planetBody) : 0;
      if (pf) link.append(fleetPeek(doc, pf, o, 'fut-peek-planet'));

      const age = isOn(o.settings, 'showAge') ? ageBadge(doc, entry.planetId, o.visits, o.now, o.t) : null;
      if (age) link.append(age);
      // The game's wrench is hidden: the dots say what is being built, not only that something is.
      const pq = !isOn(o.settings, 'showQueues') ? null : queueDots(doc, entry.planetId ? activeItems(o.queues?.bodies[String(entry.planetId)], o.now) : [], entry.construction.planet, o.now, o.t, o.locale);
      if (pq) link.append(pq);
    }

    const moon = entry.moonLink;
    let gap: HTMLElement | null = null;
    if (moon) {
      const moonBody = entry.moonId ? byId.get(entry.moonId) : undefined;
      moon.append(resourceColumn(doc, moonBody, o.now, o.locale, false));
      // The moon's fleet: its own veil, drawn to the left over the planet (style.ts), away from the pointer
      // that rests on the narrow moon tile. Sized to the planet when the moon is hovered or focused.
      const mf = moonBody && view.fleet ? fleetValue(moonBody) : 0;
      if (mf) {
        const peek = fleetPeek(doc, mf, o, 'fut-peek-moon', true);
        const fit = () => {
          const w = entry.planetLink?.offsetWidth ?? 0;
          if (w > 0) peek.style.setProperty('--fut-peek-w', `${w}px`);
        };
        moon.addEventListener('mouseenter', fit);
        moon.addEventListener('focus', fit);
        moon.append(peek);
      }
      const age = isOn(o.settings, 'showAge') ? ageBadge(doc, entry.moonId, o.visits, o.now, o.t) : null;
      if (age) moon.append(age);
      const mq = !isOn(o.settings, 'showQueues') ? null : queueDots(doc, entry.moonId ? activeItems(o.queues?.bodies[String(entry.moonId)], o.now) : [], entry.construction.moon, o.now, o.t, o.locale);
      if (mq) moon.append(mq);
    } else {
      // Keeps the planet columns aligned on planets without a moon.
      gap = el(doc, 'span', 'fut-nomoon');
      link?.after(gap);
    }
    // The plan, in a slim column at the row's outer end, on every row: a body with nothing planned
    // keeps an empty slot, so the column always shows where planned levels will appear.
    {
      const col = el(doc, 'span', 'fut-plancol');
      const pb = planBadge(doc, entry.planetId ? o.planMarks?.[String(entry.planetId)] : undefined, o, { id: entry.planetId, name: entry.name, coords: entry.coords, moon: false });
      const moonName = entry.moonLink?.querySelector('img')?.getAttribute('alt') || entry.name;
      const mb = planBadge(doc, entry.moonId ? o.planMarks?.[String(entry.moonId)] : undefined, o, { id: entry.moonId, name: moonName, coords: entry.coords, moon: true });
      if (pb) pb.classList.add('fut-plan-p');
      if (mb) mb.classList.add('fut-plan-m');
      // Planet on top, moon below: each keeps its half even when the other has nothing planned.
      const empty = () => {
        const slot = el(doc, 'span', 'fut-plan-empty');
        slot.setAttribute('aria-hidden', 'true');
        return slot;
      };
      col.append(pb ?? (entry.planetId ? empty() : el(doc, 'span', '')), mb ?? (moon ? empty() : el(doc, 'span', '')));
      const after = moon ?? gap;
      if (after) after.after(col);
      else entry.element.append(col);
    }
    entry.element.querySelectorAll<HTMLImageElement>('img.planetPic, img.icon-moon').forEach(guardSkin);
    // Last, once the row has its final width: the tab measures where it lands.
    const gateUntil = entry.moonId ? o.gates?.[String(entry.moonId)] : undefined;
    if (showGate && moon && gateUntil && gateUntil > o.now) placeGateTab(doc, entry.element, moon, gateTab(doc, gateUntil, o));
  }
  const fit = () => crowded.forEach((line) => line.isConnected && fitThird(doc, line));
  fit();
  if (doc.fonts?.status === 'loading') void doc.fonts.ready.then(fit);

  startAgeClock(doc);
  startGateClock(doc);
  const colonies = (doc.getElementById('countColonies')?.textContent ?? '').replace(/\s+/g, ' ').trim();
  list.before(toolbar(o, colonies));

  if (o.snapshot && isOn(o.settings, 'showTotals')) {
    // A small table: what the whole account holds now and makes in a day; MSU sums the three.
    const base = totals(o.snapshot, o.now);
    const perHour = base.perHour;
    // Resources travelling in the player's fleets are still the player's: counted in the stock.
    const fly = o.flying ?? { metal: 0, crystal: 0, deuterium: 0 };
    const stock = { metal: base.stock.metal + fly.metal, crystal: base.stock.crystal + fly.crystal, deuterium: base.stock.deuterium + fly.deuterium };
    const msu = (r: { metal: number; crystal: number; deuterium: number }) => r.metal + r.crystal * 1.5 + r.deuterium * 3;
    const box = el(doc, 'div', 'fut-totals');
    box.setAttribute('role', 'table');
    const row = (cls: string, cells: [string, string, string], glyph?: FleetIcon) => {
      const r = el(doc, 'div', `fut-trow ${cls}`.trim());
      r.setAttribute('role', 'row');
      cells.forEach((text, i) => {
        const c = el(doc, 'span', i ? 'fut-tnum' : 'fut-tname');
        c.setAttribute('role', 'cell');
        // No header row (the box stays compact): each figure says what it is on hover and to screen readers.
        if (i && text) {
          c.title = o.t(i === 1 ? 'totals.stock' : 'totals.day');
          c.setAttribute('aria-label', `${c.title}: ${text}`);
        }
        // Each line's symbol (the same as the fleet page's), in that line's colour.
        if (!i && glyph) {
          const ico = el(doc, 'span', 'fut-tico');
          ico.innerHTML = iconSvg(glyph, 13);
          c.append(ico);
        }
        c.append(el(doc, 'span', 'fut-tlabel', text));
        r.append(c);
      });
      box.append(r);
    };
    const line = (label: string, value: number, rate: number, cls: string, glyph: FleetIcon) => row(cls, [label, formatUnits(value, o.locale), formatSigned(rate * 24, o.locale)], glyph);
    line(o.t('res.metal'), stock.metal, perHour.metal, 'fut-m', 'metal');
    line(o.t('res.crystal'), stock.crystal, perHour.crystal, 'fut-c', 'crystal');
    line(o.t('res.deuterium'), stock.deuterium, perHour.deuterium, 'fut-d', 'deuterium');
    const plain = (r: { metal: number; crystal: number; deuterium: number }) => r.metal + r.crystal + r.deuterium;
    if (o.settings.totalView === 'sum') line(o.t('totals.sum'), plain(stock), plain(perHour), 'fut-msu', 'total');
    else line('MSU', msu(stock), msu(perHour), 'fut-msu', 'total');
    const flyTotal = o.settings.totalView === 'sum' ? plain(fly) : msu(fly);
    if (flyTotal > 0) {
      row('fut-flyrow', [o.t('totals.flying'), formatUnits(flyTotal, o.locale), ''], 'transport');
      const r = box.lastElementChild as HTMLElement;
      r.title = o.t('totals.flyingHint', { metal: formatUnits(fly.metal, o.locale), crystal: formatUnits(fly.crystal, o.locale), deuterium: formatUnits(fly.deuterium, o.locale) });
    }
    if (view.fleet) row('fut-fleetrow', [o.t('planetMenu.fleet'), formatUnits(o.snapshot.bodies.reduce((sum, b) => sum + fleetValue(b), 0), o.locale), ''], 'fleetValue');
    list.after(box);
  }
}
