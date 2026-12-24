import { describe, expect, it } from 'vitest';
import { openJournal, closeJournal } from '../src/modules/messages/journal-view';
import { MemoryStore, Store } from '../src/core/storage';
import { translator } from '../src/core/i18n';
import { ARCHIVE_KEY, emptyArchive, inferredEntries, INFERRED_GAP, orionEvents, orionTotals, syncArchive, type Archive, type RewardReport } from '../src/engines/orion';

const H = 3_600_000;
const NOW = new Date(2026, 11, 10, 20, 0, 0).getTime();
const report = (at: number, coords: string, metal = 1000): RewardReport => ({ at, coords, metal, crystal: 0, deuterium: 0, lithium: 0, ships: {}, other: [] });
const none = () => null;

describe('Orion: anomalies known only from the inbox', () => {
  it('groups the reward reports by coordinates, a new anomaly after a long gap', () => {
    const a: Archive = { ...emptyArchive(), rewards: { m1: report(NOW - 10 * H, '7:296:11'), m2: report(NOW - 7 * H, '7:296:11'), m3: report(NOW - 9 * H, '3:12:4'), m4: report(NOW - 10 * H - INFERRED_GAP - H, '7:296:11') } };
    const list = inferredEntries(a, NOW);
    expect(list).toHaveLength(3);
    const at7 = list.filter((e) => e.coords === '7:296:11').sort((x, y) => x.spawnedAt - y.spawnedAt);
    expect(at7.map((e) => e.spawnedAt)).toEqual([NOW - 10 * H - INFERRED_GAP - H, NOW - 10 * H]);
    expect(at7[1]).toMatchObject({ inferred: true, located: true, status: 'collected', lastSeen: NOW - 7 * H, endedAt: NOW - 7 * H, name: '', level: 0 });
    // Each report counts under its own anomaly, none under «no anomaly».
    const events = orionEvents(a, new Set(), NOW);
    expect(events.every((ev) => ev.entry !== '')).toBe(true);
    expect(orionTotals(events.filter((ev) => ev.entry === at7[1]!.id), none).gain).toBe(2000);
  });

  it('leaves out what an archived anomaly already takes', () => {
    const base = syncArchive(emptyArchive(), [{ id: 'A', name: 'Chaos', coords: '7:296:11', level: 547, stars: 1, mode: 'PvP', kind: 'Battaglia', spawnedAt: NOW - 12 * H, wave: 1, waves: 10 }], NOW - 11 * H);
    const a: Archive = { ...base, rewards: { m1: report(NOW - 10 * H, '7:296:11') } };
    expect(inferredEntries(a, NOW)).toEqual([]);
    expect(orionEvents(a, new Set(), NOW).find((ev) => ev.kind === 'collect')?.entry).toBe('A');
  });

  it('takes the anomaly id a battle names; a battle alone is running, then expired', () => {
    const battle = (at: number, entry: string) => ({ at, coords: '5:5:5', entry, lost: { 204: 3 }, won: true, draw: false });
    const a: Archive = { ...emptyArchive(), battles: { b1: battle(NOW - 2 * H, '987'), b2: battle(NOW - 60 * H, '') } };
    const list = inferredEntries(a, NOW).sort((x, y) => x.spawnedAt - y.spawnedAt);
    expect(list.map((e) => [e.id, e.status, e.endedAt])).toEqual([[`inbox:5:5:5:${NOW - 60 * H}`, 'expired', NOW - 60 * H], ['987', 'running', 0]]);
    const events = orionEvents(a, new Set(), NOW);
    expect(events.map((ev) => ev.entry).sort()).toEqual(['987', `inbox:5:5:5:${NOW - 60 * H}`]);
  });

  it('the journal counts and lists them, without a × (nothing stored to take away)', () => {
    const store = new Store(new MemoryStore(), 'inf');
    store.set(ARCHIVE_KEY, { ...emptyArchive(), rewards: { m1: report(NOW - 3 * H, '7:296:11'), m2: report(NOW - 2 * H, '3:12:4'), m3: report(NOW - H, '7:296:11') } });
    const t = translator('it');
    openJournal({ doc: document, store, now: NOW, locale: 'it', t, kind: 'orion' });
    const root = document.getElementById('fut-journal')!.shadowRoot!;
    expect([...root.querySelectorAll('button')].some((b) => b.getAttribute('aria-label') === 'Orion · 2')).toBe(true);
    const rows = [...root.querySelectorAll('table.otable tr')].slice(1);
    expect(rows).toHaveLength(2);
    expect(rows.every((r) => r.getAttribute('title') === t('orion.inferred'))).toBe(true);
    expect(root.querySelector('table.otable .odel')).toBeNull();
    // The anomalies in a zone below the result's own row, where the result stops (issue 501; measured by bench.mjs journal).
    expect([...root.querySelector('.sheet')!.children].map((x) => x.className)).toEqual(['pair', 'wide']);
    closeJournal(document);
  });
});

