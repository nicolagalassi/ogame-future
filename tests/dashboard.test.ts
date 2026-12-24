import { beforeEach, describe, expect, it } from 'vitest';
import { afterEach, vi } from 'vitest';
import { readPlanetList } from '../src/data/planet-list';
import { readScore, watchScore } from '../src/data/score';
import { accountAlerts, bodyRows, summarize } from '../src/engines/account';
import { formatUnits } from '../src/core/format';
import { axisEnds, bestLevel, closeDashboard, groupSteps, isDashboardOpen, openDashboard, scrapReturn, TABS } from '../src/modules/dashboard';
import { lfResearch, techName } from '../src/data/tech-names';
import { translator } from '../src/core/i18n';
import { PLANET_LIST_HTML, SNAPSHOT } from './fixtures';

const t = translator('it');

beforeEach(() => {
  document.head.innerHTML = '';
  document.body.innerHTML = PLANET_LIST_HTML;
});

describe('readScore', () => {
  it('reads points, rank and total from the overview', () => {
    document.body.insertAdjacentHTML('beforeend', '<span id="scoreContentField"><a>1.977.533.840 (Posizione 6 su 345)</a></span>');
    expect(readScore(document, 5)).toEqual({ points: 1_977_533_840, rank: 6, of: 345, at: 5 });
  });
  it('returns null off the overview', () => {
    expect(readScore(document, 0)).toBeNull();
  });
  it('waits for the game to fill the field, once', async () => {
    document.body.insertAdjacentHTML('beforeend', '<span id="scoreContentField"></span>');
    const field = document.getElementById('scoreContentField')!;
    const seen: number[] = [];
    watchScore(document, () => 7, (s) => seen.push(s.rank ?? 0));
    expect(seen).toEqual([]);
    field.textContent = '1.978_';
    await Promise.resolve();
    expect(seen).toEqual([]);
    field.innerHTML = '<a>1.978.540.738 (Posizione 1.053 su 3.058)</a>';
    await Promise.resolve();
    field.innerHTML = '<a>1 (Posizione 2 su 3)</a>';
    await Promise.resolve();
    expect(seen).toEqual([1053]);
    field.remove();
  });
});

describe('account engine', () => {
  it('builds rows in planet-list order, planet then moon, and sums them', () => {
    const rows = bodyRows(SNAPSHOT, readPlanetList(document), 0);
    expect(rows.map((r) => `${r.type}:${r.id}`)).toEqual(['planet:1', 'moon:2']);
    expect(rows[0]!.idle).toBe(true);
    const sum = summarize(rows);
    expect(sum.planets).toBe(1);
    expect(sum.moons).toBe(1);
    expect(sum.perHour.metal).toBe(10);
  });

  it('flags missing data, full storage and idle planets', () => {
    const entries = readPlanetList(document);
    const alerts = accountAlerts(bodyRows(SNAPSHOT, entries, 0), SNAPSHOT, entries);
    const keys = alerts.map((a) => a.key);
    expect(keys).toContain('alert.missing'); // planet 3 has no data
    expect(keys).toContain('alert.full'); // planet 1 at 38.3M of 40M
    expect(keys).toContain('alert.idle');
    expect(alerts.find((a) => a.key === 'alert.missing')!.names[0]).toBe('Mythos [5:356:8]');
  });
});

describe('Metal Packages', () => {
  it('values a cost in days of the account metal production, at 3:2:1', async () => {
    const { metalPackages, metalPerDay } = await import('../src/engines/account');
    const body = (metal: number) => ({ production: { metal, crystal: 0, deuterium: 0 } }) as never;
    expect(metalPerDay({ bodies: [body(1000), body(500), body(0)] })).toBe(36000);
    expect(metalPerDay({ bodies: [] })).toBeNull();
    expect(metalPerDay(null)).toBeNull();
    // 12,000 + 8,000 × 1.5 + 4,000 × 3 = 36,000 MSU = one day.
    expect(metalPackages({ metal: 12000, crystal: 8000, deuterium: 4000 }, 36000)).toBe(1);
    expect(metalPackages({ metal: 1, crystal: 0, deuterium: 0 }, 0)).toBeNull();
  });
});

