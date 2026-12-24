/**
 * Fleet actions: each one prepares the game's fleet form in one go (ships, target,
 * mission, speed, cargo), the way OGLight's collect / expedition / fleetsave buttons do.
 *
 * COMPLIANCE: one click prepares one fleet. Nothing is sent: the player presses the
 * game's own "Avanti" and "Invia flotta". No request is made here; the game itself checks
 * the target when page 2 opens, as it always does.
 */
import {
  EMPTY_RESERVE,
  cargoLoad,
  cargoMix,
  cargoShipsFor,
  deliveryLoad,
  expeditionFleet,
  expeditionMax,
  expeditionSystem,
  freeExpeditionSlots,
  expeditionTarget,
  nearestSpeed,
  pickedLoad,
  reserveFor,
  resolveTarget,
  shipsAfterReserve,
  type FleetProfile,
  type LastFleet,
  type FleetSettings,
  type FleetsaveProfile,
  type ResourcePick,
  type ShipStock,
  HOLD_MISSION,
  cargoUntouched,
  type LoadOrder,
  type Reserve,
} from '../../engines/fleet';
import type { Resources } from '../../data/account-info';
import { halfSpeedSteps, pageWindow, shipCapacity, shipsOnPlanet, type FleetDispatcher } from '../../data/fleet-dispatcher';

/**
 * moon / collect / collectDeploy: the expedition collection (planet → moon, moons → main moon). transport /
 * deploy: the plain game actions towards any coordinates. Both keep the reserves, as far as the settings
 * leave them on for that action (reserveFor).
 */
export type FleetMode = 'moon' | 'collect' | 'collectDeploy' | 'transport' | 'deploy' | 'expedition' | 'fleetsave' | 'last' | 'plan';

export interface Target {
  galaxy: number;
  system: number;
  position: number;
  /** 1 planet, 2 debris, 3 moon */
  type: number;
  name?: string;
}

export interface PrepareResult {
  ok: boolean;
  /** i18n key explaining why nothing was prepared. */
  reason?: string;
  ships: number;
  cargo: number;
  /** The cargo loaded above a reserve: page 2 loads it again when the game's fuel changes (reloadCargo). */
  loaded?: LoadedCargo;
}

/** What a preparation loaded, and how to load it again when the fuel or the ships change. */
export interface LoadedCargo {
  /** The same rule (reserve kept home, order, amounts picked) for another fuel and cargo room. */
  load: (fuel: number, room: number) => Resources;
  cargo: Resources;
  /** The fuel and the ships the load was made with. */
  fuel: number;
  ships: string;
}

const TRANSPORT = 3;
const DEPLOY = 4;
const EXPEDITION = 15;

function stock(fd: FleetDispatcher, profile: FleetProfile): ShipStock[] {
  const left = shipsAfterReserve(shipsOnPlanet(fd), profile.reserve);
  return fd.shipsOnPlanet.map((s) => ({ id: s.id, available: left[String(s.id)] ?? 0, capacity: shipCapacity(fd, s.id) }));
}

function onPlanet(fd: FleetDispatcher) {
  return { metal: fd.metalOnPlanet, crystal: fd.crystalOnPlanet, deuterium: fd.deuteriumOnPlanet };
}

function setSpeedBar(fd: FleetDispatcher, doc: Document, percent: number): void {
  // In tenths, as the game counts it: 1..10, or halves (0.5 = 5 %) for the General.
  const step = nearestSpeed(percent, halfSpeedSteps(doc, fd)) / 10;
  // The same bar on a phone as on a computer (seen in the Android emulator, 2026-11-26): it reacts to the
  // pointer's position, not to clicks on its numbers, so its own setValue is what shows the right step.
  fd.speedPercent = step;
  // The game's own speed bar, so what the player sees matches what will be sent.
  const $ = pageWindow().jQuery as ((s: string) => { data(k: string): { setValue?(v: number): void } | undefined }) | undefined;
  try {
    $?.('#speedPercentage').data('percentageBarInstance')?.setValue?.(step);
  } catch {
    /* the bar is cosmetic: speedPercent is already set */
  }
  fd.speedPercent = step;
}

