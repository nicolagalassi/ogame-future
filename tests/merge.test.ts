import { describe, expect, it } from 'vitest';
import { exportBackup, importBackup } from '../src/core/backup';
import { MemoryStore, Store } from '../src/core/storage';
import { type Journal, type JournalEntry } from '../src/engines/expeditions';
import { type History } from '../src/engines/history';
import { isStatsKey, mergeArchive, mergeEntry, mergeHistory, mergeJournal, mergeLedger, mergeStored } from '../src/engines/merge';
import { emptyArchive, type Archive, type Collection, type Entry } from '../src/engines/orion';

const H = 3_600_000;
const T0 = new Date(2026, 10, 20, 10).getTime();

const exp = (at: number, metal: number, extra: Partial<JournalEntry> = {}): JournalEntry => ({
  kind: 'expedition', at, result: 'resource', size: 1, depletion: 0,
  res: { metal, crystal: 0, deuterium: 0, darkMatter: 0, food: 0 },
  ships: {}, lost: {}, item: null, lfXp: 0, lifeform: 0, artefacts: 0, coords: '1:2:16', ...extra,
});
const summary = (at: number, count: number): JournalEntry => ({ ...exp(at, 1_000_000, { coords: null, result: 'unknown', size: -1 }), summary: { count, outcomes: { resource: count } } });

const col = (at: number, wave: number, metal = 1000): Collection => ({ at, wave, waves: 3, cost: 100, lithium: 0, metal, crystal: 0, deuterium: 0, other: [] });
const entry = (id: string, over: Partial<Entry> = {}): Entry => ({
  id, name: 'Relitto', coords: '', level: 3, stars: 2, mode: 'PvE', kind: 'res', spawnedAt: T0, wave: 1, waves: 3,
  firstSeen: T0, lastSeen: T0, status: 'running', endedAt: 0, collections: [], ...over,
});

describe('journal merge', () => {
  it('keeps every report of both devices once', () => {
    const phone: Journal = { '101': exp(T0, 10), '102': exp(T0 + H, 20) };
    const pc: Journal = { '102': exp(T0 + H, 20), '103': exp(T0 + 2 * H, 30) };
    expect(Object.keys(mergeJournal(phone, pc)).sort()).toEqual(['101', '102', '103']);
    expect(mergeJournal(pc, phone)).toEqual(mergeJournal(phone, pc));
  });

  it('keeps two expeditions alike in every figure under their own ids (issue 351)', () => {
    const merged = mergeJournal({ '101': exp(T0, 10) }, { '900': exp(T0, 10) });
    expect(Object.keys(merged).sort()).toEqual(['101', '900']);
  });

  it("drops an OGLight day summary once the other device logged that day's reports itself", () => {
    // PC imported OGLight's statistics for the 20th; the phone logged the 20th with Future.
    const pc: Journal = { 'ogl-expe-2026-11-20': summary(new Date(2026, 10, 20, 12).getTime(), 40), 'ogl-expe-2026-11-19': summary(new Date(2026, 10, 19, 12).getTime(), 30) };
    const phone: Journal = { '101': exp(T0, 10) };
    const merged = mergeJournal(pc, phone);
    expect(Object.keys(merged).sort()).toEqual(['101', 'ogl-expe-2026-11-19']);
    expect(mergeJournal(phone, pc)).toEqual(merged);
  });

  it('a report under another id is another expedition (issue 351): the other device logged the day, the summary goes', () => {
    const at = new Date(2026, 10, 20, 12).getTime();
    const pc: Journal = { 'ogl-expe-2026-11-20': summary(at, 40), '101': exp(T0, 10) };
    const phone: Journal = { '900': exp(T0, 10) };
    expect(Object.keys(mergeJournal(pc, phone)).sort()).toEqual(['101', '900']);
    expect(mergeJournal(phone, pc)).toEqual(mergeJournal(pc, phone));
  });

  it('keeps a summary that already lived with the own reports of its day', () => {
    // Same device: the summary and the reports logged later that day were together already.
    const pc: Journal = { 'ogl-expe-2026-11-20': summary(new Date(2026, 10, 20, 12).getTime(), 40), '101': exp(T0, 10) };
    expect(Object.keys(mergeJournal(pc, { '101': exp(T0, 10) })).sort()).toEqual(['101', 'ogl-expe-2026-11-20']);
  });
});

describe('history merge', () => {
  it('one day each, the later reading wins without blanking a figure', () => {
    const phone: History = [
      { day: '2026-11-19', at: T0 - 24 * H, points: 100, rank: 50, prodDay: 9, fleet: 0 },
      { day: '2026-11-20', at: T0 + H, points: 120, rank: 48, prodDay: 0, fleet: 0 },
    ];
    const pc: History = [{ day: '2026-11-20', at: T0, points: 110, rank: 49, prodDay: 10, fleet: 77 }];
    const merged = mergeHistory(phone, pc);
    expect(merged).toEqual([phone[0], { day: '2026-11-20', at: T0 + H, points: 120, rank: 48, prodDay: 10, fleet: 77 }]);
    expect(mergeHistory(pc, phone)).toEqual(merged);
  });
});

