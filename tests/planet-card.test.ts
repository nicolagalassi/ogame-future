import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readGameCard, readPlanetList } from '../src/data/planet-list';
import { renderPlanetMenu } from '../src/modules/planet-menu';
import { CARD_ID } from '../src/modules/planet-menu/card';
import { loadMenuSettings, saveMenuSettings, type MenuSettings } from '../src/modules/planet-menu/prefs';
import { MemoryStore, Store } from '../src/core/storage';
import { translator } from '../src/core/i18n';
import { techName } from '../src/data/tech-names';
import { body, PLANET_LIST_HTML } from './fixtures';
import type { AccountSnapshot } from '../src/data/account-info';

const t = translator('it');
const page = (component: string, cp: number, extra = '') => `${location.origin}/game/index.php?page=ingame&amp;component=${component}&amp;cp=${cp}${extra}`;
/** The game's card, as the game writes it in the link's title (sanitized copy of a real one). */
const PLANET_TITLE = `<b>Yolen [5:185:2]</b><br/>Forma di vita: Mecha
<br/>15.984km (258/380)<br/>da 14°C a 54°C<br/><a href="${page('overview', 1)}">Riepilogo</a><br/><a href="${page('supplies', 1)}">Risorse</a><br/><a href="${page('lfbuildings', 1)}">Forma di vita</a><br/><a href="${page('facilities', 1)}">Strutture</a><br/><a href="https://elsewhere.example/?component=overview">Fuori</a><br/><img src="x" onerror="window.__hit=1">`;
const MOON_TITLE = `<b>Luna [5:185:2]</b><br/>8.366km (34/40)<br/><a href="${page('overview', 2)}">Riepilogo</a><br/><a href="${page('facilities', 2, '&amp;opengate=1')}">Portale iperspaziale</a><br/><a href="${page('facilities', 2)}">Strutture</a>`;

const SNAP: AccountSnapshot = {
  fetchedAt: 0,
  researches: {},
  bodies: [
    body({ id: 1, type: 'planet', species: 3, levels: { 1: 46, 2: 38, 3: 40, 4: 35, 14: 10, 21: 12, 31: 0 } }),
    body({ id: 2, type: 'moon', levels: { 41: 8, 43: 1 } }),
  ],
};

const draw = (settings: MenuSettings = { showTotals: true }, over: Partial<Parameters<typeof renderPlanetMenu>[0]> = {}) =>
  renderPlanetMenu({
    doc: document, entries: readPlanetList(document), snapshot: SNAP, settings, now: Date.now(), locale: 'it', t,
    techName: (id) => techName(id, 'it', {}, t), onSync: vi.fn(async () => true), ...over,
  });
const planet = () => document.querySelector<HTMLAnchorElement>('#planet-1 a.planetlink')!;
const moon = () => document.querySelector<HTMLAnchorElement>('#planet-1 a.moonlink')!;
const card = () => document.getElementById(CARD_ID);
const hover = (link: HTMLElement) => link.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
const leave = (link: HTMLElement) => link.dispatchEvent(new MouseEvent('mouseout', { bubbles: true, relatedTarget: document.body }));

beforeEach(() => {
  vi.useFakeTimers();
  document.head.innerHTML = '';
  document.body.innerHTML = PLANET_LIST_HTML;
  planet().setAttribute('title', PLANET_TITLE);
  moon().setAttribute('title', MOON_TITLE);
  moon().querySelector('img')!.setAttribute('alt', 'Luna');
});
afterEach(() => {
  document.getElementById(CARD_ID)?.remove();
  vi.useRealTimers();
});

