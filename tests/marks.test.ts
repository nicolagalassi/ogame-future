// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { asFlag, EMPTY_MARKS, flagPlayer, loadMarks, MARKS_KEY, mergePtreTargets, migrateOld, ptreTargets, rememberRecent, RECENT_MAX, renamePlayers } from '../src/engines/marks';
import { flagButton } from '../src/modules/marks/picker';
import { closeSide, galaxyDrawn, isSideOpen, nextInSide, openSide, resetSideCache, restoreSide, SIDE_ID, toggleSide } from '../src/modules/marks/side';
import { POSITIONS_KEY } from '../src/engines/positions';
import { parsePlayerData } from '../src/data/player-api';
import { parsePlayersXml, statusNames } from '../src/data/universe-players';
import { parseHighscoreXml, UNIVERSE_RANKS_KEY } from '../src/data/universe-ranks';
import { MemoryStore, Store } from '../src/core/storage';
import { NetworkGuard } from '../src/core/guard';
import { translator } from '../src/core/i18n';

const t = translator('it');
afterEach(() => { document.body.innerHTML = ''; });

describe('marks', () => {
  it('flags players, remembering the last choice; old coloured planets are not loaded', () => {
    let m = flagPlayer(EMPTY_MARKS, 5, 'Bob', 'danger', 1);
    expect(m.players['5']).toEqual({ flag: 'danger', name: 'Bob', at: 1 });
    expect(m.lastFlag).toBe('danger');
    expect(Object.keys(loadMarks({ players: {}, planets: { '1:2:3': {} } } as never))).toEqual(['players', 'recent', 'lastFlag']);
    m = flagPlayer(m, 5, 'Bob', null, 2);
    expect(m.players['5']).toBeUndefined();
    expect(m.lastFlag).toBe('danger');
  });

  it('reads the retired flags (farm, trade) as targets, an unknown one as watch', () => {
    const m = loadMarks({
      players: { 1: { flag: 'farm', name: 'A', at: 1 }, 2: { flag: 'trade', name: 'B', at: 2, note: 'n' }, 3: { flag: 'odd', name: 'C', at: 3 }, 4: { flag: 'friend', name: 'D', at: 4 } },
      lastFlag: 'trade',
    } as never);
    expect(m.players['1']).toEqual({ flag: 'target', name: 'A', at: 1 });
    expect(m.players['2']).toEqual({ flag: 'target', name: 'B', at: 2, note: 'n' });
    expect(m.players['3']!.flag).toBe('watch');
    expect(m.players['4']!.flag).toBe('friend');
    expect(m.lastFlag).toBe('target');
    expect(asFlag('ptre')).toBe('ptre');
    expect(loadMarks(null).lastFlag).toBe('watch');
  });

  it('keeps the recent players, newest first and capped', () => {
    let m = EMPTY_MARKS;
    for (let i = 1; i <= RECENT_MAX + 3; i++) m = rememberRecent(m, i, `p${i}`);
    m = rememberRecent(m, 10, 'p10');
    expect(m.recent).toHaveLength(RECENT_MAX);
    expect(m.recent[0]).toEqual({ id: 10, name: 'p10' });
  });

  it('takes the names the galaxy shows now, for flagged and recent players', () => {
    let m = flagPlayer(EMPTY_MARKS, 7, 'OldName', 'target', 1);
    m = rememberRecent(m, 7, 'OldName');
    m = rememberRecent(m, 8, 'Same');
    const next = renamePlayers(m, [[7, 'NewName'], [8, 'Same'], [9, 'Unmarked'], [0, ''], [7, '']])!;
    expect(next.players['7']).toMatchObject({ flag: 'target', name: 'NewName', at: 1 });
    expect(next.recent).toEqual([{ id: 8, name: 'Same' }, { id: 7, name: 'NewName' }]);
    expect(next.players['9']).toBeUndefined();
    // Nothing changed: no write.
    expect(renamePlayers(next, [[7, 'NewName'], [8, 'Same']])).toBeNull();
  });

  it('moves the old rivals once (the old galaxy targets are dropped)', () => {
    const moved = migrateOld(EMPTY_MARKS, { targets: [{ coords: '1:2:3', planet: 'A', player: 'Bob', at: 9 }], rivals: [{ id: 7, name: 'Riv', at: 8 }] })!;
    expect(moved.players['7']).toMatchObject({ flag: 'watch', name: 'Riv' });
    expect(migrateOld(EMPTY_MARKS, { targets: [], rivals: [] })).toBeNull();
  });
});

