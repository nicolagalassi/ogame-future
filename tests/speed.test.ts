import { pacer } from '../src/core/when';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { exportBackup, importBackup } from '../src/core/backup';
import { onPageChange } from '../src/core/page-watch';
import { MemoryStore, Store } from '../src/core/storage';
import { markWrites } from '../src/data/device-sync';
import { idFromLink, readPlanetList } from '../src/data/planet-list';
import { checkRecent, keepRecent, RECENT_KEY, recentEntries } from '../src/data/recent-journal';
import { parseHighscoreXml } from '../src/data/universe-ranks';
import { JOURNAL_KEY, periodRange, sourceTotals, type Journal, type JournalEntry } from '../src/engines/expeditions';
import { isSynced } from '../src/engines/sync-plan';
import { renderPlanetMenu, type PlanetMenuOptions } from '../src/modules/planet-menu';
import { translator } from '../src/core/i18n';
import { PLANET_LIST_HTML, SNAPSHOT } from './fixtures';

/** What was made faster keeps an earlier reading: here, that it never shows an old one. */
const NS = 'future:s1-it.ogame.gameforge.com:7';
const HOUR = 3_600_000;
const now = new Date(2026, 11, 23, 15, 0).getTime();
const found = (at: number, metal: number): JournalEntry => ({ kind: 'expedition', at, result: 'resource', size: 1, depletion: 0, res: { metal, crystal: 0, deuterium: 0, darkMatter: 0, food: 0 }, ships: {}, lost: {}, item: null, lfXp: 0, lifeform: 0, artefacts: 0, coords: '1:2:16' }) as unknown as JournalEntry;
const long: Journal = Object.fromEntries(Array.from({ length: 400 }, (_, i) => [String(i), found(now - i * 3 * HOUR, 1000 + i)]));
const session = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
};
const days = (list: JournalEntry[], at = now) => (['today', 'yesterday'] as const).map((p) => sourceTotals(list, [], periodRange(p, at)));

describe("the journal's last days", () => {
  it('give the dock the same totals as the whole journal, without reading it', () => {
    const kv = new MemoryStore();
    const store = new Store(keepRecent(kv, () => now), NS);
    store.set(JOURNAL_KEY, long);
    const read = vi.spyOn(kv, 'get');
    const list = recentEntries(store, now);
    expect(list.length).toBeLessThan(40);
    expect(days(list)).toEqual(days(Object.values(long)));
    expect(read.mock.calls.map(([k]) => k)).toEqual([`${NS}:${RECENT_KEY}`]);
  });

  it('follow every write and a reset of the journal, and hold on the next days', () => {
    const store = new Store(keepRecent(new MemoryStore(), () => now), NS);
    store.set(JOURNAL_KEY, long);
    const more = { ...long, new: found(now, 5_000_000) };
    store.set(JOURNAL_KEY, more);
    expect(days(recentEntries(store, now))).toEqual(days(Object.values(more)));
    const later = now + 20 * HOUR;
    expect(days(recentEntries(store, later), later)).toEqual(days(Object.values(more), later));
    store.delete(JOURNAL_KEY);
    expect(recentEntries(store, now)).toEqual([]);
  });

  it('are worked out from the whole journal when missing or too short', () => {
    const kv = new MemoryStore();
    kv.set(`${NS}:${JOURNAL_KEY}`, long);
    const store = new Store(keepRecent(kv, () => now), NS);
    expect(days(recentEntries(store, now))).toEqual(days(Object.values(long)));
    // The clock set back a week: the days kept do not reach there.
    const back = now - 7 * 24 * HOUR;
    expect(days(recentEntries(store, back), back)).toEqual(days(Object.values(long), back));
  });

  it('are put right once per tab when an older Future wrote the journal without them', () => {
    const kv = new MemoryStore();
    const store = new Store(keepRecent(kv, () => now), NS);
    store.set(JOURNAL_KEY, long);
    const more = { ...long, new: found(now, 9_000_000) };
    kv.set(`${NS}:${JOURNAL_KEY}`, more);
    const tab = session();
    expect(checkRecent(store, tab, now)).toBe(true);
    expect(days(recentEntries(store, now))).toEqual(days(Object.values(more)));
    expect(checkRecent(store, tab, now)).toBe(false);
    expect(checkRecent(store, session(), now)).toBe(false);
  });

  it('stay on this device: no backup, no sync; a backup brought in renews them', () => {
    const kv = markWrites(keepRecent(new MemoryStore(), () => now));
    kv.set(`${NS}:${JOURNAL_KEY}`, long);
    expect(isSynced(`${NS}:${RECENT_KEY}`)).toBe(false);
    const file = exportBackup(kv, now);
    expect(Object.keys(file.data)).toEqual([`${NS}:${JOURNAL_KEY}`]);
    const other = keepRecent(new MemoryStore(), () => now);
    importBackup(other, JSON.stringify(file));
    expect(days(recentEntries(new Store(other, NS), now))).toEqual(days(Object.values(long)));
  });
});

