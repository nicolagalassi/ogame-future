// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import {
  EMPTY_RESERVE,
  activeProfile,
  copySections,
  sameSection,
  sectionEmpty,
  settingsFrom,
  parseAmount,
  profileFor,
  RESERVE_USES,
  ignoreKey,
  reserveFor,
  resolveTarget,
  resourcesAfterReserve,
  shipsAfterReserve,
  type FleetProfile,
} from '../src/engines/fleet';
import { readFuel, readShipSlots, originCoords, isFleetDispatch } from '../src/data/fleet-page';
import { enableOriginAutofill } from '../src/modules/fleet/index';
import { prepareDelivery, prepareDeploy, prepareExpedition, prepareSend, prepareTransport } from '../src/modules/fleet/actions';
import { applyFood } from '../src/modules/fleet/index';
import { MemoryStore, Store } from '../src/core/storage';
import { hookSend, nextInRound, readRepeatParams, repeatUrl } from '../src/modules/fleet/repeat';
import { DEFAULT_SETTINGS, fleetsaveMissions, liveFleetsave, TRAVEL_KEY, roundSkips, nearestSpeed, speedSteps, cargoLoad, cargoShipsFor, expeditionFleet, expeditionMax, expeditionTarget, nextBody, cargoCount, cargoMix, parseCoords, pickedLoad, resolveSend, validOrder } from '../src/engines/fleet';
import { halfSpeedSteps, travelOffered, type FleetDispatcher } from '../src/data/fleet-dispatcher';

const reserve = (ships: Record<string, number>, res = { metal: 0, crystal: 0, deuterium: 0 }) => ({ ships, resources: res });

describe('fleet engine', () => {
  it('offers the fleet speeds of the class: steps of 5 % for the General, of 10 % otherwise', () => {
    expect(speedSteps(false)).toEqual([10, 20, 30, 40, 50, 60, 70, 80, 90, 100]);
    expect(speedSteps(true)).toHaveLength(20);
    expect(speedSteps(true).slice(0, 3)).toEqual([5, 10, 15]);
    expect(nearestSpeed(15, true)).toBe(15);
    expect(nearestSpeed(15, false)).toBe(20);
    expect(nearestSpeed(5, false)).toBe(10);
    expect(nearestSpeed(0, true)).toBe(5);
    expect(nearestSpeed(140, true)).toBe(100);
  });

  it('knows the General from the dispatcher flag, else from the page class', () => {
    const doc = document.implementation.createHTMLDocument('');
    expect(halfSpeedSteps(doc)).toBe(false);
    doc.head.innerHTML = '<meta name="ogame-player-characterclass-id" content="2">';
    expect(halfSpeedSteps(doc)).toBe(true);
    expect(halfSpeedSteps(doc, { useHalfSteps: false } as FleetDispatcher)).toBe(false);
  });

  it('parses amounts with units and separators', () => {
    expect(parseAmount('1.5M')).toBe(1_500_000);
    expect(parseAmount('250k')).toBe(250_000);
    expect(parseAmount('1.000.000')).toBe(1_000_000);
    expect(parseAmount('2,5g')).toBe(2_500_000_000);
    // Billions as OGame and other tools print them, and trillions as Future prints them.
    expect(parseAmount('2bn')).toBe(2_000_000_000);
    expect(parseAmount('1,5 B')).toBe(1_500_000_000);
    expect(parseAmount('1t')).toBe(1_000_000_000_000);
    expect(parseAmount('3x')).toBe(0);
    expect(parseAmount(' 12000 ')).toBe(12000);
    expect(parseAmount('abc')).toBe(0);
    expect(parseAmount('')).toBe(0);
  });

  it('subtracts the ship reserve and never goes below zero', () => {
    expect(shipsAfterReserve({ '203': 5000, '210': 10, '202': 3 }, reserve({ '203': 1000, '202': 5 }))).toEqual({ '203': 4000, '210': 10 });
  });

  it('keeps resource reserve and fuel on the planet', () => {
    const r = resourcesAfterReserve({ metal: 100, crystal: 50.7, deuterium: 1000 }, reserve({}, { metal: 30, crystal: 0, deuterium: 500 }), 200);
    expect(r).toEqual({ metal: 70, crystal: 50, deuterium: 300 });
    expect(resourcesAfterReserve({ metal: 0, crystal: 0, deuterium: 10 }, EMPTY_RESERVE, 50).deuterium).toBe(0);
  });

  it('fills empty galaxy/system with the origin', () => {
    const save = { galaxy: null, system: null, position: 16, type: 2 as const, mission: 8, speed: 10 };
    expect(resolveTarget(save, { galaxy: 5, system: 185 })).toEqual({ galaxy: 5, system: 185, position: 16, type: 2 });
    expect(resolveTarget({ ...save, galaxy: 3, system: 7 }, { galaxy: 5, system: 185 })).toMatchObject({ galaxy: 3, system: 7 });
  });

  it('reads a fleetsave system as a number or as systems away from the origin, kept inside the universe', async () => {
    const { parseSystem, systemText, wrapSystem, fleetsaveType, FLEETSAVE_MISSIONS } = await import('../src/engines/fleet');
    expect(parseSystem('')).toEqual({ system: null, delta: 0 });
    expect(parseSystem(' +1 ')).toEqual({ system: null, delta: 1 });
    expect(parseSystem('-2')).toEqual({ system: null, delta: -2 });
    expect(parseSystem('185')).toEqual({ system: 185, delta: 0 });
    expect(parseSystem('0')).toBeNull();
    expect(parseSystem('1a')).toBeNull();
    expect(parseSystem('+-1')).toBeNull();
    expect(systemText(null)).toBe('');
    expect(systemText({ system: 185 })).toBe('185');
    expect(systemText({ system: null, systemDelta: 3 })).toBe('+3');
    expect(systemText({ system: null, systemDelta: -1 })).toBe('-1');
    expect(systemText({ system: null })).toBe('');
    // A round galaxy goes past its ends; a flat one stops there.
    expect(wrapSystem(500, { systems: 499, donut: true })).toBe(1);
    expect(wrapSystem(0, { systems: 499, donut: true })).toBe(499);
    expect(wrapSystem(500, { systems: 499, donut: false })).toBe(499);
    expect(wrapSystem(0, { systems: 499, donut: false })).toBe(1);
    const save = { galaxy: null, system: null, systemDelta: -1, position: 16, type: 1 as const, mission: 6, speed: 10 };
    expect(resolveTarget(save, { galaxy: 5, system: 185 })).toMatchObject({ galaxy: 5, system: 184 });
    expect(resolveTarget(save, { galaxy: 5, system: 1 })).toMatchObject({ system: 499 });
    expect(resolveTarget(save, { galaxy: 5, system: 1 }, { systems: 499, donut: false })).toMatchObject({ system: 1 });
    expect(resolveTarget({ ...save, systemDelta: 1 }, { galaxy: 5, system: 200 }, { systems: 200, donut: true })).toMatchObject({ system: 1 });
    // A system written out wins over the delta.
    expect(resolveTarget({ ...save, system: 7 }, { galaxy: 5, system: 185 })).toMatchObject({ system: 7 });
    // The missions Nicola listed, and the target type each one usually takes: Travel in place of espionage (2026-12-11).
    expect(FLEETSAVE_MISSIONS).toEqual([16, 8, 7, 5, 4]);
    expect(FLEETSAVE_MISSIONS.map(fleetsaveType)).toEqual([1, 2, 1, 3, 1]);
  });

  it('offers Travel where the game has it, never espionage; a fleetsave saved with espionage goes with Travel to position 16', () => {
    // Travel only where the game has it (s808 from 2026-12-11); espionage on no server, unless a body saved it.
    expect(fleetsaveMissions(true)).toEqual([16, 8, 7, 5, 4]);
    expect(fleetsaveMissions(false)).toEqual([8, 7, 5, 4]);
    expect(fleetsaveMissions(false, 6)).toEqual([8, 7, 5, 4, 6]);
    const spy = { galaxy: 5, system: 185, position: 15, type: 3 as const, mission: 6, speed: 30 };
    expect(liveFleetsave(spy, true)).toEqual({ ...spy, mission: 16, position: 16, type: 1 });
    expect(liveFleetsave(spy, false)).toBe(spy);
    // Travel itself always to a position 16 planet; another mission as it was saved.
    expect(liveFleetsave({ ...spy, mission: 16 }, true)).toMatchObject({ position: 16, type: 1 });
    expect(liveFleetsave({ ...spy, mission: 8 }, true)).toMatchObject({ mission: 8, position: 15, type: 3 });
    // The fleet page tells, by the game's own mission list; elsewhere what it said last.
    const store = new Store(new MemoryStore(), 'travel');
    expect(travelOffered(store, null)).toBe(false);
    expect(travelOffered(store, { orderNames: { '4': 'Deployment', '16': 'Travel' } } as unknown as FleetDispatcher)).toBe(true);
    expect(travelOffered(store, null)).toBe(true);
    expect(travelOffered(store, { orderNames: { '4': 'Deployment' } } as unknown as FleetDispatcher)).toBe(false);
    expect(travelOffered(store, null)).toBe(false);
  });

  it('copies only the chosen rules onto the chosen bodies, as independent copies', () => {
    const save = { galaxy: null, system: null, position: 16, type: 2 as const, mission: 8, speed: 10 };
    const src: FleetProfile = { reserve: reserve({ '203': 10 }, { metal: 5, crystal: 0, deuterium: 0 }), gate: { '214': 1 }, save };
    const other: FleetProfile = { reserve: reserve({ '202': 3 }, { metal: 9, crystal: 9, deuterium: 9 }), gate: {}, save: null };
    const out = copySections({ '1': src, '2': other, '3': other }, 1, [2], ['ships', 'fleetsave']);
    expect(out['2']!.reserve).toEqual(reserve({ '203': 10 }, { metal: 9, crystal: 9, deuterium: 9 }));
    expect(out['2']!.save).toEqual(save);
    expect(out['2']!.gate).toEqual({});
    expect(out['3']).toBe(other);
    out['2']!.reserve.ships['203'] = 99;
    expect(src.reserve.ships['203']).toBe(10);
    expect(profileFor({}, 7).save).toBeNull();
  });

  it('tells where else the same rule is set', () => {
    const a: FleetProfile = { reserve: reserve({ '203': 10, '202': 0 }), save: null };
    const b: FleetProfile = { reserve: reserve({ '203': 10 }, { metal: 1, crystal: 0, deuterium: 0 }), save: null };
    const profiles = { '1': a, '2': b, '3': { reserve: reserve({}), save: null } };
    expect(sameSection(profiles, 1, [1, 2, 3], 'ships')).toEqual([2]);
    expect(sameSection(profiles, 1, [1, 2, 3], 'resources')).toEqual([3]);
    expect(sectionEmpty(profileFor(profiles, 3), 'ships')).toBe(true);
    expect(sectionEmpty(profileFor(profiles, 1), 'fleetsave')).toBe(true);
  });

  it('keeps old saves working: the gate keeps the ships rule until it has its own', () => {
    expect(profileFor({ '1': { reserve: reserve({ '203': 4 }), save: null } }, 1).gate).toEqual({ '203': 4 });
    expect(profileFor({ '1': { reserve: reserve({ '203': 4 }), gate: {}, save: null } }, 1).gate).toEqual({});
    expect(settingsFrom({ reserveOn: false } as never)).toMatchObject({ shipsOn: false, resourcesOn: false, gateOn: true });
    expect(settingsFrom({ reserveOn: false, shipsOn: true } as never).shipsOn).toBe(true);
  });

  it('switches ships and resources apart; the fleetsave ignores the switches', () => {
    const p = profileFor({ '1': { reserve: reserve({ '203': 4 }, { metal: 7, crystal: 0, deuterium: 0 }), saveReserve: reserve({ '202': 1 }), save: null } }, 1);
    const onlyRes = activeProfile(p, { shipsOn: false, resourcesOn: true, gateOn: false });
    expect(onlyRes.reserve).toEqual(reserve({}, { metal: 7, crystal: 0, deuterium: 0 }));
    expect(onlyRes.gate).toEqual({});
    expect(onlyRes.saveReserve).toEqual(reserve({ '202': 1 }));
    expect(activeProfile(p, { shipsOn: true, resourcesOn: false, gateOn: true }).reserve).toEqual(reserve({ '203': 4 }));
  });

  it('leaves a reserve aside only for the actions the settings say, never what queued levels need', () => {
    const r = reserve({ '203': 4 }, { metal: 7, crystal: 0, deuterium: 1 });
    const hold = { metal: 100, crystal: 0, deuterium: 0 };
    // Defaults: every action keeps both rules; the queued levels' resources come on top.
    for (const use of ['collect', 'collectDeploy', 'send', 'plan'] as const) expect(reserveFor(r, DEFAULT_SETTINGS, use)).toEqual(r);
    expect(reserveFor(r, DEFAULT_SETTINGS, 'plan', hold)).toEqual(reserve({ '203': 4 }, { metal: 107, crystal: 0, deuterium: 1 }));
    const loose = { ...DEFAULT_SETTINGS, planIgnoreShips: true, planIgnoreResources: true };
    expect(reserveFor(r, loose, 'plan', hold)).toEqual(reserve({}, hold));
    // Each switch is its action's only.
    expect(reserveFor(r, loose, 'send')).toEqual(r);
    expect(reserveFor(r, { ...DEFAULT_SETTINGS, sendIgnoreResources: true }, 'send')).toEqual(reserve({ '203': 4 }));
    expect(reserveFor(r, { ...DEFAULT_SETTINGS, sendIgnoreShips: true }, 'send')).toEqual(reserve({}, r.resources));
    // The collection's switch is for its transport: the deploy keeps the ships rule.
    const collect = { ...DEFAULT_SETTINGS, collectIgnoreShips: true };
    expect(reserveFor(r, collect, 'collect', hold)).toEqual(reserve({}, { metal: 107, crystal: 0, deuterium: 1 }));
    expect(reserveFor(r, collect, 'collectDeploy').ships).toEqual({ '203': 4 });
    expect(reserveFor(r, { ...DEFAULT_SETTINGS, collectDeployIgnoreShips: true }, 'collectDeploy', hold)).toEqual(reserve({}, { metal: 107, crystal: 0, deuterium: 1 }));
    // «Ultima» has only the ships switch; the game's buttons have both.
    expect(reserveFor(r, { ...DEFAULT_SETTINGS, lastIgnoreShips: true }, 'last')).toEqual(reserve({}, r.resources));
    expect(reserveFor(r, { ...DEFAULT_SETTINGS, gameIgnoreShips: true, gameIgnoreResources: true }, 'game')).toEqual(reserve({}));
    // Every setting of the table exists, off by default, and no two actions share one.
    const keys = Object.values(RESERVE_USES).flatMap((u) => [ignoreKey(u.ships), ignoreKey(u.resources)]).filter(Boolean);
    expect(new Set(keys).size).toBe(keys.length);
    for (const k of keys) expect(DEFAULT_SETTINGS[k!]).toBe(false);
    // The tab lists them grouped: each group's actions one after the other.
    const groups = Object.values(RESERVE_USES).map((u) => u.group);
    expect(groups.filter((g, i) => g !== groups[i - 1])).toEqual(['collect', 'send', 'plan', 'game']);
    // «Ultima» moves no resources; the collection always keeps the resources rule.
    expect(RESERVE_USES.last.resources).toBe('none');
    expect(RESERVE_USES.collect.resources).toBe('always');
  });
});

function fleetPage(): Document {
  document.head.innerHTML = '<meta name="ogame-planet-coordinates" content="5:185:8">';
  document.body.innerHTML = `
    <div id="fleetdispatchcomponent">
      <div id="fleet1"><ul id="technologies">
        <li data-technology="203" aria-label="Cargo grande"><span class="amount" data-value="5000"></span><input></li>
        <li data-technology="210" aria-label="Sonda"><span class="amount" data-value="3"></span><input></li>
      </ul></div>
      <div id="fleet2"><input id="galaxy"><input id="system"><input id="position">
        <input id="metal"><input id="crystal"><input id="deuterium"></div>
      <span id="consumption">4.340 (5%)</span>
      <span id="resources_metal" data-raw="1000.9"></span>
      <span id="resources_crystal" data-raw="500"></span>
      <span id="resources_deuterium" data-raw="10000"></span>
    </div>`;
  return document;
}

describe('fleet page', () => {
  it('reads the page', () => {
    const doc = fleetPage();
    expect(isFleetDispatch(doc)).toBe(true);
    expect(originCoords(doc)).toEqual({ galaxy: 5, system: 185, position: 8 });
    expect(readFuel(doc)).toBe(4340);
    expect(readShipSlots(doc).map((s) => [s.id, s.available])).toEqual([['203', 5000], ['210', 3]]);
  });

  it('typing only the position fills galaxy and system from the origin', () => {
    const doc = fleetPage();
    enableOriginAutofill(doc);
    const p = doc.getElementById('position') as HTMLInputElement;
    const g = doc.getElementById('galaxy') as HTMLInputElement;
    g.value = '3';
    p.value = '16';
    p.dispatchEvent(new KeyboardEvent('keyup', { bubbles: true }));
    expect(g.value).toBe('3');
    expect((doc.getElementById('system') as HTMLInputElement).value).toBe('185');
  });
});

