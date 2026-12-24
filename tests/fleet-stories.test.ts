// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MemoryStore, Store } from '../src/core/storage';
import { renderFleetTools } from '../src/modules/fleet';
import { nextInRound } from '../src/modules/fleet/repeat';
import { drawGame, startGame, type World } from './fleet-game';
import { story } from './fleet-stories';

afterEach(() => vi.restoreAllMocks());

const wait = (ms = 30) => new Promise((r) => setTimeout(r, ms));
const click = (sel: string) => document.querySelector<HTMLElement>(sel)!.click();
const type = (sel: string, v: string) => {
  const e = document.querySelector<HTMLInputElement>(sel)!;
  e.value = v;
  e.dispatchEvent(new Event('input', { bubbles: true }));
  e.dispatchEvent(new KeyboardEvent('keyup', { bubbles: true, key: '1' }));
};
const said = () => document.querySelector('.fut-finfo')?.textContent ?? '';

/** A fleet page of the stand-in game, from a planet with a moon; the first check answered unless `late`. */
async function open(o: { settings?: object; profile?: object; last?: object; mode?: string; late?: boolean; world?: Partial<World>; delivery?: object } = {}) {
  document.documentElement.removeAttribute('style');
  for (const k of Object.keys(document.documentElement.dataset)) delete document.documentElement.dataset[k];
  const w: World = {
    bodies: [{ planetId: 1, moonId: 11, name: 'A', coords: '1:50:4' }, { planetId: 2, moonId: 12, name: 'B', coords: '1:57:5' }],
    body: 1, ships: { 202: 100, 203: 900, 204: 40 }, res: [9_000_000, 3_000_000, 2_000_000], slots: [0, 10, 0, 5], ...o.world,
  };
  const store = new Store(new MemoryStore(), 's');
  if (o.settings) store.set('fleet.settings', o.settings);
  if (o.profile) store.set('fleet.profiles', { 1: o.profile });
  if (o.last) store.set('fleet.last', o.last);
  if (o.delivery) store.set('plan.delivery', o.delivery);
  drawGame(document, w);
  const game = startGame(document, w);
  const went: string[] = [];
  const opts = { doc: document, store, bodyId: w.body, bodies: w.bodies, t: (k: string, v?: object) => (v ? `${k} ${JSON.stringify(v)}` : k), locale: 'en', href: `https://s1/game/index.php?page=ingame&component=fleetdispatch${o.mode ?? ''}`, navigate: (u: string) => void went.push(u) };
  renderFleetTools(opts);
  if (!o.late) game.pending.shift()!.answer(true);
  await wait();
  const send = async () => {
    click('#continueToFleet2');
    game.pending.shift()?.answer(true);
    await wait();
    click('#sendFleet');
    game.pending.find((x) => x.kind === 'send')?.answer(true);
    await wait();
    return game.sent.at(-1);
  };
  const cargo = () => [game.fd.cargoMetal, game.fd.cargoCrystal, game.fd.cargoDeuterium];
  return { ...game, store, went, opts, send, cargo };
}
const res = (metal = 0, crystal = 0, deuterium = 0) => ({ metal, crystal, deuterium });