describe('one watch over the page', () => {
  const settle = () => new Promise((r) => setTimeout(r, 30));
  beforeEach(() => { document.body.innerHTML = '<div class="OGameClock">1</div><time class="countdown">9s</time><div id="box"></div>'; });

  it('wakes for elements, once for a burst; not for the clock, a countdown or plain text; stops when asked', async () => {
    const run = vi.fn();
    const stop = onPageChange(document, 5, run);
    document.querySelector('.OGameClock')!.innerHTML = '<span>2</span>';
    document.querySelector('time')!.textContent = '8s';
    document.getElementById('box')!.textContent = 'plain';
    await settle();
    expect(run).not.toHaveBeenCalled();
    document.getElementById('box')!.innerHTML = '<p></p>';
    document.getElementById('box')!.append(document.createElement('p'));
    await settle();
    expect(run).toHaveBeenCalledTimes(1);
    // An element taken away counts too.
    document.getElementById('box')!.textContent = 'gone';
    await settle();
    expect(run).toHaveBeenCalledTimes(2);
    stop();
    document.getElementById('box')!.innerHTML = '<p></p>';
    await settle();
    expect(run).toHaveBeenCalledTimes(2);
  });
});

describe('the planet menu drawn again', () => {
  const draw = (change: Partial<PlanetMenuOptions> = {}) => {
    renderPlanetMenu({ doc: document, entries: readPlanetList(document), snapshot: SNAPSHOT, settings: { showTotals: true }, now: 0, locale: 'it', t: translator('it'), onSync: async () => true, ...change });
    return document.querySelector('.fut-toolbar');
  };
  beforeEach(() => { document.body.innerHTML = PLANET_LIST_HTML; });

  it('keeps the one on the page when nothing it shows changed', () => {
    expect(draw({ now: 20_000 })).toBe(draw());
  });

  it('is drawn anew for each thing that changed', () => {
    let last = draw();
    const body = SNAPSHOT.bodies[0]!;
    const changes: Partial<PlanetMenuOptions>[] = [
      { now: 60_000 },
      { settings: { showTotals: false } },
      { snapshot: { ...SNAPSHOT, bodies: SNAPSHOT.bodies.map((b) => (b === body ? { ...b, resources: { ...b.resources, metal: b.resources.metal + 1 } } : b)) } },
      { queues: { at: 0, bodies: { [String(body.id)]: [{ kind: 'building', name: 'x', level: 2, end: 9e12 }] } } },
      { flying: { metal: 5, crystal: 0, deuterium: 0 } },
      { visits: { [String(body.id)]: 1 } },
      { planCount: 3 },
      { planGap: 5_000_000 },
      { moveClash: new Set(['1']) },
      { locale: 'en' },
    ];
    for (const change of changes) {
      const next = draw(change);
      expect(next, JSON.stringify(change)).not.toBe(last);
      last = next;
    }
  });

  it('comes back when the game wiped the bar or one planet of it', () => {
    draw();
    document.querySelector('.fut-toolbar')!.remove();
    expect(draw()).not.toBeNull();
    const row = document.querySelector('#planetList .smallplanet')!;
    row.classList.remove('fut-row');
    draw();
    expect(row.classList.contains('fut-row')).toBe(true);
  });
});

describe('read as text', () => {
  it('the public ranks: any attribute order, decimals, players without a rank left out', () => {
    const xml = '<?xml version="1.0"?><highscore category="1" type="0"><player position="1" id="12" score="99.7"/><player score="5" id="13" position="2" ships="4"/><player id="14" position="0" score="1"/></highscore>';
    expect(parseHighscoreXml(xml, 5)).toEqual({ at: 5, ranks: { 12: [1, 99], 13: [2, 5] } });
    expect(parseHighscoreXml('<html></html>', 5)).toBeNull();
    expect(parseHighscoreXml('<highscore></highscore>', 5)).toBeNull();
    expect(parseHighscoreXml('<highscore></highscore>', 5, true)).toEqual({ at: 5, ranks: {} });
  });

  it("a planet link's id", () => {
    const link = (href: string) => Object.assign(document.createElement('a'), { href });
    expect(idFromLink(link('https://x/game/index.php?page=ingame&component=overview&cp=33'))).toBe(33);
    expect(idFromLink(link('https://x/game/index.php?cp=33#top'))).toBe(33);
    expect(idFromLink(link('https://x/game/index.php?acp=33&cp='))).toBeNull();
    expect(idFromLink(null)).toBeNull();
  });
});

describe('pacer', () => {
  it('pauses only after a long stretch of work, and counts again from the pause', async () => {
    let now = 0;
    const pause = vi.fn(() => Promise.resolve());
    const breathe = pacer({ performance: { now: () => now }, scheduler: { yield: pause } } as unknown as Window, 20);
    now = 10;
    await breathe();
    expect(pause).not.toHaveBeenCalled();
    now = 30;
    await breathe();
    expect(pause).toHaveBeenCalledTimes(1);
    now = 45;
    await breathe();
    expect(pause).toHaveBeenCalledTimes(1);
  });
});