describe('fleet engine, round 2', () => {
  const stock = [
    { id: 203, available: 10, capacity: 1000 },
    { id: 202, available: 100, capacity: 100 },
  ];
  it('uses the main cargo ship, then the second one', () => {
    expect(cargoShipsFor(5_000, stock, 203, 202)).toEqual({ 203: 5 });
    expect(cargoShipsFor(12_050, stock, 203, 202)).toEqual({ 203: 10, 202: 21 });
    expect(cargoShipsFor(12_050, stock, 203, 0)).toEqual({ 203: 10 });
    expect(cargoShipsFor(0, stock, 203, 202)).toEqual({});
  });

  it('loads deuterium, crystal, metal within reserve, fuel and room', () => {
    const reserve = { ships: {}, resources: { metal: 0, crystal: 0, deuterium: 100 } };
    expect(cargoLoad({ metal: 500, crystal: 300, deuterium: 400 }, reserve, 50, 600)).toEqual({ metal: 50, crystal: 300, deuterium: 250 });
  });

  it('computes the expedition limit, every class scaled by the economy speed', () => {
    expect(expeditionMax({ characterClass: 3, economySpeed: 8, classBooster: 0.5 })).toEqual({ base: 1250, max: 180_000_000 });
    expect(expeditionMax({ topScore: 3_000_000, characterClass: 1, economySpeed: 8, classBooster: 0 }).max).toBe(28_800_000);
    expect(expeditionMax({ topScore: 3_000_000, characterClass: 2, economySpeed: 1, classBooster: 0 }).max).toBe(3_600_000);
    // The class booster counts only for the Discoverer: a General's or a Collector's does not raise the limit.
    expect(expeditionMax({ topScore: 3_000_000, characterClass: 2, economySpeed: 1, classBooster: 0.52 }).max).toBe(3_600_000);
    expect(expeditionMax({ topScore: 3_000_000, characterClass: 1, economySpeed: 8, classBooster: 0.3, lfBooster: 0.5 }).max).toBe(28_800_000 * 1.5);
    expect(expeditionTarget(1000, '')).toBe(1000);
    expect(expeditionTarget(1000, '50%')).toBe(500);
    expect(expeditionTarget(1000, '2k')).toBe(2000);
  });

  it('takes the chosen expedition ship and the extras', () => {
    const s = [
      { id: 219, available: 2, capacity: 10_000 },
      { id: 203, available: 500, capacity: 1_000 },
      { id: 210, available: 5, capacity: 0 },
      { id: 218, available: 1, capacity: 10_000 },
    ];
    expect(expeditionFleet(s, { ship: 203, target: 100_000, base: 10, extras: true })).toEqual({ 203: 100, 218: 1, 210: 1, 219: 1 });
    // No automatic pick: without small cargo here, none goes in its place (only the extras).
    expect(expeditionFleet(s, { ship: 202, target: 100_000, base: 10, extras: true })).toEqual({ 218: 1, 210: 1, 219: 1 });
    // Large cargo by default; the old «best available» (0) becomes the large cargo.
    expect(DEFAULT_SETTINGS.expeditionShip).toBe(203);
    expect(settingsFrom({ expeditionShip: 0 }).expeditionShip).toBe(203);
    expect(settingsFrom({ expeditionShip: 219 }).expeditionShip).toBe(219);
    expect(expeditionFleet(s, { ship: 219, target: 10_000, base: 10, extras: false })).toEqual({ 219: 2 });
    // The big ship is its own choice: a given one, none, or the biggest when the given one is missing.
    expect(expeditionFleet(s, { ship: 203, target: 100_000, base: 10, extras: true, big: -1 })).toEqual({ 203: 100, 210: 1, 219: 1 });
    expect(expeditionFleet(s, { ship: 219, target: 10_000, base: 10, extras: false, big: 0 })).toEqual({ 219: 2, 218: 1 });
    expect(expeditionFleet(s, { ship: 219, target: 10_000, base: 10, extras: false, big: 207 })).toEqual({ 219: 2, 218: 1 });
    // Old saves: the single switch off meant no big ship either.
    expect(settingsFrom({ expeditionExtras: false }).expeditionBig).toBe(-1);
    expect(settingsFrom({}).expeditionBig).toBe(0);
  });

  it('finds the next body for the repeat', () => {
    const list = [
      { planetId: 1, moonId: 11 },
      { planetId: 2, moonId: null },
      { planetId: 3, moonId: 13 },
    ];
    expect(nextBody(list, 1)).toBe(2);
    expect(nextBody(list, 3)).toBe(1);
    expect(nextBody(list, 11)).toBe(13);
    expect(nextBody(list, 1, { onlyWithMoon: true })).toBe(3);
    expect(nextBody(list, 1, { skip: 2 })).toBe(3);
  });
});

function fakeDispatcher(over: Partial<FleetDispatcher> = {}): FleetDispatcher & { selected: Record<number, number> } {
  const selected: Record<number, number> = {};
  const fd: FleetDispatcher & { selected: Record<number, number> } = {
    selected,
    currentPage: 'fleet1',
    currentPlanet: { galaxy: 5, system: 185, position: 8, type: 1 },
    targetPlanet: { galaxy: 5, system: 185, position: 8, type: 1 },
    shipsOnPlanet: [
      { id: 203, number: 100 },
      { id: 202, number: 50 },
      { id: 210, number: 3 },
    ],
    shipsToSend: [],
    mission: 0,
    speedPercent: 10,
    expeditionTime: 0,
    cargoMetal: 0,
    cargoCrystal: 0,
    cargoDeuterium: 0,
    metalOnPlanet: 150_000,
    crystalOnPlanet: 50_000,
    deuteriumOnPlanet: 20_000,
    fleetCount: 3,
    maxFleetCount: 10,
    expeditionCount: 1,
    maxExpeditionCount: 5,
    fleetHelper: { shipsData: { 203: { cargoCapacity: 2_000 }, 202: { cargoCapacity: 500 }, 210: { cargoCapacity: 0 } } },
    apiDataJson: { characterClassId: 3, bonuses: { characterClassBooster: { 3: 0 } } },
    resetShips() {
      for (const k of Object.keys(selected)) delete selected[Number(k)];
      fd.shipsToSend = [];
    },
    resetCargo() {
      fd.cargoMetal = fd.cargoCrystal = fd.cargoDeuterium = 0;
    },
    selectShip(id: number, n: number) {
      selected[id] = n;
      fd.shipsToSend = [...fd.shipsToSend.filter((x) => x.id !== id), { id, number: n }];
    },
    getCargoCapacity(): number {
      return Object.entries(selected).reduce((a: number, [id, n]) => a + n * (fd.fleetHelper.shipsData?.[id]?.cargoCapacity ?? 0), 0);
    },
    getConsumption() {
      return 1000;
    },
    refresh() {},
    focusSubmitFleet1() {},
    ...over,
  };
  return fd;
}

describe('fleet actions on the game dispatcher', () => {
  const reserve = { ships: { '203': 10 }, resources: { metal: 0, crystal: 0, deuterium: 5_000 } };
  const profile = { reserve, save: null };

  it('empties a planet to a target with main + second ship, keeping reserves', () => {
    const doc = fleetPage();
    const fd = fakeDispatcher();
    const r = prepareTransport(fd, doc, profile, { ...DEFAULT_SETTINGS, collectIgnoreShips: false }, { galaxy: 5, system: 185, position: 8, type: 3 });
    // 215,000 to move (deut minus 5,000 reserve): 90 large (180k) + 50 small (25k) = 205k room
    expect(fd.selected).toEqual({ 203: 90, 202: 50 });
    expect(fd.mission).toBe(3);
    expect(fd.targetPlanet.type).toBe(3);
    expect(fd.speedPercent).toBe(10);
    expect(fd.cargoDeuterium).toBe(14_000);
    expect(fd.cargoCrystal).toBe(50_000);
    expect(fd.cargoMetal).toBe(141_000);
    expect(r).toMatchObject({ ok: true, ships: 140, cargo: 205_000 });
  });

  it('sets the General a 5 % step, and rounds it to 10 % for the other classes', () => {
    const general = fakeDispatcher({ useHalfSteps: true });
    prepareDeploy(general, fleetPage(), profile, { ...DEFAULT_SETTINGS, transportSpeed: 15 }, { galaxy: 1, system: 2, position: 3, type: 3 });
    expect(general.speedPercent).toBe(1.5);
    const other = fakeDispatcher({ useHalfSteps: false });
    prepareDeploy(other, fleetPage(), profile, { ...DEFAULT_SETTINGS, transportSpeed: 15 }, { galaxy: 1, system: 2, position: 3, type: 3 });
    expect(other.speedPercent).toBe(2);
  });

  it('deploys every ship minus the reserve', () => {
    const fd = fakeDispatcher();
    prepareDeploy(fd, fleetPage(), profile, { ...DEFAULT_SETTINGS, transportSpeed: 50 }, { galaxy: 1, system: 2, position: 3, type: 3 });
    expect(fd.selected).toEqual({ 203: 90, 202: 50, 210: 3 });
    expect(fd.mission).toBe(4);
    expect(fd.speedPercent).toBe(5);
    expect((document.getElementById('galaxy') as HTMLInputElement).value).toBe('1');
  });

  it('prepares an expedition to position 16', () => {
    const fd = fakeDispatcher();
    const r = prepareExpedition(fd, fleetPage(), { reserve: { ships: {}, resources: reserve.resources }, save: null }, { ...DEFAULT_SETTINGS, expeditionValue: '100k' }, { economySpeed: 1 });
    expect(r.target).toBe(100_000);
    expect(fd.selected).toEqual({ 203: 50, 210: 1 });
    expect(fd.targetPlanet).toMatchObject({ galaxy: 5, system: 185, position: 16 });
    expect(fd.mission).toBe(15);
    expect(fd.expeditionTime).toBe(1);
  });

  it('expeditions ignore the reserve', () => {
    const fd = fakeDispatcher();
    prepareExpedition(fd, fleetPage(), { reserve: { ships: { '203': 100 }, resources: reserve.resources }, save: null }, { ...DEFAULT_SETTINGS, expeditionValue: '100k' }, { economySpeed: 1 });
    expect(fd.selected[203]).toBe(50);
  });

  it('brings only what the plan still needs, within the reserve', () => {
    const fd = fakeDispatcher();
    const r = prepareDelivery(fd, fleetPage(), profile, DEFAULT_SETTINGS, { galaxy: 1, system: 2, position: 3, type: 1 }, { metal: 30_000, crystal: 0, deuterium: 100_000 });
    // Deuterium: 20,000 here − 5,000 reserve − 1,000 fuel = 14,000.
    expect(fd.cargoDeuterium).toBe(14_000);
    expect(fd.cargoMetal).toBe(30_000);
    expect(fd.cargoCrystal).toBe(0);
    expect(fd.mission).toBe(3);
    expect(r.ok).toBe(true);
    expect(fd.selected).toEqual({ 203: 23 });
  });

  it('plan deliveries keep the ships reserve and what queued builds here need', () => {
    const fd = fakeDispatcher();
    // 100 large cargo here, 70 kept back: 30 can go (25 are needed).
    const all = { reserve: { ships: { '203': 70, '202': 50 }, resources: { metal: 0, crystal: 0, deuterium: 0 } }, save: null };
    // 150,000 metal here, 100,000 held for a level queued on this planet: 50,000 can leave.
    const r = prepareDelivery(fd, fleetPage(), all, DEFAULT_SETTINGS, { galaxy: 1, system: 2, position: 3, type: 1 }, { metal: 200_000, crystal: 0, deuterium: 0 }, { metal: 100_000, crystal: 0, deuterium: 0 });
    expect(r.ok).toBe(true);
    expect(fd.selected).toEqual({ 203: 25 });
    expect(fd.cargoMetal).toBe(50_000);
  });

  it('plan deliveries can leave both reserves aside, never what queued builds here need', () => {
    // A moon keeping 100 large cargo and 140,000 metal: with the plan's switches on, "Porta qui" takes them.
    const moon = { reserve: { ships: { '203': 100 }, resources: { metal: 140_000, crystal: 0, deuterium: 0 } }, save: null };
    const need = { metal: 200_000, crystal: 0, deuterium: 0 };
    const kept = fakeDispatcher();
    prepareDelivery(kept, fleetPage(), moon, DEFAULT_SETTINGS, { galaxy: 1, system: 2, position: 3, type: 1 }, need);
    // Kept: only the 10,000 metal above the reserve, and no large cargo.
    expect(kept.cargoMetal).toBe(10_000);
    expect(kept.selected[203]).toBeUndefined();
    const loose = fakeDispatcher();
    const settings = { ...DEFAULT_SETTINGS, planIgnoreShips: true, planIgnoreResources: true };
    const r = prepareDelivery(loose, fleetPage(), moon, settings, { galaxy: 1, system: 2, position: 3, type: 1 }, need, { metal: 30_000, crystal: 0, deuterium: 0 });
    expect(r.ok).toBe(true);
    // 150,000 metal here, 30,000 held for a queued level: 120,000 on 60 large cargo.
    expect(loose.cargoMetal).toBe(120_000);
    expect(loose.selected).toEqual({ 203: 60 });
  });

  it('ignore food hides it from the game and gives it back', () => {
    const store = new Store(new MemoryStore(), 'x');
    const fd = fakeDispatcher() as FleetDispatcher & { foodOnPlanet?: number; cargoFood?: number };
    fd.foodOnPlanet = 900;
    fd.cargoFood = 100;
    store.set('fleet.settings', { ignoreFood: true });
    applyFood(store, fd);
    expect(fd.foodOnPlanet).toBe(0);
    expect(fd.cargoFood).toBe(0);
    store.set('fleet.settings', { ignoreFood: false });
    applyFood(store, fd);
    expect(fd.foodOnPlanet).toBe(900);
  });

  it('prepares an expedition even when every slot is busy', () => {
    const fd = fakeDispatcher({ expeditionCount: 5 });
    expect(prepareExpedition(fd, fleetPage(), profile, DEFAULT_SETTINGS, { economySpeed: 1 }).ok).toBe(true);
  });
});

describe('repeat', () => {
  const list = [
    { planetId: 1, moonId: 11 },
    { planetId: 2, moonId: 12 },
  ];
  it('round-trips the URL state', () => {
    const url = repeatUrl('https://s1-it.ogame.gameforge.com/game/index.php?page=ingame&component=overview', 2, { mode: 'collect', first: 1, dest: 12 });
    expect(url).toContain('cp=2');
    expect(readRepeatParams(url)).toEqual({ mode: 'collect', first: 1, dest: 12 });
    expect(readRepeatParams('https://x.test/game/index.php?page=ingame')).toBeNull();
    // A speed chosen during the round travels with it, only in the URL.
    const fast = repeatUrl('https://s1-it.ogame.gameforge.com/game/index.php?page=ingame', 2, { mode: 'fleetsave', first: 1, dest: null, speed: 50 });
    expect(new URL(fast).searchParams.get('futspeed')).toBe('50');
    expect(readRepeatParams(fast)).toEqual({ mode: 'fleetsave', first: 1, dest: null, speed: 50 });
    expect(readRepeatParams(fast.replace('futspeed=50', 'futspeed=7'))).toEqual({ mode: 'fleetsave', first: 1, dest: null });
    // The General's 5 % steps travel too.
    expect(readRepeatParams(fast.replace('futspeed=50', 'futspeed=15'))).toEqual({ mode: 'fleetsave', first: 1, dest: null, speed: 15 });
    expect(readRepeatParams(fast.replace('futspeed=50', 'futspeed=5'))).toEqual({ mode: 'fleetsave', first: 1, dest: null, speed: 5 });
  });

  it('goes round the bodies and stops at the first one; expeditions go on from the last to the first', () => {
    expect(nextInRound({ mode: 'expedition', first: 1, dest: null }, 1, list)).toBe(2);
    expect(nextInRound({ mode: 'expedition', first: 1, dest: null }, 2, list)).toBe(1);
    expect(nextInRound({ mode: 'fleetsave', first: 1, dest: null }, 2, list)).toBeNull();
    expect(nextInRound({ mode: 'collect', first: 11, dest: 12 }, 11, list)).toBeNull();
    expect(nextInRound({ mode: 'moon', first: 2, dest: null }, 2, list)).toBe(1);
  });

  it('passes over the bodies marked to skip, in the rounds chosen', () => {
    const four = [
      { planetId: 1, moonId: 11 },
      { planetId: 2, moonId: 12 },
      { planetId: 3, moonId: 13 },
      { planetId: 4, moonId: 14 },
    ];
    // A collection passes over the ids it is given (roundSkips decides whether there are any), and its destination.
    expect(nextInRound({ mode: 'collect', first: 11, dest: 14 }, 11, four, [12])).toBe(13);
    expect(nextInRound({ mode: 'collect', first: 11, dest: 14 }, 13, four, [12])).toBeNull();
    expect(nextInRound({ mode: 'collect', first: 11, dest: 14 }, 11, four, [12, 13])).toBeNull();
    expect(nextInRound({ mode: 'collect', first: 11, dest: 14 }, 11, four, [])).toBe(12);
    // The round still ends on its first body when that one is marked too.
    expect(nextInRound({ mode: 'fleetsave', first: 1, dest: null }, 3, four, [1, 4])).toBeNull();
    expect(nextInRound({ mode: 'fleetsave', first: 1, dest: null }, 1, four, [1, 2])).toBe(3);
    expect(nextInRound({ mode: 'collect', first: 12, dest: 14 }, 13, four, [11, 12])).toBeNull();
    // Which rounds skip: expeditions by default; fleetsave and collections (both sends) when chosen.
    const marked = { skipBodies: [2], skipIn: ['expedition' as const] };
    expect(roundSkips('expedition', marked)).toEqual([2]);
    expect(roundSkips('fleetsave', marked)).toEqual([]);
    expect(roundSkips('collectDeploy', { ...marked, skipIn: ['collect'] })).toEqual([2]);
    expect(roundSkips('moon', { ...marked, skipIn: ['expedition', 'fleetsave', 'collect'] })).toEqual([]);
    expect(DEFAULT_SETTINGS.skipIn).toEqual(['expedition']);
    // Expeditions: round and round, past the marked bodies, the first one included.
    expect(nextInRound({ mode: 'expedition', first: 2, dest: null }, 4, four, [2, 3])).toBe(1);
    expect(nextInRound({ mode: 'expedition', first: 2, dest: null }, 1, four, [2, 3])).toBe(4);
    expect(nextInRound({ mode: 'expedition', first: 1, dest: null }, 1, four, [2, 3, 4])).toBeNull();
    expect(nextBody(four, 1, { skipIds: [2, 3] })).toBe(4);
  });

  it('hooks the game send and takes over only on success', () => {
    const calls: string[] = [];
    let reply = '{"success":true}';
    (window as unknown as { $: unknown }).$ = {
      post(url: string, _p: unknown, cb: (r: string) => void) {
        calls.push('post ' + url);
        cb(reply);
      },
    };
    const fd = fakeDispatcher() as unknown as FleetDispatcher & { submitFleet2: () => void; sendFleetUrl: string };
    fd.sendFleetUrl = 'send';
    fd.submitFleet2 = () => (window as unknown as { $: { post: (u: string, p: unknown, cb: (r: string) => void) => void } }).$.post('send', {}, () => calls.push('game callback'));
    let takeOver = false;
    hookSend(fd, () => takeOver);
    fd.submitFleet2();
    expect(calls).toEqual(['post send', 'game callback']);
    reply = '{"success":false}';
    takeOver = true;
    fd.submitFleet2();
    expect(calls).toEqual(['post send', 'game callback', 'post send', 'game callback']);
    reply = '{"success":true}';
    fd.submitFleet2();
    expect(calls).toEqual(['post send', 'game callback', 'post send', 'game callback', 'post send']);
    // The page is leaving for the next body: Invio pressed again meanwhile sends nothing more from here.
    fd.submitFleet2();
    fd.submitFleet2();
    expect(calls).toHaveLength(5);
  });
});

