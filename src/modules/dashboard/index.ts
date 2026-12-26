/**
 * Dashboard: a window over the page, opened from Future's toolbar, with one tab per area
 * (summary, mines, facilities, lifeforms, ships, defences, scrap calculator).
 * Lives in a Shadow DOM so the game's CSS and ours never fight. It shows data already
 * stored; it makes no network call and sends no game action. Planet names link to the
 * game's own planet pages (a normal click = one navigation, AGENTS.md §1). The scrap tab
 * only calculates: selling stays on the game's own merchant page.
 */
import { bodyPicker as sharedPicker } from '../../core/body-picker';
import { resToken } from '../../core/res-icons';
import { icon } from '../../core/icons';
import { helpButton } from '../../core/tour';
import { WINDOW_SHEET } from '../../core/sheet';
import type { AccountSnapshot, OwnBody } from '../../data/account-info';
import { maxTemperatureOf, type PlanetListEntry } from '../../data/planet-list';
import type { Store } from '../../core/storage';
import type { Score } from '../../data/score';
import { formatEnd, formatUnits, groupInt } from '../../core/format';
import { accountAlerts, bodyRows, msu, summarize, withSeenLevels, type AlertContext } from '../../engines/account';
import { estimateResources, storageAfter } from '../../engines/resources';
import { lessReserved, PLAN_KEY, planLines, planLineText, QUEUED_KEY, readyItems, reservedFor, type Plan, type PlanItem, type Queued } from '../../engines/planner';
import { activeItems, queueKindKey, queueLabel, type QueueItem, type QueueSnapshot } from '../../data/queues';
import { remaining } from '../planet-menu';
import { amortizationPlan, DEFAULT_RATES, INVEST_KINDS, lfBuildingsMissing, lfSlotsMissing, type AmortStep, type InvestKind, type Rates } from '../../engines/roi';
import type { LfLevels } from '../../data/lf-production';
import { changeOver, type History, type HistoryDay } from '../../engines/history';
import type { Reminder } from '../../engines/reminders';
import { rawCost } from '../../engines/tech';
import {
  DEFENCES, MINES, MOON_FACILITIES, ORION_FACILITIES, PLANET_FACILITIES, RESEARCH, SHIPS, SPECIES, speciesOf, techName, type TechNames,
} from '../../data/tech-names';
import { activeLfBuildings, activeLfResearch, type ActiveTech, type LfLocked, type LfSlots } from '../../data/lf-slots';
import { SHIP_ICONS, shipIcon } from '../../data/ship-icons';
import { techIconEl, type TechIcon } from '../../data/tech-icons';
import { LINKS_CSS, linksView } from './links';
import { DASHBOARD_CSS } from './style';
import { followViewport, revealActiveTabs } from '../../core/viewport';

export interface DashboardOptions {
  doc: Document;
  snapshot: AccountSnapshot | null;
  entries: PlanetListEntry[];
  score: Score | null;
  /** One entry per day (engines/history). */
  history?: History;
  /** A reminder bell for one queue item (modules/reminders); none = no bells. */
  bell?: (r: Reminder) => HTMLElement;
  /** Planet relocations still to land (data/planet-move): arrival on the local clock, the game's or Future's warning, the reminder an hour before (null in the last hour). */
  moves?: { name: string; from: string; to: string; end: number; warn: string | null; reminder: Reminder | null }[];
  /** The bell of a relocation's reminder (modules/planet-move). */
  moveBell?: (r: Reminder) => HTMLElement;
  queues?: QueueSnapshot | null;
  /** Technology names learned from the game's pages (player's language). */
  names?: TechNames;
  /** Lifeform research slots seen on the game's page, per planet (see data/lf-slots). */
  lfSlots?: LfSlots;
  /** Species technology bonus from its level, seen on the lifeform settings page. */
  lfLevels?: LfLevels | null;
  /** Lifeform technologies locked by their requirements, per planet (lifeform pages seen). */
  lfLocked?: LfLocked;
  /** Levels seen on the game's technology pages since the last sync, per planet (data/seen-levels). */
  seenLevels?: Record<string, Record<string, number>>;
  /** The game's technology pictures seen so far (data/tech-icons); a missing one falls back to the name. */
  icons?: Record<string, TechIcon>;
  /** Where the trade rates of the build order are kept; none = the default 3 : 2 : 1 for this session. */
  store?: Store;
  now: number;
  locale: string;
  t: (key: string, vars?: Record<string, string | number>) => string;
  /** The «?» in the head: this window's own guide (modules/guide). */
  onHelp?: () => void;
}

export const TABS = ['summary', 'investments', 'history', 'mines', 'facilities', 'lifeforms', 'ships', 'defence', 'scrap', 'links'] as const;
export type Tab = (typeof TABS)[number];

const HOST_ID = 'fut-dashboard';
let tab: Tab = 'summary';
let scrapBody: number | null = null;
/** Rottamatore: every planet's and moon's fleet as one (Nicola, 2026-12-04), instead of one body's units. */
let scrapUnited = false;
let scrapRate = 35;
/** Ships and defences: planets and moons on separate pages. */
let unitScope: 'planet' | 'moon' = 'planet';
/** Strutture: planets or moons. Forme di vita: buildings or research. One page each, switched in the title row (kept while the window lives). */
let facScope: 'planet' | 'moon' | 'orion' = 'planet';
let lfScope: 'buildings' | 'research' = 'buildings';
/** Investimenti: the options panel open, and the investments whose whole planet list is shown (kept while the window lives). */
let investOpts = false;
const investOpen = new Set<string>();
let keyHandler: ((e: KeyboardEvent) => void) | null = null;

function h<K extends keyof HTMLElementTagNameMap>(tag: K, className = '', text?: string): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

export function isDashboardOpen(doc: Document): boolean {
  return doc.getElementById(HOST_ID) !== null;
}

export function closeDashboard(doc: Document): void {
  doc.getElementById(HOST_ID)?.remove();
  if (keyHandler) doc.removeEventListener('keydown', keyHandler);
  keyHandler = null;
}

/** Bodies in the planet-list order, planet then its moon. */
function orderedBodies(snapshot: AccountSnapshot | null, entries: PlanetListEntry[]): OwnBody[] {
  if (!snapshot) return [];
  const byId = new Map(snapshot.bodies.map((b) => [b.id, b]));
  const list: OwnBody[] = [];
  for (const e of entries) {
    for (const id of [e.planetId, e.moonId]) {
      const b = id ? byId.get(id) : undefined;
      // accountInfo can leave names empty: the game's planet list always has the planet's name.
      if (b) list.push(b.name ? b : { ...b, name: e.name });
    }
  }
  // Bodies the planet list does not show (should not happen) go last.
  const listed = new Set(list.map((b) => b.id));
  for (const b of snapshot.bodies) if (!listed.has(b.id)) list.push(b);
  return list;
}

const level = (b: OwnBody, id: number): number => b.levels[String(id)] ?? 0;
/** The mine each ROI key stands for. */
/** Unit counts: exact up to a million, then short. */
let numLocale = 'it';
/** Rounds up to 1, 2 or 5 times a power of ten: the top of a track's printed scale. */
const niceCeil = (v: number): number => {
  const p = 10 ** Math.floor(Math.log10(v));
  return [1, 2, 5, 10].map((k) => k * p).find((x) => x >= v) ?? 10 * p;
};
const count = (n: number): string => (n < 1e6 ? groupInt(n, numLocale) : formatUnits(n, numLocale));

/** An average with one decimal, its thousands grouped like every other figure («4.503,1»). */
const average = (n: number, locale: string): string => n.toLocaleString(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1, useGrouping: 'always' } as unknown as Intl.NumberFormatOptions);

/** Value of a set of units (ships or defences): their cost, the three resources summed 1:1:1. */
export function unitsValue(b: OwnBody, ids: readonly number[]): { value: number; count: number } {
  let total = 0;
  let count = 0;
  for (const id of ids) {
    const n = level(b, id);
    if (!n) continue;
    const c = rawCost(id, 1);
    total += n * (c.metal + c.crystal + c.deuterium);
    count += n;
  }
  return { value: total, count };
}

/** Fleet of all bodies without solar satellites and crawlers, as resources 1:1:1. */
const COMBAT = SHIPS.filter((id) => id !== 212 && id !== 217);
export function fleetValueOf(bodies: readonly OwnBody[]): { value: number; count: number } {
  let out = { value: 0, count: 0 };
  for (const b of bodies) {
    const f = unitsValue(b, COMBAT);
    out = { value: out.value + f.value, count: out.count + f.count };
  }
  return out;
}

/** The figures the account history keeps for one day, from the stored snapshot. */
export function dayFigures(snapshot: AccountSnapshot | null): { prodDay: number; fleet: number } {
  if (!snapshot) return { prodDay: 0, fleet: 0 };
  const prod = snapshot.bodies.reduce((s, b) => s + msu(b.production), 0) * 24;
  return { prodDay: Math.round(prod), fleet: Math.round(fleetValueOf(snapshot.bodies).value) };
}

/** Highest rate the calculator takes: all of the cost back (Nicola, 2026-12-04: 100 must stay 100). */
export const SCRAP_MAX = 100;
/** Quick rates, one click each, beside the field that still takes any value. */
export const SCRAP_RATES = [75, 81, 83, 85, 87, 90] as const;

/** Resources the scrap merchant gives back for `amounts`, at `rate` percent. */
export function scrapReturn(amounts: Record<number, number>, rate: number): { metal: number; crystal: number; deuterium: number } {
  const out = { metal: 0, crystal: 0, deuterium: 0 };
  const k = Math.min(SCRAP_MAX, Math.max(0, rate)) / 100;
  for (const [id, n] of Object.entries(amounts)) {
    if (!n) continue;
    const c = rawCost(Number(id), 1);
    out.metal += Math.floor(c.metal * n * k);
    out.crystal += Math.floor(c.crystal * n * k);
    out.deuterium += Math.floor(c.deuterium * n * k);
  }
  return out;
}

