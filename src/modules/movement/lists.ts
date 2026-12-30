import { icon, type IconName } from '../../core/icons';
import { onPageChange } from '../../core/page-watch';
import { MOUSE, round, themed, tint, WINDOW_TOKENS } from '../../core/sheet';
import type { Store } from '../../core/storage';

/**
 * The game's two fleet lists, readable at a glance: the event list (#eventContent, on any page) and the fleets in
 * flight (#movementcomponent). Which way each fleet goes is said by the game's own icon and the ground of its row (and a word in flight), whose
 * fleet it is by its colour and mark. Rule 19 of docs/OGLIGHT-RULES.md.
 *
 * COMPLIANCE (AGENTS.md §1.1, §1.2, §4): reads and dresses what the game drew. No request, no timer, no click of ours
 * on the game: recall, message, spy, details and tooltips stay the game's own elements. Another player's fleet is never
 * hidden, dimmed or moved; a row that is not understood stays as it is.
 */

/** Hides the end-of-exploration row of the player's own expeditions (default off). */
export const SHORT_EXPEDITIONS_KEY = 'fleet.shortExpeditions';
/** The fleets in flight on two lines each (default off): the switch is on the page itself. */
export const COMPACT_KEY = 'fleet.compactList';

type Way = 'out' | 'stay' | 'back';
const WAY_ICONS: Record<Way, IconName> = { out: 'next', stay: 'clock', back: 'back' };
const WAYS = Object.keys(WAY_ICONS) as Way[];
const EXPEDITION = '15';
type T = (k: string, v?: Record<string, string | number>) => string;

const idOf = (row: Element) => Number(/^eventRow-(\d+)$/.exec(row.id)?.[1]);
const text = (row: Element, sel: string) => row.querySelector(sel)?.textContent?.trim() ?? '';

/** Whose fleet an event row is, by the game's own colour of its countdown; null when it gives none. */
export function sideOf(row: Element): 'own' | 'hostile' | 'neutral' | null {
  const c = row.querySelector('td.countDown .hostile, td.countDown .friendly, td.countDown .neutral')?.classList;
  return !c ? null : c.contains('hostile') ? 'hostile' : c.contains('friendly') ? 'own' : 'neutral';
}

/**
 * The rows that say when an own expedition stops exploring. A flight's rows have ids in a row (arrival, end of the
 * stay, return): this is the outward row right before a return row of the same fleet. Anything less certain stays.
 */
export function endsOfStay(rows: readonly HTMLElement[]): HTMLElement[] {
  const byId = new Map(rows.map((r) => [idOf(r), r]));
  const own = (r: HTMLElement, back: string) =>
    r.matches('tr.eventFleet:not(.partnerInfo)') && r.dataset.missionType === EXPEDITION && r.dataset.returnFlight === back && sideOf(r) === 'own';
  const fleet = (r: HTMLElement) => ['td.coordsOrigin', 'td.destCoords', 'td.detailsFleet'].map((s) => text(r, s)).join('|');
  return rows.filter((r) => {
    const back = byId.get(idOf(r) + 1);
    return !!back && own(r, 'false') && own(back, 'true') && !!text(r, 'td.coordsOrigin') && fleet(r) === fleet(back);
  });
}

/** The way a fleet of the movement page is going; null when the row does not say. */
export function wayOf(fleet: HTMLElement): Way | null {
  const back = fleet.dataset.returnFlight;
  if (back === undefined) return null;
  if (back && back !== 'false' && back !== '0') return 'back';
  // The game draws the fleet at the end of its route while it stays there.
  return fleet.querySelector('.fleet_icon_forward_end') ? 'stay' : 'out';
}
/** A fleet flying with others' (ACS): never filtered away. */
const joined = (fleet: HTMLElement) => fleet.dataset.missionType === '2' || !!text(fleet, '.allianceName');

