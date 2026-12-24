/**
 * The planet menu on made-up accounts, inside a recorded game page (scripts/bench.mjs menu). Never part of Future.
 * Drawn straight by the module, so every switch and every size takes milliseconds instead of a page load.
 */
import { translator, type Lang } from '../src/core/i18n';
import type { OwnBody } from '../src/data/account-info';
import { readPlanetList } from '../src/data/planet-list';
import { renderPlanetMenu } from '../src/modules/planet-menu';
import { MENU_FLAGS, type MenuFlag, type MenuSettings } from '../src/modules/planet-menu/prefs';

export interface Scene {
  lang: Lang;
  /** How many planets; `moons`: on all, on none, every other one. */
  n: number;
  moons: 'all' | 'none' | 'half';
  /** 0, everyday figures, or the widest the menu can print. */
  figures: 'zero' | 'usual' | 'wide';
  settings: MenuSettings;
}

const FIGURES = { zero: [0, 0, 0], usual: [18_800_000, 5_800_000, 2_900_000], wide: [888_800_000_000, 88_880_000_000, 8_888_000_000] } as const;
const H = 3_600_000;
let row: HTMLElement | null = null;
/** What the last click, key or tap did: a page the game would open, or a window of Future. */
export const did: string[] = [];
(window as unknown as { navigation: EventTarget }).navigation.addEventListener('navigate', (e) => {
  const { url } = (e as unknown as { destination: { url: string } }).destination;
  did.push(`open ${/cp=(\d+)/.exec(url)?.[1] ?? url}`);
  e.preventDefault();
});
/** What is open or changed on the page right now. */
export const state = () => ({ did: did.splice(0), card: !!document.getElementById('fut-planet-card'), tip: !!document.getElementById('fut-plan-tip'), note: !!document.querySelector('.fut-info-note'), focus: document.activeElement?.className ?? '' });