describe('fleetsave reserve', () => {
  it('fleetsave keeps reserve 2, not reserve 1', async () => {
    const { prepareFleetsave } = await import('../src/modules/fleet/actions');
    const fd = fakeDispatcher();
    const save = { galaxy: null, system: null, position: 16, type: 1 as const, mission: 6, speed: 100 };
    prepareFleetsave(fd, fleetPage(), { reserve: { ships: { '203': 50 }, resources: { metal: 0, crystal: 0, deuterium: 0 } }, saveReserve: { ships: { '202': 10 }, resources: { metal: 0, crystal: 0, deuterium: 0 } }, save }, save);
    expect(fd.selected).toEqual({ 203: 100, 202: 40, 210: 3 });
    const fd2 = fakeDispatcher();
    prepareFleetsave(fd2, fleetPage(), { reserve: { ships: { '203': 50 }, resources: { metal: 0, crystal: 0, deuterium: 0 } }, save }, save);
    expect(fd2.selected).toEqual({ 203: 100, 202: 50, 210: 3 });
  });

  it('a new speed on page 2 loads the cargo again with the new fuel, so the reserve stays exactly home', async () => {
    const { prepareFleetsave, reloadCargo } = await import('../src/modules/fleet/actions');
    const { cargoUntouched } = await import('../src/engines/fleet');
    let fuel = 1000;
    const fd = fakeDispatcher({ getConsumption: () => fuel });
    const save = { galaxy: null, system: null, position: 16, type: 1 as const, mission: 6, speed: 100 };
    const keep = { ships: {}, resources: { metal: 0, crystal: 0, deuterium: 5000 } };
    const r = prepareFleetsave(fd, fleetPage(), { reserve: { ships: {}, resources: { metal: 0, crystal: 0, deuterium: 0 } }, saveReserve: keep, save }, save);
    // 20.000 here: 1.000 of fuel and 5.000 kept.
    expect(r.loaded!.cargo).toEqual({ metal: 150_000, crystal: 50_000, deuterium: 14_000 });
    // Slower: less fuel, more deuterium goes; still 5.000 home.
    fuel = 400;
    let next = reloadCargo(fd, r.loaded!)!;
    expect(fd.cargoDeuterium).toBe(14_600);
    expect(fd.deuteriumOnPlanet - fuel - Number(fd.cargoDeuterium)).toBe(5000);
    // Faster, and the game already cut the deuterium to what the fuel leaves: still Future's, loaded again.
    fuel = 16_000;
    fd.cargoDeuterium = 4000;
    next = reloadCargo(fd, next)!;
    expect(fd.cargoDeuterium).toBe(0);
    expect(next.cargo).toEqual({ metal: 150_000, crystal: 50_000, deuterium: 0 });
    // The game redraws the fuel again with the same value (its own refresh after ours): nothing to do.
    expect(reloadCargo(fd, next)).toBe(next);
    // Page 2 checked the target and the distance is shorter (12865 → 12200): the fuel saved goes on board too.
    fuel = 0;
    next = reloadCargo(fd, next)!;
    expect(fd.deuteriumOnPlanet - fuel - Number(fd.cargoDeuterium)).toBe(5000);
    fuel = 16_000;
    next = reloadCargo(fd, next)!;
    // A cargo changed by hand is left as it is, and no longer followed.
    fd.cargoMetal = 100;
    fuel = 1000;
    expect(reloadCargo(fd, next)).toBeNull();
    expect(fd.cargoMetal).toBe(100);
    expect(fd.cargoDeuterium).toBe(0);
    // The check on its own: same cargo, or the deuterium the game cut; anything else was the player.
    const loaded = { metal: 1, crystal: 2, deuterium: 300 };
    expect(cargoUntouched(loaded, { ...loaded }, 1000, 900)).toBe(true);
    expect(cargoUntouched(loaded, { ...loaded, deuterium: 100 }, 1000, 900)).toBe(true);
    expect(cargoUntouched(loaded, { ...loaded, deuterium: 0 }, 1000, 1200)).toBe(true);
    expect(cargoUntouched(loaded, { ...loaded, deuterium: 50 }, 1000, 900)).toBe(false);
    expect(cargoUntouched(loaded, { ...loaded, crystal: 3 }, 1000, 900)).toBe(false);
  });
});

describe('shortcuts, last fleet and jump gate', () => {
  it('runs a key once, not while typing nor with modifiers', async () => {
    const { registerActions, resetShortcuts, switchBodyUrl } = await import('../src/modules/shortcuts');
    resetShortcuts();
    let n = 0;
    document.body.innerHTML = '<input id="f">';
    registerActions(document, new Store(new MemoryStore(), 'k'), (k) => k, { 'planet.next': () => n++ });
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'o' }));
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'O', ctrlKey: true }));
    (document.getElementById('f') as HTMLInputElement).focus();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'o' }));
    expect(n).toBe(1);
    expect(switchBodyUrl('https://s1.test/game/index.php?page=ingame&component=fleetdispatch&cp=1&futmode=moon', 2)).toBe(
      'https://s1.test/game/index.php?page=ingame&component=fleetdispatch&cp=2',
    );
    expect(nextBody([{ planetId: 1, moonId: null }, { planetId: 2, moonId: null }, { planetId: 3, moonId: null }], 1, { backwards: true })).toBe(3);
  });

  it('touch bar: Salta only while a round has a next body, Flotta and Bersagli named', async () => {
    const { registerActions, resetShortcuts, mountTouchBar, fleetPageUrl } = await import('../src/modules/shortcuts');
    resetShortcuts();
    document.body.innerHTML = '';
    const store = new Store(new MemoryStore(), 'tb');
    store.set('keys.touch', 'on');
    const t = (k: string) => k;
    // Spelled apart: the floor guard reads a dot before «skip» as a skipped test.
    const skipId = ['fleet', 'skip'].join('.');
    const skipName = ['fleet', 'btn', 'skip'].join('.');
    registerActions(document, store, t, { 'page.fleet': () => {}, 'targets.next': () => {}, [skipId]: () => {} });
    mountTouchBar(document, store, t);
    const names = () => [...document.querySelectorAll('#fut-touchbar button.named .tn')].map((n) => n.textContent);
    expect(names()).toEqual(['touch.fleet', 'touch.targets', skipName]);
    // No next body: null takes Salta away from the bar and from its key.
    registerActions(document, store, t, { [skipId]: null });
    mountTouchBar(document, store, t);
    expect(names()).toEqual(['touch.fleet', 'touch.targets']);
    // Galaxy view: its arrows take the place of the planet arrows, Flotta stays (it was gone with them).
    registerActions(document, store, t, { 'planet.prev': () => {}, 'planet.next': () => {}, 'galaxy.left': () => {}, 'galaxy.right': () => {} });
    mountTouchBar(document, store, t);
    expect(names()).toEqual(['touch.fleet', 'touch.targets']);
    expect(document.querySelectorAll('#fut-touchbar button.planet')).toHaveLength(1);
    expect(document.querySelectorAll('#fut-touchbar button.galaxy')).toHaveLength(2);
    expect(fleetPageUrl('https://s1.test/game/index.php?page=ingame&component=overview&cp=5#x')).toBe('https://s1.test/game/index.php?page=ingame&component=fleetdispatch');
    resetShortcuts();
  });

  it('no shortcut while typing in a field inside a Shadow DOM (the note in the targets bar)', async () => {
    const { registerActions, resetShortcuts } = await import('../src/modules/shortcuts');
    resetShortcuts();
    let n = 0;
    document.body.innerHTML = '<div id="host"></div>';
    const root = document.getElementById('host')!.attachShadow({ mode: 'open' });
    root.innerHTML = '<textarea></textarea>';
    const area = root.querySelector('textarea')!;
    registerActions(document, new Store(new MemoryStore(), 'k2'), (k) => k, { 'planet.next': () => n++ });
    area.focus();
    area.dispatchEvent(new KeyboardEvent('keydown', { key: 'o', bubbles: true, composed: true }));
    expect(n).toBe(0);
    area.blur();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'o' }));
    // Out of the field the key works again (the earlier test's listener on this document runs too).
    expect(n).toBeGreaterThan(0);
  });

  it('lets the player change keys: a taken key moves, fixed keys stay, the default comes back', async () => {
    const { assignKey, keymap, resetKeys, registerActions, resetShortcuts } = await import('../src/modules/shortcuts');
    resetShortcuts();
    const store = new Store(new MemoryStore(), 'keys');
    expect(keymap(store).get('fleet.transport')).toBe('t');
    // T goes to Expedition: Transport loses it.
    expect(assignKey(store, 'fleet.expedition', 'T')).toBe('fleet.transport');
    expect(keymap(store).get('fleet.expedition')).toBe('t');
    expect(keymap(store).get('fleet.transport')).toBeNull();
    expect(keymap(store).get('galaxy.up')).toBe('ArrowUp');
    let ran = '';
    document.body.innerHTML = '';
    registerActions(document, store, (k) => k, { 'fleet.expedition': () => (ran = 'x'), 'fleet.transport': () => (ran = 't') });
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 't' }));
    expect(ran).toBe('x');
    resetKeys(store);
    expect(keymap(store).get('fleet.transport')).toBe('t');
  });

  it('touch bar: this page\'s actions and the game\'s own Avanti / Invia', async () => {
    const { registerActions, resetShortcuts, TOUCH_KEY, TOUCH_ID } = await import('../src/modules/shortcuts');
    resetShortcuts();
    const store = new Store(new MemoryStore(), 'touch');
    document.body.innerHTML = '<div id="fleetdispatchcomponent"><div id="fleet1"><a id="continueToFleet2" class="on"></a></div><div id="fleet2" style="display:none"><a id="sendFleet"></a></div></div>';
    let pressed = '';
    document.getElementById('continueToFleet2')!.addEventListener('click', () => (pressed = 'avanti'));
    document.getElementById('sendFleet')!.addEventListener('click', () => (pressed = 'invia'));
    store.set(TOUCH_KEY, 'off');
    registerActions(document, store, (k) => k, { 'planet.next': () => {} });
    await Promise.resolve();
    expect(document.getElementById(TOUCH_ID)).toBeNull();
    store.set(TOUCH_KEY, 'on');
    // On the phone only the four most used fleet actions: Ultima stays a keyboard key, and on the fleet
    // page the planet arrows make room for them.
    registerActions(document, store, (k) => k, { 'fleet.last': () => {}, 'fleet.fleetsave': () => (pressed = 'all') });
    await Promise.resolve();
    const bar = document.getElementById(TOUCH_ID)!;
    expect([...bar.querySelectorAll('.keys button')].map((b) => b.getAttribute('aria-label'))).toEqual(['fleet.btn.fleetsave']);
    expect(bar.querySelector('.keys button:last-child .tn')?.textContent).toBe('fleet.btn.fleetsave');
    // Each kind of fleet action in its own colour (fleetsave violet).
    expect((bar.querySelector('.keys button:last-child') as HTMLElement).dataset.tone).toBe('fleetsave');
    (bar.querySelector('.keys button:last-child') as HTMLButtonElement).click();
    expect(pressed).toBe('all');
    const send = bar.querySelector<HTMLButtonElement>('.send')!;
    expect(send.textContent).toBe('touch.next');
    send.click();
    expect(pressed).toBe('avanti');
    document.getElementById('fleet1')!.style.display = 'none';
    send.click();
    expect(pressed).toBe('invia');
  });

  it('repeats the last fleet within the reserve', async () => {
    const { prepareLast, snapshotFleet } = await import('../src/modules/fleet/actions');
    const fd = fakeDispatcher();
    const profile = { reserve: { ships: { '203': 90 }, resources: { metal: 0, crystal: 0, deuterium: 0 } }, save: null };
    const last = { ships: { '203': 20, '202': 5 }, target: { galaxy: 1, system: 2, position: 3, type: 1 }, mission: 3, speed: 50 };
    prepareLast(fd, fleetPage(), profile, DEFAULT_SETTINGS, last);
    expect(fd.selected).toEqual({ 203: 10, 202: 5 });
    // With the reserve left aside for «Ultima flotta»: all 20 again.
    const loose = fakeDispatcher();
    prepareLast(loose, fleetPage(), profile, { ...DEFAULT_SETTINGS, lastIgnoreShips: true }, last);
    expect(loose.selected).toEqual({ 203: 20, 202: 5 });
    expect(fd.mission).toBe(3);
    fd.shipsToSend = [{ id: 203, number: 10 }];
    expect(snapshotFleet(fd)).toMatchObject({ ships: { '203': 10 }, mission: 3, speed: 50 });
  });

  it('keeps the gate rule in the jump gate dialog', async () => {
    const { applyJumpgateReserve } = await import('../src/modules/fleet/jumpgate');
    document.body.innerHTML = `<div id="jumpgate"><form id="jumpgateForm"><table>
      <tr><td><a></a><span class="quantity"></span></td></tr><tr class="ship_input_row"><td><input id="ship_203" rel="100" value="100"></td></tr>
      <tr class="tdInactive"><td></td></tr><tr class="ship_input_row"><td><input id="ship_202" rel="0"></td></tr>
    </table><a id="sendall"></a></form></div>`;
    const store = new Map<string, unknown>([['fleet.profiles', { '7': { reserve: { ships: { '203': 30 }, resources: { metal: 0, crystal: 0, deuterium: 0 } }, save: null } }]]);
    const s = { get: <T,>(k: string, d: T) => (store.has(k) ? (store.get(k) as T) : d), set: (k: string, v: unknown) => void store.set(k, v) };
    let opened = 0;
    const openRules = () => (opened += 1);
    expect(applyJumpgateReserve(document, s as never, 7, (k) => k, openRules)).toBe(30);
    expect(applyJumpgateReserve(document, s as never, 7, (k) => k, openRules)).toBe(30);
    const input = document.getElementById('ship_203') as HTMLInputElement;
    expect(input.getAttribute('rel')).toBe('70');
    expect(input.value).toBe('70');
    expect(document.getElementById('sendall')!.getAttribute('onclick')).toBe('setMaxIntInput("#jumpgateForm", {"203":70})');
    // The switch in the dialog turns the gate rule off and gives the ships back.
    (document.querySelector('.fut-jgbar button') as HTMLButtonElement).click();
    expect(input.getAttribute('rel')).toBe('100');
    expect((store.get('fleet.settings') as { gateOn: boolean }).gateOn).toBe(false);
    // On again: what stays home is printed under the ship, no field to type in (the rule is set in Regole).
    (document.querySelector('.fut-jgbar button') as HTMLButtonElement).click();
    expect(input.getAttribute('rel')).toBe('70');
    expect(document.querySelector('.fut-jgkeep')!.textContent).toBe(`−${(30).toLocaleString()}`);
    expect(document.querySelector('.fut-jgkeep input')).toBeNull();
    // The second button opens this moon's Regole, where the gate reserve is set; nothing changes here.
    const rules = document.querySelectorAll<HTMLButtonElement>('.fut-jgbar button')[1]!;
    expect(rules.getAttribute('aria-label')).toBe('fleet.jumpgateEdit');
    rules.click();
    expect(opened).toBe(1);
    expect(input.getAttribute('rel')).toBe('70');
  });
});

describe('whole numbers in the game form', () => {
  it('never loads fractions, also from estimated stocks', async () => {
    const { deliveryLoad, cargoLoad } = await import('../src/engines/fleet');
    const none = { ships: {}, resources: { metal: 0, crystal: 0, deuterium: 0 } };
    const d = deliveryLoad({ metal: 5e6, crystal: 5e6, deuterium: 5e6 }, none, 0, 1e9, { metal: 2821979.574679, crystal: 10.5, deuterium: 0.2 });
    expect([d.metal, d.crystal, d.deuterium].every(Number.isInteger)).toBe(true);
    expect(d.metal).toBe(2821980);
    const c = cargoLoad({ metal: 10.7, crystal: 3.2, deuterium: 9.9 }, none, 0, 100);
    expect([c.metal, c.crystal, c.deuterium].every(Number.isInteger)).toBe(true);
  });
});

