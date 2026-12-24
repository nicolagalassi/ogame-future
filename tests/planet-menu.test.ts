import { beforeEach, describe, expect, it, vi } from 'vitest';
import { readCurrentResources, readPlanetList } from '../src/data/planet-list';
import { dataAge, renderPlanetMenu } from '../src/modules/planet-menu';
import { translator } from '../src/core/i18n';
import { PLANET_LIST_HTML, SNAPSHOT } from './fixtures';
import { estimateResources } from '../src/engines/resources';
import { loadMenuSettings, saveMenuSettings, type MenuSettings } from '../src/modules/planet-menu/prefs';
import { MemoryStore, Store } from '../src/core/storage';
import { DOCK_ID, dockJournal, renderDock } from '../src/modules/dock';
import { journalPreview } from '../src/modules/dock';
import { loadMarks } from '../src/engines/marks';

const t = translator('it');
const draw = (onOpenSettings = vi.fn(), onSync = vi.fn(async () => true)) =>
  renderPlanetMenu({
    doc: document, entries: readPlanetList(document), snapshot: SNAPSHOT, settings: { showTotals: true },
    now: 0, locale: 'it', t, onOpenSettings, onSync,
  });

beforeEach(() => {
  document.head.innerHTML = '';
  document.body.innerHTML = PLANET_LIST_HTML;
});

describe('readPlanetList', () => {
  it('reads ids, coords, names and the current body', () => {
    const [a, b] = readPlanetList(document);
    expect(a).toMatchObject({ planetId: 1, moonId: 2, coords: '5:185:2', name: 'Yolen', current: 'planet' });
    expect(b).toMatchObject({ planetId: 3, moonId: null, current: null });
  });

  it('reads the resource bar from data-raw', () => {
    document.body.insertAdjacentHTML('beforeend',
      '<span id="resources_metal" data-raw="12"></span><span id="resources_crystal" data-raw="3"></span><span id="resources_deuterium" data-raw="0"></span>');
    expect(readCurrentResources(document)).toEqual({ metal: 12, crystal: 3, deuterium: 0 });
  });
});