const ROW = '#eventContent tr[data-fut]';
const FLEET = '#movementcomponent .fut-row';
const SHORT = '#movementcomponent .fut-compact';
const LISTS_CSS = `
#eventContent { background: ${themed('bg')}; background-clip: padding-box; border: solid transparent; border-width: 0 4px; padding: 4px 0; border-collapse: separate; border-spacing: 0 1px; }
/* The game's own type, size and icons. Fixed columns: what the numbers and buttons do not need goes to the two names. */
#eventContent:has(tr[data-fut]) { table-layout: fixed; }
${ROW} { background: ${themed('surface')}; }
${ROW} > td { box-sizing: border-box; width: 19px; padding: 0; line-height: 20px; vertical-align: middle; white-space: nowrap; background-color: transparent; color: ${themed('text')}; }
${ROW} > .countDown { width: 86px; padding-right: 6px; text-align: right; }
${ROW} > .arrivalTime { width: 78px; text-align: left; }
${ROW} > .missionFleet { width: 22px; }
${ROW} > :is(.originFleet, .destFleet) { width: auto; padding-left: 5px; overflow: hidden; text-align: left; text-overflow: ellipsis; }
${ROW} > :is(.coordsOrigin, .destCoords) { width: 68px; }
${ROW} > .detailsFleet { width: 50px; }
${ROW} > :is(.icon_movement, .icon_movement_reserve) { display: table-cell; width: 20px; height: 20px; background-position: center; }
${ROW} :is(.originFleet, .destFleet) > span { display: block; width: auto; }
${ROW} figure.planetIcon { margin-right: 3px; vertical-align: -4px; }
${ROW} .fut-clock { display: none; }
${ROW} > :is(.sendMail, .sendProbe) { line-height: 0; }
${ROW} > :is(.sendMail, .sendProbe) :is(a, span, img) { vertical-align: middle; }
${ROW} a, ${ROW} :is(.originFleet, .destFleet) span { color: inherit; }
/* Coming home: on the darker ground. */
${ROW}[data-fut="own"][data-return-flight="true"] { background: none; }
${ROW}[data-fut="own"][data-return-flight="true"] > td { color: ${themed('text-2')}; }
${ROW}:not([data-fut="own"]) { --fut-mt: ${themed('text')}; }
${ROW}[data-fut="hostile"] { background: color-mix(in srgb, ${themed('bad')} 24%, ${themed('bg')}); outline: 1px solid ${themed('bad')}; outline-offset: -1px; }
${ROW}[data-fut="neutral"] { background: ${themed('band-2')}; }
${ROW}[data-fut="hostile"] .countDown span { color: ${themed('text')}; }
#eventContent .fut-whose { margin-right: 3px; vertical-align: -2px; color: var(--fut-mt); }
${ROW}[data-fut="hostile"] .fut-whose { color: ${themed('bad')}; }
[data-fut-gone], .fleetDetails.fut-gone { display: none; }
#fut-hidden-rows, .fut-fleetbar { ${WINDOW_TOKENS} font: 11px ${themed('body')}; }
#fut-hidden-rows { display: block; width: calc(100% - 8px); min-height: 26px; margin: 4px 4px 0; border: 0; border-radius: ${round(4)}; background: var(--raised); color: var(--text-2); cursor: pointer; }
.fut-fleetbar { display: flex; flex-wrap: wrap; gap: 4px; align-items: center; width: 658px; box-sizing: border-box; margin: 4px auto 0; padding: 4px; background: var(--bg); }
.fut-fleetbar button { display: inline-flex; align-items: center; gap: 5px; min-height: 26px; padding: 0 8px; border: 1px solid var(--line-strong); border-radius: ${round(4)}; background: var(--surface); color: var(--text-2); font: inherit; cursor: pointer; }
.fut-fleetbar button b { color: var(--text); font-weight: inherit; font-variant-numeric: tabular-nums; }
.fut-fleetbar button .fut-ico, .fut-fleetbar i { color: var(--fut-mt, var(--muted)); }
.fut-fleetbar i { width: 8px; height: 8px; border-radius: 50%; background: currentColor; }
.fut-fleetbar button[aria-pressed="true"] { border-color: var(--accent); background: var(--accent-soft); color: var(--text); }
.fut-fleetbar button:not(:disabled):active, #fut-hidden-rows:active { transform: scale(.98); }
.fut-fleetbar button:disabled { opacity: .45; cursor: default; }
.fut-fleetbar button:last-child { margin-left: auto; }
.fut-fleetbar .fut-part { width: 1px; height: 18px; margin: 0 4px; background: var(--line-strong); }
#fut-hidden-rows:focus-visible, .fut-fleetbar button:focus-visible, .fut-open:focus-visible { outline: 2px solid var(--accent); outline-offset: 1px; }
@media ${MOUSE} { #fut-hidden-rows:hover, .fut-fleetbar button:not(:disabled):hover { border-color: var(--accent); color: var(--text); } }
@media (pointer: coarse) { #fut-hidden-rows, .fut-fleetbar button { min-height: 34px; } }

${FLEET} { background: ${themed('surface')}; border-color: ${themed('line-soft')}; color: ${themed('text-2')}; font-variant-numeric: tabular-nums; }
${FLEET}.fut-back { background: ${themed('bg')}; }
${FLEET} .timer { font-size: 12px; font-weight: 700; color: ${themed('text')}; }
${FLEET} :is(.nextTimer, .nextabsTime, .nextMission) { color: ${themed('text-2')}; }
${FLEET} [class*="inactive"], ${FLEET} [class*="inactive"] span { color: ${themed('muted')}; }
${FLEET} .mission { max-width: 114px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
${FLEET} .allianceName { display: none; }
/* Coming home: the planet it left is where it lands. */
#movementcomponent .fut-back .originPlanet span { color: ${themed('text')}; }
#movementcomponent .fut-back .destinationData :is(span, a) { color: ${themed('muted')}; }
.fut-dir { position: absolute; left: 7px; top: 48px; display: block; max-width: 112px; overflow: hidden; color: ${themed('text-2')}; line-height: 14px; text-overflow: ellipsis; white-space: nowrap; }
.fut-dir .fut-ico { margin-right: 4px; color: var(--fut-mt, inherit); vertical-align: -2px; }
.detailsClosed:not(.fut-compact) .fut-dir { display: none; }
.fut-open, .fut-home { display: none; }
`;