describe('to-check alerts on a grown account', () => {
  it('lists what is ready first, keeps idle planets only with something to do, and flags stock left lying', () => {
    const entries = readPlanetList(document);
    const rows = bodyRows(SNAPSHOT, entries, 0);
    const plain = accountAlerts(rows, SNAPSHOT, entries, { todo: new Map() });
    // Nothing worth building on planet 1: idle is no longer news.
    expect(plain.map((a) => a.key)).not.toContain('alert.idle');
    // The moon holds far more than three days of an average planet's production; planet 1 is full, so it is not listed twice.
    const stock = plain.find((a) => a.key === 'alert.stock')!;
    expect(stock.moons).toEqual([true]);
    expect(stock.msu![0]).toBe(292_600_000 + 38_100_000 * 1.5 + 300_900_000 * 3);

    const todo = accountAlerts(rows, SNAPSHOT, entries, { todo: new Map([[1, 'Miniera di metallo 30 → 31']]) });
    expect(todo.find((a) => a.key === 'alert.idle')!.details).toEqual(['Miniera di metallo 30 → 31']);

    const ready = accountAlerts(rows, SNAPSHOT, entries, { todo: new Map([[1, 'x']]), ready: new Map([[1, 'Miniera di metallo liv. 31']]) });
    expect(ready[0]).toMatchObject({ level: 'go', key: 'alert.ready', details: ['Miniera di metallo liv. 31'] });
    // Ready already says it: the same planet is not also listed as idle.
    expect(ready.map((a) => a.key)).not.toContain('alert.idle');
    // Stale data is housekeeping, last and quiet.
    const later = accountAlerts(bodyRows(SNAPSHOT, entries, 2 * 3_600_000), SNAPSHOT, entries, { todo: new Map() });
    expect(later.at(-1)).toMatchObject({ key: 'alert.stale', level: 'quiet' });
  });
});

