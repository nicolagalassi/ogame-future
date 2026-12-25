// @vitest-environment jsdom
// OStats Sync (sync.ostats.eu), the alternative to PTRE (Nicola, 2026-12-05): connect with OStats' one-time code,
// the planets of a player when their sheet opens, one spy report from the spy table's send button. Nothing else.
import { describe, expect, it, vi } from 'vitest';
import { GuardError, NetworkGuard } from '../src/core/guard';
import { MemoryStore, Store } from '../src/core/storage';
import { exportBackup } from '../src/core/backup';
import { translator } from '../src/core/i18n';
import { mergePtrePlanets } from '../src/engines/ptre-galaxy';
import { EMPTY_MARKS, flagPlayer, mergeOsyncTargets, notePlayer } from '../src/engines/marks';
import { SPY_BOARD_KEY, type SpyEntry } from '../src/engines/raids';
import { mountSpyPanel, SPY_SEND_KEY, sendTarget } from '../src/modules/messages/spy-table';
import {
  normalCode, OSYNC_LAST_KEY, OSYNC_TEAMS_KEY, osyncHours, parseOsyncMatrix, parseOsyncTeams, OSYNC_TARGETS_LAST_KEY, osyncTargets, parseOsyncTargets, OSYNC_PLANETS_AT_KEY, OSYNC_PULLS_KEY, OSYNC_SENT_KEY, OSYNC_TOKEN_KEY, osyncConnect, osyncConnectUrl, osyncDisconnect, osyncPlayerPlanets, osyncSendSpy, osyncUniverse, parseOsyncPlanets, spyEvent,
  galaxyEvents, OSYNC_GALAXY_LAST, OSYNC_GALAXY_OK, osyncSendGalaxy, type OsyncGalaxyLast,
} from '../src/data/ostats-sync';
import type { GalaxyRow } from '../src/data/galaxy';

const GAME = 'https://s808-en.ogame.gameforge.com';
const HOST = 's808-en.ogame.gameforge.com';
const API = 'https://sync.ostats.eu/v1/';

/** A guard whose cross-site transport is a mock; `fetchImpl` must never see OStats. */
const setup = (answer: (url: string, init: RequestInit) => Response = () => new Response('{}')) => {
  const fetchImpl = vi.fn(async () => new Response('{}'));
  const cross = vi.fn(async (url: string, init: RequestInit = {}) => answer(url, init));
  const guard = new NetworkGuard(fetchImpl, GAME, undefined, cross);
  guard.closePageLoadWindow();
  const store = new Store(new MemoryStore(), 'x');
  return { fetchImpl, cross, guard, store, deps: { guard, store, host: HOST, now: () => 10_000_000 } };
};

const entry = (over: Partial<SpyEntry> = {}): SpyEntry => ({
  key: '1:476:11', id: '9001', at: Date.UTC(2026, 11, 5, 10), coords: '1:476:11', moon: false, playerId: 5, playerName: 'Bob', statuses: [],
  activity: 60, res: { metal: 1e6, crystal: 2e5, deuterium: 3e4 }, loot: 0.5, fleetValue: 1000, defValue: -1, apiKey: 'sr-en-808-ab', fleet: { 202: 3 }, ...over,
});

describe('OStats Sync in the guard', () => {
  it('lets through only the listed calls, each by its own way, without cookies, through the cross-site transport', async () => {
    const { guard, cross, fetchImpl } = setup();
    await guard.request(`${API}ingest/player-planets?universe=s808-en&player_id=5`, 'user-browse', { method: 'GET' });
    await guard.request(`${API}auth/userscript/exchange`, 'user-sync', { method: 'POST' });
    await guard.request(`${API}ingest/spy-report`, 'user-sync', { method: 'POST' });
    expect(cross).toHaveBeenCalledTimes(3);
    expect(cross.mock.calls[0]![1]).toMatchObject({ credentials: 'omit' });
    expect(fetchImpl).not.toHaveBeenCalled();
    // Not listed (upload of planets), wrong way (the galaxy goes only from a system the player opened), or on its own: refused.
    await expect(guard.request(`${API}ingest/player-planets`, 'user-sync', { method: 'POST' })).rejects.toBeInstanceOf(GuardError);
    await expect(guard.request(`${API}ingest/galaxy-scan`, 'user-sync', { method: 'POST' })).rejects.toBeInstanceOf(GuardError);
    // The planets may also go from the sheet's «Update» click; never on their own at page load.
    await expect(guard.request(`${API}ingest/player-planets?universe=s808-en&player_id=5`, 'user-sync')).resolves.toMatchObject({ ok: true });
    await expect(guard.request(`${API}ingest/player-planets?universe=s808-en&player_id=5`, 'page-load')).rejects.toBeInstanceOf(GuardError);
    await expect(guard.request(`${API}ingest/spy-report`, 'user-browse', { method: 'POST' })).rejects.toBeInstanceOf(GuardError);
    await expect(guard.request(`${API}ingest/spy-report`, 'user-view', { method: 'POST' })).rejects.toBeInstanceOf(GuardError);
    expect(cross).toHaveBeenCalledTimes(4);
  });

  it('refuses OStats on page load and where there is no cross-site transport (the extension)', async () => {
    const open = new NetworkGuard(vi.fn(), GAME, undefined, vi.fn());
    await expect(open.request(`${API}ingest/player-planets?universe=s808-en&player_id=5`, 'page-load')).rejects.toBeInstanceOf(GuardError);
    const ext = new NetworkGuard(vi.fn(), GAME);
    ext.closePageLoadWindow();
    expect(ext.canReachOstatsSync).toBe(false);
    await expect(ext.request(`${API}auth/userscript/exchange`, 'user-sync', { method: 'POST' })).rejects.toBeInstanceOf(GuardError);
  });
});

