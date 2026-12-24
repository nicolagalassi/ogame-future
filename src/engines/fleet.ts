/**
 * Fleet helpers: per-planet reserves ("limitatori") and fleetsave profiles.
 * Pure functions, no DOM and no network.
 */
import type { Resources } from '../data/account-info';

export interface Reserve {
  /** Ships to always leave on the planet, by ship id. */
  ships: Record<string, number>;
  /** Resources to always leave on the planet. */
  resources: Resources;
}

/** Fleetsave target. Empty galaxy/system = the origin's own. */
export interface FleetsaveProfile {
  galaxy: number | null;
  system: number | null;
  /** With an empty system: how many systems from the origin's own (+1, -2…). Absent = 0. Nicola, 2026-12-07. */
  systemDelta?: number;
  position: number;
  /** 1 planet, 2 debris field, 3 moon (OGame codes). */
  type: 1 | 2 | 3;
  mission: number;
  /** 10..100, or 5..100 for the General (steps of 5). */
  speed: number;
  /** Stazionamento (mission 5): hours held at the target. Absent = 0. */
  hold?: number;
}

/**
 * Missions offered for the fleetsave, in Nicola's order: travel, recycle, colonise, hold, deploy. Espionage
 * is no longer offered (Nicola, 2026-12-11: on s808 the game's Travel takes its place). A body saved earlier
 * with another mission keeps it (its own select offers it too).
 */
export const FLEETSAVE_MISSIONS = [16, 8, 7, 5, 4];
export const HOLD_MISSION = 5;
export const DEPLOY_MISSION = 4;
export const ESPIONAGE_MISSION = 6;
/**
 * Travel (Viaggio, mission 16, s808 from 2026-12-11): «fly your fleet to the coordinates and back again
 * without any events», always to a position 16 planet. Not on every server yet: see `fleetsaveMissions`.
 */
export const TRAVEL_MISSION = 16;
/** Whether the game offers Travel, as last read from its fleet page (per universe). */
export const TRAVEL_KEY = 'fleet.travel';

/** The fleetsave missions this server offers: Travel only where the game has it; a body's own saved one last. */
export function fleetsaveMissions(travel: boolean, saved?: number): number[] {
  const offered = FLEETSAVE_MISSIONS.filter((m) => travel || m !== TRAVEL_MISSION);
  return saved !== undefined && !offered.includes(saved) ? [...offered, saved] : offered;
}

/**
 * The fleetsave as it goes: where the game has Travel, one saved with espionage goes with Travel (Nicola,
 * 2026-12-11), and Travel always to position 16, a planet, as the game allows.
 */
export function liveFleetsave(save: FleetsaveProfile, travel: boolean): FleetsaveProfile {
  const mission = travel && save.mission === ESPIONAGE_MISSION ? TRAVEL_MISSION : save.mission;
  return mission === TRAVEL_MISSION ? { ...save, mission, position: 16, type: 1 } : save;
}
/** Hours the game offers for Stazionamento. */
export const HOLD_HOURS = [0, 1, 2, 4, 8, 16, 32];

/** The target type a fleetsave mission usually goes to: debris for recycling, a moon for holding, else a planet. */
export function fleetsaveType(mission: number): 1 | 2 | 3 {
  return mission === 8 ? 2 : mission === HOLD_MISSION ? 3 : 1;
}

/**
 * The system field of the fleetsave: a number is that system, «+1» / «-2» are systems away from the origin's
 * own, empty is the origin's own. Anything else: null (not valid).
 */
export function parseSystem(text: string): { system: number | null; delta: number } | null {
  const raw = text.trim().replace(/\s/g, '');
  if (!raw) return { system: null, delta: 0 };
  const m = raw.match(/^([+-]?)(\d+)$/);
  if (!m) return null;
  const n = Number(m[2]);
  if (m[1]) return { system: null, delta: m[1] === '-' ? -n : n };
  return n > 0 ? { system: n, delta: 0 } : null;
}

/** What the system field shows for a saved fleetsave: the number, «+1» / «-2», or empty for the origin's own. */
export function systemText(save: Pick<FleetsaveProfile, 'system' | 'systemDelta'> | null): string {
  if (!save) return '';
  if (save.system !== null) return String(save.system);
  const d = save.systemDelta ?? 0;
  return d > 0 ? `+${d}` : d < 0 ? String(d) : '';
}

/** A system number brought inside the universe: round the galaxy where it is a donut, else stopped at its ends. */
export function wrapSystem(system: number, u: { systems: number; donut: boolean }): number {
  const size = Math.max(1, u.systems);
  if (u.donut) return ((((system - 1) % size) + size) % size) + 1;
  return Math.min(size, Math.max(1, system));
}

/** Character class id of the General: the game lets it set the fleet speed in steps of 5 %. */
export const GENERAL_CLASS = 2;

/** Fleet speeds the game offers, in %: 10..100, or 5..100 in steps of 5 for the General. */
export function speedSteps(half: boolean): number[] {
  const step = half ? 5 : 10;
  return Array.from({ length: 100 / step }, (_, i) => (i + 1) * step);
}