function setTarget(fd: FleetDispatcher, doc: Document, target: Target): void {
  fd.targetPlanet.galaxy = target.galaxy;
  fd.targetPlanet.system = target.system;
  fd.targetPlanet.position = target.position;
  fd.targetPlanet.type = target.type;
  if (target.name) fd.targetPlanet.name = target.name;
  // The game reads these inputs again when page 2 opens.
  const set = (id: string, v: number) => {
    const input = doc.querySelector<HTMLInputElement>(`#fleet2 #${id}`);
    if (input) input.value = String(v);
  };
  set('galaxy', target.galaxy);
  set('system', target.system);
  set('position', target.position);
}

/**
 * What Future's last button selected (any of them: expedition, fleetsave, collection, cargo tiles…), to
 * tell it apart from a selection the player made by hand: only the latter is kept by the cargo tiles.
 */
const ourSelection = new WeakMap<FleetDispatcher, string>();

function selectShips(fd: FleetDispatcher, ships: Record<number, number>): number {
  fd.resetShips();
  fd.resetCargo();
  let total = 0;
  for (const [id, n] of Object.entries(ships)) {
    if (n > 0) {
      fd.selectShip(Number(id), n);
      total += n;
    }
  }
  ourSelection.set(fd, selectionKey(fd));
  // Picked by hand under Trasporto / Schiera: only those two keep them (they note them again).
  handPicked.delete(fd);
  return total;
}

/**
 * The ships the player had picked by hand when a cargo tile first prepared the fleet: the next tile
 * (a mix: CP, then Pathfinder…) starts again from them, not from the selection our click made.
 */
const handPicked = new WeakMap<FleetDispatcher, Record<number, number>>();

/** Clears ships and cargo when they were put there by one of our buttons (not by the player). */
export function clearOurSelection(fd: FleetDispatcher): boolean {
  const key = selectionKey(fd);
  if (!key || key !== ourSelection.get(fd)) return false;
  fd.resetShips();
  fd.resetCargo();
  ourSelection.delete(fd);
  handPicked.delete(fd);
  fd.refresh();
  return true;
}

/** The cargo now on the form, with the rule that made it. */
export function loadedAs(fd: FleetDispatcher, cargo: Resources, load: LoadedCargo['load']): LoadedCargo {
  return { load, cargo, fuel: Math.ceil(Number(fd.getConsumption()) || 0), ships: selectionKey(fd) };
}

/** Fills the hold by `load`, once ships, target and speed are set (the fuel depends on all three). */
function fillCargo(fd: FleetDispatcher, load: LoadedCargo['load']): LoadedCargo {
  const fuel = Math.ceil(Number(fd.getConsumption()) || 0);
  const cargo = load(fuel, fd.getCargoCapacity());
  fd.cargoMetal = cargo.metal;
  fd.cargoCrystal = cargo.crystal;
  fd.cargoDeuterium = cargo.deuterium;
  return loadedAs(fd, cargo, load);
}

/** Loads what is here above the reserve. */
function loadCargo(fd: FleetDispatcher, profile: FleetProfile, order?: LoadOrder): LoadedCargo {
  return fillCargo(fd, (fuel, room) => cargoLoad(onPlanet(fd), profile.reserve, fuel, room, order));
}

/** Nothing to prepare: the ships an earlier button of ours selected must not stay on the form, ready to go. */
function nothing(fd: FleetDispatcher, reason: string): PrepareResult {
  clearOurSelection(fd);
  return { ok: false, reason, ships: 0, cargo: 0 };
}

const total = (r: Resources) => r.metal + r.crystal + r.deuterium;

/**
 * The speed changed on page 2 (Nicola, 2026-12-08: after Fleetsave, a new speed left a little more or less than
 * the reserve): the fuel is not the same, so the same reserve is loaded again with it. Only while the cargo is
 * still the one Future loaded; a cargo changed by hand stays. Returns the new load, or null when it stopped
 * following (changed by hand). COMPLIANCE: only the form's cargo fields change; the player still sends.
 */
export function reloadCargo(fd: FleetDispatcher, loaded: LoadedCargo): LoadedCargo | null {
  const now = { metal: Number(fd.cargoMetal) || 0, crystal: Number(fd.cargoCrystal) || 0, deuterium: Number(fd.cargoDeuterium) || 0 };
  const fuel = Math.ceil(Number(fd.getConsumption()) || 0);
  if (fuel === loaded.fuel) return loaded;
  if (!cargoUntouched(loaded.cargo, now, fd.deuteriumOnPlanet, fuel)) return null;
  const next = fillCargo(fd, loaded.load);
  fd.refresh();
  return next;
}