describe('what leaves is what is shown', () => {
  it('Trasporto: another amount with a cargo tile lit prepares the fleet again; emptied, nothing stays ready', async () => {
    const g = await open();
    click('.fut-fact[data-mode="transport"]');
    type('.fut-fresin.metal input', '1000000');
    click('.fut-fcl[data-ship="203"]');
    expect(g.fd.cargoMetal).toBe(1_000_000);
    const few = g.fd.shipsToSend[0]!.number;
    type('.fut-fresin.metal input', '5000000');
    await wait();
    expect(g.fd.cargoMetal).toBe(5_000_000);
    expect(g.fd.shipsToSend[0]!.number).toBeGreaterThan(few);
    click('.fut-fclear');
    await wait();
    expect(g.fd.shipsToSend).toEqual([]);
  });

  it('a click in and out of a ship field keeps the cargo of «Luna»; «0» empties it all', async () => {
    const g = await open();
    click('.fut-fact[data-mode="moon"]');
    const before = g.cargo();
    expect(before[0]).toBe(9_000_000);
    document.querySelector('#technologies li[data-technology="203"] input')!.dispatchEvent(new FocusEvent('focusout', { bubbles: true }));
    expect(g.cargo()).toEqual(before);
    click('#resetall');
    expect([g.fd.shipsToSend, g.cargo(), said()]).toEqual([[], [0, 0, 0], 'fleet.readyHint']);
  });

  it('an action that cannot be prepared does not leave the fleet of the one before', async () => {
    const g = await open({ profile: { reserve: { ships: {}, resources: res(9_000_000, 3_000_000, 2_000_000) }, saveReserve: { ships: {}, resources: res() }, save: { galaxy: null, system: null, position: 16, type: 1, mission: 16, speed: 100 } } });
    click('.fut-fact[data-mode="fleetsave"]');
    expect(g.fd.shipsToSend.length).toBeGreaterThan(0);
    click('.fut-fact[data-mode="moon"]');
    expect(said()).toContain('fleet.err.noResources');
    expect([g.fd.shipsToSend, g.cargo()]).toEqual([[], [0, 0, 0]]);
  });

  it('the open Trasporto panel does not turn an expedition into a transport', async () => {
    const g = await open();
    click('.fut-fact[data-mode="transport"]');
    click('.fut-fact[data-mode="expedition"]');
    expect(g.fd.mission).toBe(15);
    type('.fut-fresin.metal input', '5000');
    renderFleetTools(g.opts);
    await wait();
    expect([g.fd.mission, g.fd.targetPlanet.position]).toEqual([15, 16]);
  });

  it('towards the moon at the same coordinates: the late answer of the first check does not aim back here', async () => {
    const g = await open({ late: true });
    click('.fut-fact[data-mode="moon"]');
    expect(g.fd.targetPlanet.type).toBe(3);
    g.pending.shift()!.answer(true);
    await wait();
    expect([g.fd.targetPlanet.type, g.fd.mission]).toEqual([3, 3]);
    const f = (await g.send())!;
    expect([f.target.type, f.mission, f.cargo[0]]).toEqual([3, 3, 9_000_000]);
  });

  it('«Ultima»: the hours of a Stazionamento and of an expedition are the ones sent', async () => {
    const hold = await open({ last: { ships: { 204: 5 }, target: { galaxy: 1, system: 57, position: 5, type: 1 }, mission: 5, speed: 100, hours: 8 } });
    click('.fut-fact[data-mode="last"]');
    expect((await hold.send())!.hours).toBe(8);
    expect(hold.store.get<{ hours?: number }>('fleet.last', {}).hours).toBe(8);
    const exp = await open({ last: { ships: { 203: 5 }, target: { galaxy: 1, system: 50, position: 16, type: 1 }, mission: 15, speed: 100, hours: 3 } });
    click('.fut-fact[data-mode="last"]');
    expect((await exp.send())!.hours).toBe(3);
  });

  it('another tab does not change the destination of this one', async () => {
    const g = await open();
    click('.fut-fact[data-mode="deploy"]');
    type('.fut-fsend .fut-fin.s', '57');
    type('.fut-fsend .fut-fin.p', '5');
    g.store.set('fleet.settings', { ...g.store.get<object>('fleet.settings', {}), sendMode: 'transport', sendTarget: { galaxy: 3, system: 3, position: 3, type: 1 }, sendShips: [202] });
    type('.fut-fresin.metal input', '70000');
    click('.fut-fcl[data-ship="203"]');
    expect([g.fd.mission, g.fd.targetPlanet.galaxy, g.fd.targetPlanet.system]).toEqual([4, 1, 57]);
  });

  it('a collection to the body the fleet is on is refused', async () => {
    const g = await open({ settings: { favTransport: 1 }, mode: '&futmode=collect&futfirst=2&futdest=1' });
    expect(said()).toBe('fleet.err.sameBody');
    expect(g.fd.shipsToSend).toEqual([]);
  });

  it('the round stops when an expedition was changed by hand into another mission', async () => {
    const g = await open({ settings: { repeat: true } });
    click('.fut-fact[data-mode="expedition"]');
    g.fd.targetPlanet = { galaxy: 1, system: 57, position: 5, type: 1 };
    g.fd.mission = 3;
    expect((await g.send())!.mission).toBe(3);
    expect(g.went).toEqual([]);
  });
});

