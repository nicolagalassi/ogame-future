// @vitest-environment jsdom
// @vitest-environment-options {"url":"https://s808-en.ogame.gameforge.com/game/index.php?page=ingame&component=galaxy"}
// OStats Sync on the player sheet (Nicola, 2026-12-05): a line says what the last answer brought and whether it
// added anything Future did not know; «Aggiorna» asks at once, past the two-minute floor.
import { describe, expect, it, vi } from 'vitest';
import { closeSide, openSide, resetSideCache, SIDE_ID } from '../src/modules/marks/side';
import { MARKS_KEY, loadMarks } from '../src/engines/marks';
import { POSITIONS_KEY, type Positions } from '../src/engines/positions';
import { MemoryStore, Store } from '../src/core/storage';
import { NetworkGuard } from '../src/core/guard';
import { translator } from '../src/core/i18n';
import { OSYNC_PLANETS_AT_KEY, OSYNC_TOKEN_KEY } from '../src/data/ostats-sync';

const t = translator('it');
const xml = '<?xml version="1.0"?><playerData id="8" name="Zed" timestamp="1"><positions></positions><planets><planet id="1" name="Home" coords="1:300:4"/></planets></playerData>';

describe('OStats Sync on the player sheet', () => {
  it('shows what came, adds the planets the API does not list yet, and «Aggiorna» asks again at once', async () => {
    resetSideCache();
    const store = new Store(new MemoryStore(), 'osheet');
    store.set(OSYNC_TOKEN_KEY, 'oo_secret');
    const when = new Date(Date.now() - 60_000).toISOString();
    const roster = [{ coords: '1:300:4', player_id: 8, timestamp_iso: when }, { coords: '2:10:5', player_id: 8, has_moon: true, timestamp_iso: when }];
    // Future's own galaxy reading of the home planet is newer: OStats does not overwrite it.
    store.set(POSITIONS_KEY, { '1:300:4': { player: 8, name: 'Home', moon: false, debris: 0, act: [null, null], at: Date.now() } });
    const cross = vi.fn(async () => new Response(JSON.stringify(roster)));
    const guard = new NetworkGuard(vi.fn(async () => new Response(xml)), location.origin, undefined, cross);
    guard.closePageLoadWindow();
    document.body.innerHTML = '';
    openSide({ doc: document, store, guard, t, locale: 'it' }, { player: 8 });
    const root = () => document.getElementById(SIDE_ID)!.shadowRoot!;
    const line = () => root().querySelector('.foot.osync span')?.textContent ?? '';
    await vi.waitFor(() => expect(line()).toMatch(/^OStats Sync: 2 pianeti del team, alle \d\d:\d\d · 1 aggiunti o aggiornati qui$/));
    expect(store.get<Positions>(POSITIONS_KEY, {})['2:10:5']).toMatchObject({ player: 8, moon: true, ostats: true });
    expect([...root().querySelectorAll('.pl .row .coords')].map((b) => b.textContent)).toContain('2:10:5');
    // Within two minutes the sheet does not ask on its own; the button does, and now nothing is new.
    expect(cross).toHaveBeenCalledTimes(1);
    root().querySelector<HTMLButtonElement>('.foot.osync button')!.click();
    await vi.waitFor(() => expect(line()).toContain('già tutti noti'));
    expect(cross).toHaveBeenCalledTimes(2);
    closeSide(document, store);
  });

  it('within two minutes the sheet neither asks nor redraws on its own, while the public API is still loading', async () => {
    // Regression: a skipped pull used to redraw the sheet, which pulled again before the API answered: an endless
    // loop that froze the game page (the API answer, a later task, never got its turn).
    resetSideCache();
    const store = new Store(new MemoryStore(), 'osheet3');
    store.set(OSYNC_TOKEN_KEY, 'oo_secret');
    store.set(OSYNC_PLANETS_AT_KEY, { 8: Date.now() });
    const cross = vi.fn(async () => new Response('[]'));
    const slow = vi.fn(() => new Promise<Response>((r) => setTimeout(() => r(new Response(xml)), 30)));
    const guard = new NetworkGuard(slow, location.origin, undefined, cross);
    guard.closePageLoadWindow();
    document.body.innerHTML = '';
    openSide({ doc: document, store, guard, t, locale: 'it' }, { player: 8 });
    const root = () => document.getElementById(SIDE_ID)!.shadowRoot!;
    await vi.waitFor(() => expect(root().querySelector('.foot.osync span')?.textContent).toBe('OStats Sync: ancora nessuna risposta per questo giocatore'));
    expect(cross).not.toHaveBeenCalled();
    closeSide(document, store);
  });

  it('reopening the sheet in the same page asks again after two minutes, a redraw never does', async () => {
    resetSideCache();
    const store = new Store(new MemoryStore(), 'osheet4');
    store.set(OSYNC_TOKEN_KEY, 'oo_secret');
    const cross = vi.fn(async () => new Response('[]'));
    const guard = new NetworkGuard(vi.fn(async () => new Response(xml)), location.origin, undefined, cross);
    guard.closePageLoadWindow();
    document.body.innerHTML = '';
    const o = { doc: document, store, guard, t, locale: 'it' };
    openSide(o, { player: 8 });
    const root = () => document.getElementById(SIDE_ID)!.shadowRoot!;
    await vi.waitFor(() => expect(root().querySelector('.foot.osync span')?.textContent).toContain('0 pianeti del team'));
    expect(cross).toHaveBeenCalledTimes(1);
    openSide(o, { player: null });
    openSide(o, { player: 8 });
    openSide(o, {});
    await new Promise((r) => setTimeout(r, 20));
    expect(cross).toHaveBeenCalledTimes(1);
    // Two minutes later the same reopening asks.
    store.set(OSYNC_PLANETS_AT_KEY, { 8: Date.now() - 121_000 });
    openSide(o, { player: null });
    openSide(o, { player: 8 });
    await vi.waitFor(() => expect(cross).toHaveBeenCalledTimes(2));
    openSide(o, {});
    await new Promise((r) => setTimeout(r, 20));
    expect(cross).toHaveBeenCalledTimes(2);
    closeSide(document, store);
  });

  it('folds «Non più suoi» under one line when OStats has as many planets as the API lists', async () => {
    resetSideCache();
    const store = new Store(new MemoryStore(), 'osheet5');
    store.set(OSYNC_TOKEN_KEY, 'oo_secret');
    const when = new Date(Date.now() - 60_000).toISOString();
    // Another player than the tests above: the sheet's public API answer stays cached for the page.
    // The API still lists 1:300:6, the galaxy showed it empty; the player moved it to 3:40:5 (OStats knows).
    const api = '<?xml version="1.0"?><playerData id="9" name="Ann" timestamp="1"><positions></positions><planets><planet id="1" name="Home" coords="1:300:4"/><planet id="2" name="Lost" coords="1:300:6"/></planets></playerData>';
    store.set(POSITIONS_KEY, { '1:300:6': { player: 0, name: '', moon: false, debris: 0, act: [null, null], at: Date.now() - 3_600_000 } });
    let roster = [{ coords: '1:300:4', captured_at: when }, { coords: '3:40:5', captured_at: when }];
    const cross = vi.fn(async () => new Response(JSON.stringify(roster)));
    const guard = new NetworkGuard(vi.fn(async () => new Response(api)), location.origin, undefined, cross);
    guard.closePageLoadWindow();
    document.body.innerHTML = '';
    const o = { doc: document, store, guard, t, locale: 'it' };
    openSide(o, { player: 9 });
    const root = () => document.getElementById(SIDE_ID)!.shadowRoot!;
    await vi.waitFor(() => expect(root().querySelector('details.pl.gone')).not.toBeNull());
    const fold = root().querySelector<HTMLDetailsElement>('details.pl.gone')!;
    expect(fold.open).toBe(false);
    expect(fold.querySelector('summary')!.textContent).toBe('Non più suoi · 1 · OStats ha tutti i suoi 2 pianeti');
    // Unfolded by a click, it stays open through a redraw.
    fold.open = true;
    fold.dispatchEvent(new Event('toggle'));
    openSide(o, {});
    expect(root().querySelector<HTMLDetailsElement>('details.pl.gone')!.open).toBe(true);
    // OStats with fewer planets than the API: the old positions may help find one, shown as before.
    roster = [{ coords: '1:300:4', captured_at: when }];
    root().querySelector<HTMLButtonElement>('.foot.osync button')!.click();
    await vi.waitFor(() => expect(root().querySelector('div.pl.gone')).not.toBeNull());
    expect(root().querySelector('details.pl.gone')).toBeNull();
    closeSide(document, store);
  });

  it('shows the activity and debris a team member read, while fresh', async () => {
    resetSideCache();
    const store = new Store(new MemoryStore(), 'osheet6');
    store.set(OSYNC_TOKEN_KEY, 'oo_secret');
    const when = new Date(Date.now() - 5 * 60_000).toISOString();
    const api = '<?xml version="1.0"?><playerData id="10" name="Bo" timestamp="1"><positions></positions><planets><planet id="1" name="Home" coords="4:5:6"/></planets></playerData>';
    const cross = vi.fn(async () => new Response(JSON.stringify([{ coords: '4:5:6', captured_at: when, has_moon: true, activity_min: 22, moon_activity_min: null, debris: 31_000 }])));
    const guard = new NetworkGuard(vi.fn(async () => new Response(api)), location.origin, undefined, cross);
    guard.closePageLoadWindow();
    document.body.innerHTML = '';
    openSide({ doc: document, store, guard, t, locale: 'it' }, { player: 10 });
    const root = () => document.getElementById(SIDE_ID)!.shadowRoot!;
    await vi.waitFor(() => expect(root().querySelector('.pl .row .act.mid')?.textContent).toBe('22'));
    const row = root().querySelector('.pl .row')!;
    // The moon's activity was not said: '?'. The debris shows as read.
    expect(row.querySelectorAll('.act')[1]!.classList.contains('unknown')).toBe(true);
    expect(row.querySelector('.cell-r.has')?.textContent).toBe('31,0k');
    closeSide(document, store);
  });

  it('the OStats list brings the team\'s targets and notes with one click', async () => {
    resetSideCache();
    const store = new Store(new MemoryStore(), 'osheet7');
    store.set(OSYNC_TOKEN_KEY, 'oo_secret');
    const cross = vi.fn(async () => new Response(JSON.stringify([{ player_id: 21, player_name: 'Gil', notes_md: 'moon 4:5:6' }])));
    const guard = new NetworkGuard(vi.fn(async () => new Response('<?xml version="1.0"?><players></players>')), location.origin, undefined, cross);
    guard.closePageLoadWindow();
    document.body.innerHTML = '';
    openSide({ doc: document, store, guard, t, locale: 'it' }, { flagTab: 'ostats', player: null });
    const root = () => document.getElementById(SIDE_ID)!.shadowRoot!;
    expect(root().querySelector('.chip[aria-label="OStats (team)"]')).not.toBeNull();
    expect(cross).not.toHaveBeenCalled();
    root().querySelector<HTMLButtonElement>('.psync button')!.click();
    await vi.waitFor(() => expect(root().querySelector('.psync .msg')?.textContent).toBe('Il team ha 1 bersagli su OStats; 1 nuovi qui. 1 note prese.'));
    expect(loadMarks(store.get(MARKS_KEY, null)).players['21']).toMatchObject({ flag: 'ostats', name: 'Gil', note: 'moon 4:5:6' });
    closeSide(document, store);
  });

  it('says nothing about OStats when the account is not connected', async () => {
    resetSideCache();
    const store = new Store(new MemoryStore(), 'osheet2');
    const cross = vi.fn(async () => new Response('[]'));
    const guard = new NetworkGuard(vi.fn(async () => new Response(xml)), location.origin, undefined, cross);
    document.body.innerHTML = '';
    openSide({ doc: document, store, guard, t, locale: 'it' }, { player: 8 });
    const root = () => document.getElementById(SIDE_ID)!.shadowRoot!;
    await vi.waitFor(() => expect(root().querySelector('.pl')).not.toBeNull());
    expect(root().querySelector('.foot.osync')).toBeNull();
    expect(cross).not.toHaveBeenCalled();
    closeSide(document, store);
  });
});