export function draw(s: Scene): void {
  const doc = document;
  let list = doc.getElementById('planetList')!;
  if (!row) {
    // A fresh list: the page's own Future listens on the old one.
    const own = list.cloneNode(true) as HTMLElement;
    delete own.dataset.futCard;
    list.replaceWith(own);
    list = own;
  }
  row ??= (() => {
    const first = [...list.querySelectorAll<HTMLElement>('.smallplanet')].find((r) => r.querySelector('a.moonlink'))!;
    const copy = first.cloneNode(true) as HTMLElement;
    copy.querySelectorAll('[class*="fut-"]').forEach((e) => (e.classList.contains('fut-name') ? e.replaceWith(...e.childNodes) : e.matches('a, img') ? 0 : e.remove()));
    copy.querySelectorAll('.active').forEach((e) => e.classList.remove('active'));
    copy.classList.remove('hightlightPlanet', 'hightlightMoon', 'fut-row', 'fut-current', 'fut-has-flights', 'fut-gate-out');
    return copy;
  })();
  list.querySelectorAll('.smallplanet').forEach((r) => r.remove());
  const now = Date.now();
  const [metal, crystal, deuterium] = FIGURES[s.figures];
  const res = { metal, crystal, deuterium };
  const bodies: OwnBody[] = [];
  const marks: Record<string, never> | Record<string, object> = {};
  const queues: Record<string, object[]> = {};
  const events = new Map();
  const gates: Record<string, number> = {};
  const moves: Record<string, object> = {};
  const visits: Record<string, number> = {};
  const none = { metal: 0, crystal: 0, deuterium: 0, arriveAt: 0 };
  for (let i = 0; i < s.n; i++) {
    const p = 1000 + i * 2;
    const m = p + 1;
    const moon = s.moons === 'all' || (s.moons === 'half' && i % 2 === 0);
    const coords = i ? `${1 + (i % 9)}:${100 + i * 7}:${1 + (i % 15)}` : '9:499:15';
    const r = row.cloneNode(true) as HTMLElement;
    r.id = `planet-${p}`;
    const link = r.querySelector<HTMLAnchorElement>('a.planetlink')!;
    link.href = link.href.replace(/cp=\d+/, `cp=${p}`);
    r.querySelector('.planet-name')!.textContent = i % 5 ? `Colonia ${i}` : 'WWWWWWWWWWWWWWWWWWWW';
    r.querySelector('.planet-koords')!.textContent = `[${coords}]`;
    const ml = r.querySelector<HTMLAnchorElement>('a.moonlink')!;
    if (moon) ml.href = ml.href.replace(/cp=\d+/, `cp=${m}`);
    else ml.remove();
    if (!i) (r.classList.add('hightlightPlanet'), link.classList.add('active'));
    list.append(r);
    const base = { coords, resourcesAt: now, levels: { 202: 9e6, 203: 8e6, 204: 5e6 } };
    bodies.push({ ...base, id: p, type: 'planet', name: '', siblingId: moon ? m : null, production: { metal: metal / 1e3, crystal: crystal / 1e3, deuterium: i || s.moons !== 'none' ? deuterium / 1e3 : -deuterium }, resources: res, storage: { metal: metal * 1.02, crystal: crystal * 2, deuterium: deuterium * 9 } } as unknown as OwnBody);
    if (moon) bodies.push({ ...base, id: m, type: 'moon', name: '', siblingId: p, production: { metal: 0, crystal: 0, deuterium: 0 }, resources: res, storage: { metal: 0, crystal: 0, deuterium: 0 } } as unknown as OwnBody);
    visits[p] = now - (i * 9 + 1) * 60_000;
    const state = (['missing', 'arriving', 'arrived', 'ready', 'unknown'] as const)[i % 5]!;
    marks[p] = { state, items: Array.from({ length: i % 3 ? 3 : 88 }, (_, k) => `Tech ${k}`), lack: res, pending: none };
    if (moon) marks[m] = { state, items: ['Tech'], lack: res, pending: none };
    const own = [{ mission: 15, way: 'out', count: 12, first: now + H }, { mission: 3, way: 'back', count: 3, first: now + H }, { mission: 4, way: 'in', count: 1, first: now + H }];
    if (i % 3 !== 2) events.set(`${coords}|p`, { attack: i === 4 ? now + H : null, spy: i === 6 ? now + H : null, own: own.slice(0, 1 + (i % 3)) });
    if (moon && i % 3 === 0) events.set(`${coords}|m`, { attack: null, spy: null, own: own.slice(1) });
    if (moon && i % 4 === 0) gates[m] = now + 59 * 60_000;
    if (i % 4 === 1) moves[p] = { to: '9:499:15', end: now + 23 * H, problem: null };
    queues[p] = [{ kind: 'building', id: 1, level: 40, end: now + H }, { kind: 'ship', id: 204, level: 40, end: now + H }, { kind: 'lfbuilding', id: 11101, level: 40, end: now + H }];
    if (moon) queues[m] = queues[p]!.slice(0, 2);
  }
  renderPlanetMenu({
    doc, entries: readPlanetList(doc), snapshot: { fetchedAt: now, researches: {}, bodies } as never, queues: { at: now, bodies: queues } as never, visits, flying: res, events, moves: moves as never,
    gates: gates as never, offset: 0, settings: s.settings, now, locale: s.lang, t: translator(s.lang), planCount: 88, planGap: metal * s.n, planMarks: marks as never, onSync: async () => (did.push('sync'), true),
    onOpenSettings: () => did.push('settings'), onOpenDashboard: () => did.push('dashboard'), onOpenPlanner: (id) => did.push(`plan ${id ?? ''}`.trim()),
  });
}

/** What each switch adds to the page: there when it is on, gone when it is off, whatever the others say. */
const PARTS: Record<MenuFlag, string> = {
  showPlan: '.fut-plancol', totalsTop: '.fut-totals-top + #planetList', contrast: '.fut-contrast',
  showStorage: '.fut-has-fill', showAge: '.fut-age', showQueues: '.fut-queue', showFlights: '.fut-flights', showMoves: '.fut-moveline',
  showGate: '.fut-gate, [data-fut-gate]', showFleet: '.fut-fleet, .fut-fleet-peek', showTotals: '.fut-totals',
};

