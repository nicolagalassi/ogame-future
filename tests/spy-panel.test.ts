// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { loadServerDataOnPageLoad, parseServerData, SERVER_DATA_KEY } from '../src/data/server-data';
import { NetworkGuard } from '../src/core/guard';
import { MemoryStore, Store } from '../src/core/storage';
import { converterLink, fleetSimPrefill, SIM_KEY, simLink, simPrefill } from '../src/engines/sim-links';
import { columnOrder, mountSpyPanel, moveColumn, SPY_PANEL_ID, SPY_SHARED_KEY, universeOf } from '../src/modules/messages/spy-table';
import { SPY_BOARD_KEY } from '../src/engines/raids';
import { EVENTS_KEY } from '../src/data/events';
import { translator } from '../src/core/i18n';
import { DEFAULT_HIGHLIGHTS, highlights, SPY_HIGHLIGHT_KEY, tierFor } from '../src/modules/messages/spy-highlight';

const XML = '<?xml version="1.0"?><serverData><galaxies>7</galaxies><systems>299</systems><donutGalaxy>0</donutGalaxy><donutSystem>1</donutSystem><speedFleetWar>3</speedFleetWar><speedFleetPeaceful>6</speedFleetPeaceful></serverData>';

describe('universe settings', () => {
  it('reads size, donut and speeds from serverData.xml', () => {
    expect(parseServerData(XML, 5)).toEqual({ at: 5, galaxies: 7, systems: 299, donutGalaxy: false, donutSystem: true, speedFleetWar: 3, speedFleetPeaceful: 6 });
    expect(parseServerData('An error has occured!', 5)).toBeNull();
  });

  it('asks the public API on page load without cookies, then keeps it a week', async () => {
    const fetchImpl = vi.fn(async (_u: string, _i?: RequestInit) => new Response(XML));
    const guard = new NetworkGuard(fetchImpl, 'https://s1-it.ogame.gameforge.com');
    const store = new Store(new MemoryStore(), 'x');
    await loadServerDataOnPageLoad({ guard, store, origin: 'https://s1-it.ogame.gameforge.com', now: 1 });
    await loadServerDataOnPageLoad({ guard, store, origin: 'https://s1-it.ogame.gameforge.com', now: 2 });
    expect(fetchImpl).toHaveBeenCalledOnce();
    expect(fetchImpl.mock.calls[0]![1]?.credentials).toBe('omit');
    expect(universeOf(document, store.get(SERVER_DATA_KEY, null))).toMatchObject({ galaxies: 7, systems: 299, donutGalaxy: false, fleetSpeed: 3 });
  });
});