describe('the game card, read', () => {
  it('keeps its lines and only the game’s own links, as written; nothing of it is run or inserted', () => {
    const game = readGameCard(planet())!;
    expect(game.facts).toEqual(['Forma di vita: Mecha', '15.984km (258/380)', 'da 14°C a 54°C']);
    expect(game.links.map((l) => [l.text, l.page])).toEqual([['Riepilogo', 'overview'], ['Risorse', 'supplies'], ['Forma di vita', 'lfbuildings'], ['Strutture', 'facilities']]);
    expect(game.links[1]!.href).toBe(`${location.origin}/game/index.php?page=ingame&component=supplies&cp=1`);
    expect((window as unknown as { __hit?: number }).__hit).toBeUndefined();
    // The moon's gate link is told apart from its facilities link.
    expect(readGameCard(moon())!.links.map((l) => l.page)).toEqual(['overview', 'jumpgate', 'facilities']);
  });

  it('reads the tooltip’s own content once the game has moved it there, and nothing when there is no card', () => {
    const link = planet();
    link.removeAttribute('title');
    (link as HTMLElement & { _tippy?: unknown })._tippy = { props: { content: PLANET_TITLE } };
    expect(readGameCard(link)!.links).toHaveLength(4);
    link.removeAttribute('title');
    (link as HTMLElement & { _tippy?: unknown })._tippy = undefined;
    expect(readGameCard(link)).toBeNull();
    expect(readGameCard(null)).toBeNull();
  });
});

describe('Future’s card on the planet list', () => {
  it('opens after a short rest on the planet, in place of the game’s card, with what the planet holds', () => {
    const tip = { enable: vi.fn(), disable: vi.fn(), hide: vi.fn() };
    (planet() as HTMLElement & { _tippy?: typeof tip })._tippy = tip;
    draw();
    expect(tip.disable).toHaveBeenCalled();
    hover(planet());
    expect(card()).toBeNull();
    vi.advanceTimersByTime(200);
    const c = card()!;
    expect(c.querySelector('.fut-pc-who b')!.textContent).toBe('Yolen');
    // Mines: the three levels in their colours; energy and facilities by name, only what is built.
    expect(Array.from(c.querySelectorAll('.fut-pc-mines span'), (s) => s.textContent)).toEqual(['46', '38', '40']);
    const names = Array.from(c.querySelectorAll('.fut-pc-lv .n'), (n) => n.textContent);
    expect(names).toContain('Fabbrica dei robot');
    expect(names).not.toContain('Laboratorio di ricerca');
    // Section titles are the game's own links to those pages; the lifeform line opens the lifeform page.
    expect(c.querySelector<HTMLAnchorElement>('a.fut-pc-h')!.textContent).toBe('Risorse');
    expect(c.querySelector<HTMLAnchorElement>('a.fut-pc-lf')!.getAttribute('href')).toContain('component=lfbuildings');
    // Every game link, none from elsewhere.
    expect(Array.from(c.querySelectorAll('.fut-pc-links a'), (a) => a.textContent)).toEqual(['Riepilogo', 'Risorse', 'Forma di vita', 'Strutture']);
  });

  it('lists what is under way: enemies landing first, own fleets, and the moon’s gate recharging', () => {
    const now = Date.now();
    const events = new Map([['5:185:2|p', { attack: now + 60_000, spy: null, own: [{ mission: 3, way: 'out' as const, count: 2, first: now + 120_000 }] }]]);
    draw({ showTotals: true }, { events, gates: { 2: now + 90_000 } });
    hover(planet());
    vi.advanceTimersByTime(200);
    const lines = Array.from(card()!.querySelectorAll('.fut-pc-act li'));
    expect(lines[0]!.className).toBe('fut-pc-bad');
    expect(lines[0]!.textContent).toMatch(/^Attacco in arrivo/);
    expect(lines.some((l) => /in andata/.test(l.textContent!))).toBe(true);
    expect(lines.at(-1)!.textContent).toMatch(/Portale della luna.*· 1:30$/);
  });

  it('stays open on the way to its links, closes when the pointer leaves both, and follows from planet to moon', () => {
    draw();
    hover(planet());
    vi.advanceTimersByTime(200);
    leave(planet());
    card()!.dispatchEvent(new MouseEvent('mouseenter'));
    vi.advanceTimersByTime(500);
    expect(card()).not.toBeNull();
    card()!.dispatchEvent(new MouseEvent('mouseleave'));
    vi.advanceTimersByTime(300);
    expect(card()).toBeNull();
    hover(planet());
    vi.advanceTimersByTime(200);
    hover(moon());
    // Already open: the moon's card at once, with its gate link and its own facilities.
    const c = card()!;
    expect(c.classList.contains('fut-pcard-moon')).toBe(true);
    expect(c.querySelector('.fut-pc-mines')).toBeNull();
    expect(Array.from(c.querySelectorAll('.fut-pc-lv .n'), (n) => n.textContent)).toEqual(['Base lunare', 'Portale iperspaziale']);
  });

  it('sits left of the whole row, so the moon stays in sight', () => {
    draw();
    const row = document.getElementById('planet-1')!;
    row.getBoundingClientRect = () => ({ left: 900, top: 100, right: 1125, bottom: 140, width: 225, height: 40, x: 900, y: 100, toJSON: () => ({}) });
    hover(planet());
    vi.advanceTimersByTime(200);
    const c = card()!;
    expect(parseFloat(c.style.left) + c.offsetWidth).toBeLessThanOrEqual(900);
  });

  it('opens on keyboard focus and closes with Escape', () => {
    draw();
    planet().dispatchEvent(new FocusEvent('focusin', { bubbles: true }));
    expect(card()).not.toBeNull();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(card()).toBeNull();
  });

  it('shows only the parts the player kept', () => {
    draw({ showTotals: true, cardParts: ['links'] });
    hover(planet());
    vi.advanceTimersByTime(200);
    expect(card()!.querySelector('.fut-pc-sec')).toBeNull();
    expect(card()!.querySelector('.fut-pc-lf')).toBeNull();
    expect(card()!.querySelectorAll('.fut-pc-links a')).toHaveLength(4);
  });

  it('with the game’s card chosen, the game’s card stays and Future draws none', () => {
    const tip = { enable: vi.fn(), disable: vi.fn(), hide: vi.fn() };
    (planet() as HTMLElement & { _tippy?: typeof tip })._tippy = tip;
    draw({ showTotals: true, card: 'game' });
    expect(tip.enable).toHaveBeenCalled();
    expect(tip.disable).not.toHaveBeenCalled();
    hover(planet());
    vi.advanceTimersByTime(200);
    expect(card()).toBeNull();
  });
});

