// @vitest-environment jsdom
// @vitest-environment-options { "url": "https://s281-it.ogame.gameforge.com/game/index.php?page=ingame&component=highscore" }
import { describe, expect, it, vi } from 'vitest';
import { midnightOf, normalOstatsKey, OSTATS_KEY, OSTATS_MIDNIGHT, ostatsMidnight, parseOstatsSnapshot } from '../src/data/ostats';
import { PTRE_KEY } from '../src/data/ptre';
import { decorateHighscore } from '../src/modules/highscore';
import { NetworkGuard } from '../src/core/guard';
import { MemoryStore, Store } from '../src/core/storage';
import { translator } from '../src/core/i18n';

const HOST = 's281-it.ogame.gameforge.com';
const KEY = 'osk_test0000000000000000';
// The shape of OStats' «Past highscore» answer (2026-12-03), made-up players.
const answer = { ok: true, universe: 's281-it', category: 1, type: 0, capturedAt: '2026-12-02 22:17:12.617', ageHours: 15, requestedAt: '2026-12-02T23:00:00.000Z', entries: [{ id: 1, position: 10, score: 1_090_000_000 }, { id: 2, position: 11, score: 1_000_000_000 }, { id: 3, position: 12, score: 995_000_000 }] };
const reply = (body: unknown, status = 200) => vi.fn(async (_u: string, _i?: RequestInit) => new Response(JSON.stringify(body), { status }));
const guardWith = (fetchImpl: (u: string, i?: RequestInit) => Promise<Response>) => {
  const guard = new NetworkGuard(fetchImpl, `https://${HOST}`);
  guard.closePageLoadWindow();
  return guard;
};