export function openDashboard(o: DashboardOptions): void {
  const { doc, t, locale } = o;
  numLocale = locale;
  const before = doc.getElementById(HOST_ID)?.shadowRoot;
  const keepScroll = before?.querySelector('.backdrop')?.scrollTop ?? 0;
  // The sheet inside keeps its place on a choice, and starts from the top on another tab; the keyboard stays on what was pressed.
  const old = before?.querySelector<HTMLElement>('.tab-body');
  const keepSheet = old?.dataset.of === tab ? old.scrollTop : 0;
  const pressed = (before?.activeElement as HTMLElement | null)?.dataset;
  const pressedOn = pressed && (['key', 'tab', 'scope'] as const).find((k) => pressed[k]);
  const focus = pressedOn ? `[data-${pressedOn}="${pressed[pressedOn]}"]` : null;
  // A redraw (a tab, a choice) replaces the window: it must not play the opening again.
  const again = !!doc.getElementById(HOST_ID);
  closeDashboard(doc);
  const host = doc.createElement('div');
  host.id = HOST_ID;
  host.lang = locale; // column headers hyphenate in the player's language
  const root = host.attachShadow({ mode: 'open' });
  const style = h('style');
  style.textContent = WINDOW_SHEET + DASHBOARD_CSS + LINKS_CSS;
  root.append(style);

  const backdrop = h('div', again ? 'backdrop again' : 'backdrop');
  const panel = h('section', 'panel');
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-label', t('dash.title'));
  backdrop.append(panel);
  root.append(backdrop);

  const close = () => closeDashboard(doc);
  keyHandler = (e: KeyboardEvent) => {
    if (e.key === 'Escape') close();
  };
  doc.addEventListener('keydown', keyHandler);
  backdrop.addEventListener('click', (e) => {
    if (e.target === backdrop) close();
  });
  const redraw = () => openDashboard(o);

  // Header
  const header = h('header', 'head');
  const titles = h('div', 'titles');
  titles.append(h('h2', '', t('dash.title')));
  const universe = doc.querySelector('meta[name="ogame-universe-name"]')?.getAttribute('content') ?? '';
  const player = doc.querySelector('meta[name="ogame-player-name"]')?.getAttribute('content') ?? '';
  const sub = [player, universe, o.snapshot ? t('toolbar.lastSync', { time: new Date(o.snapshot.fetchedAt).toLocaleString(locale) }) : t('dash.noData')]
    .filter(Boolean)
    .join(' · ');
  titles.append(h('span', 'sub', sub));
  const x = h('button', 'close');
  x.append(icon(doc, 'close', 16));
  x.type = 'button';
  x.setAttribute('aria-label', t('dash.close'));
  x.addEventListener('click', close);
  header.append(titles);
  if (o.onHelp) header.append(helpButton(doc, t('tour.help'), o.onHelp));
  header.append(x);
  panel.append(header);

  // Tabs
  const tabs = h('nav', 'tabs');
  tabs.setAttribute('role', 'tablist');
  for (const id of TABS) {
    const b = h('button', 'tab', t(`dash.tab.${id}`));
    b.type = 'button';
    b.dataset.tab = id;
    if (id === 'links') b.prepend(icon(doc, 'link', 14));
    b.setAttribute('aria-pressed', String(id === tab));
    b.addEventListener('click', () => {
      tab = id;
      redraw();
    });
    tabs.append(b);
  }
  panel.append(tabs);

  const ctx: Ctx = {
    o,
    bodies: orderedBodies(o.snapshot, o.entries),
    fmt: (v: number) => formatUnits(v, locale),
    name: (id: number) => techName(id, locale, o.names ?? {}, t),
    redraw,
    pic: (id: number, px: number) => {
      const name = techName(id, locale, o.names ?? {}, t);
      if (SHIP_ICONS[id]) {
        const img = shipIcon(doc, id, name, 'pic');
        img.style.width = img.style.height = `${px}px`;
        return img;
      }
      const known = o.icons?.[String(id)];
      if (!known) return null;
      const tile = techIconEl(doc, known, px, 'pic');
      tile.title = name;
      tile.setAttribute('role', 'img');
      tile.setAttribute('aria-label', name);
      return tile;
    },
  };
  const body = h('div', 'tab-body');
  body.dataset.of = tab;
  if (tab === 'links') body.append(...linksView(doc, t));
  else if (!o.snapshot) body.append(h('p', 'empty', t('dash.noData')));
  else if (tab === 'summary') summaryTab(body, ctx);
  else if (tab === 'investments') investmentsTab(body, ctx);
  else if (tab === 'history') historyTab(body, ctx);
  else if (tab === 'mines') minesTab(body, ctx);
  else if (tab === 'facilities') facilitiesTab(body, ctx);
  else if (tab === 'lifeforms') lifeformsTab(body, ctx);
  else if (tab === 'ships') unitsTab(body, ctx, SHIPS, true);
  else if (tab === 'defence') unitsTab(body, ctx, DEFENCES, false);
  else scrapTab(body, ctx);
  panel.append(body);

  doc.body.append(host);
  // On a phone showing the page zoomed out: the window over the whole screen, at the phone's own size.
  followViewport(doc, backdrop, 'cover');
  revealActiveTabs(panel);
  backdrop.scrollTop = keepScroll;
  body.scrollTop = keepSheet;
  if (focus) root.querySelector<HTMLElement>(focus)?.focus({ preventScroll: true });
}

interface Ctx {
  o: DashboardOptions;
  bodies: OwnBody[];
  fmt: (v: number) => string;
  name: (id: number) => string;
  redraw: () => void;
  /** The game's picture of a technology, or null when it was never seen. */
  pic: (id: number, px: number) => HTMLElement | null;
}

/**
 * The Diario's layout, for the tabs that have a result: on the left the figure that counts and what it is made of, always
 * in sight; its details on the right. The planet tables (mines, buildings, units) keep the whole width instead.
 */
function pair(parent: HTMLElement): { side: HTMLElement; main: HTMLElement } {
  const box = h('div', 'pair');
  const side = h('div', 'side');
  const main = h('div', 'main');
  box.append(side, main);
  parent.append(box);
  return { side, main };
}

function section(parent: HTMLElement, title: string, hint?: string): HTMLElement {
  const s = h('div', 'card');
  const head = h('h3', '', title);
  // Explanations stay one hover away instead of filling the page.
  if (hint) head.title = hint;
  s.append(head);
  parent.append(s);
  return s;
}

function bodyLink(doc: Document, b: OwnBody, tag: 'td' | 'div' = 'td'): HTMLElement {
  const cell = h(tag, 'name');
  const link = h('a', '', b.name);
  if (b.type === 'moon') link.prepend(icon(doc, 'moon', 11, 'moon-ico'));
  link.href = `${doc.location?.origin ?? ''}/game/index.php?page=ingame&component=overview&cp=${b.id}`;
  cell.append(link, h('span', 'coords', `[${b.coords}]`));
  return cell;
}

function levelCell(v: number, max: number, fmt?: (v: number) => string): HTMLTableCellElement {
  const cell = h('td', `num mono${v === 0 ? ' zero' : v === max && max > 0 ? ' top' : ''}`, v === 0 ? '·' : (fmt ?? count)(v));
  return cell;
}

/**
 * The level to mark as the account's best, or -1 when every body has it. Marked however many have it (Nicola, 2026-12-24):
 * a column without yellow is even, a white figure among yellow ones is the planet left behind.
 */
export function bestLevel(values: readonly number[]): number {
  const top = Math.max(0, ...values);
  return values.every((v) => v === top) ? -1 : top;
}

/** A table with one row per body and one column per technology. */
function bodyMatrix(
  ctx: Ctx,
  bodies: OwnBody[],
  ids: readonly number[],
  opts: { units?: boolean; extra?: { label: string; cls?: string; value: (b: OwnBody) => string }[]; foot?: 'avg' | 'sum' } = {},
): HTMLElement {
  const { doc, t } = ctx.o;
  const wrap = h('div', 'table-wrap');
  const table = h('table', 'matrix');
  const hr = h('tr');
  hr.append(h('th', 'name', t(bodies.length && bodies.every((b) => b.type === 'moon') ? 'dash.moon' : 'dash.colBody')));
  for (const id of ids) {
    const th = h('th', 'num col');
    th.append(ctx.pic(id, 30) ?? h('span', 'col-name', ctx.name(id)));
    th.title = ctx.name(id);
    hr.append(th);
  }
  for (const e of opts.extra ?? []) hr.append(h('th', 'num', e.label));
  const thead = h('thead');
  thead.append(hr);
  table.append(thead);
  const max = new Map(ids.map((id) => [id, bestLevel(bodies.map((b) => level(b, id)))]));
  const tbody = h('tbody');
  for (const b of bodies) {
    const tr = h('tr', b.type);
    tr.append(bodyLink(doc, b));
    for (const id of ids) tr.append(levelCell(level(b, id), opts.units ? -1 : max.get(id)!, opts.units ? count : undefined));
    for (const e of opts.extra ?? []) tr.append(h('td', `num mono ${e.cls ?? ''}`, e.value(b)));
    tbody.append(tr);
  }
  table.append(tbody);
  if (opts.foot && bodies.length) {
    const fr = h('tr');
    fr.append(h('td', 'name', t(opts.foot === 'sum' ? 'dash.total' : 'dash.average')));
    for (const id of ids) {
      const values = bodies.map((b) => level(b, id));
      const total = values.reduce((a, v) => a + v, 0);
      fr.append(h('td', 'num mono', opts.foot === 'sum' ? (total ? count(total) : '·') : average(total / values.length, ctx.o.locale)));
    }
    for (let i = 0; i < (opts.extra ?? []).length; i++) fr.append(h('td'));
    const tfoot = h('tfoot');
    tfoot.append(fr);
    table.append(tfoot);
  }
  wrap.append(table);
  return wrap;
}

