/**
 * Cost panel on the game's technology pages: when the player opens a building, research, ship
 * or defence, the game's details panel gets a "Pianifica" box with
 * - the cost of any later level (‹ ›), the cumulative cost from the next level to that one,
 * - what is missing against the resources on this planet or moon,
 * - the build time of that level and of the whole range,
 * - "Aggiungi al piano", which stores those levels in the construction plan.
 * Precedent: OGLight's TechManager panel and todolist (MIT, © 2019 Oz).
 *
 * COMPLIANCE: reads the panel the game itself loaded; no request, no game action. The panel
 * is watched with a MutationObserver instead of replacing the game's technologyDetails.
 */
import { whenQuiet } from '../../core/when';
import { rememberTechIcons } from '../../data/tech-icons';
import { iasProduction } from '../../engines/orion';
import { metalPackages, msu } from '../../engines/account';
import { phalanxRange, phalanxSpans } from '../../engines/phalanx';

/** The interstellar anomaly scanner (Project Orion). */
const IAS = 45;
const PHALANX = 42;
import { icon } from '../../core/icons';
import { resIconSvg } from '../../core/res-icons';
import type { Store } from '../../core/storage';
import { formatEnd, formatUnits, groupInt, groupWhileTyping } from '../../core/format';
import { levelsOf, readTechDetails, readTechList, type TechDetails } from '../../data/tech-details';
import {
  isLevelled,
  LAB_NEEDED,
  levelCost,
  researchNetwork,
  matchShownLevel,
  missing,
  rangeCost,
  scaleCost,
  scaleDuration,
  techKind,
  type Cost,
} from '../../engines/tech';
import { extraConsumption, perSatellite, satellitesFor, type SatelliteBook } from '../../engines/energy';
import { addToPlan, holdQueued, inPlan, isResearch, PLAN_KEY, prune, QUEUED_KEY, queuedLevel, queueKindOf, removeFromPlan, settlePlan, startBuild, type Plan, type PlanItem, type Queued, type QueueKind } from '../../engines/planner';
import { QUEUES_KEY, type QueueSnapshot } from '../../data/queues';
import { TECH_CSS } from './style';
import type { T } from '../../core/i18n';
import { el } from '../../core/dom';


export interface TechOptions {
  doc: Document;
  store: Store;
  bodyId: number;
  t: T;
  locale: string;
  /** Resources on this body now (the game's resource bar). */
  have: () => { metal: number; crystal: number; deuterium: number } | null;
  /** Energy balance of this body now (the game's resource bar), signed. */
  energy: () => number | null;
  /** Max temperature of this planet (planet list), null on a moon. */
  maxTemp: number | null;
  /** Called after the plan changes (planet menu badge). */
  onPlanChange?: () => void;
  /** Research labs from the last sync: this planet's, the other planets', and the network level. */
  labs?: () => { here: number; others: number[]; irn: number } | null;
  /** The account's metal production per day (last sync): the value of a Metal Package. */
  metalPerDay?: () => number | null;
  /** Sensor Phalanx: the player's range bonus (Discoverer) and the galaxy's shape. */
  phalanx?: () => { bonus: number; systems: number; round: boolean } | null;
  /** True: nothing is drawn, the plan still follows what is built (Orion's look switched off). */
  quiet?: () => boolean;
  /** The technology list arrives after the page, inside a tab (Project Orion's control centre). */
  late?: boolean;
}

const RES = [
  ['metal', 'm'],
  ['crystal', 'c'],
  ['deuterium', 'd'],
  ['energy', 'e'],
] as const;

/** "Nothing missing": a drawn check (or a dash when the stock is unknown). */
function okCell(doc: Document, have: unknown, cls: string): HTMLElement {
  const c = el(doc, 'span', cls, have ? '' : '—');
  if (have) c.append(icon(doc, 'check', 12));
  return c;
}

export function formatDuration(ms: number): string {
  let s = Math.max(1, Math.round(ms / 1000));
  const parts: string[] = [];
  for (const [size, unit] of [
    [604800, 'w'],
    [86400, 'd'],
    [3600, 'h'],
    [60, 'm'],
    [1, 's'],
  ] as const) {
    if (s >= size || (unit === 's' && !parts.length)) {
      parts.push(`${Math.floor(s / size)}${unit}`);
      s %= size;
    }
    if (parts.length === 3) break;
  }
  return parts.join(' ');
}

export const loadPlan = (store: Store): Plan => store.get<Plan>(PLAN_KEY, {});

/** Energy of one solar satellite per planet, read on the game's satellite panel. */
export const SAT_KEY = 'satEnergy';
const SATELLITE = 212;

/**
 * Levelled tech: where the panel starts, the bonus the game applied and the level the game's own figures
 * (cost, time) are about. A research under way shows its own level, which can no longer be started: the
 * panel starts on the one after it, at the same bonus (Nicola: 25 → 26 running showed 25 → 26, not 26 → 27).
 */
function startLevel(details: TechDetails, listLevel: number | undefined, built: number | undefined): { level: number; discount: number; shown: number } {
  const candidates = [details.panelLevel ?? 0, (details.panelLevel ?? 0) + 1, (listLevel ?? 0) + 1, (built ?? 0) + 1];
  const match = matchShownLevel(details.id, candidates, details.shown);
  if (!match) {
    const level = (listLevel ?? details.panelLevel ?? 0) + 1;
    return { level, discount: 0, shown: level };
  }
  const running = listLevel !== undefined && built !== undefined && listLevel > built;
  return { level: running ? Math.max(match.level, listLevel + 1) : match.level, discount: match.discount, shown: match.level };
}