describe('renderPlanetMenu', () => {
  it('the totals count the cargo in flight, with a line that says how much', () => {
    const go = (flying?: { metal: number; crystal: number; deuterium: number }) => {
      document.body.innerHTML = PLANET_LIST_HTML;
      renderPlanetMenu({ doc: document, entries: readPlanetList(document), snapshot: SNAPSHOT, flying, settings: { showTotals: true, totalView: 'sum', summary: 'table' }, now: 0, locale: 'it', t, onSync: vi.fn(async () => true) });
      return document.querySelector('.fut-totals')!;
    };
    expect(go().querySelector('.fut-flyrow')).toBeNull();
    const box = go({ metal: 3_000_000_000, crystal: 0, deuterium: 0 });
    expect(box.querySelector('.fut-flyrow')?.textContent).toContain('3,0G');
  });

  it('timers count from the last visit of each body, not from the data read by a sync', async () => {
    const { markVisited } = await import('../src/data/visits');
    let visits = markVisited({}, 1, 60_000);
    expect(markVisited(visits, 1, 30_000)).toBe(visits);
    visits = markVisited(visits, 2, 50 * 60_000);
    // The snapshot's resourcesAt (sync time) is ignored; body 3 was never opened: 60, as stale.
    renderPlanetMenu({ doc: document, entries: readPlanetList(document), snapshot: SNAPSHOT, visits, settings: { showTotals: true }, now: 61 * 60_000, locale: 'it', t, onSync: vi.fn(async () => true) });
    expect([...document.querySelectorAll('.fut-age')].map((b) => b.textContent)).toEqual(['60', '11', '60']);
  });

  it('a redraw (e.g. after adding to the plan) leaves one fleet line per planet, inside the name column', () => {
    const snapshot = { ...SNAPSHOT, bodies: SNAPSHOT.bodies.map((b) => ({ ...b, levels: { 203: 10 } })) };
    const once = () => renderPlanetMenu({ doc: document, entries: readPlanetList(document), snapshot, settings: { showTotals: true, showFleet: true }, now: 0, locale: 'it', t, onSync: vi.fn(async () => true) });
    once();
    once();
    const fleets = document.querySelectorAll('#planet-1 .fut-fleet');
    expect(fleets).toHaveLength(1);
    // In the third line of the name column, which it shares with the fleets in flight.
    expect(fleets[0]!.parentElement!.parentElement!.classList.contains('fut-name')).toBe(true);
    // The moon keeps its own fleet in its tile, shown on hover in place of the figures; one after a redraw too.
    const peeks = document.querySelectorAll('#planet-1 a.moonlink .fut-fleet-peek');
    expect(peeks).toHaveLength(1);
    expect(peeks[0]!.textContent).toMatch(/\d/);
    // The planet's own veil (whole planet, on hover): one after a redraw too.
    expect(document.querySelectorAll('#planet-1 a.planetlink > .fut-fleet-peek.fut-peek-planet')).toHaveLength(1);
    // Totals as a table: each line with its symbol (the resources as the board's pieces), the fleet included.
    renderPlanetMenu({ doc: document, entries: readPlanetList(document), snapshot, settings: { showTotals: true, showFleet: true, summary: 'table' }, now: 0, locale: 'it', t, onSync: vi.fn(async () => true) });
    expect(document.querySelectorAll('.fut-totals .fut-tico svg').length).toBe(5);
  });

  it('adds planet and moon rows on the game links themselves', () => {
    draw();
    const planetLink = document.querySelector('#planet-1 a.planetlink')!;
    const moonLink = document.querySelector('#planet-1 a.moonlink')!;
    expect(planetLink.querySelector('.fut-name .planet-name')?.textContent).toBe('Yolen');
    expect(planetLink.querySelectorAll('.fut-res .fut-cell')).toHaveLength(3);
    expect(moonLink.querySelectorAll('.fut-res .fut-cell')).toHaveLength(3);
    expect(moonLink.getAttribute('href')).toContain('cp=2');
    expect(document.querySelector('#planet-1 .fut-m')?.textContent).toBe('38,3M');
    expect(document.querySelector('#planet-1 .fut-m')?.classList.contains('fut-full')).toBe(true);
  });

  it('marks bodies missing from the snapshot instead of printing NaN', () => {
    draw();
    const cells = document.querySelectorAll('#planet-3 .fut-res span');
    expect(Array.from(cells).every((c) => c.textContent === '—')).toBe(true);
    expect(document.body.textContent).not.toMatch(/NaN|undefined/);
  });

  it('marks a construction with a dot where the game shows its wrench, nothing on idle planets', () => {
    draw();
    expect(document.querySelector('#planet-1 .fut-queue')).toBeNull();
    // Queues never read: the game's own icon is enough for one plain dot.
    expect(Array.from(document.querySelectorAll('#planet-3 .fut-q')).map((d) => d.className)).toEqual(['fut-q fut-q-unknown']);
  });

  it('shows the plan in a column at the outer end of the rows, coloured by where its resources stand', () => {
    renderPlanetMenu({
      doc: document, entries: readPlanetList(document), snapshot: SNAPSHOT, settings: { showTotals: true }, now: 1_000, locale: 'it', t, onSync: vi.fn(async () => true),
      planMarks: {
        3: { state: 'arriving', items: ['Miniera di metallo liv. 46–48'], lack: null, pending: { metal: 5_000_000, crystal: 0, deuterium: 0, arriveAt: 61_000 } },
        2: { state: 'missing', items: ['Falange liv. 7', 'Portale liv. 2'], lack: { metal: 1, crystal: 0, deuterium: 0 }, pending: { metal: 0, crystal: 0, deuterium: 0, arriveAt: 0 } },
      },
    });
    const col3 = document.querySelector('#planet-3 > .fut-plancol')!;
    expect(col3.previousElementSibling?.classList.contains('fut-nomoon')).toBe(true);
    expect(col3.querySelector('.fut-plan')!.className).toBe('fut-plan fut-plan-arriving fut-plan-p');
    // Hover: a card in the game's style with the body, what is planned and the arrival.
    col3.querySelector('.fut-plan')!.dispatchEvent(new MouseEvent('mouseenter'));
    const tip = document.getElementById('fut-plan-tip')!;
    expect(tip.querySelector('.fut-pt-items li')?.textContent).toBe('Miniera di metallo liv. 46–48');
    expect(tip.querySelector('.fut-pt-sent')).not.toBeNull();
    col3.querySelector('.fut-plan')!.dispatchEvent(new MouseEvent('mouseleave'));
    expect(document.getElementById('fut-plan-tip')).toBeNull();
    const moon = document.querySelector('#planet-1 > .fut-plancol .fut-plan')!;
    expect(moon.className).toBe('fut-plan fut-plan-missing fut-plan-m');
    expect(moon.textContent).toBe('2');
    expect(document.querySelectorAll('#planet-1 .fut-plan')).toHaveLength(1);
    // Nothing planned on the planet: an empty square keeps its place; no moon: no square.
    expect(document.querySelectorAll('#planet-1 > .fut-plancol > .fut-plan-empty')).toHaveLength(1);
    expect(document.querySelectorAll('#planet-3 > .fut-plancol > .fut-plan-empty')).toHaveLength(0);
    // Redrawn with nothing planned: still one column per row, with empty squares only.
    const rows = document.querySelectorAll('#planetList > div').length;
    draw();
    expect(document.querySelectorAll('.fut-plancol')).toHaveLength(rows);
    expect(document.querySelectorAll('.fut-plancol .fut-plan')).toHaveLength(0);
    expect(document.querySelectorAll('.fut-plancol .fut-plan-empty').length).toBeGreaterThan(0);
  });

  it('paints storage fill behind planet numbers only, never on moons', () => {
    draw();
    const cell = document.querySelector<HTMLElement>('#planet-1 a.planetlink .fut-m')!;
    expect(cell.style.getPropertyValue('--fut-fill')).toMatch(/%$/);
    expect(document.querySelectorAll('#planet-1 a.moonlink .fut-has-fill')).toHaveLength(0);
  });

  it('keeps columns aligned on planets without a moon', () => {
    draw();
    expect(document.querySelector('#planet-3 .fut-nomoon')).not.toBeNull();
    expect(document.querySelector('#planet-1 .fut-nomoon')).toBeNull();
  });

  it('falls back to the 1x skin when the image fails, then to a plain sphere', () => {
    draw();
    const img = document.querySelector<HTMLImageElement>('#planet-1 img.planetPic')!;
    img.dataset.defaultSrc = 'fallback.png';
    img.dispatchEvent(new Event('error'));
    expect(img.getAttribute('src')).toBe('fallback.png');
    img.dispatchEvent(new Event('error'));
    expect(img.classList.contains('fut-noskin')).toBe(true);
  });

  it('can be redrawn without duplicating anything', () => {
    draw();
    draw();
    expect(document.querySelectorAll('.fut-toolbar')).toHaveLength(1);
    expect(document.querySelectorAll('.fut-nomoon')).toHaveLength(1);
    expect(document.querySelectorAll('#planet-1 .fut-res')).toHaveLength(2); // planet + moon
    expect(document.querySelectorAll('.fut-name')).toHaveLength(2);
  });

  it('toolbar lines show data and open their window', () => {
    const onOpenPlanner = vi.fn();
    const onOpenDashboard = vi.fn();
    renderPlanetMenu({
      doc: document, entries: readPlanetList(document), snapshot: SNAPSHOT, settings: { showTotals: true, summary: 'table' },
      now: 0, locale: 'it', t, onSync: vi.fn(async () => true),
      onOpenDashboard, onOpenPlanner, planCount: 50, planGap: 1.2e9,
    });
    const cells = Array.from(document.querySelectorAll<HTMLButtonElement>('.fut-toolbar .fut-cell'));
    expect(cells.map((c) => c.querySelector('.fut-cell-k')!.textContent)).toEqual(['Produzione', 'Piano']);
    expect(cells[0]!.querySelector('.fut-cell-v')!.textContent).toMatch(/^\+.* MSU\/g$/);
    expect(cells[1]!.querySelector('.fut-cell-v')!.textContent).toBe('−1,2G');
    expect(cells[1]!.title).toContain('mancano 1,2G');
    expect(cells[1]!.title).toContain('50 voci');
    cells[0]!.click();
    cells[1]!.click();
    expect(onOpenDashboard).toHaveBeenCalledTimes(1);
    expect(onOpenPlanner).toHaveBeenCalledTimes(1);
    // Totals: one row per resource plus MSU, no heading row; each figure says what it is.
    expect(document.querySelectorAll('.fut-totals .fut-trow')).toHaveLength(4);
    const first = document.querySelectorAll<HTMLElement>('.fut-totals .fut-trow')[0]!.querySelectorAll<HTMLElement>('.fut-tnum');
    expect([first[0]!.title, first[1]!.title]).toEqual(['In cassa', 'Al giorno']);
  });

  it('the dock under the game menu shows journal and targets and opens them', () => {
    const links = document.createElement('div');
    links.id = 'links';
    document.body.append(links);
    const onOpenJournal = vi.fn();
    const onOpenTargets = vi.fn();
    const marks = loadMarks({
      players: { 1: { flag: 'target', name: 'A', at: 0 }, 2: { flag: 'target', name: 'B', at: 0 }, 3: { flag: 'danger', name: 'C', at: 0 } },
    });
    const none = { msu: 0, res: { metal: 0, crystal: 0, deuterium: 0 } };
    const today = { expedition: { msu: 4e7, res: { metal: 2e7, crystal: 8e6, deuterium: 2e6 } }, raid: none, orion: none, artefacts: 0, count: 25 };
    const yesterday = { expedition: none, raid: none, orion: none, artefacts: 0, count: 0 };
    const o = { doc: document, t, locale: 'it', journal: { today, yesterday, prefs: dockJournal(null) }, marks, onOpenJournal, onOpenTargets };
    renderDock(o);
    renderDock(o);
    expect(document.querySelectorAll(`#${DOCK_ID}`)).toHaveLength(1);
    const dock = links.querySelector(`#${DOCK_ID}`)!;
    // Today's gain with its unit, the resources by name under it (a single source has nothing to split); the count of the lists in the head.
    expect(dock.querySelector('.gain')!.textContent).toBe('+40,0M');
    expect(dock.querySelector('.unit')!.textContent).toBe('MSU');
    expect([...dock.querySelectorAll('.part')].map((s) => s.textContent)).toEqual(['Metallo20,0M', 'Cristallo8,0M', 'Deuterio2,0M']);
    expect(dock.querySelector<HTMLElement>('.jday')!.title).toMatch(/^25 spedizioni[^]*Ieri: —$/);
    expect([...dock.querySelectorAll('.head .n')].map((n) => n.textContent)).toEqual(['3']);
    expect([...dock.querySelectorAll('.flag')].map((f) => f.getAttribute('aria-label'))).toEqual(['Bersaglio: 2', 'Pericolo: 1']);
    dock.querySelector<HTMLButtonElement>('.jday')!.click();
    expect(onOpenJournal).toHaveBeenCalledOnce();
    dock.querySelector<HTMLButtonElement>('.flag')!.click();
    expect(onOpenTargets).toHaveBeenLastCalledWith({ flagTab: 'target' });
    dock.querySelectorAll<HTMLButtonElement>('.head')[0]!.click();
    expect(onOpenTargets).toHaveBeenLastCalledWith();
    links.remove();
  });

  const day = (exp: number, raid = 0, orion = 0, count = 25) => {
    const r = (msu: number) => ({ msu, res: { metal: msu / 2, crystal: msu / 6, deuterium: msu / 12 } });
    return { expedition: r(exp), raid: r(raid), orion: r(orion), artefacts: 0, count };
  };
  const journal = (today: ReturnType<typeof day>, yesterday: ReturnType<typeof day>, prefs: unknown, onOpenJournal = vi.fn()) => {
    renderDock({ doc: document, t, locale: 'it', journal: { today, yesterday, prefs: dockJournal(prefs) }, marks: loadMarks(null), onOpenJournal, onOpenTargets: vi.fn() });
    const card = document.querySelector<HTMLElement>(`#${DOCK_ID} [data-fut-dock="journal"]`)!;
    const text = (sel: string) => [...card.querySelectorAll(sel)].map((x) => x.textContent);
    return { card, gain: text('.gain')[0], parts: text('.part'), lost: card.querySelectorAll('.bar .lost').length, bars: card.querySelectorAll('.bar i').length };
  };
  const ALL = ['expedition', 'raid', 'orion'];

  it('the journal card says one thing about today as the player chose, every figure with its name', () => {
    const links = document.createElement('div');
    links.id = 'links';
    document.body.append(links);
    // Where it came from: the chosen sources; one with nothing in it takes no room, a loss is striped and keeps its minus.
    let c = journal(day(4e7, -2e6), day(1e6), { show: 'sources', sources: ALL });
    expect(c.gain).toBe('+38,0M');
    expect(c.parts).toEqual(['Spedizioni40,0M', 'Raid−2,0M']);
    expect([c.bars, c.lost]).toEqual([2, 1]);
    // A single source: the total is not printed twice, the resources stand in.
    c = journal(day(4e7, -1.2e7), day(1e6), { show: 'sources', sources: ['raid'] });
    expect(c.gain).toBe('−12,0M');
    expect(c.card.querySelector('.gain')!.classList.contains('neg')).toBe(true);
    expect(c.parts).toEqual(['Metallo−6,0M', 'Cristallo−2,0M', 'Deuterio−1,0M']);
    // Beside yesterday: more, less, and from a loss.
    expect(journal(day(4e7), day(1e7), { show: 'yesterday' }).parts).toEqual(['Ieri10,0M', 'In più30,0M']);
    c = journal(day(1e7), day(4e7), { show: 'yesterday' });
    expect(c.parts).toEqual(['Ieri40,0M', 'In meno30,0M']);
    expect(c.lost).toBe(1);
    expect(journal(day(1e7), day(-1e7), { show: 'yesterday' }).parts).toEqual(['Ieri−10,0M', 'In più20,0M']);
    // Nothing yet today: a line saying so, or yesterday where it was asked for.
    c = journal(day(0, 0, 0, 0), day(1e7), { show: 'resources' });
    expect(c.gain).toBe('—');
    expect(c.card.querySelector('.jday')!.textContent).toBe('Ancora niente oggi');
    expect(journal(day(0, 0, 0, 0), day(1e7), { show: 'yesterday' }).parts).toEqual(['Ieri10,0M']);
    links.remove();
  });

  it('whatever the journal card shows, every figure of the day is said on both its keys, which open the journal', () => {
    const links = document.createElement('div');
    links.id = 'links';
    document.body.append(links);
    const open = vi.fn();
    for (const show of ['sources', 'resources', 'yesterday']) {
      const { card } = journal(day(3.6e7, -1.2e7, 2.4e7), day(1.2e7), { show, sources: ALL }, open);
      const keys = [...card.querySelectorAll('button')];
      expect(keys).toHaveLength(2);
      for (const k of keys) {
        for (const part of ['25 spedizioni', 'Spedizioni: +36,0M', 'Raid: −12,0M', 'Orion: +24,0M', 'Metallo: +24,0M', 'Cristallo: +8,0M', 'Deuterio: +4,0M', 'Ieri: +12,0M']) expect(k.title).toContain(part);
        k.click();
      }
      expect(card.querySelector('.parts')!.childElementCount).toBeLessThanOrEqual(3);
    }
    expect(open).toHaveBeenCalledTimes(6);
    links.remove();
  });

  it('all 63 choices made before the card changed keep their sources and take the nearest form', () => {
    const near = { standard: () => 'yesterday', today: (res: string) => (res === 'off' ? 'sources' : 'resources'), sources: () => 'sources' };
    let n = 0;
    for (const view of ['standard', 'today', 'sources'] as const)
      for (const res of ['chips', 'rows', 'off'])
        for (let bits = 1; bits < 8; bits++) {
          const sources = ALL.filter((_, i) => bits & (1 << i));
          expect(dockJournal({ view, sources, res })).toEqual({ show: near[view](res), sources });
          n++;
        }
    expect(n).toBe(63);
  });

  it('the targets go over the planets, under the menu or nowhere; the journal can go too', () => {
    draw(vi.fn());
    const links = document.createElement('div');
    links.id = 'links';
    document.body.append(links);
    const r = { msu: 0, res: { metal: 0, crystal: 0, deuterium: 0 } };
    const none = { expedition: r, raid: r, orion: r, artefacts: 0, count: 0 };
    const onOpenTargets = vi.fn();
    const marks = loadMarks({ players: { 1: { flag: 'target', name: 'A', at: 0 }, 2: { flag: 'danger', name: 'B', at: 0 }, 3: { flag: 'danger', name: 'C', at: 0 } } });
    const show = (targets?: 'top' | 'menu' | 'off', journalOn?: boolean, m = marks) =>
      renderDock({ doc: document, t, locale: 'it', journal: { today: none, yesterday: none, prefs: dockJournal(null) }, marks: m, targets, journalOn, onOpenJournal: vi.fn(), onOpenTargets });
    const line = () => document.querySelector('.fut-toolbar .fut-tgline');
    const cards = () => [...document.querySelectorAll<HTMLElement>(`#${DOCK_ID} .card`)].map((c) => c.dataset.futDock);
    show();
    show();
    expect(document.querySelectorAll('.fut-tgline')).toHaveLength(1);
    expect(cards()).toEqual(['journal']);
    expect([...line()!.querySelectorAll('.flag')].map((f) => f.getAttribute('aria-label'))).toEqual(['Bersaglio: 1', 'Pericolo: 2']);
    line()!.querySelectorAll<HTMLButtonElement>('.flag')[1]!.click();
    expect(onOpenTargets).toHaveBeenLastCalledWith({ flagTab: 'danger' });
    line()!.querySelector<HTMLButtonElement>('.head')!.click();
    expect(onOpenTargets).toHaveBeenLastCalledWith();
    // The toolbar drawn again (a sync, a setting) loses the line: the next call puts it back.
    line()!.remove();
    show();
    expect(line()).not.toBeNull();
    // Nobody marked: the way in stays, with its name.
    show('top', true, loadMarks(null));
    expect(line()!.textContent).toBe('Bersagli');
    show('menu');
    expect(line()).toBeNull();
    expect(cards()).toEqual(['targets', 'journal']);
    show('off');
    expect(line()).toBeNull();
    expect(cards()).toEqual(['journal']);
    show('off', false);
    expect(document.getElementById(DOCK_ID)).toBeNull();
    // No toolbar on the page: under the menu, so the lists are never lost.
    document.querySelector('.fut-toolbar')!.remove();
    show('top', false);
    expect(cards()).toEqual(['targets']);
    links.remove();
  });

  it('a preview of the journal card uses the day, or an example with nothing to split, and has nothing to press', () => {
    const at = (today: ReturnType<typeof day>, sources: string[], show: 'sources' | 'resources') =>
      journalPreview({ doc: document, t, locale: 'it', journal: { today, yesterday: day(1e6), prefs: dockJournal({ sources }) } }, show);
    const own = at(day(4e7, 2e7), ALL, 'sources');
    expect(own.querySelector('.gain')!.textContent).toBe('+60,0M');
    expect(own.querySelector('button')).toBeNull();
    expect(own.getAttribute('aria-hidden')).toBe('true');
    expect(at(day(0, 0, 0, 0), ALL, 'resources').querySelectorAll('.part')).toHaveLength(3);
    expect(at(day(4e7), ['expedition'], 'sources').querySelectorAll('.part')).toHaveLength(3);
  });

  it('a stored dock choice that makes no sense falls back to the default', () => {
    expect(dockJournal(null)).toEqual({ show: 'sources', sources: ['expedition'] });
    expect(dockJournal({ show: 'x', sources: [], view: 'y' })).toEqual({ show: 'sources', sources: ['expedition'] });
    expect(dockJournal({ show: 'resources', sources: ['orion', 'nope', 'expedition'], view: 'standard' })).toEqual({ show: 'resources', sources: ['expedition', 'orion'] });
    expect(dockJournal({ sources: 'raid' })).toEqual({ show: 'sources', sources: ['expedition'] });
  });

  it('sync runs only from the button click', () => {
    const onSync = vi.fn(async () => true);
    draw(vi.fn(), onSync);
    expect(onSync).not.toHaveBeenCalled();
    document.querySelector<HTMLButtonElement>('.fut-toolbar .fut-tool-sync')!.click();
    expect(onSync).toHaveBeenCalledTimes(1);
  });

  it('shows the planets held out of those allowed, and how many are still free', () => {
    const line = (text: string) => {
      document.body.innerHTML = PLANET_LIST_HTML;
      document.getElementById('countColonies')?.remove();
      if (text) document.getElementById('planetList')!.insertAdjacentHTML('beforebegin', `<div id="countColonies"><p class="textCenter"><span>${text}</span></p></div>`);
      draw();
      return document.querySelector('.fut-toolbar .fut-colonies')?.textContent ?? null;
    };
    expect(line('3/7</span> Pianeti<span>')).toBe('Pianeti3/74 da colonizzare');
    // Full, or over the limit: nothing to colonise.
    expect(line('16/16</span> Planets<span>')).toBe('Planets16/16');
    expect(line('9/8</span> Planets<span>')).toBe('Planets9/8');
    // A counter written another way is shown as the game wrote it; none at all, no line.
    expect(line('nove pianeti')).toBe('nove pianeti');
    expect(line('')).toBeNull();
  });

  it('the gear opens the settings window with the colony count', () => {
    const onOpenSettings = vi.fn();
    draw(onOpenSettings);
    document.querySelector<HTMLButtonElement>('.fut-tool-settings')!.click();
    expect(onOpenSettings).toHaveBeenCalledWith({ colonies: expect.any(String) });
  });
});