function summaryTab(parent: HTMLElement, ctx: Ctx): void {
  const { o, fmt } = ctx;
  const { t } = o;
  const rows = bodyRows(o.snapshot, o.entries, o.now, o.queues ?? null);
  const sum = summarize(rows);
  const order = buildOrder(ctx, 15);
  const alerts = accountAlerts(rows, o.snapshot, o.entries, alertContext(ctx, order));
  const plural = new Intl.PluralRules(o.locale);

  const { side, main } = pair(parent);
  // The account's figures: the points large, the others one per line.
  const facts = h('div', 'facts card');
  const fact = (value: string, label: string, title?: string, cls = '') => {
    const f = h('p', `fact ${cls}`.trim());
    f.append(h('b', '', value), document.createTextNode(' '), h('span', '', label));
    if (title) f.title = title;
    facts.append(f);
  };
  if (o.score) fact(groupInt(o.score.points, o.locale), t('dash.factPoints'), undefined, 'lead');
  if (o.score?.rank != null) fact(`${groupInt(o.score.rank, o.locale)}°`, t('dash.factRank', { of: o.score.of == null ? '?' : groupInt(o.score.of, o.locale) }), undefined, 'rank');
  fact(fmt(msu(sum.stock)), t('dash.factStock'), `${fmt(sum.stock.metal)} · ${fmt(sum.stock.crystal)} · ${fmt(sum.stock.deuterium)}`);
  const fleet = fleetValueOf(ctx.bodies);
  let def = { value: 0, count: 0 };
  for (const b of ctx.bodies) {
    const d = unitsValue(b, DEFENCES.filter((id) => id < 500));
    def = { value: def.value + d.value, count: def.count + d.count };
  }
  fact(fmt(fleet.value), t('dash.factFleet'), t('dash.unitsNote', { n: fmt(fleet.count) }));
  fact(fmt(def.value), t('dash.factDefence'), t('dash.unitsNote', { n: fmt(def.count) }));
  side.append(facts);

  const prod = h('div', 'card');
  prod.append(h('h3', '', t('dash.production')));
  // Income tracks, like a board game's: 20 cells on one scale for all three, the pawn on today's income,
  // an outline where the next investment would take it.
  const next = groupSteps(order)[0];
  const nextGain = next ? next.steps.reduce((g, st) => ({ metal: g.metal + st.gain.metal, crystal: g.crystal + st.gain.crystal, deuterium: g.deuterium + st.gain.deuterium }), { metal: 0, crystal: 0, deuterium: 0 }) : null;
  const RES3 = ['metal', 'crystal', 'deuterium'] as const;
  // Room for the next rung too: with no income (every mine off, vacation) it alone sets the scale.
  const scaleTop = niceCeil(Math.max(1, ...RES3.flatMap((k) => [sum.perHour[k] * 24 * 1.15, (sum.perHour[k] + (nextGain?.[k] ?? 0)) * 24])));
  const CELLS = 20;
  const cellOf = (perDay: number) => Math.min(CELLS - 1, Math.max(0, Math.ceil((perDay / scaleTop) * CELLS) - 1));
  const bar = (label: string, perHour: number, gainHour: number, cls: string) => {
    const line = h('div', `prod ${cls}`);
    const top = h('div', 'prod-top');
    const name = h('span', 'prod-name');
    name.append(resToken(document, cls as 'm' | 'c' | 'd', 14), document.createTextNode(label));
    const value = h('span', 'prod-val', `+${fmt(perHour * 24)}`);
    value.append(h('small', '', `/${t('dash.dayShort')}`));
    if (gainHour > 0) value.append(h('small', 'next', `→ +${fmt(gainHour * 24)}`));
    top.append(name, value);
    const track = h('div', 'track');
    track.setAttribute('role', 'img');
    const here = cellOf(perHour * 24);
    const ghost = gainHour > 0 ? cellOf((perHour + gainHour) * 24) : -1;
    track.setAttribute('aria-label', `${label}: +${fmt(perHour * 24)}/${t('dash.dayShort')}`);
    if (gainHour > 0) track.title = t('dash.nextRung', { value: `+${fmt(gainHour * 24)}` });
    for (let i = 0; i < CELLS; i++) track.append(h('i', i < here ? 'f' : i === here ? 'me' : i === ghost && ghost > here ? 'gh' : ''));
    line.append(top, track);
    prod.append(line);
  };
  bar(t('res.metal'), sum.perHour.metal, nextGain?.metal ?? 0, 'm');
  bar(t('res.crystal'), sum.perHour.crystal, nextGain?.crystal ?? 0, 'c');
  bar(t('res.deuterium'), sum.perHour.deuterium, nextGain?.deuterium ?? 0, 'd');
  const scale = h('div', 'scale');
  scale.append(h('span', '', '0'), h('span', '', fmt(scaleTop / 2)), h('span', '', fmt(scaleTop)));
  prod.append(scale);
  const total = h('p', 'prod-total');
  total.append(h('b', '', `+${fmt(msu(sum.perHour) * 24)}`), document.createTextNode(` ${t('dash.factProdDay')} · ${t('dash.prodHourNote', { value: fmt(msu(sum.perHour)) })}`));
  prod.append(total);
  // Lifeforms in use: how many planets per species.
  const bySpecies = new Map<number, number>();
  for (const b of ctx.bodies) if (b.type === 'planet' && b.species) bySpecies.set(b.species, (bySpecies.get(b.species) ?? 0) + 1);
  if (bySpecies.size) {
    const lf = h('p', 'hint');
    lf.textContent = SPECIES.filter((s) => bySpecies.has(s)).map((s) => `${t(`lf.${s}`)} ${bySpecies.get(s)}`).join(' · ');
    prod.append(h('h4', '', t('dash.tab.lifeforms')), lf);
  }

  side.append(prod);

  const cols = h('div', 'cols');
  const left = h('div');
  left.append(buildOrderCard(ctx, order));
  const checks = h('div', 'card checks');
  checks.append(h('h3', '', t('dash.checks')));
  // Relocations first: they land at a set time, and a fleet still flying then breaks them off.
  for (const m of o.moves ?? []) {
    const item = h('div', `alert move${m.warn ? ' warn' : ''}`);
    const head = h('div', 'move-head');
    head.append(h('strong', '', t('dash.move', { name: m.name })));
    if (m.reminder && o.moveBell) head.append(o.moveBell(m.reminder));
    const list = h('ul', 'alert-list');
    const way = h('li');
    way.append(h('b', '', `[${m.from}]`), document.createTextNode(` → [${m.to}]`));
    const when = h('li', '', t('dash.moveWhen', { time: formatEnd(m.end, o.now, o.locale), left: remaining(m.end, o.now, t('dash.dayShort')) }));
    when.title = new Date(m.end).toLocaleString(o.locale);
    list.append(way, when);
    if (m.warn) {
      const w = h('li', 'move-warn', m.warn);
      w.title = m.warn;
      list.append(w);
    }
    item.append(head, list);
    checks.append(item);
  }
  if (!alerts.length && !o.moves?.length) checks.append(h('p', 'ok', t('dash.allGood')));
  for (const a of alerts) {
    const item = h('div', `alert ${a.level}`);
    item.append(h('span', 'dot'));
    const text = h('div', '');
    text.append(h('strong', '', t(plural.select(a.count) === 'one' ? `${a.key}.one` : a.key, { count: a.count })));
    const named = a.names.map((n, i) => (a.moons[i] ? `${n} ${t('dash.moon').toLowerCase()}` : n));
    const extra = a.details ?? a.msu?.map((v) => `${fmt(v)} MSU`);
    if (extra) {
      // One line per body when the alert says what about it.
      const list = h('ul', 'alert-list');
      named.slice(0, 4).forEach((n, i) => {
        const li = h('li');
        li.append(h('b', '', n), document.createTextNode(` · ${extra[i]}`));
        li.title = `${n} · ${extra[i]}`;
        list.append(li);
      });
      if (named.length > 4) {
        const more = h('li', 'more', `+${named.length - 4}`);
        more.title = named.slice(4).map((n, i) => `${n} · ${extra[i + 4]}`).join('\n');
        list.append(more);
      }
      text.append(list);
    } else text.append(h('span', '', named.slice(0, 6).join(', ') + (named.length > 6 ? ` +${named.length - 6}` : '')));
    item.append(text);
    checks.append(item);
  }
  cols.append(left, checks);
  main.append(cols);

  // Running queues, one small card per planet or moon (both shipyards together), soonest first,
  // each queue with its end time and a reminder bell.
  const groups = ctx.bodies
    .map((body) => ({ body, items: activeItems(o.queues?.bodies[String(body.id)], o.now).sort((a, b) => a.end - b.end) }))
    .filter((g) => g.items.length)
    .sort((a, b) => a.items[0]!.end - b.items[0]!.end);
  if (groups.length) {
    const hoursLeft = (i: QueueItem) => (i.end - o.now) / 3_600_000;
    // One hour scale for every tape, set by what ends within two days: a research of months would
    // otherwise squash every other tape to a sliver. Longer queues fill their tape and stay open at the end.
    const near = groups.flatMap((g) => g.items.map(hoursLeft)).filter((v) => v <= 48);
    const span = near.length ? Math.max(12, Math.ceil(Math.max(...near) / 12) * 12) : 48;
    const qs = section(left, t('dash.queuesTitle'), o.bell ? t('dash.queuesHint') : undefined);
    qs.classList.add('queues');
    qs.querySelector('h3')?.append(h('small', 'q-scale', t('dash.queuesScale', { h: span })));
    const grid = h('div', 'qgrid');
    for (const { body: b, items } of groups) {
      const card = h('div', `qbody${b.type === 'moon' ? ' moon' : ''}`);
      card.append(bodyLink(o.doc, b, 'div'));
      for (const item of items) {
        const what = queueLabel(item, o.locale);
        const kind = t(queueKindKey(item));
        const line = h('div', 'qline');
        const label = h('span', 'qwhat');
        label.append(h('b', `q-${item.kind}`, kind));
        if (what) label.append(document.createTextNode(` ${what}`));
        label.title = what ? `${kind}: ${what}` : kind;
        const left = h('span', 'qleft', remaining(item.end, o.now, t('dash.dayShort')));
        const end = h('span', 'qend', formatEnd(item.end, o.now, o.locale));
        end.title = new Date(item.end).toLocaleString(o.locale);
        const over = hoursLeft(item) > span;
        const tape = h('div', `tape q-${item.kind}${over ? ' over' : ''}`);
        const fill = h('i');
        fill.style.width = `${Math.max(1, Math.min(100, (hoursLeft(item) / span) * 100))}%`;
        tape.append(fill);
        line.append(label, left, tape, end);
        if (o.bell) {
          // The first shipyard keeps the id it always had, so reminders set before still match.
          const id = `q:${b.id}:${item.kind}${item.mecha ? ':mecha' : ''}:${item.name}:${item.level}:${Math.round(item.end / 60_000)}`;
          const bell = o.bell({ id, label: `${b.name}: ${kind}${what ? ` · ${what}` : ''}`, at: item.end });
          bell.classList.add('qbell');
          line.append(bell);
        }
        card.append(line);
      }
      grid.append(card);
    }
    qs.append(grid);
  }

  // Research: account-wide, one compact list.
  const research = section(side, t('dash.research'));
  // A picture never seen: names and levels in lines, the names would not fit a tile.
  const grid = h('div', `levels${RESEARCH.every((id) => ctx.pic(id, 24)) ? '' : ' named'}`);
  for (const id of RESEARCH) {
    const v = o.snapshot?.researches[String(id)] ?? 0;
    const item = h('div', `lv${v ? '' : ' zero'}`);
    item.title = ctx.name(id);
    const pic = grid.classList.contains('named') ? null : ctx.pic(id, 24);
    item.append(pic ?? h('span', 'lv-name', ctx.name(id)), h('b', 'mono', String(v)));
    grid.append(item);
  }
  research.append(grid);
}