/** The allowed speed (in %) closest to `percent`: a General's 15 % becomes 20 % for another class. */
export function nearestSpeed(percent: number, half: boolean): number {
  const step = half ? 5 : 10;
  return Math.max(step, Math.min(100, Math.round(percent / step) * step));
}

export interface FleetProfile {
  /**
   * Kept by transports, deployments, "all ships", "last fleet" and planner deliveries.
   * Ships and resources are two separate rules, each with its own switch (FleetSettings).
   */
  reserve: Reserve;
  /** Ships kept home by the jump gate dialog (moons). Absent in old saves: see profileFor. */
  gate?: Record<string, number>;
  /** Kept by the fleetsave only, ships and resources together; it ignores the switches. */
  saveReserve?: Reserve;
  save: FleetsaveProfile | null;
}

export const EMPTY_RESERVE: Reserve = { ships: {}, resources: { metal: 0, crystal: 0, deuterium: 0 } };
export const PROFILES_KEY = 'fleet.profiles';

/**
 * The stored profile of a body, always complete. Before the jump gate had its own rule it
 * kept the ships of the main reserve: a profile saved back then keeps doing so.
 */
export function profileFor(profiles: Record<string, FleetProfile>, bodyId: number): Required<FleetProfile> {
  const p = profiles[String(bodyId)] ?? { reserve: structuredClone(EMPTY_RESERVE), save: null };
  return { ...p, gate: p.gate ?? { ...p.reserve.ships }, saveReserve: p.saveReserve ?? structuredClone(EMPTY_RESERVE) };
}

/** What the switches leave of a profile: an off rule keeps nothing back. The fleetsave ignores them. */
export function activeProfile(p: Required<FleetProfile>, s: Pick<FleetSettings, 'shipsOn' | 'resourcesOn' | 'gateOn'>): Required<FleetProfile> {
  return {
    ...p,
    reserve: { ships: s.shipsOn ? p.reserve.ships : {}, resources: s.resourcesOn ? p.reserve.resources : { ...EMPTY_RESERVE.resources } },
    gate: s.gateOn ? p.gate : {},
  };
}

/** The parts of a profile that are shown, switched and copied one by one. */
export type ReserveSection = 'ships' | 'resources' | 'gate' | 'fleetsave';

const positive = (ships: Record<string, number>) => Object.fromEntries(Object.entries(ships).filter(([, n]) => n > 0));

function sectionValue(p: Required<FleetProfile>, section: ReserveSection): unknown {
  switch (section) {
    case 'ships':
      return positive(p.reserve.ships);
    case 'resources':
      return p.reserve.resources;
    case 'gate':
      return positive(p.gate);
    case 'fleetsave':
      return { save: p.save, ships: positive(p.saveReserve.ships), resources: p.saveReserve.resources };
  }
}

/** JSON with sorted keys, so two equal rules compare equal whatever order they were typed in. */
function canonical(v: unknown): string {
  if (v === null || typeof v !== 'object') return JSON.stringify(v ?? null);
  return `{${Object.keys(v)
    .sort()
    .map((k) => `${JSON.stringify(k)}:${canonical((v as Record<string, unknown>)[k])}`)
    .join(',')}}`;
}

/** True when the rule keeps nothing back (fleetsave: no target and no reserve). */
export function sectionEmpty(p: Required<FleetProfile>, section: ReserveSection): boolean {
  const v = sectionValue(p, section) as Record<string, unknown>;
  if (section === 'resources') return !Object.values(v).some(Boolean);
  if (section === 'fleetsave') return v.save === null && canonical({ ships: v.ships, resources: v.resources }) === canonical({ ships: {}, resources: EMPTY_RESERVE.resources });
  return Object.keys(v).length === 0;
}

/** The other bodies whose rule is the same as this body's. */
export function sameSection(profiles: Record<string, FleetProfile>, fromId: number, ids: number[], section: ReserveSection): number[] {
  const mine = canonical(sectionValue(profileFor(profiles, fromId), section));
  return ids.filter((id) => id !== fromId && canonical(sectionValue(profileFor(profiles, id), section)) === mine);
}

/** Copies the chosen rules of one body onto the chosen bodies, leaving their other rules alone. */
export function copySections(profiles: Record<string, FleetProfile>, fromId: number, ids: number[], sections: ReserveSection[]): Record<string, FleetProfile> {
  const src = structuredClone(profileFor(profiles, fromId));
  const out = { ...profiles };
  for (const id of ids) {
    if (id === fromId) continue;
    const p = structuredClone(profileFor(profiles, id));
    if (sections.includes('ships')) p.reserve.ships = { ...src.reserve.ships };
    if (sections.includes('resources')) p.reserve.resources = { ...src.reserve.resources };
    if (sections.includes('gate')) p.gate = { ...src.gate };
    if (sections.includes('fleetsave')) {
      p.save = structuredClone(src.save);
      p.saveReserve = structuredClone(src.saveReserve);
    }
    out[String(id)] = p;
  }
  return out;
}