function button(doc: Document, cls: string, html: string, title: string, onClick: () => void): HTMLButtonElement {
  const b = el(doc, 'button', cls);
  b.type = 'button';
  b.innerHTML = html;
  b.title = title;
  b.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    onClick();
  });
  return b;
}

/** Most units one shipyard order can take (the game's field has five digits). */
const QUEUE_MAX = 99_999;

const ICON = {
  minus: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M6 12h12"/></svg>',
  plus: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M6 12h12M12 6v12"/></svg>',
  check: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
  time: '<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/></svg>',
  energy: '<svg viewBox="0 0 24 24" width="12" height="12" fill="currentColor"><path d="M13 2L4 14h7l-1 8 9-12h-7z"/></svg>',
  start: '<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M4 12a8 8 0 1 0 2.3-5.7"/><path d="M4 4v5h5"/></svg>',
  sat: '<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><rect x="9" y="9" width="6" height="6" rx="1"/><path d="M2 9h5v6H2zM17 9h5v6h-5zM7 12h2M15 12h2M12 9V5"/></svg>',
  lab: '<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 3h6M10 3v6l-5.5 9.5A1.6 1.6 0 0 0 5.9 21h12.2a1.6 1.6 0 0 0 1.4-2.5L14 9V3"/><path d="M7.5 15h9"/></svg>',
  radar: '<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><path d="M12 12l6-6"/></svg>',
  pack: '<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4"/></svg>',
  pop: '<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="9" cy="8" r="3.2"/><path d="M3 20c.6-3.6 3-5.5 6-5.5s5.4 1.9 6 5.5"/><path d="M16 5.2a3.2 3.2 0 0 1 0 5.8M18.5 15c1.5.9 2.3 2.6 2.6 5"/></svg>',
};

interface View {
  /** Column heads after the resource column. */
  heads: string[];
  /** Values per column, per row key. */
  cols: { cost: Cost; cls?: string; short?: boolean }[];
}

/** Resource symbol before each row name: the same drawing as the planet menu and the inbox. */
const ROW_ICON: Record<(typeof RES)[number][0], string> = {
  metal: resIconSvg('metal', 12),
  crystal: resIconSvg('crystal', 12),
  deuterium: resIconSvg('deuterium', 12),
  energy: '<svg viewBox="0 0 24 24" width="12" height="12" fill="currentColor"><path d="M13 2L4 14h7l-1 8 9-12h-7z"/></svg>',
};

/**
 * The cost grid, a ledger: one row per resource and a total row (MSU), one column per view
 * (level, range, missing). Words in Arial, numbers in the mono face of the planet menu; the
 * missing column is a tinted band, red where something lacks.
 */
function grid(o: TechOptions, view: View, have: boolean): HTMLElement {
  const { doc, t, locale } = o;
  const g = el(doc, 'div', 'fut-tp-grid');
  g.style.gridTemplateColumns = `minmax(0, auto) repeat(${view.cols.length}, minmax(0, 1fr))`;
  const band = (col: View['cols'][number]) => (col.short ? (msu(col.cost) > 0 ? ' fut-tp-miss' : ' fut-tp-miss fut-tp-none') : '');
  g.append(el(doc, 'span', 'fut-tp-h'));
  view.heads.forEach((h, i) => g.append(el(doc, 'span', `fut-tp-h${band(view.cols[i]!)}`, h)));
  const rows = RES.filter(([key]) => view.cols.some((c) => !c.short && c.cost[key] > 0));
  const cell = (value: number, cls: string) => {
    const c = el(doc, 'span', `fut-tp-v ${cls}`, value ? formatUnits(value, locale) : '—');
    c.title = Math.round(value).toLocaleString(locale);
    return c;
  };
  for (const [key, cls] of rows) {
    const k = el(doc, 'span', `fut-tp-k fut-${cls}`);
    k.innerHTML = ROW_ICON[key];
    k.append(el(doc, 'span', '', t(`tech.res.${key}`)));
    g.append(k);
    for (const col of view.cols) {
      if (!col.short) g.append(cell(col.cost[key], col.cls ?? ''));
      else if (key === 'energy') g.append(el(doc, 'span', `fut-tp-v${band(col)}`));
      else if (col.cost[key] > 0) g.append(cell(-col.cost[key], `fut-tp-short${band(col)}`));
      else g.append(okCell(doc, have, `fut-tp-v fut-tp-ok${band(col)}`));
    }
  }
  g.append(el(doc, 'span', 'fut-tp-k fut-tp-msu fut-tp-total', 'MSU'));
  for (const col of view.cols) {
    const v = msu(col.cost);
    if (col.short) g.append(v > 0 ? cell(-v, `fut-tp-short fut-tp-msu fut-tp-total${band(col)}`) : okCell(doc, have, `fut-tp-v fut-tp-ok fut-tp-msu fut-tp-total${band(col)}`));
    else g.append(cell(v, `${col.cls ?? ''} fut-tp-msu fut-tp-total`));
  }
  return g;
}

function chip(doc: Document, icon: string, text: string, title: string, cls = ''): HTMLElement {
  const c = el(doc, 'span', `fut-tp-chip ${cls}`.trim());
  c.innerHTML = icon;
  c.append(el(doc, 'span', '', text));
  c.title = title;
  return c;
}

