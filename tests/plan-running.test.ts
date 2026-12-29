import { beforeEach, describe, expect, it } from 'vitest';
import { MemoryStore, Store } from '../src/core/storage';
import { translator } from '../src/core/i18n';
import { readQueueBoxes } from '../src/data/queue-box';
import { withoutCancelled, type QueueSnapshot } from '../src/data/queues';
import { forgetStarted, holdQueued, joinQueued, queuedIds, reservedFor, settlePlan, withQueued, type Plan, type Queued, type QueuedItem } from '../src/engines/planner';
import { syncTechList, watchTechPages } from '../src/modules/tech';
import { closePlanner, openPlanner } from '../src/modules/tech/planner-view';

const t = translator('it');
const MINE = 'Miniera di metallo';
const cost = { metal: 777, crystal: 0, deuterium: 0, energy: 0 };
const planned = (level: number, id = 1, name = MINE) => ({ id, level, name, cost, added: 1 });
const started = (level: number, more: Partial<QueuedItem> = {}): QueuedItem => ({ ...planned(level), kind: 'building', queuedAt: 100, planned: 10, running: true, ...more });
const levels = (p: Plan | Queued, body = '10') => (p[body] ?? []).map((x) => x.level);
const snap = (at: number, items: { name: string; level: number; end: number }[], body = '10'): QueueSnapshot => ({ at, bodies: { [body]: items.map((i) => ({ kind: 'building' as const, ...i })) } });
const HOUR = 3_600_000;

/** The game's building box: running `id` to `level`, or nothing. */
const box = (run?: { id: number; level: number }) => {
  document.body.innerHTML = `<div id="productionboxbuildingcomponent"><div class="content"><table class="construction active"><tbody><tr>${
    run ? `<td><a onclick="cancelbuilding(${run.id}, 5, &quot;?&quot;)"></a><span class="level">Livello ${run.level}</span></td>` : '<td class="idle">Nessuno</td>'
  }</tr></tbody></table></div></div>`;
  return readQueueBoxes(document);
};

beforeEach(() => (document.body.innerHTML = ''));

