// @vitest-environment jsdom
// @vitest-environment-options { "url": "https://s281-it.ogame.gameforge.com/game/index.php?page=ingame&component=highscore" }
// OStats' API was tried in 0.3.222 for the points since midnight and removed in 0.3.223 (Nicola, 2026-12-03):
// PTRE already reads every community's highscore at its local midnight. These tests keep it out: a key or
// a reading left in the player's storage by 0.3.222 is never used, and nothing goes to api.ostats.eu.
import { describe, expect, it, vi } from 'vitest';
import { PTRE_KEY } from '../src/data/ptre';
import { decorateHighscore } from '../src/modules/highscore';
import { GuardError, NetworkGuard } from '../src/core/guard';
import { exportBackup } from '../src/core/backup';
import { MemoryStore, Store } from '../src/core/storage';
import { translator } from '../src/core/i18n';

const HOST = 's281-it.ogame.gameforge.com';
const KEY = 'osk_test0000000000000000';
// What 0.3.222 left in storage: the player's key and the last midnight reading.
const leftovers = (store: Store, now: number) => {
  store.set('ostats.key', KEY);
  store.set('ostats.midnight', { readAt: now, at: now - 3_600_000, midnight: now - 14 * 3_600_000, scores: { 1: 1 } });
  store.set('ostats.miss', { midnight: now - 14 * 3_600_000, at: now });
};
// PTRE's answer to api_get_ranks.php, made-up players.
const ptreAnswer = (at: number) => ({ code: 1, ranks_array: [{ player_id: 1, timestamp: Math.floor(at / 1000), total_score: 1_095_000_000 }] });
const page = () => {
  document.body.innerHTML = `<div id="categoryButtons"><a id="player" class="active navButton"></a></div><div id="typeButtons"><a id="points" class="stat_filter active navButton"></a></div>
    <table id="ranks"><thead><tr><td class="position">#</td><td class="name">Nome</td><td class="score">Punti</td></tr></thead><tbody>
    <tr id="position1"><td class="position">10</td><td class="name"><span class="playername">Ahead</span></td><td class="score">1.100.000.000</td></tr></tbody></table>`;
};

describe('OStats removed (0.3.223)', () => {
  it('the guard refuses api.ostats.eu for every reason and path', async () => {
    const fetchImpl = vi.fn(async () => new Response('{}'));
    const guard = new NetworkGuard(fetchImpl, `https://${HOST}`);
    const snap = 'https://api.ostats.eu/v1/universes/s281-it/highscore-snapshot?category=1&type=0&at=2026-12-02T23%3A00%3A00.000Z';
    await expect(guard.request(snap, 'page-load')).rejects.toBeInstanceOf(GuardError);
    guard.closePageLoadWindow();
    await expect(guard.request(snap, 'user-view')).rejects.toBeInstanceOf(GuardError);
    await expect(guard.request(snap, 'user-sync')).rejects.toBeInstanceOf(GuardError);
    await expect(guard.request(snap, 'user-browse')).rejects.toBeInstanceOf(GuardError);
    await expect(guard.request('https://api.ostats.eu/v1/universes', 'user-view')).rejects.toBeInstanceOf(GuardError);
    await expect(guard.request('https://api.ostats.eu/v1/universes/s281-it/players', 'user-view')).rejects.toBeInstanceOf(GuardError);
    await expect(guard.request('https://api.ostats.eu/v1/universes/s281-it/highscore?category=1&type=0', 'user-view')).rejects.toBeInstanceOf(GuardError);
    await expect(guard.request('https://api.ostats.eu/v1/universes/s281-it/players/1/history', 'user-sync')).rejects.toBeInstanceOf(GuardError);
    await expect(guard.request('https://ostats.eu/universes/s281-it', 'user-view')).rejects.toBeInstanceOf(GuardError);
    expect(fetchImpl).not.toHaveBeenCalled();
    expect(guard.log).toHaveLength(9);
    expect(guard.log.every((e) => !e.allowed)).toBe(true);
  });

  it('with a leftover key and reading, the highscore shows PTRE\'s snapshot, unlinked and unnamed', async () => {
    expect(location.host).toBe(HOST);
    page();
    const now = new Date(2026, 11, 3, 14).getTime();
    const store = new Store(new MemoryStore(), 'r1');
    leftovers(store, now);
    store.set(PTRE_KEY, { readAt: now - 3_600_000, at: now - 15 * 3_600_000, scores: { 1: 1_095_000_000 } });
    const fetchImpl = vi.fn();
    decorateHighscore({ doc: document, store, locale: 'it', t: translator('it'), guard: new NetworkGuard(fetchImpl, `https://${HOST}`), now: () => now });
    await vi.waitFor(() => expect(document.querySelector('#position1 .fut-hs-gap')).not.toBeNull());
    expect(fetchImpl).not.toHaveBeenCalled();
    const gap = document.querySelector('#position1 .fut-hs-gap')!;
    expect(gap.textContent).toBe('+5,0M');
    expect(gap.classList.contains('up')).toBe(true);
    expect(gap.getAttribute('title')).toMatch(/dalla classifica PTRE/);
    expect(gap.getAttribute('title')).not.toMatch(/OStats|mezzanotte/);
    const age = document.querySelector('#ranks thead .fut-hs-age')!;
    expect(age.tagName).toBe('SPAN');
    expect(age.textContent).toBe('(Δ 15h)');
    expect(age.getAttribute('title')).toMatch(/^Differenza dalla classifica PTRE/);
    expect(document.querySelector('#ranks a.fut-hs-age')).toBeNull();
    expect(document.body.innerHTML).not.toContain('ostats');
    expect(document.body.innerHTML).not.toContain('OStats');
  });

  it('with a leftover key and no PTRE snapshot yet, asks PTRE and only PTRE, without the key', async () => {
    page();
    const now = new Date(2026, 11, 3, 14).getTime();
    const store = new Store(new MemoryStore(), 'r2');
    leftovers(store, now);
    const fetchImpl = vi.fn(async (_u: string, _i?: RequestInit) => new Response(JSON.stringify(ptreAnswer(now - 15 * 3_600_000))));
    const guard = new NetworkGuard(fetchImpl, `https://${HOST}`);
    guard.closePageLoadWindow();
    decorateHighscore({ doc: document, store, locale: 'it', t: translator('it'), guard, now: () => now });
    await vi.waitFor(() => expect(document.querySelector('#position1 .fut-hs-gap')).not.toBeNull());
    expect(fetchImpl).toHaveBeenCalledOnce();
    const [url, init] = fetchImpl.mock.calls[0]!;
    const u = new URL(url);
    expect(u.host).toBe('ptre.chez.gg');
    expect(u.pathname).toBe('/scripts/api_get_ranks.php');
    expect(u.searchParams.get('country')).toBe('it');
    expect(u.searchParams.get('univers')).toBe('281');
    expect(url).not.toContain('osk_');
    expect(JSON.stringify(init ?? {})).not.toContain('osk_');
    expect(JSON.stringify(guard.log)).not.toContain('ostats');
    expect(document.querySelector('#position1 .fut-hs-gap')!.textContent).toBe('+5,0M');
    expect(document.querySelector('#ranks thead .fut-hs-age')!.textContent).toBe('(Δ 15h)');
  });

  it('a leftover key never goes into a backup file', () => {
    const kv = new MemoryStore();
    leftovers(new Store(kv, 'future:s281-it:7'), 5);
    const file = exportBackup(kv, 5);
    expect(Object.keys(file.data)).not.toContain('future:s281-it:7:ostats.key');
    expect(JSON.stringify(file)).not.toContain('osk_');
  });
});