/** The compact fleet, 34px inside its frame: every piece the game drew, where it goes (left, top, width). */
const PLACES: [string, number, number, number, string?][] = [
  ['.timer', 8, 1, 84, 'height: 17px;'],
  ['.absTime', 8, 17, 84, 'visibility: visible;'],
  ['.mission', 98, 2, 102, 'height: 16px;'],
  ['.fut-dir', 98, 18, 100],
  ['.originData', 202, 2, 122, 'height: 32px;'],
  ['.destinationData', 350, 2, 122, 'height: 32px; text-align: left;'],
  [':is(.originPlanet, .destinationPlanet)', 0, 0, 122, `right: auto; text-align: left; font-size: 11px;`],
  [':is(.originCoords, .destinationCoords)', 0, 15, 122, 'right: auto;'],
  ['.fleetDetailButton', 327, 8, 18, 'display: block; visibility: visible; height: 18px;'],
  ['.reversal', 488, 1, 16],
  ['.fut-home', 522, 10, 13, `display: block; color: ${themed('muted')};`],
  ['.nextTimer', 536, 2, 77],
  ['.nextabsTime', 536, 17, 77],
  ['.sendMail', 614, 0, 16],
  ['.fedAttack', 614, 17, 16],
];
const COMPACT_CSS = `
${SHORT} { height: 34px; margin-top: 2px; }
${SHORT} > * { padding: 0; line-height: 15px; }
${PLACES.map(([sel, left, top, width, more = '']) => `${SHORT} ${sel} { position: absolute; left: ${left}px; top: ${top}px; width: ${width}px; padding: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; ${more} }`).join('\n')}
${SHORT} :is(.starStreak, .marker01, .marker02, .nextMission, .openDetails), .fut-allcompact .closeAll, .fut-compactable.detailsOpened .openDetails { display: none; }
${SHORT} .fleetDetailButton a { margin: 0; }
${SHORT} .fut-recall { left: 496px !important; top: 18px; background: none; font-size: 10px; line-height: 15px; }
.fut-compactable .fut-open { position: absolute; right: 2px; top: 5px; display: grid; place-items: center; width: 22px; height: 24px; padding: 0; border: 0; background: none; color: ${themed('muted')}; cursor: pointer; --accent: ${themed('accent')}; }
.fut-compactable:not(.fut-compact) .fut-open .fut-ico { transform: rotate(180deg); }
@media ${MOUSE} { .fut-open:hover { color: ${themed('text')}; } }
`;

function dress(doc: Document): void {
  if (doc.getElementById('fut-lists-style')) return;
  const s = doc.createElement('style');
  s.id = 'fut-lists-style';
  s.textContent = LISTS_CSS + COMPACT_CSS;
  doc.head.append(s);
}

