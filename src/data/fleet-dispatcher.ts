/**
 * The game's own fleet form object (`window.fleetDispatcher`, created by the game when the
 * fleet page is ready). Future sets its fields the same way OGLight does, so the game's
 * "Avanti" opens page 2 already filled. Nothing here sends anything: sending stays the
 * game's own button, pressed by the player.
 */
import { GENERAL_CLASS, TRAVEL_KEY, TRAVEL_MISSION } from '../engines/fleet';
import type { Store } from '../core/storage';

export interface DispatcherShip {
  id: number;
  number: number;
}

export interface DispatcherTarget {
  galaxy: number;
  system: number;
  position: number;
  type: number;
  name?: string;
}

/** The fields and methods of the game's FleetDispatcher that Future uses. */
export interface FleetDispatcher {
  currentPage: string;
  currentPlanet: DispatcherTarget;
  targetPlanet: DispatcherTarget;
  shipsOnPlanet: DispatcherShip[];
  shipsToSend: DispatcherShip[];
  mission: number;
  /** The game's names of the missions it has, by number (Travel, 16, only where it exists). */
  orderNames?: Record<string, string>;
  /** 1..10 (10 = 100 %), or 0.5..10 in halves when `useHalfSteps`. */
  speedPercent: number;
  /** The game's own flag for the General: its speed bar goes in steps of 5 % (speedPercent in halves). */
  useHalfSteps?: boolean;
  expeditionTime: number;
  /** Hours held by Stazionamento; the game takes it again from its `#holdingtime` select on page 2. */
  holdingTime?: number;
  /** When the anomaly it is aimed at ends (epoch seconds), and the hold the game picks for it among those it offers. */
  anomalyDespawnTime?: number;
  getAnomalyHoldingTimeDefault?(offered: number[]): number | undefined;
  refreshHoldingTimeOptions?(): void;
  cargoMetal: number;
  cargoCrystal: number;
  cargoDeuterium: number;
  metalOnPlanet: number;
  crystalOnPlanet: number;
  deuteriumOnPlanet: number;
  fleetCount: number;
  maxFleetCount: number;
  expeditionCount: number;
  maxExpeditionCount: number;
  fleetHelper: { shipsData?: Record<string, { cargoCapacity?: number; baseCargoCapacity?: number; name?: string; speed?: number; fuelConsumption?: number }> };
  apiDataJson?: { characterClassId?: number; bonuses?: { characterClassBooster?: Record<string, number> } };
  /** The ACS picked on page 2 (0: none), and the player's ACS with their landing time (epoch seconds). */
  union?: number;
  unions?: Record<string, { id?: number | string; time?: number | string } | null> | { id?: number | string; time?: number | string }[];
  /** One-way flight to the target at the speed chosen, in seconds. */
  getDuration?(): number;
  resetShips(): void;
  resetCargo(): void;
  /** False for a mission that carries nothing (espionage). */
  isCargoAllowed?(): boolean;
  selectShip(id: number, count: number): void;
  getCargoCapacity(): number;
  getConsumption(): number;
  /** The game redraws the fuel on page 2 (after checking the target, a new speed or mission). */
  refreshConsumption?: () => void;
  refresh(): void;
  focusSubmitFleet1(): void;
}

/**
 * Whether the game offers fleet speeds in steps of 5 % (the General): the dispatcher's own flag on the
 * fleet page, elsewhere the player's class from the page's meta tags.
 */
export function halfSpeedSteps(doc: Document, fd?: FleetDispatcher | null): boolean {
  if (typeof fd?.useHalfSteps === 'boolean') return fd.useHalfSteps;
  return doc.querySelector('meta[name="ogame-player-characterclass-id"]')?.getAttribute('content') === String(GENERAL_CLASS);
}

type PageWindow = Window & { fleetDispatcher?: FleetDispatcher | null; jQuery?: (arg: unknown) => unknown };

declare const unsafeWindow: PageWindow | undefined;

/** The page's own window: Tampermonkey runs us in a sandbox, the game's objects live there. */
export function pageWindow(): PageWindow {
  return (typeof unsafeWindow !== 'undefined' && unsafeWindow) || (window as PageWindow);
}