/** What a cost is worth in Metal Packages (one day of the account's metal production each, at 3:2:1). */
function packChip(o: TechOptions, cost: Cost, gap: Cost | null): HTMLElement | null {
  const day = o.metalPerDay?.() ?? null;
  const n = day === null ? null : metalPackages(cost, day);
  if (n === null || day === null) return null;
  const fmt = (x: number) => (x < 0.05 ? `<${(0.1).toLocaleString(o.locale)}` : x.toLocaleString(o.locale, { maximumFractionDigits: x < 10 ? 1 : 0, minimumFractionDigits: x < 10 ? 1 : 0 }));
  const v = fmt(n);
  let title = o.t('tech.packs', { msu: groupInt(Math.round(msu(cost)), o.locale), n: v, day: groupInt(Math.round(day), o.locale) });
  const c = chip(o.doc, ICON.pack, o.t('tech.packsShort', { n: v }), title, 'fut-tp-pack');
  // Beside the total (asked by Nicola, 2026-12-06): the part still missing on this planet, when there is one,
  // short and in the colour of the ledger's «Mancano» column (issue 373); the sentence stays in the tooltip.
  const short = gap ? msu(gap) : 0;
  if (short > 0) {
    const m = fmt(short / day);
    c.lastElementChild?.append(' · ', el(o.doc, 'span', 'fut-tp-pack-gap', m.startsWith('<') ? m : `-${m}`));
    title += `\n${o.t('tech.packsGap', { msu: groupInt(Math.round(short), o.locale), m })}`;
    c.title = title;
  }
  return c;
}

/**
 * The panel has the height the game gives it: chips that wrap past its foot would hide under the game's
 * description (issue 373). First the ledger's rows tighten; if the chips still spill, the panel grows by
 * what is left and the description moves down as much (style.ts, --fut-tp-spill). Without layout
 * (panel not on the page yet) nothing changes: the panel calls this again once placed.
 */
function makeRoom(root: HTMLElement, box: HTMLElement): void {
  box.classList.remove('fut-tp-tight');
  root.style.removeProperty('--fut-tp-spill');
  root.classList.remove('fut-tp-spill');
  const row = box.querySelector<HTMLElement>('.fut-tp-chips');
  if (!row) return;
  // Measured against the game's box, which is what cuts them off (overflow: hidden).
  const foot = box.parentElement ?? box;
  const spill = () => Math.ceil(row.getBoundingClientRect().bottom - foot.getBoundingClientRect().bottom);
  if (spill() <= 0) return;
  box.classList.add('fut-tp-tight');
  const left = spill();
  if (left <= 0) return;
  root.style.setProperty('--fut-tp-spill', `${left}px`);
  root.classList.add('fut-tp-spill');
}

/** The build time, followed by the hour it would end if started now (read when the panel is drawn). */
function timeChip(o: { doc: Document; t: TechOptions['t']; locale: string }, text: string, totalMs: number, title: string): HTMLElement {
  const now = Date.now();
  const end = now + totalMs;
  const c = chip(o.doc, ICON.time, `${text} → ${formatEnd(end, now, o.locale)}`, title);
  c.title = `${title}\n${o.t('tech.endIfNow', { time: new Date(end).toLocaleString(o.locale, { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) })}`;
  return c;
}

/**
 * The build time beside the costs, in the room the game leaves free over its button (Nicola, 2026-12-14):
 * the time of the level shown, the sum of the levels picked, the day it would end if started now. On
 * its own lines, so a long time never pushes the chips onto a row the panel has no room for.
 */
function timeBlock(o: { doc: Document; t: TechOptions['t']; locale: string }, one: string, sum: string | null, totalMs: number, title: string): HTMLElement {
  const now = Date.now();
  const end = now + totalMs;
  const b = el(o.doc, 'div', 'fut-tp-when');
  const head = el(o.doc, 'span', 'fut-tp-when-t');
  head.innerHTML = ICON.time;
  head.append(el(o.doc, 'span', '', one));
  b.append(head);
  if (sum) b.append(el(o.doc, 'span', 'fut-tp-when-sum', `Σ ${sum}`));
  b.append(el(o.doc, 'span', 'fut-tp-when-end', `→ ${formatEnd(end, now, o.locale)}`));
  b.title = `${title}\n${o.t('tech.endIfNow', { time: new Date(end).toLocaleString(o.locale, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) })}`;
  return b;
}

/**
 * The game's own extra lines, kept as small chips. Buildings, research and lifeform pages
 * carry different ones (energy, possible start, population, lab levels…): every line of
 * the game's list becomes a chip, except the build time, which the panel computes.
 */
function gameChips(doc: Document, details: TechDetails): HTMLElement[] {
  const out: HTMLElement[] = [];
  const icons: Record<string, string> = {
    additional_energy_consumption: ICON.energy,
    energy_consumption: ICON.energy,
    possible_build_start: ICON.start,
  };
  for (const li of Array.from(details.root.querySelectorAll<HTMLElement>('.content .information > ul > li'))) {
    if (li.classList.contains('build_duration')) continue;
    const value = li.querySelector<HTMLElement>('.value');
    const text = (value?.textContent ?? li.textContent ?? '').replace(/\s+/g, ' ').trim();
    if (!text) continue;
    const label = li.querySelector('strong')?.textContent?.replace(/\s+/g, ' ').trim() ?? '';
    const why = value?.getAttribute('data-tooltip-title') ?? value?.getAttribute('title') ?? '';
    const cls = Array.from(li.classList).find((c) => icons[c]) ?? '';
    const shown = cls.includes('energy') ? `-${text}` : value ? text : text.replace(label, '').trim();
    out.push(chip(doc, icons[cls] ?? '', shown, [label, why].filter(Boolean).join(' '), cls.includes('energy') ? 'fut-tp-energy' : cls ? 'fut-tp-start' : ''));
  }
  return out;
}