describe('rules window', () => {
  it('the main cargo ship is picked on the ship itself', async () => {
    const { renderFleetTools } = await import('../src/modules/fleet/index');
    const doc = fleetPage();
    const store = new Store(new MemoryStore(), 'x');
    const bodies = [{ planetId: 1, moonId: null, name: 'Casa', coords: '5:185:8' }];
    renderFleetTools({ doc, store, bodyId: 1, bodies, t: (k: string) => k, locale: 'it', href: 'https://x/game/index.php?page=ingame&component=fleetdispatch' });
    const pick = (id: number) => doc.querySelector<HTMLButtonElement>(`li[data-technology="${id}"] .fut-mainship`)!;
    expect(pick(203).classList.contains('on')).toBe(true);
    let gameClick = 0;
    doc.querySelector('li[data-technology="210"]')!.addEventListener('click', () => gameClick++);
    pick(210).click();
    expect(gameClick).toBe(0);
    expect(store.get<{ mainShip: number }>('fleet.settings', { mainShip: 0 }).mainShip).toBe(210);
    // Redrawn: one button per ship, the new one marked.
    expect(doc.querySelectorAll('li[data-technology="210"] .fut-mainship')).toHaveLength(1);
    expect(pick(210).classList.contains('on')).toBe(true);
    expect(pick(203).classList.contains('on')).toBe(false);
  });

  it('shows where each rule stands and copies only the chosen rules onto the chosen bodies', async () => {
    const { renderFleetTools } = await import('../src/modules/fleet/index');
    const doc = fleetPage();
    const store = new Store(new MemoryStore(), 'x');
    const same = { reserve: reserve({ '203': 10 }), save: null };
    store.set('fleet.profiles', { '1': same, '2': same, '3': { reserve: reserve({}), save: null } });
    store.set('fleet.settings', { resourcesOn: false });
    const bodies = [
      { planetId: 1, moonId: 11, name: 'Casa', coords: '5:185:8' },
      { planetId: 2, moonId: null, name: 'Colonia', coords: '5:186:8' },
      { planetId: 3, moonId: null, name: 'Terza', coords: '5:187:8' },
    ];
    const opened: (string | undefined)[] = [];
    renderFleetTools({ doc, store, bodyId: 1, bodies, t: (k, v) => (v ? `${k}:${Object.values(v).join('|')}` : k), locale: 'it', href: 'https://x/game/index.php?page=ingame&component=fleetdispatch', onOpenSettings: (s) => opened.push(s) });
    // Regole opens the settings window on this body's rules.
    (doc.querySelector('.fut-frules-open') as HTMLButtonElement).click();
    expect(opened).toEqual(['bodies']);
    const { bodyRulesPanel } = await import('../src/modules/fleet/index');
    const root = doc.body.appendChild(bodyRulesPanel({ doc, store, t: (k, v) => (v ? `${k}:${Object.values(v).join('|')}` : k), locale: 'it', bodies, bodyId: 1 }));
    const badges = [...root.querySelectorAll('.fut-fbadge')].map((b) => b.textContent);
    // On or off is the switch beside it; the badge says where the same values are, and is lit while the rule is on.
    expect(badges[0]).toBe('fleet.rule.alsoOn:Colonia');
    expect(root.querySelector('.fut-fbadge')!.classList.contains('on')).toBe(true);
    expect(badges[1]).toBe('fleet.rule.empty');
    // Each rule has its own «Copia su…»: it opens a picker with every other body and what it keeps now.
    (root.querySelector('details[data-section="ships"] .fut-fcopyopen') as HTMLButtonElement).click();
    const copy = root.querySelector('details[data-section="ships"] .fut-fcopy')!;
    const rows = [...copy.querySelectorAll('.fut-fcopyrow')];
    expect(rows.map((r) => r.querySelector('.now')!.textContent)).toEqual(['fleet.copy.same', 'fleet.rule.empty', 'fleet.rule.empty']);
    const go = copy.querySelector<HTMLButtonElement>('.fut-factions .primary')!;
    // Nothing picked to start with; «Solo vuote» picks Terza and the moon.
    expect(go.disabled).toBe(true);
    const quick = [...copy.querySelectorAll<HTMLButtonElement>('.fut-fcopyquick button')];
    quick.find((b) => b.textContent === 'fleet.copy.onlyEmpty')!.click();
    expect(rows.map((r) => r.querySelector('input')!.checked)).toEqual([false, true, true]);
    expect(go.textContent).toBe('fleet.copy.go:2');
    // Terza only.
    rows[2]!.querySelector('input')!.checked = false;
    copy.dispatchEvent(new Event('change'));
    expect(go.textContent).toBe('fleet.copy.go:1');
    go.click();
    const profiles = store.get<Record<string, FleetProfile>>('fleet.profiles', {});
    expect(profiles['3']!.reserve.ships).toEqual({ '203': 10 });
    expect(profiles['11']).toBeUndefined();
    // The picker closes, the badge says where the rule now is the same; the rest of the editor stays.
    expect(root.querySelector('.fut-fcopy')).toBeNull();
    expect(root.querySelector('.fut-fbadge')!.textContent).toBe('fleet.rule.alsoOn:Colonia, Terza');
    expect(root.querySelector('.fut-fsaved')!.textContent).toBe('fleet.copied:1');
  });

  it('the Riserve tab shows the switches for every body and where each reserve holds', async () => {
    const { bodyRulesPanel } = await import('../src/modules/fleet/index');
    const doc = fleetPage();
    const store = new Store(new MemoryStore(), 'tab');
    store.set('fleet.profiles', { '1': { reserve: reserve({ '203': 10 }), save: null } });
    store.set('fleet.settings', { resourcesOn: false });
    let changed = 0;
    const bodies = [{ planetId: 1, moonId: 11, name: 'Casa', coords: '5:185:8' }];
    const root = doc.body.appendChild(bodyRulesPanel({ doc, store, t: (k) => k, locale: 'it', bodies, onChange: () => changed++ }));
    // Navi, Risorse and (with a moon) Portale, one switch each for every body.
    const masters = [...root.querySelectorAll<HTMLButtonElement>('.fut-fmaster .switch')];
    expect(masters.map((b) => b.getAttribute('aria-checked'))).toEqual(['true', 'false', 'true']);
    // Four headings, six actions; the collection always keeps the resources rule, «Ultima» loads none.
    expect([...root.querySelectorAll('.fut-fuse.sect')].map((g) => g.textContent)).toEqual(['fleet.useGroup.collect', 'fleet.useGroup.send', 'fleet.useGroup.plan', 'fleet.useGroup.game']);
    const actions = [...root.querySelectorAll('.fut-fuses:not(.one) .fut-fuse:not(.head):not(.sect)')];
    expect(actions).toHaveLength(6);
    expect(actions[0]!.querySelectorAll('.cell')[1]!.textContent).toBe('fleet.use.always');
    expect(actions[3]!.querySelectorAll('.cell')[1]!.textContent).toBe('—');
    // The resources switch is off: its column steps back.
    expect(actions[2]!.querySelectorAll('.cell')[1]!.classList.contains('off')).toBe(true);
    // «Porta qui»: the ships switch off = the plan leaves the ships reserve aside.
    (actions[4]!.querySelector('.cell .switch') as HTMLButtonElement).click();
    expect(store.get<{ planIgnoreShips?: boolean }>('fleet.settings', {}).planIgnoreShips).toBe(true);
    expect(changed).toBe(1);
    // The whole tab is drawn again with the new state.
    const plan = [...root.querySelectorAll('.fut-fuses:not(.one) .fut-fuse:not(.head):not(.sect)')][4]!;
    expect(plan.querySelector('.switch')!.getAttribute('aria-checked')).toBe('false');
    // «Dove vale Salta questo corpo»: expeditions on by default, fleetsave and collections one tap away.
    const skipRows = () => [...root.querySelectorAll<HTMLButtonElement>('.fut-fuses.one .switch')];
    expect(skipRows().map((b) => b.getAttribute('aria-checked'))).toEqual(['true', 'false', 'false']);
    skipRows()[1]!.click();
    expect(store.get<{ skipIn?: string[] }>('fleet.settings', {}).skipIn).toEqual(['expedition', 'fleetsave']);
    skipRows()[0]!.click();
    expect(store.get<{ skipIn?: string[] }>('fleet.settings', {}).skipIn).toEqual(['fleetsave']);
    // A switch for every body turns the rule off; in the body its badge says so.
    (root.querySelector('.fut-fmaster .switch') as HTMLButtonElement).click();
    expect(store.get<{ shipsOn?: boolean }>('fleet.settings', {}).shipsOn).toBe(false);
    (root.querySelector('.fut-fbrow:not(.head)') as HTMLButtonElement).click();
    expect(root.querySelector('details[data-section="ships"] .fut-fbadge')!.textContent).toBe('fleet.rule.offAll · fleet.rule.onlyHere');
  });
});

describe('plain Trasporto / Schiera', () => {
  it('reads coordinates and loads what was picked, within fuel and room, without reserves', () => {
    expect(parseCoords('1:234:5')).toEqual([1, 234, 5]);
    expect(parseCoords('[4:12:16]')).toEqual([4, 12, 16]);
    expect(parseCoords('4 12 6')).toEqual([4, 12, 6]);
    expect(parseCoords('4:12')).toBeNull();
    const here = { metal: 100, crystal: 50, deuterium: 30 };
    // Empty = none; a number is capped by what is here (deuterium keeps the fuel) and by the room.
    expect(pickedLoad(here, { metal: null, crystal: null, deuterium: null }, 10, 1_000)).toEqual({ metal: 0, crystal: 0, deuterium: 0 });
    expect(pickedLoad(here, { metal: 40, crystal: null, deuterium: 99 }, 10, 1_000)).toEqual({ metal: 40, crystal: 0, deuterium: 20 });
    expect(pickedLoad(here, { metal: 100, crystal: 50, deuterium: 30 }, 10, 60)).toEqual({ metal: 0, crystal: 40, deuterium: 20 });
  });

  it('transport: as many CP or CL as the picked resources need, no reserve', () => {
    const target = { galaxy: 1, system: 2, position: 3, type: 1 };
    const pick = { metal: 100_000, crystal: 50_000, deuterium: null };
    const fd = fakeDispatcher();
    const r = prepareSend(fd, fleetPage(), DEFAULT_SETTINGS, target, pick, 'transport', 203);
    expect(fd.selected).toEqual({ 203: 75 });
    expect(fd.mission).toBe(3);
    expect([fd.cargoMetal, fd.cargoCrystal, fd.cargoDeuterium]).toEqual([100_000, 50_000, 0]);
    expect(r).toMatchObject({ ok: true, ships: 75, cargo: 150_000, missing: 0 });
    // Not enough small cargo: all 50, and how many are missing.
    const small = fakeDispatcher();
    expect(prepareSend(small, fleetPage(), DEFAULT_SETTINGS, target, pick, 'transport', 202)).toMatchObject({ ok: true, ships: 50, cargo: 25_000, missing: 250 });
    const none = prepareSend(fakeDispatcher(), fleetPage(), DEFAULT_SETTINGS, target, { metal: null, crystal: null, deuterium: null }, 'transport', 203);
    expect(none).toMatchObject({ ok: false, reason: 'fleet.err.nothingPicked' });
    expect(cargoCount(10_000, 3_000, 2_000, 100)).toBe(4);
    expect(cargoCount(10_000, 0, 2_000, 3)).toBe(3);
    expect(cargoCount(1_000, 0, 2_000, 100, 7)).toBe(7);
  });

  it('deploy: the ships picked by hand stay, the cargo for the resources is added', () => {
    const target = { galaxy: 1, system: 2, position: 3, type: 3 };
    const fd = fakeDispatcher({ shipsToSend: [{ id: 210, number: 3 }] });
    prepareSend(fd, fleetPage(), DEFAULT_SETTINGS, target, { metal: 0, crystal: 0, deuterium: 5_000 }, 'deploy', 203);
    expect(fd.selected).toEqual({ 210: 3, 203: 3 });
    expect(fd.mission).toBe(4);
    expect(fd.targetPlanet.type).toBe(3);
    expect(fd.cargoDeuterium).toBe(5_000);
    expect(resolveSend({ galaxy: null, system: null, position: 16, type: 1 }, { galaxy: 4, system: 9 })).toEqual({ galaxy: 4, system: 9, position: 16, type: 1 });
  });

  it('T stays on and opens its panel; destination in three fields, resources kept', async () => {
    const { renderFleetTools, readMissionLink } = await import('../src/modules/fleet/index');
    const doc = fleetPage();
    const store = new Store(new MemoryStore(), 'send');
    const bodies = [
      { planetId: 1, moonId: 11, name: 'Casa', coords: '5:185:8' },
      { planetId: 2, moonId: 12, name: 'Colonia', coords: '5:186:8' },
    ];
    const o = { doc, store, bodyId: 1, bodies, t: (k: string) => k, locale: 'it', href: 'https://x/game/index.php?page=ingame&component=fleetdispatch' };
    renderFleetTools(o);
    expect(doc.querySelector('.fut-fsend')).toBeNull();
    const tTile = () => doc.querySelector<HTMLButtonElement>('.fut-fact[aria-label="fleet.btn.transport"]')!;
    tTile().click();
    expect(tTile().getAttribute('aria-pressed')).toBe('true');
    expect(doc.querySelector('.fut-fsend')).not.toBeNull();
    const field = (c: string) => doc.querySelector<HTMLInputElement>(`.fut-fsend .fut-fin.${c}`)!;
    // From the planet, the destination starts on its moon.
    expect([field('g').value, field('s').value, field('p').value]).toEqual(['5', '185', '8']);
    expect(store.get<typeof DEFAULT_SETTINGS>('fleet.settings', DEFAULT_SETTINGS).sendTarget).toEqual({ galaxy: 5, system: 185, position: 8, type: 3 });
    field('g').value = '4:12:6';
    field('g').dispatchEvent(new Event('input'));
    expect([field('g').value, field('s').value, field('p').value]).toEqual(['4', '12', '6']);
    doc.querySelectorAll<HTMLButtonElement>('.fut-ftype')[1]!.click();
    const metal = doc.querySelector<HTMLInputElement>('.fut-fresin.metal input')!;
    metal.value = '2m';
    metal.dispatchEvent(new Event('input'));
    const saved = () => store.get<typeof DEFAULT_SETTINGS>('fleet.settings', DEFAULT_SETTINGS);
    expect(saved().sendTarget).toEqual({ galaxy: 4, system: 12, position: 6, type: 3 });
    expect(saved().sendPick).toEqual({ metal: 2_000_000, crystal: null, deuterium: null });
    // Only the position: galaxy and system stay empty (= this body's).
    field('g').value = '';
    field('s').value = '';
    field('p').value = '16';
    field('p').dispatchEvent(new Event('input'));
    expect(saved().sendTarget).toEqual({ galaxy: null, system: null, position: 16, type: 3 });
    // Picking an own body writes its coordinates and type.
    doc.querySelector<HTMLButtonElement>('.fut-fpick')!.click();
    [...doc.querySelectorAll<HTMLButtonElement>('.fut-fmenu .fut-fbtn')].find((b) => b.getAttribute('aria-label')?.startsWith('Colonia ('))!.click();
    expect(saved().sendTarget).toEqual({ galaxy: 5, system: 186, position: 8, type: 3 });
    // Small and large cargo, pathfinder, recycler.
    expect([...doc.querySelectorAll<HTMLElement>('.fut-fcl')].filter((b) => !b.hidden).map((b) => b.dataset.ship)).toEqual(['202', '203', '219', '209']);
    // Pressed again: off, panel gone, what was typed is kept.
    tTile().click();
    expect(doc.querySelector('.fut-fsend')).toBeNull();
    expect(saved().sendTarget).toEqual({ galaxy: 5, system: 186, position: 8, type: 3 });
    // Collection: one secondary tile opening its two sends.
    doc.querySelector<HTMLButtonElement>('.fut-fsecond .fut-fact.more')!.click();
    expect(readMissionLink('https://x/game/index.php?page=ingame&component=fleetdispatch&galaxy=4&system=234&position=9&type=3&mission=3')).toEqual({
      mode: 'transport',
      target: { galaxy: 4, system: 234, position: 9, type: 3 },
    });
    expect(readMissionLink('https://x/game/index.php?page=ingame&component=fleetdispatch&galaxy=4&system=234&position=9&mission=1')).toBeNull();
    const menu = doc.querySelector('.fut-fcollect')!;
    expect([...menu.querySelectorAll('.fut-fmain b')].map((b) => b.textContent)).toEqual(['fleet.collect.transport', 'fleet.collect.deploy']);
  });

  it('S from a moon starts on its planet, and the game form takes it for ships picked by hand', async () => {
    const { renderFleetTools } = await import('../src/modules/fleet/index');
    const doc = fleetPage();
    const fd = fakeDispatcher({ currentPlanet: { galaxy: 5, system: 185, position: 8, type: 3 }, targetPlanet: { galaxy: 5, system: 185, position: 8, type: 3 } });
    (window as unknown as { fleetDispatcher: unknown }).fleetDispatcher = fd;
    const store = new Store(new MemoryStore(), 'twin');
    const bodies = [{ planetId: 1, moonId: 11, name: 'Casa', coords: '5:185:8' }];
    renderFleetTools({ doc, store, bodyId: 11, bodies, t: (k: string) => k, locale: 'it', href: 'https://x/game/index.php?page=ingame&component=fleetdispatch' });
    doc.querySelector<HTMLButtonElement>('.fut-fact[aria-label="fleet.btn.deploy"]')!.click();
    expect(store.get<typeof DEFAULT_SETTINGS>('fleet.settings', DEFAULT_SETTINGS).sendTarget).toEqual({ galaxy: 5, system: 185, position: 8, type: 1 });
    await Promise.resolve();
    expect([fd.targetPlanet.type, fd.mission]).toEqual([1, 4]);
    expect(fd.selected).toEqual({});
  });
});

describe('fleet page opened from the galaxy', () => {
  it('turns on Trasporto with the target; the symbol fills all of a resource, Svuota clears', async () => {
    const { renderFleetTools } = await import('../src/modules/fleet/index');
    const doc = fleetPage();
    delete doc.documentElement.dataset.futMissionLink;
    const store = new Store(new MemoryStore(), 'gal');
    (window as unknown as { fleetDispatcher: unknown }).fleetDispatcher = fakeDispatcher();
    const href = 'https://x/game/index.php?page=ingame&component=fleetdispatch&galaxy=4&system=234&position=9&type=3&mission=3';
    const bodies = [{ planetId: 1, moonId: null, name: 'Casa', coords: '5:185:8' }];
    renderFleetTools({ doc, store, bodyId: 1, bodies, t: (k: string) => k, locale: 'en', href });
    const field = (c: string) => doc.querySelector<HTMLInputElement>(`.fut-fsend .fut-fin.${c}`)!.value;
    expect([field('g'), field('s'), field('p')]).toEqual(['4', '234', '9']);
    expect(doc.querySelector('.fut-fact[aria-label="fleet.btn.transport"]')!.getAttribute('aria-pressed')).toBe('true');
    doc.querySelector<HTMLButtonElement>('.fut-fresin.crystal .sym')!.click();
    expect(doc.querySelector<HTMLInputElement>('.fut-fresin.crystal input')!.value).toBe('50,000');
    expect(store.get<typeof DEFAULT_SETTINGS>('fleet.settings', DEFAULT_SETTINGS).sendPick).toEqual({ metal: null, crystal: 50_000, deuterium: null });
    doc.querySelector<HTMLButtonElement>('.fut-fclear')!.click();
    expect(store.get<typeof DEFAULT_SETTINGS>('fleet.settings', DEFAULT_SETTINGS).sendPick).toEqual({ metal: null, crystal: null, deuterium: null });
    // A redraw (e.g. after a switch) does not apply the link again over the player's edits.
    store.set('fleet.settings', { ...store.get('fleet.settings', {}), sendTarget: { galaxy: 1, system: 1, position: 1, type: 1 } });
    renderFleetTools({ doc, store, bodyId: 1, bodies, t: (k: string) => k, locale: 'en', href });
    expect(field('p')).toBe('1');
    delete (window as unknown as { fleetDispatcher?: unknown }).fleetDispatcher;
  });
});

