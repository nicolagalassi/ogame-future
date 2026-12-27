// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { vi } from 'vitest';
import {
  discountFrom,
  durationWeight,
  isoDurationMs,
  levelCost,
  matchShownLevel,
  rangeCost,
  rawCost,
  scaleDuration,
  techKind,
  researchNetwork,
} from '../src/engines/tech';
import { addToPlan, copyPlan, holdQueued, inPlan, lessReserved, planCount, planLines, planLineText, planMissing, planTotal, prune, readyItems, queueKindOf, queuedLevel, releaseQueued, removeFromPlan, reservedFor, withQueued, type Plan, type Queued } from '../src/engines/planner';
import { readTechDetails, readTechList } from '../src/data/tech-details';
import { renderTechPanel, watchTechPages, formatDuration } from '../src/modules/tech';
import { openPlanner, closePlanner } from '../src/modules/tech/planner-view';
import { MemoryStore, Store } from '../src/core/storage';
import { translator } from '../src/core/i18n';

const t = translator('it');

describe('Project Orion control centre', () => {
  it('4001-4007 are buildings priced base × 1.5^(level − 1), verified in game', () => {
    for (const id of [4001, 4002, 4003, 4004, 4005, 4006, 4007]) expect(techKind(id)).toBe('building');
    expect(rawCost(4001, 1)).toEqual({ metal: 75000, crystal: 52500, deuterium: 22500, energy: 0 });
    // Values read off the game (Orion Addons for OGLight): 4002 level 19 metal, 4007 level 11.
    expect(rawCost(4002, 19).metal).toBe(77589323);
    expect(rawCost(4007, 11)).toEqual({ metal: 7352292, crystal: 6487316, deuterium: 3027414, energy: 0 });
    // Which queue the game uses is not known: nothing is held back for them.
    expect(queueKindOf(4001)).toBeNull();
    expect(queueKindOf(11101)).toBe('lfbuilding');
  });
});

describe('tech costs', () => {
  it('knows the kind of each id', () => {
    expect(techKind(1)).toBe('building');
    expect(techKind(124)).toBe('research');
    expect(techKind(203)).toBe('unit');
    expect(techKind(401)).toBe('unit');
    expect(techKind(11101)).toBe('lfBuilding');
    expect(techKind(11201)).toBe('lfResearch');
    expect(techKind(9999)).toBeNull();
  });

  it('matches the game formula for buildings and research', () => {
    expect(rawCost(1, 1)).toEqual({ metal: 60, crystal: 15, deuterium: 0, energy: 0 });
    // Metal mine 30: 7.67M metal, 1.92M crystal.
    expect(rawCost(1, 30)).toEqual({ metal: 7670042, crystal: 1917510, deuterium: 0, energy: 0 });
    // Astrophysics uses 1.75.
    // Interstellar Anomaly Scanner (Orion): level 11 as the game shows it.
    expect(rawCost(45, 11)).toEqual({ metal: 5189, crystal: 2594, deuterium: 864, energy: 0 });
    expect(rawCost(124, 2)).toEqual({ metal: 7000, crystal: 14000, deuterium: 7000, energy: 0 });
    // Graviton needs energy only, ×3 per level.
    expect(rawCost(199, 2).energy).toBe(900000);
  });

  it('scales lifeform techs with the level as well', () => {
    expect(rawCost(11101, 1)).toEqual({ metal: 7, crystal: 2, deuterium: 0, energy: 0 });
    expect(rawCost(11101, 2)).toEqual({ metal: 16, crystal: 4, deuterium: 0, energy: 0 });
  });

  it('reads the bonus out of the cost the game shows', () => {
    const raw = rawCost(1, 30);
    const shown = { metal: Math.floor(raw.metal * 0.9), crystal: Math.floor(raw.crystal * 0.9) };
    expect(discountFrom(1, 30, shown)).toBeCloseTo(0.1, 4);
    // Shown cost of level 30 does not fit level 29.
    expect(discountFrom(1, 29, shown)).toBeNull();
    const match = matchShownLevel(1, [29, 30, 31], shown);
    expect(match?.level).toBe(30);
    expect(match?.discount).toBeCloseTo(0.1, 4);
    expect(levelCost(1, 31, 0.1).metal).toBe(Math.floor(rawCost(1, 31).metal * 0.9));
  });

  it('sums a range of levels', () => {
    const r = rangeCost(1, 1, 3);
    expect(r.metal).toBe(60 + 90 + 135);
    expect(r.crystal).toBe(15 + 22 + 33);
  });

  it('scales the time shown by the game to other levels', () => {
    expect(scaleDuration(124, 5, 1000, 5)).toBe(1000);
    expect(scaleDuration(124, 5, 1000, 6)).toBeCloseTo(1750, 0);
    // Buildings below level 6 are faster: weight divides by 4 - L/2.
    expect(durationWeight(1, 2)).toBeCloseTo((90 + 22) / 3, 5);
    expect(durationWeight(203, 9)).toBe(1);
  });

  it('parses ISO durations', () => {
    expect(isoDurationMs('PT1H2M3S')).toBe(3723000);
    expect(isoDurationMs('P1DT1S')).toBe(86401000);
    expect(isoDurationMs('P2W')).toBe(1209600000);
    expect(isoDurationMs('garbage')).toBeNull();
    expect(formatDuration(3723000)).toBe('1h 2m 3s');
    expect(formatDuration(90061000)).toBe('1d 1h 1m');
  });
});

describe('planner', () => {
  const item = (id: number, level: number | undefined, metal: number, amount?: number) => ({
    id, level, amount, name: `#${id}`, cost: { metal, crystal: 0, deuterium: 0, energy: 0 }, added: 1,
  });

  it('adds without doubling a level and totals per body', () => {
    let plan: Plan = {};
    plan = addToPlan(plan, 10, [item(1, 31, 100), item(1, 32, 150)]);
    plan = addToPlan(plan, 10, [item(1, 32, 160)]);
    expect(plan['10']).toHaveLength(2);
    expect(planTotal(plan['10']!).metal).toBe(260);
    expect(planMissing(plan['10']!, { metal: 200, crystal: 0, deuterium: 0 }).metal).toBe(60);
    expect(inPlan(plan, 10, 1, 32)).toBe(true);
    expect(inPlan(plan, 11, 1, 32)).toBe(false);
    plan = addToPlan(plan, 10, [item(204, undefined, 30, 10), item(204, undefined, 30, 10)]);
    expect(planCount(plan)).toBe(4);
    plan = removeFromPlan(plan, 10, 0);
    expect(planCount(plan)).toBe(3);
  });

  it('finds the plan items the stock already pays for, in order, and writes levels as ranges', () => {
    const items = [item(1, 31, 100), item(1, 32, 150), item(2, 20, 10)];
    expect(readyItems(items, { metal: 260, crystal: 0, deuterium: 0 }).map((x) => x.level)).toEqual([31, 32, 20]);
    // The next one does not fit: the ones after it wait too, as the plan is an order.
    expect(readyItems(items, { metal: 200, crystal: 0, deuterium: 0 }).map((x) => x.level)).toEqual([31]);
    expect(readyItems(items, null)).toEqual([]);
    const lines = planLines([...items, item(204, undefined, 30, 500)]);
    expect(lines.map((l) => planLineText(l, t, 'it'))).toEqual(['#1 liv. 31–32', '#2 liv. 20', '#204 ×500']);
  });

  it('drops reached levels: buildings on this body, research everywhere', () => {
    let plan: Plan = {};
    plan = addToPlan(plan, 10, [item(1, 31, 1), item(1, 32, 1), item(113, 12, 1)]);
    plan = addToPlan(plan, 20, [item(1, 31, 1), item(113, 13, 1)]);
    const out = prune(plan, 10, { 1: 31, 113: 12 });
    expect(out.changed).toBe(true);
    expect(out.plan['10']!.map((x) => x.level)).toEqual([32]);
    // Planet 20 keeps its mine 31 (other body) but loses nothing of research 13.
    expect(out.plan['20']!.map((x) => [x.id, x.level])).toEqual([
      [1, 31],
      [113, 13],
    ]);
    expect(prune(out.plan, 10, { 1: 30 }).changed).toBe(false);
  });
});