/** Ships to select: everything on the planet minus the reserve, never below 0. */
export function shipsAfterReserve(available: Record<string, number>, reserve: Reserve): Record<string, number> {
  const out: Record<string, number> = {};
  for (const [id, count] of Object.entries(available)) {
    const n = Math.max(0, count - (reserve.ships[id] ?? 0));
    if (n > 0) out[id] = n;
  }
  return out;
}

/**
 * Resources to load: what is on the planet minus the reserve; deuterium also keeps
 * the flight's fuel. The game itself still caps everything to the free cargo space.
 */
export function resourcesAfterReserve(available: Resources, reserve: Reserve, fuel: number): Resources {
  return {
    metal: Math.max(0, Math.floor(available.metal - reserve.resources.metal)),
    crystal: Math.max(0, Math.floor(available.crystal - reserve.resources.crystal)),
    deuterium: Math.max(0, Math.floor(available.deuterium - fuel - reserve.resources.deuterium)),
  };
}

/**
 * The actions whose reserve the player can leave aside in the settings ("Dove valgono le riserve",
 * Nicola 2026-12-04): the collection's transport (also "Su luna") and deploy, the plain Trasporto /
 * Schiera, the planner's "Porta qui le risorse", "Ultima flotta", the game's own select-all-ships and
 * load-all-resources buttons.
 */
export type ReserveUse = 'collect' | 'collectDeploy' | 'send' | 'plan' | 'last' | 'game';

type IgnoreKey =
  | 'collectIgnoreShips'
  | 'collectDeployIgnoreShips'
  | 'sendIgnoreShips'
  | 'sendIgnoreResources'
  | 'planIgnoreShips'
  | 'planIgnoreResources'
  | 'lastIgnoreShips'
  | 'gameIgnoreShips'
  | 'gameIgnoreResources';

/**
 * One rule in one action: the setting that may leave it aside there, 'always' (it holds there whatever
 * the settings: the collection keeps the resources rule) or 'none' (that action moves none of it:
 * "Ultima" loads no resources).
 */
export type ReserveCell = IgnoreKey | 'always' | 'none';

/** The headings the actions sit under in the Riserve tab. */
export type ReserveGroup = 'collect' | 'send' | 'plan' | 'game';

/**
 * Which setting leaves which rule aside, per action, in the order the Riserve tab lists them (grouped).
 * The tab draws its table from here, so no setting is left without its control.
 */
export const RESERVE_USES: Record<ReserveUse, { group: ReserveGroup; ships: ReserveCell; resources: ReserveCell }> = {
  collect: { group: 'collect', ships: 'collectIgnoreShips', resources: 'always' },
  collectDeploy: { group: 'collect', ships: 'collectDeployIgnoreShips', resources: 'always' },
  send: { group: 'send', ships: 'sendIgnoreShips', resources: 'sendIgnoreResources' },
  last: { group: 'send', ships: 'lastIgnoreShips', resources: 'none' },
  plan: { group: 'plan', ships: 'planIgnoreShips', resources: 'planIgnoreResources' },
  game: { group: 'game', ships: 'gameIgnoreShips', resources: 'gameIgnoreResources' },
};

/** The setting behind a cell of the table, or null when the cell has no switch. */
export function ignoreKey(cell: ReserveCell): IgnoreKey | null {
  return cell === 'always' || cell === 'none' ? null : cell;
}

type ReserveSwitches = Pick<FleetSettings, IgnoreKey>;

/**
 * What one action keeps home, from the rules left on by the switches (activeProfile): each action's own
 * settings may leave the ships or the resources rule aside. `hold` (resources of the levels queued in the
 * game on this body) always stays, whatever the settings: the collection and the planner pass it.
 */
export function reserveFor(reserve: Reserve, s: ReserveSwitches, use: ReserveUse, hold: Resources = EMPTY_RESERVE.resources): Reserve {
  const cells = RESERVE_USES[use];
  const ship = ignoreKey(cells.ships);
  const res = ignoreKey(cells.resources);
  const ignoreShips = ship ? s[ship] : false;
  const ignoreRes = res ? s[res] : false;
  const r = ignoreRes ? EMPTY_RESERVE.resources : reserve.resources;
  return {
    ships: ignoreShips ? {} : reserve.ships,
    resources: { metal: r.metal + hold.metal, crystal: r.crystal + hold.crystal, deuterium: r.deuterium + hold.deuterium },
  };
}

/**
 * Coordinates of the fleetsave target, filling empty galaxy/system from the origin; a system given as «+1» /
 * «-1» is counted from the origin's and kept inside the universe (`u`, default 499 systems, round).
 */
export function resolveTarget(save: FleetsaveProfile, origin: { galaxy: number; system: number }, u: { systems?: number; donut?: boolean } = {}) {
  return {
    galaxy: save.galaxy ?? origin.galaxy,
    system: save.system ?? wrapSystem(origin.system + (save.systemDelta ?? 0), { systems: u.systems ?? 499, donut: u.donut ?? true }),
    position: save.position,
    type: save.type,
  };
}