describe('plain Trasporto / Schiera on a new page', () => {
  it('starts clean after a reload or on another body, keeps everything across redraws', async () => {
    const { renderFleetTools } = await import('../src/modules/fleet/index');
    const doc = fleetPage();
    const store = new Store(new MemoryStore(), 'fresh');
    store.set('fleet.settings', { sendMode: 'transport', sendTarget: { galaxy: 1, system: 2, position: 3, type: 1 }, sendPick: { metal: 5, crystal: null, deuterium: null } });
    const o = { doc, store, bodyId: 1, bodies: [{ planetId: 1, moonId: null, name: 'Casa', coords: '5:185:8' }], t: (k: string) => k, locale: 'it', href: 'https://x/game/index.php?page=ingame&component=fleetdispatch' };
    // Same page, redrawn: kept.
    doc.documentElement.dataset.futSendPage = '1';
    renderFleetTools(o);
    expect(doc.querySelector('.fut-fsend')).not.toBeNull();
    // New page: clean.
    delete doc.documentElement.dataset.futSendPage;
    renderFleetTools(o);
    const saved = store.get<typeof DEFAULT_SETTINGS>('fleet.settings', DEFAULT_SETTINGS);
    expect([saved.sendMode, saved.sendTarget, saved.sendPick]).toEqual([null, null, { metal: null, crystal: null, deuterium: null }]);
    expect(doc.querySelector('.fut-fsend')).toBeNull();
  });
});

describe('one kind of send at a time', () => {
  it('CL / CP after the expedition button: the expedition ships go, hand-picked ones stay', async () => {
    const { clearOurSelection } = await import('../src/modules/fleet/actions');
    const fd = fakeDispatcher();
    const target = { galaxy: 1, system: 2, position: 3, type: 1 };
    prepareExpedition(fd, fleetPage(), { reserve: reserve({}), save: null }, DEFAULT_SETTINGS, { economySpeed: 1 });
    expect(Object.keys(fd.selected).length).toBeGreaterThan(0);
    prepareSend(fd, fleetPage(), DEFAULT_SETTINGS, target, { metal: 4_000, crystal: null, deuterium: null }, 'transport', 203);
    expect(fd.selected).toEqual({ 203: 2 });
    // Turning T / D on clears what our buttons selected, not what the player picked.
    expect(clearOurSelection(fd)).toBe(true);
    expect(fd.selected).toEqual({});
    fd.shipsToSend = [{ id: 210, number: 1 }];
    expect(clearOurSelection(fd)).toBe(false);
  });
});

describe('expedition collection settings', () => {
  const profile = { reserve: { ships: { '203': 10 }, resources: { metal: 0, crystal: 0, deuterium: 5_000 } }, save: null };
  const target = { galaxy: 5, system: 185, position: 8, type: 3 };

  it('transport keeps the ships reserve by default (ignoring it is a setting), keeps the resources one, loads in the chosen order', () => {
    const fd = fakeDispatcher();
    prepareTransport(fd, fleetPage(), profile, DEFAULT_SETTINGS, target);
    // 215,000 to move: 90 large cargo (the ships rule keeps 10) + 50 small, 205k of room.
    expect(fd.selected).toEqual({ 203: 90, 202: 50 });
    // With «ignore the ships reserve» on: all 100 large cargo (200k) + 30 small (15k).
    const ignoring = fakeDispatcher();
    prepareTransport(ignoring, fleetPage(), profile, { ...DEFAULT_SETTINGS, collectIgnoreShips: true }, target);
    expect(ignoring.selected).toEqual({ 203: 100, 202: 30 });
    expect(fd.cargoDeuterium).toBe(14_000);
    // 60 large cargo, 10 kept by the ships rule: 50 go.
    const metalFirst = fakeDispatcher({ shipsOnPlanet: [{ id: 203, number: 60 }] });
    prepareTransport(metalFirst, fleetPage(), profile, { ...DEFAULT_SETTINGS, loadOrder: ['metal', 'crystal', 'deuterium'] }, target);
    // 100k of room: metal first fills it.
    expect([metalFirst.cargoMetal, metalFirst.cargoCrystal, metalFirst.cargoDeuterium]).toEqual([100_000, 0, 0]);
    expect(cargoLoad({ metal: 10, crystal: 10, deuterium: 10 }, reserve({}), 0, 15, ['crystal', 'metal', 'deuterium'])).toEqual({ metal: 5, crystal: 10, deuterium: 0 });
    expect(validOrder(['metal', 'metal', 'crystal'])).toEqual(['deuterium', 'crystal', 'metal']);
  });

  it('the collection leaves home what levels queued here need', () => {
    const fd = fakeDispatcher();
    prepareTransport(fd, fleetPage(), profile, DEFAULT_SETTINGS, target, { metal: 150_000, crystal: 0, deuterium: 0 });
    // Only the crystal and the deuterium above the reserve go: 65,000 (fuel not counted yet) on 33 large cargo.
    expect([fd.cargoMetal, fd.cargoCrystal, fd.cargoDeuterium]).toEqual([0, 50_000, 14_000]);
    expect(fd.selected).toEqual({ 203: 33 });
    const deploy = fakeDispatcher();
    prepareDeploy(deploy, fleetPage(), profile, DEFAULT_SETTINGS, target, { metal: 150_000, crystal: 50_000, deuterium: 0 });
    expect([deploy.cargoMetal, deploy.cargoCrystal]).toEqual([0, 0]);
  });

  it('deploy can leave the resources home', () => {
    const fd = fakeDispatcher();
    prepareDeploy(fd, fleetPage(), profile, { ...DEFAULT_SETTINGS, collectDeployRes: false }, target);
    expect(fd.selected).toEqual({ 203: 90, 202: 50, 210: 3 });
    expect([fd.cargoMetal, fd.cargoCrystal, fd.cargoDeuterium]).toEqual([0, 0, 0]);
  });
});

describe('thousands in number fields', () => {
  it('groups always, also under 10.000, and while typing', async () => {
    const { groupInt, groupWhileTyping } = await import('../src/core/format');
    expect(groupInt(5000, 'it')).toBe('5.000');
    expect(groupInt(700000000, 'it')).toBe('700.000.000');
    expect(groupInt(5000, 'en')).toBe('5,000');
    document.body.innerHTML = '<input id="n">';
    const input = document.getElementById('n') as HTMLInputElement;
    groupWhileTyping(input, 'it');
    input.value = '100000';
    input.dispatchEvent(new Event('input'));
    expect(input.value).toBe('100.000');
    expect(parseAmount(input.value)).toBe(100000);
    input.value = '2m';
    input.dispatchEvent(new Event('input'));
    expect(input.value).toBe('2m');
    input.dispatchEvent(new Event('blur'));
    expect(input.value).toBe('2.000.000');
  });

  it('the rules window shows stored amounts grouped', async () => {
    const { renderFleetTools } = await import('../src/modules/fleet/index');
    const doc = fleetPage();
    const store = new Store(new MemoryStore(), 'grp');
    store.set('fleet.profiles', { '1': { reserve: reserve({ '203': 50000 }, { metal: 0, crystal: 0, deuterium: 700000000 }), save: null } });
    const { bodyRulesPanel } = await import('../src/modules/fleet/index');
    const root = doc.body.appendChild(bodyRulesPanel({ doc, store, t: (k: string) => k, locale: 'it', bodies: [{ planetId: 1, moonId: null, name: 'Casa', coords: '5:185:8' }], bodyId: 1 }));
    const values = [...root.querySelectorAll<HTMLInputElement>('.fut-ffield input')].map((i) => i.value).filter(Boolean);
    expect(values).toContain('50.000');
    expect(values).toContain('700.000.000');
  });
});

describe('skip in the expedition round', () => {
  it('shows Salta towards the next body not marked to skip; the switch marks this body; Salta navigates', async () => {
    const { renderFleetTools } = await import('../src/modules/fleet/index');
    // A document of its own: the round state is kept per document, as per page in the game.
    const page = fleetPage();
    const doc = document.implementation.createHTMLDocument();
    doc.head.innerHTML = page.head.innerHTML;
    doc.body.innerHTML = page.body.innerHTML;
    const store = new Store(new MemoryStore(), 'skip');
    store.set('fleet.settings', { skipBodies: [12] });
    const bodies = [
      { planetId: 1, moonId: 11, name: 'Casa', coords: '5:185:8' },
      { planetId: 2, moonId: 12, name: 'Colonia', coords: '5:186:8' },
      { planetId: 3, moonId: 13, name: 'Terza', coords: '5:187:8' },
      { planetId: 4, moonId: 14, name: 'Quarta', coords: '5:188:8' },
    ];
    const went: string[] = [];
    const href = 'https://x/game/index.php?page=ingame&component=fleetdispatch&cp=11&futmode=expedition&futfirst=11';
    const o = { doc, store, bodyId: 11, bodies, t: (k: string, v?: Record<string, string | number>) => (v ? `${k}:${Object.values(v).join('|')}` : k), locale: 'it', href, navigate: (u: string) => went.push(u) };
    renderFleetTools(o);
    const tileEl = doc.querySelector<HTMLButtonElement>('.fut-freserves .fut-fskip .fut-fgo')!;
    expect(tileEl.getAttribute('aria-label')).toBe('fleet.btn.skip → Terza ☾');
    // In the round's row, never among the actions above (it pushed the page down a row there).
    expect(doc.querySelector('.fut-facts .fut-fskip')).toBeNull();
    tileEl.click();
    expect(went[0]).toContain('cp=13');
    expect(went[0]).toContain('futmode=expedition');
    // The switch on this body adds it to the list, pressing again takes it off.
    const sw = () => [...doc.querySelectorAll<HTMLButtonElement>('.fut-freserves .fut-fchip')].find((b) => b.getAttribute('aria-label') === 'fleet.rule.skipHere')!;
    expect(sw().getAttribute('aria-checked')).toBe('false');
    sw().click();
    expect(store.get<{ skipBodies: number[] }>('fleet.settings', { skipBodies: [] }).skipBodies).toEqual([12, 11]);
    sw().click();
    expect(store.get<{ skipBodies: number[] }>('fleet.settings', { skipBodies: [] }).skipBodies).toEqual([12]);
  });

  it('no Salta outside a collection round', async () => {
    const { renderFleetTools } = await import('../src/modules/fleet/index');
    const doc = fleetPage();
    const store = new Store(new MemoryStore(), 'skip2');
    const bodies = [{ planetId: 1, moonId: null, name: 'Casa', coords: '5:185:8' }, { planetId: 2, moonId: null, name: 'Colonia', coords: '5:186:8' }];
    renderFleetTools({ doc, store, bodyId: 1, bodies, t: (k: string) => k, locale: 'it', href: 'https://x/game/index.php?page=ingame&component=fleetdispatch' });
    expect(doc.querySelector<HTMLElement>('.fut-fskip')!.hidden).toBe(true);
  });
});

describe('page opened by Ripeti', () => {
  it('holds Invio and Avanti until the fleet is prepared, then lets them through', async () => {
    const { holdContinue } = await import('../src/modules/fleet/index');
    document.body.innerHTML = '<button id="continueToFleet2"></button>';
    const seen: string[] = [];
    const onKey = (e: KeyboardEvent) => seen.push(e.key);
    const onClick = () => seen.push('click');
    document.addEventListener('keydown', onKey);
    document.getElementById('continueToFleet2')!.addEventListener('click', onClick);
    const release = holdContinue(document);
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'q', bubbles: true }));
    document.getElementById('continueToFleet2')!.click();
    expect(seen).toEqual(['q']);
    release();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    document.getElementById('continueToFleet2')!.click();
    expect(seen).toEqual(['q', 'Enter', 'click']);
    document.removeEventListener('keydown', onKey);
  });
});

describe('expeditions: random system, cargo shared over the slots, same planet', () => {
  it('random system within ±N, wrapping on a donut universe and clamped otherwise', async () => {
    const { expeditionSystem } = await import('../src/engines/fleet');
    const u = { systems: 499, donut: true };
    expect(expeditionSystem(185, 0, u, () => 0.99)).toBe(185);
    expect(expeditionSystem(185, 3, u, () => 0)).toBe(182);
    expect(expeditionSystem(185, 3, u, () => 0.999)).toBe(188);
    expect(expeditionSystem(185, 3, u, () => 0.5)).toBe(185);
    expect(expeditionSystem(1, 3, u, () => 0)).toBe(497);
    expect(expeditionSystem(498, 3, u, () => 0.999)).toBe(2);
    expect(expeditionSystem(1, 3, { systems: 499, donut: false }, () => 0)).toBe(1);
    expect(expeditionSystem(498, 3, { systems: 499, donut: false }, () => 0.999)).toBe(499);
  });

  it('shares the cargo ships out over the free slots, and knows when the last slot goes', async () => {
    const { expeditionShare, freeExpeditionSlots } = await import('../src/engines/fleet');
    expect(expeditionShare(120, 6)).toBe(20);
    expect(expeditionShare(5, 6)).toBe(1);
    expect(expeditionShare(0, 6)).toBe(0);
    expect(freeExpeditionSlots(1, 5)).toBe(4);
    expect(freeExpeditionSlots(5, 5)).toBe(1);
  });

  it('prepares the share and the random system on the game form', () => {
    const fd = fakeDispatcher();
    // 100 large cargo, 1 of 5 slots used: 4 free, 25 each (the calculated target alone would take more).
    const r = prepareExpedition(fd, fleetPage(), { reserve: { ships: {}, resources: { metal: 0, crystal: 0, deuterium: 0 } }, save: null }, { ...DEFAULT_SETTINGS, expeditionShip: 203, expeditionValue: '10m', expeditionSplit: true, expeditionSpread: 2 }, { economySpeed: 1, systems: 499, donutSystem: true }, () => 0);
    expect(fd.selected[203]).toBe(25);
    expect(r).toMatchObject({ ok: true, slots: 4, system: 183 });
    expect(fd.targetPlanet).toMatchObject({ galaxy: 5, system: 183, position: 16 });
  });

  it('off by default: every ship can go, the origin system', () => {
    const fd = fakeDispatcher();
    const r = prepareExpedition(fd, fleetPage(), { reserve: { ships: {}, resources: { metal: 0, crystal: 0, deuterium: 0 } }, save: null }, { ...DEFAULT_SETTINGS, expeditionShip: 203, expeditionValue: '10m' }, { economySpeed: 1 });
    expect(fd.selected[203]).toBe(100);
    expect(r).toMatchObject({ slots: 0, system: 185 });
  });
});

describe('fleet page without ships', () => {
  it('shows the whole bar, above the «no ships» box, with the skip switch and Salta in a round', async () => {
    const { renderFleetTools } = await import('../src/modules/fleet/index');
    const doc = document.implementation.createHTMLDocument();
    doc.body.innerHTML = '<div id="fleetdispatchcomponent"><div id="fleet1"><div id="warning"><p>Nessuna nave</p></div></div></div>';
    const store = new Store(new MemoryStore(), 'empty');
    const bodies = [
      { planetId: 1, moonId: 11, name: 'Casa', coords: '5:185:8' },
      { planetId: 2, moonId: 12, name: 'Colonia', coords: '5:186:8' },
    ];
    const went: string[] = [];
    const t = (k: string, v?: Record<string, string | number>) => (v ? `${k}:${Object.values(v).join('|')}` : k);
    const href = 'https://x/game/index.php?page=ingame&component=fleetdispatch&cp=12&futmode=expedition&futfirst=1';
    renderFleetTools({ doc, store, bodyId: 12, bodies, t, locale: 'it', href, navigate: (u: string) => went.push(u) });
    // The action bar first, then the rules, both just above the game's «no ships» box.
    const bar = doc.querySelector('#fleet1 > .fut-fbar:not(.fut-freserves)')!;
    expect(bar).not.toBeNull();
    expect(bar.querySelectorAll('.fut-fact[data-mode="transport"], .fut-fact[data-mode="expedition"]')).toHaveLength(2);
    const strip = doc.querySelector('#fleet1 > .fut-freserves')!;
    expect(bar.nextElementSibling).toBe(strip);
    expect(strip.nextElementSibling?.id).toBe('warning');
    const sw = [...strip.querySelectorAll<HTMLButtonElement>('.fut-fchip')].find((b) => b.getAttribute('aria-label') === 'fleet.rule.skipHere')!;
    sw.click();
    expect(store.get<{ skipBodies: number[] }>('fleet.settings', { skipBodies: [] }).skipBodies).toEqual([12]);
    // Redrawn once, not twice; Salta goes round to the first moon.
    expect(doc.querySelectorAll('#fleet1 > .fut-freserves')).toHaveLength(1);
    doc.querySelector<HTMLButtonElement>('.fut-freserves .fut-fgo')!.click();
    expect(went[0]).toContain('cp=11');
  });
});

describe('plain Trasporto: «Tutto», and no bar on page 2', () => {
  it('«Tutto» fills the three fields with everything here', async () => {
    const { renderFleetTools } = await import('../src/modules/fleet/index');
    const doc = fleetPage();
    delete doc.documentElement.dataset.futMissionLink;
    delete doc.documentElement.dataset.futSendPage;
    const store = new Store(new MemoryStore(), 'all');
    (window as unknown as { fleetDispatcher: unknown }).fleetDispatcher = fakeDispatcher();
    const href = 'https://x/game/index.php?page=ingame&component=fleetdispatch&galaxy=4&system=234&position=9&type=1&mission=3';
    renderFleetTools({ doc, store, bodyId: 1, bodies: [{ planetId: 1, moonId: null, name: 'Casa', coords: '5:185:8' }], t: (k: string) => k, locale: 'en', href });
    doc.querySelector<HTMLButtonElement>('.fut-fsend .fut-fall')!.click();
    expect(store.get<typeof DEFAULT_SETTINGS>('fleet.settings', DEFAULT_SETTINGS).sendPick).toEqual({ metal: 150_000, crystal: 50_000, deuterium: 20_000 });
    expect(doc.querySelector<HTMLInputElement>('.fut-fresin.metal input')!.value).toBe('150,000');
  });

  it('page 2 shows no Future bar unless it has a question to ask', async () => {
    const { renderFleetTools } = await import('../src/modules/fleet/index');
    const doc = document.implementation.createHTMLDocument();
    doc.body.innerHTML = '<div id="fleetdispatchcomponent"><div id="fleet2"><div id="buttonz"></div></div></div>';
    renderFleetTools({ doc, store: new Store(new MemoryStore(), 'p2'), bodyId: 1, bodies: [], t: (k: string) => k, locale: 'en', href: 'https://x/game/index.php?page=ingame&component=fleetdispatch' });
    const bar = doc.querySelector<HTMLElement>('#fleet2 .fut-fbar')!;
    expect(bar.hidden).toBe(true);
    expect(bar.querySelector('.fut-fact')).toBeNull();
  });
});