/**
 * The satellite panel says what the satellites give on this planet: kept, so the mine panels
 * of this planet (and, as an estimate, of the others) can count satellites.
 */
function learnSatellite(o: TechOptions, details: TechDetails): void {
  const p = details.energyProduction;
  if (details.id !== SATELLITE || !p) return;
  const perUnit = p.count > 0 ? p.total / p.count : (p.next ?? 0);
  if (perUnit <= 0) return;
  const book = o.store.get<SatelliteBook>(SAT_KEY, {});
  book[String(o.bodyId)] = { perUnit, maxTemp: o.maxTemp, at: Date.now() };
  o.store.set(SAT_KEY, book);
}

/** URL parameter the mine chip's link carries: the satellites to type in on the shipyard. */
const SAT_PARAM = 'futSat';

/**
 * Types `n` in the game's amount field, as the player would: the game's own checks (max) and
 * our panel follow it. COMPLIANCE: only fills the form; building stays the player's click on
 * "Costruisci" (AGENTS.md §1.1).
 */
function fillAmount(input: HTMLInputElement, n: number): void {
  input.value = String(n);
  for (const type of ['input', 'change', 'keyup']) input.dispatchEvent(new Event(type, { bubbles: true }));
}

/** Satellites asked by the link of a mine chip, on the shipyard page it opened. Read once per page. */
let askedSatellites: number | null | undefined;
function takeAskedSatellites(doc: Document): number | null {
  if (askedSatellites === undefined) {
    const n = Number(new URL(doc.location?.href ?? 'http://x/').searchParams.get(SAT_PARAM));
    askedSatellites = Number.isInteger(n) && n > 0 ? n : null;
  }
  const n = askedSatellites;
  askedSatellites = null;
  return n;
}

/**
 * "N sat · energy": satellites that bring the balance back to zero after `need` more energy.
 * A click types N in the satellite's amount field: on the satellite panel directly; from a mine
 * it opens the satellite on the resources page (the game's own tile when it is on this page,
 * else a plain link to that page) and types N there.
 * Null when none are needed.
 */
/**
 * Sensor Phalanx: the systems it sees from this moon now, and at the level picked; the tooltip lists every
 * level from the built one to the highest of the picked one and this moon's plan (asked by Nicola, 2026-12-06).
 */
function phalanxChip(o: TechOptions, built: number, to: number): HTMLElement | null {
  const shape = o.phalanx?.();
  const coords = o.doc.querySelector('meta[name="ogame-planet-coordinates"]')?.getAttribute('content')?.split(':').map(Number) ?? [];
  const [galaxy, system] = coords;
  if (!shape || !galaxy || !system) return null;
  const planned = Math.max(0, ...(loadPlan(o.store)[String(o.bodyId)] ?? []).filter((x) => x.id === PHALANX).map((x) => x.level ?? 0));
  const last = Math.max(to, planned);
  const range = (level: number) => phalanxRange(level, shape.bonus);
  const spans = (level: number) => phalanxSpans(system, range(level), shape.systems, shape.round).map((x) => `${galaxy}:${x.from}–${x.to}`).join(' · ');
  const lines = [o.t('tech.phalanx', { coords: coords.join(':') })];
  if (shape.bonus > 0) lines.push(o.t('tech.phalanxBonus', { pct: Math.round(shape.bonus * 100) }));
  // From the built level up; a long plan shows its first and last levels only.
  const levels = Array.from({ length: last - built + 1 }, (_, i) => built + i).filter((l) => l > 0);
  const shown = levels.length > 12 ? [...levels.slice(0, 10), levels[levels.length - 1]!] : levels;
  for (const l of shown) {
    const tag = l === built ? o.t('tech.phalanxNow') : l > to ? o.t('tech.phalanxPlan') : '';
    lines.push(`${o.t('tech.phalanxLevel', { level: l })}: ${o.t('tech.phalanxSystems', { n: range(l) })} (${spans(l)})${tag ? ` · ${tag}` : ''}`);
  }
  const text = o.t('tech.phalanxShort', { from: range(built), to: range(to) });
  return chip(o.doc, ICON.radar, text, lines.join('\n'), 'fut-tp-phx');
}

/** Research: the lab levels that work on it here, this lab plus the ones the network links. */
function labChip(o: TechOptions, id: number): HTMLElement | null {
  if (techKind(id) !== 'research') return null;
  const labs = o.labs?.();
  if (!labs) return null;
  const need = LAB_NEEDED[id] ?? 1;
  const net = researchNetwork(labs.here, labs.others, labs.irn, need);
  const title = [
    o.t('tech.labNet', { total: net.total, here: labs.here, linked: net.linked.length ? net.linked.join(' + ') : '—', irn: labs.irn }),
    o.t('tech.labNeed', { need }),
    ...(net.hereOk ? [] : [o.t('tech.labHereShort', { need })]),
  ].join(' · ');
  const c = chip(o.doc, ICON.lab, o.t('tech.labShort', { total: net.total, n: net.linked.length + 1 }), title, net.hereOk ? 'fut-tp-lab' : 'fut-tp-lab fut-tp-lack');
  c.dataset.total = String(net.total);
  return c;
}