describe('dashboard panel', () => {
  const open = () =>
    openDashboard({ doc: document, snapshot: SNAPSHOT, entries: readPlanetList(document), score: null, now: 0, locale: 'it', t });
  const shadow = () => document.getElementById('fut-dashboard')!.shadowRoot!;
  const goTo = (tab: string) => shadow().querySelector<HTMLButtonElement>(`.tab[data-tab="${tab}"]`)!.click();

  it('groups the running queues by body, both shipyards in one card, with the end hour and a scale that ignores months-long ones', () => {
    const now = new Date(2026, 10, 28, 12, 0).getTime();
    const hour = 3_600_000;
    const ids: string[] = [];
    const queues = {
      at: now,
      bodies: {
        '1': [
          { kind: 'research' as const, name: '', level: 0, end: now + 193 * 24 * hour },
          { kind: 'ship' as const, name: 'Incrociatore da Battaglia', level: 0, end: now + 10 * hour },
          { kind: 'ship' as const, name: 'Incrociatore da Battaglia', level: 0, end: now + 10 * hour, mecha: true as const },
        ],
        '2': [{ kind: 'ship' as const, name: 'Cannone Gauss', level: 2568, end: now + 8 * 24 * hour }],
      },
    };
    openDashboard({
      doc: document, snapshot: SNAPSHOT, entries: readPlanetList(document), score: null, now, locale: 'it', t, queues,
      bell: (r) => { ids.push(r.id); return document.createElement('button'); },
    });
    const cards = [...shadow().querySelectorAll('.qbody')];
    expect(cards).toHaveLength(2);
    expect([...cards[0]!.querySelectorAll('.qwhat b')].map((b) => b.textContent)).toEqual(['Cantiere', 'Mecha', 'Ricerca']);
    expect(cards[0]!.querySelector('.qend')!.textContent).toBe('22:00');
    expect(cards[1]!.querySelector('.qwhat')!.textContent).toBe('Cantiere 2568× Cannone Gauss');
    // 10 hours set the scale; the 8-day and 193-day queues run past it.
    expect(shadow().querySelector('.q-scale')!.textContent).toBe('barre su 12 h');
    expect(shadow().querySelectorAll('.tape.over')).toHaveLength(2);
    expect(new Set(ids).size).toBe(4);
    expect(ids).toContain(`q:1:ship:Incrociatore da Battaglia:0:${Math.round((now + 10 * hour) / 60_000)}`);
    closeDashboard(document);
  });

  it('opens on the summary in a shadow root, without the old bodies table, and closes with Escape', () => {
    open();
    expect(shadow().querySelector('.tab[aria-pressed="true"]')?.textContent).toBe('Riepilogo');
    // The account's figures are one printed score line, each labelled once (no tile grid).
    expect(shadow().querySelectorAll('.kpi')).toHaveLength(0);
    expect(shadow().querySelectorAll('.facts .fact').length).toBeGreaterThanOrEqual(3);
    expect(shadow().textContent).not.toMatch(/NaN|undefined/);
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(isDashboardOpen(document)).toBe(false);
  });

  it('the investments card leads to its own tab, with the trade rates', () => {
    open();
    expect(shadow().querySelectorAll('.card .move').length).toBeLessThanOrEqual(5);
    shadow().querySelector<HTMLButtonElement>('.head-toggle')!.click();
    expect(shadow().querySelector('.tab[aria-pressed="true"]')?.getAttribute('data-tab')).toBe('investments');
    expect(shadow().querySelectorAll('.field.rate')).toHaveLength(3);
    // The options (rates, kinds) wait behind one button; the list is one table with a header.
    expect(shadow().querySelector<HTMLElement>('.inv-opts')!.hidden).toBe(true);
    shadow().querySelector<HTMLButtonElement>('.opts-btn')!.click();
    expect(shadow().querySelector<HTMLElement>('.inv-opts')!.hidden).toBe(false);
    expect(shadow().querySelectorAll('.inv-list .inv-head')).toHaveLength(1);
    // Switching a kind off keeps it off, and the sentence over the list says so.
    const kind = () => shadow().querySelector<HTMLButtonElement>('.kinds[role="group"] button')!;
    expect(kind().getAttribute('aria-pressed')).toBe('true');
    kind().click();
    expect(kind().getAttribute('aria-pressed')).toBe('false');
    expect(shadow().querySelector('.inv-intro .inv-off')!.textContent).toContain('Metallo');
    kind().click();
    expect(shadow().querySelectorAll('.inv-row:not(.inv-head)').length).toBeGreaterThan(0);
    expect(shadow().textContent).not.toMatch(/NaN|undefined|Infinity/);
    goTo('summary');
    closeDashboard(document);
  });

  it('groups consecutive steps of the same technology: same level on several planets, or successive levels on one', () => {
    const step = (planetId: number, id = 12109, from = 6) => ({ kind: 'lfBuilding' as const, id, planetId, name: `P${planetId}`, coords: '1:1:1', from, to: from + 1, cost: { metal: 1, crystal: 1, deuterium: 0, energy: 0 }, gain: { metal: 0, crystal: 1, deuterium: 0 }, days: 1 });
    const groups = groupSteps([step(1, 12109, 5), step(1), step(1, 12109, 7), step(2), step(3), step(4, 12205), step(5), step(6, 12109, 7), step(5, 12109, 8)]);
    expect(groups.map((g) => [g.first.id, g.first.from, g.steps[g.steps.length - 1]!.to, g.steps.map((s) => s.planetId)])).toEqual([
      [12109, 5, 8, [1, 1, 1]], [12109, 6, 7, [2, 3]], [12205, 6, 7, [4]], [12109, 6, 7, [5]], [12109, 7, 8, [6]], [12109, 8, 9, [5]],
    ]);
  });

  it('re-opening does not duplicate the panel', () => {
    open();
    open();
    expect(document.querySelectorAll('#fut-dashboard')).toHaveLength(1);
    closeDashboard(document);
  });

  it('every tab renders without broken values', () => {
    open();
    for (const tab of TABS) {
      goTo(tab);
      expect(shadow().querySelector('.tab[aria-pressed="true"]')?.getAttribute('data-tab')).toBe(tab);
      expect(shadow().textContent).not.toMatch(/NaN|undefined/);
    }
    goTo('summary');
    closeDashboard(document);
  });

  it('mines tab: one row per planet with game links', () => {
    open();
    goTo('mines');
    const rows = shadow().querySelectorAll('tbody tr');
    expect(rows).toHaveLength(1);
    expect(rows[0]!.querySelector('a')?.getAttribute('href')).toContain('cp=1');
    goTo('summary');
    closeDashboard(document);
  });
});