describe('width and banner', () => {
  it('widens the column and shifts the banner on every window, a narrow one too', () => {
    document.body.innerHTML = `<div id="planetbarcomponent">${PLANET_LIST_HTML}</div><div id="bannerskyscrapercomponent"></div>`;
    // A banner on screen that the shift pushes past the edge: it stays whole, reached by scrolling.
    const banner = document.getElementById('bannerskyscrapercomponent')!;
    banner.getBoundingClientRect = () => ({ left: 1000, right: 1160, width: 160 }) as DOMRect;
    Object.defineProperty(document.documentElement, 'clientWidth', { configurable: true, value: 1080 });
    draw();
    expect(document.getElementById('planetbarcomponent')?.classList.contains('fut-wide')).toBe(true);
    expect(document.body.classList.contains('fut-banner-shift')).toBe(true);
    expect(document.getElementById('planetList')?.classList.contains('fut-menu')).toBe(true);
    expect(document.querySelectorAll('.fut-row').length).toBeGreaterThan(0);
    expect(document.querySelectorAll('.fut-toolbar')).toHaveLength(1);
    delete (document.documentElement as { clientWidth?: number }).clientWidth;
  });

  it('keeps the wide menu on a wide window, without a banner and over a redraw, without doubling it', () => {
    document.body.innerHTML = `<div id="planetbarcomponent">${PLANET_LIST_HTML}</div><div id="bannerskyscrapercomponent"></div>`;
    const banner = document.getElementById('bannerskyscrapercomponent')!;
    banner.getBoundingClientRect = () => ({ left: 600, right: 760, width: 160 }) as DOMRect;
    Object.defineProperty(document.documentElement, 'clientWidth', { configurable: true, value: 1920 });
    draw();
    expect(document.getElementById('planetbarcomponent')?.classList.contains('fut-wide')).toBe(true);
    expect(document.body.classList.contains('fut-banner-shift')).toBe(true);
    const rows = document.querySelectorAll('.fut-row').length;
    expect(rows).toBeGreaterThan(0);
    // The game drew no banner: the menu is wide all the same.
    banner.remove();
    draw();
    expect(document.getElementById('planetList')?.classList.contains('fut-menu')).toBe(true);
    // A redraw puts each row and the toolbar back once.
    expect(document.querySelectorAll('.fut-row')).toHaveLength(rows);
    expect(document.querySelectorAll('.fut-toolbar')).toHaveLength(1);
    expect(document.querySelectorAll('.fut-current').length).toBeLessThanOrEqual(1);
    delete (document.documentElement as { clientWidth?: number }).clientWidth;
  });
});