const UNITS = { k: 1e3, m: 1e6, g: 1e9, b: 1e9, bn: 1e9, t: 1e12 };
/** Parses "1.5M", "250k", "2bn", "1.000.000", "12000" into a number; invalid = 0. */
export function parseAmount(text: string): number {
  const raw = text.trim().toLowerCase().replace(/\s/g, '');
  // k, M, G or bn (billion, as OGame and other tools print it), T.
  const m = raw.match(/^([\d.,]+)(k|m|g|bn?|t)?$/);
  if (!m) return 0;
  const unit = (UNITS as Record<string, number>)[m[2] ?? ''] ?? 1;
  let num = m[1]!;
  // With a unit, "," or "." is a decimal mark; without, both are thousands separators.
  num = unit === 1 ? num.replace(/[.,]/g, '') : num.replace(',', '.');
  const value = Number(num) * unit;
  return Number.isFinite(value) ? Math.floor(value) : 0;
}

/* ------------------------------------------------------------------ */
/* Global fleet settings (one set for the whole account).              */
/* ------------------------------------------------------------------ */

export interface FleetSettings {
  /** Cargo ship used first for transports (ship id). */
  mainShip: number;
  /** Cargo ship that covers what the main one cannot (ship id, 0 = none). */
  secondShip: number;
  /** Speed for transports and deployments, 10..100 (5..100 for the General). */
  transportSpeed: number;
  /** Favourite destination body id for "Trasporto" and for "Schiera". */
  favTransport: number | null;
  favDeploy: number | null;
  /** Expedition cargo ship: one of EXPEDITION_SHIPS, the large cargo unless the player picks another (no automatic pick). */
  expeditionShip: number;
  /** Expedition cargo: '' = calculated, '50%' = share of the calculated one, '2000000' = fixed. */
  expeditionValue: string;
  /** Add one probe and one pathfinder, like OGLight. */
  expeditionExtras: boolean;
  /** The one big combat ship added to an expedition: 0 = the biggest available, -1 = none, else that ship (the biggest if missing). */
  expeditionBig: number;
  /** After a send from a Future button, open the next planet or moon ready with the same action. */
  repeat: boolean;
  /** Ripeti on expeditions: open this same planet or moon again, prepared, while expedition slots are free (false = the next body). */
  expeditionStay: boolean;
  /** OGLight's random system: the expedition goes to a system within ±this many of the origin (0 = the origin's own). */
  expeditionSpread: number;
  /** Young universes: each expedition takes at most the cargo ships here divided by the free expedition slots. */
  expeditionSplit: boolean;
  /** Each rule on or off, without forgetting it: ships, resources, jump gate. Not the fleetsave's. */
  shipsOn: boolean;
  resourcesOn: boolean;
  gateOn: boolean;
  /** Food stays home in every fleet, also with the game's own buttons (OGLight precedent). */
  ignoreFood: boolean;
  /** Where the reserves hold (reserveFor, RESERVE_USES): the collection's transport (also "Su luna") and deploy may leave the ships rule aside, */
  collectIgnoreShips: boolean;
  collectDeployIgnoreShips: boolean;
  /** the plain Trasporto / Schiera the ships or the resources rule, */
  sendIgnoreShips: boolean;
  sendIgnoreResources: boolean;
  /** the planner's "Porta qui le risorse" the ships or the resources rule (what queued levels need still stays), */
  planIgnoreShips: boolean;
  planIgnoreResources: boolean;
  /** "Ultima flotta" the ships rule, the game's own select-all / load-all buttons the ships or the resources rule. */
  lastIgnoreShips: boolean;
  gameIgnoreShips: boolean;
  gameIgnoreResources: boolean;
  /** Expedition collection: the deploy also takes resources along (false = ships only). */
  collectDeployRes: boolean;
  /** Expedition collection: which resource is loaded first, second, third. */
  loadOrder: LoadOrder;
  /** Plain Trasporto / Schiera: which one is on (it stays on until pressed again), null = neither. */
  sendMode: 'transport' | 'deploy' | null;
  /** The destination typed or picked on page 1, and the resources to bring. */
  sendTarget: SendTarget | null;
  sendPick: ResourcePick;
  /** The cargo tiles lit in Trasporto / Schiera, in the order they were lit: the first is used first. This page only. */
  sendShips: number[];
  /** Ships picked by hand on page 1 with nothing else set: Avanti goes to this body's moon (its planet from a moon)
   * with this mission, as OGLight's default mission. 3 transport, 4 deploy, 0 = off. */
  defaultMission: 0 | 3 | 4;
  /** Bodies (planet or moon ids) the round passes over: "Ripeti" and "Salta" never open them. */
  skipBodies: number[];
  /** The rounds that pass over them (Nicola, 2026-12-08: before, expeditions only). */
  skipIn: SkipUse[];
}

/** The rounds «Salta questo corpo» can hold in: expeditions, fleetsave, collections (transport and deploy). */
export type SkipUse = 'expedition' | 'fleetsave' | 'collect';
export const SKIP_USES: SkipUse[] = ['expedition', 'fleetsave', 'collect'];