const SVG = 'http://www.w3.org/2000/svg';
function svg<K extends keyof SVGElementTagNameMap>(doc: Document, tag: K, attrs: Record<string, string | number>): SVGElementTagNameMap[K] {
  const node = doc.createElementNS(SVG, tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
  return node;
}

/**
 * The two figures on a chart's axis. Close ends round to the same figure («2,1G» twice): then more decimals
 * in the unit of the top one, until they differ.
 */
export function axisEnds(lo: number, hi: number, fmt: (v: number) => string, locale: string): string[] {
  let ends = [fmt(lo), fmt(hi)];
  const [size, unit] = ([[1e12, 'T'], [1e9, 'G'], [1e6, 'M'], [1e3, 'k']] as const).find(([n]) => Math.abs(hi) >= n) ?? [1, ''];
  for (let digits = 2; digits <= 4 && ends[0] === ends[1]; digits++) {
    ends = [lo, hi].map((v) => `${(v / size).toLocaleString(locale, { minimumFractionDigits: digits, maximumFractionDigits: digits })}${unit}`);
  }
  return ends;
}

/** One measure over the days: a 2px line, min/max on the axis, crosshair and tooltip on hover. */
function lineChart(doc: Document, days: HistoryDay[], value: (d: HistoryDay) => number, fmt: (v: number) => string, label: string, locale: string): HTMLElement {
  const W = 520, H = 140, L = 56, R = 8, T = 10, B = 22;
  const pts = days.filter((d) => value(d) > 0);
  const box = h('figure', 'chart');
  box.append(h('figcaption', '', label));
  if (pts.length < 2) {
    box.append(h('p', 'hint', '—'));
    return box;
  }
  const t0 = pts[0]!.at, t1 = pts.at(-1)!.at;
  const vs = pts.map(value);
  let lo = Math.min(...vs), hi = Math.max(...vs);
  if (hi === lo) { lo *= 0.99; hi *= 1.01; }
  const x = (at: number) => L + ((at - t0) / Math.max(1, t1 - t0)) * (W - L - R);
  const y = (v: number) => T + (1 - (v - lo) / (hi - lo)) * (H - T - B);
  const chart = svg(doc, 'svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': `${label}: ${fmt(vs[0]!)} → ${fmt(vs.at(-1)!)}` });
  const ends = axisEnds(lo, hi, fmt, locale);
  for (const [i, v] of [lo, hi].entries()) {
    chart.append(svg(doc, 'line', { x1: L, x2: W - R, y1: y(v), y2: y(v), class: 'grid' }));
    const tx = svg(doc, 'text', { x: L - 6, y: y(v) + 4, 'text-anchor': 'end', class: 'axis' });
    tx.textContent = ends[i]!;
    chart.append(tx);
  }
  const date = (at: number) => new Date(at).toLocaleDateString(locale, { day: 'numeric', month: 'short' });
  for (const [at, anchor] of [[t0, 'start'], [t1, 'end']] as const) {
    const tx = svg(doc, 'text', { x: x(at), y: H - 6, 'text-anchor': anchor, class: 'axis' });
    tx.textContent = date(at);
    chart.append(tx);
  }
  chart.append(svg(doc, 'polyline', { points: pts.map((d) => `${x(d.at).toFixed(1)},${y(value(d)).toFixed(1)}`).join(' '), class: 'line' }));
  const cross = svg(doc, 'line', { y1: T, y2: H - B, class: 'cross', visibility: 'hidden' });
  const dot = svg(doc, 'circle', { r: 4, class: 'dot', visibility: 'hidden' });
  const hit = svg(doc, 'rect', { x: L, y: 0, width: W - L - R, height: H, fill: 'transparent' });
  chart.append(cross, dot, hit);
  const tip = h('div', 'tip');
  tip.hidden = true;
  hit.addEventListener('mousemove', (e) => {
    const r = chart.getBoundingClientRect();
    const px = ((e.clientX - r.left) / r.width) * W;
    const d = pts.reduce((a, b) => (Math.abs(x(b.at) - px) < Math.abs(x(a.at) - px) ? b : a));
    for (const n of [cross, dot]) n.setAttribute('visibility', 'visible');
    cross.setAttribute('x1', String(x(d.at)));
    cross.setAttribute('x2', String(x(d.at)));
    dot.setAttribute('cx', String(x(d.at)));
    dot.setAttribute('cy', String(y(value(d))));
    tip.hidden = false;
    tip.textContent = `${date(d.at)} · ${fmt(value(d))}`;
    tip.style.left = `${(x(d.at) / W) * 100}%`;
  });
  hit.addEventListener('mouseleave', () => {
    for (const n of [cross, dot]) n.setAttribute('visibility', 'hidden');
    tip.hidden = true;
  });
  const plot = h('div', 'plot');
  plot.append(chart, tip);
  box.append(plot);
  return box;
}

function historyTab(parent: HTMLElement, ctx: Ctx): void {
  const { o, fmt } = ctx;
  const { t, locale } = o;
  const days = o.history ?? [];
  if (days.length < 2) {
    parent.append(h('p', 'empty', t('dash.historyEmpty')));
    return;
  }
  const signed = (v: number, f: (n: number) => string) => (v > 0 ? `+${f(v)}` : v < 0 ? `−${f(-v)}` : '0');
  const { side, main } = pair(parent);
  // The week is the result (large, first); the day and the month under it.
  const kpis = h('div', 'card spans');
  for (const span of [1, 7, 30]) {
    const c = changeOver(days, span);
    const box = h('div', span === 7 ? 'kpi lead' : 'kpi');
    box.append(h('span', 'label', t(span === 1 ? 'dash.historySpan.one' : 'dash.historySpan', { n: span })));
    box.append(h('span', `value ${c && c.points < 0 ? 'neg' : ''}`, c ? signed(c.points, (n) => groupInt(n, locale)) : '—'));
    const rank = c?.rank ? t(c.rank > 0 ? 'dash.historyUp' : 'dash.historyDown', { n: Math.abs(c.rank) }) : '';
    box.append(h('span', 'note', c ? [t('dash.historyPerDay', { v: signed(c.perDay, fmt) }), rank, c.days !== span ? t('dash.historyReal', { n: c.days }) : ''].filter(Boolean).join(' · ') : t('dash.historyFew')));
    kpis.append(box);
  }
  side.append(kpis);

  const charts = h('div', 'card charts');
  charts.append(
    lineChart(o.doc, days, (d) => d.points, (v) => formatUnits(v, locale), t('dash.points'), locale),
    lineChart(o.doc, days, (d) => d.prodDay, (v) => formatUnits(v, locale), t('dash.historyProd'), locale),
  );
  main.append(charts);

  // The same numbers as a table: newest day first.
  const s = section(main, t('dash.historyDays'));
  const wrap = h('div', 'table-wrap');
  const table = h('table', 'history');
  const head = h('tr');
  for (const k of ['dash.historyDay', 'dash.points', 'dash.historyDelta', 'dash.historyRank', 'dash.historyProd', 'dash.fleetValue']) head.append(h('th', '', t(k)));
  const thead = h('thead');
  thead.append(head);
  table.append(thead);
  const tbody = h('tbody');
  [...days].reverse().slice(0, 60).forEach((d, i, list) => {
    const prev = list[i + 1];
    const tr = h('tr');
    const delta = prev ? d.points - prev.points : 0;
    const rankMove = prev && d.rank !== null && prev.rank !== null ? prev.rank - d.rank : 0;
    tr.append(
      h('td', '', new Date(d.at).toLocaleDateString(locale)),
      h('td', 'mono', groupInt(d.points, locale)),
      h('td', `mono ${delta < 0 ? 'neg' : delta > 0 ? 'pos' : ''}`, prev ? signed(delta, (n) => groupInt(n, locale)) : ''),
      h('td', 'mono', d.rank === null ? '—' : `${groupInt(d.rank, locale)}${rankMove ? ` (${rankMove > 0 ? '↑' : '↓'}${Math.abs(rankMove)})` : ''}`),
      h('td', 'mono', d.prodDay ? `+${fmt(d.prodDay)}` : '—'),
      h('td', 'mono', d.fleet ? fmt(d.fleet) : '—'),
    );
    tbody.append(tr);
  });
  table.append(tbody);
  wrap.append(table);
  s.append(wrap);
}

const RATES_KEY = 'dash.rates';
let sessionRates: Rates = DEFAULT_RATES;
const loadRates = (o: DashboardOptions): Rates => o.store?.get<Rates>(RATES_KEY, DEFAULT_RATES) ?? sessionRates;
const EXCLUDE_KEY = 'dash.investExclude';
let sessionExclude: InvestKind[] = [];
const loadExclude = (o: DashboardOptions): InvestKind[] => o.store?.get<InvestKind[]>(EXCLUDE_KEY, []) ?? sessionExclude;

/** InfoCompte's amortizations: mines, plasma and a new colony, best payback first, each step applied before the next. */
function buildOrder(ctx: Ctx, steps: number): AmortStep[] {
  const { o } = ctx;
  const speed = Number(o.doc.querySelector('meta[name="ogame-universe-speed"]')?.getAttribute('content')) || 1;
  const planets = o.entries
    .filter((e) => e.planetId)
    .map((e) => ({ id: e.planetId!, name: e.name, coords: e.coords, maxTemp: maxTemperatureOf(e.planetLink) }));
  return amortizationPlan({ snapshot: o.snapshot, planets, speed, rates: loadRates(o), steps, lfSlots: o.lfSlots, lfLevels: o.lfLevels ?? undefined, lfLocked: o.lfLocked, exclude: loadExclude(o) });
}

/**
 * What the lifeform part still needs, as InfoCompte asks: links to the game pages that carry it.
 * A click is a normal navigation (with cp=, so the planet changes, as the player chose); Future
 * reads the page when it loads.
 */
/** Planet pages listed per missing item before a «+N». */
const NEEDS_SHOWN = 8;