function techPage(opts: { id: number; built: number; target?: number; shown: Record<string, number>; amount?: boolean; panelLevel?: number; info?: string; count?: number }) {
  const costs = Object.entries(opts.shown)
    .map(([k, v]) => `<li class="resource ${k} icon sufficient tooltip" data-value="${v}">${v}</li>`)
    .join('');
  document.head.innerHTML = '';
  document.body.innerHTML = `
    <div id="resources_metal" data-raw="5000000"></div><div id="resources_crystal" data-raw="1000000"></div><div id="resources_deuterium" data-raw="0"></div>
    <div id="technologies"><ul>
      <li class="technology" data-technology="${opts.id}" aria-label="Miniera di metallo">
        <span class="level" data-value="${opts.built}">${opts.built}</span>
        ${opts.target ? `<span class="targetlevel" data-value="${opts.target}">${opts.target}</span>` : ''}
      </li>
    </ul></div>
    <div id="technologydetails_wrapper"><div id="technologydetails_content"></div></div>`;
  return `
    <div id="technologydetails" data-technology-id="${opts.id}">
      <div class="sprite sprite_large"></div>
      <div class="content"><h3>Miniera di metallo</h3>
        <div class="information"><span class="level" data-value="${opts.panelLevel ?? opts.built + 1}">Livello ${opts.built}</span>${opts.count !== undefined ? `<span class="amount" data-value="${opts.count}">Numero: ${opts.count}</span>` : ''}
          <ul class="narrow"><li class="build_duration"><strong>Durata:</strong><time class="value" datetime="PT2H">2h</time></li>${opts.info ?? ''}</ul>
        </div>
        <div class="costs"><p>Necessario:</p><ul class="ipiHintable">${costs}</ul></div>
        ${opts.amount ? '<div class="build_amount"><input id="build_amount" value="1"><button class="maximum">max</button></div>' : ''}
      </div>
    </div>`;
}