describe('data age badge', () => {
  it('counts minutes up to 60, with OGLight colour steps', () => {
    expect(dataAge(0, 5 * 60_000)).toEqual({ text: '5', cls: 'fut-age-fresh' });
    expect(dataAge(0, 20 * 60_000)).toEqual({ text: '20', cls: 'fut-age-warm' });
    expect(dataAge(0, 45 * 60_000)).toEqual({ text: '45', cls: 'fut-age-old' });
    expect(dataAge(0, 3 * 3_600_000)).toEqual({ text: '60', cls: 'fut-age-old' });
    expect(dataAge(0, 2 * 86_400_000)).toEqual({ text: '60', cls: 'fut-age-old' });
  });
});

describe('when the game reloads the planet bar', () => {
  it('draws the menu again, once', async () => {
    const { watchPlanetBar } = await import('../src/modules/planet-menu');
    document.body.innerHTML = `<div id="planetbarcomponent">${PLANET_LIST_HTML}</div>`;
    const redraw = vi.fn(() => draw());
    redraw();
    watchPlanetBar(document, redraw);
    expect(document.querySelector('.fut-toolbar')).not.toBeNull();
    // What reloadComponent('planetbar') does: the bar's content replaced with the game's own.
    document.getElementById('planetbarcomponent')!.innerHTML = PLANET_LIST_HTML;
    await new Promise((r) => setTimeout(r, 10));
    expect(redraw).toHaveBeenCalledTimes(2);
    expect(document.querySelectorAll('.fut-toolbar')).toHaveLength(1);
  });
});