function missingData(ctx: Ctx): HTMLElement | null {
  const { o } = ctx;
  const { t } = o;
  const slots = lfSlotsMissing(o.snapshot, o.lfSlots);
  const buildings = lfBuildingsMissing(o.snapshot, o.lfLocked);
  const firstPlanet = ctx.bodies.find((b) => b.type === 'planet');
  if (!slots.length && !buildings.length && (o.lfLevels || !firstPlanet)) return null;
  const box = h('div', 'needs');
  const base = 'index.php?page=ingame&component=';
  const link = (text: string, href: string) => {
    const a = h('a', 'chip', text);
    a.setAttribute('href', href);
    return a;
  };
  if (!o.lfLevels && firstPlanet) {
    const p = h('p', '');
    p.append(h('span', '', `${t('dash.needLevels')} `), link(t('dash.openLfSettings'), `${base}lfsettings&cp=${firstPlanet.id}`));
    box.append(p);
  }
  const list = (ids: number[], key: string, component: string) => {
    if (!ids.length) return;
    const p = h('p', '');
    p.append(h('span', '', `${t(key, { count: ids.length })} `));
    const all = investOpen.has(`needs:${key}`);
    for (const id of all ? ids : ids.slice(0, NEEDS_SHOWN)) {
      const name = o.entries.find((e) => e.planetId === id)?.name || ctx.bodies.find((x) => x.id === id)?.name || String(id);
      p.append(link(name, `${base}${component}&cp=${id}`));
    }
    if (!all && ids.length > NEEDS_SHOWN) {
      const more = h('button', 'chip more', `+${ids.length - NEEDS_SHOWN}`);
      more.type = 'button';
      more.title = t('dash.showAll');
      more.addEventListener('click', () => {
        investOpen.add(`needs:${key}`);
        ctx.redraw();
      });
      p.append(more);
    }
    box.append(p);
  };
  list(buildings, 'dash.needBuildings', 'lfbuildings');
  list(slots, 'dash.needSlots', 'lfresearch');
  return box;
}

/**
 * Consecutive steps of the same technology, as one: the same level on different planets, or
 * successive levels on the same planet (or on the account, as plasma).
 */
interface StepGroup {
  first: AmortStep;
  steps: AmortStep[];
}

export function groupSteps(steps: AmortStep[]): StepGroup[] {
  const out: StepGroup[] = [];
  for (const s of steps) {
    const g = out[out.length - 1];
    const prev = g?.steps[g.steps.length - 1];
    const sameTech = !!g && g.first.id === s.id && s.kind !== 'astro';
    const isChain = !!g && g.steps.length > 1 && prev!.from !== g.first.from;
    const isSpread = !!g && g.steps.length > 1 && !isChain;
    const chain = sameTech && !isSpread && prev!.planetId === s.planetId && prev!.to === s.from;
    const spread = sameTech && !isChain && !!s.planetId && !!g.first.planetId && g.first.from === s.from && g.first.to === s.to;
    if (chain || spread) g!.steps.push(s);
    else out.push({ first: s, steps: [s] });
  }
  return out;
}

/** Done since the last sync: the level is in construction (production queue) or seen on the game's page. */
function stepDone(ctx: Ctx, s: AmortStep): boolean {
  const { o } = ctx;
  if (!s.planetId) return false;
  if ((o.seenLevels?.[String(s.planetId)]?.[String(s.id)] ?? 0) >= s.to) return true;
  const name = ctx.name(s.id);
  return activeItems(o.queues?.bodies[String(s.planetId)], o.now).some((q) => q.name === name && q.level >= s.to);
}

/** The game page where a step is built, on its planet. */
function stepPage(s: AmortStep): string {
  const component = s.kind === 'mine' ? 'supplies' : s.kind === 'lfBuilding' ? 'lfbuildings' : s.kind === 'lfResearch' ? 'lfresearch' : 'research';
  return `index.php?page=ingame&component=${component}${s.planetId ? `&cp=${s.planetId}` : ''}`;
}

function daysText(ctx: Ctx, d: number): string {
  const { t, locale } = ctx.o;
  return d < 1 ? `<1 ${t('dash.daysShort')}` : `${d.toLocaleString(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 })} ${t('dash.daysShort')}`;
}

/** What a group of steps costs, all levels and planets together. */
function groupTotal(g: StepGroup): { metal: number; crystal: number; deuterium: number } {
  return g.steps.reduce((sum, s) => ({ metal: sum.metal + s.cost.metal, crystal: sum.crystal + s.cost.crystal, deuterium: sum.deuterium + s.cost.deuterium }), { metal: 0, crystal: 0, deuterium: 0 });
}

/** The payback, large, as one figure or a range; its unit printed once beside it. */
function paybackEl(ctx: Ctx, g: StepGroup): HTMLElement {
  const { t } = ctx.o;
  const days = g.steps.map((s) => s.days);
  const lo = Math.min(...days), hi = Math.max(...days);
  const roi = h('span', 'roi');
  const span = hi - lo >= 0.05 ? `${daysText(ctx, lo)}–${daysText(ctx, hi)}`.replace(` ${t('dash.daysShort')}–`, '–') : daysText(ctx, lo);
  const unit = ` ${t('dash.daysShort')}`;
  roi.append(document.createTextNode(span.endsWith(unit) ? span.slice(0, -unit.length) : span), h('small', '', t('dash.daysShort')));
  return roi;
}

/**
 * One chip per planet of a group (its last level in the group), linking to the page where it is built; done ones
 * struck through, guessed lifeform slots dashed. `limit` chips at most, then `more` (a «+N» button) when given.
 */
function planetChips(ctx: Ctx, g: StepGroup, limit: number, more?: HTMLElement): { box: HTMLElement; done: number; count: number } {
  const { t } = ctx.o;
  const box = h('div', 'pls');
  const perPlanet = [...new Map(g.steps.map((s) => [s.planetId, s])).values()];
  let done = 0;
  perPlanet.forEach((s, i) => {
    const isDone = stepDone(ctx, s);
    if (isDone) done++;
    if (i >= limit) return;
    const a = h('a', 'pl', s.name || `[${s.coords}]`);
    a.setAttribute('href', stepPage(s));
    const guessed = g.steps.some((x) => x.planetId === s.planetId && x.guessed);
    a.title = `${s.name} [${s.coords}] · ${daysText(ctx, s.days)}${guessed ? ` · ${t('dash.lfGuessedHint')}` : ''}`;
    if (guessed) a.classList.add('guess');
    if (isDone) {
      a.classList.add('done');
      a.setAttribute('aria-label', `${a.title} · ${t('dash.stepDone')}`);
    }
    box.append(a);
  });
  if (perPlanet.length > limit && more) {
    more.textContent = `+${perPlanet.length - limit}`;
    box.append(more);
  }
  return { box, done, count: perPlanet.length };
}

/** A rung of the Riepilogo card: name and level, up to five planet chips, the cost in tokens, the payback. */
function groupLine(ctx: Ctx, g: StepGroup, i: number): HTMLElement {
  const { t } = ctx.o;
  const m = g.first;
  const line = h('div', 'move');
  const pic = ctx.pic(m.id, 28);
  line.append(pic ?? h('span', 'n', String(i + 1)));
  const text = h('div', 'move-text');
  text.append(h('strong', '', groupName(ctx, g)));
  const tokens = costTokens(ctx, groupTotal(g));
  if (m.planetId) {
    const more = h('button', 'pl more');
    more.type = 'button';
    more.title = t('dash.movesOpen');
    more.addEventListener('click', () => {
      tab = 'investments';
      ctx.redraw();
    });
    const { box, done, count: n } = planetChips(ctx, g, 5, more);
    if (done === n) line.classList.add('done');
    const sub = h('span', 'meta');
    if (n > 5) sub.append(document.createTextNode(`${t('dash.planetsCount', { count: n })} `));
    sub.append(tokens);
    if (done) sub.append(h('em', 'ok', ` · ${t('dash.doneCount', { done, count: n })}`));
    text.append(box, sub);
  } else {
    const sub = h('span', 'meta', `${t('dash.account')} `);
    sub.append(tokens);
    text.append(sub);
  }
  line.append(text, paybackEl(ctx, g));
  return line;
}

const stepWhat = (ctx: Ctx, m: AmortStep): string => (m.kind === 'mine' ? ctx.o.t(`mine.${m.mine}`) : ctx.name(m.id));

const groupLevels = (ctx: Ctx, g: StepGroup): string => `${g.first.from} → ${g.steps[g.steps.length - 1]!.to}${g.first.kind === 'astro' ? ` · ${ctx.o.t('dash.newColony')}` : ''}`;
const groupName = (ctx: Ctx, g: StepGroup): string => `${stepWhat(ctx, g.first)} ${groupLevels(ctx, g)}`;

/** The cost printed in resource tokens, as on a board game's upgrade track. */
function costTokens(ctx: Ctx, total: { metal: number; crystal: number; deuterium: number }): HTMLElement {
  const tokens = h('span', 'cost');
  tokens.setAttribute('aria-label', [`${ctx.fmt(total.metal)} M`, `${ctx.fmt(total.crystal)} C`, ...(total.deuterium ? [`${ctx.fmt(total.deuterium)} D`] : [])].join(' · '));
  for (const [k, v] of [['m', total.metal], ['c', total.crystal], ['d', total.deuterium]] as const) {
    if (!v) continue;
    const tk = h('span', '');
    tk.append(resToken(document, k, 12), document.createTextNode(ctx.fmt(v)));
    tokens.append(tk);
  }
  return tokens;
}

/** Planet chips shown before the «+N» of a row in the Investimenti list. */
const CHIPS_SHOWN = 6;

/**
 * A row of the Investimenti list, on the columns of its header: rank, picture and name with the levels, where
 * (planet chips, or the account), the cost per resource, the payback. On a phone the row folds onto three lines.
 */