function satelliteChip(o: TechOptions, need: number, amountInput: HTMLInputElement | null): HTMLElement | null {
  const { doc, t, locale } = o;
  const balance = o.energy();
  if (balance === null) return null;
  const per = perSatellite(o.store.get<SatelliteBook>(SAT_KEY, {}), o.bodyId, o.maxTemp);
  if (!per) return null;
  const sat = satellitesFor(balance, need, per.value);
  if (!sat) return null;
  const perText = per.value.toLocaleString(locale, { maximumFractionDigits: 1 });
  const title = [
    t(need > 0 ? 'tech.satNeed' : 'tech.satDeficit', { n: groupInt(sat.count, locale), energy: groupInt(Math.round(sat.energy), locale) }),
    t('tech.satBalance', { energy: groupInt(Math.round(balance), locale) }),
    t(per.exact ? 'tech.satPer' : 'tech.satPerGuess', { energy: perText }),
  ].join(' · ');
  const c = chip(doc, ICON.sat, `${per.exact ? '' : '≈'}${groupInt(sat.count, locale)} ${t('tech.satShort')} · ${groupInt(Math.round(sat.energy), locale)}`, `${title} · ${t(amountInput ? 'tech.satFill' : 'tech.satGo')}`, 'fut-tp-sat');
  if (amountInput) {
    c.addEventListener('click', () => fillAmount(amountInput, sat.count));
    return c;
  }
  const a = el(doc, 'a', 'fut-tp-sat-link');
  a.href = `index.php?page=ingame&component=supplies&openTech=${SATELLITE}&${SAT_PARAM}=${sat.count}`;
  a.append(c);
  // Same page: the game's satellite tile opens its panel, no page load.
  a.addEventListener('click', (e) => {
    const tile = doc.querySelector<HTMLElement>(`#technologies li[data-technology="${SATELLITE}"] .icon`);
    if (!tile) return;
    e.preventDefault();
    askedSatellites = sat.count;
    tile.click();
  });
  return a;
}