describe('tech panel', () => {
  const setup = (html: string) => {
    const store = new Store(new MemoryStore(), 'test');
    const readRes = () => ({ metal: 5000000, crystal: 1000000, deuterium: 0 });
    return { store, o: { doc: document, store, bodyId: 10, t, locale: 'it', have: readRes, energy: (): number | null => null, maxTemp: null as number | null } };
  };

  it('reads the list and the details panel', () => {
    const raw = rawCost(1, 31);
    const html = techPage({ id: 1, built: 30, shown: { metal: raw.metal, crystal: raw.crystal } });
    document.getElementById('technologydetails_content')!.innerHTML = html;
    expect(readTechList(document)).toEqual([{ id: 1, name: 'Miniera di metallo', built: 30, level: 30 }]);
    const d = readTechDetails(document)!;
    expect(d.id).toBe(1);
    expect(d.shown.metal).toBe(raw.metal);
    expect(d.durationMs).toBe(7200000);
  });

  const btn = (i: number) => document.querySelectorAll<HTMLButtonElement>('.fut-tp-tools .fut-tp-btn')[i]!;
  const level = () => document.querySelector('.information .level')!.textContent;

  it('shows next level, cumulative, missing and adds the range to the plan', () => {
    const raw = rawCost(1, 31);
    const html = techPage({ id: 1, built: 30, shown: { metal: raw.metal, crystal: raw.crystal } });
    const { store, o } = setup(html);
    document.getElementById('technologydetails_content')!.innerHTML = html;
    const box = renderTechPanel(o, readTechDetails(document)!)!;
    expect(level()).toBe('30 → 31');
    expect(box.querySelector('.fut-tp-h:nth-child(2)')!.textContent).toBe('Liv. 31');
    // Metal 11.5M needed, 5M here: 6.5M missing.
    expect(box.querySelector('.fut-tp-short')!.getAttribute('title')).toBe((-(raw.metal - 5000000)).toLocaleString('it'));
    btn(2).click();
    btn(2).click();
    expect(level()).toBe('30 → 33');
    const sum = document.querySelectorAll('.fut-tp-v.fut-tp-sum')[0]!;
    expect(sum.getAttribute('title')).toBe(rangeCost(1, 31, 33).metal.toLocaleString('it'));
    expect(btn(3).title).toBe('Pianifica liv. 31–33');
    btn(3).click();
    expect(store.get<Plan>('planner', {})['10']!.map((x) => x.level)).toEqual([31, 32, 33]);
    expect(btn(3).classList.contains('on')).toBe(true);
    // Click again removes them.
    btn(3).click();
    expect(store.get<Plan>('planner', {})['10']).toBeUndefined();
    // The game's cost list and detail lines are hidden, the panel sits in .content.
    expect(document.getElementById('technologydetails')!.classList.contains('fut-tp-on')).toBe(true);
    expect(box.parentElement!.classList.contains('content')).toBe(true);
  });

  it('prices the levels picked in Metal Packages (one day of account metal production, 3:2:1)', () => {
    const raw = rawCost(1, 31);
    const html = techPage({ id: 1, built: 30, shown: { metal: raw.metal, crystal: raw.crystal } });
    const { o } = setup(html);
    document.getElementById('technologydetails_content')!.innerHTML = html;
    const value = raw.metal + raw.crystal * 1.5;
    // A planet holding it all: only the total.
    const rich = () => ({ metal: 1e13, crystal: 1e13, deuterium: 1e13 });
    renderTechPanel({ ...o, have: rich, metalPerDay: () => value / 4 }, readTechDetails(document)!);
    const pack = () => document.querySelector('.fut-tp-pack')!;
    expect(pack().textContent).toBe('4,0 pacchetti');
    expect(pack().getAttribute('title')).toContain('Pacchetti Metallo');
    btn(2).click();
    const range = rangeCost(1, 31, 32);
    // 4 packages for level 31 alone; 31→32 is past ten, so whole packages.
    expect(pack().textContent).toBe(`${Math.round((range.metal + range.crystal * 1.5) / (value / 4))} pacchetti`);
    // No sync yet: no chip.
    renderTechPanel(o, readTechDetails(document)!);
    expect(document.querySelector('.fut-tp-pack')).toBeNull();
    // Beside the total, the part still missing on the planet: half of it here; none with nothing read.
    renderTechPanel({ ...o, metalPerDay: () => value / 4, have: () => ({ metal: raw.metal / 2, crystal: raw.crystal / 2, deuterium: 0 }) }, readTechDetails(document)!);
    // Short, as the ledger's «Mancano» column: the missing part after a minus, in its colour (issue 373).
    expect(pack().textContent).toBe('4,0 pacchetti · -2,0');
    expect(pack().querySelector('.fut-tp-pack-gap')!.textContent).toBe('-2,0');
    expect(pack().getAttribute('title')).toContain('Mancano ');
    // A tiny gap: «<0,1», no minus in front of it.
    renderTechPanel({ ...o, metalPerDay: () => value * 100, have: () => ({ metal: raw.metal / 2, crystal: raw.crystal, deuterium: 0 }) }, readTechDetails(document)!);
    expect(pack().querySelector('.fut-tp-pack-gap')!.textContent).toBe('<0,1');
    renderTechPanel({ ...o, metalPerDay: () => value / 4, have: () => null }, readTechDetails(document)!);
    expect(pack().textContent).toBe('4,0 pacchetti');
  });

  it('chips that wrap past the panel stay in sight: the ledger tightens, then the panel grows (issue 373)', () => {
    const raw = rawCost(1, 31);
    const html = techPage({ id: 1, built: 30, shown: { metal: raw.metal, crystal: raw.crystal } });
    const { o } = setup(html);
    document.getElementById('technologydetails_content')!.innerHTML = html;
    const root = () => document.getElementById('technologydetails')!;
    // jsdom has no layout: the game's box ends at 348, the chips' foot as the case needs.
    let loose = 375;
    let tight = 346;
    const rect = vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
      const bottom = this.classList.contains('content') ? 348 : this.classList.contains('fut-tp-chips') ? (this.parentElement!.classList.contains('fut-tp-tight') ? tight : loose) : 0;
      return { bottom, top: 0, left: 0, right: 0, width: 0, height: 0, x: 0, y: 0, toJSON: () => ({}) } as DOMRect;
    });
    try {
      const box = renderTechPanel(o, readTechDetails(document)!)!;
      // A third row of chips: the tighter ledger makes room, the panel keeps its size.
      expect(box.classList.contains('fut-tp-tight')).toBe(true);
      expect(root().style.getPropertyValue('--fut-tp-spill')).toBe('');
      // Still too many: the panel grows by what is left, the game's description moves down as much.
      tight = 380;
      btn(2).click();
      expect(box.classList.contains('fut-tp-tight')).toBe(true);
      expect(root().style.getPropertyValue('--fut-tp-spill')).toBe('32px');
      expect(root().classList.contains('fut-tp-spill')).toBe(true);
      // Back to two rows: everything as it was.
      loose = 340;
      btn(0).click();
      expect(box.classList.contains('fut-tp-tight')).toBe(false);
      expect(root().style.getPropertyValue('--fut-tp-spill')).toBe('');
      expect(root().classList.contains('fut-tp-spill')).toBe(false);
    } finally {
      rect.mockRestore();
    }
  });

  it('shows the Sensor Phalanx range now and at the level picked, the planned levels in the tooltip', () => {
    const html = techPage({ id: 42, built: 10, shown: { metal: 20000, crystal: 40000, deuterium: 20000 } });
    document.head.innerHTML = '<meta name="ogame-planet-coordinates" content="2:5:8">';
    const { o, store } = setup(html);
    store.set('planner', { 10: [{ id: 42, level: 11 }, { id: 42, level: 12 }, { id: 42, level: 13 }] });
    document.getElementById('technologydetails_content')!.innerHTML = html;
    renderTechPanel({ ...o, phalanx: () => ({ bonus: 0.2, systems: 499, round: true }) }, readTechDetails(document)!);
    const phx = () => document.querySelector('.fut-tp-phx')!;
    expect(phx().textContent).toBe('Raggio 118 → 144 sistemi');
    const lines = phx().getAttribute('title')!.split('\n');
    expect(lines[0]).toBe('Sistemi che la falange vede da 2:5:8, a sinistra e a destra:');
    expect(lines[1]).toBe('Esploratore: raggio +20%');
    expect(lines[2]).toBe('Liv. 10: ±118 sistemi (2:386–499 · 2:1–123) · ora');
    expect(lines[3]).toBe('Liv. 11: ±144 sistemi (2:360–499 · 2:1–149)');
    expect(lines.slice(4).map((l) => l.split(':')[0])).toEqual(['Liv. 12', 'Liv. 13']);
    expect(lines[5]).toMatch(/ · nel piano$/);
    // Not the phalanx, or no galaxy shape: no chip.
    renderTechPanel(o, readTechDetails(document)!);
    expect(document.querySelector('.fut-tp-phx')).toBeNull();
  });

  it('prints the hour the build would end if started now, for the range too', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 10, 28, 12, 0));
    try {
      const raw = rawCost(1, 31);
      const html = techPage({ id: 1, built: 30, shown: { metal: raw.metal, crystal: raw.crystal } });
      const { o } = setup(html);
      document.getElementById('technologydetails_content')!.innerHTML = html;
      renderTechPanel(o, readTechDetails(document)!);
      // Beside the costs, in the free room over the game's button: no longer among the chips.
      const time = () => document.querySelector('.fut-tp .fut-tp-when')!;
      const lines = () => [...time().children].map((c) => c.textContent);
      expect(document.querySelector('.fut-tp-chips .fut-tp-when')).toBeNull();
      expect(lines()).toEqual(['2h', '→ 14:00']);
      expect(time().getAttribute('title')).toContain('Fine se avviata adesso');
      btn(2).click();
      expect(lines()).toHaveLength(3);
      expect(lines()[1]).toMatch(/^Σ \S/);
      expect(lines()[2]).toMatch(/^→ \d\d:\d\d$/);
      // A building: the game's demolish button holds that room, the time stays the first chip.
      document.querySelector('.information')!.insertAdjacentHTML('beforeend', '<button class="downgrade"></button>');
      renderTechPanel(o, readTechDetails(document)!);
      expect(document.querySelector('.fut-tp-when')).toBeNull();
      const chip = document.querySelector('.fut-tp-chips .fut-tp-chip')!;
      expect(chip.textContent).toBe('2h → 14:00');
      expect(chip.getAttribute('title')).toContain('Fine se avviata adesso');
    } finally {
      vi.useRealTimers();
    }
  });

  it('finds the right level when one is in construction and applies the discount', () => {
    // Level 31 in construction: the game shows the cost of 32 with 10% off.
    const raw = rawCost(1, 32);
    const html = techPage({ id: 1, built: 30, target: 31, shown: { metal: Math.floor(raw.metal * 0.9), crystal: Math.floor(raw.crystal * 0.9) } });
    const { o } = setup(html);
    document.getElementById('technologydetails_content')!.innerHTML = html;
    const box = renderTechPanel(o, readTechDetails(document)!)!;
    expect(level()).toBe('31 → 32');
    expect(box.querySelector('.fut-tp-disc')!.textContent).toContain('10,0%');
  });

  it('a research under way: the panel starts on the level after it, at the same bonus and time scale', () => {
    // Astrophysics 25 → 26 running: the game shows level 26 (its cost with 10% off, 2 h), which cannot be started again.
    const raw = rawCost(124, 26);
    const html = techPage({ id: 124, built: 25, target: 26, panelLevel: 26, shown: { metal: Math.floor(raw.metal * 0.9), crystal: Math.floor(raw.crystal * 0.9), deuterium: Math.floor(raw.deuterium * 0.9) } });
    const { o } = setup(html);
    document.getElementById('technologydetails_content')!.innerHTML = html;
    const box = renderTechPanel(o, readTechDetails(document)!)!;
    expect(level()).toBe('26 → 27');
    expect(box.querySelector('.fut-tp-h:nth-child(2)')!.textContent).toBe('Liv. 27');
    expect(box.querySelector('.fut-tp-disc')!.textContent).toContain('10,0%');
    expect(document.querySelectorAll('.fut-tp-v')[0]!.getAttribute('title')).toBe(levelCost(124, 27, 0.1).metal.toLocaleString('it'));
  });

  it('ships: any amount, also more than the game field allows', () => {
    const html = techPage({ id: 203, built: 0, shown: { metal: 6000, crystal: 6000 }, amount: true });
    const { store, o } = setup(html);
    document.getElementById('technologydetails_content')!.innerHTML = html;
    const details = readTechDetails(document)!;
    const box = renderTechPanel(o, details)!;
    const amount = document.querySelector<HTMLInputElement>('.fut-tp-amount')!;
    amount.value = '1000';
    amount.dispatchEvent(new Event('input'));
    expect(box.querySelectorAll('.fut-tp-v.fut-tp-sum')[0]!.getAttribute('title')).toBe((6000000).toLocaleString('it'));
    expect(Array.from(box.querySelectorAll('.fut-tp-short:not(.fut-tp-msu)')).map((x) => x.getAttribute('title'))).toEqual([(-1000000).toLocaleString('it'), (-5000000).toLocaleString('it')]);
    btn(0).click();
    expect(store.get<Plan>('planner', {})['10']![0]).toMatchObject({ id: 203, amount: 1000, cost: { metal: 6000000 } });
    // One field only: ours sits in the game's place, the game's stays (hidden) and gets the amount capped for the queue.
    expect(details.amountInput!.classList.contains('fut-tp-gamefield')).toBe(true);
    expect(amount.parentElement!.classList.contains('build_amount')).toBe(true);
    expect(details.amountInput!.value).toBe('1000');
    amount.value = '250000';
    amount.dispatchEvent(new Event('input'));
    expect(details.amountInput!.value).toBe('99999');
    details.amountInput!.max = '4';
    amount.dispatchEvent(new Event('input'));
    expect(details.amountInput!.value).toBe('4');
    // The game's own field still drives ours.
    details.amountInput!.value = '7';
    details.amountInput!.dispatchEvent(new Event('input'));
    return new Promise<void>((resolve) =>
      setTimeout(() => {
        expect(document.querySelector<HTMLInputElement>('.fut-tp-amount')!.value).toBe('7');
        resolve();
      }, 5),
    );
  });

  it('adds the panel when the game opens a details panel, and prunes the plan', async () => {
    const raw = rawCost(1, 31);
    const html = techPage({ id: 1, built: 30, shown: { metal: raw.metal, crystal: raw.crystal } });
    const { store, o } = setup(html);
    store.set('planner', addToPlan({}, 10, [{ id: 1, level: 30, name: 'x', cost: rawCost(1, 30), added: 1 }]));
    let changed = 0;
    watchTechPages({ ...o, onPlanChange: () => changed++ });
    expect(store.get<Plan>('planner', {})).toEqual({});
    expect(changed).toBe(1);
    document.getElementById('technologydetails_content')!.innerHTML = html;
    await new Promise((r) => setTimeout(r, 0));
    expect(document.querySelectorAll('.fut-tp')).toHaveLength(1);
    expect(document.getElementById('fut-tp-style')).not.toBeNull();
  });
});