describe('ships reserve in the plain Trasporto / Schiera', () => {
  it('the cargo ships Future adds leave the reserve home', () => {
    const target = { galaxy: 1, system: 2, position: 3, type: 1 };
    const fd = fakeDispatcher();
    // 100 large cargo, 80 kept: 20 can go, for 200k of resources (100 would be needed).
    const r = prepareSend(fd, fleetPage(), DEFAULT_SETTINGS, target, { metal: 150_000, crystal: 50_000, deuterium: null }, 'transport', 203, { '203': 80 });
    expect(fd.selected).toEqual({ 203: 20 });
    expect(r).toMatchObject({ ok: true, ships: 20, missing: 80 });
  });
});

describe("the game's select-all ships", () => {
  const setup = async (href: string) => {
    const { renderFleetTools } = await import('../src/modules/fleet/index');
    // A page of its own: Future keeps its state per page, as each game page is a new document.
    const page = fleetPage();
    const doc = document.implementation.createHTMLDocument();
    doc.head.innerHTML = page.head.innerHTML;
    doc.body.innerHTML = page.body.innerHTML;
    doc.getElementById('fleet1')!.insertAdjacentHTML('beforeend', '<div id="allornone"><a id="sendall"></a></div>');
    // The game's own handler: every field to all the ships there are.
    doc.getElementById('sendall')!.addEventListener('click', () => {
      for (const li of doc.querySelectorAll<HTMLElement>('#technologies li')) li.querySelector('input')!.value = li.querySelector<HTMLElement>('.amount')!.dataset.value!;
    });
    const store = new Store(new MemoryStore(), `all-${href.length}`);
    store.set('fleet.profiles', { 1: { reserve: { ships: { '203': 1000 }, resources: { metal: 0, crystal: 0, deuterium: 0 } } } });
    renderFleetTools({ doc, store, bodyId: 1, bodies: [{ planetId: 1, moonId: null, name: 'Casa', coords: '5:185:8' }], t: (k: string) => k, locale: 'en', href });
    return { doc, store };
  };
  const field = (doc: Document, id: string) => doc.querySelector<HTMLInputElement>(`li[data-technology="${id}"] input`)!.value;

  it('takes the ships reserve back out of the selection', async () => {
    const { doc } = await setup('https://x/game/index.php?page=ingame&component=fleetdispatch');
    doc.getElementById('sendall')!.click();
    await new Promise((r) => setTimeout(r, 5));
    expect(field(doc, '203')).toBe('4000');
    expect(field(doc, '210')).toBe('3');
  });

  it('not during an expedition round', async () => {
    const { doc } = await setup('https://x/game/index.php?page=ingame&component=fleetdispatch&futmode=expedition&futfirst=1');
    doc.getElementById('sendall')!.click();
    await new Promise((r) => setTimeout(r, 5));
    expect(field(doc, '203')).toBe('5000');
  });

  it('not when the settings leave the ships reserve aside for the game buttons', async () => {
    const { doc, store } = await setup('https://x/game/index.php?page=ingame&component=fleetdispatch&game-off');
    store.set('fleet.settings', { gameIgnoreShips: true });
    doc.getElementById('sendall')!.click();
    await new Promise((r) => setTimeout(r, 5));
    expect(field(doc, '203')).toBe('5000');
  });
});

describe("the game's all-resources on page 2", () => {
  it('caps what leaves so the reserve (and the fuel, on deuterium) stays home', async () => {
    const { cappedByReserve } = await import('../src/modules/fleet/index');
    const here = { metal: 150_000, crystal: 50_000, deuterium: 20_000 };
    expect(cappedByReserve(here, here, { metal: 100_000, crystal: 0, deuterium: 5_000 }, 1_000)).toEqual({ metal: 50_000, crystal: 50_000, deuterium: 14_000 });
    // Less loaded than allowed: unchanged; a reserve over the stock: nothing.
    expect(cappedByReserve({ metal: 10_000, crystal: 0, deuterium: 0 }, here, { metal: 100_000, crystal: 0, deuterium: 0 }, 0)).toEqual({ metal: 10_000, crystal: 0, deuterium: 0 });
    expect(cappedByReserve(here, here, { metal: 999_999, crystal: 0, deuterium: 0 }, 0).metal).toBe(0);
  });

  it('after the button, the cargo leaves the resources reserve home; not in an expedition round', async () => {
    const { renderFleetTools } = await import('../src/modules/fleet/index');
    const run = async (href: string, settings: Record<string, unknown> = {}) => {
      const doc = document.implementation.createHTMLDocument();
      doc.body.innerHTML = '<div id="fleetdispatchcomponent"><div id="fleet2"><div id="buttonz"></div><a id="allresources"></a></div></div>';
      const fd = fakeDispatcher();
      (window as unknown as { fleetDispatcher: unknown }).fleetDispatcher = fd;
      doc.getElementById('allresources')!.addEventListener('click', () => {
        fd.cargoMetal = fd.metalOnPlanet;
        fd.cargoCrystal = fd.crystalOnPlanet;
        fd.cargoDeuterium = fd.deuteriumOnPlanet - 1000;
      });
      const store = new Store(new MemoryStore(), `res-${href.length}`);
      store.set('fleet.profiles', { 1: { reserve: { ships: {}, resources: { metal: 100_000, crystal: 0, deuterium: 5_000 } } } });
      store.set('fleet.settings', settings);
      renderFleetTools({ doc, store, bodyId: 1, bodies: [{ planetId: 1, moonId: null, name: 'Casa', coords: '5:185:8' }], t: (k: string) => k, locale: 'en', href });
      // A round's own preparation (futfirst) runs once the page has loaded: the player presses the button after it.
      // Well past its timers: with 5 ms a busy computer ran it after the press.
      await new Promise((r) => setTimeout(r, 100));
      doc.getElementById('allresources')!.click();
      await new Promise((r) => setTimeout(r, 5));
      return [fd.cargoMetal, fd.cargoCrystal, fd.cargoDeuterium];
    };
    expect(await run('https://x/game/index.php?page=ingame&component=fleetdispatch')).toEqual([50_000, 50_000, 14_000]);
    expect(await run('https://x/game/index.php?page=ingame&component=fleetdispatch&futmode=expedition&futfirst=1')).toEqual([150_000, 50_000, 19_000]);
    // The resources reserve left aside for the game buttons: everything stays loaded.
    expect(await run('https://x/game/index.php?page=ingame&component=fleetdispatch&off', { gameIgnoreResources: true })).toEqual([150_000, 50_000, 19_000]);
  });
});

describe('resources reserve in the plain Trasporto', () => {
  it('«Tutto» or a big number: what is above the reserve leaves, the deuterium also keeps the fuel', () => {
    const fd = fakeDispatcher();
    const all = { metal: 150_000, crystal: 50_000, deuterium: 20_000 };
    prepareSend(fd, fleetPage(), DEFAULT_SETTINGS, { galaxy: 1, system: 2, position: 3, type: 1 }, all, 'transport', 203, {}, { metal: 100_000, crystal: 0, deuterium: 5_000 });
    expect([fd.cargoMetal, fd.cargoCrystal, fd.cargoDeuterium]).toEqual([50_000, 50_000, 14_000]);
  });
});

describe('what the reserves keep, and the cargo picked', () => {
  it('page 1: the ships reserve on its ship, the cargo room of the ships typed in', async () => {
    const { renderFleetTools, selectedCargo } = await import('../src/modules/fleet/index');
    const page = fleetPage();
    const doc = document.implementation.createHTMLDocument();
    doc.head.innerHTML = page.head.innerHTML;
    doc.body.innerHTML = page.body.innerHTML;
    (window as unknown as { fleetDispatcher: unknown }).fleetDispatcher = fakeDispatcher();
    const store = new Store(new MemoryStore(), 'keep1');
    store.set('fleet.profiles', { 1: { reserve: { ships: { '203': 1000 }, resources: { metal: 0, crystal: 0, deuterium: 0 } } } });
    renderFleetTools({ doc, store, bodyId: 1, bodies: [{ planetId: 1, moonId: null, name: 'Casa', coords: '5:185:8' }], t: (k: string, v?: Record<string, string | number>) => (v ? `${k}:${Object.values(v).join('|')}` : k), locale: 'en', href: 'https://x/game/index.php?page=ingame&component=fleetdispatch' });
    expect(doc.querySelector('li[data-technology="203"] .fut-fkeep')?.getAttribute('title')).toContain('1,000');
    expect(doc.querySelector('li[data-technology="210"] .fut-fkeep')).toBeNull();
    const input = doc.querySelector<HTMLInputElement>('li[data-technology="203"] input')!;
    input.value = '10';
    expect(selectedCargo(doc, (id) => (id === 203 ? 2000 : 0))).toBe(20_000);
    input.dispatchEvent(new Event('input', { bubbles: true }));
    await new Promise((r) => setTimeout(r, 5));
    expect(doc.querySelector('.fut-fcap')!.textContent).toContain('fleet.cargoPicked');
  });

  it('page 2: the resources reserve next to each field', async () => {
    const { renderFleetTools } = await import('../src/modules/fleet/index');
    const doc = document.implementation.createHTMLDocument();
    // The game's boxes: picture, then the field with its « » buttons under it.
    const box = (k: string) => `<div class="res_wrap"><div class="resourceIcon ${k}"></div><div class="res"><input id="${k}"><a class="min"></a><a class="max"></a></div></div>`;
    doc.body.innerHTML = `<div id="fleetdispatchcomponent"><div id="fleet2"><div id="buttonz"></div><div id="resources">${box('metal')}${box('crystal')}${box('deuterium')}</div></div></div>`;
    const store = new Store(new MemoryStore(), 'keep2');
    store.set('fleet.profiles', { 1: { reserve: { ships: {}, resources: { metal: 300_000_000, crystal: 0, deuterium: 0 } } } });
    renderFleetTools({ doc, store, bodyId: 1, bodies: [], t: (k: string, v?: Record<string, string | number>) => (v ? `${k}:${Object.values(v).join('|')}` : k), locale: 'en', href: 'https://x/game/index.php?page=ingame&component=fleetdispatch' });
    const metal = doc.querySelector('#metal')!.closest('.res_wrap')!;
    const badge = metal.querySelector<HTMLElement>(':scope > .fut-fkeepres')!;
    expect(badge.textContent).toMatch(/^−300/);
    expect(badge.title).toContain('fleet.keepResHint');
    expect(metal.classList.contains('fut-fkeephost')).toBe(true);
    // Not between the field and the game's buttons: those stay where the game puts them.
    expect(doc.querySelector('#metal')!.nextElementSibling?.className).toBe('min');
    expect(doc.querySelector('#crystal')!.closest('.res_wrap')!.querySelector('.fut-fkeepres')).toBeNull();
    expect(doc.querySelector('#crystal')!.closest('.res_wrap')!.classList.contains('fut-fkeephost')).toBe(false);
  });
});


describe('speed question in a fleetsave round', () => {
  it('shows on the bar on the page now, also after a redraw replaced it', async () => {
    const { renderFleetTools } = await import('../src/modules/fleet/index');
    const doc = document.implementation.createHTMLDocument();
    doc.body.innerHTML = '<div id="fleetdispatchcomponent"><div id="fleet2"><div id="speedPercentage"></div><div id="buttonz"></div></div></div>';
    const fd = fakeDispatcher({ speedPercent: 4 });
    (window as unknown as { fleetDispatcher: unknown }).fleetDispatcher = fd;
    const store = new Store(new MemoryStore(), 'ask');
    store.set('fleet.settings', { repeat: true });
    const bodies = [{ planetId: 1, moonId: null, name: 'Casa', coords: '5:185:8' }, { planetId: 2, moonId: null, name: 'Colonia', coords: '5:186:8' }];
    const o = { doc, store, bodyId: 1, bodies, t: (k: string, v?: Record<string, string | number>) => (v ? `${k}:${Object.values(v).join('|')}` : k), locale: 'en', href: 'https://x/game/index.php?page=ingame&component=fleetdispatch&futmode=fleetsave&futfirst=1&futspeed=30' };
    renderFleetTools(o);
    // A redraw (after a setting) builds the page 2 bar again.
    renderFleetTools(o);
    doc.getElementById('speedPercentage')!.click();
    await new Promise((r) => setTimeout(r, 5));
    const bar = doc.querySelector<HTMLElement>('#fleet2 .fut-faskbar')!;
    expect(doc.querySelectorAll('#fleet2 .fut-faskbar')).toHaveLength(1);
    expect(bar.hidden).toBe(false);
    expect(bar.querySelector('.fut-fask-q')?.textContent).toContain('40');
  });
});


describe('speed bar on Firefox for Android', () => {
  it('a touch on the bar gets the finger position the game reads (pageX), other touches are left alone', async () => {
    const { fixSpeedBarTouch } = await import('../src/modules/fleet/index');
    const doc = document.implementation.createHTMLDocument();
    doc.body.innerHTML = '<div id="speedPercentage" class="percentageBar"><div class="steps"><div class="step">40</div></div></div><div id="other"></div>';
    fixSpeedBarTouch(doc);
    fixSpeedBarTouch(doc);
    const seen: (number | undefined)[] = [];
    // The game's handler, bound on the bar: it reads event.pageX.
    doc.getElementById('speedPercentage')!.addEventListener('touchend', (e) => seen.push((e as unknown as { pageX?: number }).pageX));
    doc.getElementById('other')!.addEventListener('touchend', (e) => seen.push((e as unknown as { pageX?: number }).pageX));
    const tap = (id: string, x: number) => {
      const e = new Event('touchend', { bubbles: true });
      Object.defineProperty(e, 'changedTouches', { value: [{ pageX: x, pageY: 5 }] });
      doc.querySelector(id)!.dispatchEvent(e);
    };
    tap('#speedPercentage .step', 430);
    tap('#other', 99);
    expect(seen).toEqual([430, undefined]);
  });
});

describe('speed question on a phone', () => {
  it('rides on the touch bar, and Sì answers it there', async () => {
    const { renderFleetTools } = await import('../src/modules/fleet/index');
    const { resetShortcuts, TOUCH_KEY } = await import('../src/modules/shortcuts');
    resetShortcuts();
    const doc = document.implementation.createHTMLDocument();
    doc.body.innerHTML = '<div id="fleetdispatchcomponent"><div id="fleet1" style="display:none"></div><div id="fleet2"><div id="speedPercentage"></div><div id="buttonz"></div><a id="sendFleet"></a></div></div>';
    (window as unknown as { fleetDispatcher: unknown }).fleetDispatcher = fakeDispatcher({ speedPercent: 4 });
    const store = new Store(new MemoryStore(), 'asktouch');
    store.set('fleet.settings', { repeat: true });
    store.set(TOUCH_KEY, 'on');
    const bodies = [{ planetId: 1, moonId: null, name: 'Casa', coords: '5:185:8' }, { planetId: 2, moonId: null, name: 'Colonia', coords: '5:186:8' }];
    renderFleetTools({ doc, store, bodyId: 1, bodies, t: (k: string, v?: Record<string, string | number>) => (v ? `${k}:${Object.values(v).join('|')}` : k), locale: 'en', href: 'https://x/game/index.php?page=ingame&component=fleetdispatch&futmode=fleetsave&futfirst=1&futspeed=30' });
    await Promise.resolve();
    doc.getElementById('speedPercentage')!.click();
    await new Promise((r) => setTimeout(r, 5));
    const note = doc.querySelector<HTMLElement>('#fut-touchbar > .fut-tnote')!;
    expect(note.querySelector('.q')?.textContent).toContain('40');
    // Never the game's own class «note» (#396): its rule puts it position: fixed at 80% of the page, under the bar's keys.
    expect(doc.querySelectorAll('.note')).toHaveLength(0);
    expect(doc.querySelector<HTMLElement>('#fleet2 .fut-faskbar')!.hidden).toBe(true);
    note.querySelector<HTMLButtonElement>('button.yes')!.click();
    expect(note.querySelector('.q')?.textContent).toContain('fleet.speedAsk.done');
  });
});

describe('touch bar Accentra keys', () => {
  it('both Accentra keys say which kind they are under their shared name, each in the colour of its mission', async () => {
    const { registerActions, resetShortcuts, TOUCH_KEY, TOUCH_ID } = await import('../src/modules/shortcuts');
    resetShortcuts();
    document.body.innerHTML = '';
    const store = new Store(new MemoryStore(), 'accentra');
    store.set(TOUCH_KEY, 'on');
    registerActions(document, store, (k) => k, { 'fleet.collect': () => {}, 'fleet.collectDeploy': () => {} });
    await Promise.resolve();
    const keys = [...document.getElementById(TOUCH_ID)!.querySelectorAll<HTMLElement>('.keys button')];
    expect(keys.map((b) => [b.querySelector('.tn')?.textContent, b.querySelector('.ts')?.textContent, b.dataset.tone])).toEqual([
      ['fleet.btn.touchCollect', 'fleet.btn.touchSubTransport', 'transport'],
      ['fleet.btn.touchDeploy', 'fleet.btn.touchSubDeploy', 'deploy'],
    ]);
  });
});