/**
 * The game empties the hold at every change of a ship's number on page 1, even when only its field is left as it
 * was: a click there after «Luna» sent the cargo ships off empty. The same rule fills it again for the ships now
 * picked; null when no ship is left. COMPLIANCE: only the form's cargo fields change; the player still sends.
 */
export function refillCargo(fd: FleetDispatcher, loaded: LoadedCargo): LoadedCargo | null {
  return selectionKey(fd) ? fillCargo(fd, loaded.load) : null;
}

/**
 * The game's own focus on «Avanti». While the page is still loading it waits for the first frame: asked before, the
 * browser had to lay out the whole page at once and the game's check of the target was read ~100 ms later.
 */
function focusNext(fd: FleetDispatcher): void {
  const win = pageWindow();
  if (win.document?.readyState !== 'interactive' || !win.requestAnimationFrame) return fd.focusSubmitFleet1();
  win.requestAnimationFrame(() => {
    if (fd.currentPage === 'fleet1' && (!win.document.activeElement || win.document.activeElement === win.document.body)) fd.focusSubmitFleet1();
  });
}

function finish(fd: FleetDispatcher, mission: number, ships: number, cargo: number, focus = true): PrepareResult {
  fd.mission = mission;
  fd.refresh();
  if (focus) focusNext(fd);
  return { ok: ships > 0, reason: ships > 0 ? undefined : 'fleet.err.noShips', ships, cargo };
}

/** Resources to move after the reserve (fuel is taken care of when loading). */
function toMove(fd: FleetDispatcher, profile: FleetProfile): number {
  const r = profile.reserve.resources;
  return (
    Math.max(0, fd.metalOnPlanet - r.metal) + Math.max(0, fd.crystalOnPlanet - r.crystal) + Math.max(0, fd.deuteriumOnPlanet - r.deuterium)
  );
}

/**
 * Expedition collection, transport (also "Su luna"): the resources after the resources rule and after what
 * the levels queued here need (`hold`), with the main cargo ship and the second one, loaded in the chosen
 * order. The ships rule holds unless the settings leave it aside (the cargo ships come back).
 */
export function prepareTransport(
  fd: FleetDispatcher,
  doc: Document,
  profile: FleetProfile,
  settings: FleetSettings,
  target: Target,
  hold?: Resources,
): PrepareResult {
  profile = { ...profile, reserve: reserveFor(profile.reserve, settings, 'collect', hold) };
  const amount = toMove(fd, profile);
  if (amount <= 0) return nothing(fd, 'fleet.err.noResources');
  const ships = cargoShipsFor(amount, stock(fd, profile), settings.mainShip, settings.secondShip);
  const count = selectShips(fd, ships);
  setTarget(fd, doc, target);
  setSpeedBar(fd, doc, settings.transportSpeed);
  fd.mission = TRANSPORT;
  const loaded = count > 0 ? loadCargo(fd, profile, settings.loadOrder) : undefined;
  const cargo = loaded ? total(loaded.cargo) : 0;
  return { ...finish(fd, TRANSPORT, count, cargo), loaded };
}

/**
 * Expedition collection, deploy: all ships after the reserve, with resources in the chosen order unless
 * switched off; what the levels queued here need (`hold`) stays.
 */
export function prepareDeploy(
  fd: FleetDispatcher,
  doc: Document,
  profile: FleetProfile,
  settings: FleetSettings,
  target: Target,
  hold?: Resources,
): PrepareResult {
  profile = { ...profile, reserve: reserveFor(profile.reserve, settings, 'collectDeploy', hold) };
  const ships = Object.fromEntries(stock(fd, profile).map((s) => [s.id, s.available]));
  const count = selectShips(fd, ships);
  setTarget(fd, doc, target);
  setSpeedBar(fd, doc, settings.transportSpeed);
  fd.mission = DEPLOY;
  const loaded = count > 0 && settings.collectDeployRes ? loadCargo(fd, profile, settings.loadOrder) : undefined;
  const cargo = loaded ? total(loaded.cargo) : 0;
  return { ...finish(fd, DEPLOY, count, cargo), loaded };
}