describe('Orion merge', () => {
  it('an anomaly running on one device and collected on the other: collected, with every collection', () => {
    const pc = entry('a1', { wave: 2, lastSeen: T0 + H, collections: [col(T0 + H, 1)] });
    const phone = entry('a1', { coords: '3:100:16', located: true, wave: 3, lastSeen: T0 + 5 * H, status: 'collected', endedAt: T0 + 6 * H, collections: [col(T0 + 4 * H, 2), col(T0 + H, 1)] });
    const merged = mergeEntry(pc, phone);
    expect(merged.status).toBe('collected');
    expect(merged.collections.map((c) => c.wave)).toEqual([1, 2]);
    expect(merged).toMatchObject({ coords: '3:100:16', located: true, wave: 3, endedAt: T0 + 6 * H });
    expect(mergeEntry(phone, pc)).toEqual(merged);
  });

  it('the later look decides: an anomaly listed again after the other device closed it is running', () => {
    const closed = entry('a1', { status: 'expired', endedAt: T0 + H, lastSeen: T0 });
    const listed = entry('a1', { lastSeen: T0 + 2 * H });
    expect(mergeEntry(closed, listed).status).toBe('running');
  });

  it('an expired anomaly that gets a collection from the other copy is collected', () => {
    const a = entry('a1', { status: 'expired', endedAt: T0 + 3 * H });
    const b = entry('a1', { lastSeen: T0 + H, collections: [col(T0 + H, 1)] });
    expect(mergeEntry(a, b)).toMatchObject({ status: 'collected', collections: [col(T0 + H, 1)] });
  });

  it('a copy with blank card figures never blanks what the other read', () => {
    // syncArchive and the old Orion Calculator's import start entries blank ('' and 0).
    const read = entry('a1', { lastSeen: T0 });
    const blank = entry('a1', { name: '', level: 0, stars: 0, mode: '', kind: '', spawnedAt: 0, waves: 0, lastSeen: T0 + H });
    const merged = mergeEntry(blank, read);
    expect(merged).toMatchObject({ name: 'Relitto', level: 3, stars: 2, mode: 'PvE', kind: 'res', spawnedAt: T0, waves: 3, lastSeen: T0 + H, status: 'running', endedAt: 0 });
    expect(mergeEntry(read, blank)).toEqual(merged);
  });

  it('a running anomaly seen later reopens one the other copy closed, endedAt back to 0', () => {
    const closed = entry('a1', { status: 'expired', endedAt: T0 + H, lastSeen: T0 });
    expect(mergeEntry(closed, entry('a1', { lastSeen: T0 + 2 * H }))).toMatchObject({ status: 'running', endedAt: 0 });
  });

  it('keeps the coordinates and first sighting known on either side', () => {
    const a = entry('a1', { firstSeen: T0 - H, lastSeen: T0 + 2 * H });
    const b = entry('a1', { coords: '1:1:16', located: true, firstSeen: 0, lastSeen: T0 });
    expect(mergeEntry(a, b)).toMatchObject({ coords: '1:1:16', located: true, firstSeen: T0 - H });
  });

  it('archives: anomalies, battles and fuel of both, nothing counted twice', () => {
    const fuel = { at: T0, coords: '3:100:16', deut: 500, mission: 14 };
    const pc: Archive = { entries: { a1: entry('a1'), a2: entry('a2') }, fuel: [fuel], battles: { r1: { at: T0, coords: '3:100:16', entry: 'a1', lost: { 204: 3 }, won: true, draw: false } }, rewards: {} };
    const phone: Archive = { entries: { a1: entry('a1', { lastSeen: T0 + H, collections: [col(T0 + H, 1)] }), a3: entry('a3') }, fuel: [fuel, { ...fuel, at: T0 + H }], battles: { r2: { at: T0 + H, coords: '3:100:16', entry: 'a1', lost: {}, won: true, draw: false } }, rewards: {} };
    const merged = mergeArchive(pc, phone);
    expect(Object.keys(merged.entries).sort()).toEqual(['a1', 'a2', 'a3']);
    expect(merged.entries.a1!.collections).toHaveLength(1);
    expect(merged.fuel).toHaveLength(2);
    expect(Object.keys(merged.battles).sort()).toEqual(['r1', 'r2']);
    expect(mergeArchive(phone, pc)).toEqual(merged);
    expect(mergeArchive(merged, phone)).toEqual(merged);
  });

  it('the ledger keeps the later reading of each anomaly under way', () => {
    const r = (at: number, cost: number) => ({ coords: '1:1:16', name: 'x', cost, lithium: 0, endAt: 0, source: 'mission' as const, at });
    expect(mergeLedger({ '1:1:16': r(T0, 1) }, { '1:1:16': r(T0 + H, 2) })['1:1:16']!.cost).toBe(2);
    expect(mergeLedger({ '1:1:16': r(T0 + H, 1) }, { '1:1:16': r(T0, 2), '2:2:16': r(T0, 3) })).toMatchObject({ '1:1:16': { cost: 1 }, '2:2:16': { cost: 3 } });
  });
});