describe('planet menu extras, each with its switch', () => {
  it('age, storage fill, construction dots and the gate go when switched off', () => {
    const now = Date.now();
    document.body.insertAdjacentHTML('afterbegin', '');
    const snapshot: AccountSnapshot = { ...SNAP, bodies: [body({ id: 1, type: 'planet', resources: { metal: 10, crystal: 0, deuterium: 0 }, storage: { metal: 100, crystal: 100, deuterium: 100 } }), body({ id: 2, type: 'moon' })] };
    const gates = { 2: now + 60_000 };
    const queues = { at: now, bodies: { 1: [{ kind: 'building' as const, name: 'Miniera', level: 2, end: now + 60_000 }] } };
    draw({ showTotals: true }, { snapshot, gates, queues, visits: { 1: now } });
    expect(document.querySelector('.fut-age')).not.toBeNull();
    expect(document.querySelector('.fut-has-fill')).not.toBeNull();
    expect(document.querySelector('.fut-queue')).not.toBeNull();
    expect(document.querySelector('.fut-gate-wait')).not.toBeNull();
    draw({ showTotals: true, showAge: false, showStorage: false, showQueues: false, showGate: false }, { snapshot, gates, queues, visits: { 1: now } });
    expect(document.querySelector('.fut-age')).toBeNull();
    expect(document.querySelector('.fut-has-fill')).toBeNull();
    expect(document.querySelector('.fut-queue')).toBeNull();
    expect(document.querySelector('.fut-gate-wait, .fut-gate')).toBeNull();
  });
});

describe('planet menu settings, stored', () => {
  it('defaults to Future’s card with every part; the old «game card off» switch stays off', () => {
    const fresh = loadMenuSettings(new Store(new MemoryStore(), 'x'));
    expect(fresh).toMatchObject({ card: 'future', showAge: true, showFleet: false, cardParts: ['activity', 'mines', 'facilities', 'lifeform', 'links'] });
    const old = new Store(new MemoryStore(), 'x');
    old.set('planetMenu.gameTips', false);
    expect(loadMenuSettings(old).card).toBe('off');
  });

  it('saves every choice under the keys it is read from', () => {
    const store = new Store(new MemoryStore(), 'x');
    saveMenuSettings(store, { showTotals: false, showAge: false, card: 'game', cardParts: ['mines'], totalView: 'sum' });
    expect(loadMenuSettings(store)).toMatchObject({ showTotals: false, showAge: false, showStorage: true, card: 'game', cardParts: ['mines'], totalView: 'sum' });
    expect(store.get('planetMenu.age', true)).toBe(false);
  });
});