describe('simulator and converter links', () => {
  it('puts the report key and the attacker research in the links', () => {
    const prefill = simPrefill('s808-en', { coords: '1:473:7', researches: { 109: 20, 110: 18, 115: 21 }, classId: 2 }, '1:476:11');
    const data = JSON.parse(atob(prefill));
    expect(data.settings.server).toBe('s808-en');
    expect(data[0][0].planet).toEqual({ galaxy: '1', system: '473', position: '7' });
    expect(data[0][0].research[109].level).toBe(22);
    expect(data[0][0].research[115].level).toBe(21);
    expect(data[1][0].planet.position).toBe('11');
    // Same shape as OGLight: tool, language, report key, prefill.
    expect(simLink('osims', 'sr-en-808-ab', 'it', prefill)).toBe(`https://www.ogameutilities.it/Osims/it?SR_KEY=sr-en-808-ab#prefill=${prefill}`);
    expect(simLink('ogametools', 'sr-en-808-ab', 'us', prefill)).toMatch(/^https:\/\/simulator\.ogame-tools\.com\/en\?SR_KEY=sr-en-808-ab#prefill=/);
    expect(converterLink('cr-en-808-cd', 'us')).toBe('https://ogotcha.oplanet.eu/en?CR_KEY=cr-en-808-cd');
  });
});

describe('simulator prefill, as OGLight fills it', () => {
  it('adds the General lifeform boost, the Warriors level, the class booster and the ship bonuses', () => {
    const ship = { weapon: 0.1, shield: 0.2, armor: 0.3, cargo: 0.4, speed: 0.05, fuel: -0.08 };
    const data = JSON.parse(atob(simPrefill('s269-it', { coords: '1:2:3', researches: { 109: 20 }, classId: 2, allianceClass: 1, lf: { ships: { 207: ship }, classBooster: { 2: 0.52 } } }, '4:5:6')));
    const me = data[0][0];
    // 20 + 2 (General) + 1 (52% booster: one more per 50%) + 1 (Warriors).
    expect(me.research[109].level).toBe(24);
    expect(me.allianceClass).toBe(1);
    expect(me.lifeformBonuses.CharacterClassBooster).toEqual({ 2: 0.52 });
    expect(me.lifeformBonuses.BaseStatsBooster[207]).toEqual({ weapon: 0.1, shield: 0.2, armor: 0.3, cargo: 0.4, speed: 0.05 });
    expect(me.lifeformBonuses.ShipFuelConsumption).toBe(0.08);
  });
});

describe('a fleet seen in the event list or the phalanx, in the simulator', () => {
  const fleet = { origin: '2:100:5', destination: '1:473:7', ships: { 204: 300, 207: 12, 202: 0 }, cargo: { metal: 10, crystal: 20, deuterium: 30 } };
  const player = { coords: '1:473:7', researches: { 109: 20 }, classId: 0 };
  const read = (s: string) => JSON.parse(atob(s));

  it('coming at a body of the player: it attacks, the player defends there with ships and defences', () => {
    const d = read(fleetSimPrefill('s808-en', fleet, player, 'defend', { ships: { 213: 5 }, defence: { 401: 100, 402: 0 } }));
    expect(d[0][0].planet).toEqual({ galaxy: '2', system: '100', position: '5' });
    expect(d[0][0].ships).toEqual({ 204: { count: 300 }, 207: { count: 12 } });
    expect(d[1][0].planet).toEqual({ galaxy: '1', system: '473', position: '7' });
    expect(d[1][0].research[109].level).toBe(20);
    expect(d[1][0].ships).toEqual({ 213: { count: 5 } });
    expect(d[1][0].defence).toEqual({ 401: { count: 100 } });
  });

  it('anyone else s fleet: the player attacks it where it lands, its cargo is the loot', () => {
    const d = read(fleetSimPrefill('s808-en', fleet, player, 'hit'));
    expect(d[0][0].ships).toBeUndefined();
    expect(d[1][0].planet).toEqual({ galaxy: '1', system: '473', position: '7' });
    expect(d[1][0].ships).toEqual({ 204: { count: 300 }, 207: { count: 12 } });
    expect(d[1][0].resources).toEqual({ metal: 10, crystal: 20, deuterium: 30 });
  });
});

describe('spy panel in the inbox', () => {
  it('sits above the reports on the Espionage tab only', () => {
    document.body.innerHTML = '<div data-subtab-id="20" class="active"></div><div id="messages"><div class="messagesHolder"></div></div>';
    const store = new Store(new MemoryStore(), 'x');
    store.set(SPY_BOARD_KEY, { '1:476:11': { key: '1:476:11', id: '9', at: 1000, coords: '1:476:11', moon: false, playerId: 5, playerName: 'Bob', statuses: ['inactive'], activity: 60, res: { metal: 1e6, crystal: 0, deuterium: 0 }, loot: 0.5, fleetValue: 0, defValue: 0, apiKey: 'sr-en-808-ab' } });
    const o = { doc: document, store, t: translator('it'), locale: 'it', now: () => 61_000, spy: { bases: [{ id: 1, name: 'Home', coords: '1:473:7', moon: false }], researches: {}, classId: 0, server: 's808-en', lang: 'it' } };
    mountSpyPanel(o);
    const panel = document.getElementById(SPY_PANEL_ID)!;
    expect(panel.nextElementSibling?.className).toBe('messagesHolder');
    expect(panel.querySelectorAll('.fut-sp-list .fut-sp-row')).toHaveLength(1);
    // Columns as OGLight: number, age, activity, coords, name, loot, fleet, defence, actions.
    expect(Array.from(panel.querySelectorAll('.fut-sp-cols .fut-sp-h')).map((h) => h.textContent)).toEqual(['#', 'Età', 'Att.', 'Coord.', 'Nome', 'Bottino', 'Flotta', 'Difesa', '']);
    // Loot is the resources you can carry away (1M × 50%).
    expect(panel.querySelector('.fut-sp-list .fut-sp-row .fut-sp-loot')?.textContent).toBe('500k');
    expect(panel.querySelector('.fut-sp-foot .fut-sp-r')?.textContent).toBe('500k');
    // The name opens the full report in the game's own window.
    const name = panel.querySelector<HTMLAnchorElement>('a.fut-sp-name')!;
    expect(name.classList.contains('overlay')).toBe(true);
    expect(name.href).toContain('component=messagedetails&messageId=9');
    // Icons: next raids, attack, one Simulate (the picked tool), remove.
    const acts = panel.querySelector('.fut-sp-list .fut-sp-acts')!;
    expect(Array.from(acts.querySelectorAll('button')).map((b) => b.classList[1])).toEqual(['fut-sp-more', 'fut-sp-attack', 'fut-sp-sim', 'fut-sp-del']);
    // The day's 6 raids: 50% of what is left each time; every ship count opens Fleet with those ships.
    acts.querySelector<HTMLButtonElement>('.fut-sp-more')!.click();
    expect(Array.from(document.querySelectorAll('.fut-sp-wgrid b')).map((x) => x.textContent)).toEqual(['500k', '250k', '125k', '62,5k', '31,3k', '15,6k']);
    const counts = Array.from(document.querySelectorAll<HTMLAnchorElement>('.fut-sp-wgrid a.cnt'));
    // Large cargo, small cargo and Pathfinder (Nicola, 2026-12-22), at their base load without the fleet page's data.
    expect(counts.map((a) => a.textContent)).toEqual(['20', '10', '5', '3', '2', '1', '100', '50', '25', '13', '7', '4', '50', '25', '13', '7', '4', '2']);
    expect(counts[12]!.getAttribute('href')).toContain('&am219=50');
    // The age's clock time: on the age (hover, a tap on a phone) and in the opened row.
    // And 15 minutes later, when the planet's activity is back to 15 (Nicola, 2026-12-22): the report at 1 s, so 15:01 later.
    const spied = /^Spiato alle \d\d:(\d\d):01 · \+15 min alle \d\d:(\d\d):01 \(1 min fa\)$/;
    expect(panel.querySelectorAll('.fut-sp-list .fut-sp-row > .fut-sp-c')[1]!.getAttribute('title')).toMatch(spied);
    // In the opened row the later time only, on one line with the rest.
    expect(document.querySelector('.fut-sp-wres .when')!.textContent).toMatch(/^\+15 min alle \d\d:\d\d:01$/);
    const [, m0, m15] = panel.querySelectorAll('.fut-sp-list .fut-sp-row > .fut-sp-c')[1]!.getAttribute('title')!.match(spied)!;
    expect((Number(m15) - Number(m0) + 60) % 60).toBe(15);
    expect(counts[1]!.getAttribute('href')).toBe('/game/index.php?page=ingame&component=fleetdispatch&galaxy=1&system=476&position=11&type=1&mission=1&am203=10');
    expect(counts[6]!.getAttribute('href')).toContain('&am202=100');
    // Columns move: the name goes first.
    store.set('spy.view', { cols: ['target', 'age', 'act', 'coords', 'loot', 'fleet', 'def'] });
    mountSpyPanel(o);
    expect(document.querySelector('.fut-sp-cols .fut-sp-c:nth-child(2) .fut-sp-h')?.textContent).toBe('Nome');
    expect(acts.querySelector('.fut-sp-sim')?.getAttribute('title')).toContain('Osims');
    store.set(SIM_KEY, 'ogametools');
    mountSpyPanel(o);
    expect(document.querySelector('.fut-sp-sim')?.getAttribute('title')).toContain('OGame Simulator');
    mountSpyPanel(o);
    expect(document.querySelectorAll(`#${SPY_PANEL_ID}`)).toHaveLength(1);
    document.querySelector('[data-subtab-id="20"]')!.classList.remove('active');
    mountSpyPanel(o);
    expect(document.getElementById(SPY_PANEL_ID)).toBeNull();
  });
});

describe('own attacks in the spy table', () => {
  it('lights the sword of a target an own attack is flying to, with the count; redraws when the event list lands', () => {
    document.body.innerHTML = '<div data-subtab-id="20" class="active"></div><div id="messages"><div class="messagesHolder"></div></div>';
    const store = new Store(new MemoryStore(), 'x');
    const entry = (coords: string, moon: boolean, name: string) => ({ key: `${coords}${moon ? 'm' : ''}`, id: coords, at: 1000, coords, moon, playerId: 5, playerName: name, statuses: ['inactive', 'vacation'], activity: 60, res: { metal: 1e6, crystal: 0, deuterium: 0 }, loot: 0.5, fleetValue: 0, defValue: 0 });
    store.set(SPY_BOARD_KEY, { a: entry('1:476:11', false, 'Bob'), b: entry('1:476:12', true, 'Carla') });
    const o = { doc: document, store, t: translator('it'), locale: 'it', now: () => 61_000, spy: { bases: [{ id: 1, name: 'Home', coords: '1:473:7', moon: false }], researches: {}, classId: 0, server: 's808-en', lang: 'it' } };
    mountSpyPanel(o);
    expect(document.querySelectorAll('.fut-sp-attack.going, .fut-sp-attack.back')).toHaveLength(0);
    const place = (coords: string, type: 'planet' | 'moon') => ({ coords, type });
    store.set(EVENTS_KEY, { readAt: 61_000, list: [
      { mission: 1, side: 'own', back: false, arrival: 120_000, from: place('1:473:7', 'planet'), to: place('1:476:11', 'planet'), ships: 30 },
      { mission: 1, side: 'own', back: false, arrival: 90_000, from: place('1:473:7', 'planet'), to: place('1:476:11', 'planet'), ships: 10 },
      { mission: 1, side: 'own', back: true, arrival: 200_000, from: place('1:473:7', 'planet'), to: place('1:476:12', 'moon'), ships: 8 },
    ] });
    mountSpyPanel(o);
    const rows = [...document.querySelectorAll<HTMLElement>('.fut-sp-list .fut-sp-row')];
    const bob = rows.find((r) => r.textContent?.includes('Bob'))!;
    const carla = rows.find((r) => r.textContent?.includes('Carla'))!;
    expect(bob.classList.contains('raid-going')).toBe(true);
    const sword = bob.querySelector<HTMLButtonElement>('.fut-sp-attack')!;
    expect(sword.classList.contains('going')).toBe(true);
    expect(sword.querySelector('.fut-sp-raidn')?.textContent).toBe('2');
    expect(sword.title).toMatch(/^In volo: 2 attacchi tuoi, il primo arriva alle /);
    expect(carla.querySelector('.fut-sp-attack')!.classList.contains('back')).toBe(true);
    expect(carla.querySelector<HTMLElement>('.fut-sp-attack')!.title).toMatch(/^Attaccato: una tua flotta in rientro/);
    // The name comes first; the status chips sit after it and its tooltip lists them too.
    const line = bob.querySelector('.fut-sp-wholine')!;
    expect(line.firstElementChild?.classList.contains('fut-sp-name')).toBe(true);
    expect(line.querySelector<HTMLElement>('.fut-sp-name')!.title).toContain('v · i');
    // Vacation first: it is never the chip that runs out of room.
    expect([...line.querySelectorAll('.fut-sp-st')].map((c) => c.textContent)).toEqual(['v', 'i']);
  });
});

describe('saving a report to PTRE', () => {
  it('one click saves that report; the mark stays, a refusal shows PTRE\'s words', async () => {
    document.body.innerHTML = '<div data-subtab-id="20" class="active"></div><div id="messages"><div class="messagesHolder"></div></div>';
    const store = new Store(new MemoryStore(), 'x');
    store.set('ptre.teamKey', 'TM-AAAA-BBBB-CCCC-DDDD');
    store.set(SPY_BOARD_KEY, { '1:476:11': { key: '1:476:11', id: '9', at: 1000, coords: '1:476:11', moon: false, playerId: 5, playerName: 'Bob', statuses: [], activity: 60, res: { metal: 1e6, crystal: 0, deuterium: 0 }, loot: 0.5, fleetValue: 0, defValue: 0, apiKey: 'sr-en-808-ab' } });
    const answers = [{ ok: false, message: 'Bad key' }, { ok: true, message: 'ok' }];
    const ptre = vi.fn(async () => answers.shift()!);
    const spy = { bases: [], researches: {}, classId: 0, server: 's808-en', lang: 'it' };
    const o = { doc: document, store, t: translator('it'), locale: 'it', now: () => 61_000, spy: { ...spy, ptre } };
    mountSpyPanel(o);
    const button = () => document.querySelector<HTMLButtonElement>('.fut-sp-ptre')!;
    expect(button().title).toBe('Salva su PTRE');
    button().click();
    await vi.waitFor(() => expect(button().classList.contains('bad')).toBe(true));
    expect(ptre).toHaveBeenCalledWith('sr-en-808-ab');
    expect(button().title).toContain('Bad key');
    button().click();
    await vi.waitFor(() => expect(button().classList.contains('ok')).toBe(true));
    expect(button().title).toBe('Salvato su PTRE');
    // Without a team key there is no button: removed in Settings, gone on the next draw.
    mountSpyPanel({ ...o, spy });
    expect(document.querySelector('.fut-sp-ptre')).toBeNull();
    store.delete('ptre.teamKey');
    mountSpyPanel(o);
    expect(document.querySelector('.fut-sp-ptre')).toBeNull();
  });
});

describe('spy table columns', () => {
  it('moves columns and rejects a broken saved order', () => {
    expect(moveColumn(['age', 'act', 'coords', 'target', 'loot', 'fleet', 'def'], 'def', 'age')).toEqual(['def', 'age', 'act', 'coords', 'target', 'loot', 'fleet']);
    expect(moveColumn(['age', 'act', 'coords', 'target', 'loot', 'fleet', 'def'], 'age', 'act')).toEqual(['act', 'age', 'coords', 'target', 'loot', 'fleet', 'def']);
    expect(columnOrder(['age', 'age'])).toHaveLength(7);
  });
});

describe('reports shared by the alliance', () => {
  it('are marked and can be left out of the table', () => {
    document.body.innerHTML = '<div data-subtab-id="20" class="active"></div><div id="messages"><div class="messagesHolder"></div></div>';
    const store = new Store(new MemoryStore(), 'x');
    const entry = { at: 1000, moon: false, playerId: 5, statuses: [], activity: 60, res: { metal: 1e6, crystal: 0, deuterium: 0 }, loot: 0.5, fleetValue: 0, defValue: 0 };
    store.set(SPY_BOARD_KEY, {
      '1:1:1': { ...entry, key: '1:1:1', id: '1', coords: '1:1:1', playerName: 'Mine' },
      '2:2:2': { ...entry, key: '2:2:2', id: '2', coords: '2:2:2', playerName: 'Ally', shared: true },
    });
    const o = { doc: document, store, t: translator('it'), locale: 'it', now: () => 61_000, spy: { bases: [], researches: {}, classId: 0, server: 's269-it', lang: 'it' } };
    mountSpyPanel(o);
    expect(document.querySelectorAll('.fut-sp-list .fut-sp-row')).toHaveLength(2);
    expect(document.querySelectorAll('.st-shared')).toHaveLength(1);
    // Removing a target keeps the keyboard in the table, on the next remove button.
    document.querySelector<HTMLButtonElement>('.fut-sp-list .fut-sp-del')!.click();
    expect(document.querySelectorAll('.fut-sp-list .fut-sp-row')).toHaveLength(1);
    expect(document.activeElement?.classList.contains('fut-sp-del')).toBe(true);
    store.set(SPY_BOARD_KEY, { '1:1:1': { ...entry, key: '1:1:1', id: '1', coords: '1:1:1', playerName: 'Mine' }, '2:2:2': { ...entry, key: '2:2:2', id: '2', coords: '2:2:2', playerName: 'Ally', shared: true } });
    store.set(SPY_SHARED_KEY, false);
    mountSpyPanel(o);
    expect(Array.from(document.querySelectorAll('.fut-sp-name')).map((n) => n.textContent)).toEqual(['Mine']);
  });
});

describe('combat report summary', () => {
  it('links the converter with the report key', async () => {
    const { summaryFor } = await import('../src/modules/messages');
    const box = summaryFor(document, { kind: 'combat', id: '1', at: 0, coords: '1:2:3', attacker: true, winner: 'won', loot: { metal: 0, crystal: 0, deuterium: 0 }, lost: {}, foeLost: {}, foe: '', debris: { metal: 0, crystal: 0, deuterium: 0 }, apiKey: 'cr-en-808-cd' }, { locale: 'it', t: translator('it'), ships: {} })!;
    const a = box.querySelector<HTMLAnchorElement>('a.fut-msg-link')!;
    expect(a.href).toBe('https://ogotcha.oplanet.eu/it?CR_KEY=cr-en-808-cd');
    expect(a.target).toBe('_blank');
    expect(a.textContent).toBe('Convertitore');
  });
});

describe('removing a target from the table', () => {
  it('lists every report of a target (Nicola, 2026-12-06): the older dimmed, the loot counted once', async () => {
    document.body.innerHTML = '<div data-subtab-id="20" class="active"></div><div id="messages"><div class="messagesHolder"></div></div>';
    const store = new Store(new MemoryStore(), 'all');
    const entry = { key: '2:12:8:m', coords: '2:12:8', moon: true, playerId: 5, playerName: 'Solo', statuses: [], activity: 60, res: { metal: 2e6, crystal: 0, deuterium: 0 }, loot: 0.5, fleetValue: 0, defValue: 0 };
    store.set(SPY_BOARD_KEY, { '1': { ...entry, id: '1', at: 1000 }, '2': { ...entry, id: '2', at: 2000 }, '3': { ...entry, id: '3', at: 3000 } });
    mountSpyPanel({ doc: document, store, t: translator('it'), locale: 'it', now: () => 61_000, spy: { bases: [], researches: {}, classId: 0, server: 's269-it', lang: 'it' } });
    const rows = [...document.querySelectorAll<HTMLElement>('.fut-sp-list .fut-sp-row')];
    expect(rows).toHaveLength(3);
    expect(rows.filter((r) => r.classList.contains('old'))).toHaveLength(2);
    expect(rows.find((r) => r.classList.contains('old'))!.title).toContain('più recente');
    expect(document.querySelector('.fut-sp-title span')!.textContent).toBe('3 spiate · bottino 1,0M');
  });

  it('deletes its report in the inbox with the game button and keeps it off the next reading', async () => {
    const { SPY_DISMISSED_KEY } = await import('../src/engines/raids');
    document.body.innerHTML = '<div data-subtab-id="20" class="active"></div><div id="messages"><div class="messagesHolder">'
      + '<div class="msg" data-msg-id="7"><div class="msgHead"><div class="msgHeadItem delActions"><button class="msgDeleteBtn"></button></div></div></div></div></div>';
    let deleted = 0;
    document.querySelector('.msgDeleteBtn')!.addEventListener('click', () => deleted++);
    const store = new Store(new MemoryStore(), 'del');
    const entry = { at: 1000, moon: false, playerId: 5, statuses: [], activity: 60, res: { metal: 1e6, crystal: 0, deuterium: 0 }, loot: 0.5, fleetValue: 0, defValue: 0 };
    store.set(SPY_BOARD_KEY, { '1:1:1': { ...entry, key: '1:1:1', id: '7', coords: '1:1:1', playerName: 'Mine' } });
    mountSpyPanel({ doc: document, store, t: translator('it'), locale: 'it', now: () => 61_000, spy: { bases: [], researches: {}, classId: 0, server: 's269-it', lang: 'it' } });
    const del = document.querySelector<HTMLButtonElement>('.fut-sp-list .fut-sp-del')!;
    expect(del.getAttribute('aria-label') ?? del.title).toContain('cancella il messaggio');
    del.click();
    expect(deleted).toBe(1);
    // The report is removed by its id (the board here was saved by target, before 2026-12-06).
    expect(store.get<Record<string, number>>(SPY_DISMISSED_KEY, {})).toEqual({ '7': 1000 });
    expect(store.get(SPY_BOARD_KEY, {})).toEqual({});
  });
});

describe('spy table highlights', () => {
  it('reads the saved thresholds, lowest first, and falls back to the default for a column saved badly', () => {
    expect(highlights(null)).toEqual(DEFAULT_HIGHLIGHTS);
    const h = highlights({ loot: [{ min: 5e9, color: 'red' }, { min: 1e9, color: 'green' }], fleet: [{ min: -1, color: 'red' }] });
    expect(h.loot).toEqual([{ min: 1e9, color: 'green' }, { min: 5e9, color: 'red' }]);
    expect(h.fleet).toEqual(DEFAULT_HIGHLIGHTS.fleet);
    expect(highlights({ loot: [{ min: 1, color: 'pink' }] }).loot).toEqual(DEFAULT_HIGHLIGHTS.loot);
    expect(highlights({ loot: [] }).loot).toEqual([]);
  });

  it('takes the highest threshold reached; a hidden fleet (-1) never matches', () => {
    const tiers = [{ min: 5e9, color: 'red' as const }, { min: 1e9, color: 'yellow' as const }];
    expect(tierFor(999_999_999, tiers)).toBeNull();
    expect(tierFor(1e9, tiers)?.color).toBe('yellow');
    expect(tierFor(7e9, tiers)?.color).toBe('red');
    expect(tierFor(-1, [{ min: 1, color: 'red' }])).toBeNull();
  });

  it('colours the loot and fleet cells past their thresholds and redraws when the settings change', () => {
    document.body.innerHTML = '<div data-subtab-id="20" class="active"></div><div id="messages"><div class="messagesHolder"></div></div>';
    const store = new Store(new MemoryStore(), 'x');
    const entry = (key: string, metal: number, fleetValue: number) => ({ key, id: key, at: 1000, coords: key, moon: false, playerId: 5, playerName: 'Bob', statuses: [], activity: 60, res: { metal, crystal: 0, deuterium: 0 }, loot: 0.5, fleetValue, defValue: 0, apiKey: '' });
    store.set(SPY_BOARD_KEY, { '1:1:1': entry('1:1:1', 12e9, 3e9), '1:1:2': entry('1:1:2', 4e9, -1), '1:1:3': entry('1:1:3', 1e6, 0) });
    const o = { doc: document, store, t: translator('it'), locale: 'it', now: () => 61_000, spy: { bases: [], researches: {}, classId: 0, server: 's808-en', lang: 'it' } };
    mountSpyPanel(o);
    const cells = (sel: string) => Array.from(document.querySelectorAll(`#${SPY_PANEL_ID} .fut-sp-list .fut-sp-row`)).map((r) => r.querySelectorAll('.fut-sp-r')[sel === 'loot' ? 0 : 1]!);
    // Default thresholds: loot 6G red, 2G yellow, 500k none; fleet 3G yellow, hidden none.
    expect(cells('loot').map((c) => [c.textContent, c.className.match(/hl-(\w+)/)?.[1] ?? ''])).toEqual([['6,0G', 'red'], ['2,0G', 'yellow'], ['500k', '']]);
    expect(cells('fleet').map((c) => c.className.match(/hl-(\w+)/)?.[1] ?? '')).toEqual(['yellow', '', '']);
    // The tier replaces the warm colour of a non-zero fleet.
    expect(cells('fleet')[0]!.classList.contains('warm')).toBe(false);
    expect(cells('fleet')[1]!.textContent).toBe('?');
    store.set(SPY_HIGHLIGHT_KEY, { loot: [{ min: 100, color: 'green' }], fleet: [] });
    mountSpyPanel(o);
    expect(cells('loot').map((c) => c.className.match(/hl-(\w+)/)?.[1] ?? '')).toEqual(['green', 'green', 'green']);
    expect(document.querySelectorAll(`#${SPY_PANEL_ID} .fut-sp-hl`)).toHaveLength(3);
  });
});