describe('plan by technology', () => {
  it('one group per technology over the bodies, missing per body and over the account', async () => {
    const { groupByTech, accountGap } = await import('../src/engines/planner');
    const c = (metal: number) => ({ metal, crystal: 0, deuterium: 0, energy: 0 });
    let plan = addToPlan({}, 10, [{ id: 1, level: 46, name: 'Miniera', cost: c(100), added: 1 }, { id: 2, level: 30, name: 'Cristallo', cost: c(50), added: 2 }]);
    plan = addToPlan(plan, 20, [{ id: 1, level: 45, name: 'Miniera', cost: c(80), added: 3 }, { id: 1, level: 46, name: 'Miniera', cost: c(100), added: 3 }]);
    const have: Record<number, { metal: number; crystal: number; deuterium: number }> = { 10: { metal: 120, crystal: 0, deuterium: 0 }, 20: { metal: 0, crystal: 0, deuterium: 0 } };
    const groups = groupByTech(plan, (id) => have[id] ?? null);
    expect(groups.map((g) => [g.name, g.rows.length, g.cost.metal])).toEqual([['Miniera', 2, 280], ['Cristallo', 1, 50]]);
    expect(groups[0]!.rows[1]).toMatchObject({ bodyId: 20, from: 45, to: 46, short: { metal: 180 } });
    // Body 10: the mine (100) fits in 120, the crystal mine after it lacks 30.
    expect(groups[0]!.rows[0]!.short!.metal).toBe(0);
    expect(groups[1]!.rows[0]!.short!.metal).toBe(30);
    expect(accountGap(plan, { metal: 300, crystal: 0, deuterium: 0 }).missing!.metal).toBe(30);
    expect(accountGap(plan, null).missing).toBeNull();
  });
});

describe('copying a plan to another planet', () => {
  const c = (metal: number) => ({ metal, crystal: 0, deuterium: 0, energy: 0 });
  const lv = (id: number, level: number) => ({ id, level, name: String(id), cost: c(id * 10 + level), added: level });
  const plan = addToPlan({}, 10, [...[1, 2, 3, 4, 5].map((l) => lv(4001, l)), lv(115, 9), lv(13101, 3), { id: 202, amount: 50, name: 'CL', cost: c(2000), added: 9 }]);

  it('skips the levels the target has reached, research, and lifeforms of another species', () => {
    const r = copyPlan(plan, 10, 20, { levels: { '4001': 2 }, sameSpecies: false });
    expect(r.added).toBe(4);
    expect(r.plan['20']!.map((x) => x.level ?? `×${x.amount}`)).toEqual([3, 4, 5, '×50']);
    // Same cost as on the source, a copy (not the same object); the source is untouched.
    expect(r.plan['20']![0]!.cost).toEqual(plan['10']![2]!.cost);
    expect(r.plan['20']![0]!.cost).not.toBe(plan['10']![2]!.cost);
    expect(r.plan['10']).toBe(plan['10']);
    // Same species: the lifeform building comes too.
    expect(copyPlan(plan, 10, 20, { levels: {}, sameSpecies: true }).added).toBe(7);
  });

  it('copying again adds nothing; picked rows only; never onto itself', () => {
    const once = copyPlan(plan, 10, 20, { levels: {}, sameSpecies: false }).plan;
    expect(copyPlan(once, 10, 20, { levels: {}, sameSpecies: false })).toEqual({ plan: once, added: 0 });
    const some = copyPlan(plan, 10, 30, { levels: {}, sameSpecies: false, only: new Set([0, 1]) });
    expect(some.plan['30']!.map((x) => x.level)).toEqual([1, 2]);
    expect(copyPlan(plan, 10, 10, { levels: {}, sameSpecies: true }).added).toBe(0);
    expect(copyPlan(plan, 99, 20, { levels: {}, sameSpecies: true }).added).toBe(0);
  });
});