describe('mark pickers', () => {
  it('opens the choice on click, repeats the last one on shift+click and repaints every copy', () => {
    const store = new Store(new MemoryStore(), 'x');
    const a = flagButton({ doc: document, store, t }, 5, 'Bob');
    const b = flagButton({ doc: document, store, t }, 5, 'Bob');
    document.body.append(a, b);
    a.click();
    const pop = document.getElementById('fut-mk-pop')!;
    expect(pop.querySelectorAll('button')).toHaveLength(5);
    pop.querySelectorAll<HTMLButtonElement>('button')[2]!.click(); // danger
    expect(document.getElementById('fut-mk-pop')).toBeNull();
    expect(loadMarks(store.get(MARKS_KEY, null)).players['5']?.flag).toBe('danger');
    expect(b.classList.contains('on')).toBe(true);
    // Shift+click repeats the last flag (danger), again clears it.
    const c = flagButton({ doc: document, store, t }, 6, 'Al');
    document.body.append(c);
    c.dispatchEvent(new MouseEvent('click', { bubbles: true, shiftKey: true }));
    expect(loadMarks(store.get(MARKS_KEY, null)).players['6']?.flag).toBe('danger');
    c.dispatchEvent(new MouseEvent('click', { bubbles: true, shiftKey: true }));
    expect(loadMarks(store.get(MARKS_KEY, null)).players['6']).toBeUndefined();
  });
});

describe('PTRE targets', () => {
  it('the PTRE flag is offered only with a team key', () => {
    const store = new Store(new MemoryStore(), 'pk');
    const a = flagButton({ doc: document, store, t }, 5, 'Bob');
    document.body.append(a);
    a.click();
    expect(document.getElementById('fut-mk-pop')!.querySelectorAll('button')).toHaveLength(5);
    a.click();
    store.set('ptre.teamKey', 'TM-AAAA-BBBB-CCCC-DDDD');
    a.click();
    const items = [...document.getElementById('fut-mk-pop')!.querySelectorAll<HTMLButtonElement>('button')];
    expect(items.map((b) => b.title)).toContain('PTRE (team)');
    a.remove();
  });

  it("the team's targets come back flagged PTRE, never over a flag of the player's own", () => {
    let m = flagPlayer(EMPTY_MARKS, 5, 'Bob', 'ptre', 1);
    m = flagPlayer(m, 6, 'Al', 'friend', 1);
    expect(ptreTargets(m)).toEqual([{ id: 5, pseudo: 'Bob' }]);
    const r = mergePtreTargets(m, [{ id: 5, name: 'Bob2' }, { id: 6, name: 'Al' }, { id: 7, name: 'Cy' }, { id: 0, name: 'x' }], 9);
    expect(r.added).toBe(1);
    expect(r.marks.players['5']).toMatchObject({ flag: 'ptre', name: 'Bob2' });
    expect(r.marks.players['6']!.flag).toBe('friend');
    expect(r.marks.players['7']).toEqual({ flag: 'ptre', name: 'Cy', at: 9 });
  });

  it("the sheet shows the astrophysics level the team saw, with the planets it allows", async () => {
    resetSideCache();
    const store = new Store(new MemoryStore(), 'astro');
    store.set('ptre.astro', { 8: { level: 13, at: Date.UTC(2026, 10, 20) } });
    const xml = '<?xml version="1.0"?><playerData id="8" name="Zed" timestamp="1"><positions></positions><planets><planet id="1" name="Home" coords="1:300:4"/></planets></playerData>';
    const guard = new NetworkGuard(vi.fn(async () => new Response(xml)), 'http://localhost:3000');
    document.body.innerHTML = '';
    openSide({ doc: document, store, guard, t, locale: 'it' }, { player: 8 });
    const root = () => document.getElementById(SIDE_ID)!.shadowRoot!;
    await vi.waitFor(() => expect(root().querySelector('.foot .astro')?.textContent).toBe(' · Astrofisica 13 (8 pianeti)'));
    expect(root().querySelector<HTMLElement>('.foot .astro')!.title).toBe('Visto dal team su PTRE il 20/11/26: al massimo 8 pianeti con quello madre');
    closeSide(document, store);
  });

  it('the sheet lists apart, with the API name, the planets the galaxy shows gone', async () => {
    resetSideCache();
    const store = new Store(new MemoryStore(), 'gone');
    const at = Date.UTC(2026, 10, 20);
    store.set('positions', {
      '1:300:6': { player: 0, name: '', moon: false, debris: 0, act: [null, null], at },
      '2:5:9': { player: 44, name: 'Theirs', moon: false, debris: 0, act: [null, null], at },
    });
    const xml = '<?xml version="1.0"?><playerData id="12" name="Yan" timestamp="1"><positions></positions><planets><planet id="1" name="Home" coords="1:300:4"/><planet id="2" name="Lost" coords="1:300:6"/><planet id="3" name="Taken" coords="2:5:9"/></planets></playerData>';
    const guard = new NetworkGuard(vi.fn(async () => new Response(xml)), 'http://localhost:3000');
    document.body.innerHTML = '';
    openSide({ doc: document, store, guard, t, locale: 'it' }, { player: 12 });
    const root = () => document.getElementById(SIDE_ID)!.shadowRoot!;
    await vi.waitFor(() => expect(root().querySelector('.pl.gone')).not.toBeNull());
    const rows = [...root().querySelectorAll('.pl:not(.gone) .row .coords')].map((b) => b.textContent);
    expect(rows).toEqual(['1:300:4']);
    expect(root().querySelector('.pl.gone .cols')!.textContent).toBe('Non più suoi · 2');
    const gone = [...root().querySelectorAll('.pl.gone .row')].map((r) => [r.querySelector('.coords')!.textContent, r.querySelector('.pn')!.textContent, r.querySelector('.cell-r')!.textContent]);
    expect(gone).toEqual([['1:300:6', 'Lost', 'vuota'], ['2:5:9', 'Taken', 'di un altro']]);
    closeSide(document, store);
  });

  it('the side bar syncs the PTRE list with one click', async () => {
    resetSideCache();
    const store = new Store(new MemoryStore(), 'psync');
    store.set('ptre.teamKey', 'TM-AAAA-BBBB-CCCC-DDDD');
    store.set(MARKS_KEY, flagPlayer(EMPTY_MARKS, 5, 'Bob', 'ptre', 1));
    const fetchImpl = vi.fn(async (url: string, _init?: RequestInit) => new Response(url.includes('ptre.chez.gg') ? JSON.stringify({ code: 1, message: 'ok', targets_array: [{ player_id: '5', pseudo: 'Bob' }, { player_id: '7', pseudo: 'Cy' }] }) : '<?xml version="1.0"?><players></players>'));
    const guard = new NetworkGuard(fetchImpl, 'http://localhost:3000');
    document.body.innerHTML = '';
    const ptre = { guard, store, host: 's269-it.ogame.gameforge.com', lang: 'it', version: '1' };
    openSide({ doc: document, store, guard, t, locale: 'it', ptre }, { flagTab: 'ptre', player: null });
    const root = () => document.getElementById(SIDE_ID)!.shadowRoot!;
    root().querySelector<HTMLButtonElement>('.psync button')!.click();
    await vi.waitFor(() => expect(root().querySelector('.psync .msg')?.textContent).toBe('Il team ha 2 bersagli su PTRE; 1 nuovi qui. PTRE: ok'));
    const call = fetchImpl.mock.calls.find(([u]) => u.includes('api_sync_target_list.php'))!;
    expect(call[1]).toMatchObject({ method: 'POST', body: '[{"id":5,"pseudo":"Bob"}]' });
    expect(loadMarks(store.get(MARKS_KEY, null)).players['7']?.flag).toBe('ptre');
    closeSide(document, store);
  });
});