export function prepareFleetsave(fd: FleetDispatcher, doc: Document, base: FleetProfile, save: FleetsaveProfile, universe: { systems?: number; donut?: boolean } = {}): PrepareResult {
  // The fleetsave has its own reserve (ships and resources), and ignores the rules' switches.
  const profile: FleetProfile = { ...base, reserve: base.saveReserve ?? EMPTY_RESERVE };
  const ships = Object.fromEntries(stock(fd, profile).map((s) => [s.id, s.available]));
  const count = selectShips(fd, ships);
  // «+1» / «-1» systems are counted from here, inside the universe (round or not).
  setTarget(fd, doc, resolveTarget(save, fd.currentPlanet, universe));
  setSpeedBar(fd, doc, save.speed);
  fd.mission = save.mission;
  // Stazionamento: the hours chosen (0 unless set), else the game's own 1 h would go.
  if (save.mission === HOLD_MISSION) setHoldingTime(fd, doc, save.hold ?? 0);
  const loaded = count > 0 ? loadCargo(fd, profile) : undefined;
  return { ...finish(fd, save.mission, count, loaded ? total(loaded.cargo) : 0), loaded };
}

/**
 * The hours of a Stazionamento, where the game keeps them: its dispatcher, and its `#holdingtime` select, which
 * page 2 reads again when it opens (`updateHoldingTime`). As the expedition time, only the form is filled.
 */
function setHoldingTime(fd: FleetDispatcher, doc: Document, hours: number): void {
  fd.holdingTime = hours;
  const sel = doc.querySelector<HTMLSelectElement>('#holdingtime');
  if (!sel) return;
  sel.value = String(hours);
  const $ = pageWindow().jQuery as ((s: Element) => { val(v: string): unknown }) | undefined;
  try {
    // Through the game's own jQuery too, so its styled drop-down shows the same value.
    $?.(sel).val(String(hours));
  } catch {
    /* the select's own value is already set */
  }
}

/**
 * Planner delivery: brings what is still missing to the planned body, from this one. The ships and the
 * resources rules hold unless the settings leave them aside for the plan (Nicola, 2026-12-04: from a moon
 * with a reserve, "Porta qui" took nothing until the switch was off for every action); the resources held
 * for this body's own levels queued in the game (`hold`) always stay. The main cargo ship goes first, the
 * second covers the rest.
 */
export function prepareDelivery(
  fd: FleetDispatcher,
  doc: Document,
  base: FleetProfile,
  settings: FleetSettings,
  target: Target,
  need: Resources,
  hold: Resources = { metal: 0, crystal: 0, deuterium: 0 },
): PrepareResult {
  const profile: FleetProfile = { ...base, reserve: reserveFor(base.reserve, settings, 'plan', hold) };
  const free = deliveryLoad(onPlanet(fd), profile.reserve, 0, Number.MAX_SAFE_INTEGER, need);
  const amount = free.metal + free.crystal + free.deuterium;
  if (amount <= 0) return nothing(fd, 'fleet.err.noResources');
  const count = selectShips(fd, cargoShipsFor(amount, stock(fd, profile), settings.mainShip, settings.secondShip));
  setTarget(fd, doc, target);
  setSpeedBar(fd, doc, settings.transportSpeed);
  fd.mission = TRANSPORT;
  const loaded = count > 0 ? fillCargo(fd, (fuel, room) => deliveryLoad(onPlanet(fd), profile.reserve, fuel, room, need)) : undefined;
  return { ...finish(fd, TRANSPORT, count, loaded ? total(loaded.cargo) : 0), loaded };
}

/** The most one expedition can bring back for this player: universe, class, its booster, lifeforms, items. */
export function expeditionLimits(fd: FleetDispatcher, universe: { economySpeed: number; topScore?: number; lfBooster?: number; itemBoost?: number }) {
  const cls = fd.apiDataJson?.characterClassId ?? 0;
  const booster = fd.apiDataJson?.bonuses?.characterClassBooster?.[String(cls)] ?? 0;
  return expeditionMax({
    topScore: universe.topScore,
    characterClass: cls,
    economySpeed: universe.economySpeed,
    classBooster: booster,
    lfBooster: universe.lfBooster,
    itemBoost: universe.itemBoost,
  });
}