describe('connecting', () => {
  it('turns the code into the token, says which game account this is, and keeps the token out of backups', async () => {
    const { deps, cross, store } = setup((url) => (url.endsWith('exchange') ? new Response(JSON.stringify({ token: 'oo_secret', session: { id: 's1' } })) : new Response('{}')));
    expect(osyncUniverse(HOST)).toBe('s808-en');
    expect(osyncConnectUrl(HOST, 'Dalinar')).toBe('https://sync.ostats.eu/connect?source=userscript&label=s808-en+Dalinar+%C2%B7+Future');
    expect(normalCode(' abc_DEF-123 ')).toBe('abc_DEF-123');
    expect(normalCode('no spaces allowed')).toBeNull();
    expect(await osyncConnect(deps, 'code123', { nick: 'Dalinar', playerId: 113250 })).toEqual({ ok: true, message: '' });
    expect(store.get(OSYNC_TOKEN_KEY, '')).toBe('oo_secret');
    // No client name: Future does not borrow another tool's.
    expect(JSON.parse(String(cross.mock.calls[0]![1]!.body))).toEqual({ authorize_code: 'code123', label: 's808-en Dalinar · Future' });
    expect(cross.mock.calls[1]![0]).toBe(`${API}me/game-identity`);
    expect(cross.mock.calls[1]![1]!.headers).toMatchObject({ Authorization: 'Bearer oo_secret' });
    expect(JSON.parse(String(cross.mock.calls[1]![1]!.body))).toEqual({ universe: 's808-en', nick: 'Dalinar', player_id: 113250 });
    // The token never reaches the guard's log (it travels in a header) nor a backup file.
    expect(JSON.stringify(deps.guard.log)).not.toContain('oo_secret');
    const kv = new MemoryStore();
    new Store(kv, 'future:s808-en:1').set(OSYNC_TOKEN_KEY, 'oo_secret');
    expect(exportBackup(kv, 1)).not.toContain('oo_secret');
    // Disconnecting signs the device out on OStats and forgets the token.
    await osyncDisconnect(deps);
    expect(cross.mock.calls[2]).toEqual([`${API}auth/userscript/self`, expect.objectContaining({ method: 'DELETE' })]);
    expect(store.get(OSYNC_TOKEN_KEY, '')).toBe('');
  });

  it('reports OStats\' refusal in its words', async () => {
    const { deps, store } = setup(() => new Response(JSON.stringify({ message: 'authorize_code invalid or expired' }), { status: 401 }));
    expect(await osyncConnect(deps, 'old', { nick: 'Dalinar', playerId: 1 })).toEqual({ ok: false, message: 'authorize_code invalid or expired' });
    expect(store.get(OSYNC_TOKEN_KEY, '')).toBe('');
  });
});

