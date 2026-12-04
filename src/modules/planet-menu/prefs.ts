/**
 * The planet menu's preferences in one table: how each is stored, its default, where the settings
 * window lists it. Loading, saving and the settings rows all read this table, so a new extra on the
 * rows is one line here (the store keys are the ones Future has always used).
 */
import type { Store } from '../../core/storage';

/** Who draws the card when the pointer rests on a planet or moon: Future, the game, or nobody. */
export type CardMode = 'future' | 'game' | 'off';
export const CARD_MODES: CardMode[] = ['future', 'game', 'off'];
/** The parts of Future's card, in the order they are drawn. */
export type CardPart = 'activity' | 'mines' | 'facilities' | 'lifeform' | 'links';
export const CARD_PARTS: CardPart[] = ['activity', 'mines', 'facilities', 'lifeform', 'links'];

/** The on/off extras. */
export type MenuFlag = 'showStorage' | 'showAge' | 'showQueues' | 'showFlights' | 'showMoves' | 'showGate' | 'showFleet' | 'showTotals';

export interface MenuSettings {
  /** The resources box under the planets: the whole account now and per day. */
  showTotals: boolean;
  /** The storage fill painted behind each planet's figures (default on). */
  showStorage?: boolean;
  /** The minutes since the body was last opened (default on). */
  showAge?: boolean;
  /** One dot per running construction queue, where the game's wrench was (default on). */
  showQueues?: boolean;
  /** What the ships on each body are worth, on hover (default off). */
  showFleet?: boolean;
  /** The sum row of the totals: MSU (metal 1, crystal 1.5, deuterium 3) or the plain sum 1:1:1. */
  totalView?: 'msu' | 'sum';
  /** The player's own fleets in flight on each row's third line (default on). */
  showFlights?: boolean;
  /** A planet relocation in progress on its row's third line (default on). */
  showMoves?: boolean;
  /** A jump gate recharging: the tab with its clock and the dimmed moon (default on). */
  showGate?: boolean;
  /** The card on hover (default Future's). */
  card?: CardMode;
  /** What Future's card shows (default everything). */
  cardParts?: CardPart[];
}

/** Every on/off extra: its store key, its default, and the settings group that lists it. */
/** `label` is the settings row's text key; its explanation is the same key + `Hint`. */
export const MENU_FLAGS: { flag: MenuFlag; key: string; on: boolean; group: 'rows' | 'totals'; label: string }[] = [
  { flag: 'showStorage', key: 'planetMenu.storage', on: true, group: 'rows', label: 'settings.storage' },
  { flag: 'showAge', key: 'planetMenu.age', on: true, group: 'rows', label: 'settings.age' },
  { flag: 'showQueues', key: 'planetMenu.queues', on: true, group: 'rows', label: 'settings.queues' },
  { flag: 'showFlights', key: 'planetMenu.flights', on: true, group: 'rows', label: 'settings.flights' },
  { flag: 'showMoves', key: 'planetMenu.moves', on: true, group: 'rows', label: 'settings.moves' },
  { flag: 'showGate', key: 'planetMenu.gate', on: true, group: 'rows', label: 'settings.gate' },
  { flag: 'showFleet', key: 'planetMenu.fleet', on: false, group: 'rows', label: 'settings.fleetPill' },
  { flag: 'showTotals', key: 'planetMenu.totals', on: true, group: 'totals', label: 'settings.totals' },
];

/** Whether an extra is on: its default when never chosen. */
export const isOn = (s: MenuSettings, flag: MenuFlag): boolean => s[flag] ?? MENU_FLAGS.find((f) => f.flag === flag)!.on;

export function loadMenuSettings(store: Store): MenuSettings {
  const out: MenuSettings = { showTotals: true };
  for (const f of MENU_FLAGS) out[f.flag] = store.get<boolean>(f.key, f.on);
  out.totalView = store.get<string>('planetMenu.totalView', 'msu') === 'sum' ? 'sum' : 'msu';
  // Before the choice of three there was one switch for the game's card: switched off, it stays off.
  const card = store.get<string | null>('planetMenu.card', null);
  out.card = CARD_MODES.includes(card as CardMode) ? (card as CardMode) : store.get<boolean>('planetMenu.gameTips', true) ? 'future' : 'off';
  const parts = store.get<string[] | null>('planetMenu.cardParts', null);
  out.cardParts = Array.isArray(parts) ? CARD_PARTS.filter((p) => parts.includes(p)) : [...CARD_PARTS];
  return out;
}

export function saveMenuSettings(store: Store, s: MenuSettings): void {
  for (const f of MENU_FLAGS) store.set(f.key, isOn(s, f.flag));
  store.set('planetMenu.totalView', s.totalView ?? 'msu');
  store.set('planetMenu.card', s.card ?? 'future');
  store.set('planetMenu.cardParts', s.cardParts ?? CARD_PARTS);
}