describe('public API readers', () => {
  it('reads planets and moons from playerData.xml', () => {
    const xml = '<?xml version="1.0"?><playerData id="9" name="Kal" timestamp="1"><positions></positions><planets><planet id="11" name="A" coords="1:52:9"><moon id="12" name="M" size="8831"/></planet><planet id="13" name="B" coords="3:149:10"/></planets></playerData>';
    expect(parsePlayerData(xml, 0)?.planets).toEqual([{ id: 11, name: 'A', coords: '1:52:9', moon: { id: 12, name: 'M', size: 8831 } }, { id: 13, name: 'B', coords: '3:149:10', moon: null }]);
  });

  it('reads names and statuses from players.xml', () => {
    const u = parsePlayersXml('<?xml version="1.0"?><players timestamp="1"><player id="5" name="Bob" status="vI"/><player id="6" name="Al"/></players>', 3)!;
    expect(u.players).toEqual({ 5: ['Bob', 'vI'], 6: ['Al', ''] });
    expect(statusNames('vI')).toEqual(['vacation', 'longinactive']);
  });
});

describe('targets side bar', () => {
  it('has only lists of players; whoever left the old links tab open finds the first list', () => {
    const store = new Store(new MemoryStore(), 'lk');
    store.set('marks.view', { open: true, flagTab: 'links', player: null });
    const guard = new NetworkGuard(vi.fn(async () => new Response('')), 'http://localhost:3000');
    openSide({ doc: document, store, guard, t, locale: 'it' }, {});
    const root = document.getElementById(SIDE_ID)!.shadowRoot!;
    const chips = [...root.querySelectorAll<HTMLElement>('.chips .chip')];
    expect(chips.map((c) => c.getAttribute('aria-pressed')).indexOf('true')).toBe(0);
    expect(chips.every((c) => c.querySelector('.n'))).toBe(true);
    expect(root.querySelector('a[target="_blank"][href*="proxyforgame"]')).toBeNull();
  });

  it('its list has a «?» for the guide; a player sheet has none', () => {
    const store = new Store(new MemoryStore(), 'help');
    const guard = new NetworkGuard(vi.fn(async () => new Response('')), 'http://localhost:3000');
    const onHelp = vi.fn();
    openSide({ doc: document, store, guard, t, locale: 'it', onHelp }, { player: null });
    const help = () => document.getElementById(SIDE_ID)!.shadowRoot!.querySelector<HTMLButtonElement>(`.head button[aria-label="${t('tour.help')}"]`);
    help()!.click();
    expect(onHelp).toHaveBeenCalledOnce();
    openSide({ doc: document, store, guard, t, locale: 'it', onHelp }, { player: 8 });
    expect(help()).toBeNull();
    closeSide(document, store);
  });

  it('lists the flagged players, by rank when asked, with their status, ranks for all from one public file', async () => {
    expect(parseHighscoreXml('<?xml version="1.0"?><highscore category="1" type="0" timestamp="1"><player position="2" id="7" score="900"/><player position="18" id="5" score="20"/></highscore>', 4)).toEqual({ at: 4, ranks: { 7: [2, 900], 5: [18, 20] } });
    const store = new Store(new MemoryStore(), 'rk');
    let m = flagPlayer(EMPTY_MARKS, 5, 'Abubu', 'danger', 1);
    m = flagPlayer(m, 7, 'Zed', 'danger', 1);
    m = flagPlayer(m, 8, 'Mid', 'danger', 1);
    store.set(MARKS_KEY, m);
    store.set(UNIVERSE_RANKS_KEY, { at: Date.now(), ranks: { 5: [18, 0], 7: [2, 0], 8: [9, 0] } });
    // Zed's planets were read in the galaxy 3 and 2 hours ago: the newest counts. The others never.
    store.set(POSITIONS_KEY, {
      '1:1:1': { player: 7, name: 'a', moon: false, debris: 0, act: [null, null], at: Date.now() - 3 * 3_600_000 },
      '1:1:2': { player: 7, name: 'b', moon: false, debris: 0, act: [null, null], at: Date.now() - 2 * 3_600_000 - 60_000 },
    });
    const fetchImpl = vi.fn(async (_u: string, _i?: RequestInit) => new Response('<?xml version="1.0"?><players timestamp="1"><player id="7" name="Zed" status="vi"/><player id="5" name="Bob" status=""/><player id="6" name="Al" status="v"/></players>'));
    const guard = new NetworkGuard(fetchImpl, 'http://localhost:3000');
    openSide({ doc: document, store, guard, t, locale: 'it' }, { flagTab: 'danger', player: null });
    const root = () => document.getElementById(SIDE_ID)!.shadowRoot!;
    expect([...root().querySelectorAll('.ps .pname')].map((n) => n.textContent)).toEqual(['Zed', 'Mid', 'Abubu']);
    // The rank shows only in the list sorted by it.
    expect(root().querySelector('.ps .rank')).toBeNull();
    [...root().querySelectorAll<HTMLButtonElement>('.sort button')].find((b) => b.textContent === 'Classifica')!.click();
    expect([...root().querySelectorAll('.ps .rank')].map((n) => n.textContent)).toEqual(['#2', '#9', '#18']);
    expect([...root().querySelectorAll('.ps .age')].map((n) => n.textContent)).toEqual(['2h', '—', '—']);
    // The ranks file is fresh: only players.xml is asked; then Zed shows on vacation.
    await vi.waitFor(() => expect(root().querySelector('.ps .pst')?.textContent).toBe('(vi)'));
    expect(root().querySelector('.ps .pname')!.classList.contains('st-vacation')).toBe(true);
    expect(fetchImpl.mock.calls.every((c) => !String(c[0]).includes('highscore'))).toBe(true);
    resetSideCache();
  });

  it('lists flagged players, no planets tab, and stays open across pages', async () => {
    const store = new Store(new MemoryStore(), 'x');
    store.set(MARKS_KEY, flagPlayer(EMPTY_MARKS, 5, 'Bob', 'watch', 1));
    const fetchImpl = vi.fn(async (_u: string, _i?: RequestInit) => new Response('<?xml version="1.0"?><players timestamp="1"><player id="5" name="Bob" status=""/><player id="6" name="Al" status="v"/></players>'));
    const guard = new NetworkGuard(fetchImpl, 'http://localhost:3000');
    const o = { doc: document, store, guard, t, locale: 'it'};
    toggleSide(o);
    const root = () => document.getElementById(SIDE_ID)!.shadowRoot!;
    expect(root().querySelector('.row .pname')?.textContent).toBe('Bob');
    expect(root().querySelector('.seg, .tg')).toBeNull();
    await vi.waitFor(() => expect(fetchImpl).toHaveBeenCalled());
    expect(fetchImpl.mock.calls[0]![1]?.credentials).toBe('omit');
    // Left open: it comes back on the next page; the button closes it.
    document.body.innerHTML = '';
    restoreSide(o);
    expect(isSideOpen(document)).toBe(true);
    toggleSide(o);
    expect(isSideOpen(document)).toBe(false);
    restoreSide(o);
    expect(isSideOpen(document)).toBe(false);
  });

  it('player sheet: API planets plus the ones seen in the galaxy, M walks them', async () => {
    const store = new Store(new MemoryStore(), 'y');
    store.set(POSITIONS_KEY, { '2:10:8': { player: 5, name: 'New', moon: false, debris: 2_000_000, act: ['*', null], at: Date.now() } });
    const xml = '<?xml version="1.0"?><playerData id="5" name="Bob" timestamp="1"><positions><position type="0" score="1000">12</position></positions><planets><planet id="1" name="Home" coords="1:300:4"/></planets></playerData>';
    const guard = new NetworkGuard(vi.fn(async () => new Response(xml)), 'http://localhost:3000');
    // The galaxy page shows 1:300: its row is the current one, M goes to the next.
    document.body.innerHTML = '<input id="galaxy_input" value="1"><input id="system_input" value="300"><div id="galaxyContent"></div>';
    const assign = vi.fn();
    Object.defineProperty(window, 'loadContentNew', { value: assign, configurable: true });
    openSide({ doc: document, store, guard, t, locale: 'it'}, { player: 5 });
    const root = () => document.getElementById(SIDE_ID)!.shadowRoot!;
    await vi.waitFor(() => expect(root().querySelectorAll('.pl .row')).toHaveLength(2));
    const rows = [...root().querySelectorAll('.pl .row')];
    expect(rows[0]!.classList.contains('active')).toBe(true);
    expect(rows[1]!.querySelector('.coords.new')).not.toBeNull();
    expect(rows[1]!.querySelector('.act.on')?.textContent).toBe('*');
    expect(rows[1]!.querySelector<HTMLAnchorElement>('a.act')?.getAttribute('href')).toContain('component=fleetdispatch&galaxy=2&system=10&position=8&type=1');
    expect(nextInSide(document)).toBe(true);
    expect(assign).toHaveBeenCalledWith(2, 10);
    closeSide(document, store);
  });

  it('M: the next system after the one on screen, never a planet no longer the player\'s', async () => {
    resetSideCache();
    const store = new Store(new MemoryStore(), 'gone');
    // 1:300:4 was destroyed: seen empty after the API list (listed apart, under the planets).
    store.set(POSITIONS_KEY, { '1:300:4': { player: 0, name: '', moon: false, debris: 0, act: [null, null], at: Date.now() } });
    const xml = '<?xml version="1.0"?><playerData id="55" name="Bea" timestamp="1"><positions><position type="0" score="1000">12</position></positions><planets>'
      + '<planet id="1" name="A" coords="1:100:1"/><planet id="2" name="B" coords="1:300:4"/><planet id="3" name="C" coords="1:400:2"/></planets></playerData>';
    const guard = new NetworkGuard(vi.fn(async () => new Response(xml)), 'http://localhost:3000');
    // The galaxy shows the destroyed planet's system.
    document.body.innerHTML = '<input id="galaxy_input" value="1"><input id="system_input" value="300"><div id="galaxyContent"></div>';
    const assign = vi.fn();
    Object.defineProperty(window, 'loadContentNew', { value: assign, configurable: true });
    openSide({ doc: document, store, guard, t, locale: 'it' }, { player: 55 });
    const root = () => document.getElementById(SIDE_ID)!.shadowRoot!;
    await vi.waitFor(() => expect(root().querySelectorAll('.pl.gone .row')).toHaveLength(1));
    expect(root().querySelectorAll('.pl:not(.gone) .row')).toHaveLength(2);
    // Before: the gone row was the last active one and M went back to 1:100. Now on to 1:400.
    expect(nextInSide(document)).toBe(true);
    expect(assign).toHaveBeenLastCalledWith(1, 400);
    closeSide(document, store);
  });

  it('M pressed again while the game loads the system is let go: no planet skipped', async () => {
    resetSideCache();
    const store = new Store(new MemoryStore(), 'fast');
    const xml = '<?xml version="1.0"?><playerData id="56" name="Cid" timestamp="1"><positions><position type="0" score="1000">12</position></positions><planets>'
      + '<planet id="1" name="A" coords="1:100:1"/><planet id="2" name="B" coords="1:200:1"/><planet id="3" name="C" coords="1:300:1"/></planets></playerData>';
    const guard = new NetworkGuard(vi.fn(async () => new Response(xml)), 'http://localhost:3000');
    document.body.innerHTML = '<input id="galaxy_input" value="1"><input id="system_input" value="100"><div id="galaxyContent"></div>';
    const assign = vi.fn();
    Object.defineProperty(window, 'loadContentNew', { value: assign, configurable: true });
    openSide({ doc: document, store, guard, t, locale: 'it' }, { player: 56 });
    const root = () => document.getElementById(SIDE_ID)!.shadowRoot!;
    await vi.waitFor(() => expect(root().querySelectorAll('.pl .row')).toHaveLength(3));
    expect(nextInSide(document, 1000)).toBe(true);
    expect(assign).toHaveBeenLastCalledWith(1, 200);
    // The game has not drawn 1:200 yet: a second press does not ask for 1:300 (1:200 would be skipped).
    expect(nextInSide(document, 1200)).toBe(true);
    expect(assign).toHaveBeenCalledTimes(1);
    // Drawn: M moves on from 1:200.
    galaxyDrawn();
    expect(nextInSide(document, 1400)).toBe(true);
    expect(assign).toHaveBeenLastCalledWith(1, 300);
    // A load that never draws does not lock M: after 3 s it works again.
    expect(nextInSide(document, 4500)).toBe(true);
    expect(assign).toHaveBeenLastCalledWith(1, 100);
    closeSide(document, store);
  });
});