describe('planner window', () => {
  it('copy: the targets say what each gains, a click copies there, «Tutti» onto every one', () => {
    document.body.innerHTML = '';
    const store = new Store(new MemoryStore(), 'test');
    const c = (metal: number) => ({ metal, crystal: 0, deuterium: 0, energy: 0 });
    store.set('planner', addToPlan({}, 10, [1, 2, 3].map((level) => ({ id: 4001, level, name: 'Recupero', cost: c(level), added: level }))));
    const body = (id: number, levels: Record<string, number>) => ({ id, type: 'planet', name: '', coords: '', siblingId: null, production: c(0), resources: c(0), storage: c(0), resourcesAt: 0, levels });
    openPlanner({
      doc: document, store, now: 0, locale: 'it', t,
      snapshot: { fetchedAt: 0, researches: {}, bodies: [body(10, {}), body(20, {}), body(30, {}), body(40, {})] } as never,
      // Planet 30 already has level 1 (seen on its Orion page), planet 40 all three.
      seenLevels: { '30': { '4001': 1 }, '40': { '4001': 3 } },
      entries: [10, 20, 30, 40].map((id, i) => ({ planetId: id, moonId: id === 10 ? 11 : null, name: `P${i}`, coords: `1:2:${i}` }) as never),
      current: null,
    });
    const root = () => document.getElementById('fut-planner')!.shadowRoot!;
    expect(root().querySelector('.copyrow')).toBeNull();
    root().querySelector<HTMLButtonElement>('.ib.copy')!.click();
    // Planets only (not the moon), the source left out.
    const targets = () => [...root().querySelectorAll<HTMLButtonElement>('.copy-to')];
    expect(targets().map((b) => [b.dataset.body, b.textContent, b.disabled])).toEqual([['20', 'P1 [1:2:1]+3', false], ['30', 'P2 [1:2:2]+2', false], ['40', 'P3 [1:2:3]', true]]);
    // Nothing to add: the check icon, drawn (not a text glyph).
    expect(targets()[2]!.querySelector('b svg')).not.toBeNull();
    root().querySelector<HTMLButtonElement>('.copy-to[data-body="30"]')!.click();
    expect(store.get<Record<string, { level: number }[]>>('planner', {})['30']!.map((x) => x.level)).toEqual([2, 3]);
    // The row closes; open again from the source: 30 gains nothing more, «Tutti» is gone (one target left).
    expect(root().querySelector('.copyrow')).toBeNull();
    root().querySelector<HTMLButtonElement>('.group.body[data-body="10"] .ib.copy')!.click();
    expect(root().querySelector('.copy-to[data-body="30"]')!.hasAttribute('disabled')).toBe(true);
    expect(root().querySelector('.copy-all')).toBeNull();
    root().querySelector<HTMLButtonElement>('.copy-to[data-body="20"]')!.click();
    expect(store.get<Record<string, unknown[]>>('planner', {})['20']).toHaveLength(3);
    closePlanner(document);
  });

  it('a copy left open does not come back when the window opens again', () => {
    document.body.innerHTML = '';
    const store = new Store(new MemoryStore(), 'test');
    const c = (metal: number) => ({ metal, crystal: 0, deuterium: 0, energy: 0 });
    store.set('planner', addToPlan({}, 10, [{ id: 4001, level: 1, name: 'Recupero', cost: c(1), added: 1 }]));
    const body = (id: number) => ({ id, type: 'planet', name: '', coords: '', siblingId: null, production: c(0), resources: c(0), storage: c(0), resourcesAt: 0, levels: {} });
    const open = () =>
      openPlanner({
        doc: document, store, now: 0, locale: 'it', t,
        snapshot: { fetchedAt: 0, researches: {}, bodies: [body(10), body(20)] } as never,
        entries: [10, 20].map((id, i) => ({ planetId: id, moonId: null, name: `P${i}`, coords: `1:2:${i}` }) as never),
        current: null,
      });
    const root = () => document.getElementById('fut-planner')!.shadowRoot!;
    open();
    root().querySelector<HTMLButtonElement>('.ib.copy')!.click();
    expect(root().querySelector('.copyrow')).not.toBeNull();
    closePlanner(document);
    open();
    expect(root().querySelector('.copyrow')).toBeNull();
    closePlanner(document);
  });

  it('copy to every planet at once', () => {
    document.body.innerHTML = '';
    const store = new Store(new MemoryStore(), 'test');
    const c = (metal: number) => ({ metal, crystal: 0, deuterium: 0, energy: 0 });
    store.set('planner', addToPlan({}, 10, [{ id: 14, level: 5, name: 'Robot', cost: c(5), added: 1 }]));
    openPlanner({
      doc: document, store, now: 0, locale: 'it', t, snapshot: null, current: null,
      entries: [10, 20, 30].map((id, i) => ({ planetId: id, moonId: null, name: `P${i}`, coords: `1:2:${i}` }) as never),
    });
    const root = () => document.getElementById('fut-planner')!.shadowRoot!;
    root().querySelector<HTMLButtonElement>('.ib.copy')!.click();
    expect(root().querySelector('.copy-all')!.textContent).toBe('Tutti+2');
    root().querySelector<HTMLButtonElement>('.copy-all')!.click();
    expect(Object.keys(store.get('planner', {})).sort()).toEqual(['10', '20', '30']);
    closePlanner(document);
  });

  it('by planet: one button brings everything, picked rows bring only themselves', () => {
    document.body.innerHTML = '';
    const store = new Store(new MemoryStore(), 'test');
    const c = (metal: number) => ({ metal, crystal: 0, deuterium: 0, energy: 0 });
    store.set('planner', addToPlan({}, 10, [
      { id: 1, level: 31, name: 'Miniera', cost: c(100), added: 1 },
      { id: 14, level: 5, name: 'Robot', cost: c(400), added: 2 },
    ]));
    let went = '';
    openPlanner({
      doc: document, store, snapshot: null, now: 0, locale: 'it', t,
      entries: [{ planetId: 10, moonId: null, name: 'Casa', coords: '1:2:3' } as never, { planetId: 20, moonId: null, name: 'Due', coords: '1:2:4' } as never],
      current: { id: 10, resources: { metal: 50, crystal: 0, deuterium: 0 } },
      href: 'https://s1-it.ogame.gameforge.com/game/index.php?page=ingame&component=supplies',
      navigate: (u) => (went = u),
    });
    const root = () => document.getElementById('fut-planner')!.shadowRoot!;
    // Opens by planet: one tile for the body, one row per planned thing.
    expect(root().querySelector('.seg [aria-pressed="true"]')!.textContent).toBe('Per pianeta');
    expect(root().querySelectorAll('.group.body')).toHaveLength(1);
    // One line per planet: each planned thing is a small picture with its level; the rows open on the arrow.
    expect([...root().querySelectorAll('.pchip')].map((c) => c.textContent)).toEqual(['31', '5']);
    expect(root().querySelectorAll('.grow.pick')).toHaveLength(0);
    root().querySelector<HTMLButtonElement>('.pchips .ib')!.click();
    expect(root().querySelectorAll('.grow.pick')).toHaveLength(2);
    expect(root().querySelector('.bring-all')!.textContent).toBe('Porta tutto');
    root().querySelector<HTMLButtonElement>('.bring-all')!.click();
    expect(went).toContain('futdest=10');
    expect(store.get('plan.delivery', null)).toEqual({ target: 10, need: { metal: 450, crystal: 0, deuterium: 0 } });
    // Picking the second row: only its cost, less what the planet holds.
    root().querySelectorAll<HTMLButtonElement>('.pchip')[1]!.click();
    expect(root().querySelector('.bring-all')!.textContent).toBe('Porta 1 scelti');
    root().querySelector<HTMLButtonElement>('.bring-all')!.click();
    expect(store.get('plan.delivery', null)).toEqual({ target: 10, need: { metal: 350, crystal: 0, deuterium: 0 } });
    closePlanner(document);
  });

  it('groups levels, shows totals and missing, removes and brings resources', () => {
    document.body.innerHTML = '';
    const store = new Store(new MemoryStore(), 'test');
    const c = (metal: number) => ({ metal, crystal: 50, deuterium: 0, energy: 0 });
    store.set('planner', addToPlan({}, 10, [
      { id: 1, level: 31, name: 'Miniera', cost: c(100), added: 1 },
      { id: 1, level: 32, name: 'Miniera', cost: c(150), added: 1 },
    ]));
    let changes = 0;
    let went = '';
    openPlanner({
      doc: document,
      store,
      entries: [
        { planetId: 10, moonId: null, name: 'Casa', coords: '1:2:3' } as never,
        { planetId: 20, moonId: null, name: 'Due', coords: '1:2:4' } as never,
      ],
      snapshot: null,
      current: { id: 10, resources: { metal: 60, crystal: 80, deuterium: 0 } },
      now: 0,
      locale: 'it',
      t,
      onChange: () => changes++,
      href: 'https://s1-it.ogame.gameforge.com/game/index.php?page=ingame&component=supplies',
      navigate: (u) => (went = u),
    });
    const root = document.getElementById('fut-planner')!.shadowRoot!;
    root.querySelector<HTMLButtonElement>('.seg [data-view="tech"]')!.click();
    expect(root.querySelectorAll('.group')).toHaveLength(1);
    expect(root.querySelector('.gtitle')!.textContent).toBe('Miniera');
    expect(root.querySelector('.gmeta')!.textContent).toBe('Casa [1:2:3] · liv. 31–32');
    // 250 metal needed, 60 here: shown once, in red, with what is missing in the tooltip.
    const metal = root.querySelector<HTMLElement>('.ghead .num.m')!;
    expect(metal.textContent).toBe('250');
    expect(metal.classList.contains('short')).toBe(true);
    expect(metal.title).toContain('190');
    root.querySelector<HTMLButtonElement>('.ib.bring')!.click();
    expect(went).toContain('cp=20');
    expect(went).toContain('futmode=plan');
    expect(went).toContain('futdest=10');
    expect(store.get('plan.delivery', null)).toEqual({ target: 10, need: { metal: 190, crystal: 20, deuterium: 0 } });
    root.querySelector<HTMLButtonElement>('.x')!.click();
    expect(changes).toBe(1);
    expect(root.querySelector('.empty')).not.toBeNull();
    closePlanner(document);
    expect(document.getElementById('fut-planner')).toBeNull();
  });
});

import { expeditionItemBoost, parseSpeciesBonuses, readActiveItems } from '../src/data/bonuses';
import { expeditionMax } from '../src/engines/fleet';

