import { describe, expect, it } from 'vitest';
import { compare, foretold, keepFlight, mark, mergeFlights, noteSent, type Flight, type Flights } from '../src/engines/flights';
import type { Battle } from '../src/engines/orion';
import { waveLab, type WaveInput } from '../src/engines/wave-sim';
import { ARCHIVE_KEY, emptyArchive } from '../src/engines/orion';
import { JOURNAL_KEY, recordHarvest, recordRaid } from '../src/engines/expeditions';
import { FLIGHTS_KEY } from '../src/engines/flights';
import { closeJournal, openJournal } from '../src/modules/messages/journal-view';
import { MemoryStore, Store } from '../src/core/storage';
import { formatUnits } from '../src/core/format';
import { translator } from '../src/core/i18n';

const H = 3_600_000;
const NOW = new Date(2026, 11, 20, 20, 0, 0).getTime();
const side = { tech: [10, 10, 10] as [number, number, number], units: { 204: { n: 100 } } };
const input: WaveInput = { me: { tech: [10, 10, 10], units: { 207: { n: 50 } } }, waves: [side, side], value: { 207: 1 }, flight: null };
const flight = (over: Partial<Flight> = {}): Flight => ({ asked: NOW, sent: 0, coords: '1:2:3', name: 'Chaos', ships: { 207: 50 }, deut: 900, used: 0, waves: [{ n: 1, at: NOW + H }, { n: 2, at: NOW + 2 * H }], input, ...over });
const sim = [{ low: 0, mean: 60_000, high: 200_000, worn: 60_000 }, { low: 0, mean: 60_000, high: 60_000, worn: 90_000 }];
const battle = (at: number, ships: number, coords = '1:2:3'): Battle => ({ at, coords, entry: '', lost: ships ? { 207: ships } : {}, won: true, draw: false });

describe('what was foretold, beside what happened', () => {
  it('a fleet sent is the last one prepared for those coordinates, with the ships and fuel that left', () => {
    let all = keepFlight(keepFlight({}, flight({ asked: NOW - H })), flight());
    all = noteSent(all, { at: NOW + 60_000, coords: '1:2:3', ships: { 207: 50 }, deut: 950, seconds: 1800 })!;
    const f = all[`${NOW}|1:2:3`]!;
    expect(f).toMatchObject({ sent: NOW + 60_000, used: 950, deut: 900 });
    expect(f.changed).toBeUndefined();
    expect(f.waves).toHaveLength(2);
    // Other ships, and so slow that the first wave is over: the figures are for what left, and the waves it meets.
    const other = noteSent({ a: flight() }, { at: NOW, coords: '1:2:3', ships: { 207: 40, 206: 5 }, deut: 1, seconds: 5400 })!.a!;
    expect(other).toMatchObject({ changed: true, ships: { 207: 40, 206: 5 }, waves: [{ n: 2 }] });
    expect(other.input!.waves).toHaveLength(1);
    // Nothing prepared for there, or long ago.
    expect(noteSent({ a: flight() }, { at: NOW, coords: '9:9:9', ships: {}, deut: 1, seconds: 1 })).toBeNull();
    expect(noteSent({ a: flight() }, { at: NOW + 3 * H, coords: '1:2:3', ships: {}, deut: 1, seconds: 1 })).toBeNull();
  });

  it('never sent: dropped by the next one; sixty are kept', () => {
    expect(Object.keys(keepFlight({ old: flight({ asked: NOW - 3 * H }), gone: flight({ asked: NOW - 9 * H, sent: 1 }) }, flight()))).toEqual([`${NOW}|1:2:3`, 'gone']);
    let all: Flights = {};
    for (let i = 0; i < 80; i++) all = keepFlight(all, flight({ asked: NOW + i, sent: 1 }));
    expect(Object.keys(all)).toHaveLength(60);
  });

  it('a wave without its report is missing, never zero', () => {
    const c = compare(flight({ sim }), [battle(NOW + H + 30_000, 0), battle(NOW + 2 * H, 5, '7:7:7')]);
    expect(c).toMatchObject({ real: [0, null], known: 1, sim: 60_000, lost: 0, inside: 1 });
  });

  it('the mark counts every battle, and says which reckoning of the hulls came closer', () => {
    const all: Flights = {};
    const battles: Battle[] = [];
    for (let i = 0; i < 20; i++) {
      const asked = NOW + i * 24 * H;
      all[i] = flight({ asked, sent: asked, sim, waves: [{ n: 1, at: asked + H }, { n: 2, at: asked + 2 * H }] });
      battles.push(battle(asked + H, 1), battle(asked + 2 * H, i < 19 ? 1 : 0));
    }
    const m = mark(all, battles);
    expect(m.known).toBe(40);
    // A battleship is worth 67,500 here: inside the first wave's range, dearer than the second's dearest.
    expect(m.inside).toBe(21);
    expect(m.hulls).toBe('repaired');
    expect(mark({ a: all[0]! }, battles).hulls).toBeNull();
  });

  it('two devices: the one that knows more of a fleet wins, whichever comes first', () => {
    const a = { x: flight() };
    const b = { x: flight({ sent: NOW }) };
    const c = { x: flight({ sent: NOW, sim }) };
    for (const [m, t] of [[a, b], [b, a]] as const) expect(mergeFlights(m, t).x!.sent).toBe(NOW);
    for (const [m, t] of [[c, b], [b, c]] as const) expect(mergeFlights(m, t).x!.sim).toEqual(sim);
  });

  it('hulls left damaged cost more than hulls repaired', () => {
    const lab = waveLab();
    const i: WaveInput = { ...input, waves: Array.from({ length: 3 }, () => ({ tech: [10, 10, 10] as [number, number, number], units: { 207: { n: 120 } } })) };
    const fresh = lab.simulate(i, { 207: 400 }, 20);
    const worn = lab.simulate(i, { 207: 400 }, 20, true);
    expect(worn.waves[0]!.msu).toBe(fresh.waves[0]!.msu);
    expect(worn.lost).toBeGreaterThan(fresh.lost);
    const told = foretold(fresh.waves, worn.waves);
    for (const w of told) { expect(w.low).toBeLessThanOrEqual(w.mean); expect(w.high).toBeGreaterThanOrEqual(w.mean); }
  });
});