function investRow(ctx: Ctx, g: StepGroup, i: number): HTMLElement {
  const { t } = ctx.o;
  const m = g.first;
  const row = h('div', 'inv-row');
  row.append(h('span', 'inv-n', String(i + 1)));
  const what = h('div', 'inv-what');
  what.append(ctx.pic(m.id, 28) ?? techIconEl(document, undefined, 28, 'pic'));
  const label = h('div', 'inv-name');
  label.append(h('strong', '', stepWhat(ctx, m)), h('span', 'inv-lv', groupLevels(ctx, g)));
  what.append(label);
  row.append(what);
  const where = h('div', 'inv-where');
  if (m.planetId) {
    const key = `${m.id}:${m.from}:${m.planetId}`;
    const open = investOpen.has(key);
    const more = h('button', 'pl more');
    more.type = 'button';
    more.title = t('dash.showAll');
    more.addEventListener('click', () => {
      investOpen.add(key);
      ctx.redraw();
    });
    const { box, done, count: n } = planetChips(ctx, g, open ? Infinity : CHIPS_SHOWN, more);
    if (done === n) row.classList.add('done');
    where.append(box);
    if (done) where.append(h('span', 'inv-done', t('dash.doneCount', { done, count: n })));
  } else where.append(h('span', 'inv-account', t('dash.account')));
  row.append(where);
  const total = groupTotal(g);
  const cost = h('div', 'inv-cost');
  for (const [k, v] of [['m', total.metal], ['c', total.crystal], ['d', total.deuterium]] as const) {
    const cell = h('span', `inv-res ${k}`);
    if (v) {
      cell.append(resToken(document, k, 12), h('span', '', ctx.fmt(v)));
      cell.setAttribute('aria-label', `${t(`res.${({ m: 'metal', c: 'crystal', d: 'deuterium' } as const)[k]}`)} ${ctx.fmt(v)}`);
    }
    else cell.classList.add('none');
    cost.append(cell);
  }
  row.append(cost, paybackEl(ctx, g));
  return row;
}

/** Summary card: the first 5 investments; the title opens their own tab. */
/** Investments listed on the summary's card. */
const MOVES_SHOWN = 5;

/**
 * What the to-check card needs beyond the rows: the plan items the resources on a body already pay
 * for, and the planets with something worth building (in the plan, or among the best investments shown).
 */
function alertContext(ctx: Ctx, order: AmortStep[]): AlertContext {
  const { o } = ctx;
  const plan = o.store?.get<Plan>(PLAN_KEY, {}) ?? {};
  const queued = o.store?.get<Queued>(QUEUED_KEY, {}) ?? {};
  const text = (items: PlanItem[]) => planLines(items).map((l) => planLineText(l, o.t, o.locale)).join(', ');
  const ready = new Map<number, string>();
  const todo = new Map<number, string>();
  for (const b of ctx.bodies) {
    const items = plan[String(b.id)] ?? [];
    if (!items.length) continue;
    // Resources held for levels queued in the game are not free for the plan.
    const go = readyItems(items, lessReserved(estimateResources(b, o.now), reservedFor(queued, b.id)));
    if (go.length) ready.set(b.id, text(go));
    if (b.type === 'planet') todo.set(b.id, `${o.t('dash.todoPlan')} ${text(items.slice(0, 1))}`);
  }
  // The investments the card beside shows, not the whole list behind it.
  for (const s of groupSteps(order).slice(0, MOVES_SHOWN).flatMap((g) => g.steps)) {
    if (!s.planetId || (s.kind !== 'mine' && s.kind !== 'lfBuilding') || todo.has(s.planetId)) continue;
    todo.set(s.planetId, `${ctx.name(s.id)} ${s.from} → ${s.to}`);
  }
  return { ready, todo };
}

function buildOrderCard(ctx: Ctx, order: AmortStep[]): HTMLElement {
  const { o } = ctx;
  const { t, doc } = o;
  const s = h('div', 'card moves');
  const head = h('h3', '');
  const go = h('button', 'head-toggle');
  go.type = 'button';
  go.title = t('dash.movesOpen');
  go.append(h('span', '', t('dash.moves')), icon(doc, 'next', 14));
  go.addEventListener('click', () => {
    tab = 'investments';
    ctx.redraw();
  });
  head.append(go);
  s.append(head);
  const groups = groupSteps(order).slice(0, MOVES_SHOWN);
  if (!groups.length) s.append(h('p', 'hint', t('dash.movesNone')));
  groups.forEach((g, i) => s.append(groupLine(ctx, g, i)));
  return s;
}

/**
 * The investments tab: one sentence saying how the list is ordered (and what it leaves out), the options behind one
 * button (trade rates, kinds proposed), the pages still to open, then the list as one table, best payback first.
 */
function investmentsTab(parent: HTMLElement, ctx: Ctx): void {
  const { o } = ctx;
  const { t } = o;
  const { side, main } = pair(parent);
  const groups = groupSteps(buildOrder(ctx, 60));
  const best = groups[0];
  if (best) {
    const top = h('div', 'card best');
    top.append(h('span', 'hs', t('dash.fastest')), paybackEl(ctx, best), h('strong', '', groupName(ctx, best)));
    side.append(top);
  }
  const choices = h('div', 'card choices');
  side.append(choices);
  const s = h('div', 'card');
  main.append(s);
  s.append(h('h3', '', t('dash.moves')));
  // On a PC the options are always open; on a phone they stay behind this button, so the list is not pushed down.
  const head = h('div', 'table-head');
  head.append(h('h3', '', t('dash.investOptions')));
  const optsBtn = h('button', 'chip opts-btn');
  optsBtn.type = 'button';
  optsBtn.dataset.key = 'opts';
  optsBtn.setAttribute('aria-expanded', String(investOpts));
  optsBtn.append(icon(o.doc, 'sliders', 14), h('span', '', t('dash.investOptions')));
  optsBtn.addEventListener('click', () => {
    investOpts = !investOpts;
    ctx.redraw();
  });
  head.append(optsBtn);
  choices.append(head);

  const rates = loadRates(o);
  const excluded = loadExclude(o);
  const fmtRate = (v: number) => v.toLocaleString(o.locale, { maximumFractionDigits: 2 });
  const intro = h('p', 'inv-intro');
  intro.append(document.createTextNode(t('dash.investIntro', { rates: [rates.metal, rates.crystal, rates.deuterium].map(fmtRate).join('\u00a0:\u00a0') })));
  if (excluded.length) intro.append(h('span', 'inv-off', ` ${t('dash.investLeftOut', { kinds: excluded.map((k) => t(`dash.invest.${k}`)).join(', ') })}`));
  intro.title = t('dash.movesHint');
  s.append(intro);

  const opts = h('div', 'inv-opts');
  opts.hidden = !investOpts;
  // Trade rates: three plain fields (decimal keyboard on phones), each named by its resource.
  const rateGroup = h('div', 'opt-group');
  rateGroup.append(h('span', 'opt-title', t('dash.ratesTitle')));
  const rateRow = h('div', 'opt-rates');
  (['metal', 'crystal', 'deuterium'] as const).forEach((k, i) => {
    const input = h('input', 'field rate');
    input.type = 'text';
    input.inputMode = 'decimal';
    input.value = String(rates[k]);
    input.dataset.key = `rate:${k}`;
    input.setAttribute('aria-label', `${t('dash.rates')}: ${t(`res.${k}`)}`);
    input.addEventListener('change', () => {
      const v = Number(input.value.replace(',', '.'));
      if (!(v > 0)) {
        input.value = String(loadRates(o)[k]);
        return;
      }
      const next = { ...loadRates(o), [k]: v };
      if (o.store) o.store.set(RATES_KEY, next);
      else sessionRates = next;
      ctx.redraw();
    });
    const field = h('label', 'opt-rate');
    field.append(resToken(document, (['m', 'c', 'd'] as const)[i]!, 14), input);
    if (i) rateRow.append(h('span', 'opt-sep', ':'));
    rateRow.append(field);
  });
  rateGroup.append(rateRow);
  // What the list offers, as InfoCompte's settings: a switch per kind, off = never proposed.
  const kindGroup = h('div', 'opt-group');
  kindGroup.append(h('span', 'opt-title', t('dash.investKinds')));
  const kinds = h('div', 'kinds');
  kinds.setAttribute('role', 'group');
  kinds.setAttribute('aria-label', t('dash.investKinds'));
  for (const k of INVEST_KINDS) {
    const b = h('button', 'kind');
    b.type = 'button';
    b.dataset.key = `kind:${k}`;
    b.setAttribute('aria-pressed', String(!excluded.includes(k)));
    b.append(h('span', 'box'), h('span', '', t(`dash.invest.${k}`)));
    b.addEventListener('click', () => {
      const now = loadExclude(o);
      const next = now.includes(k) ? now.filter((x) => x !== k) : [...now, k];
      if (o.store) o.store.set(EXCLUDE_KEY, next);
      else sessionExclude = next;
      ctx.redraw();
    });
    kinds.append(b);
  }
  kindGroup.append(kinds);
  opts.append(rateGroup, kindGroup);
  choices.append(opts);

  const missing = missingData(ctx);
  if (missing) {
    const todo = h('div', 'card');
    todo.append(h('h3', '', t('dash.toComplete')), missing);
    side.append(todo);
  }
  if (!groups.length) {
    s.append(h('p', 'hint', t('dash.movesNone')));
    return;
  }
  // One table: every figure in its column, read top to bottom, best payback first.
  const list = h('div', 'inv-list');
  const hr = h('div', 'inv-row inv-head');
  // The header only shows the columns (gone on a phone); each row names its own figures.
  hr.setAttribute('aria-hidden', 'true');
  const cost = h('div', 'inv-cost');
  for (const k of ['m', 'c', 'd'] as const) {
    const c = h('span', `inv-res ${k}`);
    c.append(resToken(document, k, 12), h('span', '', t(`res.${({ m: 'metal', c: 'crystal', d: 'deuterium' } as const)[k]}`)));
    cost.append(c);
  }
  hr.append(h('span', 'inv-n', '#'), h('span', 'inv-what', t('dash.colInvest')), h('span', 'inv-where', t('dash.colWhere')), cost, h('span', 'roi', t('dash.colPayback')));
  list.append(hr);
  groups.forEach((g, i) => list.append(investRow(ctx, g, i)));
  s.append(list);
}

function minesTab(parent: HTMLElement, ctx: Ctx): void {
  const { t } = ctx.o;
  const planets = ctx.bodies.filter((b) => b.type === 'planet');
  const s = section(parent, t('dash.tab.mines'), t('dash.minesHint'));
  s.append(
    bodyMatrix(ctx, planets, MINES, {
      foot: 'avg',
      extra: [
        { label: `${t('res.metal')}/${t('dash.dayShort')}`, cls: 'm', value: (b) => ctx.fmt(b.production.metal * 24) },
        { label: `${t('res.crystal')}/${t('dash.dayShort')}`, cls: 'c', value: (b) => ctx.fmt(b.production.crystal * 24) },
        { label: `${t('res.deuterium')}/${t('dash.dayShort')}`, cls: 'd', value: (b) => ctx.fmt(b.production.deuterium * 24) },
      ],
    }),
  );
}