describe('expedition bonuses', () => {
  it('reads the lifeform booster and the active items', () => {
    expect(parseSpeciesBonuses({ data: { expedition: { ResultBooster: { totalBonus: { ResultBooster: 0.9184 } } } } }, 1)!.expedition).toBe(0.9184);
    expect(parseSpeciesBonuses({ data: { expedition: {} } }, 1)!.expedition).toBe(0);
    // An answer without the expedition section is broken, not "no bonus" (seen on s269-it, 2026-11-10).
    expect(parseSpeciesBonuses({}, 1)).toBeNull();
    expect(parseSpeciesBonuses({ data: {} }, 1)).toBeNull();
    // The other sections are there: no planet has expedition technologies on, the bonus is 0 (seen on s284-it, 2026-12-26).
    const none = parseSpeciesBonuses({ data: { ships: { 202: { totalBonus: { cargo: 0.07 } } }, characterclasses: { 602: { totalBonus: { characterClass: 0 } } } } }, 1)!;
    expect(none.expedition).toBe(0);
    expect(none.classBooster!['2']).toBe(0);
    expect(none.ships!['202']!.cargo).toBe(0.07);
    document.body.innerHTML = `<div id="buffBar"><div data-uuid=""></div><div data-uuid="b0f6477d68c9683170cb8d32be2df1177669c5a0"></div><div data-uuid="615beac7f493e7724db5f6ef4f182e3be8d9545c"></div></div>`;
    const items = readActiveItems(document, 5)!;
    expect(items.uuids).toHaveLength(2);
    expect(expeditionItemBoost(items)).toBeCloseTo(0.4, 6);
    document.body.innerHTML = '';
    expect(readActiveItems(document)).toBeNull();
  });

  it('multiplies class, lifeform and item bonuses as OGLight does', () => {
    const plain = expeditionMax({ characterClass: 3, economySpeed: 8, classBooster: 0 }).max;
    expect(plain).toBe(5_000_000 * 24);
    const boosted = expeditionMax({ characterClass: 3, economySpeed: 8, classBooster: 0.5, lfBooster: 1, itemBoost: 0.4 }).max;
    expect(boosted).toBe(Math.round(5_000_000 * 24 * 1.5 * 2 * 1.4));
  });
});

import { pendingFor, prunePending } from '../src/engines/planner';

describe('resources sent to a planned body', () => {
  const ship = (target: number, metal: number, arriveAt: number) => ({ target, cargo: { metal, crystal: 0, deuterium: 0 }, sentAt: 0, arriveAt });

  it('counts shipments until the body was read after they landed', () => {
    const list = [ship(10, 100, 50), ship(10, 30, 200), ship(20, 5, 300)];
    expect(pendingFor(list, 10, 0)).toMatchObject({ metal: 130, arriveAt: 200 });
    expect(pendingFor(list, 10, 100).metal).toBe(30);
    const plan = addToPlan({}, 10, [{ id: 1, level: 5, name: 'x', cost: { metal: 1, crystal: 0, deuterium: 0, energy: 0 }, added: 1 }]);
    // Planet 20 has no plan, and the first shipment to 10 was already read.
    expect(prunePending(list, plan, () => 100)).toEqual([ship(10, 30, 200)]);
  });

  it('shows what was sent and offers to complete a partial delivery', () => {
    document.body.innerHTML = '';
    const store = new Store(new MemoryStore(), 'test');
    store.set('planner', addToPlan({}, 10, [{ id: 1, level: 31, name: 'Miniera', cost: { metal: 1000, crystal: 0, deuterium: 0, energy: 0 }, added: 1 }]));
    store.set('plan.sent', [ship(10, 600, 5_000)]);
    let went = '';
    openPlanner({
      doc: document, store, snapshot: null, now: 1_000, locale: 'it', t,
      entries: [{ planetId: 10, moonId: null, name: 'Casa', coords: '1:2:3' } as never, { planetId: 20, moonId: null, name: 'Due', coords: '1:2:4' } as never],
      current: { id: 10, resources: { metal: 0, crystal: 0, deuterium: 0 } },
      href: 'https://s1-it.ogame.gameforge.com/game/index.php?page=ingame&component=supplies',
      navigate: (u) => (went = u),
    });
    const root = document.getElementById('fut-planner')!.shadowRoot!;
    root.querySelector<HTMLButtonElement>('.seg [data-view="tech"]')!.click();
    expect(root.querySelector<HTMLElement>('.sent')!.title).toContain('600');
    const bring = root.querySelector<HTMLButtonElement>('.ib.bring')!;
    expect(bring.title).toContain("Completa l'invio");
    // 1000 needed, 600 on the way: only 400 lacking here.
    expect(root.querySelector<HTMLElement>('.ghead .num.m')!.title).toContain('400');
    bring.click();
    expect(went).toContain('cp=20');
    expect(store.get<{ need: { metal: number } } | null>('plan.delivery', null)!.need.metal).toBe(400);
    closePlanner(document);
  });
});

import { pruneByQueues, startBuild } from '../src/engines/planner';

describe('started builds leave the plan', () => {
  const cost = { metal: 100, crystal: 0, deuterium: 0, energy: 0 };
  it('on the click: level up to the started one, units by amount', () => {
    let plan = addToPlan({}, 10, [
      { id: 1, level: 46, name: 'Miniera di Metallo', cost, added: 1 },
      { id: 1, level: 47, name: 'Miniera di Metallo', cost, added: 1 },
      { id: 203, amount: 100, name: 'Cargo grande', cost: { ...cost, metal: 1000 }, added: 2 },
    ]);
    plan = startBuild(plan, 10, 1, { level: 46 }).plan;
    expect(plan['10']!.map((x) => x.level ?? x.amount)).toEqual([47, 100]);
    plan = startBuild(plan, 10, 203, { amount: 30 }).plan;
    expect(plan['10']![1]).toMatchObject({ amount: 70, cost: { metal: 700 } });
    plan = startBuild(plan, 10, 203, { amount: 500 }).plan;
    expect(plan['10']!.map((x) => x.id)).toEqual([1]);
  });

  it('lifeform research stays per planet, account research is done everywhere', () => {
    // The same lifeform research level planned on two planets: starting it on one leaves the other.
    let plan = addToPlan({}, 10, [{ id: 11201, level: 5, name: 'Intergalactic Envoys', cost, added: 1 }]);
    plan = addToPlan(plan, 20, [{ id: 11201, level: 5, name: 'Intergalactic Envoys', cost, added: 1 }, { id: 113, level: 12, name: 'Tecnologia energetica', cost, added: 1 }]);
    plan = startBuild(plan, 10, 11201, { level: 5 }).plan;
    expect(plan['10']).toBeUndefined();
    expect(plan['20']!.map((x) => x.id)).toEqual([113, 11201]);
    expect(prune(plan, 10, { 11201: 5 }).changed).toBe(false);
    expect(pruneByQueues(plan, { 10: [{ name: 'Intergalactic Envoys', level: 5 }] }).changed).toBe(false);
    // Account research started on planet 10 leaves the plan of planet 20 too.
    expect(startBuild(plan, 10, 113, { level: 12 }).plan['20']!.map((x) => x.id)).toEqual([11201]);
  });

  it('from the construction queues, on any page', () => {
    const plan = addToPlan({}, 10, [
      { id: 1, level: 46, name: 'Miniera di Metallo', cost, added: 1 },
      { id: 1, level: 47, name: 'Miniera di Metallo', cost, added: 1 },
    ]);
    const out = pruneByQueues(plan, { '10': [{ name: 'Miniera di metallo', level: 46 }], '20': [{ name: 'Miniera di Metallo', level: 47 }] });
    expect(out.changed).toBe(true);
    expect(out.plan['10']!.map((x) => x.level)).toEqual([47]);
  });
});

import { planStatus } from '../src/engines/planner';
describe('plan status per body', () => {
  const items = [{ id: 1, level: 10, name: 'Miniera', cost: { metal: 100, crystal: 50, deuterium: 0, energy: 0 }, added: 0 }];
  const none = { metal: 0, crystal: 0, deuterium: 0, arriveAt: 0 };
  it('ready, arriving, arrived, missing, unknown', () => {
    expect(planStatus(items, { metal: 100, crystal: 50, deuterium: 0 }, none, 5).state).toBe('ready');
    expect(planStatus(items, { metal: 0, crystal: 50, deuterium: 0 }, { ...none, metal: 100, arriveAt: 9 }, 5).state).toBe('arriving');
    expect(planStatus(items, { metal: 0, crystal: 50, deuterium: 0 }, { ...none, metal: 100, arriveAt: 3 }, 5).state).toBe('arrived');
    expect(planStatus(items, { metal: 0, crystal: 50, deuterium: 0 }, { ...none, metal: 40, arriveAt: 9 }, 5)).toEqual({ state: 'missing', lack: { metal: 60, crystal: 0, deuterium: 0, energy: 0 } });
    expect(planStatus(items, null, none, 5).state).toBe('unknown');
  });

});