const fk = (n: number) => formatUnits(n, 'it');
describe('the journal', () => {
  const t = translator('it');
  const root = () => document.getElementById('fut-journal')!.shadowRoot!;
  const entry = { id: 'A', name: 'Chaos', coords: '1:2:3', level: 5, stars: 1, mode: 'PvE', kind: 'Battaglia', spawnedAt: NOW - 10 * H, wave: 1, waves: 2, located: true, firstSeen: NOW - 9 * H, lastSeen: NOW, status: 'running' as const, endedAt: 0, collections: [] };
  it('shows a fleet\'s figures beside its reports, and says when a report is missing', () => {
    const store = new Store(new MemoryStore(), 'cmp');
    store.set(ARCHIVE_KEY, { ...emptyArchive(), entries: { A: entry }, battles: { b: battle(NOW - 4 * H, 2) }, fuel: [{ at: NOW - 5 * H, coords: '1:2:3', deut: 950, mission: 14 }] });
    store.set(FLIGHTS_KEY, { x: flight({ asked: NOW - 5 * H, sent: NOW - 5 * H, used: 950, sim, waves: [{ n: 1, at: NOW - 4 * H }, { n: 2, at: NOW - 3 * H }], changed: true }) });
    openJournal({ doc: document, store, now: NOW, locale: 'it', t, kind: 'orion' });
    const rows = Array.from(root().querySelectorAll('.ocmp tr')).map((r) => Array.from(r.children).map((c) => c.textContent));
    expect(rows[1]).toEqual(['Ondata 1', fk(60_000), fk(135_000), `+${fk(75_000)}`]);
    expect(rows[2]!.slice(1)).toEqual([fk(60_000), t('orion.cmpNone'), '']);
    expect(rows.at(-1)).toEqual([t('msg.res.deuterium'), '900', '950', '+50']);
    expect(root().textContent).toContain(t('orion.cmpFew', { n: 1, m: 20 }));
    expect(root().textContent).toContain(t('orion.cmpChanged'));
    closeJournal(document);
  });

  it('a harvest that could be a raid\'s or the anomaly\'s moves with a click, there and back', () => {
    const store = new Store(new MemoryStore(), 'side');
    store.set(ARCHIVE_KEY, { ...emptyArchive(), entries: { A: entry } });
    const debris = { metal: 9000, crystal: 0, deuterium: 0 };
    store.set(JOURNAL_KEY, recordHarvest(recordRaid({}, 'r', NOW - 6 * H, { metal: 5, crystal: 0, deuterium: 0 }, {}, '1:2:3').journal, 'h', NOW - 5 * H, debris, '1:2:3').journal);
    openJournal({ doc: document, store, now: NOW, locale: 'it', t, kind: 'raid' });
    const move = () => root().querySelector<HTMLButtonElement>('.unsure button')!;
    const hero = () => root().querySelector('.side')!.textContent!;
    expect(hero()).toContain('9,0k');
    expect(move().textContent).toBe(t('exp.toOrion'));
    move().click();
    expect(hero()).not.toContain('9,0k');
    expect(move().textContent).toBe(t('exp.toRaid'));
    move().click();
    expect(hero()).toContain('9,0k');
    closeJournal(document);
  });
});