describe('the game card on planets, switched off', () => {
  it('stays off on a fresh page even when the game builds its card only after the menu (first hover)', () => {
    document.body.innerHTML = PLANET_LIST_HTML;
    renderPlanetMenu({ doc: document, entries: readPlanetList(document), snapshot: SNAPSHOT, settings: { showTotals: true, card: 'off' }, now: 0, locale: 'it', t, onSync: vi.fn(async () => true) });
    const link = document.querySelector<HTMLElement>('#planet-1 a.planetlink')!;
    const tip = { enable: vi.fn(), disable: vi.fn(), hide: vi.fn() };
    (link as HTMLElement & { _tippy?: typeof tip })._tippy = tip;
    link.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
    expect(tip.disable).toHaveBeenCalled();
    expect(tip.enable).not.toHaveBeenCalled();
  });
});

describe('fleet on hover', () => {
  it('no veil on a planet without ships, even when its moon has some (the moon shows its own)', () => {
    document.body.innerHTML = PLANET_LIST_HTML;
    const snapshot = { ...SNAPSHOT, bodies: SNAPSHOT.bodies.map((b) => ({ ...b, levels: (b.type === 'moon' ? { 202: 100 } : {}) as Record<string, number> })) };
    renderPlanetMenu({ doc: document, entries: readPlanetList(document), snapshot, settings: { showTotals: true, showFleet: true }, now: 0, locale: 'it', t, onSync: vi.fn(async () => true) });
    expect(document.querySelector('#planet-1 a.planetlink .fut-fleet-peek')).toBeNull();
    expect(document.querySelectorAll('#planet-1 a.moonlink .fut-fleet-peek')).toHaveLength(1);
  });
});