describe('a planned level that was started stays in the plan until it is done', () => {
  it('cancelled: it goes back to what is to be built, with its cost', () => {
    const held = { '10': [started(31, { end: 5 * HOUR })] };
    const byBox = settlePlan({}, held, { page: { bodyId: 10, at: 200, boxes: box() } });
    expect(byBox.plan).toEqual({ '10': [planned(31)] });
    expect(byBox.queued).toEqual({});
    const byQueues = settlePlan({}, held, { queues: snap(HOUR, []) });
    expect(byQueues.plan).toEqual({ '10': [planned(31)] });
    // Something else of its kind was started in its place.
    expect(levels(settlePlan({}, held, { queues: snap(HOUR, [{ name: 'Fabbrica dei robot', level: 4, end: 9 * HOUR }]) }).plan)).toEqual([31]);
  });

  it('finished: it leaves the plan for good', () => {
    const held = { '10': [started(31, { end: 5 * HOUR })] };
    expect(settlePlan({}, held, { queues: snap(6 * HOUR, []) })).toMatchObject({ plan: {}, queued: {} });
    expect(settlePlan({}, held, { page: { bodyId: 10, at: 6 * HOUR, boxes: box() } })).toMatchObject({ plan: {}, queued: {} });
    expect(settlePlan({}, held, { built: { bodyId: 10, levels: { 1: 31 } } })).toMatchObject({ plan: {}, queued: {} });
    // The next level runs already: this one is built.
    expect(settlePlan({}, held, { page: { bodyId: 10, at: 200, boxes: box({ id: 1, level: 32 }) } })).toMatchObject({ plan: {}, queued: {} });
  });

  it('still running: it stays, its cost counted no more, and its end is learnt', () => {
    const held = { '10': [started(31)] };
    const r = settlePlan({}, held, { queues: snap(200, [{ name: MINE, level: 31, end: 5 * HOUR }]) });
    expect(r.plan).toEqual({});
    expect(r.queued['10']).toMatchObject([{ level: 31, running: true, end: 5 * HOUR }]);
    expect(reservedFor(r.queued, 10).metal).toBe(0);
    expect(withQueued({}, r.queued)).toEqual({});
    expect(settlePlan({}, r.queued, { page: { bodyId: 10, at: 300, boxes: box({ id: 1, level: 31 }) } }).changed).toBe(false);
    // Another planet's page, or queues read before the start, say nothing.
    expect(settlePlan({}, held, { page: { bodyId: 20, at: 300, boxes: box() } }).changed).toBe(false);
    expect(settlePlan({}, held, { queues: snap(50, []) }).changed).toBe(false);
  });

  it('a queued level: its turn comes, or it is cancelled while it waits', () => {
    const waiting = { '10': [started(32, { running: undefined })] };
    expect(reservedFor(waiting, 10).metal).toBe(777);
    expect(settlePlan({}, waiting, { queues: snap(200, [{ name: MINE, level: 32, end: HOUR }]) }).queued['10']).toMatchObject([{ running: true, end: HOUR }]);
    expect(levels(settlePlan({}, waiting, { page: { bodyId: 10, at: 200, boxes: box() } }).plan)).toEqual([32]);
    // Never planned: cancelled, it is not added to the plan.
    const other = { '10': [started(32, { running: undefined, planned: undefined })] };
    expect(settlePlan({}, other, { page: { bodyId: 10, at: 200, boxes: box() } })).toMatchObject({ plan: {}, queued: {} });
  });

  it('started outside Future: found running in the game queues, it is followed too', () => {
    const plan = { '10': [planned(30), planned(31), planned(33)] };
    const r = settlePlan(plan, {}, { queues: snap(200, [{ name: MINE, level: 31, end: 5 * HOUR }]) });
    expect(levels(r.plan)).toEqual([33]);
    expect(r.queued['10']).toMatchObject([{ level: 31, running: true, end: 5 * HOUR, planned: 10 }]);
    expect(levels(settlePlan(r.plan, r.queued, { queues: snap(HOUR, []) }).plan)).toEqual([31, 33]);
  });

  it('research planned on one planet and started from another goes back where it was planned', () => {
    const energy = { ...planned(12, 113, 'Tecnologia energetica') };
    const queues = (at: number, on: boolean): QueueSnapshot => ({ at, bodies: { '10': on ? [{ kind: 'research', name: energy.name, level: 12, end: 5 * HOUR }] : [], '20': [] } });
    const r = settlePlan({ '20': [energy] }, {}, { queues: queues(200, true) });
    expect(r.plan).toEqual({});
    expect(settlePlan(r.plan, r.queued, { queues: queues(HOUR, false) }).plan).toEqual({ '20': [energy] });
  });

  it('the queues read before a cancel do not start it again', () => {
    const old = snap(200, [{ name: MINE, level: 31, end: 5 * HOUR }]);
    const fixed = withoutCancelled(old, { bodyId: 10, at: 300, boxes: box() })!;
    expect(fixed).toEqual({ at: 200, bodies: { '10': [] } });
    expect(levels(settlePlan({ '10': [planned(31)] }, {}, { queues: fixed }).plan)).toEqual([31]);
    // Read after the page, or still running on the page: as they are.
    expect(withoutCancelled(old, { bodyId: 10, at: 100, boxes: box() })).toBe(old);
    expect(withoutCancelled(old, { bodyId: 10, at: 300, boxes: box({ id: 1, level: 31 }) })).toBe(old);
    expect(withoutCancelled(old, { bodyId: 20, at: 300, boxes: box() })).toBe(old);
  });

  it('taking the plan away also forgets what was started from it', () => {
    const q = { '10': [started(31), started(32, { running: undefined })], '20': [started(5, { planned: 20 })] };
    const one = forgetStarted(q, 10);
    expect(levels(one)).toEqual([32]);
    expect(one['10']![0]!.planned).toBeUndefined();
    expect(levels(one, '20')).toEqual([5]);
    expect(forgetStarted(q)['20']).toBeUndefined();
  });

  it('two devices: the one that saw it start wins over the one that still has it waiting', () => {
    const run = { '10': [started(31, { end: HOUR })] };
    const wait = { '10': [started(31, { running: undefined })] };
    for (const [a, b] of [[run, wait], [wait, run]] as const) expect(joinQueued(a, b, queuedIds(run))['10']).toMatchObject([{ running: true, end: HOUR }]);
  });
});