describe('dashboard maths', () => {
  it('scrap return follows the rate and caps at 100%', () => {
    expect(scrapReturn({ 202: 10 }, 35)).toEqual({ metal: 7000, crystal: 7000, deuterium: 0 });
    expect(scrapReturn({ 202: 10 }, 105)).toEqual(scrapReturn({ 202: 10 }, 100));
    expect(scrapReturn({ 202: 10 }, 90)).toEqual({ metal: 18000, crystal: 18000, deuterium: 0 });
    expect(scrapReturn({ 202: 10 }, 100)).toEqual({ metal: 20000, crystal: 20000, deuterium: 0 });
  });
  it('names: learned beats built-in, lifeforms fall back to English', () => {
    expect(techName(1, 'it')).toBe('Miniera di metallo');
    expect(techName(1, 'it', { 1: 'Miniera M' })).toBe('Miniera M');
    expect(techName(12101, 'it')).toBe('Meditation Enclave');
    expect(techName(14218, 'de')).toBe('Kaelesh Discoverer Enhancement');
    expect(lfResearch(2)).toHaveLength(18);
  });
});

describe('ships on a body follow the fleet page', () => {
  it('a send takes its ships away, the fleet page sets what is there', async () => {
    const { applyPageShips, shipsAfterSend, fleetValue } = await import('../src/engines/account');
    const snapshot = { fetchedAt: 0, researches: {}, bodies: [{ id: 7, type: 'planet', name: '', coords: '', siblingId: null, production: { metal: 0, crystal: 0, deuterium: 0 }, resources: { metal: 0, crystal: 0, deuterium: 0 }, storage: { metal: 0, crystal: 0, deuterium: 0 }, resourcesAt: 0, levels: { '1': 30, '203': 100, '213': 5, '212': 40 } }] } as never;
    const left = shipsAfterSend({ '203': 100, '213': 5, '212': 40 }, [{ id: 203, number: 100 }, { id: 213, number: 9 }]);
    expect(left).toEqual({ '203': 0, '213': 0, '212': 40 });
    expect(applyPageShips(snapshot, 7, left)).toBe(true);
    const body = (snapshot as { bodies: { levels: Record<string, number> }[] }).bodies[0]!;
    // Flying ships gone; buildings and solar satellites untouched.
    expect(fleetValue(body)).toBe(0);
    expect(body.levels['1']).toBe(30);
    expect(body.levels['212']).toBe(40);
    // Same again: nothing changes. Back home: the value returns. Unknown body: nothing.
    expect(applyPageShips(snapshot, 7, left)).toBe(false);
    expect(applyPageShips(snapshot, 7, { '203': 100 })).toBe(true);
    expect(fleetValue(body)).toBeGreaterThan(0);
    expect(applyPageShips(snapshot, 99, { '203': 1 })).toBe(false);
  });
});

describe('scrap tab', () => {
  it('quick rates set the field and the result, the one in use pressed; the body list opens on the left', async () => {
    const { readPlanetList } = await import('../src/data/planet-list');
    const { PLANET_LIST_HTML, SNAPSHOT } = await import('./fixtures');
    const { translator } = await import('../src/core/i18n');
    document.body.innerHTML = PLANET_LIST_HTML;
    const snapshot = { ...SNAPSHOT, bodies: SNAPSHOT.bodies.map((b) => ({ ...b, levels: { ...b.levels, 202: 10 } })) };
    openDashboard({ doc: document, snapshot, entries: readPlanetList(document), score: null, now: 0, locale: 'it', t: translator('it') });
    document.getElementById('fut-dashboard')!.shadowRoot!.querySelector<HTMLButtonElement>('.tab[data-tab="scrap"]')!.click();
    // The tab redraws the window: read it again.
    const root = document.getElementById('fut-dashboard')!.shadowRoot!;
    const chips = [...root.querySelectorAll<HTMLButtonElement>('.scrap-rates .rate-chip')];
    expect(chips.map((c) => c.textContent)).toEqual(['75%', '81%', '83%', '85%', '87%', '90%']);
    chips[5]!.click();
    expect(root.querySelector<HTMLInputElement>('.scrap-bar input.rate')!.value).toBe('90');
    expect(chips.filter((c) => c.getAttribute('aria-pressed') === 'true').map((c) => c.textContent)).toEqual(['90%']);
    expect(root.querySelector('.scrap-bar .bmenu')!.classList.contains('left')).toBe(true);
    closeDashboard(document);
  });
});