/** The bodies a round of `mode` passes over: the marked ones, if «Salta questo corpo» holds in it. */
export function roundSkips(mode: string, s: Pick<FleetSettings, 'skipBodies' | 'skipIn'>): number[] {
  const use: SkipUse | null = mode === 'expedition' || mode === 'fleetsave' ? mode : mode === 'collect' || mode === 'collectDeploy' ? 'collect' : null;
  return use && s.skipIn.includes(use) ? s.skipBodies : [];
}

/** Destination of the plain Trasporto / Schiera: planet (1) or moon (3). Empty galaxy/system = the origin's. */
export interface SendTarget {
  galaxy: number | null;
  system: number | null;
  position: number;
  type: 1 | 3;
}

/** Resources chosen for the plain Trasporto / Schiera: at most that much; null (empty field) = none. */
export interface ResourcePick {
  metal: number | null;
  crystal: number | null;
  deuterium: number | null;
}

export const SETTINGS_KEY = 'fleet.settings';
export const DEFAULT_SETTINGS: FleetSettings = {
  mainShip: 203,
  secondShip: 202,
  transportSpeed: 100,
  favTransport: null,
  favDeploy: null,
  expeditionShip: 203,
  expeditionValue: '',
  expeditionExtras: true,
  expeditionBig: 0,
  repeat: false,
  expeditionStay: false,
  expeditionSpread: 0,
  expeditionSplit: false,
  shipsOn: true,
  resourcesOn: true,
  gateOn: true,
  ignoreFood: false,
  // Off (Nicola, 2026-11-26): the ships reserve holds in every mission but the expedition and the fleetsave.
  collectIgnoreShips: false,
  // Off: every action keeps both reserves until the player leaves one aside (Nicola, 2026-12-04).
  collectDeployIgnoreShips: false,
  sendIgnoreShips: false,
  sendIgnoreResources: false,
  planIgnoreShips: false,
  planIgnoreResources: false,
  lastIgnoreShips: false,
  gameIgnoreShips: false,
  gameIgnoreResources: false,
  collectDeployRes: true,
  loadOrder: ['deuterium', 'crystal', 'metal'],
  sendMode: null,
  sendTarget: null,
  sendPick: { metal: null, crystal: null, deuterium: null },
  sendShips: [],
  // Transport, as OGLight's own default (defaultMission 3 in its options).
  defaultMission: 3,
  skipBodies: [],
  skipIn: ['expedition'],
};

/** Stored settings with the defaults; the old single "reserves" switch becomes the ships and resources ones. */
export function settingsFrom(stored: Partial<FleetSettings> & { reserveOn?: boolean }): FleetSettings {
  const { reserveOn, ...rest } = stored;
  const legacy = reserveOn === undefined ? {} : { shipsOn: reserveOn, resourcesOn: reserveOn };
  // Before the big ship had its own choice, one switch added it with the probe and the pathfinder.
  const big = rest.expeditionBig === undefined && rest.expeditionExtras === false ? { expeditionBig: -1 } : {};
  const out = { ...DEFAULT_SETTINGS, ...legacy, ...big, ...rest };
  // The old «best available» (0) is gone (Nicola: an automatic pick makes no sense): it becomes the large cargo.
  if (!EXPEDITION_SHIPS.includes(out.expeditionShip)) out.expeditionShip = DEFAULT_SETTINGS.expeditionShip;
  return out;
}

/**
 * Plain Trasporto / Schiera: what the player picked, capped by what is here (deuterium also keeps
 * the flight's fuel) and by the cargo space, in the game's own order (deuterium, crystal, metal).
 * No reserve: these two buttons are the plain game actions, the reserves belong to the collection.
 */
export function pickedLoad(onPlanet: Resources, pick: ResourcePick, fuel: number, capacity: number): Resources {
  const want = (k: keyof Resources, have: number) => Math.max(0, Math.floor(Math.min(have, pick[k] ?? 0)));
  let room = Math.max(0, Math.floor(capacity));
  const deuterium = Math.min(want('deuterium', onPlanet.deuterium - fuel), room);
  room -= deuterium;
  const crystal = Math.min(want('crystal', onPlanet.crystal), room);
  room -= crystal;
  const metal = Math.min(want('metal', onPlanet.metal), room);
  return { metal, crystal, deuterium };
}

/**
 * Cargo ships of one kind for `amount`, after what the other ships already picked can carry.
 * Never fewer than the player already put of that kind, never more than there are.
 */
export function cargoCount(amount: number, othersCapacity: number, capacity: number, available: number, already = 0): number {
  if (capacity <= 0) return Math.min(available, already);
  const need = Math.ceil(Math.max(0, amount - othersCapacity) / capacity);
  return Math.min(available, Math.max(need, already));
}

/** The typed destination with empty galaxy/system filled from the origin (as the fleetsave does). */
export function resolveSend(t: SendTarget, origin: { galaxy: number; system: number }): { galaxy: number; system: number; position: number; type: 1 | 3 } {
  return { galaxy: t.galaxy ?? origin.galaxy, system: t.system ?? origin.system, position: t.position, type: t.type };
}

