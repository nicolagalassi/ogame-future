// @vitest-environment jsdom
/**
 * Moving fast in the galaxy (issues #449, #450, #451). A stand-in for the game's own loader, as read in its
 * script (13.2.1): `loadContentNew` writes the new coordinates in the fields at once, sends nothing while a load is
 * under way, and fills the same fifteen rows when the answer comes; the rows carry their own coordinates.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readGalaxy } from '../src/data/galaxy';
import { galaxyDrawn, nextInSide, openSide, resetSideCache, SIDE_ID } from '../src/modules/marks/side';
import { gonePlanetsOf, planetsOf, POSITIONS_KEY, recordSystem, type Positions } from '../src/engines/positions';
import { flagPlayer, EMPTY_MARKS, MARKS_KEY } from '../src/engines/marks';
import { watchGalaxy } from '../src/modules/galaxy';
import { MemoryStore, Store } from '../src/core/storage';
import { NetworkGuard } from '../src/core/guard';
import { translator } from '../src/core/i18n';

const t = translator('it');
const T = 7; // the target
const other = 8;

/** Who owns what: "g:s:p" → player. */
type World = Record<string, number>;

const fieldsHtml = '<input id="galaxy_input" value="1"><input id="system_input" value="1">';
const rowsHtml = `<div id="galaxycomponent"><div id="galaxyLoading" style="display:none"></div><span id="slotUsed"></span><div id="galaxyContent">${
  Array.from({ length: 15 }, (_, i) => `<div class="galaxyRow ctContentRow" id="galaxyRow${i + 1}"><div class="galaxyCell cellPosition">${i + 1}</div>${
    ['Planet', 'PlanetName', 'Moon', 'Debris', 'PlayerName', 'Alliance', 'Action'].map((c) => `<div class="galaxyCell cell${c}"></div>`).join('')}</div>`).join('')}</div></div>`;

/** The game's `renderContentGalaxy`: fields first, then every row. */
function draw(world: World, g: number, s: number, status: Record<number, string> = {}): void {
  (document.getElementById('galaxy_input') as HTMLInputElement).value = String(g);
  (document.getElementById('system_input') as HTMLInputElement).value = String(s);
  for (let p = 1; p <= 15; p++) {
    const cell = (c: string) => document.querySelector(`#galaxyRow${p} .cell${c}`)!;
    const owner = world[`${g}:${s}:${p}`];
    cell('Planet').innerHTML = owner ? `<div class="microplanet" data-planet-id="${g * 1e6 + s * 100 + p}"><div id="planet${p}" class="htmlTooltip galaxyTooltip"><h1><span>[${g}:${s}:${p}]</span></h1></div></div>` : '';
    cell('PlanetName').innerHTML = owner ? `<span>P${s}</span>` : '';
    cell('PlayerName').innerHTML = owner ? `<span class="playerName status_abbr_${status[owner] ?? 'active'}" rel="player${owner}">N${owner}</span>` : '';
    cell('Action').innerHTML = `<a href="#" onclick="discoverPlanet('x', { 'galaxy': ${g}, 'system': ${s}, 'position':${p}, 'token': token }); return false;"></a>`;
  }
}

/** Positions stored that do not match the world. */
const wrong = (db: Positions, world: World) => Object.entries(db).filter(([c, seen]) => seen.player !== (world[c] ?? 0)).map(([c]) => c);

/** Small seeded generator: a failure names its seed and can be run again. */
const seeded = (seed: number) => () => {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return seed / 2 ** 32;
};

const guard = () => {
  const g = new NetworkGuard((async () => new Response('')) as never, 'https://s1-it.ogame.gameforge.com');
  g.closePageLoadWindow();
  return g;
};
const followed = (name: string) => {
  const store = new Store(new MemoryStore(), name);
  store.set(MARKS_KEY, flagPlayer(EMPTY_MARKS, T, 'N7', 'target', 1));
  return store;
};

beforeEach(() => { resetSideCache(); document.body.innerHTML = fieldsHtml + rowsHtml; });
afterEach(() => { vi.useRealTimers(); document.body.innerHTML = ''; });

