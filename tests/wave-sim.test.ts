import { afterEach, describe, expect, it, vi } from 'vitest';
import { mySide, waveSide, type WaveFleet } from '../src/engines/sim-links';
import { waveLab, workerSource, type Fleet, type FleetResult, type SearchState, type WaveInput } from '../src/engines/wave-sim';
import { closeWaves, openWaves, type WavesFacts } from '../src/modules/orion/waves';

type Tech = [number, number, number];
const units = (f: Fleet) => Object.fromEntries(Object.entries(f).map(([id, n]) => [id, { n }]));
const VALUE = { 202: 8, 203: 24, 204: 4.5, 205: 16, 206: 36.5, 207: 67.5, 213: 170, 218: 257 };
const lab = waveLab();
const input = (waves: { tech: Tech; units: Record<string, { n: number }> }[], tech: Tech = [16, 16, 16]): WaveInput => ({ me: { tech, units: units(Object.fromEntries(Object.keys(VALUE).map((k) => [k, 0]))) }, waves, value: VALUE, flight: null });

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
  const flight = (hold: number) => ({ distance: 60000, fleetSpeed: 2, hold, ships: { 203: { fuel: 25, speed: 34935 }, 204: { fuel: 10, speed: 40620 }, 207: { fuel: 250, speed: 57496 }, 213: { fuel: 500, speed: 30311 }, 218: { fuel: 550, speed: 40247 } } });
  it.each([[{ 203: 500 }, 0, 85719], [{ 203: 500 }, 4, 90719], [{ 204: 1000, 207: 300, 213: 80, 218: 50 }, 0, 881365], [{ 204: 1000, 207: 300, 213: 80, 218: 50 }, 5, 957615]])('is the game\'s own figure (%o, %i h)', (fleet, hold, deut) => {
    expect(lab.simulate({ ...input([]), flight: flight(hold) }, fleet as Fleet, 1).deut).toBe(deut);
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
    postMessage(data: { find?: boolean }) {
      const scope: { onmessage?: (e: { data: unknown }) => void } = {};
      new Function('scope', 'postMessage', workerSource().replace('onmessage =', 'scope.onmessage ='))(scope, (r: unknown) => { if (!this.dead) this.onmessage?.({ data: r }); });
      if (!data.find) scope.onmessage!({ data });
    }
  }
  const facts = (over: Partial<WavesFacts> = {}): WavesFacts => ({
    doc: document, t: (k, v) => (v ? `${k} ${Object.values(v).join(' ')}` : k), locale: 'en', name: 'Wreck', coords: '1:2:3', waves: [WAVE, WAVE], first: 3, next: 60, end: 9000, player: null,
    bodies: [{ id: 1, type: 'planet', name: 'Home', coords: '1:9:3', levels: { 207: 900 } }, { id: 2, type: 'moon', name: 'Moon', coords: '1:9:3', levels: { 207: 40 } }] as unknown as WavesFacts['bodies'], here: 1, home: null, setHome: () => {},
    ships: { 207: { name: 'Battleship', capacity: 1, speed: 10000, fuel: 250 }, 206: { name: 'Cruiser', capacity: 1, speed: 15000, fuel: 150 } },
    universe: { galaxies: 9, systems: 499, donutGalaxy: true, donutSystem: true, fleetSpeed: 1 }, ...over,
  });
  const root = () => document.querySelector('#fut-orion-waves')!.shadowRoot!;
  const buttons = () => Array.from(root().querySelectorAll<HTMLButtonElement>('.bar > .act'));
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

  it('starts from the planet\'s ships and shows each wave, the deuterium and the late arrival', () => {
    setup();
    openWaves(facts());
    expect(root().querySelector<HTMLInputElement>('input[aria-label="Battleship"]')!.value).toBe('900');
    expect(root().querySelectorAll('.wave')).toHaveLength(0);
    buttons()[1]!.click();
    expect(Array.from(root().querySelectorAll('.wave > :first-child')).map((x) => x.textContent)).toEqual(['orion.waveN 3', 'orion.waveN 4']);
    expect(root().querySelectorAll('.kpi .value')[2]!.textContent).not.toBe('—');
    expect(root().querySelector('.late')!.textContent).toContain('orion.ws.late');
  });
  it('draws what is left of the fleet in every language, also where a space comes before the %', () => {
    setup();
    openWaves(facts({ locale: 'de', waves: [WAVE, WAVE, WAVE] }));
    enter('Battleship', '120');
    buttons()[1]!.click();
    const widths = Array.from(root().querySelectorAll<HTMLElement>('.rest i')).map((x) => x.style.width);
    expect(widths).toHaveLength(3);
    for (const w of widths) expect(w).toMatch(/^[\d.]+%$/);
    expect(parseFloat(widths[2]!)).toBeLessThan(50);
  });
  it('says so when no fleet tried wins, and shows no losses-free waves for a fleet already gone', () => {
    setup();
    openWaves(facts({ waves: [WAVE, WAVE, WAVE] }));
    enter('Battleship', '20');
    buttons()[1]!.click();
    const last = root().querySelectorAll('.wave')[2]!;
    expect(last.textContent).not.toContain('orion.ws.none');
    expect(last.querySelector('.fleet')!.textContent).toBe('—');
    buttons()[0]!.click();
    FakeWorker.last.onmessage!({ data: { tried: 40, best: [], done: true } satisfies SearchState });
    expect(root().querySelector('.hint')!.textContent).toBe('orion.ws.noWin 40');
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
  it('compares the fleets tried, and a click puts one back', () => {
    setup();
    openWaves(facts());
    buttons()[1]!.click();
    enter('Cruiser', '2.000');
    expect(root().querySelectorAll('.wave')).toHaveLength(0);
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
    expect(find!.textContent).toBe('orion.ws.stop');
    const one: FleetResult = { fleet: { 207: 500 }, waves: [], won: 1, lost: 5, worst: 6, deut: 7, total: 26 };
    FakeWorker.last.onmessage!({ data: { tried: 90, best: [one], done: false } satisfies SearchState });
    expect(root().querySelector('.hint')!.textContent).toContain('90');
    find!.click();
    expect(FakeWorker.last.dead).toBe(true);
    expect(root().querySelectorAll('button.try')).toHaveLength(1);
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
