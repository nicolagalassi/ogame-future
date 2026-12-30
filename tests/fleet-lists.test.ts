import { beforeEach, describe, expect, it } from 'vitest';
import { MemoryStore, Store } from '../src/core/storage';
import { translator } from '../src/core/i18n';
import { COMPACT_KEY, endsOfStay, SHORT_EXPEDITIONS_KEY, sideOf, watchLists, wayOf } from '../src/modules/movement/lists';
import { decorateEventList } from '../src/modules/reminders';
import { REMINDERS_KEY, type Reminder } from '../src/engines/reminders';
import { ATTACK, DEPLOYMENT, EVENT_ROW, HOLDING } from './fleet-lists-v13';

const t = translator('it');
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
let store: Store;
/** A page of its own for each test: the watcher of the one before must not draw on it. */
let document: Document;
beforeEach(() => {
  document = globalThis.document.implementation.createHTMLDocument('');
  store = new Store(new MemoryStore(), 'x');
});

interface Row { id: number; mission: number; back: boolean; side: 'friendly' | 'hostile' | 'neutral'; ships: number; from: string; cls?: string }
const event = (r: Row) => EVENT_ROW
  .replace(/7675801/g, String(r.id)).replace('data-mission-type="15"', `data-mission-type="${r.mission}"`)
  .replace('data-return-flight="false"', `data-return-flight="${r.back}"`).replace('class="friendly', `class="${r.side}`)
  .replace('5526', String(r.ships)).replace('[1:257:6]', `[${r.from}]`)
  .replace('| Expedition', r.back ? '| Expedition (R)' : '| Expedition').replace('class="eventFleet"', `class="${r.cls ?? 'eventFleet'}"`);
const events = (rows: Row[]) => `<div id="eventListWrap"><table id="eventContent"><tbody>${rows.map(event).join('')}</tbody></table></div>`;
const fleet = (html: string, id: number, back = false, ally = '') => html.replace(/id="fleet\d+"/, `id="fleet${id}"`)
  .replace('data-return-flight=""', `data-return-flight="${back ? 1 : ''}"`).replace('<span class="allianceName"></span>', `<span class="allianceName">${ally}</span>`);
const movement = (fleets: string[]) => `<div id="movementcomponent"><div id="inhalt"><div class="fleetStatus"></div>${fleets.join('')}</div></div>`;
const shown = () => [...document.querySelectorAll<HTMLElement>('.fleetDetails:not(.fut-gone)')].map((e) => e.id);
const chip = (key: string) => document.querySelector<HTMLButtonElement>(`.fut-fleetbar [data-key="${key}"]`)!;
const trio = (id: number, from: string, ships: number): Row[] => [0, 1, 2].map((i) => ({ id: id + i, mission: 15, back: i === 2, side: 'friendly', ships, from }));