describe('the system a table belongs to (#449)', () => {
  it('is the one written in the rows, not the one in the fields', () => {
    draw({ '1:5:4': T }, 1, 5);
    (document.getElementById('system_input') as HTMLInputElement).value = '6';
    expect(readGalaxy(document)).toMatchObject({ galaxy: 1, system: 5, proven: true });
  });

  it('an empty system proves itself too; rows with nothing written, or that disagree, prove nothing', () => {
    draw({}, 2, 9);
    expect(readGalaxy(document)).toMatchObject({ galaxy: 2, system: 9, proven: true });
    document.querySelector('#galaxyRow3 .cellAction a')!.setAttribute('onclick', "discoverPlanet('x', { 'galaxy': 2, 'system': 10, 'position':3 })");
    expect(readGalaxy(document)!.proven).toBe(false);
    for (const a of document.querySelectorAll('.cellAction')) a.innerHTML = '';
    expect(readGalaxy(document)!.proven).toBe(false);
  });

  it('pressing on right after the game drew stores nothing under the next system', async () => {
    const world: World = { '1:5:4': T, '1:6:8': T };
    const store = followed('press');
    draw(world, 1, 5);
    watchGalaxy({ doc: document, store, guard: guard(), ownPlanetIds: new Set(), locale: 'it', t });
    draw(world, 1, 6);
    await Promise.resolve();
    // The next press, before Future's reading 30 ms after the drawing.
    (document.getElementById('system_input') as HTMLInputElement).value = '7';
    await new Promise((r) => setTimeout(r, 60));
    expect(wrong(store.get<Positions>(POSITIONS_KEY, {}), world)).toEqual([]);
    expect(store.get<Positions>(POSITIONS_KEY, {})['1:6:8']).toMatchObject({ player: T });
  });

  it('10,000 random moves (presses, answers slow or lost, redraws, typing): every stored position is true', async () => {
    vi.useFakeTimers();
    const failures: string[] = [];
    let moves = 0;
    let stored = 0;
    for (let seed = 1; seed <= 100; seed++) {
      const rnd = seeded(seed);
      const pick = (n: number) => 1 + Math.floor(rnd() * n);
      document.body.innerHTML = fieldsHtml + rowsHtml;
      const world: World = {};
      for (let i = 0; i < 14; i++) world[`1:${pick(12)}:${pick(15)}`] = rnd() < 0.6 ? T : other;
      const store = followed(`r${seed}`);
      // The API lists every true planet and some long gone: positions seen empty are kept as well.
      const listed = [...Object.keys(world), ...Array.from({ length: 6 }, () => `1:${pick(12)}:${pick(15)}`)];
      store.set('galaxy.players', { [T]: { id: T, at: 1, planets: listed.map((coords, i) => ({ id: i + 1, name: 'x', coords, moon: null })) } });
      let pending: number | null = null;
      const ask = (s: number) => {
        (document.getElementById('system_input') as HTMLInputElement).value = String(s);
        pending ??= s;
      };
      draw(world, 1, 1);
      watchGalaxy({ doc: document, store, guard: guard(), ownPlanetIds: new Set(), locale: 'it', t });
      for (let i = 0; i < 100; i++, moves++) {
        const r = rnd();
        if (r < 0.45) ask(pick(12));
        else if (r < 0.75 && pending) { draw(world, 1, pending); pending = null; }
        else if (r < 0.8) pending = null; // the answer never came
        else if (r < 0.9) document.getElementById('slotUsed')!.innerHTML = `<i>${i}</i>`; // the game touches something else
        else (document.getElementById('system_input') as HTMLInputElement).value = String(pick(12)); // typing
        await vi.advanceTimersByTimeAsync(Math.floor(rnd() * 45));
      }
      await vi.advanceTimersByTimeAsync(100);
      const db = store.get<Positions>(POSITIONS_KEY, {});
      stored += Object.keys(db).length;
      const bad = wrong(db, world);
      if (bad.length) failures.push(`seed ${seed}: ${bad.join(' ')}`);
    }
    expect(moves).toBe(10_000);
    expect(stored).toBeGreaterThan(500);
    expect(failures).toEqual([]);
  }, 120_000);
});