describe('planets of a player', () => {
  it('asks only when connected, not twice within two minutes, and keeps the owned planets', async () => {
    const roster = [
      { coords: '1:2:3', player_id: 5, has_moon: true, timestamp_iso: '2026-12-05T09:00:00.000Z' },
      { coords: '1:2:4', player_id: 5, is_deleted: true, timestamp_iso: '2026-12-05T09:00:00.000Z' },
      { coords: 'bad', player_id: 5, timestamp_iso: '2026-12-05T09:00:00.000Z' },
    ];
    const { deps, cross, store } = setup(() => new Response(JSON.stringify(roster)));
    expect(await osyncPlayerPlanets(deps, 5)).toBeNull();
    expect(cross).not.toHaveBeenCalled();
    store.set(OSYNC_TOKEN_KEY, 'oo_secret');
    const planets = await osyncPlayerPlanets(deps, 5);
    expect(planets).toEqual([{ coords: '1:2:3', playerId: 5, moon: true, at: Date.parse('2026-12-05T09:00:00.000Z'), act: ['?', '?'] }]);
    expect(cross.mock.calls[0]![0]).toBe(`${API}ingest/player-planets?universe=s808-en&player_id=5`);
    expect(await osyncPlayerPlanets(deps, 5)).toBeNull();
    expect(cross).toHaveBeenCalledTimes(1);
    expect(store.get<Record<string, number>>(OSYNC_PLANETS_AT_KEY, {})['5']).toBe(10_000_000);
    // Into the positions with their own source mark.
    const merged = mergePtrePlanets({}, planets!, Date.parse('2026-12-05T10:00:00.000Z'), 'ostats');
    expect(merged?.['1:2:3']).toMatchObject({ player: 5, moon: true, ostats: true });
    expect(merged?.['1:2:3']?.ptre).toBeUndefined();
  });

  it('reads OStats\' real answer: captured_at as the time, the asked player as the owner (2026-12-05)', async () => {
    // The shape Nicola's account got back (15 rows, fields as listed in Settings › OStats).
    const row = (coords: string, moon: boolean) => ({ coords, captured_at: '2026-12-05T00:20:00.000Z', planet_name: 'Colony', has_moon: moon, position: Number(coords.split(':')[2]), galaxy: Number(coords.split(':')[0]), system: Number(coords.split(':')[1]), activity_min: 15, moon_activity_min: null, debris: 0 });
    expect(parseOsyncPlanets([row('3:120:8', true), row('4:7:12', false)], 100039)).toEqual([
      // activity_min 15 shows as 15; the moon's null is not known; debris 0 is a reading.
      { coords: '3:120:8', playerId: 100039, moon: true, at: Date.parse('2026-12-05T00:20:00.000Z'), act: [15, '?'], debris: 0 },
      { coords: '4:7:12', playerId: 100039, moon: false, at: Date.parse('2026-12-05T00:20:00.000Z'), act: [15, null], debris: 0 },
    ]);
    // Each opening asks again, but not a reopening within two minutes.
    const { deps, cross, store } = setup(() => new Response(JSON.stringify([row('3:120:8', true)])));
    store.set(OSYNC_TOKEN_KEY, 'oo_secret');
    let now = 10_000_000;
    const at = { ...deps, now: () => now };
    expect(await osyncPlayerPlanets(at, 100039)).toHaveLength(1);
    now += 60_000;
    expect(await osyncPlayerPlanets(at, 100039)).toBeNull();
    now += 61_000;
    expect(await osyncPlayerPlanets(at, 100039)).toHaveLength(1);
    expect(cross).toHaveBeenCalledTimes(2);
  });

  it('activity and debris as the game shows them, and into the positions when newer than Future\'s own', () => {
    const rows = [
      { coords: '1:1:1', captured_at: '2026-12-05T10:00:00.000Z', has_moon: true, activity_min: 0, moon_activity_min: 37, debris: { total: 12_500 } },
      { coords: '1:1:2', captured_at: '2026-12-05T10:00:00.000Z', activity_min: 60, debris: '400' },
      { coords: '1:1:3', captured_at: '2026-12-05T10:00:00.000Z', activity_min: 14.9, debris: { metal: 100, crystal: 50 } },
    ];
    const read = parseOsyncPlanets(rows, 5);
    expect(read.map((p) => [p.act, p.debris])).toEqual([[['*', 37], 12_500], [[null, null], 400], [['*', null], 150]]);
    const at = Date.parse('2026-12-05T10:00:00.000Z');
    const seen = (when: number) => ({ player: 5, name: 'Mine', moon: false, debris: 0, act: [null, null] as [null, null], at: when });
    // Future's own reading is older: OStats' activity, debris and time win, the name stays.
    const older = mergePtrePlanets({ '1:1:1': seen(at - 60_000) }, read, at + 1000, 'ostats');
    expect(older?.['1:1:1']).toEqual({ player: 5, name: 'Mine', moon: true, debris: 12_500, act: ['*', 37], at, ostats: true });
    // Future's own reading is newer: nothing changes there.
    expect(mergePtrePlanets({ '1:1:1': seen(at + 60_000), '1:1:2': seen(at + 60_000), '1:1:3': seen(at + 60_000) }, read, at + 120_000, 'ostats')).toBeNull();
  });

  it('«Update» asks at once by click, and every answer is noted for the sheet and the tab', async () => {
    const roster = { planets: [{ coords: '1:2:3', player_id: 5, timestamp_iso: '2026-12-05T09:00:00.000Z' }, { coords: '1:2:9', player_id: 5 }] };
    const { deps, cross, store, guard } = setup(() => new Response(JSON.stringify(roster)));
    const request = vi.spyOn(guard, 'request');
    store.set(OSYNC_TOKEN_KEY, 'oo_secret');
    expect(await osyncPlayerPlanets(deps, 5)).toHaveLength(1);
    expect(await osyncPlayerPlanets(deps, 5)).toBeNull();
    expect(await osyncPlayerPlanets(deps, 5, true)).toHaveLength(1);
    expect(cross).toHaveBeenCalledTimes(2);
    expect(request.mock.calls.map((c) => c[1])).toEqual(['user-browse', 'user-sync']);
    // Two rows, one read (no time): the tab tells an unread format from an empty answer.
    expect(store.get(OSYNC_PULLS_KEY, {})).toEqual({ 5: { at: 10_000_000, status: 200, rows: 2, planets: 1 } });
    expect(store.get(OSYNC_LAST_KEY, null)).toEqual({ at: 10_000_000, status: 200, rows: 2, planets: 1, playerId: 5, fields: ['coords', 'player_id', 'timestamp_iso'] });
    // A refusal is noted too, with its status, and gives no planets.
    const down = setup(() => new Response('busy', { status: 429 }));
    down.store.set(OSYNC_TOKEN_KEY, 'oo_secret');
    expect(await osyncPlayerPlanets(down.deps, 6)).toBeNull();
    expect(down.store.get(OSYNC_LAST_KEY, null)).toMatchObject({ status: 429, rows: 0, planets: 0, playerId: 6, fields: [] });
    expect(down.store.get(OSYNC_TOKEN_KEY, '')).toBe('oo_secret');
  });

  it('reads the roster under a key too, and forgets a token OStats refuses', async () => {
    expect(parseOsyncPlanets({ planets: [{ galaxy: 2, system: 3, position: 4, seen_at: 1_796_000_000 }] }, 7)).toEqual([{ coords: '2:3:4', playerId: 7, moon: false, at: 1_796_000_000_000, act: ['?', null] }]);
    const { deps, store } = setup(() => new Response('{}', { status: 401 }));
    store.set(OSYNC_TOKEN_KEY, 'oo_revoked');
    expect(await osyncPlayerPlanets(deps, 5)).toBeNull();
    expect(store.get(OSYNC_TOKEN_KEY, '')).toBe('');
  });
});