describe('event list', () => {
  it('leaves every row on screen until the player asks', () => {
    document.body.innerHTML = events(trio(10, '1:1:1', 5));
    watchLists(document, store, t);
    expect(document.querySelectorAll('[data-fut-gone]')).toHaveLength(0);
    expect(document.getElementById('fut-hidden-rows')).toBeNull();
    expect(document.querySelectorAll('[data-fut]')).toHaveLength(3);
  });
  it('hides the end of the exploration, says how many, and gives them back', () => {
    store.set(SHORT_EXPEDITIONS_KEY, true);
    document.body.innerHTML = events([...trio(10, '1:1:1', 5), ...trio(20, '1:1:2', 7).slice(1)]);
    watchLists(document, store, t);
    const gone = () => [...document.querySelectorAll('tr[data-fut-gone]')].map((r) => r.id);
    expect(gone()).toEqual(['eventRow-11', 'eventRow-21']);
    const note = document.getElementById('fut-hidden-rows')!;
    expect(note.textContent).toBe('Righe di fine esplorazione nascoste: 2 · mostra');
    note.click();
    expect(gone()).toEqual([]);
    note.click();
    expect(gone()).toHaveLength(2);
  });
  it('2,000 random lists: only ends of own explorations go, no fleet vanishes, the order stays', () => {
    let seed = 7;
    const rnd = (n: number) => (seed = (seed * 48271) % 2147483647) % n;
    const table = document.createElement('div');
    for (let i = 0; i < 2000; i++) {
      const rows: Row[] = [];
      const ends = new Set<number>();
      let id = 100;
      for (let f = 1 + rnd(5); f--; id += 1 + rnd(3)) {
        const mission = [1, 2, 3, 4, 5, 6, 7, 8, 9, 14, 15, 15, 15, 18][rnd(14)]!;
        const side = (['friendly', 'friendly', 'friendly', 'hostile', 'neutral'] as const)[rnd(5)]!;
        const base = { mission, side, ships: 1 + rnd(3), from: `1:${rnd(3)}:1`, cls: rnd(9) ? 'eventFleet' : 'allianceAttack' };
        // Flying out, holding, on its way back, recalled.
        const flight = rnd(3);
        const out = mission === 15 ? [2, 1, 0][flight]! : flight ? 1 : 0;
        for (let k = 0; k < out; k++) rows.push({ ...base, id: id++, back: false });
        if (out && mission === 15 && side === 'friendly' && base.cls === 'eventFleet') ends.add(id - 1);
        rows.push({ ...base, id: id++, back: true });
      }
      rows.sort(() => rnd(3) - 1);
      table.innerHTML = events(rows);
      const all = [...table.querySelectorAll<HTMLElement>('tr')];
      const gone = endsOfStay(all).map((r) => Number(r.id.slice(9)));
      expect(new Set(gone)).toEqual(ends);
      for (const r of endsOfStay(all)) expect(sideOf(r)).toBe('own');
    }
  }, 60_000);
  it('the game rewrites a row’s classes (its stripes): nothing is written twice, the hidden stay hidden', () => {
    store.set(SHORT_EXPEDITIONS_KEY, true);
    document.body.innerHTML = events([...trio(10, '1:1:1', 5), { id: 30, mission: 1, back: false, side: 'hostile', ships: 1, from: '2:2:2' }]);
    const draw = watchLists(document, store, t);
    for (let i = 0; i < 3; i++) {
      for (const r of document.querySelectorAll('tr')) r.className = 'eventFleet odd';
      expect(document.querySelectorAll('[data-fut-gone]')).toHaveLength(1);
      draw();
    }
    expect(document.querySelectorAll('.fut-whose')).toHaveLength(1);
    expect(document.querySelectorAll('[data-fut]')).toHaveLength(4);
  });
  it('marks others and enemies, and never hides them', () => {
    store.set(SHORT_EXPEDITIONS_KEY, true);
    document.body.innerHTML = events([...trio(10, '1:1:1', 5).map((r) => ({ ...r, side: 'hostile' as const })), ...trio(20, '1:1:1', 5).map((r) => ({ ...r, side: 'neutral' as const }))]);
    watchLists(document, store, t);
    expect(document.querySelectorAll('[data-fut="hostile"] .fut-whose')).toHaveLength(3);
    expect(document.querySelectorAll('[data-fut="neutral"] .fut-whose')).toHaveLength(3);
    expect(document.querySelectorAll('[data-fut-gone]')).toHaveLength(0);
  });
});

describe('names in the event list', () => {
  it('shows the whole name the game cut, only when its tooltip says the same, and hides the word after the time', () => {
    document.body.innerHTML = events(trio(10, '1:1:1', 5));
    const [a, b] = [...document.querySelectorAll('tr.eventFleet')] as [Element, Element];
    a.querySelector('td.originFleet')!.innerHTML = '<span class="tooltip" data-tooltip-title="Facentemente Scarso"><figure class="planetIcon moon"></figure>Facenteme...</span>';
    b.querySelector('td.originFleet')!.innerHTML = '<span class="tooltip" data-tooltip-title="Moon">Facenteme...</span>';
    a.querySelector('td.arrivalTime')!.textContent = '12:42:45 Orologio';
    watchLists(document, store, t)();
    expect(a.querySelector('td.originFleet')!.textContent).toBe('Facentemente Scarso');
    expect(b.querySelector('td.originFleet')!.textContent).toBe('Facenteme...');
    expect(a.querySelector('.fut-clock')!.textContent).toBe('Orologio');
    expect(a.querySelector('td.arrivalTime')!.textContent).toBe('12:42:45 Orologio');
  });
});

describe('the bell of a fleet (#581)', () => {
  it('says the mission of the game’s own row, and for a return the place it lands on', () => {
    document.body.innerHTML = events(trio(10, '1:1:1', 5));
    decorateEventList({ doc: document, store, t, locale: 'it', offset: 0 });
    for (const b of document.querySelectorAll<HTMLButtonElement>('.fut-bell')) b.click();
    expect(store.get<Reminder[]>(REMINDERS_KEY, []).map((r) => r.label).sort()).toEqual(['Expedition (ritorno) [1:1:1]', 'Expedition [1:257:16]', 'Expedition [1:257:16]']);
  });
});