describe('solar satellites on the tech panel', () => {
  const setup = (html: string) => {
    void html;
    const store = new Store(new MemoryStore(), 'test');
    const readRes = () => ({ metal: 5000000, crystal: 1000000, deuterium: 0 });
    return { store, o: { doc: document, store, bodyId: 10, t, locale: 'it', have: readRes, energy: (): number | null => null, maxTemp: null as number | null } };
  };
  const btn = (i: number) => document.querySelectorAll<HTMLButtonElement>('.fut-tp-tools .fut-tp-btn')[i]!;

  it('counts the solar satellites a mine range needs, after learning them on the satellite panel', () => {
    // Satellite panel: 3884 satellites give 213985 energy on this planet (as in game).
    const satHtml = techPage({ id: 212, built: 0, shown: { crystal: 2000, deuterium: 500 }, amount: true, count: 3884,
      info: '<li class="energy_production"><strong>Produzione:</strong><span class="value" data-value="213985">213.985 <span class="bonus" data-value="55">(+55)</span></span></li>' });
    const { store, o } = setup(satHtml);
    document.getElementById('technologydetails_content')!.innerHTML = satHtml;
    const short = { ...o, energy: () => -1000, maxTemp: 67 };
    renderTechPanel(short, readTechDetails(document)!);
    // 1000 missing / 55.09 per satellite → 19.
    expect(document.querySelector('.fut-tp-sat')!.textContent).toBe('19 sat. · 1.000');
    expect(store.get<Record<string, { perUnit: number }>>('satEnergy', {})['10']!.perUnit).toBeCloseTo(213985 / 3884);
    // Click: 19 typed in the game's amount field (and ours follows).
    (document.querySelector('.fut-tp-sat') as HTMLElement).click();
    expect(document.querySelector<HTMLInputElement>('#build_amount')!.value).toBe('19');

    // Metal mine 41 → 42 needs 2589 more energy; the planet has 500 left.
    const raw = rawCost(1, 42);
    const mine = techPage({ id: 1, built: 41, shown: { metal: raw.metal, crystal: raw.crystal },
      info: '<li class="additional_energy_consumption"><strong>Energia necessaria:</strong><span class="value" data-value="2589">2.589</span></li>' });
    document.getElementById('technologydetails_content')!.innerHTML = mine;
    renderTechPanel({ ...o, energy: () => 500, maxTemp: 67 }, readTechDetails(document)!);
    expect(document.querySelector('.fut-tp-sat')!.textContent).toBe(`${Math.ceil(2089 / (213985 / 3884))} sat. · 2.089`);
    // From a mine, the chip links to the shipyard with the satellite open and the count to type in.
    expect(document.querySelector('.fut-tp-sat-link')!.getAttribute('href')).toBe(`index.php?page=ingame&component=supplies&openTech=212&futSat=${Math.ceil(2089 / (213985 / 3884))}`);
    // Up to 43: the formula adds level 43's own consumption (2903).
    btn(2).click();
    expect(document.querySelector('.fut-tp-sat')!.textContent).toBe(`${Math.ceil((2589 + 2903 - 500) / (213985 / 3884))} sat. · 4.992`);
    // Enough energy: no chip.
    document.getElementById('technologydetails_content')!.innerHTML = mine;
    renderTechPanel({ ...o, energy: () => 9000, maxTemp: 67 }, readTechDetails(document)!);
    expect(document.querySelector('.fut-tp-sat')).toBeNull();
  });
});

describe('levels queued in the game', () => {
  const c = (metal: number) => ({ metal, crystal: 0, deuterium: 0, energy: 0 });
  const q = (id: number, level: number, metal: number, queuedAt = 100) => ({ id, level, name: 'Miniera di metallo', cost: c(metal), added: 1, kind: queueKindOf(id)!, queuedAt });

  it('knows the queue of each technology', () => {
    expect(queueKindOf(1)).toBe('building');
    expect(queueKindOf(120)).toBe('research');
    expect(queueKindOf(203)).toBeNull();
    expect(queueKindOf(11101)).toBe('lfbuilding');
    expect(queueKindOf(11201)).toBe('lfresearch');
  });

  it('holds their resources on the body until they start', () => {
    let queued: Queued = holdQueued({}, 10, q(1, 32, 300));
    queued = holdQueued(queued, 10, q(1, 33, 400));
    expect(reservedFor(queued, 10)).toEqual({ metal: 700, crystal: 0, deuterium: 0 });
    expect(reservedFor(queued, 20).metal).toBe(0);
    expect(queuedLevel(queued, 10, 1)).toBe(33);
    expect(lessReserved({ metal: 500, crystal: 0, deuterium: 0 }, reservedFor(queued, 10)).metal).toBe(-200);
    expect(withQueued({}, queued)['10']).toHaveLength(2);
    // Started: the game's queues run that level.
    const running = (name: string, level: number) => ({ at: 200, bodies: { '10': [{ kind: 'building', name, level, end: 999 }] } });
    expect(releaseQueued(queued, { queues: running('Miniera di metallo', 32) }).queued['10']!.map((x) => x.level)).toEqual([33]);
    // Something else of its kind runs: still waiting.
    expect(releaseQueued(queued, { queues: running('Fabbrica dei robot', 10) }).changed).toBe(false);
    // Nothing of its kind runs: built or cancelled.
    expect(releaseQueued(queued, { queues: { at: 200, bodies: { '10': [] } } }).queued).toEqual({});
    // Queues read before it was queued say nothing.
    expect(releaseQueued(queued, { queues: { at: 50, bodies: { '10': [] } } }).changed).toBe(false);
    // Built levels seen on the technology page.
    expect(releaseQueued(queued, { built: { bodyId: 10, levels: { 1: 33 } } }).queued).toEqual({});
    expect(releaseQueued(queued, { built: { bodyId: 20, levels: { 1: 33 } } }).changed).toBe(false);
  });

  it('a build clicked while another runs is held back, with its plan cost', () => {
    const raw = rawCost(1, 32);
    techPage({ id: 1, built: 30, target: 31, shown: { metal: raw.metal, crystal: raw.crystal } });
    document.querySelector('#technologies .technology')!.setAttribute('data-status', 'active');
    const btn = document.createElement('button');
    btn.className = 'upgrade';
    btn.setAttribute('data-technology', '1');
    document.querySelector('#technologies .technology')!.append(btn);
    const store = new Store(new MemoryStore(), 'test');
    store.set('planner', addToPlan({}, 10, [{ id: 1, level: 32, name: 'Miniera di metallo', cost: c(777), added: 1 }]));
    watchTechPages({ doc: document, store, bodyId: 10, t, locale: 'it', have: () => null, energy: () => null, maxTemp: null });
    btn.click();
    expect(store.get<Plan>('planner', {})).toEqual({});
    expect(store.get<Queued>('plan.queued', {})['10']).toMatchObject([{ id: 1, level: 32, cost: { metal: 777 } }]);
    // A second click queues the next level, at its own cost.
    btn.click();
    expect(store.get<Queued>('plan.queued', {})['10']!.map((x) => [x.level, x.cost.metal])).toEqual([[32, 777], [33, rawCost(1, 33).metal]]);
  });

  it('«+5» on the list sends five levels: those that wait are held back, the one that starts is not', () => {
    for (const busy of [false, true]) {
      const raw = rawCost(1, 31);
      techPage({ id: 1, built: 30, target: busy ? 31 : 30, shown: { metal: raw.metal, crystal: raw.crystal } });
      const li = document.querySelector('#technologies .technology')!;
      li.setAttribute('data-status', busy ? 'active' : 'on');
      li.insertAdjacentHTML('beforeend', '<button class="buildmulti" data-technology="1">+5 </button>');
      const store = new Store(new MemoryStore(), 'test');
      const from = busy ? 32 : 31;
      store.set('planner', addToPlan({}, 10, [from + 1, 40].map((level) => ({ id: 1, level, name: 'Miniera di metallo', cost: c(777), added: 1 }))));
      // A document of its own: the page before listens on the same one.
      const doc = document.implementation.createHTMLDocument('');
      doc.body.innerHTML = document.body.innerHTML;
      watchTechPages({ doc, store, bodyId: 10, t, locale: 'it', have: () => null, energy: () => null, maxTemp: null });
      doc.querySelector<HTMLButtonElement>('.buildmulti')!.click();
      expect(store.get<Plan>('planner', {})['10']!.map((x) => x.level)).toEqual([40]);
      const held = store.get<Queued>('plan.queued', {})['10']!;
      expect(held.map((x) => x.level)).toEqual(busy ? [32, 33, 34, 35, 36] : [32, 33, 34, 35]);
      expect(held.find((x) => x.level === from + 1)!.cost.metal).toBe(777);
    }
  });

  it('the plan window counts them as spoken for, and opens on the body asked for', () => {
    document.body.innerHTML = '';
    const store = new Store(new MemoryStore(), 'test');
    store.set('planner', addToPlan(addToPlan({}, 10, [{ id: 1, level: 34, name: 'Miniera', cost: c(100), added: 1 }]), 20, [{ id: 1, level: 20, name: 'Miniera', cost: c(10), added: 2 }]));
    store.set('plan.queued', holdQueued({}, 10, q(1, 33, 500)));
    const body = (id: number, metal: number) => ({ id, type: 'planet', name: '', coords: '', siblingId: null, production: { metal: 0, crystal: 0, deuterium: 0 }, resources: { metal, crystal: 0, deuterium: 0 }, storage: { metal: 0, crystal: 0, deuterium: 0 }, resourcesAt: 0, levels: {} });
    openPlanner({
      doc: document, store, now: 0, locale: 'it', t, focus: 10,
      snapshot: { fetchedAt: 0, researches: {}, bodies: [body(10, 550), body(20, 1000)] } as never,
      entries: [{ planetId: 20, moonId: null, name: 'Due', coords: '1:2:4' } as never, { planetId: 10, moonId: null, name: 'Casa', coords: '1:2:3' } as never],
      current: null,
      href: 'https://s1-it.ogame.gameforge.com/game/index.php?page=ingame',
      navigate: () => {},
    });
    const root = document.getElementById('fut-planner')!.shadowRoot!;
    // 550 here, 500 held for the queued level: 50 free, the plan's 100 lacks 50.
    const tiles = [...root.querySelectorAll<HTMLElement>('.group.body')];
    expect(tiles.map((x) => x.dataset.body)).toEqual(['10', '20']);
    expect(tiles[0]!.classList.contains('focus')).toBe(true);
    expect([...root.querySelectorAll('.sec-name')].map((x) => x.textContent)).toEqual(['Da rifornire · 1', 'Pronti · 1']);
    expect(tiles[0]!.querySelector('.ghead .num.m')!.textContent).toBe('50');
    expect(tiles[0]!.querySelectorAll('.qchip')).toHaveLength(1);
    expect(root.activeElement?.classList.contains('bring-all')).toBe(true);
    closePlanner(document);
  });
});