export function renderTechPanel(o: TechOptions, details: TechDetails): HTMLElement | null {
  const { doc, t, locale } = o;
  const kind = techKind(details.id);
  if (!kind) return null;
  details.root.querySelectorAll('.fut-tp, .fut-tp-tools').forEach((n) => n.remove());
  const list = readTechList(doc);
  const entry = list.find((e) => e.id === details.id);
  const box = el(doc, 'div', 'fut-tp');
  const tools = el(doc, 'div', 'fut-tp-tools');
  const levelLabel = details.root.querySelector<HTMLElement>('.information .level');
  const levelText = levelLabel?.textContent ?? '';
  const chips = gameChips(doc, details);
  learnSatellite(o, details);

  if (isLevelled(details.id)) {
    const start = startLevel(details, entry?.level, entry?.built);
    let to = start.level;
    /** The room beside the costs, over the game's button: free unless the game puts its demolish button there. */
    const free = !details.root.querySelector('.information .downgrade');
    const draw = () => {
      const one = levelCost(details.id, to, start.discount);
      const total = rangeCost(details.id, start.level, to, start.discount);
      const have = o.have();
      const gap = missing(total, have ?? { metal: 0, crystal: 0, deuterium: 0 });
      const plan = loadPlan(o.store);
      let planned = true;
      for (let l = start.level; l <= to; l++) planned &&= inPlan(plan, o.bodyId, details.id, l);
      const ms = (l: number) => (details.durationMs ? scaleDuration(details.id, start.shown, details.durationMs, l) : 0);
      let sumMs = 0;
      for (let l = start.level; l <= to; l++) sumMs += ms(l);

      // One stepper, as a board's rung track: − / the jump printed large (a click goes back to the next level) / +,
      // then the plan button with its word: filled to add, outlined with a tick once it is in the plan.
      const prev = button(doc, 'fut-tp-btn fut-tp-step', ICON.minus, t('tech.prev'), () => {
        to = Math.max(start.level, to - 1);
        draw();
      });
      prev.disabled = to <= start.level;
      prev.setAttribute('aria-label', t('tech.prev'));
      const range = button(doc, 'fut-tp-btn fut-tp-range', '', to > start.level ? t('tech.reset') : '', () => {
        to = start.level;
        draw();
      });
      range.append(el(doc, 'b', '', String(start.level - 1)), el(doc, 'span', 'fut-tp-arrow', '→'), el(doc, 'b', 'fut-tp-to', String(to)));
      range.disabled = to <= start.level;
      range.setAttribute('aria-label', `${start.level - 1} → ${to}${to > start.level ? ` · ${t('tech.reset')}` : ''}`);
      const next = button(doc, 'fut-tp-btn fut-tp-step', ICON.plus, t('tech.next'), () => {
        to += 1;
        draw();
      });
      next.setAttribute('aria-label', t('tech.next'));
      const stepper = el(doc, 'span', 'fut-tp-stepper');
      stepper.append(prev, range, next);
      const add = button(doc, planned ? 'fut-tp-btn fut-tp-plan on' : 'fut-tp-btn fut-tp-plan', planned ? ICON.check : ICON.plus, '', () => {
        let current = loadPlan(o.store);
        if (planned) {
          for (let l = to; l >= start.level; l--) {
            const idx = (current[String(o.bodyId)] ?? []).findIndex((x) => x.id === details.id && x.level === l);
            if (idx >= 0) current = removeFromPlan(current, o.bodyId, idx);
          }
        } else {
          const now = Date.now();
          const items: PlanItem[] = [];
          for (let l = start.level; l <= to; l++) {
            items.push({ id: details.id, level: l, name: details.name, cost: levelCost(details.id, l, start.discount), added: now });
          }
          current = addToPlan(current, o.bodyId, items);
        }
        o.store.set(PLAN_KEY, current);
        o.onPlanChange?.();
        draw();
      });
      add.append(el(doc, 'span', '', t('tech.planBtn')));
      add.title = planned
        ? `${t('tech.inPlan')} · ${t('tech.removeHint')}`
        : to > start.level
          ? t('tech.addRange', { from: start.level, to })
          : t('tech.addOne', { level: to });
      add.setAttribute('aria-label', add.title);
      add.setAttribute('aria-pressed', String(planned));
      tools.replaceChildren(stepper, add);

      // The game's "Livello 45" becomes the range, as OGLight does.
      if (levelLabel) levelLabel.textContent = `${start.level - 1} → ${to}`;
      const view: View = {
        heads: [t('tech.colLevel', { level: to }), t('tech.rangeShort', { from: start.level - 1, to }), t('tech.colMissing')],
        cols: [{ cost: one }, { cost: total, cls: 'fut-tp-sum' }, { cost: gap, short: true }],
      };
      const row = el(doc, 'div', 'fut-tp-chips');
      const many = to > start.level;
      const timeTitle = many ? t('tech.timeHint', { level: to, from: start.level, to }) : t('tech.time');
      // Beside the costs where the game leaves that room free (research); buildings keep their demolish
      // button there, so the time stays a chip, and their fewer chips fit on two rows.
      const when = details.durationMs && free ? timeBlock(o, formatDuration(ms(to)), many ? formatDuration(sumMs) : null, many ? sumMs : ms(to), timeTitle) : null;
      if (details.durationMs && !free) row.append(timeChip(o, many ? `${formatDuration(ms(to))} · Σ ${formatDuration(sumMs)}` : formatDuration(ms(to)), many ? sumMs : ms(to), timeTitle));
      // The game's cost list is replaced by the grid above, which has no row for the population some
      // lifeform buildings need: shown here, red when the planet does not have it. The game gives it
      // for the level on its panel only, so the chip names that level once the range goes past it.
      if (details.population) {
        const p = details.population;
        const text = `${to > start.level ? `${t('plan.level', { level: start.level })}: ` : ''}${formatUnits(p.value, locale)}`;
        row.append(chip(doc, ICON.pop, text, `${t('tech.population', { level: start.level })}: ${p.value.toLocaleString(locale)}${p.enough ? '' : ` · ${t('tech.populationShort')}`}`, p.enough ? 'fut-tp-pop' : 'fut-tp-pop fut-tp-lack'));
      }
      // The lab levels: Future's network chip gives the game's bare figure again (the same total), so that
      // one goes and the row keeps room for the packages (on a third line they hid under the description).
      const net = labChip(o, details.id);
      row.append(...chips.filter((c) => !net || !/^[\d.,\s]+$/.test(c.textContent ?? '') || (c.textContent ?? '').replace(/\D/g, '') !== net.dataset.total));
      // Energy the levels picked need beyond what the planet has left: as solar satellites.
      if (details.energyNeed !== null) {
        const need = extraConsumption(details.id, start.level, to, details.energyNeed);
        const sat = need === null ? null : satelliteChip(o, need, null);
        if (sat) row.append(sat);
      }
      if (net) row.append(net);
      if (details.id === PHALANX) {
        const phx = phalanxChip(o, start.level - 1, to);
        if (phx) row.append(phx);
      }
      // Anomaly scanner: the lithium per hour the levels picked add while converting (community formula).
      if (details.id === IAS) {
        const eco = Number(doc.querySelector('meta[name="ogame-universe-speed"]')?.getAttribute('content')) || 1;
        const from = iasProduction(start.level - 1, eco);
        const gain = iasProduction(to, eco) - from;
        row.append(chip(doc, '', t('tech.iasShort', { v: formatUnits(gain, locale) }), t('tech.ias', { from: groupInt(from, locale), to: groupInt(from + gain, locale), level: to }), 'fut-tp-ias'));
      }
      const pack = packChip(o, total, have === null ? null : gap);
      if (pack) row.append(pack);
      if (start.discount > 0.0005) row.append(chip(doc, '', t('tech.discountShort', { pct: (start.discount * 100).toLocaleString(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 }) }), t('tech.discount', { pct: (start.discount * 100).toLocaleString(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 }) }), 'fut-tp-disc'));
      box.replaceChildren(grid(o, view, have !== null), row, ...(when ? [when] : []));
      makeRoom(details.root, box);
    };
    draw();
  } else {
    // Ships and defences: one field only, ours, in the game's place next to Costruisci. It takes any
    // amount for the plan; the game's own field (hidden, still the one the game reads to build) gets
    // the same number capped to what the queue accepts (99,999) and to the game's own maximum.
    const unit = matchShownLevel(details.id, [1], details.shown);
    const discount = unit?.discount ?? 0;
    const amount = el(doc, 'input', 'fut-tp-amount');
    amount.type = 'text';
    amount.inputMode = 'numeric';
    // Opens empty: typing goes straight in (the field takes the focus below); the costs show one unit meanwhile.
    amount.value = '';
    groupWhileTyping(amount, locale);
    amount.title = t('tech.amountHint');
    // Keys typed here are ours: the game must not catch them (shortcuts, its own Enter).
    for (const type of ['keydown', 'keyup', 'keypress']) amount.addEventListener(type, (e) => e.stopPropagation());
    /** What is typed (0 = nothing yet). */
    const typed = () => Math.max(0, Math.floor(Number(amount.value.replace(/\D/g, '')) || 0));
    const amountOf = () => Math.max(1, typed());
    let added = false;
    const draw = () => {
      const n = amountOf();
      const one = levelCost(details.id, 1, discount);
      const total = scaleCost(one, n);
      const have = o.have();
      const gap = missing(total, have ?? { metal: 0, crystal: 0, deuterium: 0 });
      const add = button(doc, added ? 'fut-tp-btn fut-tp-plan on' : 'fut-tp-btn fut-tp-plan', added ? ICON.check : ICON.plus, t('tech.addUnits', { n: n.toLocaleString(locale) }), () => {
        const item: PlanItem = { id: details.id, amount: n, name: details.name, cost: total, added: Date.now() };
        o.store.set(PLAN_KEY, addToPlan(loadPlan(o.store), o.bodyId, [item]));
        o.onPlanChange?.();
        added = true;
        draw();
      });
      add.append(el(doc, 'span', '', t('tech.planBtn')));
      if (added) add.title = t('tech.added');
      add.setAttribute('aria-label', add.title);
      if (details.amountInput) tools.replaceChildren(add);
      else tools.replaceChildren(amount, add);
      const view: View = {
        heads: [t('tech.colOne'), `×${n < 10_000 ? n.toLocaleString(locale) : formatUnits(n, locale)}`, t('tech.colMissing')],
        cols: [{ cost: one }, { cost: total, cls: 'fut-tp-sum' }, { cost: gap, short: true }],
      };
      const row = el(doc, 'div', 'fut-tp-chips');
      if (details.durationMs) row.append(timeChip(o, `${formatDuration(details.durationMs)} · Σ ${formatDuration(details.durationMs * n)}`, details.durationMs * n, t('tech.time')));
      row.append(...chips);
      // Solar satellite on a planet short of energy: how many bring it back above zero.
      if (details.id === SATELLITE) {
        const sat = satelliteChip(o, 0, details.amountInput);
        if (sat) row.append(sat);
      }
      const pack = packChip(o, total, have === null ? null : gap);
      if (pack) row.append(pack);
      box.replaceChildren(grid(o, view, have !== null), row);
      makeRoom(details.root, box);
    };
    const input = details.amountInput;
    /** Ours → the game's field, capped: the queue never gets more than 99,999 nor more than the game allows. */
    // Big amounts stay whole in the narrow field: the figure gets smaller instead of being cut.
    const fit = () => {
      const len = amount.value.length;
      amount.style.fontSize = len > 11 ? '11px' : len > 9 ? '12px' : len > 7 ? '13px' : '';
    };
    const push = () => {
      fit();
      if (!input) return;
      const cap = Math.min(QUEUE_MAX, Number(input.max) > 0 ? Number(input.max) : QUEUE_MAX);
      // Nothing typed: the game's field stays empty too, so its build button never builds one by itself.
      input.value = typed() ? String(Math.min(typed(), cap)) : '';
    };
    // Enter builds, as Enter in the game's own field does: the amount (capped) goes to the game's field
    // and the game's own "Costruisci" is pressed once. COMPLIANCE: one key of the player = one build
    // order (AGENTS.md §1.1); a held key repeats nothing, an empty field builds nothing.
    amount.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter') return;
      e.preventDefault();
      if (e.repeat || !typed() || !input) return;
      push();
      const build = details.root.querySelector<HTMLButtonElement>('.build-it_wrap button');
      if (build && !build.disabled) build.click();
    });
    amount.addEventListener('input', () => {
      added = false;
      push();
      // Redraw only the panel: the field keeps its focus.
      const keep = amount.selectionStart;
      draw();
      amount.focus();
      if (keep !== null) amount.setSelectionRange(keep, keep);
    });
    draw();
    // The game's own field (its max button, the satellite chip) still drives ours.
    if (input) {
      input.classList.add('fut-tp-gamefield');
      input.before(amount);
      push();
    }
    const follow = () =>
      setTimeout(() => {
        const n = Math.max(0, Math.floor(Number(input?.value) || 0));
        amount.value = n ? groupInt(n, locale) : '';
        draw();
      }, 0);
    if (input) {
      for (const type of ['input', 'change', 'keyup']) input.addEventListener(type, follow);
      input.parentElement?.querySelector('.maximum')?.addEventListener('click', follow);
      // Arrived from a mine's satellite chip: the satellites it counted, typed in once.
      const asked = details.id === SATELLITE ? takeAskedSatellites(doc) : null;
      if (asked) fillAmount(input, asked);
    }
    // Ready to type, without a click. With a mouse only: on a phone the focus would open the keyboard.
    if (input && doc.defaultView?.matchMedia?.('(pointer: fine)').matches) amount.focus();
  }

  // Like OGLight: tools over the picture, the grid where the game lists costs and details.
  details.root.classList.add('fut-tp-on');
  // Shipyard and defence: the game's amount field and shipyard choice need their own room.
  details.root.classList.toggle('fut-tp-unit', !!details.root.querySelector('.build_amount, .shipyardSelection'));
  const sprite = details.root.querySelector('.sprite, .sprite_large');
  (sprite ?? details.root).append(tools);
  const content = details.root.querySelector('.content') ?? details.root;
  content.append(box);
  makeRoom(details.root, box);
  if (levelLabel && !levelLabel.dataset.futText) levelLabel.dataset.futText = levelText.trim();
  return box;
}