/** Every combination of switches, each checked against what the page then shows. */
export function switches(lang: Lang): { seen: number; faults: string[] } {
  const faults: string[] = [];
  let seen = 0;
  for (let bits = 0; bits < 1 << MENU_FLAGS.length; bits++) {
    for (const totalView of ['msu', 'sum'] as const) {
      const settings = { totalView } as MenuSettings;
      MENU_FLAGS.forEach((f, i) => (settings[f.flag] = !!(bits & (1 << i))));
      draw({ lang, n: 2, moons: 'half', figures: 'usual', settings });
      seen++;
      for (const f of MENU_FLAGS) {
        const want = !!settings[f.flag] && (f.flag !== 'totalsTop' || settings.showTotals);
        if (!!document.querySelector(PARTS[f.flag]) !== want) faults.push(`${bits} ${totalView}: ${f.flag} ${settings[f.flag] ? 'missing' : 'still there'}`);
      }
    }
  }
  return { seen, faults };
}

/** Texts cut, laid over each other or out of the menu, in what is drawn now. */
export function inspect(): string[] {
  const faults = new Set<string>();
  const bar = document.getElementById('planetbarcomponent')!;
  const say = (what: string, e: Element) => faults.add(`${what}: ${e.closest('a')?.className.split(' ')[0] ?? ''} ${e.className} «${e.textContent?.slice(0, 24)}»`);
  const seen = (e: Element) => (e as HTMLElement).checkVisibility({ visibilityProperty: true }) && e.getBoundingClientRect().width > 1;
  const box = (e: Element) => e.getBoundingClientRect();
  const hits = (a: Element, b: Element) => {
    const x = box(a);
    const y = box(b);
    return Math.min(x.right, y.right) - Math.max(x.left, y.left) > 1 && Math.min(x.bottom, y.bottom) - Math.max(x.top, y.top) > 1;
  };
  const textBox = (e: Element) => {
    const r = document.createRange();
    r.selectNodeContents(e);
    return r.getBoundingClientRect();
  };
  const leaves = [...bar.querySelectorAll('.fut-toolbar *, .fut-totals *, .fut-row *')].filter((e) => !(e instanceof SVGElement) && [...e.childNodes].some((c) => c.nodeType === 3 && c.textContent!.trim()) && seen(e));
  for (const e of leaves) {
    // The player's own names may end in «…»: nothing else.
    if (e.matches('.planet-name, .fut-gate-sr, .fut-threat')) continue;
    let clip: Element | null = e;
    const t = textBox(e);
    while (clip && clip !== bar) {
      if (getComputedStyle(clip).overflowX !== 'visible') {
        const c = box(clip);
        if (t.right > c.right + 1 || t.left < c.left - 1 || t.bottom > c.bottom + 2.5 || t.top < c.top - 2.5) say('cut', e);
      }
      clip = clip.parentElement;
    }
  }
  for (const row of bar.querySelectorAll('.fut-row')) {
    const parts = [...row.querySelectorAll('.planet-name, .planet-koords, .fut-line3, .fut-cell, .fut-age, .fut-plan, .fut-gate .t')].filter(seen);
    parts.forEach((a, i) => parts.slice(i + 1).forEach((b) => { if (hits(a, b)) say(`over ${b.className}`, a); }));
    const r = box(row);
    for (const p of parts) if (!p.closest('.fut-gate') && (box(p).right > r.right + 1 || box(p).bottom > r.bottom + 1 || box(p).top < r.top - 1)) say('out of the row', p);
  }
  for (const row of bar.querySelectorAll('.fut-totals > *, .fut-toolbar')) {
    const kids = leaves.filter((e) => row.contains(e));
    kids.forEach((a, i) => kids.slice(i + 1).forEach((b) => { if (!a.contains(b) && !b.contains(a) && hits(a, b)) say(`over ${b.className}`, a); }));
  }
  return [...faults];
}