export function getDispatcher(win: PageWindow = pageWindow()): FleetDispatcher | null {
  return win.fleetDispatcher ?? null;
}

/**
 * Whether the game offers Travel: its own mission list on the fleet page (kept, only when it changes, for the
 * settings window opened elsewhere), else what that page said last.
 */
export function travelOffered(store: Store, fd: FleetDispatcher | null = getDispatcher()): boolean {
  if (fd?.orderNames) {
    const has = String(TRAVEL_MISSION) in fd.orderNames;
    if (store.get<boolean>(TRAVEL_KEY, false) !== has) store.set(TRAVEL_KEY, has);
    return has;
  }
  return store.get<boolean>(TRAVEL_KEY, false);
}

/** In the link of «Simulate waves» (modules/orion/waves). */
export const ENCOUNTER_PARAM = 'futwaves';
/**
 * The shortest hold that lasts until the anomaly ends, as the game means to pick: it reads its own clock in the
 * browser's time zone, so away from the server's zone it proposes hours too many or too few (seen on s808-en,
 * 2026-12-29). `hours`: the hold of a fleet that is there for some of the waves only. Only the proposal changes: the list, and the choice, stay the player's.
 */
export function fixAnomalyHold(fd: FleetDispatcher, now: () => number = Date.now, hours = 0): void {
  if (!fd.getAnomalyHoldingTimeDefault) return;
  fd.getAnomalyHoldingTimeDefault = (offered) => {
    if (offered.includes(hours)) return hours;
    const left = (fd.anomalyDespawnTime ?? 0) - now() / 1000 - (fd.getDuration?.() || 0);
    return fd.anomalyDespawnTime ? (offered.find((h) => h * 3600 >= left) ?? offered.at(-1)) : offered[0];
  };
  fd.refreshHoldingTimeOptions?.();
}

/**
 * Resolves once the game has created its fleetDispatcher (it does so on jQuery ready).
 * Purely local: no request, only waiting for the game's own script.
 */
export function whenDispatcherReady(win: PageWindow = pageWindow(), timeoutMs = 5000): Promise<FleetDispatcher | null> {
  const ready = getDispatcher(win);
  if (ready) return Promise.resolve(ready);
  return new Promise((resolve) => {
    const started = Date.now();
    const check = () => {
      const fd = getDispatcher(win);
      if (fd) return resolve(fd);
      if (Date.now() - started > timeoutMs) return resolve(null);
      setTimeout(check, 50);
    };
    check();
  });
}

/** When the ACS this form joins lands (epoch ms): mission ACS attack with an ACS picked, otherwise null. */
export function unionArrival(fd: FleetDispatcher): number | null {
  if (Number(fd.mission) !== 2 || !Number(fd.union)) return null;
  const union = Object.values(fd.unions ?? {}).find((u) => Number(u?.id) === Number(fd.union));
  const time = Number(union?.time);
  return time > 0 ? time * 1000 : null;
}

export function shipCapacity(fd: FleetDispatcher, id: number): number {
  const data = fd.fleetHelper.shipsData?.[String(id)];
  return data?.cargoCapacity || data?.baseCargoCapacity || 0;
}

export function shipsOnPlanet(fd: FleetDispatcher): Record<string, number> {
  return Object.fromEntries(fd.shipsOnPlanet.map((s) => [String(s.id), s.number]));
}

export const SHIPS_INFO_KEY = 'ships.info';
/** speed: with the player's drive research, as the fleet page computes it (missing in data saved before 2026-11-06). fuel: one ship's consumption, bonuses included (from 2026-12-29). */
export type ShipsInfo = Record<string, { name: string; capacity: number; speed?: number; fuel?: number }>;

/** Ship names (in the game's language) and cargo capacities, as the fleet page knows them. */
export function readShipsInfo(fd: FleetDispatcher): ShipsInfo | null {
  const data = fd.fleetHelper?.shipsData;
  if (!data) return null;
  const out: ShipsInfo = {};
  for (const [id, s] of Object.entries(data)) out[id] = { name: s.name ?? '', capacity: s.cargoCapacity || s.baseCargoCapacity || 0, speed: s.speed || 0, fuel: s.fuelConsumption || 0 };
  return Object.keys(out).length ? out : null;
}
