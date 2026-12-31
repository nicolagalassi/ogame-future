import { afterEach, describe, expect, it, vi } from 'vitest';
import { mySide, waveSide, type WaveFleet } from '../src/engines/sim-links';
import { waveLab, workerSource, type Fleet, type FleetResult, type SearchState, type WaveInput } from '../src/engines/wave-sim';
import { formatUnits } from '../src/core/format';
import { fixAnomalyHold, type FleetDispatcher } from '../src/data/fleet-dispatcher';
import { readBattles } from '../src/data/orion';
import { BATTLE_SHIPS, closeWaves, openWaves, simShips, type WavesFacts } from '../src/modules/orion/waves';

type Tech = [number, number, number];
const units = (f: Fleet) => Object.fromEntries(Object.entries(f).map(([id, n]) => [id, { n }]));
const VALUE = { 202: 8, 203: 24, 204: 4.5, 205: 16, 206: 36.5, 207: 67.5, 213: 170, 218: 257 };
const lab = waveLab();
const input = (waves: WaveInput['waves'], tech: Tech = [16, 16, 16]): WaveInput => ({ me: { tech, units: units(Object.fromEntries(Object.keys(VALUE).map((k) => [k, 0]))) }, waves, value: VALUE, flight: null });

/** Fleet, the wave's levels and ships, and what is left on average in 60 battles of the exact engine (Singularity's waves, 2026-12-29). */
const EXACT = [
[{"207":900,"213":160,"218":140},[16,19,14],{"204":846,"205":615,"206":351,"207":74,"215":68},{"207":877,"213":160,"218":140}],
[{"206":4500},[16,19,14],{"204":846,"205":615,"206":351,"207":74,"215":68},{"206":4400}],
[{"202":500,"205":4000,"207":900},[16,19,14],{"204":846,"205":615,"206":351,"207":74,"215":68},{"202":333,"205":3230,"207":900}],
[{"207":900,"213":160,"218":140},[19,19,17],{"204":609,"205":92,"206":91,"207":40,"215":42,"218":39},{"207":739,"213":154,"218":137}],
[{"206":4500},[19,19,17],{"204":609,"205":92,"206":91,"207":40,"215":42,"218":39},{"206":4405}],
[{"202":500,"205":4000,"207":900},[19,19,17],{"204":609,"205":92,"206":91,"207":40,"215":42,"218":39},{"202":439,"205":3645,"207":891}],
[{"207":900,"213":160,"218":140},[20,20,20],{"202":76,"204":484,"205":420,"206":147,"207":111,"213":116,"215":294,"218":180},{}],
[{"206":4500},[20,20,20],{"202":76,"204":484,"205":420,"206":147,"207":111,"213":116,"215":294,"218":180},{"206":2496}],
[{"202":500,"205":4000,"207":900},[20,20,20],{"202":76,"204":484,"205":420,"206":147,"207":111,"213":116,"215":294,"218":180},{"202":14,"205":172,"207":301}],
[{"207":900,"213":160,"218":140},[20,19,20],{"204":1746,"206":423,"213":56,"215":264,"219":124},{"207":378,"213":137,"218":135}],
[{"206":4500},[20,19,20],{"204":1746,"206":423,"213":56,"215":264,"219":124},{"206":3776}],
[{"202":500,"205":4000,"207":900},[20,19,20],{"204":1746,"206":423,"213":56,"215":264,"219":124},{"202":112,"205":1255,"207":822}],
] as unknown as [Fleet, Tech, Fleet, Fleet][];

describe('one battle', () => {
  it('leaves what the exact simulator leaves, within 2% of the fleet', () => {
    for (const [fleet, tech, wave, left] of EXACT) {
      const worth = (f: Fleet) => Object.entries(f).reduce((s, [id, n]) => s + n * VALUE[id as unknown as keyof typeof VALUE], 0);
      const r = lab.simulate(input([{ tech, units: units(wave) }]), fleet, 40);
      expect(Math.abs(r.lost - (worth(fleet) - worth(left))) / worth(fleet)).toBeLessThan(0.02);
    }
  });
});

describe('a fleet against all the waves', () => {
  const [fleet, tech, wave] = EXACT[0]!;
  it('goes into each wave with what the one before left, and never loses more than it has', () => {
    const r = lab.simulate(input([{ tech, units: units(wave) }, { tech, units: units(wave) }, { tech, units: units(wave) }]), { 207: 120 }, 20);
    const gone = r.waves.reduce((n, w) => n + (w.lost['207'] ?? 0), 0);
    expect(gone).toBeCloseTo(120, 5);
    expect(r.won).toBe(0);
    expect(r.worst).toBeGreaterThanOrEqual(r.lost);
    expect(r.waves[2]!.msu).toBeLessThanOrEqual(r.waves[0]!.msu);
  });
  it('gives the same answer twice', () => {
    const i = input([{ tech, units: units(wave) }]);
    expect(lab.simulate(i, fleet, 5)).toEqual(lab.simulate(i, fleet, 5));
  });
});