describe('fleets in flight', () => {
  const page = () => movement([fleet(DEPLOYMENT, 1), fleet(DEPLOYMENT, 2, true), fleet(HOLDING, 3), fleet(ATTACK, 4), fleet(ATTACK, 5, false, 'Union')]);
  it('reads the way from the game: going, holding, coming back', () => {
    document.body.innerHTML = page();
    expect([...document.querySelectorAll<HTMLElement>('.fleetDetails')].map(wayOf)).toEqual(['out', 'back', 'stay', 'out', 'out']);
    const back = document.querySelector('.fleetDetails[data-return-flight="1"] .mission')!;
    back.textContent = 'Incontro anomalo (R)';
    watchLists(document, store, t);
    expect(back.textContent).toBe('Incontro anomalo');
    expect([...document.querySelectorAll('.fut-dir')].map((e) => e.textContent)).toEqual(['Andata', 'Ritorno', 'In sosta', 'Andata', 'Andata · Union']);
  });
  it('filters by mission and way with their counts; a joint attack always stays; a new page starts unfiltered', () => {
    document.body.innerHTML = page();
    watchLists(document, store, t);
    expect(chip('m4').textContent).toContain('2');
    chip('m4').click();
    expect(shown()).toEqual(['fleet1', 'fleet2', 'fleet5']);
    chip('back').click();
    expect(shown()).toEqual(['fleet2', 'fleet5']);
    chip('back').click();
    chip('m4').click();
    expect(shown()).toHaveLength(5);
    chip('stay').click();
    document.body.innerHTML = page();
    watchLists(document, store, t)();
    expect(shown()).toHaveLength(5);
  });
  it('a fleet it does not understand is left as the game drew it', () => {
    document.body.innerHTML = movement([fleet(DEPLOYMENT, 1), fleet(DEPLOYMENT, 2).replace(/data-return-flight="[^"]*"/, ''), fleet(HOLDING, 3)]);
    store.set(COMPACT_KEY, true);
    watchLists(document, store, t);
    chip('m15').click();
    expect(shown()).toEqual(['fleet2', 'fleet3']);
    expect(document.getElementById('fleet2')!.className).not.toContain('fut-');
  });
  it('compact is off by default, kept once chosen, and one click opens a fleet without touching the game’s toggle', () => {
    document.body.innerHTML = page();
    let game = 0;
    for (const a of document.querySelectorAll('.openCloseDetails, .reversal a, .sendMail')) a.addEventListener('click', () => (game += 1));
    watchLists(document, store, t);
    expect(document.querySelectorAll('.fut-compact')).toHaveLength(0);
    chip('compact').click();
    expect(store.get(COMPACT_KEY, false)).toBe(true);
    expect(document.querySelectorAll('.fut-compact')).toHaveLength(5);
    const open = document.querySelector<HTMLButtonElement>('#fleet1 .fut-open')!;
    open.click();
    expect(document.querySelectorAll('.fut-compact')).toHaveLength(4);
    expect(open.getAttribute('aria-expanded')).toBe('true');
    open.click();
    expect(document.querySelectorAll('.fut-compact')).toHaveLength(5);
    expect(game).toBe(0);
  });
  it('200 redraws by the game: nothing doubles, the filter and the open fleet hold', async () => {
    store.set(SHORT_EXPEDITIONS_KEY, true);
    store.set(COMPACT_KEY, true);
    const html = events(trio(10, '1:1:1', 5)) + page();
    document.body.innerHTML = html;
    const draw = watchLists(document, store, t);
    chip('m4').click();
    document.querySelector<HTMLButtonElement>('#fleet1 .fut-open')!.click();
    for (let i = 0; i < 200; i++) {
      document.body.innerHTML = html;
      draw();
      draw();
    }
    await wait(80);
    expect(document.querySelectorAll('#fut-hidden-rows, .fut-fleetbar, #fut-lists-style')).toHaveLength(3);
    expect(document.querySelectorAll('.fut-dir')).toHaveLength(5);
    expect(document.querySelectorAll('#eventContent [data-fut]')).toHaveLength(3);
    expect(shown()).toEqual(['fleet1', 'fleet2', 'fleet5']);
    expect(document.getElementById('fleet1')!.classList.contains('fut-compact')).toBe(false);
  });
});
