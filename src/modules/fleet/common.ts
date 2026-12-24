/**
 * Pieces of the fleet page shared by the bar (index.ts) and the rules editor (rules.ts): the bodies and options
 * they are given, the saved profiles and settings, a button, the guard that keeps our fields away from the game's
 * keys, a body's names and its fleetsave target.
 */
import type { Store } from '../../core/storage';
import { settingsFrom, parseCoords, PROFILES_KEY, SETTINGS_KEY, type FleetProfile, type FleetSettings, type FleetsaveProfile, resolveTarget, systemText } from '../../engines/fleet';
import { SERVER_DATA_KEY, type ServerData } from '../../data/server-data';
import { universeOf } from '../messages/spy-table';
import { el } from '../../core/dom';
export { el };

export interface FleetBody {
  planetId: number | null;
  moonId: number | null;
  name: string;
  /** "g:s:p" */
  coords: string;
}

export interface FleetOptions {
  doc: Document;
  store: Store;
  bodyId: number;
  bodies: FleetBody[];
  t: (key: string, vars?: Record<string, string | number>) => string;
  locale: string;
  /** Server clock minus this computer's, in ms, read when the page loaded (ACS timings). */
  offset?: number;
  /** Current URL, and how to open another one (overridable in tests). */
  href?: string;
  navigate?: (url: string) => void;
  /** Opens Future's settings: on the fleet section, on this body's reserves ('bodies') or on its fleetsave. */
  onOpenSettings?: (section?: 'fleet' | 'bodies' | 'fleetsave') => void;
  /** The «?» beside each zone's name: what that zone does (modules/guide). */
  onHelp?: (zone: 'mission' | 'dest' | 'reserves' | 'round') => void;
}

export function loadProfiles(store: Store): Record<string, FleetProfile> {
  return store.get<Record<string, FleetProfile>>(PROFILES_KEY, {});
}

/** Trasporto / Schiera of this page: which one is on, where to, what to bring, the cargo tiles lit. */
type PageSend = Pick<FleetSettings, 'sendMode' | 'sendTarget' | 'sendPick' | 'sendShips'>;
export const noSend = (): PageSend => ({ sendMode: null, sendTarget: null, sendPick: { metal: null, crystal: null, deuterium: null }, sendShips: [] });
/**
 * Kept in this page's memory, never in the saved settings: those are shared by every open tab (and by the synced
 * devices), so a second fleet tab changed the destination the first one was about to use.
 */
const pageSend = new WeakMap<Store, PageSend>();

export function loadSettings(store: Store): FleetSettings {
  return { ...settingsFrom(store.get<Partial<FleetSettings>>(SETTINGS_KEY, {})), ...(pageSend.get(store) ?? noSend()) };
}

/** Changes this page's Trasporto / Schiera; nothing is saved. */
export function setPageSend(store: Store, part: Partial<PageSend>): void {
  pageSend.set(store, { ...(pageSend.get(store) ?? noSend()), ...part });
}

export function button(doc: Document, text: string, onClick: () => void, cls = '', title = ''): HTMLButtonElement {
  const b = el(doc, 'button', `fut-fbtn ${cls}`.trim(), text);
  b.type = 'button';
  if (title) b.title = title;
  b.addEventListener('click', (e) => {
    e.preventDefault();
    onClick();
  });
  return b;
}

/** Our fields must not feed the game's keyboard shortcuts nor get browser autofill. */
export function isolate(input: HTMLInputElement | HTMLSelectElement): void {
  input.setAttribute('autocomplete', 'off');
  input.addEventListener('keydown', (e) => e.stopPropagation());
  input.addEventListener('keyup', (e) => e.stopPropagation());
  input.addEventListener('keypress', (e) => e.stopPropagation());
}

export function isMoon(bodies: FleetBody[], id: number): boolean {
  return bodies.some((b) => b.moonId === id);
}

/**
 * Where a body's fleetsave goes, as it sends it: an empty galaxy or system is that body's own, «+1» / «-1»
 * counted from it, inside the universe's systems (round or not, from the public API or the page).
 */
export function saveTarget(o: Pick<FleetOptions, 'doc' | 'store' | 'bodies'>, save: FleetsaveProfile, id: number | null): string {
  const c = parseCoords(o.bodies.find((b) => b.planetId === id || b.moonId === id)?.coords ?? '');
  if (!c) return `${save.galaxy ?? '·'}:${save.system ?? (systemText(save) || '·')}:${save.position}`;
  const u = universeOf(o.doc, o.store.get<ServerData | null>(SERVER_DATA_KEY, null));
  const r = resolveTarget(save, { galaxy: c[0], system: c[1] }, { systems: u.systems, donut: u.donutSystem });
  return `${r.galaxy}:${r.system}:${r.position}`;
}

export function shortLabel(o: FleetOptions, id: number | null): string {
  if (!id) return o.t('fleet.pickDest');
  const b = o.bodies.find((x) => x.planetId === id || x.moonId === id);
  if (!b) return o.t('fleet.pickDest');
  return `${b.name}${b.moonId === id ? ' ☾' : ''}`;
}