describe('rounds', () => {
  it('a round whose first body became the destination midway still ends', () => {
    const list = [1, 2, 3, 4].map((planetId) => ({ planetId, moonId: planetId * 10 }));
    for (const first of [1, 2, 3, 4, 99]) for (const dest of [null, 1, 2, 3, 4]) {
      let at: number | null = first === 99 ? 1 : first;
      const seen: number[] = [];
      while (at !== null && seen.length < 9) {
        seen.push(at);
        at = nextInRound({ mode: 'collect', first, dest }, at, list);
      }
      expect(seen.length, `${first} → ${dest}`).toBeLessThanOrEqual(4);
      expect(new Set(seen).size).toBe(seen.length);
    }
  });
});

describe('the reserves stay home', () => {
  const keep = { ships: { 203: 50 }, resources: res(0, 0, 500_000) };
  const home = (g: { sent: { cargo: number[]; fuel: number }[] }) => 2_000_000 - g.sent.at(-1)!.cargo[2]! - g.sent.at(-1)!.fuel;

  it('Trasporto and the plan delivery: a new speed on page 2 keeps the deuterium reserve to the unit', async () => {
    for (const plan of [false, true]) {
      const g = await open({
        profile: { reserve: keep, save: null },
        ...(plan ? { delivery: { target: 2, need: res(1000, 0, 9_000_000) }, mode: '&futmode=plan&futfirst=1&futdest=2' } : {}),
        settings: { transportSpeed: 10 },
      });
      if (!plan) {
        click('.fut-fact[data-mode="transport"]');
        type('.fut-fsend .fut-fin.s', '57');
        type('.fut-fsend .fut-fin.p', '5');
        type('.fut-fresin.deuterium input', '9000000');
        click('.fut-fcl[data-ship="203"]');
      }
      click('#continueToFleet2');
      g.pending.shift()!.answer(true);
      g.setSpeed(10);
      click('#sendFleet');
      g.pending.shift()!.answer(true);
      await wait();
      expect(home(g)).toBe(500_000);
    }
  });

  it('the game’s «all resources», then a new speed', async () => {
    const g = await open({ profile: { reserve: keep, save: null } });
    type('#technologies li[data-technology="203"] input', '700');
    g.fd.targetPlanet = { galaxy: 1, system: 57, position: 5, type: 1 };
    g.fd.mission = 3;
    g.setSpeed(1);
    click('#continueToFleet2');
    g.pending.shift()!.answer(true);
    click('#allresources');
    await wait();
    g.setSpeed(10);
    click('#sendFleet');
    g.pending.shift()!.answer(true);
    await wait();
    expect(home(g)).toBe(500_000);
  });

  it('the cargo tiles count only the ships and the resources above the reserves', async () => {
    const g = await open({ profile: { reserve: { ships: { 203: 890 }, resources: res(8_000_000) }, save: null } });
    click('.fut-fact[data-mode="transport"]');
    type('.fut-fresin.metal input', '9000000');
    await wait();
    // One million above the reserve: 29 ships would do, 10 are above theirs.
    const tile = document.querySelector('.fut-fcl[data-ship="203"]')!;
    expect([tile.querySelector('.n')!.textContent, tile.classList.contains('short')]).toEqual(['×29', true]);
    click('.fut-fcl[data-ship="203"]');
    expect(g.fd.shipsToSend).toEqual([{ id: 203, number: 10 }]);
  });
});