/** Coordinates typed as "1:234:5" (any separator), or null. */
export function parseCoords(text: string): [number, number, number] | null {
  const parts = text.trim().split(/[^\d]+/).filter(Boolean).map(Number);
  return parts.length === 3 && parts.every((n) => n > 0) ? (parts as [number, number, number]) : null;
}

/** Resources still to bring to a planned body (planner "Porta risorse"). */
export interface Delivery {
  target: number;
  need: Resources;
}
export const DELIVERY_KEY = 'plan.delivery';

/** What one source body sends: what is still needed, within what it has after the reserve. */
export function deliveryLoad(onPlanet: Resources, reserve: Reserve, fuel: number, capacity: number, need: Resources): Resources {
  // Whole units only: the game's own number formatting turns 1234.5 into "1.234.5".
  const free = resourcesAfterReserve(onPlanet, reserve, fuel);
  let room = Math.max(0, Math.floor(capacity));
  const take = (a: number, b: number) => Math.max(0, Math.floor(Math.min(a, b, room)));
  const deuterium = take(free.deuterium, Math.ceil(need.deuterium));
  room -= deuterium;
  const crystal = take(free.crystal, Math.ceil(need.crystal));
  room -= crystal;
  const metal = take(free.metal, Math.ceil(need.metal));
  return { metal, crystal, deuterium };
}

/** Ships that carry resources, in the order offered to the player. */
export const CARGO_SHIPS = [203, 202, 219, 209, 210];

export interface ShipStock {
  id: number;
  /** Ships available after the reserve. */
  available: number;
  capacity: number;
}

/**
 * Ships needed to carry `amount`: the main ship first, the second one for the rest.
 * Returns ship id → count (only ids with count > 0).
 */
export function cargoShipsFor(amount: number, stock: ShipStock[], main: number, second: number): Record<number, number> {
  return cargoMix(amount, [main, second], stock).ships;
}

/**
 * Cargo ships for `amount`, kind after kind in the given order (main / second ship, or the tiles the player
 * lit in Trasporto / Schiera): each kind covers what the ones before it could not, never fewer than
 * `minimum` of it (picked by hand), never more than there are. `missing`: ships of the last kind that
 * can carry still needed for the rest (0 = all covered).
 */
export function cargoMix(amount: number, order: readonly number[], stock: ShipStock[], minimum: Record<number, number> = {}): { ships: Record<number, number>; missing: number } {
  const ships: Record<number, number> = {};
  let left = Math.max(0, amount);
  let lastCapacity = 0;
  for (const id of new Set(order)) {
    const s = stock.find((x) => x.id === id);
    if (!id || !s) continue;
    if (s.capacity > 0) lastCapacity = s.capacity;
    const need = s.capacity > 0 ? Math.ceil(left / s.capacity) : 0;
    const n = Math.min(Math.max(0, s.available), Math.max(need, minimum[id] ?? 0));
    if (n <= 0) continue;
    ships[id] = n;
    left -= n * s.capacity;
  }
  return { ships, missing: left > 0 && lastCapacity > 0 ? Math.ceil(left / lastCapacity) : 0 };
}

/**
 * What to load: the game's own order (deuterium, crystal, metal), each capped by what is
 * left after the reserve and by the free cargo space. Deuterium also keeps the fuel.
 */
export function cargoLoad(onPlanet: Resources, reserve: Reserve, fuel: number, capacity: number, order: LoadOrder = GAME_ORDER): Resources {
  const free = resourcesAfterReserve(onPlanet, reserve, fuel);
  let room = Math.max(0, Math.floor(capacity));
  const out = { metal: 0, crystal: 0, deuterium: 0 };
  for (const k of validOrder(order)) {
    out[k] = Math.max(0, Math.floor(Math.min(free[k], room)));
    room -= out[k];
  }
  return out;
}

/**
 * Whether the cargo on the form is still the one Future loaded: the same, or the same with the deuterium cut
 * by the game to what is left after a higher fuel. A cargo changed by the player is not loaded again.
 */
export function cargoUntouched(loaded: Resources, now: Resources, deuteriumHere: number, fuel: number): boolean {
  if (now.metal !== loaded.metal || now.crystal !== loaded.crystal) return false;
  return now.deuterium === loaded.deuterium || now.deuterium === Math.max(0, Math.min(loaded.deuterium, Math.floor(deuteriumHere - fuel)));
}

/** Order in which the three resources fill the cargo. */
export type LoadOrder = ('metal' | 'crystal' | 'deuterium')[];
/** The game's own order (deuterium, crystal, metal). */
export const GAME_ORDER: LoadOrder = ['deuterium', 'crystal', 'metal'];
/** The six possible orders, for the settings. */
export const LOAD_ORDERS: LoadOrder[] = [
  ['deuterium', 'crystal', 'metal'],
  ['deuterium', 'metal', 'crystal'],
  ['crystal', 'deuterium', 'metal'],
  ['crystal', 'metal', 'deuterium'],
  ['metal', 'crystal', 'deuterium'],
  ['metal', 'deuterium', 'crystal'],
];
/** A stored order if it names each resource once; otherwise the game's. */
export function validOrder(order: unknown): LoadOrder {
  const ok = Array.isArray(order) && order.length === 3 && ['metal', 'crystal', 'deuterium'].every((k) => order.includes(k));
  return ok ? (order as LoadOrder) : GAME_ORDER;
}