describe('one page at a time', () => {
  const setup = async () => {
    const { readPlanetList } = await import('../src/data/planet-list');
    const { PLANET_LIST_HTML, SNAPSHOT } = await import('./fixtures');
    const { translator } = await import('../src/core/i18n');
    document.body.innerHTML = PLANET_LIST_HTML;
    const snapshot = { ...SNAPSHOT, bodies: SNAPSHOT.bodies.map((b) => ({ ...b, species: b.type === 'planet' ? 3 : 0, levels: { ...b.levels, 14: 10, 41: 5, 13101: 4, 13201: 3, 202: 10, 401: 20 } })) };
    openDashboard({ doc: document, snapshot, entries: readPlanetList(document), score: null, now: 0, locale: 'it', t: translator('it') });
    const root = () => document.getElementById('fut-dashboard')!.shadowRoot!;
    const go = (tab: string) => root().querySelector<HTMLButtonElement>(`.tab[data-tab="${tab}"]`)!.click();
    return { root, go };
  };

  it('Strutture: planets or moons; Forme di vita: buildings or research, switched in the title row', async () => {
    const { root, go } = await setup();
    go('facilities');
    expect(root().querySelectorAll('.table-head .seg button')).toHaveLength(3);
    expect(root().querySelectorAll('table.matrix')).toHaveLength(1);
    root().querySelector<HTMLButtonElement>('.seg button[data-scope="moon"]')!.click();
    expect(root().querySelector('.seg button[data-scope="moon"]')!.getAttribute('aria-pressed')).toBe('true');
    expect(root().querySelectorAll('table.matrix')).toHaveLength(1);
    // Orion: scanner and the seven control centre buildings, with where their levels come from.
    root().querySelector<HTMLButtonElement>('.seg button[data-scope="orion"]')!.click();
    expect(root().querySelectorAll('table.matrix thead th.col')).toHaveLength(8);
    expect(root().querySelector('.card .hint')!.textContent).toContain('Centro controllo');
    root().querySelector<HTMLButtonElement>('.seg button[data-scope="planet"]')!.click();
    go('lifeforms');
    expect(root().querySelector('.seg button[data-scope="buildings"]')!.getAttribute('aria-pressed')).toBe('true');
    expect(root().querySelectorAll('table.matrix.lf')).toHaveLength(1);
    root().querySelector<HTMLButtonElement>('.seg button[data-scope="research"]')!.click();
    expect(root().querySelector('.seg button[data-scope="research"]')!.getAttribute('aria-pressed')).toBe('true');
    expect(root().querySelectorAll('table.matrix.lf')).toHaveLength(1);
    closeDashboard(document);
  });

  it('Rottamatore: ships and defences in two tables, one total over both', async () => {
    const { root, go } = await setup();
    go('scrap');
    const tables = root().querySelectorAll('.scrap-cols table.scrap');
    expect(tables).toHaveLength(2);
    const [ship, def] = [...root().querySelectorAll<HTMLInputElement>('.scrap-cols input.qty')];
    ship!.value = '10';
    ship!.dispatchEvent(new Event('input'));
    def!.value = '20';
    def!.dispatchEvent(new Event('input'));
    // 10 small cargo (2000 M + 2000 C each) and 20 rocket launchers (2000 M each), at the rate in the field.
    const rate = Number(root().querySelector<HTMLInputElement>('.scrap-bar input.rate')!.value);
    const sum = scrapReturn({ 202: 10, 401: 20 }, rate);
    const metal = root().querySelector('.scrap-total b.m')!.textContent!;
    expect(sum.metal).toBe(Math.floor(60000 * rate / 100));
    expect(metal).toBe(`${(sum.metal / 1000).toFixed(1).replace('.', ',')}k`);
    // Planet 1 holds 38,3M of 40M metal: the return fits, and the field says so; no crystal storage known, no word.
    const [storeM, storeC] = [...root().querySelectorAll('.scrap-total .store')];
    expect(storeM!.textContent).toContain('Nel deposito');
    expect(storeC!.textContent).toBe('');
    closeDashboard(document);
  });

  it('Rottamatore: a typed 100% stays 100%, no quick rate pressed', async () => {
    const { root, go } = await setup();
    go('scrap');
    const rate = root().querySelector<HTMLInputElement>('.scrap-bar input.rate')!;
    rate.value = '100';
    rate.dispatchEvent(new Event('input'));
    const ship = root().querySelector<HTMLInputElement>('.scrap-cols input.qty')!;
    ship.value = '10';
    ship.dispatchEvent(new Event('input'));
    expect(root().querySelector('.scrap-total b.m')!.textContent).toBe('20,0k');
    expect(root().querySelectorAll('.scrap-rates .rate-chip[aria-pressed="true"]')).toHaveLength(0);
    closeDashboard(document);
  });

  it('Rottamatore: the whole fleet as one, ships only; the storage of the chosen planet, automatic from a moon', async () => {
    const { root, go } = await setup();
    go('scrap');
    const pickers = () => [...root().querySelectorAll('.scrap-bar .bpick')];
    // From the moon: its own planet's storage, chosen automatically (a moon has none of its own).
    pickers()[0]!.querySelector<HTMLButtonElement>('.bmenu button.moon')!.click();
    expect(pickers()[1]!.querySelector('.bpick-btn')!.textContent).toContain('Automatico');
    let ship = root().querySelector<HTMLInputElement>('.scrap-cols input.qty')!;
    ship.value = '10';
    ship.dispatchEvent(new Event('input'));
    expect(root().querySelector('.scrap-total .store')!.textContent).toContain('Nel deposito');
    // A planet set as storage stays chosen; the first row puts it back to automatic.
    pickers()[1]!.querySelector<HTMLButtonElement>('.bmenu button.planet')!.click();
    expect(pickers()[1]!.querySelector('.bpick-btn')!.textContent).not.toContain('Automatico');
    pickers()[1]!.querySelector<HTMLButtonElement>('.bmenu button.clear')!.click();
    expect(pickers()[1]!.querySelector('.bpick-btn')!.textContent).toContain('Automatico');
    // The whole fleet: one table (no defences), each ship type summed over every planet and moon.
    pickers()[0]!.querySelector<HTMLButtonElement>('.bmenu button.clear')!.click();
    expect(pickers()[0]!.querySelector('.bpick-btn')!.textContent).toContain('Tutta la flotta');
    expect(root().querySelectorAll('.scrap-cols table.scrap')).toHaveLength(1);
    ship = root().querySelector<HTMLInputElement>('.scrap-cols input.qty')!;
    expect(ship.max).toBe('20');
    // Back to one body for the other tests (the choice lives while the page does).
    pickers()[0]!.querySelector<HTMLButtonElement>('.bmenu button.planet')!.click();
    closeDashboard(document);
  });
});