describe('the deuterium', () => {
  // Read from the game's own fleet page on Singularity, 2026-12-29: distance 60000, war speed 2.
  const flight = (end: number) => ({ distance: 60000, fleetSpeed: 2, end, ships: { 203: { fuel: 25, speed: 34935 }, 204: { fuel: 10, speed: 40620 }, 207: { fuel: 250, speed: 57496 }, 213: { fuel: 500, speed: 30311 }, 218: { fuel: 550, speed: 40247 } } });
  it.each([
    [{ 203: 100 }, 7257 + 7000, 2, 17644],
    [{ 203: 500 }, 7257 + 14400, 4, 90719],
    [{ 204: 1000, 207: 300, 213: 80, 218: 50 }, 7791 + 14000, 4, 942365],
  ])('is the game\'s own figure, with the hold the game picks (%o)', (fleet, end, hold, deut) => {
    expect(lab.simulate({ ...input([]), flight: flight(end) }, fleet as Fleet, 1)).toMatchObject({ hold, deut });
  });
  it('fights each wave with the ships left from the one before, never with the whole fleet again', () => {
    const [, tech, wave] = EXACT[0]!;
    const w = { tech, units: units(wave) };
    const fleet: Fleet = { 207: 880 };
    const one = lab.simulate(input([w]), fleet, 40);
    const three = lab.simulate(input([w, w, w]), fleet, 40);
    const lost = three.waves.map((x) => x.lost['207'] ?? 0);
    expect(three.waves[0]).toEqual(one.waves[0]);
    // The same wave, met by fewer ships, is beaten less often; and all that is lost adds up to the ships there were.
    expect(three.waves[2]!.won).toBeLessThan(three.waves[0]!.won);
    expect(lost[0]! + lost[1]! + lost[2]!).toBeCloseTo(880, 3);
    expect(lost[0]!).toBeGreaterThan(300);
  });
  it('leaves out the waves that strike before the fleet is there', () => {
    const [fleet, tech, wave] = EXACT[0]!;
    const w = (at: number) => ({ tech, units: units(wave), at });
    const i = { ...input([w(600), w(9000)]), flight: flight(9000) };
    const r = lab.simulate(i, fleet, 5);
    expect(r).toMatchObject({ missed: 1, won: 1 });
    expect(r.waves.map((x) => x.missed)).toEqual([true, false]);
    expect(r.waves[0]).toMatchObject({ msu: 0, lost: {} });
    // Too late for all of them: nothing beaten.
    expect(lab.simulate({ ...i, waves: [w(600)] }, fleet, 5)).toMatchObject({ missed: 1, won: 0, lost: 0 });
  });
  it('prefers a fleet that is there in time to a cheaper one that misses a wave', () => {
    const [, tech, wave] = EXACT[0]!;
    const i = { ...input([{ tech, units: units(wave), at: 7000 }, { tech, units: units(wave), at: 9000 }]), flight: flight(9000) };
    let last: SearchState | null = null;
    lab.search(i, { 204: 15000, 207: 1200, 213: 300 }, (s) => { last = s; }, 5000, 60);
    expect((last! as SearchState).best[0]).toMatchObject({ missed: 0, won: 1 });
  });
});

describe('the search', () => {
  it('stays inside the ships given, beats every wave when a fleet can, and costs no more than sending it all', () => {
    const [, tech, wave] = EXACT[0]!;
    const i = input([{ tech, units: units(wave) }]);
    const most = { 204: 6000, 206: 900, 207: 900, 213: 160 };
    let last: SearchState | null = null;
    lab.search(i, most, (s) => { last = s; }, 5000, 60);
    const { tried, best, done } = last! as SearchState;
    expect(done).toBe(true);
    expect(tried).toBeGreaterThan(40);
    for (const r of best) for (const [id, n] of Object.entries(r.fleet)) expect(n).toBeLessThanOrEqual(most[id as unknown as keyof typeof most]);
    expect(best[0]!.won).toBe(1);
    expect(best[0]!.total).toBeLessThanOrEqual(lab.simulate(i, most, 12).total);
    // One line per mix of ship types.
    expect(new Set(best.map((r) => Object.keys(r.fleet).join())).size).toBe(best.length);
  });
  it('suggests nothing when no fleet beats the waves, instead of the one that loses least', () => {
    const [, tech, wave] = EXACT[0]!;
    let last: SearchState | null = null;
    lab.search(input([{ tech, units: units(wave) }]), { 204: 100, 207: 5 }, (s) => { last = s; }, 5000, 40);
    expect(last! as SearchState).toMatchObject({ done: true, best: [] });
    expect((last! as SearchState).tried).toBeGreaterThan(20);
  });
});