const span = (doc: Document, cls: string, words = '') => {
  const e = doc.createElement('span');
  e.className = cls;
  e.textContent = words;
  return e;
};

/** The game cuts names at ten letters and repeats «Clock» on every row: the whole name (from its own tooltip) takes that room. */
function roomForNames(row: HTMLElement): void {
  for (const cell of row.querySelectorAll('td.originFleet > span, td.destFleet > span')) {
    const full = cell.getAttribute('data-tooltip-title') ?? cell.getAttribute('title') ?? '';
    const cut = [...cell.childNodes].find((n) => n.nodeType === 3 && /(\.{3}|…)\s*$/.test(n.nodeValue ?? ''));
    const start = cut?.nodeValue?.replace(/(\.{3}|…)\s*$/, '').trim();
    if (cut && start && full.startsWith(start)) cut.nodeValue = full;
  }
  const clock = row.querySelector('td.arrivalTime')?.firstChild;
  const word = clock?.nodeType === 3 ? /[^\d\s:.]+\s*$/.exec(clock.nodeValue ?? '') : null;
  if (!word?.index) return;
  const rest = (clock as Text).splitText(word.index);
  const hidden = row.ownerDocument.createElement('span');
  hidden.className = 'fut-clock';
  rest.replaceWith(hidden);
  hidden.append(rest);
}

/** Dresses the event rows not dressed yet, then hides the ends of exploration if the player asked. */
export function drawEvents(doc: Document, t: T, short: boolean, shown: boolean, onShow: () => void): void {
  const table = doc.getElementById('eventContent');
  if (!table) return;
  const rows = [...table.querySelectorAll<HTMLElement>('tr.eventFleet, tr.allianceAttack')];
  for (const row of rows) {
    // An attribute, not a class: the game rewrites the classes of its rows (stripes).
    const side = row.dataset.fut ? null : sideOf(row);
    if (!side) continue;
    row.dataset.fut = side;
    roomForNames(row);
    const from = row.querySelector<HTMLElement>('td.originFleet');
    if (side !== 'own') (from?.querySelector('span') ?? from)?.prepend(icon(doc, side === 'hostile' ? 'warn' : 'user', 13, 'fut-ico fut-whose'));
  }
  const ends = short ? endsOfStay(rows) : [];
  for (const row of rows) row.toggleAttribute('data-fut-gone', !shown && ends.includes(row));
  let note = doc.getElementById('fut-hidden-rows');
  if (!ends.length) return note?.remove();
  if (!note) {
    note = doc.createElement('button');
    note.id = 'fut-hidden-rows';
    (note as HTMLButtonElement).type = 'button';
    note.addEventListener('click', onShow);
  }
  const words = t(shown ? 'lists.hideEnds' : 'lists.showEnds', { n: ends.length });
  if (note.textContent !== words) note.textContent = words;
  if (note.nextElementSibling !== table) table.before(note);
}