describe('next coordinates for M', () => {
  it('first after the system on screen, round to the start', async () => {
    const { nextCoords } = await import('../src/engines/positions');
    const list = ['1:400:2', '1:100:1', '1:300:4', '1:300:9'];
    expect(nextCoords(list, '1:300')).toBe('1:400:2');
    expect(nextCoords(list, '1:250')).toBe('1:300:4');
    expect(nextCoords(list, '1:400')).toBe('1:100:1');
    expect(nextCoords(list, null)).toBe('1:100:1');
    expect(nextCoords([], '1:1')).toBeNull();
  });
});

describe('player sheet scores', () => {
  it('fleet and defences first, worked out from the military one, the scores folded under the planets', async () => {
    resetSideCache();
    const store = new Store(new MemoryStore(), 'split');
    const xml = '<?xml version="1.0"?><playerData id="6" name="Ars" timestamp="1"><positions>'
      + '<position type="0" score="1000000">47</position><position type="1" score="600000">56</position><position type="2" score="300000">59</position>'
      + '<position type="3" score="150000" ships="40">30</position><position type="8" score="0">40</position></positions><planets></planets></playerData>';
    const guard = new NetworkGuard(vi.fn(async () => new Response(xml)), 'http://localhost:3000');
    document.body.innerHTML = '';
    openSide({ doc: document, store, guard, t, locale: 'it' }, { player: 6 });
    const root = () => document.getElementById(SIDE_ID)!.shadowRoot!;
    await vi.waitFor(() => expect(root().querySelectorAll('.sum > div')).toHaveLength(4));
    expect(root().querySelector<HTMLDetailsElement>('details.fold')!.open).toBe(false);
    expect(root().querySelectorAll('details.fold .score')).toHaveLength(6);
    const half = [...root().querySelectorAll('.sum > div')].slice(0, 2).map((c) => [c.querySelector('.k')!.textContent, c.querySelector('b')!.textContent]);
    // 600k + 300k + 150k + 0 − 1M = 50k in defences, 100k fleet.
    expect(half).toEqual([['Flotta', '≈ 100k'], ['Difese', '≈ 50,0k']]);
    closeSide(document, store);
  });
});