export function prepareExpedition(
  fd: FleetDispatcher,
  doc: Document,
  profile: FleetProfile,
  settings: FleetSettings,
  universe: { economySpeed: number; topScore?: number; lfBooster?: number; itemBoost?: number; systems?: number; donutSystem?: boolean },
  rand: () => number = Math.random,
): PrepareResult & { target: number; system: number; slots: number } {
  // Expeditions never keep a reserve back (Nicola): every ship here can go.
  profile = { ...profile, reserve: EMPTY_RESERVE };
  // No free-slot check (Nicola): the fleet is prepared anyway, the game refuses the send if no slot is free.
  const limits = expeditionLimits(fd, universe);
  const target = expeditionTarget(limits.max, settings.expeditionValue);
  // As in OGLight: the minimum fleet size only applies to the calculated value, not to a value the player typed.
  const base = settings.expeditionValue.trim() ? 0 : limits.base;
  // Young universes: the cargo ships here are shared out over the expedition slots still free (this one included).
  const slots = settings.expeditionSplit ? freeExpeditionSlots(fd.expeditionCount, fd.maxExpeditionCount) : 0;
  const ships = expeditionFleet(stock(fd, profile), { ship: settings.expeditionShip, target, base, extras: settings.expeditionExtras, big: settings.expeditionBig, slots });
  const count = selectShips(fd, ships);
  const here = fd.currentPlanet;
  // OGLight's random system (±N around the origin): the form is only filled, the player still sends.
  const system = expeditionSystem(here.system, settings.expeditionSpread, { systems: universe.systems ?? 499, donut: universe.donutSystem ?? true }, rand);
  setTarget(fd, doc, { galaxy: here.galaxy, system, position: 16, type: 1 });
  setSpeedBar(fd, doc, 100);
  setExpeditionTime(fd, 1);
  return { ...finish(fd, EXPEDITION, count, 0), target, system, slots };
}

/** The hours of an expedition, on the dispatcher and in the select page 2 reads again. */
function setExpeditionTime(fd: FleetDispatcher, hours: number): void {
  fd.expeditionTime = hours;
  const $ = pageWindow().jQuery as ((s: string) => { val(v: string): unknown }) | undefined;
  try {
    $?.('#expeditiontime').val(String(hours));
  } catch {
    /* expeditionTime is already set on the dispatcher */
  }
}

/** "Ripeti ultima flotta": the same ships (within what is here after the ships rule, unless the settings leave it aside), target, mission, speed. */
export function prepareLast(fd: FleetDispatcher, doc: Document, profile: FleetProfile, settings: FleetSettings, last: LastFleet): PrepareResult {
  profile = { ...profile, reserve: reserveFor(profile.reserve, settings, 'last') };
  const left = Object.fromEntries(stock(fd, profile).map((s) => [s.id, s.available]));
  const ships: Record<number, number> = {};
  for (const [id, n] of Object.entries(last.ships)) ships[Number(id)] = Math.min(n, left[Number(id)] ?? 0);
  const count = selectShips(fd, ships);
  setTarget(fd, doc, last.target);
  setSpeedBar(fd, doc, last.speed);
  // The same hours too: without them the game's own default (1) went.
  if (last.hours !== undefined && last.mission === HOLD_MISSION) setHoldingTime(fd, doc, last.hours);
  if (last.hours !== undefined && last.mission === EXPEDITION) setExpeditionTime(fd, last.hours);
  return finish(fd, last.mission, count, 0);
}

function selectionKey(fd: FleetDispatcher): string {
  return (fd.shipsToSend ?? [])
    .filter((s) => s.number > 0)
    .map((s) => `${s.id}:${s.number}`)
    .sort()
    .join(',');
}

/** Ships the player picked on the game's tiles (not those our previous click put there), or null. */
function playerSelection(fd: FleetDispatcher): Record<number, number> | null {
  const key = selectionKey(fd);
  if (!key || key === ourSelection.get(fd)) return null;
  return Object.fromEntries((fd.shipsToSend ?? []).filter((s) => s.number > 0).map((s) => [s.id, s.number]));
}

/**
 * Plain Trasporto / Schiera towards any coordinates, with the resources the player picked and the cargo
 * ships the player lit, in that order (CP, then Pathfinder…): each kind covers what the ones before it
 * cannot, after what the ships already picked by hand can carry. Ships picked by hand stay (the player
 * chose them), also across several tiles. The ships reserve applies to the cargo ships Future adds
 * (`keep`, Nicola 2026-11-26), the resources reserve to what can be picked (`keepRes`); the caller passes
 * them as reserveFor(…, 'send') leaves them.
 */