const WAVE = {"coords": "1:2:3", "characterClassId": 0, "allianceClassId": 0, "researches": {"109": 16, "110": 19, "111": 14}, "defenses": [], "ships": {"204": {"amount": 846, "weapon": 0, "armor": 0}, "205": {"amount": 615, "weapon": 0, "armor": 0}, "206": {"amount": 351, "weapon": 0, "armor": 0}, "207": {"amount": 74, "weapon": 0, "armor": 0}, "215": {"amount": 68, "weapon": 0, "armor": 0}}, "missiles": [], "bonuses": {"recycleAttackerFleet": 0, "moonChanceIncrease": 0, "lifeformProtection": 0, "spaceDockExtender": 0, "denCapacity": {"metal": 0, "crystal": 0, "deuterium": 0}, "characterClassBooster": {"1": 0, "2": 0, "3": 0}}, "resources": []} as unknown as WaveFleet;

describe('the two sides', () => {
  it('gives the player the General\'s and the Warriors\' levels and each ship\'s bonus', () => {
    const side = mySide({ coords: '1:1:1', researches: { 109: 10, 110: 11, 111: 12 }, classId: 2, allianceClass: 1, lf: { ships: { 207: { weapon: 0.1, shield: 0.2, armor: 0.3, cargo: 0, speed: 0, fuel: 0 } } } }, [204, 207]);
    expect(side.tech).toEqual([13, 14, 15]);
    expect(side.units['207']).toMatchObject({ n: 0, weapon: 0.1, armor: 0.3 });
  });
  it('reads a wave, its defences included', () => {
    const side = waveSide({ ...WAVE, defenses: { 401: 50 } });
    expect(side.tech).toEqual([16, 19, 14]);
    expect(side.units['204']!.n).toBe(846);
    expect(side.units['401']!.n).toBe(50);
  });
});