describe('mergeStored', () => {
  const ns = 'future:s1-it.ogame.gameforge.com:7';
  it('merges the statistics keys and lets any other key take the incoming value', () => {
    expect(mergeStored(`${ns}:orion.mult`, { a: 1 }, { b: 2 })).toEqual({ a: 1, b: 2 });
    expect(mergeStored(`${ns}:orion.ignored`, { x: true }, { y: true })).toEqual({ x: true, y: true });
    // Scanner offers for the rarity: each once, when it was first seen, whichever copy comes in.
    const offers = mergeStored(`${ns}:orion.offers`, { a: ['A', 5], b: ['B', 9] }, { b: ['B', 7], c: ['C', 8] });
    expect(offers).toEqual({ a: ['A', 5], b: ['B', 7], c: ['C', 8] });
    expect(mergeStored(`${ns}:orion.offers`, { b: ['B', 7], c: ['C', 8] }, { a: ['A', 5], b: ['B', 9] })).toEqual(offers);
    expect(mergeStored(`${ns}:fleet.settings`, { a: 1 }, { a: 2 })).toEqual({ a: 2 });
    expect(mergeStored('not-future', { a: 1 }, 5)).toBe(5);
    // Nothing here yet, or a value of the wrong shape: the one with records stands.
    expect(mergeStored(`${ns}:exp.journal`, undefined, { '1': exp(T0, 1) })).toEqual({ '1': exp(T0, 1) });
    expect(mergeStored(`${ns}:account.history`, 'broken', [])).toEqual([]);
    expect(mergeStored(`${ns}:account.history`, [], 'broken')).toEqual([]);
  });

  it('restoring the phone backup on the PC keeps the Orion anomalies only the PC logged', () => {
    const phone = new MemoryStore();
    const pc = new MemoryStore();
    new Store(phone, ns).set('orion.archive', { ...emptyArchive(), entries: { a1: entry('a1') } });
    new Store(phone, ns).set('fleet.settings', { mission: 3 });
    new Store(pc, ns).set('orion.archive', { ...emptyArchive(), entries: { a2: entry('a2') } });
    new Store(pc, ns).set('fleet.settings', { mission: 4 });
    expect(importBackup(pc, JSON.stringify(exportBackup(phone, 1)), mergeStored)).toBe(2);
    expect(Object.keys(new Store(pc, ns).get<Archive>('orion.archive', emptyArchive()).entries).sort()).toEqual(['a1', 'a2']);
    expect(new Store(pc, ns).get('fleet.settings', null)).toEqual({ mission: 3 });
  });
});

describe('statistics only, between devices', () => {
  const NS = 'future:s808-en.ogame.gameforge.com:42';
  it('joining another device\'s backup takes its statistics alone; everything else of this device stays as it is', () => {
    const pc = new MemoryStore();
    pc.set(`${NS}:exp.journal`, { '101': exp(T0, 10) });
    pc.set(`${NS}:orion.archive`, { ...emptyArchive(), entries: { a1: entry('a1', { collections: [col(T0 + H, 1)] }) } });
    pc.set(`${NS}:planner`, { '1': [{ id: 1, level: 30 }] });
    pc.set(`${NS}:fleet.settings`, { transportSpeed: 50 });

    const phone = new MemoryStore();
    phone.set(`${NS}:exp.journal`, { '102': exp(T0 + H, 20) });
    phone.set(`${NS}:orion.archive`, { ...emptyArchive(), entries: { a1: entry('a1', { lastSeen: T0 + 2 * H }) } });
    phone.set(`${NS}:planner`, { '2': [{ id: 14, level: 9 }] });
    phone.set(`${NS}:fleet.settings`, { transportSpeed: 100 });
    // A full backup joined this way also brings the statistics alone.
    pc.set(`${NS}:marks`, { x: 1 });
    expect(importBackup(phone, JSON.stringify(exportBackup(pc, 6)), mergeStored, isStatsKey)).toBe(2);
    expect(Object.keys(phone.get<Journal>(`${NS}:exp.journal`, {})).sort()).toEqual(['101', '102']);
    // The anomaly collected on the PC: its collection is now on the phone too.
    expect(phone.get<Archive>(`${NS}:orion.archive`, emptyArchive()).entries.a1!.collections).toHaveLength(1);
    expect(phone.get(`${NS}:planner`, null)).toEqual({ '2': [{ id: 14, level: 9 }] });
    expect(phone.get(`${NS}:fleet.settings`, null)).toEqual({ transportSpeed: 100 });
    expect(phone.get(`${NS}:marks`, null)).toBeNull();
    expect(isStatsKey(`${NS}:account.history`)).toBe(true);
    expect(isStatsKey('future:bad')).toBe(false);
  });
});