/* ------------------------------------------------------------------ */
/* Expeditions                                                         */
/* ------------------------------------------------------------------ */

/** Expedition find limits by the top player's points (same table as OGLight). */
const EXPEDITION_TABLE = [
  { topScore: 10_000, base: 10, max: 40_000 },
  { topScore: 100_000, base: 125, max: 500_000 },
  { topScore: 1_000_000, base: 300, max: 1_200_000 },
  { topScore: 5_000_000, base: 450, max: 1_800_000 },
  { topScore: 25_000_000, base: 600, max: 2_400_000 },
  { topScore: 50_000_000, base: 750, max: 3_000_000 },
  { topScore: 75_000_000, base: 900, max: 3_600_000 },
  { topScore: 100_000_000, base: 1_050, max: 4_200_000 },
  { topScore: Infinity, base: 1_250, max: 5_000_000 },
];

/**
 * Most resources one expedition can bring back, by the points of the universe's first player
 * (public highscore, read on the fleet page). Without it we assume the last row (over 100M points).
 */
export function expeditionMax(o: {
  topScore?: number;
  characterClass: number;
  economySpeed: number;
  classBooster: number;
  /** Lifeform expedition resource bonus (0.92 = +92%). */
  lfBooster?: number;
  /** Active expedition amplifier items, summed (0.4 = +40%). */
  itemBoost?: number;
}): { base: number; max: number } {
  const row = EXPEDITION_TABLE.find((r) => r.topScore >= (o.topScore ?? Infinity))!;
  // Since OGame 13, every class follows the economy speed (before, only the Discoverer did).
  const factor = (o.characterClass === 3 ? 3 : 2) * o.economySpeed;
  // The lifeform class booster strengthens the class's own bonuses: only the Discoverer has one on expeditions
  // (a General's or Collector's booster raised the limit by mistake).
  const classBoost = o.characterClass === 3 ? o.classBooster : 0;
  const bonus = (1 + classBoost) * (1 + (o.lfBooster ?? 0)) * (1 + (o.itemBoost ?? 0));
  return { base: row.base, max: Math.round(row.max * factor * bonus) };
}

/** The last expedition limit worked out on the fleet page (needs the game's class data), for the settings. */
export const EXPEDITION_MAX_KEY = 'fleet.expeditionMax';
export interface ExpeditionMaxSeen {
  max: number;
  at: number;
  /** Cargo ships on that body (id → count) and the expedition slots free there, for the share shown in the settings. */
  cargo?: Record<string, number>;
  free?: number;
}

/** Applies the player's expedition value: '' = calculated, '50%' = share, number = fixed. */
export function expeditionTarget(calculated: number, value: string): number {
  const v = value.trim();
  if (!v) return calculated;
  if (v.endsWith('%')) return Math.round((calculated * (parseAmount(v.slice(0, -1)) || 0)) / 100);
  return parseAmount(v) || calculated;
}

/** Structure points factor of the base cargo ships, used for the minimum expedition size. */
const EXPEDITION_FACTOR: Record<number, number> = { 202: 1, 203: 3, 219: 5.75 };
/** Biggest combat ship first: one of them makes the expedition fleet count as strong. */
export const EXPEDITION_FILLERS = [218, 213, 211, 215, 207, 206, 205, 204];
/** The cargo ships an expedition can carry its load in: large cargo (the default), small cargo, pathfinder. */
export const EXPEDITION_SHIPS = [203, 202, 219];

/**
 * OGLight's random system: a system within ±`spread` of the origin's, each equally likely.
 * Circular universes (donut) wrap around; otherwise it stays between 1 and the last system.
 */
export function expeditionSystem(system: number, spread: number, u: { systems: number; donut: boolean }, rand: () => number = Math.random): number {
  const n = Math.max(0, Math.floor(spread || 0));
  const size = Math.max(1, u.systems);
  if (!n) return system;
  return wrapSystem(system + Math.min(2 * n, Math.floor(rand() * (2 * n + 1))) - n, { systems: size, donut: u.donut });
}

/** Expedition slots still free, this send included (at least 1). */
export function freeExpeditionSlots(used: number, max: number): number {
  return Math.max(1, (max || 0) - (used || 0));
}

/**
 * The cargo room an expedition fleet is short of (0: enough): what it should carry (the target), or less when
 * the cargo ships are shared out over the free slots (`share`: the room of this expedition's share).
 */
export function expeditionShortfall(room: number, target: number, share = Infinity): number {
  return Math.max(0, Math.min(target, share) - room);
}