function facilitiesTab(parent: HTMLElement, ctx: Ctx): void {
  const { t } = ctx.o;
  const planets = ctx.bodies.filter((b) => b.type === 'planet');
  const moons = ctx.bodies.filter((b) => b.type === 'moon');
  // Planets, moons or Project Orion's buildings, one at a time (no moons: planets).
  const scope = moons.length || facScope !== 'moon' ? facScope : 'planet';
  const s = scopedCard(parent, ctx, t('dash.tab.facilities'), [
    { key: 'planet', label: t('dash.planets'), icon: 'planet', note: String(planets.length) },
    { key: 'moon', label: t('dash.moons'), icon: 'moon', note: String(moons.length), off: !moons.length },
    { key: 'orion', label: t('dash.orion') },
  ], scope, (k) => { facScope = k; });
  if (scope === 'orion') {
    // Scanner and control centre: accountInfo lists them (seen 2026-12-26); on a server where it does not, the Orion page does.
    const seen = withSeenLevels(planets, ctx.o.seenLevels ?? {}, ORION_FACILITIES);
    s.append(bodyMatrix(ctx, seen, ORION_FACILITIES, { foot: 'avg' }));
    if (seen.some((b) => ORION_FACILITIES.some((id) => b.levels[id] === undefined))) s.append(h('p', 'hint', t('dash.orionNote')));
  } else s.append(scope === 'moon' ? bodyMatrix(ctx, moons, MOON_FACILITIES, { foot: 'avg' }) : bodyMatrix(ctx, planets, PLANET_FACILITIES, { foot: 'avg' }));
}

function lifeformsTab(parent: HTMLElement, ctx: Ctx): void {
  const { o, name } = ctx;
  const { t, doc } = o;
  const planets = ctx.bodies.filter((b) => b.type === 'planet');
  // Lifeforms mix: each planet has its own species (buildings) and its own research per slot.
  const active = new Map(planets.map((p) => [p.id, { b: activeLfBuildings(p), r: activeLfResearch(p, o.lfSlots?.[String(p.id)]) }]));

  // Buildings or research, one at a time, switched in the title row.
  const s = scopedCard(parent, ctx, t('dash.tab.lifeforms'), [
    { key: 'buildings', label: t('dash.lfBuildings') },
    { key: 'research', label: t('dash.lfResearch') },
  ], lfScope, (k) => { lfScope = k; });
  // Said only where a guess is on the page: buildings are always read exactly.
  if (lfScope === 'research' && [...active.values()].some((a) => a.r.some((x) => x.guessed))) s.append(h('p', 'hint', t('dash.lfHint')));
  // Rows = technologies active on at least one planet, columns = planets.
  const table = (pick: (p: OwnBody) => ActiveTech[]) => {
    const ids = [...new Set(planets.flatMap((p) => pick(p).filter((a) => a.level > 0).map((a) => a.id)))].sort(
      (a, b) => a % 100 - b % 100 || a - b,
    );
    if (!ids.length) {
      s.append(h('p', 'hint', t('dash.lfNone')));
      return;
    }
    const wrap = h('div', 'table-wrap');
    const tab = h('table', 'matrix lf');
    // Fixed layout: every planet column as wide as the others, whatever the length of its name.
    tab.style.setProperty('--cols', String(planets.length));
    const cols = h('colgroup');
    cols.append(h('col', 'name-col'), h('col', 'sp-col'), ...planets.map(() => h('col')));
    tab.append(cols);
    const hr = h('tr');
    hr.append(h('th', 'name', t('dash.colTech')), h('th', 'sp', t('dash.colSpecies')));
    for (const p of planets) {
      const th = h('th', 'num col');
      const a = h('a', 'col-name', p.name);
      a.href = `${doc.location?.origin ?? ''}/game/index.php?page=ingame&component=lfresearch&cp=${p.id}`;
      th.append(a);
      th.title = `${p.name} [${p.coords}]${p.species ? ` · ${t(`lf.${p.species}`)}` : ''}`;
      hr.append(th);
    }
    const thead = h('thead');
    thead.append(hr);
    tab.append(thead);
    const tbody = h('tbody');
    for (const id of ids) {
      const tr = h('tr');
      const sp = speciesOf(id);
      const cell = h('td', 'name tech');
      const label = h('span', 'tech-label');
      // A picture never seen keeps its square, so the names stay in one column.
      // 22px pictures and tight cells: 18 research rows fit one screen.
      label.append(ctx.pic(id, 22) ?? techIconEl(doc, undefined, 22, 'pic'));
      label.append(h('span', '', name(id)));
      cell.title = name(id);
      cell.append(label);
      // The species in a column of its own, as a chip in its colour: the rows of one species read together.
      const spCell = h('td', 'sp');
      if (sp) {
        spCell.append(h('span', `sp-chip sp-${sp}`, t(`lf.${sp}`)));
        spCell.title = t(`lf.${sp}`);
      }
      tr.append(cell, spCell);
      const on = planets.map((p) => pick(p).find((a) => a.id === id));
      const values = on.flatMap((a) => (a ? [a.level] : []));
      const max = bestLevel(values);
      on.forEach((a) => {
        const cell = levelCell(a?.level ?? 0, max);
        if (a?.guessed) {
          cell.classList.add('guess');
          cell.title = t('dash.lfGuess');
        }
        tr.append(cell);
      });
      tbody.append(tr);
    }
    tab.append(tbody);
    wrap.append(tab);
    s.append(wrap);
  };
  table(lfScope === 'research' ? (p) => active.get(p.id)!.r : (p) => active.get(p.id)!.b);
}

/**
 * A card whose title row carries a switch between two pages of it (Pianeti / Lune, Edifici / Ricerche):
 * one page at a time keeps the window within one screen. Returns the card, the switch already in its head.
 */
function scopedCard<K extends string>(
  parent: HTMLElement,
  ctx: Ctx,
  title: string,
  options: { key: K; label: string; icon?: 'planet' | 'moon'; note?: string; off?: boolean }[],
  current: K,
  onPick: (key: K) => void,
): HTMLElement {
  const s = h('div', 'card');
  parent.append(s);
  const head = h('div', 'table-head');
  head.append(h('h3', '', title));
  const seg = h('div', 'seg');
  seg.setAttribute('role', 'group');
  seg.setAttribute('aria-label', title);
  for (const opt of options) {
    const b = h('button', '');
    b.type = 'button';
    b.dataset.scope = opt.key;
    b.disabled = !!opt.off;
    b.setAttribute('aria-pressed', String(current === opt.key));
    if (opt.icon) b.append(icon(ctx.o.doc, opt.icon, 14, 'seg-ico'));
    b.append(h('span', '', opt.label));
    if (opt.note !== undefined) b.append(h('i', 'mono', opt.note));
    b.addEventListener('click', () => {
      if (current === opt.key) return;
      onPick(opt.key);
      ctx.redraw();
    });
    seg.append(b);
  }
  head.append(seg);
  s.append(head);
  return s;
}

/** Ships or defences of the planets, or of the moons: one page each, switched on top. */
function unitsTab(parent: HTMLElement, ctx: Ctx, ids: readonly number[], ships: boolean): void {
  const { t } = ctx.o;
  const title = t(ships ? 'dash.tab.ships' : 'dash.tab.defence');
  const s = h('div', 'card');
  parent.append(s);
  const head = h('div', 'table-head');
  head.append(h('h3', '', title));
  const of = (type: 'planet' | 'moon') => ctx.bodies.filter((b) => b.type === type && ids.some((id) => level(b, id) > 0));
  const value = (list: OwnBody[]) => list.reduce((sum, b) => sum + unitsValue(b, ids).value, 0);
  const seg = h('div', 'seg');
  seg.setAttribute('role', 'group');
  seg.setAttribute('aria-label', title);
  for (const type of ['planet', 'moon'] as const) {
    const list = of(type);
    const b = h('button', '');
    b.type = 'button';
    b.dataset.scope = type;
    b.setAttribute('aria-pressed', String(unitScope === type));
    b.append(icon(ctx.o.doc, type, 14, 'seg-ico'), h('span', '', t(type === 'planet' ? 'dash.planets' : 'dash.moons')), h('i', 'mono', list.length ? ctx.fmt(value(list)) : '—'));
    b.addEventListener('click', () => {
      unitScope = type;
      ctx.redraw();
    });
    seg.append(b);
  }
  head.append(seg);
  s.append(head);
  const bodies = of(unitScope);
  // Only the units someone here owns: an empty column is noise.
  const shown = ids.filter((id) => bodies.some((b) => level(b, id) > 0));
  if (!shown.length) {
    s.append(h('p', 'hint', t('dash.unitsNone')));
    return;
  }
  s.append(bodyMatrix(ctx, bodies, shown, { units: true, foot: 'sum', extra: [{ label: t('dash.valueMsu'), value: (b) => ctx.fmt(unitsValue(b, shown).value) }] }));
}

/**
 * Picks one planet or moon, as the destination list of the fleet bar does: one row per position,
 * the planet on the left and its moon on the right; bodies outside `ids` are shown but off.
 */
/** `none`: a first row standing for no single body (onPick(null)), shown on the button while `current` is null. */
function bodyPicker(ctx: Ctx, ids: Set<number>, current: OwnBody | null, onPick: (id: number | null) => void, none?: string): HTMLElement {
  const { doc, t } = ctx.o;
  return sharedPicker(doc, {
    bodies: ctx.bodies.map((b) => ({ id: b.id, name: b.name, coords: b.coords, moon: b.type === 'moon' })),
    current: current?.id ?? null,
    enabled: ids,
    moonWord: t('dash.moon'),
    label: t('dash.moon'),
    ...(none !== undefined ? { none } : {}),
    // The picker opens the row: lined up on its left edge, the list stays inside the window.
    align: 'left',
    onPick: (id) => {
      if (id !== null || none !== undefined) onPick(id);
    },
  });
}

/** Rottamatore: the planet whose storage takes the return, chosen once (null = automatic). */
const SCRAP_STORE_KEY = 'dash.scrapStore';
let sessionScrapStore: number | null = null;
const loadScrapStore = (o: DashboardOptions): number | null => (o.store ? o.store.get<number | null>(SCRAP_STORE_KEY, null) : sessionScrapStore);
const saveScrapStore = (o: DashboardOptions, id: number | null) => {
  if (o.store) o.store.set(SCRAP_STORE_KEY, id);
  else sessionScrapStore = id;
};