function injectStyle(doc: Document): void {
  if (doc.getElementById('fut-tp-style')) return;
  const style = el(doc, 'style');
  style.id = 'fut-tp-style';
  style.textContent = TECH_CSS;
  doc.head.append(style);
}

/**
 * Is a build of this kind running on this body (research: anywhere)? From the page (the game marks
 * the technology being built) or the queues read at page load. No network.
 */
function queueBusy(doc: Document, store: TechOptions['store'], bodyId: number, kind: QueueKind, now: number): boolean {
  if (doc.querySelector('#technologies .technology[data-status="active"]')) return true;
  const snap = store.get<QueueSnapshot | null>(QUEUES_KEY, null);
  if (!snap) return false;
  const lists = kind === 'research' ? Object.values(snap.bodies) : [snap.bodies[String(bodyId)] ?? []];
  return lists.flat().some((q) => q.kind === kind && q.end > now);
}

/**
 * The technology list on the page (again whenever a tab brings a new one, as on Project Orion's
 * control centre): planned levels built leave the plan, those under way are followed, built queued levels are released,
 * and the game's pictures are kept for the plan window.
 */
export function syncTechList(o: TechOptions): void {
  const { doc } = o;
  const list = readTechList(doc);
  if (!list.length) return;
  const [plan, queued] = [loadPlan(o.store), o.store.get<Queued>(QUEUED_KEY, {})];
  // The levels the page shows as done, and apart those under way: these are followed until they are built.
  const after = settlePlan(plan, queued, { built: {
    bodyId: o.bodyId,
    levels: Object.fromEntries(list.map((e) => [e.id, e.built])),
    running: Object.fromEntries(list.filter((e) => e.level > e.built).map((e) => [e.id, { level: e.level, end: e.end }])),
  } });
  // What has no queue Future knows (Project Orion's buildings) leaves the plan once started, as before.
  const left = prune(after.plan, o.bodyId, levelsOf(list)).plan;
  if (left !== plan) o.store.set(PLAN_KEY, left);
  if (after.queued !== queued) o.store.set(QUEUED_KEY, after.queued);
  if (left !== plan || after.queued !== queued) o.onPlanChange?.();
  // The game's pictures of these technologies, for the plan window.
  whenQuiet(doc, () => rememberTechIcons(doc, o.store));
}