describe('sending a spy report', () => {
  it('sends that one report as OStats\' own button does, marked as sent by hand', async () => {
    const { deps, cross, store } = setup();
    expect(await osyncSendSpy(deps, entry())).toEqual({ ok: false, message: 'no-token' });
    store.set(OSYNC_TOKEN_KEY, 'oo_secret');
    expect(await osyncSendSpy(deps, entry())).toEqual({ ok: true, message: '' });
    const body = JSON.parse(String(cross.mock.calls[0]![1]!.body));
    expect(body.universe_code).toBe('s808-en');
    expect(body.events).toEqual([spyEvent('s808-en', entry())]);
    expect(body.events[0]).toMatchObject({
      source_message_id: '9001', api_key: 'sr-en-808-ab', coords: '1:476:11', target_player_id: 5, target_player_name: 'Bob', target_type: 1,
      resources_total: 1_230_000, loot_percent: 50, is_active: false, fleet: { 202: 3 }, hidden_fleet: false, hidden_defense: true, shared: true,
    });
    expect(body.events[0].activity).toBeUndefined();
    expect(body.events[0].defense).toBeUndefined();
    expect(store.get<Record<string, number>>(OSYNC_SENT_KEY, {})['9001']).toBe(10_000_000);
    expect(spyEvent('s808-en', entry({ activity: 0, moon: true }))).toMatchObject({ activity: 0, is_active: true, target_type: 3 });
    // A row read before 1.4.0: a fleet value but no units is not known, never sent as "seen, empty".
    const old = spyEvent('s808-en', entry({ fleet: undefined, fleetValue: 5000, defValue: 0, defense: undefined }));
    expect(old.fleet).toBeUndefined();
    expect(old.hidden_fleet).toBeUndefined();
    expect(old).toMatchObject({ defense: {}, hidden_defense: false });
  });
});