describe('the moon fleet, away from the pointer', () => {
  it('lives in the moon tile with the moon mark, drawn over the planet; nothing of the moon inside the planet link', () => {
    document.body.innerHTML = PLANET_LIST_HTML;
    const snapshot = { ...SNAPSHOT, bodies: SNAPSHOT.bodies.map((b) => ({ ...b, levels: (b.type === 'moon' ? { 202: 100 } : { 203: 10 }) as Record<string, number> })) };
    renderPlanetMenu({ doc: document, entries: readPlanetList(document), snapshot, settings: { showTotals: true, showFleet: true }, now: 0, locale: 'it', t, onSync: vi.fn(async () => true) });
    const moon = document.querySelector<HTMLElement>('#planet-1 a.moonlink')!;
    const peek = moon.querySelector<HTMLElement>('.fut-fleet-peek.fut-peek-moon')!;
    expect(peek.querySelector('.fut-peek-moonmark svg')).not.toBeNull();
    expect(document.querySelector('#planet-1 a.planetlink .fut-peek-moon')).toBeNull();
    expect(document.querySelectorAll('#planet-1 a.planetlink > .fut-peek-planet')).toHaveLength(1);
    // Sized to the planet when the moon is hovered or focused.
    Object.defineProperty(document.querySelector('#planet-1 a.planetlink')!, 'offsetWidth', { value: 148 });
    moon.dispatchEvent(new MouseEvent('mouseenter'));
    expect(peek.style.getPropertyValue('--fut-peek-w')).toBe('148px');
  });
});