describe('Orion journal: by type', () => {
  it('ranks the types of anomaly by what they returned per lithium, with the realised × in the summary', () => {
    const store = new Store(new MemoryStore(), 'bytype');
    const wave = (at: number, cost: number, metal: number) => ({ at, wave: 1, waves: 1, cost, lithium: 0, metal, crystal: 0, deuterium: 0, other: [], ships: {} });
    const entry = (id: string, name: string, at: number, cost: number, metal: number) => ({ id, name, coords: `1:2:${id.length}`, level: 600, stars: 3, mode: 'PvE', kind: 'Battaglia', spawnedAt: at, wave: 1, waves: 1, firstSeen: at, lastSeen: at, status: 'collected', endedAt: at, collections: [wave(at, cost, metal)] });
    store.set(ARCHIVE_KEY, { ...emptyArchive(), entries: {
      a: entry('a', 'Incontro alieno', NOW - 3 * H, 1_000_000, 10_000_000),
      bb: entry('bb', 'Covo dei pirati', NOW - 2 * H, 1_000_000, 40_000_000),
    } });
    openJournal({ doc: document, store, now: NOW, locale: 'it', t: translator('it'), kind: 'orion' });
    const root = document.getElementById('fut-journal')!.shadowRoot!;
    const names = [...root.querySelectorAll('.otypes .on')].map((x) => x.textContent);
    // The best first, its bar full; the other scaled to it.
    expect(names).toEqual(['Covo dei pirati', 'Incontro alieno']);
    const bars = [...root.querySelectorAll<HTMLElement>('.otypes .obar i')].map((x) => x.style.width);
    expect(bars).toEqual(['100%', '25%']);
    expect([...root.querySelectorAll('.otypes .obar b')].map((x) => x.textContent)).toEqual(['×40', '×10']);
    // The summary says what the lithium returned in all, as the scanner's ×.
    expect(root.querySelector('.hero-sub')!.textContent).toContain('×25 MSU per litio');
    // Where the gain came from: each resource with its amount, its share of the whole in the tooltip.
    const tiles = [...root.querySelectorAll<HTMLElement>('.hero .res-tile')];
    expect(tiles.map((x) => x.querySelector('b')!.textContent)).toEqual(['50,0M', '0', '0']);
    expect(tiles.reduce((n, x) => n + Number(/\((\d+)%\)/.exec(x.title)![1]), 0)).toBe(100);
    // The verdict's colour, as on the Orion page: the best type top, a quarter of it poor.
    expect([...root.querySelectorAll('.otypes .obar')].map((x) => x.className)).toEqual(['obar ot-top', 'obar ot-poor']);
    // Each anomaly's yield as a tag in the table, and the same rows as cards for a narrow window, with their names.
    expect([...root.querySelectorAll('table.otable .otx')].map((x) => [x.textContent, x.className])).toEqual([['×40', 'otx ot-top'], ['×10', 'otx ot-poor']]);
    const cards = [...root.querySelectorAll('.olist .ocard')];
    expect(cards.map((c) => c.querySelector('.oname')!.textContent)).toEqual(['Covo dei pirati', 'Incontro alieno']);
    expect(cards[0]!.querySelector('.otx')!.textContent).toBe('×40');
    expect(cards[0]!.querySelector('.onet')!.textContent).toContain('40,0M');
    expect(cards[0]!.querySelector('.odel')).not.toBeNull();
    // Their order as a menu (no headers to click on a card).
    const sort = root.querySelector<HTMLSelectElement>('.osort select')!;
    sort.value = 'yield';
    sort.dispatchEvent(new Event('change'));
    const again = document.getElementById('fut-journal')!.shadowRoot!;
    expect([...again.querySelectorAll('.olist .oname')].map((x) => x.textContent)).toEqual(['Covo dei pirati', 'Incontro alieno']);
    expect(again.querySelector<HTMLSelectElement>('.osort select')!.value).toBe('yield');
    closeJournal(document);
  });
});