describe('the spy table\'s send button: PTRE or OStats', () => {
  it('goes to the service set up, to the chosen one when both are, and marks the report sent', async () => {
    document.body.innerHTML = '<div data-subtab-id="20" class="active"></div><div id="messages"><div class="messagesHolder"></div></div>';
    const store = new Store(new MemoryStore(), 'x');
    store.set(SPY_BOARD_KEY, { '1:476:11': entry() });
    const ptre = vi.fn(async () => ({ ok: true, message: '' }));
    const ostats = vi.fn(async (e: SpyEntry) => {
      store.set(OSYNC_SENT_KEY, { [e.id]: 1 });
      return { ok: true, message: '' };
    });
    const spy = { bases: [], researches: {}, classId: 0, server: 's808-en', lang: 'it', ptre, ostats };
    const o = { doc: document, store, t: translator('it'), locale: 'it', now: () => 61_000, spy };
    const button = () => document.querySelector<HTMLButtonElement>('.fut-sp-ptre');
    expect(sendTarget(store, spy)).toBeNull();
    mountSpyPanel(o);
    expect(button()).toBeNull();
    // OStats only.
    store.set(OSYNC_TOKEN_KEY, 'oo_secret');
    mountSpyPanel(o);
    expect(button()!.title).toBe('Invia a OStats');
    button()!.click();
    await vi.waitFor(() => expect(button()!.classList.contains('ok')).toBe(true));
    expect(ostats).toHaveBeenCalledWith(expect.objectContaining({ id: '9001' }));
    expect(button()!.title).toBe('Inviato a OStats');
    // Both: PTRE unless OStats is chosen.
    store.set('ptre.teamKey', 'TM-AAAA-BBBB-CCCC-DDDD');
    expect(sendTarget(store, spy)).toBe('ptre');
    mountSpyPanel(o);
    expect(button()!.title).toBe('Salva su PTRE');
    store.set(SPY_SEND_KEY, 'ostats');
    expect(sendTarget(store, spy)).toBe('ostats');
    mountSpyPanel(o);
    expect(button()!.title).toBe('Inviato a OStats');
    expect(ptre).not.toHaveBeenCalled();
  });

  it('a send changes its own button only: the table is never redrawn, not even while it waits or when it fails', async () => {
    document.body.innerHTML = '<div data-subtab-id="20" class="active"></div><div id="messages"><div class="messagesHolder"></div></div>';
    const store = new Store(new MemoryStore(), 'one-button');
    store.set(OSYNC_TOKEN_KEY, 'oo_secret');
    store.set(SPY_BOARD_KEY, Object.fromEntries(['7001', '7002'].map((id, i) => [id, entry({ id, key: `1:47${i}:5`, coords: `1:47${i}:5`, apiKey: `sr-en-808-${id}` })])));
    const answers: ((r: { ok: boolean; message: string }) => void)[] = [];
    const ostats = vi.fn(() => new Promise<{ ok: boolean; message: string }>((r) => answers.push(r)));
    const o = { doc: document, store, t: translator('it'), locale: 'it', now: () => 61_000, spy: { bases: [], researches: {}, classId: 0, server: 's808-en', lang: 'it', ostats } };
    mountSpyPanel(o);
    const panel = document.getElementById('fut-spypanel')!;
    const [a, b] = [...panel.querySelectorAll<HTMLButtonElement>('.fut-sp-ptre')] as [HTMLButtonElement, HTMLButtonElement];
    const idOf = (x: HTMLElement) => x.dataset.focus!.replace('ptre-', '');
    a.click();
    a.click();
    b.click();
    // The second report leaves while the first still waits; a double click sends once.
    expect(ostats).toHaveBeenCalledTimes(2);
    expect(a.getAttribute('aria-busy')).toBe('true');
    store.set(OSYNC_SENT_KEY, { [idOf(a)]: 1 });
    answers[0]!({ ok: true, message: '' });
    await vi.waitFor(() => expect(a.classList.contains('ok')).toBe(true));
    expect(a.hasAttribute('aria-busy')).toBe(false);
    answers[1]!({ ok: false, message: 'timeout' });
    await vi.waitFor(() => expect(b.classList.contains('bad')).toBe(true));
    expect(b.title).toContain('timeout');
    mountSpyPanel(o);
    expect(document.getElementById('fut-spypanel')).toBe(panel);
    expect(a.isConnected && b.isConnected).toBe(true);
    // Redrawn while a report is on its way: the answer reaches the button now in the page.
    b.click();
    mountSpyPanel({ ...o, now: () => 200_000 });
    const again = [...document.querySelectorAll<HTMLButtonElement>('.fut-sp-ptre')].find((x) => x.dataset.focus === b.dataset.focus)!;
    expect(again).not.toBe(b);
    expect(again.getAttribute('aria-busy')).toBe('true');
    store.set(OSYNC_SENT_KEY, { '7001': 1, '7002': 2 });
    answers[2]!({ ok: true, message: '' });
    await vi.waitFor(() => expect(again.classList.contains('ok')).toBe(true));
  });
});

describe('the teams\' target board with its notes', () => {
  it('reads it only on a click, notes the answer, and forgets a refused token', async () => {
    const notes = [{ player_id: 7, player_name: 'Cy', notes_md: 'big fleet at night', updated_at: '2026-12-05T10:00:00Z' }, { target_player_id: 8, label: 'Dee' }, { player_id: 'x' }];
    const { deps, cross, store, guard } = setup(() => new Response(JSON.stringify({ notes })));
    expect(await osyncTargets(deps)).toEqual({ ok: false, message: 'no-token', targets: [] });
    store.set(OSYNC_TOKEN_KEY, 'oo_secret');
    expect(await osyncTargets(deps)).toEqual({ ok: true, message: '', targets: [{ id: 7, name: 'Cy', note: 'big fleet at night' }, { id: 8, name: 'Dee', note: '' }] });
    expect(cross.mock.calls[0]![0]).toBe(`${API}ingest/target-notes?universe=s808-en`);
    expect(cross.mock.calls[0]![1]!.method).toBe('GET');
    expect(store.get(OSYNC_TARGETS_LAST_KEY, null)).toEqual({ at: 10_000_000, status: 200, rows: 3, targets: 2, fields: ['player_id', 'player_name', 'notes_md', 'updated_at'] });
    // Never while playing, never sent back.
    await expect(guard.request(`${API}ingest/target-notes?universe=s808-en`, 'user-browse')).rejects.toBeInstanceOf(GuardError);
    await expect(guard.request(`${API}ingest/target-notes`, 'user-sync', { method: 'POST' })).rejects.toBeInstanceOf(GuardError);
    const refused = setup(() => new Response('{}', { status: 401 }));
    refused.store.set(OSYNC_TOKEN_KEY, 'oo_old');
    expect(await osyncTargets(refused.deps)).toMatchObject({ ok: false, message: 'no-token' });
    expect(refused.store.get(OSYNC_TOKEN_KEY, '')).toBe('');
    expect(parseOsyncTargets([{ targetPlayerId: 9, playerName: 'Eve', notesMd: 'x' }, { playerId: 9, name: 'dup' }])).toEqual([{ id: 9, name: 'Eve', note: 'x' }]);
  });

  it('flags the new ones OStats, keeps the player\'s own flags and notes, takes a note only where there is none', () => {
    let m = flagPlayer(EMPTY_MARKS, 7, 'Cy', 'target', 1);
    m = notePlayer(m, 7, 'my words');
    m = flagPlayer(m, 8, 'Dee', 'watch', 1);
    const r = mergeOsyncTargets(m, [{ id: 7, name: 'Cy2', note: 'team words' }, { id: 8, name: '', note: 'team on Dee' }, { id: 9, name: 'Eve', note: 'x'.repeat(600) }, { id: 0, name: 'bad', note: '' }], 5);
    expect(r).toMatchObject({ added: 1, notes: 2, differ: 1 });
    expect(r.marks.players['7']).toMatchObject({ flag: 'target', name: 'Cy2', note: 'my words' });
    expect(r.marks.players['8']).toMatchObject({ flag: 'watch', name: 'Dee', note: 'team on Dee' });
    expect(r.marks.players['9']).toMatchObject({ flag: 'ostats', name: 'Eve', at: 5 });
    expect(r.marks.players['9']!.note).toHaveLength(500);
  });
});