/** Cargo ships one expedition may take when they are shared out over the free slots (at least 1 while any is here). */
export function expeditionShare(available: number, slots: number): number {
  if (available <= 0) return 0;
  return Math.max(1, Math.floor(available / Math.max(1, slots)));
}

export function expeditionFleet(
  stock: ShipStock[],
  o: { ship: number; target: number; base: number; extras: boolean; big?: number; slots?: number },
): Record<number, number> {
  // Shared out over the free slots: each cargo ship counts only for this expedition's share.
  const avail = (id: number) => {
    const n = stock.find((s) => s.id === id)?.available ?? 0;
    return o.slots && EXPEDITION_SHIPS.includes(id) ? expeditionShare(n, o.slots) : n;
  };
  const has = (id: number) => (stock.find((s) => s.id === id)?.available ?? 0) > 0;
  const need = (id: number) => {
    const s = stock.find((x) => x.id === id);
    if (!s || s.capacity <= 0) return Infinity;
    return Math.max(Math.ceil(o.base / (EXPEDITION_FACTOR[id] ?? 1)), Math.ceil(o.target / s.capacity));
  };
  // The ship the player chose: none is picked in its place when this body has none of it.
  const ship = o.ship;
  const out: Record<number, number> = {};
  if (ship && has(ship)) out[ship] = Math.min(avail(ship), need(ship));
  const big = o.big ?? (o.extras ? 0 : -1);
  if (big !== -1) {
    const filler = big > 0 && big !== ship && has(big) ? big : EXPEDITION_FILLERS.find((id) => id !== ship && has(id));
    if (filler) out[filler] = 1;
  }
  if (o.extras) {
    if (ship !== 210 && has(210)) out[210] = 1;
    if (ship !== 219 && has(219)) out[219] = 1;
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* Repeat: which body comes next                                       */
/* ------------------------------------------------------------------ */

export interface BodyRef {
  planetId: number | null;
  moonId: number | null;
}

/**
 * The body after `current` in the planet list. From a planet: the next planet.
 * From a moon: the next planet that has a moon, on its moon. `skip` (e.g. the transport
 * destination) is jumped over, and so is every id in `skipIds` (bodies the player marked to skip);
 * `onlyWithMoon` keeps planets that have a moon (planet → moon).
 */
export function nextBody(
  list: BodyRef[],
  current: number,
  opts: { skip?: number | null; skipIds?: readonly number[]; onlyWithMoon?: boolean; backwards?: boolean } = {},
): number | null {
  const isMoon = list.some((b) => b.moonId === current);
  const ids = list
    .filter((b) => (isMoon || opts.onlyWithMoon ? b.moonId !== null : b.planetId !== null))
    .map((b) => (isMoon ? b.moonId : b.planetId) as number);
  const i = ids.indexOf(current);
  if (i < 0) return null;
  for (let k = 1; k < ids.length; k++) {
    const step = opts.backwards ? -k : k;
    const id = ids[(((i + step) % ids.length) + ids.length) % ids.length]!;
    if (id !== opts.skip && !opts.skipIds?.includes(id)) return id;
  }
  return null;
}

/* ------------------------------------------------------------------ */
/* Last fleet (for "ripeti ultima flotta")                             */
/* ------------------------------------------------------------------ */

export interface LastFleet {
  ships: Record<string, number>;
  target: { galaxy: number; system: number; position: number; type: number };
  mission: number;
  /** 10..100 */
  speed: number;
  /** Hours held at the target (Stazionamento) or spent out there (expedition). Absent: the game's own default. */
  hours?: number;
}

export const LAST_FLEET_KEY = 'fleet.last';

/* ------------------------------------------------------------------ */
/* Joining an ACS (attacco federato)                                    */
/* ------------------------------------------------------------------ */

/** A fleet joining an ACS may make it land later by at most 30 % of the flight the ACS still has: the game refuses a later one. */
export const ACS_MAX_DELAY = 0.3;

export interface AcsTiming {
  /** How much later the ACS lands with this fleet (ms; 0 when the fleet lands in time). */
  delay: number;
  /** The last moment to send this fleet and still join (epoch ms). */
  sendBy: number;
  /** Time left until then (ms; negative once it is too late). */
  spare: number;
  state: 'onTime' | 'delays' | 'tooLate';
}

/**
 * A fleet of `flight` ms joining an ACS that lands at `arrival`, sent at `now` (all on the server's clock):
 * how much it delays the ACS and whether the game still takes it. Null without a landing time or a flight.
 */
export function acsTiming(arrival: number, now: number, flight: number): AcsTiming | null {
  if (!(arrival > 0) || !(flight > 0)) return null;
  const left = arrival - now;
  const sendBy = arrival - flight / (1 + ACS_MAX_DELAY);
  const state = flight > left * (1 + ACS_MAX_DELAY) ? 'tooLate' : flight > left ? 'delays' : 'onTime';
  return { delay: Math.max(0, flight - left), sendBy, spare: sendBy - now, state };
}

/** A span of time as the game writes flight durations: "1:02:03", days as hours. */
export function clockSpan(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(s / 3600)}:${String(Math.floor(s / 60) % 60).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}