describe('Project Orion levels in the facilities tab', () => {
  it('levels seen on the Orion page fill in what accountInfo lacks, the higher of the two wins', async () => {
    const { withSeenLevels } = await import('../src/engines/account');
    const bodies: { id: number; levels: Record<string, number> }[] = [{ id: 1, levels: { '14': 10, '45': 20 } }, { id: 2, levels: {} }, { id: 3, levels: { '4001': 2 } }];
    const seen = { '1': { '45': 18, '4001': 3, '4002': 0, '1': 99 }, '2': { '4007': 11 } };
    const out = withSeenLevels(bodies, seen, [45, 4001, 4002, 4007]);
    // Planet 1: scanner from the snapshot (higher), recovery centre from the page; other ids untouched.
    expect(out[0]!.levels).toEqual({ '14': 10, '45': 20, '4001': 3 });
    expect(out[1]!.levels).toEqual({ '4007': 11 });
    // Never seen: the snapshot stays as it is; the stored bodies are not changed.
    expect(out[2]!.levels).toEqual({ '4001': 2 });
    expect(bodies[0]!.levels).toEqual({ '14': 10, '45': 20 });
  });
});

describe('history chart axis', () => {
  const fmt = (v: number) => formatUnits(v, 'it');
  it('keeps the usual figures when they differ', () => {
    expect(axisEnds(1.2e9, 2.1e9, fmt, 'it')).toEqual(['1,2G', '2,1G']);
  });
  it('adds decimals, in the top figure\'s unit, when both ends round alike (points that barely moved)', () => {
    expect(axisEnds(2.0635e9, 2.0812e9, fmt, 'it')).toEqual(['2,06G', '2,08G']);
    // Still alike at three decimals (2,064G both): four.
    expect(axisEnds(2.0635e9, 2.0641e9, fmt, 'it')).toEqual(['2,0635G', '2,0641G']);
  });
});