describe('fleets in flight on the planet menu', () => {
  it('lights up a planet or moon an enemy lands on, and lists own fleets per row with their way and count', () => {
    const entries = readPlanetList(document);
    const e = entries.find((x) => x.moonId)!;
    const events = new Map([
      [`${e.coords}|m`, { attack: 5_000, spy: null, own: [] }],
      [`${e.coords}|p`, { attack: null, spy: 4_000, own: [
        { mission: 15, way: 'out' as const, count: 2, first: 3_000 },
        { mission: 3, way: 'back' as const, count: 1, first: 6_000 },
      ] }],
    ]);
    renderPlanetMenu({ doc: document, entries, snapshot: SNAPSHOT, settings: { showTotals: true }, now: 0, locale: 'it', t, onSync: vi.fn(async () => true), events });
    expect(e.moonLink!.classList.contains('fut-attack')).toBe(true);
    expect(e.planetLink!.classList.contains('fut-spy')).toBe(true);
    // Only the red: no symbol drawn on the skin; the time stays for screen readers.
    expect(e.planetLink!.querySelector('.fut-threat')!.textContent).toMatch(/^Spionaggio in arrivo alle /);
    expect(e.planetLink!.querySelector('.fut-threat svg')).toBeNull();
    const chips = [...e.element.querySelectorAll('.fut-flights .fut-fl')];
    expect(chips.map((c) => `${(c as HTMLElement).dataset.way}${c.textContent}`)).toEqual(['out2', 'back']);
    // Expedition in its colour (blue); transport and deploy in the game's own greens.
    expect((chips[0] as HTMLElement).style.getPropertyValue('--tone').toUpperCase()).toBe('#4AA3FF');
    // A tap on the fleets line shows the details (a tooltip never shows on a touch screen) instead of opening the planet.
    const tap = new MouseEvent('click', { bubbles: true, cancelable: true });
    e.element.querySelector('.fut-flights')!.dispatchEvent(tap);
    expect(tap.defaultPrevented).toBe(true);
    expect([...document.querySelectorAll('#fut-plan-tip li')].length).toBe(2);
    // Gone once nothing is landing: the next drawing clears the red.
    renderPlanetMenu({ doc: document, entries, snapshot: SNAPSHOT, settings: { showTotals: true }, now: 0, locale: 'it', t, onSync: vi.fn(async () => true), events: new Map() });
    expect(e.moonLink!.classList.contains('fut-attack')).toBe(false);
    expect(e.planetLink!.querySelector('.fut-threat')).toBeNull();
    expect(e.element.querySelector('.fut-flights')).toBeNull();
  });

  it('too many missions for the row: the chips draw closer, then the last ones give way to «+N»', () => {
    const entries = readPlanetList(document);
    const e = entries.find((x) => x.moonId)!;
    const own = (way: 'out' | 'in' | 'back', mission: number, count: number) => ({ mission, way, count, first: 1_000 });
    const events = new Map([
      [`${e.coords}|p`, { attack: null, spy: null, own: [own('out', 15, 2), own('out', 4, 1), own('in', 3, 1), own('back', 15, 3)] }],
      [`${e.coords}|m`, { attack: null, spy: null, own: [own('back', 4, 4)] }],
    ]);
    // No layout in jsdom: the line is 80px wide, each chip shown 20px (plus 10px for the gaps until they close up).
    const shown = (n: Element) => [...n.querySelectorAll('.fut-fl, .fut-fl-moon')].filter((c) => !(c as HTMLElement).hidden).length;
    const scroll = vi.spyOn(HTMLElement.prototype, 'scrollWidth', 'get').mockImplementation(function (this: HTMLElement) {
      return this.classList.contains('fut-flights') ? shown(this) * 20 + (this.classList.contains('fut-fl-tight') ? 0 : 10) : 0;
    });
    const client = vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(function (this: HTMLElement) {
      return this.classList.contains('fut-flights') ? 80 : 0;
    });
    renderPlanetMenu({ doc: document, entries, snapshot: SNAPSHOT, settings: { showTotals: true }, now: 0, locale: 'it', t, onSync: vi.fn(async () => true), events });
    scroll.mockRestore();
    client.mockRestore();
    const line = e.element.querySelector<HTMLElement>('.fut-flights')!;
    expect(line.classList.contains('fut-fl-tight')).toBe(true);
    const visible = [...line.querySelectorAll<HTMLElement>('.fut-fl')].filter((c) => !c.hidden);
    // Three planet chips and the «+N»: the last planet chip (3 back) and the moon's (4, with its mark) are left out.
    expect(visible.map((c) => c.textContent)).toEqual(['2', '', '', '+7']);
    expect(line.querySelector<HTMLElement>('.fut-fl-moon')!.hidden).toBe(true);
    // The tooltip still lists every fleet.
    expect(line.title.split('\n')).toHaveLength(6);
  });
});

describe('what the menu grid found (scripts/bench.mjs menu)', () => {
  const H = 3_600_000;
  const render = (o: Partial<Parameters<typeof renderPlanetMenu>[0]> = {}) =>
    renderPlanetMenu({ doc: document, entries: readPlanetList(document), snapshot: SNAPSHOT, settings: { showTotals: true }, now: 0, locale: 'it', t, onSync: vi.fn(async () => true), ...o });

  it('an account that burns more than it makes reads «−», never «+-», and its stock goes down to zero', () => {
    const [first, ...rest] = SNAPSHOT.bodies;
    const burning = { ...first!, production: { metal: 0, crystal: 0, deuterium: -1_000_000 }, resources: { metal: 0, crystal: 0, deuterium: 1_500_000 } };
    render({ snapshot: { ...SNAPSHOT, bodies: [burning, ...rest] }, settings: { showTotals: true, summary: 'table' } });
    expect(document.querySelector('.fut-toolbar .fut-cell-v')!.textContent).toBe('−72,0M MSU/g');
    expect(document.getElementById('planetbarcomponent')?.textContent ?? document.body.textContent).not.toContain('+-');
    expect(document.querySelectorAll('.fut-totals .fut-d .fut-tnum')[1]!.textContent).toBe('−24,0M');
    for (const cap of [0, 9_000_000]) {
      const body = { ...burning, storage: { metal: 0, crystal: 0, deuterium: cap } };
      expect(estimateResources(body, H).deuterium).toBe(500_000);
      expect(estimateResources(body, 5 * H).deuterium).toBe(0);
    }
  });

  it('a second click on the fleets in flight closes their details; a relocation shows its own', async () => {
    const e = readPlanetList(document).find((x) => x.moonId)!;
    render({
      events: new Map([[`${e.coords}|p`, { attack: null, spy: null, own: [{ mission: 15, way: 'out' as const, count: 2, first: H }] }]]),
      moves: { [String(e.planetId)]: { to: '1:2:3', end: 5 * H, problem: null } } as never,
    });
    const tip = () => document.getElementById('fut-plan-tip');
    const click = (sel: string) => {
      const event = new MouseEvent('click', { bubbles: true, cancelable: true });
      e.element.querySelector(sel)!.dispatchEvent(event);
      return event.defaultPrevented;
    };
    expect(click('.fut-flights')).toBe(true);
    expect(tip()).not.toBeNull();
    await new Promise((r) => setTimeout(r, 5));
    click('.fut-flights');
    expect(tip()).toBeNull();
    // The planet stays closed: the click was for the relocation's details.
    expect(click('.fut-move')).toBe(true);
    expect(tip()!.textContent).toContain('1:2:3');
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(tip()).toBeNull();
  });

  it('a finger on a planet does not open the card: only the mouse at rest and the keyboard do', () => {
    render();
    const link = document.querySelector<HTMLAnchorElement>('#planet-1 a.planetlink')!;
    const matches = link.matches.bind(link);
    let keyboard = false;
    link.matches = (sel: string) => (sel === ':focus-visible' ? keyboard : matches(sel));
    link.dispatchEvent(new FocusEvent('focusin', { bubbles: true }));
    expect(document.getElementById('fut-planet-card')).toBeNull();
    keyboard = true;
    link.dispatchEvent(new FocusEvent('focusin', { bubbles: true }));
    expect(document.getElementById('fut-planet-card')).not.toBeNull();
  });

  it('on a crowded third line the fleet\'s worth gives way, and the details still say it', () => {
    const e = readPlanetList(document).find((x) => x.moonId)!;
    const wide = vi.spyOn(HTMLElement.prototype, 'scrollWidth', 'get').mockImplementation(function (this: HTMLElement) {
      return this.classList.contains('fut-line3') && this.querySelector('.fut-fleet:not([hidden])') ? 200 : 0;
    });
    render({
      snapshot: { ...SNAPSHOT, bodies: SNAPSHOT.bodies.map((b) => ({ ...b, levels: { 203: 10 } })) }, settings: { showTotals: true, showFleet: true },
      events: new Map([[`${e.coords}|p`, { attack: null, spy: null, own: [{ mission: 15, way: 'out' as const, count: 2, first: H }] }]]),
    });
    wide.mockRestore();
    expect(e.element.querySelector<HTMLElement>('.fut-line3 > .fut-fleet')!.hidden).toBe(true);
    expect(e.element.querySelector<HTMLElement>('.fut-fl')!.hidden).toBe(false);
    e.element.querySelector('.fut-flights')!.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
    expect(document.getElementById('fut-plan-tip')!.textContent).toMatch(/Flotta: \d.* · Luna \d/);
  });
});