export function prepareSend(
  fd: FleetDispatcher,
  doc: Document,
  settings: FleetSettings,
  target: Target,
  pick: ResourcePick,
  mission: 'transport' | 'deploy',
  cargoShips: number | readonly number[],
  keep: Record<string, number> = {},
  keepRes: Resources = { metal: 0, crystal: 0, deuterium: 0 },
  focus = true,
): PrepareResult & { missing: number } {
  const order = [...new Set(typeof cargoShips === 'number' ? [cargoShips] : cargoShips)];
  // The resources reserve stays home: only what is above it can be picked (Nicola, 2026-11-26).
  const all = onPlanet(fd);
  const here = { metal: Math.max(0, all.metal - keepRes.metal), crystal: Math.max(0, all.crystal - keepRes.crystal), deuterium: Math.max(0, all.deuterium - keepRes.deuterium) };
  const wanted = pickedLoad(here, pick, 0, Number.MAX_SAFE_INTEGER);
  const amount = wanted.metal + wanted.crystal + wanted.deuterium;
  const picked = playerSelection(fd);
  const hand = picked ?? handPicked.get(fd);
  if (hand) handPicked.set(fd, hand);
  const manual = { ...hand };
  // Hand-picked ships of a lit kind: at least that many of it; the others keep their room.
  const minimum: Record<number, number> = {};
  for (const id of order) {
    if (manual[id]) minimum[id] = manual[id]!;
    delete manual[id];
  }
  const othersCapacity = Object.entries(manual).reduce((sum, [id, n]) => sum + n * shipCapacity(fd, Number(id)), 0);
  const have = shipsOnPlanet(fd);
  const stock = order.map((id) => ({ id, available: Math.max(0, (have[String(id)] ?? 0) - (keep[String(id)] ?? 0)), capacity: shipCapacity(fd, id) }));
  if (!stock.some((x) => x.available > 0) && !Object.keys(manual).length) return { ...keepManual(fd, 'fleet.err.noCargoShip'), missing: 0 };
  if (mission === 'transport' && amount <= 0) return { ...keepManual(fd, 'fleet.err.nothingPicked'), missing: 0 };
  const mix = cargoMix(Math.max(0, amount - othersCapacity), order, stock, minimum);
  const count = selectShips(fd, { ...manual, ...mix.ships });
  if (hand) handPicked.set(fd, hand);
  setTarget(fd, doc, target);
  setSpeedBar(fd, doc, settings.transportSpeed);
  const code = mission === 'transport' ? TRANSPORT : DEPLOY;
  fd.mission = code;
  const loaded = count > 0 ? fillCargo(fd, (fuel, room) => pickedLoad(here, pick, fuel, room)) : undefined;
  return { ...finish(fd, code, count, loaded ? total(loaded.cargo) : 0, focus), loaded, missing: mix.missing };
}

/** Trasporto / Schiera cannot go as asked: the cargo ships our tiles added go, the ships picked by hand stay. */
export function keepManual(fd: FleetDispatcher, reason: string): PrepareResult {
  const manual = handPicked.get(fd);
  if (manual && selectionKey(fd) === ourSelection.get(fd)) {
    selectShips(fd, manual);
    handPicked.set(fd, manual);
    fd.refresh();
    return { ok: false, reason, ships: 0, cargo: 0 };
  }
  return nothing(fd, reason);
}

/**
 * Plain Trasporto / Schiera with ships picked by hand: the game's form takes the panel's
 * destination and mission, so "Avanti" opens page 2 on it. Ships and resources stay as they are.
 */
export function aimSend(fd: FleetDispatcher, doc: Document, target: Target, mission: 'transport' | 'deploy' | null): void {
  setTarget(fd, doc, target);
  if (mission) fd.mission = mission === 'transport' ? TRANSPORT : DEPLOY;
  // The game's status bar (mission, destination) follows; its refresh only redraws the page, no request.
  fd.refresh();
}

/** Whether the ships picked now are the player's own (by hand), not those one of our buttons selected. */
export function pickedByHand(fd: FleetDispatcher): boolean {
  return playerSelection(fd) !== null;
}

/** What was just sent, to offer it again later. */
export function snapshotFleet(fd: FleetDispatcher): LastFleet {
  return {
    ships: Object.fromEntries(fd.shipsToSend.map((s) => [String(s.id), s.number])),
    target: { galaxy: fd.targetPlanet.galaxy, system: fd.targetPlanet.system, position: fd.targetPlanet.position, type: fd.targetPlanet.type },
    mission: fd.mission,
    speed: Math.round(fd.speedPercent * 10),
    ...(fd.mission === HOLD_MISSION ? { hours: Number(fd.holdingTime) || 0 } : fd.mission === EXPEDITION ? { hours: Number(fd.expeditionTime) || 1 } : {}),
  };
}