describe('random stories of one planet', () => {
  /** mulberry32: the same stories at every run. */
  const random = (seed: number) => () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let x = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };

  it('no planned level is ever lost, doubled or left behind once built', () => {
    for (let story = 0; story < 1500; story++) {
      const rnd = random(story);
      let now = 1_000_000_000_000;
      const built: Record<number, number> = { 1: 30, 3: 20 };
      const names: Record<number, string> = { 1: MINE, 3: 'Sintetizzatore' };
      const all = [31, 32, 33].map((l) => planned(l)).concat([21, 22].map((l) => planned(l, 3, names[3])));
      let plan: Plan = { '10': all };
      let queued: Queued = {};
      let queues: QueueSnapshot | null = null;
      let run: { id: number; level: number; end: number } | null = null;
      const tick = (ms: number) => {
        now += ms;
        if (run && run.end <= now) (built[run.id] = run.level), (run = null);
      };
      // A page as the player opens it: the box or the tiles, and the queues, read again after a minute.
      const visit = (kind: 'box' | 'tiles' | 'none') => {
        tick(1000);
        const on = run;
        const page = kind === 'none' ? undefined : { bodyId: 10, at: now, boxes: { building: { running: on && { id: on.id, level: on.level }, waiting: [] } } };
        const settleNow = () => {
          if (queues && page) queues = withoutCancelled(queues, page);
          ({ plan, queued } = settlePlan(plan, queued, { queues, page }));
        };
        settleNow();
        if (kind === 'tiles') ({ plan, queued } = settlePlan(plan, queued, { now, built: { bodyId: 10, levels: { ...built }, running: on ? { [on.id]: { level: on.level, end: on.end } } : {} } }));
        if (!queues || now - queues.at >= 60_000) {
          now += 300;
          queues = { at: now, bodies: { '10': on ? [{ kind: 'building', name: names[on.id]!, level: on.level, end: on.end }] : [] } };
          settleNow();
        }
      };
      for (let step = 0; step < 25; step++) {
        const what = rnd();
        if (what < 0.35 && !run) {
          const id = rnd() < 0.5 ? 1 : 3;
          run = { id, level: built[id]! + 1, end: now + Math.floor((0.1 + rnd() * 5) * HOUR) };
          // Half the starts are made outside Future (another device, the app).
          const own = (plan['10'] ?? []).find((x) => x.id === id && x.level === run!.level);
          if (own && rnd() < 0.5) {
            plan = { '10': plan['10']!.filter((x) => x !== own) };
            queued = holdQueued(queued, 10, { ...own, level: own.level!, kind: 'building', queuedAt: now, planned: 10, running: true });
          }
          visit('tiles');
        } else if (what < 0.55 && run && run.end - now > 65_000) {
          // Within the last minute a cancel reads as finished (END_SLACK_MS).
          run = null;
          visit(rnd() < 0.5 ? 'tiles' : 'box');
        } else if (what < 0.75) tick(Math.floor(rnd() * 3 * HOUR));
        else visit((['box', 'tiles', 'none'] as const)[Math.floor(rnd() * 3)]!);
      }
      tick(61_000);
      visit('tiles');
      const left = [...(plan['10'] ?? []), ...(queued['10'] ?? [])].map((x) => `${x.id}:${x.level}`).sort();
      expect(left, `story ${story}`).toEqual(all.filter((x) => x.level > built[x.id]!).map((x) => `${x.id}:${x.level}`).sort());
      const on = run as { id: number; level: number } | null;
      expect((queued['10'] ?? []).map((x) => `${x.id}:${x.level}`), `story ${story}`).toEqual(on && all.some((x) => x.id === on.id && x.level === on.level) ? [`${on.id}:${on.level}`] : []);
    }
  });
});