describe('PTRE on the player sheet', () => {
  it('asks PTRE only on a click, shows activity and the best report, a new frame asks again', async () => {
    resetSideCache();
    const store = new Store(new MemoryStore(), 'ptre');
    store.set('ptre.teamKey', 'TM-AAAA-BBBB-CCCC-DDDD');
    const xml = '<?xml version="1.0"?><playerData id="8" name="Zed" timestamp="1"><positions></positions><planets></planets></playerData>';
    const answer = {
      code: 1, message: 'ok',
      activity_array: { succes: 1, max_acti_per_slot: 4, activity_array: JSON.stringify([['00h', 0], ['01h', 4], ['02h', 'x']]), check_array: JSON.stringify([['00h', 100], ['01h', 50], ['02h', 0]]) },
      top_sr_timestamp: 1_790_000_000, top_sr_fleet_points: 12_300_000, top_sr_link: 'https://ptre.chez.gg/?iid=1', fleet_json: [{ ship_type: 202, count: 1500 }],
    };
    const fetchImpl = vi.fn(async (url: string) => new Response(url.includes('ptre.chez.gg') ? JSON.stringify(answer) : xml));
    const guard = new NetworkGuard(fetchImpl, 'http://localhost:3000');
    document.body.innerHTML = '';
    const ptre = { guard, store, host: 's269-it.ogame.gameforge.com', lang: 'it', version: '1' };
    openSide({ doc: document, store, guard, t, locale: 'it', ptre }, { player: 8 });
    const root = () => document.getElementById(SIDE_ID)!.shadowRoot!;
    const button = () => [...root().querySelectorAll<HTMLButtonElement>('.actions button')].find((b) => b.textContent === 'PTRE')!;
    await vi.waitFor(() => expect(button()).toBeDefined());
    const ptreCalls = () => fetchImpl.mock.calls.filter(([u]) => u.includes('ptre.chez.gg')).map(([u]) => new URL(u));
    expect(ptreCalls()).toHaveLength(0);
    button().click();
    await vi.waitFor(() => expect(root().querySelectorAll('.ptre .bar')).toHaveLength(2));
    expect(Object.fromEntries(ptreCalls()[0]!.searchParams)).toMatchObject({ player_id: '8', pseudo: 'Zed', input_frame: 'week', tool: 'future' });
    const bars = [...root().querySelectorAll<HTMLElement>('.ptre .bar')];
    expect(bars.map((b) => b.className)).toEqual(['bar', 'bar hot']);
    expect(bars[1]!.title).toBe('01h: 4 attività, controllato al 50%');
    expect(root().querySelector('.ptre .best b')!.textContent).toBe('Flotta 12,3M punti');
    expect(root().querySelector('.ptre .ships')!.textContent).toContain('1,5k');
    expect([...root().querySelectorAll<HTMLAnchorElement>('.ptre .links a')].map((a) => a.href)).toEqual(['https://ptre.chez.gg/?iid=1', 'https://ptre.chez.gg/?country=it&univers=269&player_id=8']);
    // A redraw does not ask again; another frame does.
    openSide({ doc: document, store, guard, t, locale: 'it', ptre }, { player: 8 });
    expect(ptreCalls()).toHaveLength(1);
    [...root().querySelectorAll<HTMLButtonElement>('.ptre .chip')].find((c) => c.textContent === '24h')!.click();
    await vi.waitFor(() => expect(ptreCalls()).toHaveLength(2));
    expect(ptreCalls()[1]!.searchParams.get('input_frame')).toBe('last24h');
    // Without a team key there is no PTRE button.
    store.delete('ptre.teamKey');
    openSide({ doc: document, store, guard, t, locale: 'it', ptre }, { player: 8 });
    expect(button()).toBeUndefined();
    closeSide(document, store);
  });
});