describe('the window', () => {
  /** The worker's own source, run here: what the browser would run. */
  class FakeWorker {
    static last: FakeWorker;
    onmessage: ((e: { data: unknown }) => void) | null = null;
    onerror: (() => void) | null = null;
    dead = false;
    constructor() { FakeWorker.last = this; }
    terminate() { this.dead = true; }
    order!: { fleet: Fleet };
    postMessage(data: { find?: boolean; fleet: Fleet }) {
      this.order = data;
      const scope: { onmessage?: (e: { data: unknown }) => void } = {};
      new Function('scope', 'postMessage', workerSource().replace('onmessage =', 'scope.onmessage ='))(scope, (r: unknown) => { if (!this.dead) this.onmessage?.({ data: r }); });
      if (!data.find) scope.onmessage!({ data });
    }
  }
  const at = (...waves: WaveFleet[]) => waves.map((fleet, i) => ({ n: 3 + i, at: Date.now() + 2e7 + i * 1e6, fleet }));
  const facts = (over: Partial<WavesFacts> = {}): WavesFacts => ({
    doc: document, t: (k, v) => (v ? `${k} ${Object.values(v).join(' ')}` : k), locale: 'en', name: 'Wreck', coords: '1:2:3', waves: at(WAVE, WAVE), end: Date.now() + 3e7, use: [...BATTLE_SHIPS], go: () => {}, player: null,
    bodies: [{ id: 1, type: 'planet', name: 'Home', coords: '1:9:3', levels: { 207: 900 } }, { id: 2, type: 'moon', name: 'Moon', coords: '1:9:3', levels: { 207: 40 } }] as unknown as WavesFacts['bodies'], here: 1, home: null, setHome: () => {}, shifts: false, setShifts: () => {}, keep: () => {},
    ships: { 207: { name: 'Battleship', capacity: 1, speed: 10000, fuel: 250 }, 206: { name: 'Cruiser', capacity: 1, speed: 15000, fuel: 150 } },
    universe: { galaxies: 9, systems: 499, donutGalaxy: true, donutSystem: true, fleetSpeed: 1 }, read: { research: 1, lf: 1 }, ...over,
  });
  const root = () => document.querySelector('#fut-orion-waves')!.shadowRoot!;
  const buttons = () => Array.from(root().querySelectorAll<HTMLButtonElement>('.bar > .act, .now > .act'));
  const enter = (name: string, v: string) => {
    const i = root().querySelector<HTMLInputElement>(`input[aria-label="${name}"]`)!;
    i.value = v;
    i.dispatchEvent(new Event('change'));
  };
  const setup = () => {
    vi.stubGlobal('Worker', FakeWorker);
    URL.createObjectURL = () => 'blob:x';
    URL.revokeObjectURL = () => {};
  };
  afterEach(() => { closeWaves(); vi.unstubAllGlobals(); });

  it('starts from the planet\'s ships and shows each wave, the deuterium and the flight', () => {
    setup();
    openWaves(facts());
    expect(root().querySelector<HTMLInputElement>('input[aria-label="Battleship"]')!.value).toBe('900');
    expect(root().querySelectorAll('.wave.wait')).toHaveLength(2);
    buttons()[1]!.click();
    expect(root().querySelectorAll('.wave.wait')).toHaveLength(0);
    expect(Array.from(root().querySelectorAll('.wave > :nth-child(2)')).map((x) => x.textContent)).toEqual(['orion.waveN 3', 'orion.waveN 4']);
    expect(root().querySelectorAll('.kpi .value')[2]!.textContent).not.toBe('—');
    expect(root().querySelector('.arrive .say')!.textContent).toMatch(/^orion\.ws\.trip \d+h \d+m Battleship$/);
  });
  it('draws what is left of the fleet in every language, also where a space comes before the %', () => {
    setup();
    openWaves(facts({ locale: 'de', waves: at(WAVE, WAVE, WAVE) }));
    enter('Battleship', '120');
    buttons()[1]!.click();
    const widths = Array.from(root().querySelectorAll<HTMLElement>('.rest i')).map((x) => x.style.width);
    expect(widths).toHaveLength(3);
    for (const w of widths) expect(w).toMatch(/^[\d.]+%$/);
    expect(parseFloat(widths[2]!)).toBeLessThan(50);
  });
  it('says so when no fleet tried wins, and shows no losses-free waves for a fleet already gone', () => {
    setup();
    openWaves(facts({ waves: at(WAVE, WAVE, WAVE) }));
    enter('Battleship', '20');
    buttons()[1]!.click();
    const last = root().querySelectorAll('.wave')[2]!;
    expect(last.textContent).not.toContain('orion.ws.none');
    expect(last.querySelector('.fleet')!.textContent).toBe('—');
    buttons()[0]!.click();
    FakeWorker.last.onmessage!({ data: { tried: 40, best: [], done: true } satisfies SearchState });
    expect(root().querySelector('h3 + .hint')!.textContent).toBe('orion.ws.noWin 40');
  });
  it('keeps the size of its fleet bars off the planet list', () => {
    setup();
    openWaves(facts());
    const menu = root().querySelector<HTMLElement>('.bmenu')!;
    root().querySelector<HTMLButtonElement>('.bpick-btn')!.click();
    expect(menu.hidden).toBe(false);
    expect(getComputedStyle(menu).height).not.toBe('6px');
  });
  it('starts from the default planet or moon, set and removed with the star', () => {
    setup();
    let home: number | null = null;
    const open = () => openWaves(facts({ home, setHome: (id) => { home = id; } }));
    const ships = () => root().querySelector<HTMLInputElement>('input[aria-label="Battleship"]')!.value;
    const star = () => root().querySelector<HTMLButtonElement>('.home')!;
    open();
    expect(star().getAttribute('aria-pressed')).toBe('false');
    root().querySelector<HTMLButtonElement>('.bmenu .moon')!.click();
    star().click();
    expect(home).toBe(2);
    open();
    expect([ships(), star().getAttribute('aria-pressed')]).toEqual(['40', 'true']);
    root().querySelector<HTMLButtonElement>('.bmenu .planet')!.click();
    expect([star().getAttribute('aria-pressed'), home]).toEqual(['false', 2]);
    root().querySelector<HTMLButtonElement>('.bmenu .moon')!.click();
    star().click();
    expect(home).toBeNull();
    // One that no longer exists: the planet the player is on.
    home = 99;
    open();
    expect(ships()).toBe('900');
  });
  it('offers only the ships that fight, less those left out in Settings', () => {
    setup();
    const names = () => Array.from(root().querySelectorAll('.ship input')).map((x) => x.getAttribute('aria-label'));
    openWaves(facts());
    expect(names()).toHaveLength(9);
    for (const id of ['202', '203', '208', '209', '210', '214']) expect(BATTLE_SHIPS).not.toContain(id);
    openWaves(facts({ use: simShips(BATTLE_SHIPS.filter((id) => id !== '207')) }));
    expect(names()).toEqual(['Battleship']);
    // Nothing left, or something unreadable saved: all of them.
    expect(simShips([...BATTLE_SHIPS])).toEqual(BATTLE_SHIPS);
    expect(simShips('x')).toEqual(BATTLE_SHIPS);
  });
  it('drops the waves gone by since the page was made and marks those the fleet cannot reach', () => {
    setup();
    const [a, b, c] = at(WAVE, WAVE, WAVE);
    openWaves(facts({ waves: [{ ...a!, at: Date.now() - 1000 }, { ...b!, at: Date.now() + 60_000 }, c!] }));
    buttons()[1]!.click();
    expect(Array.from(root().querySelectorAll('.wave')).map((x) => [x.children[1]!.textContent, x.classList.contains('missed')])).toEqual([['orion.waveN 4', true], ['orion.waveN 5', false]]);
    expect(root().querySelector('.kpi .note')!.textContent).toBe('orion.ws.missed 1');
  });
  it('prepares the fleet on the game\'s page: planet, target, mission and ships, on the click only', () => {
    setup();
    const go = vi.fn();
    openWaves(facts({ go }));
    enter('Cruiser', '20');
    buttons()[1]!.click();
    expect(go).not.toHaveBeenCalled();
    expect(root().querySelector('.foot p')!.textContent).toBe('orion.ws.short');
    root().querySelector<HTMLButtonElement>('.foot .act')!.click();
    expect(go.mock.calls).toEqual([['/game/index.php?page=ingame&component=fleetdispatch&cp=1&galaxy=1&system=2&position=3&type=4&mission=14&am206=20&am207=900&futwaves=1']]);
  });
  it('compares the fleets tried, and a click puts one back', () => {
    setup();
    openWaves(facts());
    buttons()[1]!.click();
    enter('Cruiser', '2.000');
    // The old figures stay, marked as such, and cannot prepare a fleet.
    expect(root().querySelectorAll('.wave.wait')).toHaveLength(0);
    expect([root().querySelector('.stale .foot p')!.textContent, root().querySelector<HTMLButtonElement>('.foot .act')!.disabled]).toEqual(['orion.ws.stale', true]);
    buttons()[1]!.click();
    const rows = Array.from(root().querySelectorAll<HTMLButtonElement>('button.try'));
    expect(rows).toHaveLength(2);
    rows.find((r) => r.getAttribute('aria-pressed') === 'false')!.click();
    expect(root().querySelector<HTMLInputElement>('input[aria-label="Cruiser"]')!.value).toBe('0');
  });
  it('shows the search going, and keeps its best when stopped', () => {
    setup();
    openWaves(facts());
    const [find] = buttons();
    find!.click();
    const word = () => find!.querySelector('.two > :not(.off)')!.textContent;
    expect(word()).toBe('orion.ws.stop');
    const one: FleetResult = { fleet: { 207: 500 }, waves: [], won: 1, lost: 5, worst: 6, missed: 0, seconds: 1, hold: 1, deut: 7, total: 26 };
    FakeWorker.last.onmessage!({ data: { tried: 90, best: [one], done: false } satisfies SearchState });
    expect(root().querySelector('.now .late')!.textContent).toContain('90');
    // Nothing moves under the finger while it goes: the rows come at the end.
    expect(root().querySelectorAll('button.try')).toHaveLength(0);
    find!.click();
    expect(word()).toBe('orion.ws.find');
    expect(FakeWorker.last.dead).toBe(true);
    expect(root().querySelectorAll('button.try')).toHaveLength(1);
  });
  it('leads with the search, opens its best by itself, and still searches among all the ships', () => {
    setup();
    openWaves(facts());
    const [find, run] = buttons();
    expect([find!.className, run!.className]).toEqual(['act', 'act ghost']);
    find!.click();
    const all = FakeWorker.last.order.fleet;
    const one: FleetResult = { fleet: { 207: 5 }, waves: [], won: 1, lost: 5, worst: 6, missed: 0, seconds: 1, hold: 1, deut: 7, total: 26 };
    FakeWorker.last.onmessage!({ data: { tried: 400, best: [one, { ...one, fleet: { 207: 6 }, total: 30 }], done: true } satisfies SearchState });
    expect(root().querySelector('button.try')!.getAttribute('aria-pressed')).toBe('true');
    expect(root().querySelector<HTMLButtonElement>('.foot .act')!.disabled).toBe(false);
    enter('Cruiser', '3');
    find!.click();
    expect(FakeWorker.last.order.fleet).toEqual({ ...all, 206: 3 });
  });
  it('says when no fleet gets there in time, instead of asking for more ships', () => {
    const states: SearchState[] = [];
    const soon = (at: number) => ({ me: { tech: [16, 16, 16], units: { 207: { n: 0 } } }, waves: [{ tech: [1, 1, 1], units: { 204: { n: 1 } }, at }], value: { 207: 67.5 }, flight: { ships: { 207: { fuel: 250, speed: 28_748 } }, distance: 20_000, fleetSpeed: 1, end: 1e6 } }) as unknown as Parameters<ReturnType<typeof waveLab>['search']>[0];
    waveLab().search(soon(1), { 207: 50 }, (s) => states.push(s));
    waveLab().search(soon(9e5), { 207: 50 }, (s) => states.push(s));
    expect(states.filter((s) => s.done).map((s) => [s.late, s.best.length > 0])).toEqual([[true, false], [false, true]]);
    setup();
    openWaves(facts());
    buttons()[0]!.click();
    FakeWorker.last.onmessage!({ data: { tried: 9, best: [], done: true, late: true } satisfies SearchState });
    expect(root().querySelector('.board > .hint')!.textContent).toContain('orion.ws.tooLate');
    expect(root().querySelector<HTMLElement>('.cols')!.hidden).toBe(true);
  });
  it('says it is on trial, and keeps what the figures stand on behind the «i»', () => {
    setup();
    openWaves(facts());
    const about = root().querySelector<HTMLElement>('.about')!;
    const know = root().querySelector<HTMLButtonElement>('.know')!;
    expect([root().querySelector('.alpha')!.textContent, about.hidden]).toEqual(['Alpha', true]);
    know.click();
    expect([about.hidden, know.getAttribute('aria-expanded')]).toEqual([false, 'true']);
    expect(about.textContent).toContain('orion.ws.systems');
    // Escape closes the note first, then the window.
    know.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, composed: true }));
    expect(about.hidden).toBe(true);
    know.click();
    root().querySelector('.ships')!.dispatchEvent(new Event('pointerdown', { bubbles: true }));
    expect(about.hidden).toBe(true);
    know.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, composed: true }));
    expect(document.querySelector('#fut-orion-waves')).toBeNull();
  });
  it('warns in plain sight when the research or the lifeform bonuses are not known', () => {
    setup();
    openWaves(facts());
    expect(root().querySelector('.lack')).toBeNull();
    openWaves(facts({ read: { research: null, lf: 5 } }));
    expect(root().querySelector('.lack')!.textContent).toBe('orion.ws.noTech');
    openWaves(facts({ read: { research: null, lf: null } }));
    expect(root().querySelector('.lack')!.textContent).toBe('orion.ws.noTech orion.ws.noLf');
  });
  it('shows another fleet at once from its row, without a new computation or a new row', () => {
    setup();
    openWaves(facts());
    buttons()[1]!.click();
    enter('Cruiser', '20');
    buttons()[1]!.click();
    const rows = Array.from(root().querySelectorAll<HTMLButtonElement>('button.try'));
    const waves = Array.from(root().querySelectorAll('.wave'));
    const last = FakeWorker.last;
    rows[1]!.focus();
    rows[1]!.click();
    expect(FakeWorker.last).toBe(last);
    expect(Array.from(root().querySelectorAll('button.try'))).toEqual(rows);
    expect(Array.from(root().querySelectorAll('.wave'))).toEqual(waves);
    expect(root().activeElement).toBe(rows[1]);
    expect([rows[1]!.getAttribute('aria-pressed'), root().querySelector('.stale')]).toEqual(['true', null]);
  });
  // 2,000 stories in four parts: a slow machine ran out of time on all of them in one test.
  it.each([0, 500, 1000, 1500])('keeps every promise in 2,000 random stories of clicks, keys, closings and reopenings: 500 from %i', (from) => {
    /** Answers late, when the story says so: with figures that name their fleet. */
    class LateWorker {
      static all: LateWorker[] = [];
      onmessage: ((e: { data: unknown }) => void) | null = null;
      onerror: (() => void) | null = null;
      dead = false;
      order!: { find?: boolean; fleet: Fleet };
      constructor() { LateWorker.all.push(this); }
      terminate() { this.dead = true; }
      postMessage(o: LateWorker['order']) { this.order = o; }
    }
    setup();
    vi.stubGlobal('Worker', LateWorker);
    let seed = 1;
    const dice = (n: number) => { seed = (Math.imul(seed, 1103515245) + 12345) >>> 0; return Math.floor((seed / 2 ** 32) * n); };
    const mark = (x: Fleet) => (x['207'] ?? 0) * 7 + (x['206'] ?? 0) * 3 + 1;
    const figures = (x: Fleet): FleetResult => ({ fleet: x, waves: [0, 1].map((i) => ({ won: 1, lost: {}, msu: 0, low: 0, high: 0, missed: !i && mark(x) % 2 === 0 })), won: 1, lost: mark(x), worst: 0, missed: 0, seconds: 60, hold: 1, deut: 1, total: mark(x) });
    const go = vi.fn();
    let checks = 0;
    for (let story = from; story < from + 500; story++) {
      seed = story + 1;
      LateWorker.all = [];
      openWaves(facts({ go }));
      let frame = Array.from(root().querySelectorAll('.wave, .kpi, .card'));
      for (let step = 0; step < 12; step++) {
        const w = LateWorker.all.at(-1);
        const click = (q: string) => { const all = root().querySelectorAll<HTMLButtonElement>(q); all[dice(all.length)]?.click(); };
        [
          () => buttons()[1]!.click(), () => buttons()[0]!.click(), () => enter('Battleship', String(dice(4) * 100)), () => enter('Cruiser', String(dice(3) * 10)),
          () => click('.bmenu [role="option"], .bmenu button'), () => click('button.try'), () => click('.home'), () => click('.know'), () => click('.foot .act'),
          () => { if (w && !w.dead) w.onmessage!({ data: w.order.find ? { tried: 9, best: dice(3) ? [figures(w.order.fleet), figures({ 207: dice(90) + 1 })] : [], done: !dice(2), ...(dice(2) ? { splits: 1, plan: { ...figures({ 207: dice(90) + 1 }), shifts: [0, 1].map((k) => ({ from: k, to: k, fleet: { 207: 1 }, send: k, arrive: 9, hold: 1, leave: 99, recall: !k, home: 100, deut: 1 })) } } : {}) } : figures(w.order.fleet) }); },
          () => { if (w && !w.dead) w.onerror!(); },
          () => { closeWaves(); if (dice(2)) openWaves(facts({ go })); openWaves(facts({ go })); frame = Array.from(root().querySelectorAll('.wave, .kpi, .card')); },
        ][dice(12)]!();
        // One window, one computation at most, the same pieces, no figures of one fleet passed for another's.
        const typed: Fleet = {};
        for (const [name, id] of [['Battleship', '207'], ['Cruiser', '206']] as const) { const n = Number(root().querySelector<HTMLInputElement>(`input[aria-label="${name}"]`)!.value); if (n) typed[id] = n; }
        const shown = root().querySelectorAll('.kpi .value')[1]!.textContent;
        const prep = root().querySelector<HTMLButtonElement>('.foot .act')!;
        const rows = Array.from(root().querySelectorAll('button.try'));
        expect(document.querySelectorAll('#fut-orion-waves')).toHaveLength(1);
        expect(LateWorker.all.filter((x) => !x.dead).length).toBeLessThanOrEqual(1);
        expect(Array.from(root().querySelectorAll('.card, .wave, .kpi')).every((x) => frame.includes(x))).toBe(true);
        if (!prep.disabled) expect(shown).toBe(formatUnits(mark(typed), 'en'));
        expect(rows.filter((x) => x.getAttribute('aria-pressed') === 'true').length).toBeLessThanOrEqual(1);
        checks++;
      }
      closeWaves();
      expect(LateWorker.all.every((x) => x.dead)).toBe(true);
      expect(document.querySelector('#fut-orion-waves')).toBeNull();
    }
    expect(checks).toBe(6_000);
  }, 60_000);
  it('a plan in shifts: each fleet at its wave, with its hour, its hold and its own button', () => {
    let order: { shifts?: boolean } = {};
    const wave = (msu: number) => ({ won: 1, lost: { 207: 1 }, msu, low: 0, high: msu * 2, missed: false });
    const leg = (from: number, fleet: Fleet, over = {}) => ({ from, to: from, fleet, send: from * 9000, arrive: 18_000 + from, hold: 2, leave: 25_000, recall: !from, home: 26_000, deut: 100, ...over });
    const plan: FleetResult = { fleet: { 207: 300, 206: 40 }, waves: [wave(5), wave(6)], won: 1, lost: 11, worst: 20, missed: 0, seconds: 9, hold: 2, deut: 200, total: 611, shifts: [leg(0, { 207: 300 }), leg(1, { 206: 40 })] };
    const single: FleetResult = { ...plan, fleet: { 207: 900 }, total: 1000, shifts: undefined };
    setup();
    vi.stubGlobal('Worker', class { onmessage: ((e: { data: unknown }) => void) | null = null; terminate() {} postMessage(o: typeof order) { order = o; this.onmessage!({ data: { tried: 5, best: [single], done: true, splits: 1, plan } }); } });
    const keep = vi.fn();
    const go = vi.fn();
    const setShifts = vi.fn();
    openWaves(facts({ keep, go, setShifts }));
    const box = root().querySelector<HTMLInputElement>('.shifts input')!;
    expect(box.checked).toBe(false);
    box.click();
    expect(setShifts).toHaveBeenCalledWith(true);
    buttons()[0]!.click();
    expect(order.shifts).toBe(true);
    const line = Array.from(root().querySelectorAll('.route > .stop:not([hidden])')).map((x) => (x.classList.contains('turn') ? 'fleet' : 'wave'));
    expect(line).toEqual(['fleet', 'wave', 'fleet', 'wave']);
    expect(root().querySelector('.turn')!.textContent).toContain('orion.ws.recallAt 2');
    expect(root().querySelector('.board .hint')!.textContent).toContain('orion.ws.shiftsWin 389');
    root().querySelectorAll<HTMLButtonElement>('.turn .act')[0]!.click();
    root().querySelectorAll<HTMLButtonElement>('.turn .act')[1]!.click();
    // The first holds its own hours, the last until the anomaly ends.
    expect(go.mock.calls.map(([u]) => /futwaves=.*/.exec(u as string)![0])).toEqual(['futwaves=h2', 'futwaves=1']);
    expect(keep.mock.calls.map(([k]) => [k.ships, k.waves.map((w: { n: number }) => w.n), k.input.waves.length])).toEqual([[{ 207: 300 }, [3], 1], [{ 206: 40 }, [4], 1]]);
    // The single fleet again: its own stop and button come back.
    root().querySelectorAll<HTMLButtonElement>('button.try')[1]!.click();
    expect(root().querySelectorAll('.turn:not([hidden])')).toHaveLength(0);
    expect(root().querySelector<HTMLButtonElement>('.foot .act')!.hidden).toBe(false);
  });
  it('says what is missing: no ship, no fuel figures, no worker', () => {
    vi.stubGlobal('Worker', undefined);
    openWaves(facts({ ships: {} }));
    enter('#207', '0');
    buttons()[1]!.click();
    expect(root().querySelector('.late')!.textContent).toBe('orion.ws.empty');
    enter('#207', '10');
    buttons()[1]!.click();
    expect(root().querySelector('.late')!.textContent).toBe('orion.ws.fail');
  });
});