describe('on the game pages', () => {
  const page = (tile: string) => {
    const doc = document.implementation.createHTMLDocument('');
    doc.body.innerHTML = `<div id="technologies"><ul>${tile}</ul></div>`;
    return doc;
  };
  const options = (doc: Document, store: Store) => ({ doc, store, bodyId: 10, t, locale: 'it', have: () => null, energy: () => null, maxTemp: null });
  const idle = `<li class="technology" data-technology="1" data-status="on" aria-label="${MINE}"><span class="level" data-value="30">30</span><button class="upgrade" data-technology="1"></button></li>`;

  it('start, then cancel: the last planned level is not lost', () => {
    const store = new Store(new MemoryStore(), 'test');
    store.set('planner', { '10': [planned(31)] });
    const doc = page(idle);
    watchTechPages(options(doc, store));
    doc.querySelector<HTMLButtonElement>('.upgrade')!.click();
    expect(store.get('planner', {})).toEqual({});
    const held = store.get<Queued>('plan.queued', {});
    expect(held['10']).toMatchObject([{ level: 31, running: true, planned: 10, cost }]);
    // The page that comes back: its tile runs to 31 and says when it ends.
    const end = Math.floor(Date.now() / 1000) + 7200;
    syncTechList(options(page(`<li class="technology" data-technology="1" data-status="active" data-end="${end}" aria-label="${MINE}"><span class="level" data-value="30">30</span><span class="targetlevel" data-value="31">31</span></li>`), store));
    expect(store.get<Queued>('plan.queued', {})['10']).toMatchObject([{ level: 31, end: end * 1000 }]);
    // Cancelled.
    const r = settlePlan(store.get('planner', {}), store.get('plan.queued', {}), { page: { bodyId: 10, at: Date.now() + 1000, boxes: box() } });
    expect(r.plan).toEqual({ '10': [planned(31)] });
  });

  it('a level never planned is not followed', () => {
    const store = new Store(new MemoryStore(), 'test');
    const doc = page(idle);
    watchTechPages(options(doc, store));
    doc.querySelector<HTMLButtonElement>('.upgrade')!.click();
    expect(store.get('plan.queued', {})).toEqual({});
  });

  it('the plan window shows the planet with only a level under way, and lets go of it', () => {
    const store = new Store(new MemoryStore(), 'test');
    store.set('plan.queued', holdQueued({}, 10, started(31)));
    openPlanner({
      doc: document, store, now: 0, locale: 'it', t, snapshot: null, current: null, href: '', navigate: () => {},
      entries: [{ planetId: 10, moonId: null, name: 'Casa', coords: '1:2:3' } as never],
    });
    const root = document.getElementById('fut-planner')!.shadowRoot!;
    expect([...root.querySelectorAll('.sec-name')].map((x) => x.textContent)).toEqual(['In corso · 1']);
    const chip = root.querySelector('.qchip.run')!;
    expect(chip.textContent).toBe('31');
    expect(chip.getAttribute('title')).toContain('torna');
    root.querySelector<HTMLButtonElement>('.group.body .x')!.click();
    expect(store.get('plan.queued', {})).toEqual({});
    expect(root.querySelector('.empty')).not.toBeNull();
    closePlanner(document);
  });
});