describe('the round of M (#450)', () => {
  const xml = (n: number) => `<playerData id="${T}" name="N7" timestamp="1"><positions/><planets>${Array.from({ length: n }, (_, i) => `<planet id="${i + 1}" name="P" coords="1:${(i + 1) * 10}:4"/>`).join('')}</planets></playerData>`;

  it('no planet skipped, whatever the presses and however slow the answers', async () => {
    const failures: string[] = [];
    for (let seed = 1; seed <= 40; seed++) {
      resetSideCache();
      const rnd = seeded(seed);
      document.body.innerHTML = fieldsHtml + rowsHtml;
      const world: World = Object.fromEntries(Array.from({ length: 8 }, (_, i) => [`1:${(i + 1) * 10}:4`, T]));
      const store = followed(`m${seed}`);
      draw(world, 1, 1);
      let pending: number | null = null;
      const shown: number[] = [];
      Object.defineProperty(window, 'loadContentNew', { configurable: true, value: (_g: number, s: number) => {
        (document.getElementById('system_input') as HTMLInputElement).value = String(s);
        pending ??= s;
      } });
      openSide({ doc: document, store, guard: new NetworkGuard(vi.fn(async () => new Response(xml(8))), 'http://localhost:3000'), t, locale: 'it' }, { player: T });
      await vi.waitFor(() => expect(document.getElementById(SIDE_ID)!.shadowRoot!.querySelectorAll('.pl .row')).toHaveLength(8));
      let now = 1000;
      for (let i = 0; shown.length < 8 && i < 400; i++) {
        now += Math.floor(rnd() * 2500);
        if (rnd() < 0.7) nextInSide(document, now);
        else if (pending) {
          draw(world, 1, pending);
          shown.push(pending);
          pending = null;
          galaxyDrawn();
        }
      }
      if (shown.join() !== '10,20,30,40,50,60,70,80') failures.push(`seed ${seed}: ${shown.join()}`);
    }
    expect(failures).toEqual([]);
  }, 60_000);

  it('a planet set aside by a reading older than the fix is back in the round, to be checked again', () => {
    const api = { at: 100, updated: 100, planets: [{ coords: '1:10:4', name: 'A', moon: null }, { coords: '1:20:4', name: 'B', moon: null }] };
    const seen = (at: number) => ({ player: 0, name: '', moon: false, debris: 0, act: [null, null] as [null, null], at });
    const db: Positions = { '1:10:4': seen(500), '1:20:4': seen(900) };
    expect(planetsOf(T, api, db, 700).map((p) => [p.coords, p.recheck])).toEqual([['1:10:4', true]]);
    expect(gonePlanetsOf(T, api, db, 700).map((p) => p.coords)).toEqual(['1:20:4']);
    // Read again in the galaxy: it is settled.
    const again = recordSystem(db, 1, 10, [], () => false, 1000)!;
    expect(planetsOf(T, api, again, 700)).toEqual([]);
  });

  it('a planet the API stopped listing after the galaxy showed it stays, to be checked again', () => {
    const db: Positions = { '1:30:4': { player: T, name: 'C', moon: false, debris: 0, act: [null, null], at: 500 } };
    expect(planetsOf(T, { at: 900, updated: 900, planetsSince: 800, planets: [] }, db)[0]).toMatchObject({ coords: '1:30:4', recheck: true });
    expect(planetsOf(T, { at: 900, updated: 900, planetsSince: 400, planets: [] }, db)[0]).toMatchObject({ coords: '1:30:4', recheck: false });
  });
});

describe('status (#451)', () => {
  const HOURS = 3_600_000;
  const list = (letters: string, age: number) => ({ at: Date.now() - age, updated: Date.now() - age, players: { [T]: ['N7', letters] } });
  const tag = () => document.getElementById(SIDE_ID)!.shadowRoot!.querySelector('.ps .pst')?.textContent ?? '';

  for (const [before, now, shown] of [['', 'vacation', '(v)'], ['v', 'active', ''], ['', 'banned', '(b)'], ['i', 'longinactive', '(I)'], ['I', 'active', '']] as const) {
    it(`"${before || 'active'}" in the public list, ${now} in the galaxy: the list says so at once`, async () => {
      const store = followed(`s${before}${now}`);
      store.set('universe.players', list(before, 5 * HOURS));
      draw({ '1:5:4': T }, 1, 5);
      const o = { doc: document, store, guard: guard(), t, locale: 'it' };
      openSide(o, { player: null, flagTab: 'target' });
      await vi.waitFor(() => expect(tag()).toBe(before ? `(${before})` : ''));
      watchGalaxy({ doc: document, store, guard: o.guard, ownPlanetIds: new Set(), locale: 'it', t, onSystem: galaxyDrawn });
      draw({ '1:5:4': T }, 1, 5, { [T]: now });
      await vi.waitFor(() => expect(tag()).toBe(shown));
    });
  }

  it('the newest of the two wins, whichever came first', async () => {
    const { statusOf } = await import('../src/engines/player-status');
    const uni = (updated: number) => ({ at: updated, updated, players: { '7': ['N7', 'v'] as [string, string] } });
    expect(statusOf(7, { '7': { s: [], at: 200 } }, uni(100)).names).toEqual([]);
    expect(statusOf(7, { '7': { s: [], at: 200 } }, uni(300)).names).toEqual(['vacation']);
    expect(statusOf(7, {}, uni(300)).letters).toBe('v');
    expect(statusOf(7, { '7': { s: ['vacation', 'longinactive'], at: 200 } }, null).letters).toBe('vI');
    // A list saved by an older version does not say when the game wrote it: up to a day before it was read.
    expect(statusOf(7, { '7': { s: [], at: 200 } }, { at: 300, players: uni(1).players }).names).toEqual([]);
  });
});