/**
 * On a technology page: drops the plan's levels already reached, then adds the panel every
 * time the game opens a details panel.
 */
export function watchTechPages(o: TechOptions): void {
  const { doc } = o;
  if (!doc.querySelector('#technologies')) return;
  syncTechList(o);
  injectStyle(doc);
  // "Sviluppa" (in the panel or on the list), also with dark matter: the started level, or
  // the units ordered, leave the plan at once. The page reload after it prunes again. "+5" and "+10" on the
  // list (`buildmulti`) send that many levels: the first may start, the others wait in the game's queue.
  doc.addEventListener(
    'click',
    (e) => {
      const b = (e.target as Element | null)?.closest?.<HTMLButtonElement>('#technologydetails .build-it_wrap button, #technologies button.upgrade[data-technology], #technologies button.buildmulti[data-technology]');
      if (!b || b.disabled) return;
      const id = Number(b.getAttribute('data-technology') ?? readTechDetails(doc)?.id);
      if (!id) return;
      const entry = readTechList(doc).find((x) => x.id === id);
      const amountInput = doc.querySelector<HTMLInputElement>('#technologydetails #build_amount');
      const queued = o.store.get<Queued>(QUEUED_KEY, {});
      const kind = isLevelled(id) ? queueKindOf(id) : null;
      // Levels already waiting in the game's queue come before this one.
      const level = Math.max(entry?.level ?? 0, queuedLevel(queued, o.bodyId, id)) + 1;
      const levels = isLevelled(id) && b.matches('.buildmulti') ? Math.max(1, Number(/\d+/.exec(b.textContent ?? '')?.[0] ?? 1)) : 1;
      const plan = loadPlan(o.store);
      const change = isLevelled(id)
        ? startBuild(plan, o.bodyId, id, { level: level + levels - 1 })
        : startBuild(plan, o.bodyId, id, { amount: Math.max(1, Math.floor(Number(amountInput?.value) || 1)) });
      if (change.changed) o.store.set(PLAN_KEY, change.plan);
      // Something of its kind is running already: the game queues this level and takes its
      // resources only when it starts. Until then they are held back here (plan and transports).
      // With nothing running the first level starts now, and is paid for.
      const first = kind && queueBusy(doc, o.store, o.bodyId, kind, Date.now()) ? 0 : 1;
      // A planned level is kept aside from its start too: cancelled, it goes back to the plan.
      if (kind) {
        const own = Object.entries(plan).flatMap(([body, list]) => (isResearch(id) || body === String(o.bodyId) ? list.map((x) => ({ ...x, body: Number(body) })) : []));
        const details = readTechDetails(doc);
        const discount = details && details.id === id ? startLevel(details, entry?.level, entry?.built).discount : 0;
        let held = queued;
        for (let l = level; l < level + levels; l++) {
          const planned = own.find((x) => x.id === id && x.level === l);
          const running = l < level + first;
          if (running && !planned) continue;
          held = holdQueued(held, o.bodyId, { id, level: l, kind, name: planned?.name ?? entry?.name ?? String(id), cost: planned?.cost ?? levelCost(id, l, discount), added: planned?.added ?? Date.now(), queuedAt: Date.now(), ...(planned ? { planned: planned.body } : {}), ...(running ? { running, ...(details?.id === id && details.durationMs ? { end: Date.now() + details.durationMs } : {}) } : {}) });
        }
        if (held !== queued) o.store.set(QUEUED_KEY, held);
      }
      if (change.changed || kind) o.onPlanChange?.();
    },
    true,
  );
  let lastRoot: Element | null = null;
  const check = () => {
    if (o.quiet?.()) return;
    const details = readTechDetails(doc);
    if (!details) return;
    if (details.root === lastRoot && details.root.querySelector('.fut-tp')) return;
    lastRoot = details.root;
    renderTechPanel(o, details);
  };
  // On the Orion page the panel lives in a tab the game replaces: the whole page is watched there.
  const target = (o.late ? null : doc.getElementById('technologydetails_wrapper')) ?? doc.body;
  new MutationObserver(() => check()).observe(target, { childList: true, subtree: true });
  check();
}
