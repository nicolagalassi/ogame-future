/**
 * The readers of src/data on real game pages: OGame 13.2.1 on s808, saved by scripts/dev-fixture.mjs with the
 * player's and every other player's names and ids made up. The hand-written markup of the other tests says what
 * Future expects; these say it reads what the game actually serves.
 *
 * When the game changes a page, save it again and see what fails (`npm run dev`, log in, then):
 *   npm run dev:fixture -- overview overview '#planetList,#resourcesbarcomponent,#overviewcomponent'
 *   npm run dev:fixture -- fleetdispatch fleetdispatch '#planetList,#resourcesbarcomponent,#fleetdispatchcomponent' --wait '#fleet1'
 *   npm run dev:fixture -- supplies supplies '#planetList,#resourcesbarcomponent,#suppliescomponent' --click '#technologies .technology[data-technology="1"] .icon' --wait '#technologydetails'
 *   npm run dev:fixture -- galaxy galaxy '#planetList,#galaxycomponent' --wait '.galaxyRow.ctContentRow .cellPlanet'
 * If Future must read both the old and the new markup, keep the old file under another name with its own test.
 * The numbers below are this account's on the day it was saved: a new copy brings new ones.
 */
import { describe, expect, it } from 'vitest';
import { currentBodyId, currentMaxTemperature, readCurrentEnergy, readCurrentResources, readPlanetList } from '../src/data/planet-list';
import { readScore } from '../src/data/score';
import { readActiveItems } from '../src/data/bonuses';
import { isFleetDispatch, originCoords, readAvailableResources, readShipSlots } from '../src/data/fleet-page';
import { halfSpeedSteps } from '../src/data/fleet-dispatcher';
import { readTechDetails, readTechList } from '../src/data/tech-details';
import { readGalaxy } from '../src/data/galaxy';

declare global {
  interface ImportMeta { glob(pattern: string, options: { query: '?raw'; import: 'default'; eager: true }): Record<string, string> }
}
/** The saved pages, read by Vite at test time. */
const PAGES = import.meta.glob('./fixtures/pages/*.html', { query: '?raw', import: 'default', eager: true });
const page = (name: string) => new DOMParser().parseFromString(PAGES[`./fixtures/pages/${name}.html`]!, 'text/html');

describe('real pages, OGame 13.2.1', () => {
  it('every page: the planet list, the body on screen and its resource bar', () => {
    const doc = page('overview');
    const list = readPlanetList(doc);
    expect(list).toHaveLength(15);
    expect(list.every((p) => p.moonId !== null && /^\d:\d+:\d+$/.test(p.coords))).toBe(true);
    const current = list.find((p) => p.current === 'planet');
    expect(current).toMatchObject({ planetId: 33892338, coords: '1:473:7', name: 'Colony 3' });
    expect(currentBodyId(doc)).toBe(33892338);
    expect(currentMaxTemperature(doc)).toBe(67);
    expect(readCurrentResources(doc)).toEqual({ metal: 107928573, crystal: 15238950, deuterium: 9820000 });
    expect(readCurrentEnergy(doc)).toBe(39993);
  });

  it('overview: points and rank, and the active items on the buff bar', () => {
    const doc = page('overview');
    expect(readScore(doc, 0)).toEqual({ points: 2063521041, rank: 1108, of: 2543, at: 0 });
    const items = readActiveItems(doc, 0)!;
    expect(items.uuids).toHaveLength(10);
    expect(items.uuids).toContain('fd7d35e73d0e09e83e30812b738ef966ea9ef790');
  });

  it('fleet page 1: the ships, the origin and what can be loaded', () => {
    const doc = page('fleetdispatch');
    expect(isFleetDispatch(doc)).toBe(true);
    const slots = readShipSlots(doc);
    expect(slots).toHaveLength(15);
    expect(slots[0]).toMatchObject({ id: '204', name: 'Light Fighter', available: 180 });
    expect(slots.every((s) => s.input instanceof HTMLInputElement)).toBe(true);
    expect(originCoords(doc)).toEqual({ galaxy: 1, system: 473, position: 7 });
    expect(readAvailableResources(doc)).toEqual({ metal: 107930071, crystal: 15239168, deuterium: 9820000 });
    // Without the game's fleetDispatcher (not in a saved page) the class decides: this account is a General.
    expect(halfSpeedSteps(doc, null)).toBe(true);
  });

  it('supplies: the buildings with their levels, and the open metal mine with its cost', () => {
    const doc = page('supplies');
    const list = readTechList(doc);
    expect(list).toHaveLength(8);
    expect(list.slice(0, 3)).toEqual([
      { id: 1, name: 'Metal Mine', built: 45, level: 45 },
      { id: 2, name: 'Crystal Mine', built: 34, level: 34 },
      { id: 3, name: 'Deuterium Synthesizer', built: 37, level: 37 },
    ]);
    expect(readTechDetails(doc)).toMatchObject({ id: 1, name: 'Metal Mine', panelLevel: 46, shown: { metal: 5037997038, crystal: 1259499259 }, energyNeed: 4082, durationMs: 52093000 });
  });

  it('galaxy: every position, other players with status, rank, alliance and debris, the player\'s own row', () => {
    const system = readGalaxy(page('galaxy'))!;
    expect(system).toMatchObject({ galaxy: 1, system: 473, deepDebris: null });
    expect(system.rows.map((r) => r.position)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15]);
    const at = (p: number) => system.rows.find((r) => r.position === p)!;
    expect(at(4)).toMatchObject({ planetId: 33934630, moonId: 33934638, playerId: 200046, playerName: 'Player83', statuses: ['vacation'], rank: 266, debris: { metal: 0, crystal: 500, deuterium: 0 } });
    expect(at(8)).toMatchObject({ playerName: 'Player89', alliance: 'AL140', rank: 982 });
    expect(at(11).statuses).toEqual(['honorableTarget']);
    expect(at(14)).toMatchObject({ statuses: ['vacation', 'longinactive'], debris: { metal: 206000, crystal: 96500, deuterium: 35000 } });
    // An empty position can still hold debris.
    expect(at(13)).toMatchObject({ planetId: null, debris: { metal: 240000, crystal: 320000, deuterium: 120000 } });
    // The player's own row has no `.playerName` (the game writes the name in `.ownPlayerRow`): no name or id,
    // only the status and Future's own planet id, which is how Future knows it.
    expect(at(7)).toMatchObject({ planetId: 33892338, playerId: null, playerName: '', statuses: ['active'], activity: { planet: '*', moon: null } });
  });
});