describe('rules of every planet and moon (settings window)', () => {
  it('lists every body with what each rule keeps, opens one, saves a change as soon as the field is left', async () => {
    const { bodyRulesPanel } = await import('../src/modules/fleet/index');
    const doc = document.implementation.createHTMLDocument();
    const store = new Store(new MemoryStore(), 'rules-list');
    store.set('fleet.profiles', { '1': { reserve: reserve({ '203': 10 }), save: { galaxy: 5, system: 185, position: 16, type: 1, mission: 6, speed: 30 } } });
    const bodies = [{ planetId: 1, moonId: 11, name: 'Casa', coords: '5:185:8' }, { planetId: 2, moonId: null, name: 'Colonia', coords: '5:186:8' }];
    let changed = 0;
    const panel = doc.body.appendChild(bodyRulesPanel({ doc, store, t: (k: string) => k, locale: 'it', bodies, onChange: () => changed++ }));
    let rows = [...panel.querySelectorAll<HTMLButtonElement>('button.fut-fbrow')];
    // Planets first (as the Dashboard: planets or moons, one at a time); the gate column only for moons.
    expect(rows.map((r) => r.querySelector('.nm b')?.textContent)).toEqual(['Casa', 'Colonia']);
    // Ships and resources (the fleetsave has its own tab).
    expect(rows[0]!.querySelectorAll('.set').length).toBe(1);
    expect(rows[0]!.children.length).toBe(3);
    expect([...rows[1]!.querySelectorAll('.unset')].length).toBe(2);
    expect([...panel.querySelectorAll('.fut-fbrow.head span')].map((c) => c.textContent)).toEqual(['', 'fleet.rule.ships', 'fleet.rule.resources']);
    const scopes = [...panel.querySelectorAll<HTMLButtonElement>('.fut-fscope .seg')];
    expect(scopes.map((b) => b.textContent)).toEqual(['dash.planets2', 'dash.moons1']);
    scopes[1]!.click();
    rows = [...panel.querySelectorAll<HTMLButtonElement>('button.fut-fbrow')];
    expect(rows.map((r) => r.querySelector('.nm b')?.textContent)).toEqual(['Casa ☾']);
    expect(rows[0]!.children.length).toBe(4);
    (panel.querySelectorAll<HTMLButtonElement>('.fut-fscope .seg')[0]!).click();
    rows = [...panel.querySelectorAll<HTMLButtonElement>('button.fut-fbrow')];
    // Off the fleet page: every ship type still listed.
    rows[1]!.click();
    const inputs = [...panel.querySelectorAll<HTMLInputElement>('.fut-ffield input')];
    expect(inputs.length).toBeGreaterThan(15);
    inputs[0]!.value = '7';
    inputs[0]!.dispatchEvent(new Event('change', { bubbles: true }));
    expect(Object.values(store.get<Record<string, FleetProfile>>('fleet.profiles', {})['2']!.reserve.ships)).toEqual([7]);
    expect(changed).toBe(1);
    expect(panel.querySelector('.fut-fsaved')?.textContent).toBe('fleet.saved');
    (panel.querySelector('.fut-fback') as HTMLButtonElement).click();
    expect(panel.querySelectorAll('button.fut-fbrow')[1]!.querySelector('.set')).not.toBeNull();
    // The reserves editor has no fleetsave box.
    rows = [...panel.querySelectorAll<HTMLButtonElement>('button.fut-fbrow')];
    rows[0]!.click();
    expect([...panel.querySelectorAll<HTMLElement>('details.fut-freserve')].map((d) => d.dataset.section)).toEqual(['ships', 'resources']);
  });

  it('the Fleetsave tab lists each body\'s target and what it leaves; each tab saves only its own rules', async () => {
    const { bodyRulesPanel } = await import('../src/modules/fleet/index');
    const doc = document.implementation.createHTMLDocument();
    const store = new Store(new MemoryStore(), 'save-list');
    const save = { galaxy: null, system: null, position: 16, type: 3 as const, mission: 6, speed: 30 };
    store.set('fleet.profiles', {
      '1': { reserve: reserve({ '203': 10 }), save, saveReserve: reserve({ '210': 5 }, { metal: 0, crystal: 0, deuterium: 2000 }) },
      '11': { reserve: reserve({}), save: null, saveReserve: reserve({ '210': 3 }) },
    });
    const bodies = [{ planetId: 1, moonId: 11, name: 'Casa', coords: '5:185:8' }, { planetId: 2, moonId: null, name: 'Colonia', coords: '5:186:8' }];
    const saves = doc.body.appendChild(bodyRulesPanel({ doc, store, t: (k: string) => k, locale: 'it', bodies, kind: 'fleetsave' }));
    // No reserve switches here: only the list of bodies.
    expect(saves.querySelector('.fut-fmaster')).toBeNull();
    expect(saves.querySelector('.fut-fbodies.saves')).not.toBeNull();
    expect([...saves.querySelectorAll('.fut-fbrow.head span')].map((c) => c.textContent)).toEqual(['', 'fleet.save.target', 'fleet.mission', 'fleet.speed', 'fleet.rule.ships', 'fleet.rule.resources']);
    const rows = [...saves.querySelectorAll<HTMLButtonElement>('button.fut-fbrow')];
    // The body's own galaxy and system when left empty; a moon target marked.
    expect([...rows[0]!.querySelectorAll('.set')].map((c) => c.textContent)).toEqual(['5:185:16 ☾', 'mission.6', '30%', '5', '2,0k']);
    // Nothing set: one «da impostare» across the row.
    expect([...rows[1]!.querySelectorAll('.unset')].map((c) => [c.textContent, c.className])).toEqual([['fleet.rule.unset', 'unset all']]);
    // The moon keeps ships for the fleetsave but has no target yet: «da impostare», then a dash where nothing is set.
    (saves.querySelectorAll<HTMLButtonElement>('.fut-fscope .seg')[1]!).click();
    const moon = saves.querySelector<HTMLButtonElement>('button.fut-fbrow')!;
    expect([...moon.children].slice(1).map((c) => c.textContent)).toEqual(['fleet.rule.unset', '—', '—', '3', '—']);
    (saves.querySelectorAll<HTMLButtonElement>('.fut-fscope .seg')[0]!).click();
    // A body opened: only the fleetsave box, open, with its own title.
    saves.querySelector<HTMLButtonElement>('button.fut-fbrow')!.click();
    expect(saves.querySelector('h4')!.textContent).toBe('fleet.saveTitlePlanet');
    const boxes = [...saves.querySelectorAll<HTMLDetailsElement>('details.fut-freserve')];
    expect(boxes.map((d) => [d.dataset.section, d.open])).toEqual([['fleetsave', true]]);

    // Both tabs open on the same body, as in one opening of the settings window.
    const reserves = doc.body.appendChild(bodyRulesPanel({ doc, store, t: (k: string) => k, locale: 'it', bodies, bodyId: 1 }));
    const saveIn = [...saves.querySelectorAll<HTMLInputElement>('.fut-fgrid.wide input')];
    const resIn = [...reserves.querySelectorAll<HTMLInputElement>('.fut-ffield input')];
    // A reserve changed: the fleetsave stays.
    resIn[0]!.value = '7';
    resIn[0]!.dispatchEvent(new Event('change', { bubbles: true }));
    let p = store.get<Record<string, FleetProfile>>('fleet.profiles', {})['1']!;
    expect(Object.values(p.reserve.ships)).toContain(7);
    expect(p.save).toEqual(save);
    expect(p.saveReserve!.resources.deuterium).toBe(2000);
    // The fleetsave changed: the reserve just typed stays.
    saveIn[2]!.value = '15';
    saveIn[2]!.dispatchEvent(new Event('change', { bubbles: true }));
    p = store.get<Record<string, FleetProfile>>('fleet.profiles', {})['1']!;
    expect(p.save!.position).toBe(15);
    expect(Object.values(p.reserve.ships)).toContain(7);
  });

  it('the fleetsave asks the mission first, then what that mission needs: type, hours, an own body, a system ±N', async () => {
    const { bodyRulesPanel } = await import('../src/modules/fleet/index');
    const doc = document.implementation.createHTMLDocument();
    const store = new Store(new MemoryStore(), 'save-form');
    // A body saved with a mission no longer offered keeps it.
    store.set('fleet.profiles', { '1': { reserve: reserve({}), save: { galaxy: null, system: null, position: 16, type: 1, mission: 3, speed: 30 } } });
    const bodies = [{ planetId: 1, moonId: 11, name: 'Casa', coords: '5:185:8' }, { planetId: 2, moonId: null, name: 'Colonia', coords: '5:186:9' }];
    const panel = doc.body.appendChild(bodyRulesPanel({ doc, store, t: (k: string) => k, locale: 'it', bodies, bodyId: 1, kind: 'fleetsave' }));
    const saved = () => store.get<Record<string, FleetProfile>>('fleet.profiles', {})['1']!.save!;
    const fields = [...panel.querySelectorAll<HTMLLabelElement>('.fut-fgrid.wide > .fut-ffield')];
    expect(fields[0]!.querySelector('span')!.textContent).toBe('fleet.mission');
    const [mission, type, hold, speed] = [...panel.querySelectorAll<HTMLSelectElement>('.fut-fgrid.wide select')];
    // No espionage, and no Travel where the game has not shown it.
    expect([...mission!.options].map((x) => x.value)).toEqual(['8', '7', '5', '4', '3']);
    expect(mission!.value).toBe('3');
    expect(speed!.value).toBe('30');
    const pick = panel.querySelector<HTMLElement>('.fut-fpickto')!;
    expect(hold!.closest('label')!.hidden).toBe(true);
    expect(pick.hidden).toBe(true);
    // Raccolta: the debris field.
    mission!.value = '8';
    mission!.dispatchEvent(new Event('change', { bubbles: true }));
    expect(type!.value).toBe('2');
    expect(saved()).toMatchObject({ mission: 8, type: 2 });
    expect(saved().hold).toBeUndefined();
    // Stazionamento: a moon, and its hours (0 is not stored).
    mission!.value = '5';
    mission!.dispatchEvent(new Event('change', { bubbles: true }));
    expect(type!.value).toBe('3');
    expect(hold!.closest('label')!.hidden).toBe(false);
    expect(hold!.value).toBe('0');
    expect(saved().hold).toBeUndefined();
    hold!.value = '2';
    hold!.dispatchEvent(new Event('change', { bubbles: true }));
    expect(saved()).toMatchObject({ mission: 5, type: 3, hold: 2 });
    // Colonizzazione: a planet; the hours go away with the mission.
    mission!.value = '7';
    mission!.dispatchEvent(new Event('change', { bubbles: true }));
    expect(type!.value).toBe('1');
    expect(saved().hold).toBeUndefined();
    // System «+1»: one system on from each body; a system that does not read keeps the saved one and is marked.
    const sys = [...panel.querySelectorAll<HTMLInputElement>('.fut-fgrid.wide input')][1]!;
    expect(sys.inputMode).toBe('text');
    sys.value = '+1';
    sys.dispatchEvent(new Event('change', { bubbles: true }));
    expect(saved()).toMatchObject({ system: null, systemDelta: 1 });
    sys.value = '1a';
    sys.dispatchEvent(new Event('input'));
    sys.dispatchEvent(new Event('change', { bubbles: true }));
    expect(sys.hasAttribute('aria-invalid')).toBe(true);
    expect(saved()).toMatchObject({ system: null, systemDelta: 1 });
    sys.value = '+1';
    sys.dispatchEvent(new Event('input'));
    expect(sys.hasAttribute('aria-invalid')).toBe(false);
    // The list shows where it goes from each body.
    (panel.querySelector('.fut-fback') as HTMLButtonElement).click();
    expect(panel.querySelector('button.fut-fbrow .set')!.textContent).toBe('5:186:16');
    // Schieramento: an own body picked fills the target; the body edited is not offered.
    panel.querySelector<HTMLButtonElement>('button.fut-fbrow')!.click();
    const m2 = panel.querySelector<HTMLSelectElement>('.fut-fgrid.wide select')!;
    m2.value = '4';
    m2.dispatchEvent(new Event('change', { bubbles: true }));
    const picker = panel.querySelector<HTMLElement>('.fut-fpickto')!;
    expect(picker.hidden).toBe(false);
    picker.querySelector<HTMLButtonElement>('button')!.click();
    const rows = [...picker.querySelectorAll<HTMLButtonElement>('.bmenu button')];
    expect(rows.length).toBeGreaterThan(0);
    expect(rows.filter((b) => !b.disabled).length).toBe(2);
    rows.find((b) => !b.disabled && b.textContent!.includes('Colonia'))!.click();
    expect(saved()).toMatchObject({ mission: 4, galaxy: 5, system: 186, position: 9, type: 1 });
    expect(saved().systemDelta).toBeUndefined();
  });

  it('where the game has Travel the fleetsave offers it first, and one saved with espionage opens as Travel to position 16', async () => {
    const { bodyRulesPanel } = await import('../src/modules/fleet/index');
    const doc = document.implementation.createHTMLDocument();
    const store = new Store(new MemoryStore(), 'save-travel');
    store.set(TRAVEL_KEY, true);
    store.set('fleet.profiles', { '1': { reserve: reserve({}), save: { galaxy: null, system: null, position: 15, type: 3, mission: 6, speed: 30 } } });
    const bodies = [{ planetId: 1, moonId: null, name: 'Casa', coords: '5:185:8' }];
    const panel = doc.body.appendChild(bodyRulesPanel({ doc, store, t: (k: string) => k, locale: 'it', bodies, bodyId: 1, kind: 'fleetsave' }));
    const [mission, type] = [...panel.querySelectorAll<HTMLSelectElement>('.fut-fgrid.wide select')];
    const pos = [...panel.querySelectorAll<HTMLInputElement>('.fut-fgrid.wide input')][2]!;
    expect([...mission!.options].map((x) => x.value)).toEqual(['16', '8', '7', '5', '4']);
    expect([mission!.value, pos.value, type!.value]).toEqual(['16', '16', '1']);
    // Picking Travel puts the position back to 16.
    mission!.value = '7';
    mission!.dispatchEvent(new Event('change', { bubbles: true }));
    pos.value = '9';
    pos.dispatchEvent(new Event('change', { bubbles: true }));
    mission!.value = '16';
    mission!.dispatchEvent(new Event('change', { bubbles: true }));
    expect(store.get<Record<string, FleetProfile>>('fleet.profiles', {})['1']!.save).toMatchObject({ mission: 16, position: 16, type: 1 });
  });
});

describe('touch bar settings key', () => {
  it('opens Future settings from any page but the fleet page, at the right end of the bar', async () => {
    const { registerActions, resetShortcuts, setTouchSettings, TOUCH_KEY, TOUCH_ID } = await import('../src/modules/shortcuts');
    resetShortcuts();
    document.body.innerHTML = '';
    const store = new Store(new MemoryStore(), 'gear');
    store.set(TOUCH_KEY, 'on');
    let opened = 0;
    registerActions(document, store, (k) => k, { 'targets.next': () => {} });
    setTouchSettings(document, () => opened++);
    await Promise.resolve();
    const bar = document.getElementById(TOUCH_ID)!;
    const gear = bar.querySelector<HTMLButtonElement>(':scope > .gear')!;
    expect(gear.getAttribute('aria-label')).toBe('toolbar.settings');
    expect(bar.lastElementChild).toBe(gear);
    gear.click();
    expect(opened).toBe(1);
    // The fleet page keeps its Avanti / Invia there instead.
    document.body.innerHTML = '<div id="fleetdispatchcomponent"><div id="fleet1"></div><a id="continueToFleet2"></a></div>';
    registerActions(document, store, (k) => k, { 'fleet.fleetsave': () => {} });
    await Promise.resolve();
    expect(document.querySelector(`#${TOUCH_ID} > .gear`)).toBeNull();
    setTouchSettings(document, null);
  });
});

describe('cargo mix in Trasporto / Schiera', () => {
  const stock = [
    { id: 203, available: 10, capacity: 25_000 },
    { id: 219, available: 4, capacity: 10_000 },
    { id: 202, available: 100, capacity: 5_000 },
  ];

  it('fills kind after kind in the order lit, with the hand-picked minimum, and says what is missing', () => {
    expect(cargoMix(300_000, [203, 219, 202], stock)).toEqual({ ships: { 203: 10, 219: 4, 202: 2 }, missing: 0 });
    expect(cargoMix(30_000, [219, 203], stock)).toEqual({ ships: { 219: 3 }, missing: 0 });
    // Never fewer than picked by hand: 6 large cargo, though 2 would do.
    expect(cargoMix(40_000, [203], stock, { 203: 6 })).toEqual({ ships: { 203: 6 }, missing: 0 });
    // Not enough: the ships of the last kind still needed.
    expect(cargoMix(400_000, [203, 219], stock)).toEqual({ ships: { 203: 10, 219: 4 }, missing: 11 });
    expect(cargoMix(0, [203], stock)).toEqual({ ships: {}, missing: 0 });
    expect(cargoMix(10_000, [], stock)).toEqual({ ships: {}, missing: 0 });
  });

  it('prepareSend mixes the tiles and keeps the ships picked by hand across tiles', () => {
    const target = { galaxy: 1, system: 2, position: 3, type: 1 };
    const pick = { metal: 150_000, crystal: 50_000, deuterium: null };
    const fd = fakeDispatcher({ shipsToSend: [{ id: 210, number: 3 }] });
    // Small cargo first (all 50 = 25k), large cargo for the rest (175k = 88).
    const r = prepareSend(fd, fleetPage(), DEFAULT_SETTINGS, target, pick, 'transport', [202, 203]);
    expect(fd.selected).toEqual({ 210: 3, 202: 50, 203: 88 });
    expect(r).toMatchObject({ ok: true, ships: 141, missing: 0 });
    // The next tile starts again from the probes picked by hand, not from what the last one selected.
    prepareSend(fd, fleetPage(), DEFAULT_SETTINGS, target, pick, 'transport', [203]);
    expect(fd.selected).toEqual({ 210: 3, 203: 100 });
  });
});