describe('a player\'s hours (activity matrix)', () => {
  const TEAM = '0f0f0f0f-1111-4222-8333-444455556666';
  const MATRIX = `${API}userscript/intel/teams/${TEAM}/players/5/activity-matrix`;

  it('the guard lets through only the exact matrix shape, from a click, never a team route', async () => {
    const { guard, cross } = setup();
    await guard.request(`${MATRIX}?scope=all`, 'user-sync', { method: 'GET' });
    await guard.request(`${API}ingest/team-streams?universe=s808-en`, 'user-sync', { method: 'GET' });
    expect(cross).toHaveBeenCalledTimes(2);
    await expect(guard.request(`${MATRIX}?scope=all`, 'user-browse', { method: 'GET' })).rejects.toBeInstanceOf(GuardError);
    await expect(guard.request(MATRIX, 'user-sync', { method: 'DELETE' })).rejects.toBeInstanceOf(GuardError);
    await expect(guard.request(`${API}userscript/intel/teams/abc/players/5/activity-matrix`, 'user-sync', { method: 'GET' })).rejects.toBeInstanceOf(GuardError);
    await expect(guard.request(`${API}userscript/intel/teams/${TEAM}/players/5`, 'user-sync', { method: 'GET' })).rejects.toBeInstanceOf(GuardError);
    await expect(guard.request(`${API}teams/${TEAM}`, 'user-sync', { method: 'DELETE' })).rejects.toBeInstanceOf(GuardError);
    await expect(guard.request(`${API}teams`, 'user-sync', { method: 'GET' })).rejects.toBeInstanceOf(GuardError);
    expect(cross).toHaveBeenCalledTimes(2);
  });

  it('reads OStats\' real matrix: each look for its hour, an activity for the hour it happened (2026-12-05)', () => {
    const real = {
      playerId: 5, scope: 'all', coverageDays: 1, availableDays: ['2026-11-30'], lastSampleAt: '2026-11-30T19:20:00.000Z', timeZone: 'Europe/Rome',
      bodies: [{ coords: '3:120:9', hasMoon: false, debris: 0, samples: [{ minute: 1220, activityMinutes: 0, isMoon: false, aggregated: true }], debrisSamples: [], weekly: [0, 0, 0, 0, 1, 0, 0] }],
    };
    const h = parseOsyncMatrix(real)!;
    expect(h.hours).toHaveLength(24);
    expect(h.hours[20]).toEqual({ active: 1, seen: 1 });
    expect(h.hours.filter((x) => x.seen)).toHaveLength(1);
    expect(h).toMatchObject({ days: 1, lastAt: Date.parse('2026-11-30T19:20:00.000Z') });
    // 00:10 seen with activity 30 minutes before: the activity is 23:40 of the day before; 60 = looked, nothing.
    const more = parseOsyncMatrix({ bodies: [{ samples: [{ minute: 10, activityMinutes: 30 }, { minute: 125, activityMinutes: 60 }, { minute: 1500 }, { minute: 'x' }] }] })!;
    expect(more.hours[23]).toEqual({ active: 1, seen: 1 });
    expect(more.hours[0]).toEqual({ active: 0, seen: 1 });
    expect(more.hours[2]).toEqual({ active: 0, seen: 1 });
    expect(more).toMatchObject({ days: 0, lastAt: 0 });
    expect(parseOsyncMatrix({ message: 'x' })).toBeNull();
    expect(parseOsyncTeams({ streams: [{ teamId: TEAM, ticket: 't' }, { teamId: TEAM }, { teamId: 'nope' }] })).toEqual([TEAM]);
  });

  it('asks the teams once an hour, then each team\'s matrix with the day, weekday and time zone, and adds them up', async () => {
    const other = '00000000-0000-4000-8000-000000000001';
    // The same look in both teams (OStatsSync uploads to all the uploader's teams) counts once; each team's own adds.
    const shared = { minute: 60, activityMinutes: 0 };
    const sample = (minute: number) => ({ coverageDays: 2, lastSampleAt: '2026-12-01T10:00:00.000Z', bodies: [{ coords: '2:5:5', samples: [shared, { minute, activityMinutes: 0 }] }] });
    const { deps, cross, store } = setup((url) => new Response(JSON.stringify(url.includes('team-streams') ? { streams: [{ teamId: TEAM }, { teamId: other }] } : url.includes(TEAM) ? sample(70) : sample(80))));
    store.set(OSYNC_TOKEN_KEY, 'oo_x');
    const now = new Date(2026, 11, 5, 12).getTime();
    const d = { ...deps, now: () => now, timeZone: 'Europe/Rome' };
    const r = await osyncHours(d, 5, 'all');
    expect(r.message).toBe('');
    expect(r.hours!.hours[1]).toEqual({ active: 3, seen: 3 });
    expect(r.hours!.days).toBe(2);
    expect(cross).toHaveBeenCalledTimes(3);
    expect(String(cross.mock.calls[1]![0])).toBe(`${API}userscript/intel/teams/${TEAM}/players/5/activity-matrix?day=2026-12-05&scope=all&weekday=5&timezone=Europe%2FRome`);
    expect(cross.mock.calls[1]![1]).toMatchObject({ headers: { Authorization: 'Bearer oo_x' } });
    await osyncHours(d, 5, 0);
    expect(cross).toHaveBeenCalledTimes(5);
    expect(String(cross.mock.calls[3]![0])).toContain('scope=weekday&weekday=0&');
    expect(store.get<{ ids: string[] }>(OSYNC_TEAMS_KEY, { ids: [] }).ids).toEqual([TEAM, other]);
    // Disconnecting forgets the teams too.
    await osyncDisconnect(deps);
    expect(store.get(OSYNC_TEAMS_KEY, null)).toBeNull();
  });

  it('asks every team at once, not one after the other', async () => {
    const other = '00000000-0000-4000-8000-000000000001';
    const open: (() => void)[] = [];
    const { deps, store } = setup((url) => (url.includes('team-streams') ? new Response(JSON.stringify({ streams: [{ teamId: TEAM }, { teamId: other }] })) : (new Promise<Response>((r) => open.push(() => r(new Response(JSON.stringify({ coverageDays: 1, bodies: [] }))))) as unknown as Response)));
    store.set(OSYNC_TOKEN_KEY, 'oo_x');
    const asked = osyncHours(deps, 5, 'all');
    await vi.waitFor(() => expect(open).toHaveLength(2));
    open.forEach((f) => f());
    expect((await asked).hours?.days).toBe(1);
  });

  it('says why nothing came: not connected, no team on this universe, a refused token (forgotten)', async () => {
    const none = setup();
    expect(await osyncHours(none.deps, 5, 'all')).toEqual({ hours: null, message: 'no-token' });
    expect(none.cross).not.toHaveBeenCalled();
    const empty = setup(() => new Response(JSON.stringify({ streams: [] })));
    empty.store.set(OSYNC_TOKEN_KEY, 'oo_x');
    expect(await osyncHours(empty.deps, 5, 'all')).toEqual({ hours: null, message: 'no-team' });
    // No team is not kept: the next click asks again (the player may have joined one meanwhile).
    expect(empty.store.get(OSYNC_TEAMS_KEY, null)).toBeNull();
    await osyncHours(empty.deps, 5, 'all');
    expect(empty.cross).toHaveBeenCalledTimes(2);
    const refused = setup((url) => (url.includes('team-streams') ? new Response(JSON.stringify({ streams: [{ teamId: TEAM }] })) : new Response('{}', { status: 401 })));
    refused.store.set(OSYNC_TOKEN_KEY, 'oo_x');
    expect(await osyncHours(refused.deps, 5, 'all')).toEqual({ hours: null, message: 'no-token' });
    expect(refused.store.get(OSYNC_TOKEN_KEY, '')).toBe('');
    const down = setup((url) => (url.includes('team-streams') ? new Response(JSON.stringify({ streams: [{ teamId: TEAM }] })) : new Response('oops', { status: 500 })));
    down.store.set(OSYNC_TOKEN_KEY, 'oo_x');
    expect(await osyncHours(down.deps, 5, 'all')).toEqual({ hours: null, message: 'HTTP 500' });
  });
});

