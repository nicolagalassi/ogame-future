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

/** The forms of the account's summary (./summary), in the order the settings list them. */
export type SummaryView = 'bar' | 'deeds' | 'ribbon' | 'table';
export const SUMMARY_VIEWS: SummaryView[] = ['bar', 'deeds', 'ribbon', 'table'];
/** How large the whole menu is drawn. */
export type MenuSize = 'normal' | 'large' | 'huge';
export const MENU_SIZES: Record<MenuSize, number> = { normal: 1, large: 1.2, huge: 1.4 };

/** The on/off extras. */
export type MenuFlag = 'showStorage' | 'showAge' | 'showQueues' | 'showFlights' | 'showMoves' | 'showGate' | 'showFleet' | 'showPlan' | 'showTotals' | 'totalsTop' | 'contrast';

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
  /** The form of the summary (default the bar). */
  summary?: SummaryView;
  /** The summary over the planets instead of under them (default off). */
  totalsTop?: boolean;
  /** The column with what is planned on each body (default on). */
  showPlan?: boolean;
  /** Whiter, bolder figures on black rows (default off). */
  contrast?: boolean;
  /** The whole menu larger, for whoever finds its figures small (default normal). */
  size?: MenuSize;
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
export const MENU_FLAGS: { flag: MenuFlag; key: string; on: boolean; group: 'rows' | 'totals' | 'reading'; label: string }[] = [
  { flag: 'showStorage', key: 'planetMenu.storage', on: true, group: 'rows', label: 'settings.storage' },
  { flag: 'showAge', key: 'planetMenu.age', on: true, group: 'rows', label: 'settings.age' },
  { flag: 'showQueues', key: 'planetMenu.queues', on: true, group: 'rows', label: 'settings.queues' },
  { flag: 'showFlights', key: 'planetMenu.flights', on: true, group: 'rows', label: 'settings.flights' },
  { flag: 'showMoves', key: 'planetMenu.moves', on: true, group: 'rows', label: 'settings.moves' },
  { flag: 'showGate', key: 'planetMenu.gate', on: true, group: 'rows', label: 'settings.gate' },
  { flag: 'showFleet', key: 'planetMenu.fleet', on: false, group: 'rows', label: 'settings.fleetPill' },
  { flag: 'showPlan', key: 'planetMenu.plan', on: true, group: 'rows', label: 'settings.planCol' },
  { flag: 'showTotals', key: 'planetMenu.totals', on: true, group: 'totals', label: 'settings.totals' },
  { flag: 'totalsTop', key: 'planetMenu.totalsTop', on: false, group: 'totals', label: 'settings.totalsTop' },
  { flag: 'contrast', key: 'planetMenu.contrast', on: false, group: 'reading', label: 'settings.contrast' },
];

/** Whether an extra is on: its default when never chosen. */
export const isOn = (s: MenuSettings, flag: MenuFlag): boolean => s[flag] ?? MENU_FLAGS.find((f) => f.flag === flag)!.on;

export function loadMenuSettings(store: Store): MenuSettings {
  const out: MenuSettings = { showTotals: true };
  for (const f of MENU_FLAGS) out[f.flag] = store.get<boolean>(f.key, f.on);
  out.totalView = store.get<string>('planetMenu.totalView', 'msu') === 'sum' ? 'sum' : 'msu';
  const view = store.get<string>('planetMenu.summary', 'bar') as SummaryView;
  out.summary = SUMMARY_VIEWS.includes(view) ? view : 'bar';
  const size = store.get<string>('planetMenu.size', 'normal');
  out.size = Object.hasOwn(MENU_SIZES, size) ? (size as MenuSize) : 'normal';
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
  store.set('planetMenu.summary', s.summary ?? 'bar');
  store.set('planetMenu.size', s.size ?? 'normal');
  store.set('planetMenu.card', s.card ?? 'future');
  store.set('planetMenu.cardParts', s.cardParts ?? CARD_PARTS);
}