describe('«Orari» on the player sheet (OStats Sync activity matrix)', () => {
  it('asks only on the click, draws the 24 hours, and a weekday chip asks that view once', async () => {
    resetSideCache();
    const store = new Store(new MemoryStore(), 'osheet-hours');
    store.set(OSYNC_TOKEN_KEY, 'oo_secret');
    store.set(OSYNC_PLANETS_AT_KEY, { 8: Date.now() });
    const team = '0f0f0f0f-1111-4222-8333-444455556666';
    const matrix = { scope: 'all', coverageDays: 3, lastSampleAt: '2026-11-30T19:20:00.000Z', bodies: [{ coords: '1:300:4', samples: [{ minute: 1220, activityMinutes: 0 }, { minute: 600, activityMinutes: 60 }] }] };
    const cross = vi.fn(async (url: string) => new Response(JSON.stringify(url.includes('team-streams') ? { streams: [{ teamId: team }] } : matrix)));
    const guard = new NetworkGuard(vi.fn(async () => new Response(xml)), location.origin, undefined, cross);
    guard.closePageLoadWindow();
    document.body.innerHTML = '';
    openSide({ doc: document, store, guard, t, locale: 'it' }, { player: 8 });
    const root = () => document.getElementById(SIDE_ID)!.shadowRoot!;
    const button = () => [...root().querySelectorAll<HTMLButtonElement>('.actions button')].find((b) => b.textContent === 'Orari');
    await vi.waitFor(() => expect(button()).toBeTruthy());
    expect(cross).not.toHaveBeenCalled();
    // The site of OStats Sync, on the OStats Sync line: a plain link in a new tab, no request of ours.
    const site = root().querySelector<HTMLAnchorElement>('.foot.osync a')!;
    expect(site.textContent).toBe('sync.ostats.eu');
    expect(site.href).toBe('https://sync.ostats.eu/');
    expect(site.target).toBe('_blank');
    expect(site.rel).toBe('noopener noreferrer');
    expect(site.title).toBe(t('osync.siteHint'));
    button()!.click();
    await vi.waitFor(() => expect(root().querySelectorAll('.ptre .bars .bar')).toHaveLength(24));
    expect(cross).toHaveBeenCalledTimes(2);
    const bars = [...root().querySelectorAll<HTMLElement>('.ptre .bars .bar')];
    expect(bars[20]!.title).toBe('20:00: 1 attività su 1 osservazioni');
    expect(bars[20]!.className).toBe('bar hot');
    expect(bars[10]!.className).toBe('bar');
    expect(bars[3]!.className).toBe('bar none');
    expect(root().querySelector('.ptre .msg')?.textContent).toMatch(/^Giorni osservati: 3 · /);
    // A weekday: one more call (the team is kept), with that weekday; going back to «Tutti» asks nothing.
    [...root().querySelectorAll<HTMLButtonElement>('.ptre .chips .chip')][2]!.click();
    await vi.waitFor(() => expect(cross).toHaveBeenCalledTimes(3));
    expect(String(cross.mock.calls[2]![0])).toMatch(/scope=weekday&weekday=1&/);
    [...root().querySelectorAll<HTMLButtonElement>('.ptre .chips .chip')][0]!.click();
    await new Promise((r) => setTimeout(r, 20));
    expect(cross).toHaveBeenCalledTimes(3);
    closeSide(document, store);
  });

  it('after an answer that never came, a click on the same view asks again', async () => {
    resetSideCache();
    const store = new Store(new MemoryStore(), 'osheet-hours-retry');
    store.set(OSYNC_TOKEN_KEY, 'oo_secret');
    store.set(OSYNC_PLANETS_AT_KEY, { 8: Date.now() });
    const cross = vi.fn(async () => { throw new TypeError('network error'); });
    const guard = new NetworkGuard(vi.fn(async () => new Response(xml)), location.origin, undefined, cross);
    guard.closePageLoadWindow();
    document.body.innerHTML = '';
    openSide({ doc: document, store, guard, t, locale: 'it' }, { player: 8 });
    const root = () => document.getElementById(SIDE_ID)!.shadowRoot!;
    const button = () => [...root().querySelectorAll<HTMLButtonElement>('.actions button')].find((b) => b.textContent === 'Orari');
    await vi.waitFor(() => expect(button()).toBeTruthy());
    button()!.click();
    await vi.waitFor(() => expect(root().querySelector('.ptre .msg.err')).toBeTruthy());
    expect(cross).toHaveBeenCalledTimes(1);
    [...root().querySelectorAll<HTMLButtonElement>('.ptre .chips .chip')][0]!.click();
    await vi.waitFor(() => expect(cross).toHaveBeenCalledTimes(2));
    closeSide(document, store);
  });

  it('has no «Orari» button nor OStats Sync line while OStats is not connected', async () => {
    resetSideCache();
    const store = new Store(new MemoryStore(), 'osheet-hours2');
    const guard = new NetworkGuard(vi.fn(async () => new Response(xml)), location.origin, undefined, vi.fn());
    guard.closePageLoadWindow();
    document.body.innerHTML = '';
    openSide({ doc: document, store, guard, t, locale: 'it' }, { player: 8 });
    const root = () => document.getElementById(SIDE_ID)!.shadowRoot!;
    await vi.waitFor(() => expect(root().querySelector('.actions')).toBeTruthy());
    expect([...root().querySelectorAll('.actions button')].map((b) => b.textContent)).not.toContain('Orari');
    expect(root().querySelector('.foot.osync')).toBeNull();
    closeSide(document, store);
  });
});