describe('OStats midnight highscore', () => {
  it('reads the capture time as UTC and every score by player id', () => {
    const snap = parseOstatsSnapshot(answer, 5, 6)!;
    expect(snap.at).toBe(Date.UTC(2026, 11, 2, 22, 17, 12, 617));
    expect(snap.scores).toEqual({ 1: 1_090_000_000, 2: 1_000_000_000, 3: 995_000_000 });
    expect(snap.midnight).toBe(5);
    expect(parseOstatsSnapshot({ ...answer, capturedAt: '2026-12-02T22:17:12Z' }, 5, 6)!.at).toBe(Date.UTC(2026, 11, 2, 22, 17, 12));
    expect(parseOstatsSnapshot({ error: 'premium_required', message: 'x' }, 5, 6)).toBeNull();
    expect(parseOstatsSnapshot({ ...answer, entries: [] }, 5, 6)).toBeNull();
  });

  it('takes only keys as OStats issues them', () => {
    expect(normalOstatsKey(` ${KEY} `)).toBe(KEY);
    expect(normalOstatsKey('TM-AAAA-BBBB-CCCC-DDDD')).toBeNull();
    expect(normalOstatsKey('osk_short')).toBeNull();
  });

  it('sends nothing without a key or on a universe OStats cannot name', async () => {
    const fetchImpl = reply(answer);
    const store = new Store(new MemoryStore(), 'x');
    expect(await ostatsMidnight({ guard: guardWith(fetchImpl), store, host: HOST })).toBeNull();
    store.set(OSTATS_KEY, KEY);
    expect(await ostatsMidnight({ guard: guardWith(fetchImpl), store, host: 'localhost' })).toBeNull();
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it('asks once a day for the reading before midnight, the key in the header, then keeps it until the next midnight', async () => {
    const fetchImpl = reply(answer);
    const guard = guardWith(fetchImpl);
    const store = new Store(new MemoryStore(), 'x');
    store.set(OSTATS_KEY, KEY);
    const now = new Date(2026, 11, 3, 14).getTime();
    const first = await ostatsMidnight({ guard, store, host: HOST, now });
    expect(first?.scores['2']).toBe(1_000_000_000);
    const [url, init] = fetchImpl.mock.calls[0]!;
    const u = new URL(url);
    expect(`${u.origin}${u.pathname}`).toBe('https://api.ostats.eu/v1/universes/s281-it/highscore-snapshot');
    expect(Object.fromEntries(u.searchParams)).toEqual({ category: '1', type: '0', at: new Date(2026, 11, 3).toISOString() });
    expect(init).toMatchObject({ credentials: 'omit', headers: { Authorization: `Bearer ${KEY}` } });
    expect(url).not.toContain(KEY);
    await ostatsMidnight({ guard, store, host: HOST, now: new Date(2026, 11, 3, 23, 59).getTime() });
    expect(fetchImpl).toHaveBeenCalledOnce();
    const tomorrow = new Date(2026, 11, 4, 0, 5).getTime();
    await ostatsMidnight({ guard, store, host: HOST, now: tomorrow });
    expect(fetchImpl).toHaveBeenCalledTimes(2);
    expect(store.get<{ midnight: number }>(OSTATS_MIDNIGHT, { midnight: 0 }).midnight).toBe(midnightOf(tomorrow));
  });

  it('after a refusal tries again only an hour later', async () => {
    const fetchImpl = reply({ error: 'not_found', message: 'Universe not found' }, 404);
    const guard = guardWith(fetchImpl);
    const store = new Store(new MemoryStore(), 'x');
    store.set(OSTATS_KEY, KEY);
    const now = new Date(2026, 11, 3, 14).getTime();
    expect(await ostatsMidnight({ guard, store, host: HOST, now })).toBeNull();
    expect(await ostatsMidnight({ guard, store, host: HOST, now: now + 59 * 60_000 })).toBeNull();
    expect(fetchImpl).toHaveBeenCalledOnce();
    await ostatsMidnight({ guard, store, host: HOST, now: now + 61 * 60_000 });
    expect(fetchImpl).toHaveBeenCalledTimes(2);
  });
});

describe('highscore page with OStats', () => {
  const page = () => {
    document.body.innerHTML = `<div id="categoryButtons"><a id="player" class="active navButton"></a></div><div id="typeButtons"><a id="points" class="stat_filter active navButton"></a></div>
      <table id="ranks"><thead><tr><td class="position">#</td><td class="name">Nome</td><td class="score">Punti</td></tr></thead><tbody>
      <tr id="position1"><td class="position">10</td><td class="name"><span class="playername">Ahead</span></td><td class="score">1.100.000.000</td></tr></tbody></table>`;
  };

  it('shows the points since midnight from OStats, credited and linked, instead of PTRE', async () => {
    expect(location.host).toBe(HOST);
    page();
    const now = new Date(2026, 11, 3, 14).getTime();
    const store = new Store(new MemoryStore(), 'o1');
    store.set(OSTATS_KEY, KEY);
    store.set(OSTATS_MIDNIGHT, parseOstatsSnapshot(answer, midnightOf(now), now - 3_600_000));
    store.set(PTRE_KEY, { readAt: now, at: now - 3_600_000, scores: { 1: 1 } });
    const fetchImpl = vi.fn();
    decorateHighscore({ doc: document, store, locale: 'it', t: translator('it'), guard: new NetworkGuard(fetchImpl, `https://${HOST}`), now: () => now });
    await vi.waitFor(() => expect(document.querySelector('#position1 .fut-hs-gap')).not.toBeNull());
    expect(fetchImpl).not.toHaveBeenCalled();
    expect(document.querySelector('#position1 .fut-hs-gap')?.textContent).toBe('+10,0M');
    expect(document.querySelector('#position1 .fut-hs-gap')!.getAttribute('title')).toMatch(/da mezzanotte \(OStats/);
    const age = document.querySelector<HTMLAnchorElement>('#ranks thead .fut-hs-age')!;
    expect(age.tagName).toBe('A');
    expect(age.textContent).toMatch(/^\(OStats · Δ \d+h\)$/);
    expect(age.href).toBe('https://ostats.eu/universes/s281-it');
    expect(age.target).toBe('_blank');
  });

  it('falls back to PTRE when OStats has nothing', async () => {
    page();
    const now = new Date(2026, 11, 3, 14).getTime();
    const store = new Store(new MemoryStore(), 'o2');
    store.set(PTRE_KEY, { readAt: now - 3_600_000, at: now - 15 * 3_600_000, scores: { 1: 1_095_000_000 } });
    decorateHighscore({ doc: document, store, locale: 'it', t: translator('it'), guard: new NetworkGuard(vi.fn(), `https://${HOST}`), now: () => now });
    await vi.waitFor(() => expect(document.querySelector('#position1 .fut-hs-gap')).not.toBeNull());
    expect(document.querySelector('#ranks thead .fut-hs-age')?.tagName).toBe('SPAN');
    expect(document.querySelector('#ranks thead .fut-hs-age')?.textContent).toBe('(Δ 15h)');
  });
});