describe('the account summary and the size of the menu', () => {
  const flying = { metal: 1_000_000, crystal: 0, deuterium: 0 };
  const render = (settings: Partial<MenuSettings>) =>
    renderPlanetMenu({ doc: document, entries: readPlanetList(document), snapshot: { ...SNAPSHOT, bodies: SNAPSHOT.bodies.map((b) => ({ ...b, levels: { 203: 10 } })) }, flying, settings: { showTotals: true, showFleet: true, ...settings }, now: 0, locale: 'it', t, onSync: vi.fn(async () => true) });
  const box = () => document.querySelector<HTMLElement>('.fut-totals')!;

  it('every form says the same: stock, daily production, total, in flight, fleet', () => {
    for (const totalView of ['msu', 'sum'] as const) {
      for (const summary of ['bar', 'deeds', 'ribbon', 'table'] as const) {
        render({ summary, totalView });
        expect(document.querySelectorAll('.fut-totals')).toHaveLength(1);
        // Read as a screen reader or a pointer would: the figures on show and what they say of themselves.
        const said = box().textContent + [...box().querySelectorAll('[aria-label]')].map((e) => e.getAttribute('aria-label')).join(' ');
        const total = totalView === 'sum' ? '671M' : '1,3G';
        for (const figure of ['332M', '38,1M', '301M', '+240', '+120', '+24', total, '1,0M']) expect(said, `${summary} ${totalView} ${figure}`).toContain(figure);
        expect(box().querySelector('.fut-fleetrow')!.textContent).toMatch(/\d/);
      }
    }
  });

  it('the bar is split by what each resource counts for; the tiles say how full the storages are', () => {
    render({ summary: 'bar', totalView: 'sum' });
    const parts = [...box().querySelectorAll<HTMLElement>('.fut-sum-split span')].map((e) => Number(e.style.flexGrow));
    expect(parts[0]!).toBeCloseTo(331.9 / 670.9, 2);
    expect(parts.reduce((a, b) => a + b)).toBeCloseTo(1, 2);
    render({ summary: 'deeds' });
    expect(box().querySelector('.fut-sum-deed.fut-m')!.getAttribute('aria-label')).toContain('magazzini pieni al 96%');
    // No capacity known: nothing claimed.
    expect(box().querySelector('.fut-sum-deed.fut-c')!.getAttribute('aria-label')).not.toContain('magazzini');
  });

  it('a click turns the ribbon to the daily figures, and a redraw keeps it so', () => {
    render({ summary: 'ribbon' });
    const turn = () => box().querySelector<HTMLButtonElement>('.fut-sum-turn')!;
    expect(turn().textContent).toBe('332M38,1M301M');
    turn().click();
    expect(turn().textContent).toBe('+240+120+24');
    render({ summary: 'ribbon', showAge: false });
    expect(turn().getAttribute('aria-pressed')).toBe('true');
    turn().click();
    expect(turn().textContent).toBe('332M38,1M301M');
  });

  it('goes over the planets, the plan column goes away, the contrast and the size come and go', () => {
    render({ totalsTop: true, showPlan: false, contrast: true, size: 'huge' });
    const bar = document.getElementById('planetbarcomponent');
    expect(box().nextElementSibling?.id).toBe('planetList');
    expect(document.querySelector('.fut-plancol')).toBeNull();
    expect(document.body.style.getPropertyValue('--fut-zoom')).toBe('1.2');
    if (bar) expect(bar.classList.contains('fut-contrast')).toBe(true);
    render({});
    expect(box().previousElementSibling?.id).toBe('planetList');
    expect(document.querySelectorAll('.fut-plancol')).toHaveLength(2);
    expect(document.body.style.getPropertyValue('--fut-zoom')).toBe('');
  });

  it('keeps the choices, and reads what makes no sense as the default', () => {
    const store = new Store(new MemoryStore(), 'x');
    expect(loadMenuSettings(store)).toMatchObject({ summary: 'bar', size: 'normal', totalsTop: false, showPlan: true, contrast: false });
    saveMenuSettings(store, { showTotals: true, summary: 'ribbon', size: 'large', totalsTop: true, showPlan: false, contrast: true });
    expect(loadMenuSettings(store)).toMatchObject({ summary: 'ribbon', size: 'large', totalsTop: true, showPlan: false, contrast: true });
    store.set('planetMenu.summary', 'pie');
    store.set('planetMenu.size', 'toString');
    expect(loadMenuSettings(store)).toMatchObject({ summary: 'bar', size: 'normal' });
  });
});