describe('the bar on page 1', () => {
  it('every command is on the page, one press away: actions above the ships, reserves under them', async () => {
    await open({ settings: { repeat: true } });
    const names = (sel: string) => [...document.querySelectorAll(`#fleet1 ${sel} button`)].map((b) => b.getAttribute('aria-label') ?? '');
    const [bar, strip] = [names('.fut-fbar:not(.fut-freserves)'), names('.fut-freserves')];
    for (const name of ['transport', 'deploy', 'expedition', 'fleetsave', 'last', 'collect']) expect(bar.filter((n) => n.startsWith(`fleet.btn.${name}`)), name).toHaveLength(1);
    expect(bar).toContain('fleet.repeatShort');
    expect(bar).toContain('fleet.rule.skipHere');
    expect(strip.map((n) => n.split(':')[0]!.split(' ')[0])).toEqual(['fleet.rule.ships', 'fleet.rule.resources', 'fleet.foodShort', 'fleet.editRules']);
    // Each switch explains itself: its hint is its title.
    for (const b of document.querySelectorAll<HTMLElement>('.fut-fbar .fut-fchip')) expect(b.title).not.toBe('');
  });
});

describe('said, not held back', () => {
  const line = (page: string) => document.querySelector<HTMLElement>(`${page} .fut-ffuel:not([hidden])`)?.textContent ?? '';

  it('the fuel takes from the deuterium reserve: said on both pages, gone when it no longer does', async () => {
    const profile = { reserve: { ships: {}, resources: res(0, 0, 1_999_990) }, save: null };
    const g = await open({ profile });
    click('.fut-fact[data-mode="transport"]');
    type('.fut-fsend .fut-fin.s', '57');
    type('.fut-fsend .fut-fin.p', '5');
    type('.fut-fresin.metal input', '9000000');
    click('.fut-fcl[data-ship="203"]');
    await wait();
    const fuel = g.fd.getConsumption();
    expect(fuel).toBeGreaterThan(10);
    expect(line('#fleet1')).toBe(`fleet.reserveShort ${JSON.stringify({ left: (2_000_000 - fuel).toLocaleString('en'), keep: '1,999,990', fuel: fuel.toLocaleString('en') })}`);
    click('#continueToFleet2');
    g.pending.shift()!.answer(true);
    await wait();
    expect(line('#fleet2')).toContain('fleet.reserveShort');
    // The reserve left aside for this action: nothing to say.
    const free = await open({ profile, settings: { sendIgnoreResources: true } });
    click('.fut-fact[data-mode="transport"]');
    type('.fut-fresin.metal input', '9000000');
    click('.fut-fcl[data-ship="203"]');
    await wait();
    expect(free.fd.shipsToSend.length).toBe(1);
    expect(line('#fleet1')).toBe('');
  });

  it('the last fleet slot taken: the round stops and the next page says why, once', async () => {
    const world = { slots: [9, 10, 0, 5] as [number, number, number, number] };
    const g = await open({ settings: { repeat: true }, world });
    click('.fut-fact[data-mode="expedition"]');
    await g.send();
    expect([g.sent.length, g.went, g.left]).toEqual([1, [], ['game']]);
    await open({ world });
    expect(said()).toMatch(/^fleet\.roundStopped .*"max":10/);
    await open({ world });
    // Another document: told once (the same one here, so only the stored note is checked).
    expect(sessionStorage.getItem('fut-round-stopped')).toBeNull();
    const free = await open({ settings: { repeat: true }, world: { slots: [8, 10, 0, 5] } });
    click('.fut-fact[data-mode="expedition"]');
    await free.send();
    expect(free.went.length).toBe(1);
  });
});

describe('random stories', () => {
  it('150 stories: what leaves is what was shown, the reserves stay home, one click is one action', async () => {
    const broken: string[] = [];
    for (let i = 0; i < 150; i++) for (const f of (await story(i)).faults) broken.push(`#${i} ${f.rule}: ${f.detail}`);
    expect(broken).toEqual([]);
  }, 30_000);
});