describe('the links tab', () => {
  const root = () => document.getElementById('fut-dashboard')!.shadowRoot!;
  const open = (snapshot: typeof SNAPSHOT | null) => {
    openDashboard({ doc: document, t, locale: 'it', snapshot, entries: readPlanetList(document), now: 0 } as unknown as Parameters<typeof openDashboard>[0]);
    root().querySelector<HTMLButtonElement>('.tab[data-tab="links"]')!.click();
  };
  afterEach(() => {
    root().querySelector<HTMLButtonElement>('.tab[data-tab="summary"]')!.click();
    closeDashboard(document);
  });

  it('keeps the nine addresses the targets bar had, each opening a new tab', () => {
    open(SNAPSHOT);
    const links = [...root().querySelectorAll<HTMLAnchorElement>('a.lk')];
    expect(links.map((a) => a.href).sort()).toEqual([
      'https://forum.origin.ogame.gameforge.com/forum/board/13-tolerated-tools/',
      'https://forum.origin.ogame.gameforge.com/forum/thread/153-lifeforms-faq/?postID=401#post401',
      'https://i.rivnull.de/human-v2.png', 'https://i.rivnull.de/kaelesh-v2.png', 'https://i.rivnull.de/mecha-v2.png', 'https://i.rivnull.de/rocktal-v2.png',
      'https://ogameutilities.it/', 'https://ovalue.net/', 'https://proxyforgame.com/',
    ]);
    for (const a of links) expect([a.target, a.rel]).toEqual(['_blank', 'noopener noreferrer']);
    // Nine drawings, all different.
    expect(new Set(links.map((a) => a.querySelector('svg')!.innerHTML)).size).toBe(9);
  });

  it('asks nothing of those sites, and is there before the first sync too', () => {
    const fetched = vi.spyOn(globalThis, 'fetch');
    open(null);
    expect(root().querySelectorAll('a.lk')).toHaveLength(9);
    // No picture, sheet or font of theirs: the address is only in the link.
    expect(root().querySelector('.tab-body')!.querySelectorAll('img, iframe, link, image, use')).toHaveLength(0);
    expect(root().querySelector('.tab-body')!.innerHTML).not.toMatch(/url\(/);
    expect(fetched).not.toHaveBeenCalled();
    fetched.mockRestore();
  });
});

describe('figures written one way', () => {
  const root = () => document.getElementById('fut-dashboard')!.shadowRoot!;
  const show = (over: Partial<Parameters<typeof openDashboard>[0]>, tab: string) => {
    openDashboard({ doc: document, snapshot: SNAPSHOT, entries: readPlanetList(document), score: null, now: 0, locale: 'it', t, ...over });
    root().querySelector<HTMLButtonElement>(`.tab[data-tab="${tab}"]`)!.click();
  };
  afterEach(() => closeDashboard(document));

  it('groups thousands under 10,000 too, and one kind of minus', () => {
    show({ score: { points: 9876, rank: 1180, of: 2553, at: 0 } }, 'summary');
    expect(root().querySelector('.facts')!.textContent).toContain('9.876 punti');
    expect(root().querySelector('.facts')!.textContent).toContain('1.180° su 2.553');
    const day = 86_400_000;
    const history = [0, 1].map((i) => ({ at: i * day, day: `1970-01-0${i + 1}`, points: 50_000 - i * 4200, rank: 1177 + i * 3, prodDay: 10, fleet: 10 }));
    show({ history, now: day }, 'history');
    const kpi = root().querySelector('.kpi')!.textContent!;
    expect(kpi).toContain('Ultimo giorno');
    expect(kpi).toContain('−4.200');
    expect(kpi).not.toContain('-');
    expect(root().querySelector('table.history')!.textContent).toContain('1.180');
  });

  it('days left in the player\'s language', async () => {
    const { remaining, remainingShort } = await import('../src/modules/planet-menu');
    expect(remaining(500 * 3_600_000, 0, 'g')).toBe('20g 20h');
    expect(remainingShort(500 * 3_600_000, 0, 'g')).toBe('20g');
  });

  it('with no income the scale still holds the next rung', () => {
    const idle = { ...SNAPSHOT, bodies: SNAPSHOT.bodies.map((b) => ({ ...b, production: { ...b.production, metal: 0, crystal: 0, deuterium: 0 } })) };
    show({ snapshot: idle }, 'summary');
    const rung = [...root().querySelectorAll('.prod')].find((p) => p.querySelector('.next'))!;
    expect(rung).toBeTruthy();
    expect(root().querySelector('.scale')!.textContent).not.toBe('02550');
    expect(rung.querySelector('.track i.gh')).toBeTruthy();
  });

  it('marks the best level when a body is behind it, nothing when all are even', () => {
    expect(bestLevel([10, 10, 9])).toBe(10);
    expect(bestLevel([10, 9, 9])).toBe(10);
    expect(bestLevel([7, 7])).toBe(-1);
    expect(bestLevel([0, 0])).toBe(-1);
    expect(bestLevel([])).toBe(-1);
  });

  it('the note on guessed research stays off the buildings page', () => {
    show({}, 'lifeforms');
    root().querySelector<HTMLButtonElement>('[data-scope="buildings"]')!.click();
    expect(root().textContent).not.toContain(t('dash.lfHint'));
  });

  it('no sentence ends with two full stops', async () => {
    for (const lang of ['it', 'en', 'fr', 'de']) {
      const words = (await import(`../src/i18n/${lang}.json`)).default as Record<string, string>;
      expect(Object.entries(words).filter(([, v]) => /[^.]\.\.$/.test(v)).map(([k]) => k)).toEqual([]);
    }
  });
});

describe('one window for every tab', () => {
  const root = () => document.getElementById('fut-dashboard')!.shadowRoot!;
  // Every body with a few ships: the Rottamatore has something to count.
  const withUnits = { ...SNAPSHOT, bodies: SNAPSHOT.bodies.map((b) => ({ ...b, levels: { ...b.levels, 202: 10 } })) };
  const go = (tab: string) => root().querySelector<HTMLButtonElement>(`.tab[data-tab="${tab}"]`)!.click();
  const history = [0, 1].map((i) => ({ at: i * 86_400_000, day: `1970-01-0${i + 1}`, points: 5 + i, rank: 3, prodDay: 10, fleet: 10 }));
  beforeEach(() => openDashboard({ doc: document, snapshot: withUnits, entries: readPlanetList(document), score: { points: 5, rank: 1, of: 2, at: 0 }, history, now: 86_400_000, locale: 'it', t }));
  afterEach(() => closeDashboard(document));

  it('the result on the left where there is one; the planet tables keep the whole width', () => {
    for (const tab of ['summary', 'investments', 'history', 'scrap']) {
      go(tab);
      expect(root().querySelectorAll('.pair > .side .card').length, tab).toBeGreaterThan(0);
      expect(root().querySelectorAll('.pair > .main .card').length, tab).toBeGreaterThan(0);
    }
    for (const tab of ['mines', 'facilities', 'lifeforms', 'ships', 'defence', 'links']) {
      go(tab);
      expect(root().querySelector('.pair'), tab).toBeNull();
    }
  });

  it('a choice keeps the place in the sheet and the keyboard; another tab starts from the top', () => {
    go('investments');
    root().querySelector<HTMLElement>('.tab-body')!.scrollTop = 120;
    const kind = root().querySelector<HTMLButtonElement>('.kind')!;
    const key = kind.dataset.key;
    kind.focus();
    kind.click();
    expect(root().querySelector('.tab-body')!.scrollTop).toBe(120);
    expect((root().activeElement as HTMLElement).dataset.key).toBe(key);
    root().querySelector<HTMLButtonElement>('.kind')!.click();
    go('mines');
    expect(root().querySelector('.tab-body')!.scrollTop).toBe(0);
  });
});