describe('research network', () => {
  it('this lab plus the best labs the network links, only those reaching the requirement', () => {
    // Plasma needs lab 4: the lab 3 does not join; IRN 3 links the three best of the rest.
    expect(researchNetwork(18, [17, 3, 16, 12, 15], 3, 4)).toEqual({ total: 18 + 17 + 16 + 15, linked: [17, 16, 15], hereOk: true });
    expect(researchNetwork(18, [17, 16], 0).total).toBe(18);
    expect(researchNetwork(5, [17], 5, 12).hereOk).toBe(false);
  });

  it('shows the total on a research panel', () => {
    const raw = rawCost(122, 11);
    const html = techPage({ id: 122, built: 10, shown: { metal: raw.metal, crystal: raw.crystal, deuterium: raw.deuterium } });
    document.getElementById('technologydetails_content')!.innerHTML = html;
    const store = new Store(new MemoryStore(), 'lab');
    const o = { doc: document, store, bodyId: 10, t, locale: 'it', have: () => null, energy: (): number | null => null, maxTemp: null, labs: () => ({ here: 18, others: [17, 16, 2], irn: 2 }) };
    const box = renderTechPanel(o, readTechDetails(document)!)!;
    const lab = box.querySelector('.fut-tp-lab')!;
    expect(lab.textContent).toBe('Rete 51 · 3 lab');
    expect(lab.getAttribute('title')).toContain('51 = qui 18 + 17 + 16');
  });

  it('drops the game\'s bare lab figure when the network chip says the same total, keeps the others', () => {
    const raw = rawCost(122, 11);
    // As on Astrofisica (Nicola, 2026-12-09): «Sconosciuto» (possible start) and the game's lab levels, 154.
    const info = '<li class="possible_build_start"><strong>Inizio:</strong><span class="value">Sconosciuto</span></li><li class="research_laboratory_levels_sum"><strong>Livelli lab:</strong><span class="value">51</span></li>';
    const html = techPage({ id: 122, built: 10, shown: { metal: raw.metal, crystal: raw.crystal, deuterium: raw.deuterium }, info });
    document.getElementById('technologydetails_content')!.innerHTML = html;
    const labs = () => ({ here: 18, others: [17, 16, 2], irn: 2 });
    const store = new Store(new MemoryStore(), 'lab2');
    const chips = (box: HTMLElement) => [...box.querySelectorAll('.fut-tp-chip')].map((c) => c.textContent);
    const box = renderTechPanel({ doc: document, store, bodyId: 10, t, locale: 'it', have: () => null, energy: (): number | null => null, maxTemp: null, labs }, readTechDetails(document)!)!;
    expect(chips(box)).toContain('Sconosciuto');
    expect(chips(box)).not.toContain('51');
    expect(chips(box)).toContain('Rete 51 · 3 lab');
    // A different figure from the game stays: it says something the network chip does not.
    const html60 = techPage({ id: 122, built: 10, shown: { metal: raw.metal, crystal: raw.crystal, deuterium: raw.deuterium }, info: info.replace('>51<', '>60<') });
    document.getElementById('technologydetails_content')!.innerHTML = html60;
    expect(chips(renderTechPanel({ doc: document, store, bodyId: 10, t, locale: 'it', have: () => null, energy: (): number | null => null, maxTemp: null, labs }, readTechDetails(document)!)!)).toContain('60');
  });
});

describe('shipyard amount field', () => {
  it('opens empty; Enter puts the amount in the game field and presses its build once; held or empty: nothing', () => {
    const html = techPage({ id: 204, built: 0, amount: true, shown: { metal: 3000, crystal: 1000 } });
    const store = new Store(new MemoryStore(), 'yard');
    store.set('planner', addToPlan({}, 10, [{ id: 204, amount: 100, name: 'Caccia leggero', cost: { metal: 300000, crystal: 100000, deuterium: 0, energy: 0 }, added: 1 }]));
    watchTechPages({ doc: document, store, bodyId: 10, t, locale: 'it', have: () => null, energy: () => null, maxTemp: null });
    const content = document.getElementById('technologydetails_content')!;
    content.innerHTML = html;
    document.querySelector('#technologydetails .content')!.insertAdjacentHTML('beforeend', '<div class="build-it_wrap"><button class="build-it">Costruisci</button></div>');
    return new Promise<void>((resolve) =>
      setTimeout(() => {
        const field = document.querySelector<HTMLInputElement>('.fut-tp-amount')!;
        expect(field.value).toBe('');
        let builds = 0;
        document.querySelector('#technologydetails .build-it_wrap button')!.addEventListener('click', () => builds++);
        const enter = (repeat = false) => field.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', repeat, bubbles: true, cancelable: true }));
        enter();
        expect(builds).toBe(0);
        field.value = '30';
        field.dispatchEvent(new Event('input'));
        const live = document.querySelector<HTMLInputElement>('.fut-tp-amount')!;
        live.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
        live.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', repeat: true, bubbles: true, cancelable: true }));
        expect(builds).toBe(1);
        expect(document.querySelector<HTMLInputElement>('#build_amount')!.value).toBe('30');
        expect(store.get<Plan>('planner', {})['10']!.map((x) => x.amount)).toEqual([70]);
        resolve();
      }, 5),
    );
  });
});