describe('the round of the whole list, in the side bar', () => {
  const card = (id: number, coords: string[]) => ({ id, name: `P${id}`, at: Date.now(), scores: {}, ships: null, planets: coords.map((c, i) => ({ id: i + 1, name: 'x', coords: c, moon: null })) });
  const setup = () => {
    resetSideCache();
    const store = new Store(new MemoryStore(), 'round');
    store.set(MARKS_KEY, [5, 6, 7].reduce((m, id) => flagPlayer(m, id, `P${id}`, 'target', 1), EMPTY_MARKS));
    store.set('galaxy.players', { 5: card(5, ['1:200:4', '1:300:4']), 6: card(6, ['1:100:4', '1:200:9']), 7: card(7, ['1:50:4']) });
    store.set('player.status', { 7: { s: ['vacation'], at: Date.now() } });
    document.body.innerHTML = '<input id="galaxy_input" value="1"><input id="system_input" value="1"><div id="galaxyContent"></div>';
    const loads: number[] = [];
    Object.defineProperty(window, 'loadContentNew', { configurable: true, value: (_g: number, s: number) => void loads.push(s) });
    const fetchImpl = vi.fn(async (_u: string, _i?: RequestInit) => new Response('', { status: 404 }));
    const o = { doc: document, store, guard: new NetworkGuard(fetchImpl, 'http://localhost:3000'), t, locale: 'it' };
    openSide(o, { flagTab: 'target', player: null });
    const root = () => document.getElementById(SIDE_ID)!.shadowRoot!;
    return { store, loads, o, root, fetchImpl, count: () => root().querySelector('.round .count')?.textContent };
  };

  it('M goes player by player, one system per press, skips who is away, then begins again', async () => {
    const { loads, root, count, fetchImpl } = setup();
    expect(nextInSide(document, 1)).toBe(false);
    root().querySelector<HTMLInputElement>('.round .sw')!.click();
    expect(count()).toBe('0 / 4');
    await new Promise((r) => setTimeout(r, 20));
    const asked = fetchImpl.mock.calls.length;
    for (let i = 0; i < 5; i++) {
      nextInSide(document, 1000 + i * 10);
      nextInSide(document, 1001 + i * 10); // pressed again while it loads: let go
      galaxyDrawn();
    }
    // 1:200 holds two targets: once for each. P7 is on vacation: left out. Then from the start, where 1:200 is
    // already on screen: P5's turn with nothing to load, so the second press goes on.
    expect(loads).toEqual([200, 300, 100, 200, 300]);
    expect(count()).toBe('2 / 4');
    expect(root().querySelector('.ps .row.active .pname')?.textContent).toBe('P5');
    expect(fetchImpl.mock.calls.length).toBe(asked);
  });

  it('goes on from where it was on another page, and on a player\'s sheet; off, M is the sheet\'s own again', async () => {
    const { loads, root, o, count, store } = setup();
    root().querySelector<HTMLInputElement>('.round .sw')!.click();
    nextInSide(document, 1000);
    galaxyDrawn();
    document.body.innerHTML = '<input id="galaxy_input" value="1"><input id="system_input" value="1"><div id="galaxyContent"></div>';
    restoreSide(o);
    expect(count()).toBe('1 / 4');
    openSide(o, { player: 5 });
    expect(count()).toBe('1 / 4');
    nextInSide(document, 9000);
    galaxyDrawn();
    expect(loads).toEqual([200, 300]);
    // P5 has the next planet too: the sheet stays. Then it is P6's turn, and the list comes back on P6's planets.
    await vi.waitFor(() => expect(root().querySelector('.sum')).not.toBeNull());
    nextInSide(document, 15_000);
    galaxyDrawn();
    expect(root().querySelector('.sum')).toBeNull();
    expect(root().querySelector('.ps .row.current .pname')?.textContent).toBe('P6');
    openSide(o, { player: 7 });
    await vi.waitFor(() => expect(root().querySelector('.pl .row')).not.toBeNull());
    root().querySelector<HTMLInputElement>('.round .sw')!.click();
    expect(root().querySelector('.round')).toBeNull();
    expect(store.get<{ on: boolean }>('marks.round', { on: true }).on).toBe(false);
    nextInSide(document, 20_000);
    expect(loads).toEqual([200, 300, 100, 50]);
    closeSide(document, o.store);
  });

  it('opens the planets of the player it is on under their line, one player at a time, asking nothing', async () => {
    const { root, fetchImpl } = setup();
    root().querySelector<HTMLInputElement>('.round .sw')!.click();
    await new Promise((r) => setTimeout(r, 20));
    const asked = fetchImpl.mock.calls.length;
    const open = () => [...root().querySelectorAll('.ps .pl')].map((pl) => [pl.previousElementSibling!.querySelector('.pname')!.textContent, [...pl.querySelectorAll<HTMLElement>('.row [data-coords]')].map((c) => c.dataset.coords), pl.querySelector<HTMLElement>('.row.active [data-coords]')?.dataset.coords]);
    expect(open()).toEqual([]);
    const seen = [];
    for (let i = 0; i < 3; i++) {
      nextInSide(document, 1000 + i * 10);
      galaxyDrawn();
      seen.push(open());
      if (i === 0) expect(root().querySelector('.round .where2 span')!.textContent).toBe('Ora P5 1:200 · poi 1:300');
    }
    expect(seen).toEqual([
      [['P5', ['1:200:4', '1:300:4'], '1:200:4']],
      [['P5', ['1:200:4', '1:300:4'], '1:300:4']],
      [['P6', ['1:100:4', '1:200:9'], '1:100:4']],
    ]);
    expect(fetchImpl.mock.calls.length).toBe(asked);
    root().querySelector<HTMLInputElement>('.round .sw')!.click();
    expect(open()).toEqual([]);
  });

  it('the settings: who is away comes back in; a time to leave out what was just read is no longer there', () => {
    const { root, count } = setup();
    root().querySelector<HTMLInputElement>('.round .sw')!.click();
    root().querySelector<HTMLButtonElement>('.round .where2 button')!.click();
    root().querySelector<HTMLInputElement>('.round .opts input')!.click();
    expect(count()).toBe('0 / 5');
    expect(root().querySelector('.round .opts select')).toBeNull();
  });

  it('a system opened by hand still comes up; one shared by two players in a row moves the list, loading nothing', () => {
    const { store, loads, root, count } = setup();
    store.set('galaxy.players', { 5: card(5, ['1:200:4', '1:300:4']), 6: card(6, ['1:300:9', '1:400:4']) });
    resetSideCache();
    root().querySelector<HTMLInputElement>('.round .sw')!.click();
    document.querySelector<HTMLInputElement>('#system_input')!.value = '400';
    galaxyDrawn();
    expect(count()).toBe('0 / 4');
    const who = [];
    for (let i = 0; i < 4; i++) {
      nextInSide(document, 1000 + i * 10);
      if (i !== 2) galaxyDrawn();
      who.push(root().querySelector('.ps .row.current .pname')?.textContent);
    }
    expect(loads).toEqual([200, 300, 400]);
    expect(who).toEqual(['P5', 'P5', 'P6', 'P6']);
    expect(count()).toBe('4 / 4');
  });
});