function scrapTab(parent: HTMLElement, ctx: Ctx): void {
  const { t } = ctx.o;
  const units = [...SHIPS, ...DEFENCES.filter((id) => id < 500)];
  const owners = ctx.bodies.filter((b) => units.some((id) => level(b, id) > 0));
  if (!owners.length) {
    section(parent, t('dash.tab.scrap'), t('dash.scrapHint')).append(h('p', 'hint', t('dash.unitsNone')));
    return;
  }
  const { side, main } = pair(parent);
  // What comes back stays in sight on the left while the amounts are typed on the right.
  side.parentElement!.classList.add('scrap-card');
  const s = section(main, t('dash.tab.scrap'), t('dash.scrapHint'));
  s.append(h('p', 'inv-intro', t('dash.scrapIntro')));
  if (!owners.some((b) => b.id === scrapBody)) scrapBody = owners[0]!.id;
  // One body's units, or the whole fleet as one: every planet's and moon's ships, without what cannot fly
  // (solar satellites, crawlers) and without defences, which stay where they are built.
  const united = scrapUnited;
  const body = united ? null : owners.find((b) => b.id === scrapBody)!;
  const have = (id: number) => (body ? level(body, id) : ctx.bodies.reduce((n, b) => n + level(b, id), 0));
  const shown = units.filter((id) => have(id) > 0 && (!united || (id < 400 && id !== 212 && id !== 217)));
  // The storage that takes the return: the planet chosen once, else the source planet (a moon's own planet,
  // a moon has no storage), else for the whole fleet the first planet.
  const planets = ctx.bodies.filter((b) => b.type === 'planet');
  const autoStore = body ? (body.type === 'planet' ? body : planets.find((p) => p.coords === body.coords) ?? body) : planets[0] ?? owners[0]!;
  const chosenStore = planets.find((p) => p.id === loadScrapStore(ctx.o)) ?? null;
  const storeBody = chosenStore ?? autoStore;

  const bar = h('div', 'scrap-bar');
  const pick = bodyPicker(ctx, new Set(owners.map((b) => b.id)), body, (id) => {
    scrapUnited = id === null;
    if (id !== null) scrapBody = id;
    ctx.redraw();
  }, t('dash.scrapUnited'));
  const storePick = bodyPicker(ctx, new Set(planets.map((p) => p.id)), chosenStore, (id) => {
    saveScrapStore(ctx.o, id);
    ctx.redraw();
  }, t('dash.scrapStoreAuto', { name: autoStore.name }));
  const rateLabel = h('label', 'field-label');
  const rate = h('input', 'field rate');
  rate.type = 'number';
  rate.min = '35';
  rate.max = String(SCRAP_MAX);
  rate.step = '1';
  rate.value = String(scrapRate);
  rate.setAttribute('aria-label', t('dash.scrapRate'));
  rateLabel.append(rate, h('span', '', '%'));
  const quick = h('span', 'scrap-rates');
  quick.setAttribute('role', 'group');
  quick.setAttribute('aria-label', t('dash.scrapRate'));
  const quickBtns = SCRAP_RATES.map((v) => {
    const b = h('button', 'chip rate-chip', `${v}%`);
    b.type = 'button';
    b.dataset.rate = String(v);
    b.addEventListener('click', () => {
      rate.value = String(v);
      update();
    });
    return b;
  });
  quick.append(...quickBtns);
  const all = h('button', 'chip', t('dash.scrapAll'));
  all.type = 'button';
  const none = h('button', 'chip', t('dash.scrapNone'));
  none.type = 'button';
  // Three labelled groups: where, at which rate, how many.
  const group = (title: string, ...items: HTMLElement[]) => {
    const g = h('div', 'scrap-group');
    g.append(h('span', 'opt-title', title));
    const row = h('div', 'scrap-row');
    row.append(...items);
    g.append(row);
    return g;
  };
  bar.append(group(t('dash.scrapFrom'), pick), group(t('dash.scrapStore'), storePick), group(t('dash.scrapRate'), quick, rateLabel), group(t('dash.scrapPickAll'), all, none));
  bar.classList.add('card');

  // Ships, then defences.
  // Every typed amount lives in its input and the total below sums both columns.
  const inputs = new Map<number, HTMLInputElement>();
  const outs = new Map<number, HTMLElement[]>();
  const picks = new Map<number, HTMLButtonElement>();
  const unitTable = (list: readonly number[], title: string): HTMLElement | null => {
    const owned = list.filter((id) => (shown as readonly number[]).includes(id));
    if (!owned.length) return null;
    const wrap = h('div', 'table-wrap');
    const table = h('table', 'scrap');
    const hr = h('tr');
    for (const [label, cls] of [[title, ''], [t('dash.owned'), 'num'], [t('dash.toScrap'), 'num'], [t('res.metal'), 'num ret'], [t('res.crystal'), 'num ret'], [t('res.deuterium'), 'num ret']] as const) hr.append(h('th', cls, label));
    const thead = h('thead');
    thead.append(hr);
    table.append(thead);
    const tbody = h('tbody');
    for (const id of owned) {
      const n = have(id);
      const tr = h('tr');
      const nameCell = h('td', 'unit');
      // The picture and the name are one button: all of this unit, or none again.
      const label = h('button', 'unit-label');
      label.type = 'button';
      label.title = `${ctx.name(id)} · ${t('dash.scrapPick')}`;
      const p = ctx.pic(id, 28);
      if (p) label.append(p);
      label.append(h('span', '', ctx.name(id)));
      picks.set(id, label);
      nameCell.append(label);
      tr.append(nameCell, h('td', 'num mono', count(n)));
      const qty = h('input', 'field qty');
      qty.type = 'number';
      qty.min = '0';
      qty.max = String(n);
      qty.value = '0';
      qty.setAttribute('aria-label', ctx.name(id));
      inputs.set(id, qty);
      const qCell = h('td', 'num');
      qCell.append(qty);
      tr.append(qCell);
      const cells = [h('td', 'num mono m ret'), h('td', 'num mono c ret'), h('td', 'num mono d ret')];
      outs.set(id, cells);
      tr.append(...cells);
      tbody.append(tr);
    }
    table.append(tbody);
    wrap.append(table);
    return wrap;
  };
  const cols = h('div', 'scrap-cols');
  for (const part of [unitTable(units.filter((id) => id < 400), t('dash.tab.ships')), unitTable(units.filter((id) => id >= 400), t('dash.tab.defence'))]) if (part) cols.append(part);
  s.append(cols);
  // The total of both columns under them: one field per resource, with what the body's storage makes of it.
  const RES = ['metal', 'crystal', 'deuterium'] as const;
  const totalCells = [h('b', 'mono m'), h('b', 'mono c'), h('b', 'mono d')];
  const storeCells = RES.map(() => h('span', 'store'));
  const msuCell = h('b', 'mono msu');
  const totalLine = h('div', 'scrap-total card');
  RES.forEach((k, i) => {
    const cell = h('div', 'part');
    const top = h('span', 'part-head');
    top.append(resToken(document, (['m', 'c', 'd'] as const)[i]!, 14), h('small', '', t(`res.${k}`)));
    cell.append(top, totalCells[i]!, storeCells[i]!);
    totalLine.append(cell);
  });
  const sumCell = h('div', 'part sum');
  sumCell.append(h('span', 'part-head', t('dash.total')), msuCell, h('span', 'store', t('dash.scrapStoreNote')));
  totalLine.append(sumCell);
  side.append(totalLine, bar);

  const update = () => {
    scrapRate = Math.min(SCRAP_MAX, Math.max(35, Number(rate.value) || 35));
    for (const b of quickBtns) b.setAttribute('aria-pressed', String(Number(b.dataset.rate) === scrapRate));
    const amounts: Record<number, number> = {};
    for (const [id, input] of inputs) {
      const n = Math.min(have(id), Math.max(0, Math.floor(Number(input.value) || 0)));
      amounts[id] = n;
      picks.get(id)!.setAttribute('aria-pressed', String(n === have(id)));
      const r = scrapReturn({ [id]: n }, scrapRate);
      const [m, c, d] = outs.get(id)!;
      m!.textContent = n ? ctx.fmt(r.metal) : '·';
      c!.textContent = n ? ctx.fmt(r.crystal) : '·';
      d!.textContent = n ? ctx.fmt(r.deuterium) : '·';
    }
    const total = scrapReturn(amounts, scrapRate);
    totalCells[0]!.textContent = ctx.fmt(total.metal);
    totalCells[1]!.textContent = ctx.fmt(total.crystal);
    totalCells[2]!.textContent = ctx.fmt(total.deuterium);
    msuCell.textContent = `${ctx.fmt(msu(total))} MSU`;
    // Does it fit the chosen storage? The estimated stock now plus the return, against today's capacity.
    const fit = storageAfter(storeBody, ctx.o.now, total);
    RES.forEach((k, i) => {
      const f = fit[k];
      const cell = storeCells[i]!;
      cell.classList.remove('over');
      cell.removeAttribute('title');
      if (!total[k] || !f.cap) cell.textContent = '';
      else if (f.after <= f.cap) cell.textContent = t('dash.storeFits', { after: ctx.fmt(f.after), cap: ctx.fmt(f.cap) });
      else {
        cell.classList.add('over');
        cell.textContent = f.need === null ? t('dash.storeOver', { after: ctx.fmt(f.after), cap: ctx.fmt(f.cap) })
          : f.level === null ? t('dash.storeNeedNew', { need: f.need }) : t('dash.storeNeed', { need: f.need, level: f.level });
        cell.title = t('dash.storeFits', { after: ctx.fmt(f.after), cap: ctx.fmt(f.cap) });
      }
    });
  };
  for (const [id, input] of inputs) {
    input.addEventListener('input', update);
    // Leaving the field: an amount past what is there (or below zero) is written back as the amount used.
    input.addEventListener('change', () => {
      const n = Math.min(have(id), Math.max(0, Math.floor(Number(input.value) || 0)));
      if (String(n) !== input.value) input.value = String(n);
    });
  }
  for (const [id, label] of picks) {
    label.addEventListener('click', () => {
      const input = inputs.get(id)!;
      input.value = Number(input.value) === have(id) ? '0' : String(have(id));
      update();
    });
  }
  rate.addEventListener('input', update);
  all.addEventListener('click', () => {
    for (const [id, input] of inputs) input.value = String(have(id));
    update();
  });
  none.addEventListener('click', () => {
    for (const input of inputs.values()) input.value = '0';
    update();
  });
  update();
}