describe('the waves on a mission card', () => {
  const row = (n: number, kind: string, json = JSON.stringify(WAVE)) => `<div class="missionDetailsRow"><span class="cell missionCountdown" id="upcoming_7_w${n}" data-seconds="${n * 100}"></span>
    <span class="waveMissionIcon ${kind}"></span><button class="waveApiButton" title="<input value='${json.replace(/"/g, '&amp;quot;')}'>"></button></div>`;
  it('are the battles only, each with its number and time', () => {
    document.body.innerHTML = `<div id="card">${row(4, 'combat')}${row(5, 'transport')}${row(6, 'combat', '{')}${row(7, 'combat')}</div>`;
    expect(readBattles(document.getElementById('card')!).map((w) => [w.n, w.seconds, w.fleet.coords])).toEqual([[4, 400, '1:2:3'], [7, 700, '1:2:3']]);
  });
});

describe('the hold on the fleet page', () => {
  it('is the shortest that lasts until the anomaly ends, whatever the browser\'s time zone', () => {
    const refresh = vi.fn();
    const fd = { anomalyDespawnTime: 10_000 + 8757, getDuration: () => 7257, getAnomalyHoldingTimeDefault: () => 2, refreshHoldingTimeOptions: refresh } as unknown as FleetDispatcher;
    fixAnomalyHold(fd, () => 10_000_000);
    expect(refresh).toHaveBeenCalledOnce();
    expect(fd.getAnomalyHoldingTimeDefault!([1, 2, 4])).toBe(1);
    fd.anomalyDespawnTime = 10_000 + 7257 + 3601;
    expect(fd.getAnomalyHoldingTimeDefault!([1, 2, 4])).toBe(2);
    fd.anomalyDespawnTime = 10_000 + 99_999;
    expect(fd.getAnomalyHoldingTimeDefault!([1, 2, 4])).toBe(4);
    // One shift of several: its own hours, when the game offers them.
    fixAnomalyHold(fd, () => 10_000_000, 2);
    expect(fd.getAnomalyHoldingTimeDefault!([1, 2, 4])).toBe(2);
    fixAnomalyHold(fd, () => 10_000_000);
    // Not known yet: the first the game offers, as it does.
    fd.anomalyDespawnTime = 0;
    expect(fd.getAnomalyHoldingTimeDefault!([1, 2, 4])).toBe(1);
  });
});