describe('cargo tiles, default mission and the planet list as destination', () => {
  const bodies = [
    { planetId: 1, moonId: 11, name: 'Casa', coords: '5:185:8' },
    { planetId: 2, moonId: 12, name: 'Colonia', coords: '5:186:8' },
  ];
  const page = () => {
    const doc = fleetPage();
    doc.body.insertAdjacentHTML('beforeend', `<div id="planetbarcomponent"><div id="planetList">
      <div class="smallplanet"><a class="planetlink active" href="?page=ingame&cp=1">Casa</a><a class="moonlink" href="?page=ingame&cp=11">L</a></div>
      <div class="smallplanet"><a class="planetlink" href="?page=ingame&cp=2">Colonia</a><a class="moonlink" href="?page=ingame&cp=12">L</a></div>
    </div></div>`);
    doc.getElementById('fleet2')!.insertAdjacentHTML('beforeend', '<select id="slbox"><option value="-">-</option><option value="5#186#8#1#Colonia">Colonia</option><option value="5#186#8#3#Luna">Luna</option></select>');
    return doc;
  };
  const tick = () => new Promise((r) => setTimeout(r, 0));
  /** Clicks a planet-list link; true when Future took the click (the planet did not open). */
  const clickBody = (doc: Document, id: number, init: MouseEventInit = {}) => {
    const link = [...doc.querySelectorAll<HTMLAnchorElement>('#planetList a')].find((a) => a.getAttribute('href')!.endsWith(`cp=${id}`))!;
    // The game's own handler, reached only when Future let the click through (it stops a click it takes).
    let reached = false;
    const game = (e: Event) => {
      reached = true;
      e.preventDefault();
    };
    doc.addEventListener('click', game);
    const open = link.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, ...init }));
    doc.removeEventListener('click', game);
    return !reached && !open;
  };
  const win = window as unknown as { fleetDispatcher?: unknown };
  const href = 'https://x/game/index.php?page=ingame&component=fleetdispatch';

  it('lights the cargo tiles in order: a mix, re-prepared on each click; the last put out clears them', async () => {
    const { renderFleetTools } = await import('../src/modules/fleet/index');
    const doc = page();
    const fd = fakeDispatcher();
    win.fleetDispatcher = fd;
    const store = new Store(new MemoryStore(), 'mix');
    renderFleetTools({ doc, store, bodyId: 1, bodies, t: (k: string) => k, locale: 'it', href });
    doc.querySelector<HTMLButtonElement>('.fut-fact[aria-label="fleet.btn.transport"]')!.click();
    doc.querySelector<HTMLButtonElement>('.fut-fall')!.click();
    const tileOf = (id: number) => doc.querySelector<HTMLButtonElement>(`.fut-fcl[data-ship="${id}"]`)!;
    tileOf(202).click();
    tileOf(203).click();
    await tick();
    expect(store.get<typeof DEFAULT_SETTINGS>('fleet.settings', DEFAULT_SETTINGS).sendShips).toEqual([202, 203]);
    expect([tileOf(202).querySelector('.ord')?.textContent, tileOf(203).querySelector('.ord')?.textContent]).toEqual(['1', '2']);
    expect(tileOf(203).getAttribute('aria-pressed')).toBe('true');
    // 150k + 50k + deuterium 20k (less the fuel): small cargo first, large for the rest.
    expect(fd.selected[202]).toBe(50);
    expect(fd.selected[203]).toBeGreaterThan(80);
    expect(fd.mission).toBe(3);
    tileOf(202).click();
    tileOf(203).click();
    await tick();
    expect(fd.selected).toEqual({});
    expect(doc.querySelectorAll('.fut-fcl .ord')).toHaveLength(0);
    delete win.fleetDispatcher;
  });

  it('the espionage probe is a cargo tile only where probes have a hold (issue 360)', async () => {
    const { renderFleetTools } = await import('../src/modules/fleet/index');
    const shown = (doc: Document) => [...doc.querySelectorAll<HTMLElement>('.fut-fcl')].filter((b) => !b.hidden).map((b) => b.dataset.ship);
    // Probes that carry nothing (the default dispatcher: capacity 0): no tile.
    const plain = page();
    win.fleetDispatcher = fakeDispatcher();
    renderFleetTools({ doc: plain, store: new Store(new MemoryStore(), 'noprobe'), bodyId: 1, bodies, t: (k: string) => k, locale: 'it', href });
    plain.querySelector<HTMLButtonElement>('.fut-fact[aria-label="fleet.btn.transport"]')!.click();
    await tick();
    expect(shown(plain)).toEqual(['202', '203', '219', '209']);
    // Probes with a hold: the fifth tile, last, and lit it prepares the fleet with as many probes as it takes.
    const doc = page();
    const fd = fakeDispatcher({
      metalOnPlanet: 1_000,
      crystalOnPlanet: 0,
      deuteriumOnPlanet: 0,
      fleetHelper: { shipsData: { 203: { cargoCapacity: 2_000 }, 202: { cargoCapacity: 500 }, 210: { cargoCapacity: 250 } } },
      shipsOnPlanet: [{ id: 210, number: 10 }],
    } as Partial<FleetDispatcher>);
    win.fleetDispatcher = fd;
    const store = new Store(new MemoryStore(), 'probe');
    renderFleetTools({ doc, store, bodyId: 1, bodies, t: (k: string) => k, locale: 'it', href });
    doc.querySelector<HTMLButtonElement>('.fut-fact[aria-label="fleet.btn.transport"]')!.click();
    doc.querySelector<HTMLButtonElement>('.fut-fall')!.click();
    await tick();
    expect(shown(doc)).toEqual(['202', '203', '219', '209', '210']);
    const probe = doc.querySelector<HTMLButtonElement>('.fut-fcl[data-ship="210"]')!;
    expect(probe.querySelector('b')?.textContent).toBe('fleet.send.probe');
    // 1.000 metal at 250 a probe.
    expect(probe.querySelector('.n')?.textContent).toBe('×4');
    probe.click();
    await tick();
    expect(store.get<typeof DEFAULT_SETTINGS>('fleet.settings', DEFAULT_SETTINGS).sendShips).toEqual([210]);
    expect(fd.selected).toEqual({ 210: 4 });
    expect(fd.mission).toBe(3);
    delete win.fleetDispatcher;
  });

  it('a cargo ship missing here shows in red how many it would take', async () => {
    const { renderFleetTools } = await import('../src/modules/fleet/index');
    const doc = page();
    const fd = fakeDispatcher({ fleetHelper: { shipsData: { 203: { cargoCapacity: 2_000 }, 202: { cargoCapacity: 500 }, 219: { cargoCapacity: 10_000 } } } } as Partial<FleetDispatcher>);
    win.fleetDispatcher = fd;
    renderFleetTools({ doc, store: new Store(new MemoryStore(), 'none'), bodyId: 1, bodies, t: (k: string) => k, locale: 'it', href });
    doc.querySelector<HTMLButtonElement>('.fut-fact[aria-label="fleet.btn.transport"]')!.click();
    doc.querySelector<HTMLButtonElement>('.fut-fall')!.click();
    await tick();
    const tile = doc.querySelector<HTMLElement>('.fut-fcl[data-ship="219"]')!;
    // 150k + 50k + 20k at 10k a ship, and none here.
    expect(tile.classList.contains('none')).toBe(true);
    expect(tile.querySelector('.n')?.textContent).toBe('×22');
    expect(tile.querySelector('.n')?.getAttribute('title')).toBe('fleet.send.cargoNone');
    // Here but not enough (50 small cargo for 440): the whole count it would take, in red, with how many there are.
    const small = doc.querySelector<HTMLElement>('.fut-fcl[data-ship="202"]')!;
    expect(small.classList.contains('short')).toBe(true);
    expect(small.querySelector('.n')?.textContent).toBe('×440');
    expect(small.querySelector('.n')?.getAttribute('title')).toBe('fleet.send.cargoShort');
    // 100 large cargo here for 110: short as well, the whole count.
    const large = doc.querySelector<HTMLElement>('.fut-fcl[data-ship="203"]')!;
    expect(large.querySelector('.n')?.textContent).toBe('×110');
    delete win.fleetDispatcher;
  });

  it('a big cargo count goes short on its tile, the exact one in its tooltip', async () => {
    const { renderFleetTools } = await import('../src/modules/fleet/index');
    const doc = page();
    const fd = fakeDispatcher({
      metalOnPlanet: 80_000_000_000,
      fleetHelper: { shipsData: { 203: { cargoCapacity: 25_000 }, 202: { cargoCapacity: 500 }, 219: { cargoCapacity: 10_000 } } },
      shipsOnPlanet: [{ id: 202, number: 200_000_000 }],
    } as Partial<FleetDispatcher>);
    win.fleetDispatcher = fd;
    renderFleetTools({ doc, store: new Store(new MemoryStore(), 'big'), bodyId: 1, bodies, t: (k: string) => k, locale: 'it', href });
    doc.querySelector<HTMLButtonElement>('.fut-fact[aria-label="fleet.btn.transport"]')!.click();
    doc.querySelector<HTMLButtonElement>('.fut-fall')!.click();
    await tick();
    const n = (id: number) => doc.querySelector<HTMLElement>(`.fut-fcl[data-ship="${id}"] .n`)!;
    // Here and enough, more than 100.000 going (160M at 500 each): short, the whole count on hover.
    expect(n(202).textContent).toMatch(/^×[\d,]+M$/);
    expect(n(202).title).toMatch(/^×[\d.]+$/);
    // Not here: short too, the note keeps the exact number.
    expect(n(219).textContent).toMatch(/^×[\d,]+M$/);
    expect(n(219).title).toBe('fleet.send.cargoNone');
    delete win.fleetDispatcher;
  });

  it('ships picked by hand go to the moon with the default mission; a click on another body sets it instead', async () => {
    const { renderFleetTools } = await import('../src/modules/fleet/index');
    const doc = page();
    const fd = fakeDispatcher();
    win.fleetDispatcher = fd;
    const store = new Store(new MemoryStore(), 'def');
    renderFleetTools({ doc, store, bodyId: 1, bodies, t: (k: string) => k, locale: 'it', href });
    // No ships yet: the list opens planets as usual.
    expect(clickBody(doc, 2)).toBe(false);
    expect(doc.getElementById('planetList')!.classList.contains('fut-fpickdest')).toBe(false);
    // The player picks ships on the game's tiles.
    fd.selectShip(203, 10);
    doc.querySelector('#technologies li')!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    await tick();
    expect(fd.targetPlanet).toMatchObject({ galaxy: 5, system: 185, position: 8, type: 3 });
    expect(fd.mission).toBe(3);
    expect(doc.querySelector('#planetList a[href$="cp=11"]')!.classList.contains('fut-fpicked')).toBe(true);
    expect(doc.getElementById('planetList')!.classList.contains('fut-fpickdest')).toBe(true);
    // Another body of the list: the destination, the mission stays; the frame moves.
    expect(clickBody(doc, 2)).toBe(true);
    expect(fd.targetPlanet).toMatchObject({ galaxy: 5, system: 186, position: 8, type: 1 });
    expect(fd.mission).toBe(3);
    expect(doc.querySelector('#planetList a[href$="cp=2"]')!.classList.contains('fut-fpicked')).toBe(true);
    expect(doc.querySelector('#planetList a[href$="cp=11"]')!.classList.contains('fut-fpicked')).toBe(false);
    // Ctrl-click and the body itself open the planet as usual.
    expect(clickBody(doc, 12, { ctrlKey: true })).toBe(false);
    expect(clickBody(doc, 1)).toBe(false);
    // Page 2: the game's own shortcut list takes the body, its change fires as when the player picks it.
    fd.currentPage = 'fleet2';
    let changed = 0;
    doc.getElementById('slbox')!.addEventListener('change', () => (changed += 1));
    expect(clickBody(doc, 12)).toBe(true);
    expect((doc.getElementById('slbox') as HTMLSelectElement).value).toBe('5#186#8#3#Luna');
    expect(changed).toBe(1);
    delete win.fleetDispatcher;
  });

  it('no default mission over a target the page was opened with, or when switched off', async () => {
    const { renderFleetTools } = await import('../src/modules/fleet/index');
    for (const [link, settings] of [[`${href}&galaxy=4&system=2&position=9&mission=1`, {}], [href, { defaultMission: 0 }]] as const) {
      const doc = page();
      const fd = fakeDispatcher();
      win.fleetDispatcher = fd;
      const store = new Store(new MemoryStore(), 'nodef');
      store.set('fleet.settings', settings);
      renderFleetTools({ doc, store, bodyId: 1, bodies, t: (k: string) => k, locale: 'it', href: link });
      fd.selectShip(203, 10);
      doc.querySelector('#technologies li')!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      await tick();
      expect(fd.targetPlanet).toMatchObject({ galaxy: 5, system: 185, position: 8, type: 1 });
      expect(fd.mission).toBe(0);
      // Opened towards a target (an attack from the spy table): the list opens planets as usual.
      // Default mission off: ships picked by hand still take a body of the list as destination.
      expect(clickBody(doc, 2)).toBe(link === href);
    }
    delete win.fleetDispatcher;
  });

  it('Accentra: after C the planet list picks another body for the round, the main moon stays', async () => {
    const { renderFleetTools } = await import('../src/modules/fleet/index');
    const doc = page();
    const fd = fakeDispatcher();
    win.fleetDispatcher = fd;
    const store = new Store(new MemoryStore(), 'acc');
    store.set('fleet.settings', { favTransport: 11, favDeploy: 11 });
    renderFleetTools({ doc, store, bodyId: 1, bodies, t: (k: string) => k, locale: 'it', href });
    // The menu: the two sends and how to pick another body, no list of its own any more.
    doc.querySelector<HTMLButtonElement>('.fut-fsecond .fut-fact.more')!.click();
    const menu = doc.querySelector('.fut-fcollect')!;
    expect(menu.querySelector('.fut-fseg')).toBeNull();
    expect(menu.querySelector('.fut-fmsub')!.textContent).toBe('fleet.collectPick');
    menu.querySelector<HTMLButtonElement>('.fut-fmain')!.click();
    await tick();
    expect(fd.targetPlanet).toMatchObject({ galaxy: 5, system: 185, position: 8, type: 3 });
    expect(doc.getElementById('planetList')!.classList.contains('fut-fpickdest')).toBe(true);
    // Another moon of the list: the same transport, prepared again towards it.
    expect(clickBody(doc, 12)).toBe(true);
    await tick();
    expect(fd.targetPlanet).toMatchObject({ galaxy: 5, system: 186, position: 8, type: 3 });
    expect(fd.mission).toBe(3);
    expect(doc.querySelector('#planetList a[href$="cp=12"]')!.classList.contains('fut-fpicked')).toBe(true);
    expect(store.get<typeof DEFAULT_SETTINGS>('fleet.settings', DEFAULT_SETTINGS).favTransport).toBe(11);
    // On page 2 the list opens planets as usual again (the collection is prepared on page 1).
    fd.currentPage = 'fleet2';
    expect(clickBody(doc, 2)).toBe(false);
    delete win.fleetDispatcher;
  });

  it('never over a fleet a Future action prepared: after Spedizione the list opens planets as usual', async () => {
    const { renderFleetTools } = await import('../src/modules/fleet/index');
    const doc = page();
    const fd = fakeDispatcher();
    win.fleetDispatcher = fd;
    const store = new Store(new MemoryStore(), 'exp');
    renderFleetTools({ doc, store, bodyId: 1, bodies, t: (k: string) => k, locale: 'it', href });
    fd.selectShip(203, 10);
    doc.querySelector('#technologies li')!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    await tick();
    doc.querySelector<HTMLButtonElement>('.fut-fact[aria-label="fleet.btn.expedition"]')!.click();
    await tick();
    expect(clickBody(doc, 2)).toBe(false);
    expect(doc.getElementById('planetList')!.classList.contains('fut-fpickdest')).toBe(false);
    delete win.fleetDispatcher;
  });
});

describe('an expedition short of cargo', () => {
  it('is short below the target, or below the share when the cargo is shared out over the free slots', async () => {
    const { expeditionShort } = await import('../src/modules/fleet/index');
    const fd = fakeDispatcher({ mission: 15 });
    fd.selectShip(203, 10);
    // 10 × 2.000 = 20.000 of 50.000: 15 large cargos missing.
    expect(expeditionShort(fd, DEFAULT_SETTINGS, 50_000)).toEqual({ need: 50_000, room: 20_000, missing: 15, ship: 203 });
    expect(expeditionShort(fd, DEFAULT_SETTINGS, 20_000)).toBeNull();
    // Shared out: 100 large cargos over 4 free slots, 25 each (50.000): the target above it does not count.
    expect(expeditionShort(fd, { ...DEFAULT_SETTINGS, expeditionSplit: true }, 900_000)!.need).toBe(50_000);
    fd.selectShip(203, 25);
    expect(expeditionShort(fd, { ...DEFAULT_SETTINGS, expeditionSplit: true }, 900_000)).toBeNull();
    // Not an expedition: nothing.
    expect(expeditionShort(fakeDispatcher({ mission: 3 }), DEFAULT_SETTINGS, 50_000)).toBeNull();
  });

  it('turns the cargo room red, outlines the cargo picked and says it over the send button; gone for another mission', async () => {
    const { renderFleetTools } = await import('../src/modules/fleet/index');
    const page = fleetPage();
    const doc = document.implementation.createHTMLDocument();
    doc.head.innerHTML = page.head.innerHTML;
    doc.body.innerHTML = page.body.innerHTML;
    doc.querySelector('#fleet2')!.insertAdjacentHTML('beforeend', '<div id="buttonz"><button id="sendFleet"></button></div>');
    const fd = fakeDispatcher({ mission: 15 });
    fd.selectShip(203, 10);
    (window as unknown as { fleetDispatcher: unknown }).fleetDispatcher = fd;
    doc.querySelector<HTMLInputElement>('li[data-technology="203"] input')!.value = '10';
    doc.querySelector<HTMLInputElement>('li[data-technology="210"] input')!.value = '1';
    const store = new Store(new MemoryStore(), 'expshort');
    renderFleetTools({ doc, store, bodyId: 1, bodies: [{ planetId: 1, moonId: null, name: 'Casa', coords: '5:185:8' }], t: (k: string, v?: Record<string, string | number>) => (v ? `${k}:${Object.values(v).join('|')}` : k), locale: 'en', href: 'https://x/game/index.php?page=ingame&component=fleetdispatch' });
    const cap = doc.querySelector('.fut-fcap')!;
    expect(cap.classList.contains('short')).toBe(true);
    expect(cap.textContent).toBe('fleet.cargoShort:20.0k|15.0M');
    expect(doc.querySelector('li[data-technology="203"]')!.classList.contains('fut-fshort')).toBe(true);
    // The probe is not a cargo ship: not outlined.
    expect(doc.querySelector('li[data-technology="210"]')!.classList.contains('fut-fshort')).toBe(false);
    // On the expedition ship, how many are missing, the whole sentence in its tooltip.
    const missing = doc.querySelector<HTMLElement>('li[data-technology="203"] .fut-fmissing')!;
    expect(missing.textContent).toMatch(/^fleet\.missingTile:7[.,]/);
    expect(missing.title).toBe('fleet.expShort:20.0k|15.0M|7,490|Cargo grande');
    expect(doc.querySelectorAll('.fut-fmissing')).toHaveLength(1);
    const warn = doc.querySelector<HTMLElement>('.fut-fexpwarn')!;
    expect(warn.parentElement?.id).toBe('fleet2');
    expect(warn.compareDocumentPosition(doc.querySelector('#buttonz')!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(warn.hidden).toBe(false);
    expect(warn.textContent).toBe('fleet.expShort:20.0k|15.0M|7,490|Cargo grande');
    // Another mission picked on page 2: the warning goes.
    fd.mission = 3;
    doc.querySelector<HTMLElement>('#fleet2 #metal')!.click();
    await new Promise((r) => setTimeout(r, 5));
    expect(warn.hidden).toBe(true);
    expect(cap.classList.contains('short')).toBe(false);
    expect(doc.querySelector('li[data-technology="203"]')!.classList.contains('fut-fshort')).toBe(false);
    expect(doc.querySelector('.fut-fmissing')).toBeNull();
  });
});