export function watchLists(doc: Document, store: Store, t: T): () => void {
  dress(doc);
  let shown = false;
  let mission: string | null = null;
  let way: Way | null = null;
  const open = new Set<string>();

  const drawFleets = () => {
    const page = doc.getElementById('movementcomponent');
    const status = page?.querySelector('.fleetStatus');
    if (!page || !status) return;
    const compact = store.get<boolean>(COMPACT_KEY, false);
    const list = [...page.querySelectorAll<HTMLElement>('.fleetDetails')].map((el) => ({ el, way: wayOf(el), mission: el.dataset.missionType ?? '', name: text(el, '.mission').replace(/\([^)]*\)\s*$/, '').trim(), joined: joined(el) }));
    for (const f of list) {
      if (!f.way) continue;
      f.el.classList.add('fut-row');
      f.el.classList.toggle('fut-back', f.way === 'back');
      if (!f.el.querySelector('.fut-dir')) {
        // «Attack (R)»: the line below says it is returning, and a long mission did not fit with both.
        const word = f.el.querySelector<HTMLElement>('.mission');
        if (word && f.way === 'back' && !word.childElementCount) word.textContent = f.name;
        if (word) word.title = f.name;
        const dir = span(doc, 'fut-dir');
        const union = text(f.el, '.allianceName');
        dir.append(icon(doc, WAY_ICONS[f.way], 13), t(`lists.${f.way}`), union && ` · ${union}`);
        if (union) dir.title = union;
        const next = f.el.querySelector('.nextTimer');
        if (next) {
          const home = span(doc, 'fut-home');
          home.title = text(f.el, '.nextMission');
          home.append(icon(doc, 'back', 13));
          next.before(home);
        }
        const b = doc.createElement('button');
        b.type = 'button';
        b.className = 'fut-open';
        b.append(icon(doc, 'chevron', 14));
        b.addEventListener('click', () => { if (!open.delete(f.el.id)) open.add(f.el.id); drawFleets(); });
        f.el.append(dir, b);
      }
      const full = open.has(f.el.id);
      f.el.classList.toggle('fut-compactable', compact);
      f.el.classList.toggle('fut-compact', compact && !full);
      const b = f.el.querySelector('.fut-open')!;
      if (b.getAttribute('aria-expanded') !== String(full)) {
        b.setAttribute('aria-expanded', String(full));
        b.setAttribute('aria-label', t(full ? 'lists.close' : 'lists.open'));
      }
    }
    page.classList.toggle('fut-allcompact', compact);
    const missions = new Map(list.filter((f) => f.way).map((f) => [f.mission, f.name]));
    if (mission && !missions.has(mission)) mission = null;
    if (way && !list.some((f) => f.way === way)) way = null;
    const fits = (f: (typeof list)[number], m = mission, w = way) => !f.way || f.joined || ((!m || f.mission === m) && (!w || f.way === w));
    for (const f of list) f.el.classList.toggle('fut-gone', !fits(f));
    drawBar(status, [...missions].map(([id, name]) => ({ id, name, n: list.filter((f) => f.way && f.mission === id && (!way || f.way === way)).length })),
      WAYS.map((w) => ({ id: w, n: list.filter((f) => f.way === w && (!mission || f.mission === mission)).length })).filter((w) => w.n || w.id === way), compact);
  };

  const drawBar = (status: Element, missions: { id: string; name: string; n: number }[], ways: { id: Way; n: number }[], compact: boolean) => {
    const sig = JSON.stringify([missions, ways, mission, way, compact]);
    let bar = status.parentElement!.querySelector<HTMLElement>(':scope > .fut-fleetbar');
    if (bar?.dataset.sig === sig) return;
    const had = bar?.contains(doc.activeElement) ? (doc.activeElement as HTMLElement).dataset.key : undefined;
    if (!bar) status.after((bar = doc.createElement('div')));
    bar.className = 'fut-fleetbar';
    bar.dataset.sig = sig;
    const chip = (key: string, on: boolean, parts: (Node | string)[], n: number | null, act: () => void) => {
      const b = doc.createElement('button');
      b.type = 'button';
      b.dataset.key = key;
      b.setAttribute('aria-pressed', String(on));
      b.append(...parts);
      if (n !== null) {
        const count = doc.createElement('b');
        count.textContent = String(n);
        b.append(count);
        b.disabled = !n && !on;
      }
      b.addEventListener('click', () => { act(); drawFleets(); });
      return b;
    };
    bar.replaceChildren(
      ...(missions.length > 1 ? missions.map((m) => {
        const b = chip(`m${m.id}`, mission === m.id, [doc.createElement('i'), m.name], m.n, () => { mission = mission === m.id ? null : m.id; });
        b.dataset.missionType = m.id;
        return b;
      }) : []),
      ...(missions.length > 1 && (ways.length > 1 || way) ? [span(doc, 'fut-part')] : []),
      ...(ways.length > 1 || way ? ways.map((w) => chip(w.id, way === w.id, [icon(doc, WAY_ICONS[w.id], 13), t(`lists.${w.id}`)], w.n, () => { way = way === w.id ? null : w.id; })) : []),
      chip('compact', compact, [t('lists.compact')], null, () => store.set(COMPACT_KEY, !compact)),
    );
    if (had) bar.querySelector<HTMLElement>(`[data-key="${had}"]`)?.focus();
  };

  const draw = () => {
    drawEvents(doc, t, store.get<boolean>(SHORT_EXPEDITIONS_KEY, false), shown, () => { shown = !shown; draw(); });
    drawFleets();
  };
  draw();
  onPageChange(doc, 50, draw);
  return draw;
}