describe('the galaxy the player opens, to the teams', () => {
  const at = Date.UTC(2026, 11, 25, 10);
  const slot = (position: number, over: Partial<GalaxyRow> = {}): GalaxyRow => ({
    position, row: document.createElement('div'), planetId: 1000 + position, planetName: 'Colonia', moonId: null, playerId: 7, playerName: 'Vega', statuses: ['active'],
    rank: 5, alliance: '', debris: null, activity: { planet: null, moon: null }, ...over,
  });
  const empty = { planetId: null, playerId: null, playerName: '', planetName: '', statuses: [] };
  const sys = (system: number, rows = [slot(4)]) => ({ galaxy: 1, system, rows });
  const ready = (answer?: (url: string, init: RequestInit) => Response) => {
    const s = setup(answer);
    s.store.set(OSYNC_TOKEN_KEY, 'oo_x');
    s.store.set(OSYNC_GALAXY_OK, true);
    return s;
  };
  const systemsOf = (init: unknown) => [...new Set((JSON.parse(String((init as RequestInit).body)).events as { coordinates: string }[]).map((e) => e.coordinates.split(':')[1]))];

  it('says every position as OStats reads it, never the player\'s own planets', () => {
    const rows = [
      slot(1, empty),
      slot(4, { statuses: ['vacation', 'inactive'], alliance: 'DTM', moonId: 42, debris: { metal: 100, crystal: 50, deuterium: 5 }, activity: { planet: '*', moon: 33 } }),
      slot(5, { planetId: 71 }),
      slot(6, { playerId: null }),
      slot(7, { statuses: ['admin'] }),
      slot(8),
      slot(16, empty),
    ];
    const base = { universe_code: 's808-en', timestamp_iso: '2026-12-25T10:00:00.000Z' };
    expect(galaxyEvents('s808-en', { galaxy: 1, system: 300, rows }, new Set([71]), at)).toEqual([
      { ...base, coordinates: '1:300:1', player_id: 0 },
      { ...base, coordinates: '1:300:4', player_id: 7, player_name: 'Vega', alliance_tag: 'DTM', planet_name: 'Colonia', has_moon: true, debris: { total: 155 }, player_status: 'status_abbr_inactive status_abbr_vacation', player_status_known: true, activity_min: 0, moon_activity_min: 33 },
      { ...base, coordinates: '1:300:8', player_id: 7, player_name: 'Vega', planet_name: 'Colonia', has_moon: false, player_status: 'status_abbr_active', player_status_known: true, activity_min: 60 },
    ]);
  });

  it('nothing goes before the player accepts it: not connected, or connected when the text said «no galaxy»', async () => {
    const { deps, cross, store } = setup(() => new Response('{"token":"oo_x"}'));
    await osyncSendGalaxy(deps, sys(300), new Set(), at);
    store.set(OSYNC_TOKEN_KEY, 'oo_x');
    await osyncSendGalaxy(deps, sys(300), new Set(), at);
    expect(cross).not.toHaveBeenCalled();
    // Connecting now, under the new text, accepts it; disconnecting takes it back.
    await osyncConnect(deps, 'good_code', { nick: 'Me', playerId: 1 });
    expect(store.get(OSYNC_GALAXY_OK, false)).toBe(true);
    await osyncDisconnect(deps);
    expect(store.get(OSYNC_GALAXY_OK, false)).toBe(false);
  });

  it('the first system leaves at once; those opened while it is under way go together in one call', async () => {
    const open: (() => void)[] = [];
    const { deps, cross, store } = ready(() => new Promise<Response>((r) => open.push(() => r(new Response('{}')))) as unknown as Response);
    const first = osyncSendGalaxy(deps, sys(300), new Set(), at);
    expect(cross).toHaveBeenCalledTimes(1);
    for (let i = 301; i <= 310; i++) void osyncSendGalaxy(deps, sys(i), new Set(), at);
    void osyncSendGalaxy(deps, sys(305, [slot(4), slot(5)]), new Set(), at + 1);
    expect(cross).toHaveBeenCalledTimes(1);
    open[0]!();
    await vi.waitFor(() => expect(cross).toHaveBeenCalledTimes(2));
    // Each once; the one opened again in its newer reading.
    expect(systemsOf(cross.mock.calls[1]![1])).toHaveLength(10);
    expect(JSON.parse(String(cross.mock.calls[1]![1]!.body)).events).toHaveLength(11);
    open[1]!();
    await first;
    expect(cross).toHaveBeenCalledTimes(2);
    expect(store.get<OsyncGalaxyLast | null>(OSYNC_GALAXY_LAST, null)).toMatchObject({ system: '1:305', systems: 10, status: 200 });
  });

  it('what OStats could not take goes with the next system, what it refuses does not, a revoked token stops', async () => {
    let status = 429;
    const { deps, cross, store } = ready(() => new Response('{"message":"slow down"}', { status }));
    await osyncSendGalaxy(deps, sys(300), new Set(), at);
    expect(cross).toHaveBeenCalledTimes(1);
    expect(store.get<OsyncGalaxyLast | null>(OSYNC_GALAXY_LAST, null)).toMatchObject({ status: 429, message: 'slow down' });
    status = 200;
    await osyncSendGalaxy(deps, sys(301), new Set(), at);
    expect(systemsOf(cross.mock.calls[1]![1])).toEqual(['300', '301']);
    status = 400;
    await osyncSendGalaxy(deps, sys(302), new Set(), at);
    status = 401;
    await osyncSendGalaxy(deps, sys(303), new Set(), at);
    expect(systemsOf(cross.mock.calls[3]![1])).toEqual(['303']);
    await osyncSendGalaxy(deps, sys(304), new Set(), at);
    expect(cross).toHaveBeenCalledTimes(4);
  });

  it('never more than 500 events a call, however many systems wait', async () => {
    let status = 503;
    const { deps, cross } = ready(() => new Response('{}', { status }));
    const full = Array.from({ length: 15 }, (_, i) => slot(i + 1));
    for (let i = 1; i <= 120; i++) await osyncSendGalaxy(deps, sys(i, full), new Set(), at);
    status = 200;
    cross.mockClear();
    await osyncSendGalaxy(deps, sys(121, full), new Set(), at);
    const sizes = cross.mock.calls.map(([, init]) => JSON.parse(String(init!.body)).events.length);
    expect(Math.max(...sizes)).toBeLessThanOrEqual(500);
    expect(sizes.reduce((a, b) => a + b, 0)).toBe(99 * 15);
    expect(systemsOf(cross.mock.calls[0]![1])).toContain('121');
  });
});
