/**
 * Future's tools on the game's fleet page.
 *
 * Page 1 bar, one button per kind of send, each preparing the whole form (ships, target,
 * mission, speed, cargo) on the game's own fleetDispatcher, as OGLight does:
 * - Trasporto / Schiera: the plain game actions, towards coordinates typed (or an own body picked)
 *   on page 1, with the resources picked there, above the reserves unless the settings leave them aside.
 * - Raccolta spedizioni (secondary, for players who gather fleet and resources on a main moon):
 *   Luna (planet → its moon), then transport or deploy towards the favourite, with the reserves.
 * - Spedizione: best ship and expedition cargo, position 16 of this system.
 * - Fleetsave: the per-body profile (empty galaxy/system = this body's).
 * Rules per body, each with its own global switch: ships to keep, resources to keep, ships
 * the jump gate keeps (moons). The fleetsave has its own ships + resources and ignores the
 * switches. Any rule can be copied onto any chosen bodies; each shows where else it is set.
 * "Ripeti" (global): after the send, the next planet or moon opens already prepared.
 *
 * COMPLIANCE: one click prepares one fleet; the player always presses the game's own
 * "Avanti" and "Invia flotta". No request is made by Future here: the game checks the
 * target itself when page 2 opens. See ./repeat.ts for the "Ripeti" precedent (OGLight).
 */
import { resToken } from '../../core/res-icons';
import { icon } from '../../core/icons';
import { groupInt, groupWhileTyping, formatUnits } from '../../core/format';
import { WINDOW_SHEET } from '../../core/sheet';
import { PLAN_KEY, QUEUED_KEY, reservedFor, SENT_KEY, type Plan, type Queued, type Shipment } from '../../engines/planner';
import { expeditionItemBoost, ITEMS_KEY, LF_BONUS_KEY, type ActiveItems, type LfBonuses } from '../../data/bonuses';
import type { Store } from '../../core/storage';
import { ARCHIVE_KEY, loadArchive, noteFuel, type Archive } from '../../engines/orion';
import {
  CARGO_SHIPS,
  activeProfile,
  copySections,
  RESERVE_USES,
  ignoreKey,
  reserveFor,
  sameSection,
  sectionEmpty,
  settingsFrom,
  parseAmount,
  parseCoords,
  PROFILES_KEY,
  profileFor,
  SETTINGS_KEY,
  LAST_FLEET_KEY,
  DELIVERY_KEY,
  type Delivery,
  type LastFleet,
  type FleetProfile,
  type Reserve,
  type ReserveSection,
  type ReserveUse,
  roundSkips,
  SKIP_USES,
  type SkipUse,
  type FleetSettings,
  type FleetsaveProfile,
  type ResourcePick,
  type SendTarget,
  pickedLoad,
  cargoMix,
  resolveSend,
  EXPEDITION_MAX_KEY,
  type ExpeditionMaxSeen,
  freeExpeditionSlots,
  expeditionShare,
  expeditionShortfall,
  expeditionTarget,
  EXPEDITION_SHIPS,
  nearestSpeed,
  speedSteps,
  DEPLOY_MISSION,
  FLEETSAVE_MISSIONS,
  fleetsaveType,
  HOLD_HOURS,
  HOLD_MISSION,
  parseSystem,
  resolveTarget,
  systemText,
} from '../../engines/fleet';
import { bodyPicker, type PickBody } from '../../core/body-picker';
import { SERVER_DATA_KEY, type ServerData } from '../../data/server-data';
import { universeOf } from '../messages/spy-table';
import { SNAPSHOT_KEY, type AccountSnapshot } from '../../data/account-info';
import { applyPageResources, leftAfterSend } from '../../engines/resources';
import { applyPageShips, shipsAfterSend } from '../../engines/account';
import { FLEET_PAGE_SHIPS, originCoords, readShipSlots } from '../../data/fleet-page';
import { idFromLink } from '../../data/planet-list';
import { techName, TECH_NAMES_KEY, type TechNames } from '../../data/tech-names';
import { getDispatcher, halfSpeedSteps, readShipsInfo, shipCapacity as shipCapacityOf, shipsOnPlanet, SHIPS_INFO_KEY, whenDispatcherReady, type FleetDispatcher, type ShipsInfo } from '../../data/fleet-dispatcher';
import {
  prepareLast,
  snapshotFleet,
  prepareDeploy,
  prepareDelivery,
  prepareExpedition,
  expeditionLimits,
  prepareFleetsave,
  prepareSend,
  aimSend,
  prepareTransport,
  clearOurSelection,
  pickedByHand,
  reloadCargo,
  type FleetMode,
  type LoadedCargo,
  type PrepareResult,
  type Target,
} from './actions';
import { UNIVERSE_RANKS_KEY, type UniverseRanks } from '../../data/universe-ranks';
import { hookSend, nextInRound, readRepeatParams, repeatUrl, type RepeatState } from './repeat';
import { FLEET_CSS } from './style';
import { watchAcs } from './acs';
import { helpButton } from '../../core/tour';
export { RULES_CSS } from './style';
import { keyLabel, keymap, registerActions, setTouchNote } from '../shortcuts';
import { iconSvg, type IconName } from './icons';
import { SHIP_ICONS, shipName } from '../../data/ship-icons';

export interface FleetBody {
  planetId: number | null;
  moonId: number | null;
  name: string;
  /** "g:s:p" */
  coords: string;
}

export interface FleetOptions {
  doc: Document;
  store: Store;
  bodyId: number;
  bodies: FleetBody[];
  t: (key: string, vars?: Record<string, string | number>) => string;
  locale: string;
  /** Server clock minus this computer's, in ms, read when the page loaded (ACS timings). */
  offset?: number;
  /** Current URL, and how to open another one (overridable in tests). */
  href?: string;
  navigate?: (url: string) => void;
  /** Opens Future's settings: on the fleet section, on this body's reserves ('bodies') or on its fleetsave. */
  onOpenSettings?: (section?: 'fleet' | 'bodies' | 'fleetsave') => void;
  /** The «?» beside each zone's name: what that zone does (modules/guide). */
  onHelp?: (zone: 'mission' | 'dest' | 'reserves' | 'round') => void;
}

const STYLE_ID = 'fut-fleet-style';
/** Per page: the round in progress, the options, and the speed (%) Future's last preparation set here. */
const pageState = new WeakMap<
  Document,
  {
    active: RepeatState | null;
    o: FleetOptions;
    prepared?: number;
    /** The cargo the last preparation loaded above a reserve, followed while the speed changes on page 2. */
    loaded?: LoadedCargo;
    rerun?: (mode: FleetMode, dest?: number | null) => void; say?: (msg: string, err?: boolean) => void; send?: (order: number[]) => void }
>();
const REPEATABLE: FleetMode[] = ['moon', 'collect', 'collectDeploy', 'expedition', 'fleetsave', 'plan'];
/** Rounds that offer "Salta" (nothing worth moving here: on to the next body). */
const SKIPPABLE: FleetMode[] = ['moon', 'collect', 'collectDeploy', 'expedition', 'fleetsave'];

function el<K extends keyof HTMLElementTagNameMap>(doc: Document, tag: K, className = '', text?: string) {
  const node = doc.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

/** Sets a game input the way typing does, so the game's own handlers pick it up. */
export function typeInto(input: HTMLInputElement, value: number | string): void {
  input.value = String(value);
  input.dispatchEvent(new KeyboardEvent('keyup', { bubbles: true }));
  input.dispatchEvent(new Event('change', { bubbles: true }));
}

/** Typing only the position fills empty galaxy/system with the origin's. */
export function enableOriginAutofill(doc: Document): void {
  const p = doc.querySelector<HTMLInputElement>('#fleet2 #position');
  if (!p || p.dataset.futAutofill) return;
  p.dataset.futAutofill = '1';
  // On the element itself, so it runs before the game's handler delegated on #fleet2.
  p.addEventListener('keyup', () => {
    if (!p.value.trim()) return;
    const origin = originCoords(doc);
    const g = doc.querySelector<HTMLInputElement>('#fleet2 #galaxy');
    const s = doc.querySelector<HTMLInputElement>('#fleet2 #system');
    if (!origin || !g || !s) return;
    if (!g.value.trim()) g.value = String(origin.galaxy);
    if (!s.value.trim()) s.value = String(origin.system);
  });
}

export function loadProfiles(store: Store): Record<string, FleetProfile> {
  return store.get<Record<string, FleetProfile>>(PROFILES_KEY, {});
}

export function loadSettings(store: Store): FleetSettings {
  return settingsFrom(store.get<Partial<FleetSettings>>(SETTINGS_KEY, {}));
}

function button(doc: Document, text: string, onClick: () => void, cls = '', title = ''): HTMLButtonElement {
  const b = el(doc, 'button', `fut-fbtn ${cls}`.trim(), text);
  b.type = 'button';
  if (title) b.title = title;
  b.addEventListener('click', (e) => {
    e.preventDefault();
    onClick();
  });
  return b;
}

/** Our fields must not feed the game's keyboard shortcuts nor get browser autofill. */
function isolate(input: HTMLInputElement | HTMLSelectElement): void {
  input.setAttribute('autocomplete', 'off');
  input.addEventListener('keydown', (e) => e.stopPropagation());
  input.addEventListener('keyup', (e) => e.stopPropagation());
  input.addEventListener('keypress', (e) => e.stopPropagation());
}

/** A number field; with a locale, amounts show their thousands grouped (5.000, 700.000.000). */
function numberField(doc: Document, label: string, value: number | string | null, placeholder = '', locale?: string): [HTMLLabelElement, HTMLInputElement] {
  const wrap = el(doc, 'label', 'fut-ffield');
  wrap.append(el(doc, 'span', '', label));
  const input = el(doc, 'input');
  input.type = 'text';
  input.inputMode = 'numeric';
  input.placeholder = placeholder;
  input.value = value ? (locale && typeof value === 'number' ? groupInt(value, locale) : String(value)) : '';
  isolate(input);
  if (locale) groupWhileTyping(input, locale);
  wrap.append(input);
  return [wrap, input];
}

function selectField(doc: Document, label: string, options: [string, string][], value: string): [HTMLLabelElement, HTMLSelectElement] {
  const wrap = el(doc, 'label', 'fut-ffield');
  wrap.append(el(doc, 'span', '', label));
  const sel = el(doc, 'select');
  for (const [v, text] of options) {
    const opt = el(doc, 'option', '', text);
    opt.value = v;
    opt.selected = v === value;
    sel.append(opt);
  }
  isolate(sel);
  wrap.append(sel);
  return [wrap, sel];
}

/* ------------------------------------------------------------------ */
/* Bodies                                                              */
/* ------------------------------------------------------------------ */

function bodyTarget(bodies: FleetBody[], id: number): Target | null {
  for (const b of bodies) {
    const c = parseCoords(b.coords);
    if (!c) continue;
    if (b.planetId === id) return { galaxy: c[0], system: c[1], position: c[2], type: 1, name: b.name };
    if (b.moonId === id) return { galaxy: c[0], system: c[1], position: c[2], type: 3, name: b.name };
  }
  return null;
}

/** The other body at the same coordinates: the moon of a planet, the planet of a moon; null when there is none. */
function twinTarget(bodies: FleetBody[], id: number): SendTarget | null {
  const b = bodies.find((x) => x.planetId === id || x.moonId === id);
  const twin = b ? (b.moonId === id ? b.planetId : b.moonId) : null;
  const t = twin ? bodyTarget(bodies, twin) : null;
  return t ? { galaxy: t.galaxy, system: t.system, position: t.position, type: b?.moonId === twin ? 3 : 1 } : null;
}

function isMoon(bodies: FleetBody[], id: number): boolean {
  return bodies.some((b) => b.moonId === id);
}

function sameTypeIds(bodies: FleetBody[], id: number): number[] {
  const moon = isMoon(bodies, id);
  return bodies.map((b) => (moon ? b.moonId : b.planetId)).filter((x): x is number => x !== null);
}

function bodyLabel(o: FleetOptions, id: number): string {
  const b = o.bodies.find((x) => x.planetId === id || x.moonId === id);
  if (!b) return String(id);
  return `${b.name} [${b.coords}]${b.moonId === id ? ` · ${o.t('fleet.typeMoon')}` : ''}`;
}

/* ------------------------------------------------------------------ */
/* Panels                                                              */
/* ------------------------------------------------------------------ */

/** One number per ship type, for a ships rule. */
function shipFields(o: FleetOptions, ships: Record<string, number>): { el: HTMLElement; read: () => Record<string, number> } {
  const grid = el(o.doc, 'div', 'fut-fgrid');
  const inputs: [string, HTMLInputElement][] = [];
  // Every ship type, not only those on this body: the rule can be copied to other bodies. Away from the
  // fleet page (the settings window opens anywhere) the same list, named as the game names them.
  for (const [id, name] of shipNames(o)) {
    const [wrap, input] = numberField(o.doc, name, ships[id] ?? null, '0', o.locale);
    grid.append(wrap);
    inputs.push([id, input]);
  }
  if (!inputs.length) grid.append(el(o.doc, 'span', 'fut-fnote', o.t('fleet.noShips')));
  return {
    el: grid,
    read: () => {
      const out: Record<string, number> = {};
      for (const [id, input] of inputs) {
        const n = parseAmount(input.value);
        if (n > 0) out[id] = n;
      }
      return out;
    },
  };
}

/** Metal, crystal, deuterium to keep. */
function resourceFields(o: FleetOptions, res: Reserve['resources']): { el: HTMLElement; read: () => Reserve['resources'] } {
  const grid = el(o.doc, 'div', 'fut-fgrid');
  const inputs = (['metal', 'crystal', 'deuterium'] as const).map((k) => {
    const [wrap, input] = numberField(o.doc, o.t(`res.${k}`), res[k] || null, '0', o.locale);
    grid.append(wrap);
    return [k, input] as const;
  });
  return {
    el: grid,
    read: () => {
      const out = { metal: 0, crystal: 0, deuterium: 0 };
      for (const [k, input] of inputs) out[k] = parseAmount(input.value);
      return out;
    },
  };
}

/** Short name of a body for the lists: "Colonia" or "Colonia ☾". */
function shortName(o: FleetOptions, id: number): string {
  const b = o.bodies.find((x) => x.planetId === id || x.moonId === id);
  return b ? `${b.name}${b.moonId === id ? ' ☾' : ''}` : String(id);
}

/**
 * Where a body's fleetsave goes, as it sends it: an empty galaxy or system is that body's own, «+1» / «-1»
 * counted from it, inside the universe's systems (round or not, from the public API or the page).
 */
function saveTarget(o: Pick<FleetOptions, 'doc' | 'store' | 'bodies'>, save: FleetsaveProfile, id: number | null): string {
  const c = parseCoords(o.bodies.find((b) => b.planetId === id || b.moonId === id)?.coords ?? '');
  if (!c) return `${save.galaxy ?? '·'}:${save.system ?? (systemText(save) || '·')}:${save.position}`;
  const u = universeOf(o.doc, o.store.get<ServerData | null>(SERVER_DATA_KEY, null));
  const r = resolveTarget(save, { galaxy: c[0], system: c[1] }, { systems: u.systems, donut: u.donutSystem });
  return `${r.galaxy}:${r.system}:${r.position}`;
}

const SWITCH: Partial<Record<ReserveSection, 'shipsOn' | 'resourcesOn' | 'gateOn'>> = { ships: 'shipsOn', resources: 'resourcesOn', gate: 'gateOn' };

/** The name of a rule, as the column heads and the boxes show it. */
function ruleName(t: FleetOptions['t'], section: ReserveSection): string {
  return t(section === 'fleetsave' ? 'fleet.fleetsave' : `fleet.rule.${section}`);
}

/** Every ship type by id, named as the fleet page or the game names them (also away from the fleet page). */
function shipNames(o: Pick<FleetOptions, 'doc' | 'store' | 'locale'>): [string, string][] {
  const onPage = readShipSlots(o.doc);
  if (onPage.length) return onPage.map((s) => [s.id, s.name]);
  const info = o.store.get<Record<string, { name: string }>>(SHIPS_INFO_KEY, {});
  const learned = o.store.get<TechNames>(TECH_NAMES_KEY, {});
  return FLEET_PAGE_SHIPS.map((id) => [String(id), info[id]?.name || techName(Number(id), o.locale, learned)]);
}

/**
 * What a rule of a body keeps, in a few words: the ships one by one, the resources by kind, the fleetsave's
 * target; "Vuota" when it keeps nothing. `brief`: the ships as one total (the list of every body).
 */
function ruleText(o: FleetOptions, p: Required<FleetProfile>, id: number, section: ReserveSection, brief = false): string {
  const { t, locale } = o;
  if (sectionEmpty(p, section)) return t('fleet.rule.empty');
  const ships = (list: Record<string, number>) => {
    if (brief) return formatUnits(Object.values(list).reduce((a, n) => a + n, 0), locale);
    const names = new Map(shipNames(o));
    return Object.entries(list)
      .filter(([, n]) => n > 0)
      .map(([sid, n]) => `${names.get(sid) ?? `#${sid}`} ${formatUnits(n, locale)}`)
      .join(', ');
  };
  switch (section) {
    case 'ships':
      return ships(p.reserve.ships);
    case 'gate':
      return ships(p.gate);
    case 'resources': {
      const r = p.reserve.resources;
      if (brief) return formatUnits(r.metal + r.crystal + r.deuterium, locale);
      return (['metal', 'crystal', 'deuterium'] as const)
        .filter((k) => r[k] > 0)
        .map((k) => `${t(`res.short.${k}`)} ${formatUnits(r[k], locale)}`)
        .join(' · ');
    }
    case 'fleetsave': {
      if (!p.save) return t('fleet.rule.saveReserveOnly');
      return `${saveTarget(o, p.save, id)} ${t(`mission.${p.save.mission}`)}`;
    }
  }
}

/**
 * Whether the same rule is set on other bodies too or only on this one; "spenta per tutti i corpi" in
 * front when its switch (one for every body, at the top of the Riserve tab) is off.
 */
function ruleBadge(o: FleetOptions, section: ReserveSection): HTMLElement {
  const { doc, t } = o;
  const profiles = loadProfiles(o.store);
  const settings = loadSettings(o.store);
  const key = SWITCH[section];
  const badge = el(doc, 'span', 'fut-fbadge');
  if (sectionEmpty(profileFor(profiles, o.bodyId), section)) {
    badge.classList.add('empty');
    badge.textContent = t('fleet.rule.empty');
    return badge;
  }
  const on = key ? settings[key] : true;
  badge.classList.add(on ? 'on' : 'off');
  const ids = o.bodies.flatMap((b) => [b.planetId, b.moonId]).filter((x): x is number => x !== null);
  const same = sameSection(profiles, o.bodyId, ids, section);
  const names = same.map((id) => shortName(o, id));
  const where = same.length
    ? t('fleet.rule.alsoOn', { list: names.slice(0, 3).join(', ') + (names.length > 3 ? ` +${names.length - 3}` : '') })
    : t('fleet.rule.onlyHere');
  badge.textContent = on ? where : `${t('fleet.rule.offAll')} · ${where}`;
  badge.title = same.length ? `${t('fleet.rule.sameTitle')}\n${names.join('\n')}` : t('fleet.rule.onlyHereTitle');
  return badge;
}

/**
 * A box for one rule: title, where it stands and its own "Copia su…" always in sight; the hint and the
 * fields fold away, open when the rule holds something. The copy opens under the fields (`picker`).
 */
function ruleBox(o: FleetOptions, section: ReserveSection, hint: string, fields: HTMLElement[], picker: (done: () => void) => HTMLElement): HTMLDetailsElement {
  const { doc, t } = o;
  const title = ruleName(t, section);
  const box = el(doc, 'details', 'fut-freserve');
  box.dataset.section = section;
  box.open = !sectionEmpty(profileFor(loadProfiles(o.store), o.bodyId), section);
  const head = el(doc, 'summary', 'fut-frulehead');
  const mark = el(doc, 'span', 'fut-fruleico');
  mark.innerHTML = iconSvg(section, 18);
  const inner = el(doc, 'div', 'fut-frulebody');
  const copy = el(doc, 'button', 'fut-fbtn fut-fcopyopen', t('fleet.copyTo'));
  copy.type = 'button';
  copy.setAttribute('aria-expanded', 'false');
  copy.setAttribute('aria-label', `${t('fleet.copyTo')} ${title}`);
  const close = () => {
    inner.querySelector('.fut-fcopy')?.remove();
    copy.setAttribute('aria-expanded', 'false');
  };
  copy.addEventListener('click', (e) => {
    // Inside the <summary>: the click must not fold the box.
    e.preventDefault();
    e.stopPropagation();
    if (inner.querySelector('.fut-fcopy')) return close();
    box.open = true;
    const p = picker(() => {
      close();
      head.querySelector('.fut-fbadge')?.replaceWith(ruleBadge(o, section));
      copy.focus();
    });
    inner.append(p);
    copy.setAttribute('aria-expanded', 'true');
    // It opens under the fields, often below the screen on a phone: bring it in sight.
    p.scrollIntoView?.({ block: 'nearest' });
    // Focus moves in only from the keyboard: after a mouse click the ring on «Tutti i pianeti» read as already chosen.
    if (e.detail === 0) p.querySelector<HTMLElement>('button')?.focus();
  });
  head.append(iconEl(doc), mark, el(doc, 'h5', '', title), ruleBadge(o, section), copy);
  inner.append(el(doc, 'p', 'fut-fnote', hint), ...fields);
  box.append(head, inner);
  return box;
}

/** The fold arrow of a rule box. */
function iconEl(doc: Document): HTMLElement {
  const span = el(doc, 'span', 'fold');
  span.innerHTML = iconSvg('caret', 14);
  return span;
}

/** The saved/copied line above an editor, when it sits in the rules panel. */
function statusOf(panel: HTMLElement): HTMLElement | null {
  return panel.closest('.fut-frules-panel')?.querySelector<HTMLElement>('.fut-fsaved') ?? null;
}

/** Which rules a settings tab edits: the reserves (Riserve) or the fleetsave (its own tab, Nicola 2026-12-07). */
export type RulesKind = 'reserves' | 'fleetsave';

/**
 * The editor of one body, for one tab: the reserves (ships, resources, jump gate) or the fleetsave (target
 * and what it leaves home). Each saves only its own part of the body's profile, read fresh, so the two tabs
 * never undo each other's values.
 */
function reserveEditor(o: FleetOptions, onSaved: (msg: string) => void, kind: RulesKind = 'reserves'): HTMLElement {
  const { doc, t } = o;
  const profile = profileFor(loadProfiles(o.store), o.bodyId);
  const moon = isMoon(o.bodies, o.bodyId);
  const panel = el(doc, 'div', 'fut-feditor');
  // As every choice in the settings window: saved as soon as a field is left, nothing to lose on the way out.
  const keep = (read: () => Partial<FleetProfile>) => {
    function store() {
      const all = loadProfiles(o.store);
      all[String(o.bodyId)] = { ...profileFor(all, o.bodyId), ...read() };
      o.store.set(PROFILES_KEY, all);
    }
    panel.addEventListener('change', (e) => {
      if ((e.target as Element).closest('.fut-fcopy')) return;
      store();
      onSaved('');
      statusOf(panel)?.replaceChildren(doc.createTextNode(t('fleet.saved')));
    });
    return store;
  };
  // Each rule copies on its own; what was typed is saved first.
  const copyOf = (section: ReserveSection, store: () => void) => (done: () => void) =>
    copyPicker(o, section, store, (ids) => {
      o.store.set(PROFILES_KEY, copySections(loadProfiles(o.store), o.bodyId, ids, [section]));
      onSaved(t('fleet.copied', { count: ids.length }));
      done();
    });

  if (kind === 'reserves') {
    // Ships and resources are separate rules: either can be switched off alone (at the top of the tab).
    const ships = shipFields(o, profile.reserve.ships);
    const res = resourceFields(o, profile.reserve.resources);
    // The jump gate only exists on moons.
    const gate = moon ? shipFields(o, profile.gate) : null;
    const store = keep(() => ({ reserve: { ships: ships.read(), resources: res.read() }, ...(gate ? { gate: gate.read() } : {}) }));
    panel.append(ruleBox(o, 'ships', t('fleet.rule.shipsHint'), [ships.el], copyOf('ships', store)));
    panel.append(ruleBox(o, 'resources', t('fleet.rule.resourcesHint'), [res.el], copyOf('resources', store)));
    if (gate) panel.append(ruleBox(o, 'gate', t('fleet.rule.gateHint'), [gate.el], copyOf('gate', store)));
    return panel;
  }

  // Fleetsave: the mission first (it sets what the rest means), then the target, plus its own ships and
  // resources to keep; no switch, it ignores the others. Nicola, 2026-12-07.
  const saveGrid = el(doc, 'div', 'fut-fgrid wide');
  const saved = profile.save;
  // The edited body's own coordinates (the settings window opens anywhere, not only on that body).
  const own = o.bodies.find((b) => b.planetId === o.bodyId || b.moonId === o.bodyId)?.coords.split(':').map(Number);
  const origin = own && own.length === 3 ? { galaxy: own[0]!, system: own[1]! } : originCoords(doc);
  // A body saved with a mission no longer offered keeps it, as its own last option.
  const missions = saved && !FLEETSAVE_MISSIONS.includes(saved.mission) ? [...FLEETSAVE_MISSIONS, saved.mission] : FLEETSAVE_MISSIONS;
  const [misWrap, misSel] = selectField(doc, t('fleet.mission'), missions.map((m) => [String(m), t(`mission.${m}`)]), String(saved?.mission ?? 6));
  const [gWrap, gIn] = numberField(doc, t('fleet.galaxy'), saved?.galaxy ?? null, origin ? String(origin.galaxy) : '');
  const [sWrap, sIn] = numberField(doc, t('fleet.system'), systemText(saved), origin ? String(origin.system) : '');
  // «+1» and «-1» too: the phone's number pad has no signs.
  sIn.inputMode = 'text';
  const [pWrap, pIn] = numberField(doc, t('fleet.position'), saved?.position ?? null, '16');
  const [typeWrap, typeSel] = selectField(
    doc,
    t('fleet.type'),
    [['1', t('fleet.typePlanet')], ['3', t('fleet.typeMoon')], ['2', t('fleet.typeDebris')]],
    String(saved?.type ?? 1),
  );
  const [holdWrap, holdSel] = selectField(doc, t('fleet.save.hold'), HOLD_HOURS.map((h) => [String(h), t('fleet.save.hours', { n: h })]), String(saved?.hold ?? 0));
  // Steps of 5 % for the General, as the game's own speed bar.
  const half = halfSpeedSteps(doc, getDispatcher());
  const [spdWrap, spdSel] = selectField(
    doc,
    t('fleet.speed'),
    speedSteps(half).map((v) => [String(v), `${v}%`]),
    String(nearestSpeed(saved?.speed ?? 10, half)),
  );
  // Schieramento goes to one of the player's own bodies: a picker fills the coordinates (the body edited is not offered).
  const mine: PickBody[] = o.bodies.flatMap((b) => [
    ...(b.planetId !== null ? [{ id: b.planetId, name: b.name, coords: b.coords, moon: false }] : []),
    ...(b.moonId !== null ? [{ id: b.moonId, name: b.name, coords: b.coords, moon: true }] : []),
  ]);
  const pickWrap = el(doc, 'div', 'fut-ffield fut-fpickto');
  const drawPicker = () => {
    const g = parseAmount(gIn.value), sys = parseSystem(sIn.value), pos = parseAmount(pIn.value), moonPicked = typeSel.value === '3';
    const current = mine.find((b) => {
      const c = parseCoords(b.coords);
      return c && c[0] === g && sys?.system === c[1] && c[2] === pos && b.moon === moonPicked;
    });
    const picker = bodyPicker(doc, {
      bodies: mine,
      current: current?.id ?? null,
      enabled: new Set(mine.map((b) => b.id).filter((id) => id !== o.bodyId)),
      moonWord: t('fleet.typeMoon'),
      label: t('fleet.save.pickOwn'),
      // The button sits at the right edge of the row: its list lines up there, inside the box.
      onPick: (id) => {
        const b = mine.find((x) => x.id === id);
        const c = b && parseCoords(b.coords);
        if (!b || !c) return;
        gIn.value = String(c[0]);
        sIn.value = String(c[1]);
        pIn.value = String(c[2]);
        typeSel.value = b.moon ? '3' : '1';
        // Saved as any field left by hand.
        gIn.dispatchEvent(new Event('change', { bubbles: true }));
        drawPicker();
      },
    });
    pickWrap.replaceChildren(el(doc, 'span', '', t('fleet.save.pickOwn')), picker);
  };
  // What each mission asks: the hours for Stazionamento, the own bodies for Schieramento.
  const showFor = (mission: number) => {
    holdWrap.hidden = mission !== HOLD_MISSION;
    pickWrap.hidden = mission !== DEPLOY_MISSION;
    if (mission === DEPLOY_MISSION) drawPicker();
  };
  misSel.addEventListener('change', () => {
    const m = Number(misSel.value);
    // The usual target of the mission, chosen by the player's change only: a saved type stays as it is on opening.
    if (m !== DEPLOY_MISSION) typeSel.value = String(fleetsaveType(m));
    showFor(m);
  });
  sIn.addEventListener('input', () => sIn.toggleAttribute('aria-invalid', parseSystem(sIn.value) === null));
  showFor(Number(misSel.value));
  saveGrid.append(misWrap, pickWrap, gWrap, sWrap, pWrap, typeWrap, holdWrap, spdWrap);
  const saveShips = shipFields(o, profile.saveReserve.ships);
  const saveRes = resourceFields(o, profile.saveReserve.resources);
  const store = keep(() => {
    const position = parseAmount(pIn.value);
    // A system that does not read («1a»): the one saved stays until it is put right.
    const now = profileFor(loadProfiles(o.store), o.bodyId).save;
    const sys = parseSystem(sIn.value) ?? { system: now?.system ?? null, delta: now?.systemDelta ?? 0 };
    const mission = Number(misSel.value);
    const hold = mission === HOLD_MISSION ? Number(holdSel.value) : 0;
    // Optional parts only when they say something: two equal fleetsaves stay equal (badges, «Copia su…»).
    const save: FleetsaveProfile | null =
      position >= 1 && position <= 17
        ? {
            galaxy: parseAmount(gIn.value) || null,
            system: sys.system,
            ...(sys.system === null && sys.delta ? { systemDelta: sys.delta } : {}),
            position,
            type: Number(typeSel.value) as 1 | 2 | 3,
            mission,
            speed: Number(spdSel.value),
            ...(hold ? { hold } : {}),
          }
        : null;
    return { saveReserve: { ships: saveShips.read(), resources: saveRes.read() }, save };
  });
  const box = ruleBox(o, 'fleetsave', t('fleet.fleetsaveHint'), [
    saveGrid,
    el(doc, 'h6', '', t('fleet.rule.saveShips')),
    saveShips.el,
    el(doc, 'h6', '', t('fleet.rule.saveResources')),
    saveRes.el,
  ], copyOf('fleetsave', store));
  // The tab's only box: open even while empty, the fields are what the player came for.
  box.open = true;
  panel.append(box);
  return panel;
}

/**
 * "Copia su…" of one rule: every other body (moons only for the jump gate) with what that rule keeps there
 * now (empty, the same as here, or its own values), quick picks, and a button that says how many change.
 * Nothing is picked to start with. Copying an empty rule clears it on the bodies picked.
 */
function copyPicker(o: FleetOptions, section: ReserveSection, save: () => void, onCopy: (ids: number[]) => void): HTMLElement {
  const { doc, t } = o;
  // What was typed here and not left yet counts: the picker shows the rule as it will be copied.
  save();
  const profiles = loadProfiles(o.store);
  const src = profileFor(profiles, o.bodyId);
  const empty = sectionEmpty(src, section);
  const box = el(doc, 'div', 'fut-fcopy');
  box.setAttribute('role', 'group');
  const rule = ruleName(t, section);
  box.setAttribute('aria-label', t('fleet.copy.title', { rule, body: shortName(o, o.bodyId) }));
  box.append(el(doc, 'h6', '', t('fleet.copy.title', { rule, body: shortName(o, o.bodyId) })));
  box.append(el(doc, 'p', 'fut-fcopysrc', empty ? t('fleet.copy.srcEmpty') : ruleText(o, src, o.bodyId, section)));
  // A target written out sends every body to the same place; an empty one is each body's own.
  if (section === 'fleetsave' && src.save && (src.save.galaxy !== null || src.save.system !== null)) box.append(el(doc, 'p', 'fut-fnote warn', t('fleet.copy.saveWarn')));

  const ids = o.bodies.flatMap((b) => [b.planetId, b.moonId]).filter((x): x is number => x !== null && x !== o.bodyId);
  const same = new Set(sameSection(profiles, o.bodyId, ids, section));
  const rows: { id: number; moon: boolean; empty: boolean; input: HTMLInputElement }[] = [];
  const list = (moon: boolean) => {
    const wrap = el(doc, 'div', 'fut-fcopylist');
    for (const id of ids.filter((x) => isMoon(o.bodies, x) === moon)) {
      if (section === 'gate' && !moon) continue;
      const p = profileFor(profiles, id);
      const isEmpty = sectionEmpty(p, section);
      const label = el(doc, 'label', 'fut-fcopyrow');
      const input = el(doc, 'input');
      input.type = 'checkbox';
      const name = el(doc, 'span', 'nm');
      name.append(el(doc, 'b', '', shortName(o, id)), el(doc, 'small', '', o.bodies.find((b) => b.planetId === id || b.moonId === id)?.coords ?? ''));
      const now = el(doc, 'span', `now${same.has(id) ? ' same' : isEmpty ? ' unset' : ''}`, same.has(id) ? t('fleet.copy.same') : ruleText(o, p, id, section));
      // A long list of ships is cut on one line: the whole of it on hover.
      now.title = ruleText(o, p, id, section);
      label.append(input, name, now);
      wrap.append(label);
      rows.push({ id, moon, empty: isEmpty, input });
    }
    return wrap;
  };
  const planets = list(false);
  const moons = list(true);
  const go = el(doc, 'button', 'fut-fbtn primary');
  go.type = 'button';
  const count = () => {
    const n = rows.filter((r) => r.input.checked).length;
    go.disabled = n === 0;
    go.textContent = t(empty ? 'fleet.copy.clear' : 'fleet.copy.go', { n });
  };
  const pick = (which: (r: (typeof rows)[number]) => boolean) => {
    for (const r of rows) r.input.checked = which(r);
    count();
  };
  const quick = el(doc, 'div', 'fut-fcopyquick');
  if (planets.childElementCount) quick.append(button(doc, t('fleet.pickPlanets'), () => pick((r) => !r.moon)));
  if (moons.childElementCount) quick.append(button(doc, t('fleet.pickMoons'), () => pick((r) => r.moon)));
  if (!empty) quick.append(button(doc, t('fleet.copy.onlyEmpty'), () => pick((r) => r.empty)));
  quick.append(button(doc, t('fleet.pickNone'), () => pick(() => false)));
  const scroll = el(doc, 'div', 'fut-fcopyscroll');
  if (planets.childElementCount) scroll.append(el(doc, 'h6', '', t('dash.planets')), planets);
  if (moons.childElementCount) scroll.append(el(doc, 'h6', '', t('dash.moons')), moons);
  box.append(quick, scroll);
  box.addEventListener('change', count);
  go.addEventListener('click', (e) => {
    e.preventDefault();
    const chosen = rows.filter((r) => r.input.checked).map((r) => r.id);
    if (chosen.length) onCopy(chosen);
  });
  const actions = el(doc, 'div', 'fut-factions');
  actions.append(go);
  box.append(actions);
  count();
  return box;
}

/* ------------------------------------------------------------------ */
/* Bar                                                                 */
/* ------------------------------------------------------------------ */

/** Points of the universe's first player, from the cached public highscore; undefined when not known yet. */
function topScore(store: Store): number | undefined {
  const ranks = store.get<UniverseRanks | null>(UNIVERSE_RANKS_KEY, null);
  const best = ranks ? Math.max(0, ...Object.values(ranks.ranks).map(([, points]) => points)) : 0;
  return best > 0 ? best : undefined;
}

function universeSpeed(doc: Document): number {
  const n = Number(doc.querySelector('meta[name="ogame-universe-speed"]')?.getAttribute('content'));
  return Number.isFinite(n) && n > 0 ? n : 1;
}


/* ------------------------------------------------------------------ */
/* Rules of every planet and moon, shown in Future's settings window  */
/* ------------------------------------------------------------------ */

export interface BodyRulesOptions {
  doc: Document;
  store: Store;
  t: FleetOptions['t'];
  locale: string;
  bodies: FleetBody[];
  /** Body to open on (the fleet page's Regole opens the body it stands on); none = the list. */
  bodyId?: number | null;
  /** After a saved change: the fleet bar redraws. */
  onChange?: () => void;
  /** The Riserve tab (default) or the Fleetsave tab. */
  kind?: RulesKind;
}

/**
 * A body's fleetsave in the list of the Fleetsave tab, one value per column: target, mission, speed, then the
 * ships and the resources it leaves home. Null where there is nothing (shown as «da impostare» or a dash).
 */
function saveCells(o: FleetOptions, p: Required<FleetProfile>, id: number): [string, string | null][] {
  const { t, locale } = o;
  const save = p.save;
  const type = save ? ({ 1: '', 2: ` ${t('fleet.typeDebris')}`, 3: ' ☾' } as const)[save.type] : '';
  const ships = Object.values(p.saveReserve.ships).reduce((a, n) => a + n, 0);
  const r = p.saveReserve.resources;
  const res = r.metal + r.crystal + r.deuterium;
  return [
    [t('fleet.save.target'), save ? `${saveTarget(o, save, id)}${type}` : null],
    [t('fleet.mission'), save ? t(`mission.${save.mission}`) : null],
    [t('fleet.speed'), save ? `${save.speed}%` : null],
    [t('fleet.rule.ships'), ships ? formatUnits(ships, locale) : null],
    [t('fleet.rule.resources'), res ? formatUnits(res, locale) : null],
  ];
}

/** An on/off switch as the settings window draws them (its shadow root styles `.switch`). */
function switchButton(doc: Document, label: string, on: boolean, onFlip: () => void, title = ''): HTMLButtonElement {
  const b = el(doc, 'button', 'switch');
  b.type = 'button';
  b.setAttribute('role', 'switch');
  b.setAttribute('aria-checked', String(on));
  b.setAttribute('aria-label', label);
  if (title) b.title = title;
  b.append(el(doc, 'i', 'sw-track'));
  b.addEventListener('click', (e) => {
    e.preventDefault();
    onFlip();
  });
  return b;
}

/**
 * The top of the Riserve tab: the three switches for every body (off = the rule is kept, not used), then
 * where each reserve holds, one action per line under its heading, a switch per rule it can leave aside.
 */
function reserveOverview(r: BodyRulesOptions, moons: boolean, redraw: () => void): HTMLElement[] {
  const { doc, t } = r;
  const settings = loadSettings(r.store);
  const set = (next: Partial<FleetSettings>) => {
    r.store.set(SETTINGS_KEY, { ...loadSettings(r.store), ...next });
    r.onChange?.();
    redraw();
  };
  const masters = el(doc, 'div', 'fut-fmasters');
  masters.setAttribute('role', 'group');
  masters.setAttribute('aria-label', t('fleet.rules.masters'));
  for (const section of ['ships', 'resources', 'gate'] as const) {
    if (section === 'gate' && !moons) continue;
    const key = SWITCH[section]!;
    const item = el(doc, 'span', 'fut-fmaster');
    const ico = el(doc, 'span', 'fut-fruleico');
    ico.innerHTML = iconSvg(section, 16);
    item.append(ico, el(doc, 'b', '', ruleName(t, section)), switchButton(doc, ruleName(t, section), settings[key], () => set({ [key]: !settings[key] }), t('fleet.rules.mastersHint')));
    masters.append(item);
  }

  const table = el(doc, 'div', 'fut-fuses');
  table.setAttribute('role', 'table');
  table.setAttribute('aria-label', t('fleet.reserveUseTitle'));
  const head = el(doc, 'div', 'fut-fuse head');
  head.setAttribute('role', 'row');
  for (const text of ['', ruleName(t, 'ships'), ruleName(t, 'resources')]) {
    const c = el(doc, 'span', '', text);
    c.setAttribute('role', 'columnheader');
    head.append(c);
  }
  table.append(head);
  let group = '';
  for (const [use, cells] of Object.entries(RESERVE_USES) as [ReserveUse, (typeof RESERVE_USES)[ReserveUse]][]) {
    if (cells.group !== group) {
      group = cells.group;
      const g = el(doc, 'div', 'fut-fuse sect', t(`fleet.useGroup.${group}`));
      g.setAttribute('role', 'row');
      table.append(g);
    }
    const row = el(doc, 'div', 'fut-fuse');
    row.setAttribute('role', 'row');
    const name = el(doc, 'span', 'nm');
    name.setAttribute('role', 'rowheader');
    name.append(el(doc, 'b', '', t(`fleet.use.${use}`)), el(doc, 'small', '', t(`settings.use.${use}`)));
    row.append(name);
    for (const rule of ['ships', 'resources'] as const) {
      const cell = el(doc, 'span', 'cell');
      cell.setAttribute('role', 'cell');
      const master = settings[SWITCH[rule]!];
      // The rule is off for every body: its column is quiet, the choices stay as they are.
      if (!master) cell.classList.add('off');
      const key = ignoreKey(cells[rule]);
      if (key) {
        const holds = !settings[key];
        cell.append(switchButton(doc, `${t(`fleet.use.${use}`)}: ${ruleName(t, rule)}`, holds, () => set({ [key]: holds }), t(holds ? 'fleet.use.holds' : 'fleet.use.free')));
      } else {
        cell.classList.add('fixed');
        cell.textContent = cells[rule] === 'always' ? t('fleet.use.always') : '—';
        cell.title = t(cells[rule] === 'always' ? 'fleet.use.alwaysHint' : 'fleet.use.none');
      }
      row.append(cell);
    }
    table.append(row);
  }
  // Where «Salta questo corpo» holds: one switch per round (Nicola, 2026-12-08; before, expeditions only).
  const skips = el(doc, 'div', 'fut-fuses one');
  skips.setAttribute('role', 'table');
  skips.setAttribute('aria-label', t('fleet.skipUseTitle'));
  for (const use of SKIP_USES) {
    const row = el(doc, 'div', 'fut-fuse');
    row.setAttribute('role', 'row');
    const name = el(doc, 'span', 'nm');
    name.setAttribute('role', 'rowheader');
    name.append(el(doc, 'b', '', t(`fleet.skipUse.${use}`)), el(doc, 'small', '', t(`settings.skipUse.${use}`)));
    const cell = el(doc, 'span', 'cell');
    cell.setAttribute('role', 'cell');
    const holds = settings.skipIn.includes(use);
    cell.append(
      switchButton(doc, `${t('fleet.rule.skipHere')}: ${t(`fleet.skipUse.${use}`)}`, holds, () => set({ skipIn: holds ? settings.skipIn.filter((u) => u !== use) : [...settings.skipIn, use] }), t(holds ? 'fleet.skipUse.holds' : 'fleet.skipUse.free')),
    );
    row.append(name, cell);
    skips.append(row);
  }
  return [
    secTitle(doc, 'rules', t('fleet.rules.masters')),
    masters,
    secTitle(doc, 'reserve', t('fleet.reserveUseTitle')),
    table,
    el(doc, 'p', 'fut-fnote', t('fleet.use.foot')),
    secTitle(doc, 'skip', t('fleet.skipUseTitle')),
    skips,
    el(doc, 'p', 'fut-fnote', t('fleet.skipUse.foot')),
  ];
}

/**
 * The Riserve tab of the settings window: on top the switches for every body and where each reserve holds,
 * then every body with its reserves and jump gate at a glance, the empty ones marked; a tap opens that body's
 * rules. One place for them, from any page (Nicola, 2026-12-04: everything about the reserves together,
 * before split between this tab and Flotta). With `kind: 'fleetsave'` the Fleetsave tab: the same list of
 * bodies with where each one's fleet flees (Nicola, 2026-12-07: out of Riserve, where it was hidden).
 */
/** A group's title in the rules panel: its icon and its name, as every group title in the settings. */
function secTitle(doc: Document, glyph: IconName, text: string): HTMLElement {
  const h = el(doc, 'h5', 'fut-fsec');
  const gi = el(doc, 'span', 'gi');
  gi.innerHTML = iconSvg(glyph, 16);
  h.append(gi, doc.createTextNode(text));
  return h;
}

export function bodyRulesPanel(r: BodyRulesOptions): HTMLElement {
  const { doc, t } = r;
  const kind = r.kind ?? 'reserves';
  const root = el(doc, 'div', 'fut-frules-panel');
  const opts = (id: number): FleetOptions => ({ doc, store: r.store, bodyId: id, bodies: r.bodies, t, locale: r.locale });
  const ids = r.bodies.flatMap((b) => [b.planetId, b.moonId]).filter((x): x is number => x !== null);
  const status = el(doc, 'span', 'fut-fsaved');
  status.setAttribute('role', 'status');
  // Planets or moons, one list at a time, as the Dashboard shows them (Nicola: the same views everywhere).
  const moonIds = ids.filter((id) => isMoon(r.bodies, id));
  let scope: 'planet' | 'moon' = r.bodyId && moonIds.includes(r.bodyId) ? 'moon' : 'planet';
  const showList = () => {
    const profiles = loadProfiles(r.store);
    if (!moonIds.length) scope = 'planet';
    const shown = ids.filter((id) => moonIds.includes(id) === (scope === 'moon'));
    const switcher = el(doc, 'span', 'control fut-fscope');
    switcher.setAttribute('role', 'group');
    for (const [key, label, count] of [['planet', t('dash.planets'), ids.length - moonIds.length], ['moon', t('dash.moons'), moonIds.length]] as const) {
      const b = el(doc, 'button', 'seg');
      b.type = 'button';
      b.disabled = !count;
      b.setAttribute('aria-pressed', String(scope === key));
      b.append(icon(doc, key, 14), el(doc, 'span', '', label), el(doc, 'i', '', String(count)));
      b.addEventListener('click', () => {
        if (scope === key) return;
        scope = key;
        showList();
      });
      switcher.append(b);
    }
    const sections = (['ships', 'resources', 'gate'] as const).filter((sec) => sec !== 'gate' || scope === 'moon');
    // Each row: its cells as [what it is, value or null when unset].
    const cellsOf = (o: FleetOptions, p: Required<FleetProfile>, id: number): [string, string | null][] =>
      kind === 'fleetsave' ? saveCells(o, p, id) : sections.map((sec) => [ruleName(t, sec), sectionEmpty(p, sec) ? null : ruleText(o, p, id, sec, true)]);
    const table = el(doc, 'div', `fut-fbodies ${kind === 'fleetsave' ? 'saves' : scope === 'moon' ? 'moons' : 'planets'}`);
    table.setAttribute('role', 'list');
    const head = el(doc, 'div', 'fut-fbrow head');
    head.setAttribute('aria-hidden', 'true');
    table.append(head);
    for (const id of shown) {
      const o = opts(id);
      const cells = cellsOf(o, profileFor(profiles, id), id);
      if (head.childElementCount === 0) head.append(el(doc, 'span', '', ''), ...cells.map(([l]) => el(doc, 'span', '', l)));
      const row = el(doc, 'button', 'fut-fbrow');
      row.type = 'button';
      row.setAttribute('role', 'listitem');
      const name = el(doc, 'span', 'nm');
      name.append(el(doc, 'b', '', shortLabel(o, id)), el(doc, 'small', '', r.bodies.find((b) => b.planetId === id || b.moonId === id)?.coords ?? ''));
      row.append(name);
      // A body with no fleetsave at all: one «da impostare» across the row, not a line of dashes.
      if (kind === 'fleetsave' && cells.every(([, v]) => v === null)) row.append(el(doc, 'span', 'unset all', t('fleet.rule.unset')));
      else
        cells.forEach(([label, value], i) => {
          // Without a target the fleetsave is off: «da impostare» there, a dash under its other columns.
          const c = el(doc, 'span', value === null ? 'unset' : 'set', value ?? (kind === 'fleetsave' && i > 0 ? '—' : t('fleet.rule.unset')));
          // On a phone the column heads are gone: each value says what it is.
          c.dataset.l = label;
          row.append(c);
        });
      row.setAttribute('aria-label', bodyLabel(o, id));
      row.addEventListener('click', () => showBody(id));
      table.append(row);
    }
    const top = el(doc, 'div', 'fut-fbtop');
    top.append(secTitle(doc, kind === 'fleetsave' ? 'fleetsave' : 'planet', t(kind === 'fleetsave' ? 'fleet.save.listTitle' : 'fleet.rules.values')), switcher);
    if (kind === 'fleetsave') root.replaceChildren(el(doc, 'p', 'fut-fnote', t('fleet.save.listHint')), top, table);
    else root.replaceChildren(el(doc, 'p', 'fut-fnote', t('fleet.bodiesHint')), ...reserveOverview(r, moonIds.length > 0, showList), top, table);
  };
  const showBody = (id: number) => {
    const o = opts(id);
    const back = el(doc, 'button', 'fut-fbtn fut-fback');
    back.append(icon(doc, 'back', 14), doc.createTextNode(t('fleet.bodiesAll')));
    back.type = 'button';
    back.addEventListener('click', () => {
      status.textContent = '';
      showList();
    });
    const which = kind === 'fleetsave' ? 'save' : 'edit';
    const title = el(doc, 'h4', '', t(isMoon(r.bodies, id) ? `fleet.${which}TitleMoon` : `fleet.${which}TitlePlanet`, { body: bodyLabel(o, id) }));
    const top = el(doc, 'div', 'fut-fbtop');
    top.append(back, status);
    // Only the line above changes: the editor stays as it is (open boxes, scroll), a copy redraws its own badge.
    const saved = (msg: string) => {
      r.onChange?.();
      status.textContent = msg;
    };
    root.replaceChildren(top, title, reserveEditor(o, saved, kind));
  };
  if (r.bodyId && ids.includes(r.bodyId)) showBody(r.bodyId);
  else showList();
  return root;
}

/* ------------------------------------------------------------------ */
/* Action bar                                                          */
/* ------------------------------------------------------------------ */

function shortLabel(o: FleetOptions, id: number | null): string {
  if (!id) return o.t('fleet.pickDest');
  const b = o.bodies.find((x) => x.planetId === id || x.moonId === id);
  if (!b) return o.t('fleet.pickDest');
  return `${b.name}${b.moonId === id ? ' ☾' : ''}`;
}

/**
 * The line that speaks for the icon-only bar: what happened last (role=status) and, while the
 * pointer or the focus is on a control, what that control does.
 */
function readout(doc: Document, text: string) {
  const box = el(doc, 'span', 'fut-fread');
  const tip = el(doc, 'span', 'tip');
  tip.setAttribute('aria-hidden', 'true');
  const info = el(doc, 'span', 'fut-finfo', text);
  info.setAttribute('role', 'status');
  box.append(tip, info);
  const clear = () => tip.replaceChildren();
  return {
    box,
    say(msg: string, err = false) {
      clear();
      info.textContent = msg;
      info.classList.toggle('err', err);
    },
    peek(node: HTMLElement, name: string, detail: string) {
      const show = () => tip.replaceChildren(el(doc, 'b', '', name), doc.createTextNode(detail ? ` ${detail}` : ''));
      node.addEventListener('mouseenter', show);
      node.addEventListener('focus', show);
      node.addEventListener('mouseleave', clear);
      node.addEventListener('blur', clear);
    },
  };
}

/** An action of the bar: its icon over its short name, the key printed in the corner; the full name is its accessible label. */
function tile(doc: Document, icon: IconName, label: string, onClick: () => void, cls = '', key = '', name = ''): HTMLButtonElement {
  const b = el(doc, 'button', `fut-fact ${cls}`.trim());
  b.type = 'button';
  b.title = key ? `${label} [${keyLabel(key)}]` : label;
  b.setAttribute('aria-label', label);
  const ico = el(doc, 'span', 'ico');
  ico.innerHTML = iconSvg(icon, 20);
  b.append(ico);
  if (name) {
    const n = el(doc, 'span', 'name', name);
    n.setAttribute('aria-hidden', 'true');
    b.append(n);
  }
  if (key) {
    const cap = el(doc, 'kbd', '', keyLabel(key));
    cap.setAttribute('aria-hidden', 'true');
    b.append(cap);
  }
  b.addEventListener('click', (e) => {
    e.preventDefault();
    onClick();
  });
  return b;
}

/**
 * A reserve or round rule as a printed chip: its pip filled when on, its name, and what it keeps back.
 * A switch for assistive tech (role=switch); one click flips it.
 */
function ruleSwitch(doc: Document, icon: IconName, label: string, on: boolean, onClick: () => void, value?: Node | string): HTMLButtonElement {
  const b = el(doc, 'button', 'fut-fchip');
  b.type = 'button';
  b.setAttribute('role', 'switch');
  b.setAttribute('aria-checked', String(on));
  const ico = el(doc, 'span', 'ico');
  ico.innerHTML = iconSvg(icon, 14);
  b.append(el(doc, 'i', 'pip'), ico, el(doc, 'b', '', label));
  if (value !== undefined) {
    const v = el(doc, 'span', 'val');
    v.append(value);
    b.append(v);
  }
  b.setAttribute('aria-label', typeof value === 'string' && value ? `${label}: ${value}` : label);
  b.addEventListener('click', (e) => {
    e.preventDefault();
    onClick();
  });
  return b;
}

/**
 * A small button on each ship of the game's page 1, as OGLight has: it inverts that ship's
 * selection (100 of 5,000 picked becomes 4,900). Typed into the game's own field, so the game
 * recounts cargo and fuel itself. No request, no send.
 */
function addInvertButtons(o: FleetOptions): void {
  const { doc, t } = o;
  for (const slot of readShipSlots(doc)) {
    const tile = slot.input.closest('li');
    if (!tile || !slot.available || tile.querySelector('.fut-finv')) continue;
    const b = el(doc, 'button', 'fut-finv');
    b.type = 'button';
    b.title = t('fleet.invert');
    b.setAttribute('aria-label', `${t('fleet.invert')}: ${slot.name}`);
    b.innerHTML = iconSvg('invert', 12);
    b.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      // Read now, not when the button was drawn: the amount changes as fleets leave and land.
      const available = Number(tile.querySelector<HTMLElement>('.amount')?.dataset.value ?? 0) || 0;
      const picked = Math.min(available, parseAmount(slot.input.value));
      typeInto(slot.input, available - picked || '');
    });
    tile.append(b);
  }
}

/**
 * The game's orange "select all ships": right after it, the ships reserve (when switched on) is taken
 * back out of the selection, as in Future's own actions. Not during an expedition or a fleetsave round
 * (the expedition keeps no reserve, the fleetsave has its own), nor when the settings leave the ships rule
 * aside for the game's buttons (reserveFor 'game'). Nicola, 2026-11-26 / 2026-12-04.
 * COMPLIANCE: only the game's ship fields change, as the invert buttons do; nothing is sent.
 */
function keepReserveOnSelectAll(o: FleetOptions): void {
  const { doc } = o;
  const root = doc.documentElement;
  if (root.dataset.futSendAll) return;
  root.dataset.futSendAll = '1';
  doc.addEventListener('click', (e) => {
    const b = (e.target as Element | null)?.closest?.('#sendall, a.send_all');
    if (!b || !b.closest('#fleetdispatchcomponent, #fleet1')) return;
    // After the game's own handler has filled every field.
    (doc.defaultView ?? globalThis).setTimeout(() => {
      const current = pageState.get(doc)?.o ?? o;
      const mode = pageState.get(doc)?.active?.mode;
      if (mode === 'expedition' || mode === 'fleetsave') return;
      const settings = loadSettings(current.store);
      const keep = reserveFor(activeProfile(profileFor(loadProfiles(current.store), current.bodyId), settings).reserve, settings, 'game').ships;
      for (const slot of readShipSlots(doc)) {
        const k = keep[slot.id] ?? 0;
        if (k > 0) typeInto(slot.input, Math.max(0, slot.available - k) || '');
      }
    }, 0);
  });
}

/** On each ship of page 1, how many the ships reserve keeps on this body (when its switch is on). */
function markShipReserve(o: FleetOptions, keep: Record<string, number>): void {
  const { doc, t } = o;
  for (const slot of readShipSlots(doc)) {
    const tile = slot.input.closest('li');
    if (!tile) continue;
    tile.querySelector('.fut-fkeep')?.remove();
    const n = keep[slot.id] ?? 0;
    if (n <= 0) continue;
    const b = el(doc, 'span', 'fut-fkeep', `−${formatUnits(n, o.locale)}`);
    b.title = t('fleet.keepShips', { n: n.toLocaleString(o.locale) });
    tile.append(b);
  }
}

/**
 * Page 2: on each of the game's resource boxes, how much the resources reserve keeps here, as on the ship
 * tiles of page 1 («−10,0M» over the bottom of the resource picture). It sits on the box (`.res_wrap`), out
 * of the flow: next to the field it pushed the game's « » buttons onto a line of their own (Nicola, 2026-12-10).
 */
function markResourceReserve(o: FleetOptions, keep: Reserve['resources']): void {
  const { doc, t } = o;
  for (const k of ['metal', 'crystal', 'deuterium'] as const) {
    const input = doc.querySelector<HTMLInputElement>(`#fleet2 input#${k}`);
    const box = input?.closest('.res_wrap') ?? input?.parentElement;
    if (!box) continue;
    box.querySelector('.fut-fkeepres')?.remove();
    box.classList.toggle('fut-fkeephost', keep[k] > 0);
    if (keep[k] <= 0) continue;
    const b = el(doc, 'span', 'fut-fkeepres', `−${formatUnits(keep[k], o.locale)}`);
    b.title = t('fleet.keepResHint', { n: keep[k].toLocaleString(o.locale) });
    box.append(b);
  }
}

/** The cargo room of the ships picked on page 1, from the game's fields and its ship data. */
export function selectedCargo(doc: Document, capacityOf: (id: number) => number): number {
  return readShipSlots(doc).reduce((sum, s) => sum + Math.min(s.available, parseAmount(s.input.value) || 0) * capacityOf(Number(s.id)), 0);
}

/** Redraws the cargo room and the expedition check (set by watchSelectedCargo; Future's own actions call it). */
let drawCargo: (() => void) | null = null;

/** The expedition the form holds is short of cargo: what it should carry, what is picked, how many of the chosen ship are missing. */
export interface ExpShort {
  need: number;
  room: number;
  missing: number;
  ship: number;
}

/**
 * The game's form holds an expedition (mission 15) whose cargo room is below what it should carry (the
 * expedition target; with the cargo shared out over the free slots, this one's share). Null otherwise.
 */
export function expeditionShort(fd: FleetDispatcher, settings: FleetSettings, target: number): ExpShort | null {
  if (Number(fd.mission) !== 15 || target <= 0) return null;
  const ship = settings.expeditionShip;
  const cap = shipCapacityOf(fd, ship);
  const share = settings.expeditionSplit ? expeditionShare(shipsOnPlanet(fd)[String(ship)] ?? 0, freeExpeditionSlots(fd.expeditionCount, fd.maxExpeditionCount)) * cap : Infinity;
  const room = fd.getCargoCapacity();
  const short = expeditionShortfall(room, target, share);
  if (short <= 0) return null;
  return { need: room + short, room, missing: cap > 0 ? Math.ceil(short / cap) : 0, ship };
}

function watchSelectedCargo(o: FleetOptions, target: (fd: FleetDispatcher) => number): void {
  const { doc, t } = o;
  const draw = () => {
    const out = doc.querySelector<HTMLElement>('.fut-fcap');
    const fd = getDispatcher();
    const room = fd ? selectedCargo(doc, (id) => shipCapacityOf(fd, id)) : 0;
    // An expedition leaving with less cargo than it should carry (a fast round on a body with few left):
    // red on page 1 and above the game's send button on page 2. Only shown: nothing is held back.
    const short = fd ? expeditionShort(fd, loadSettings(o.store), target(fd)) : null;
    const slots = readShipSlots(doc);
    const warn = short ? t('fleet.expShort', { room: formatUnits(short.room, o.locale), need: formatUnits(short.need, o.locale), n: short.missing.toLocaleString(o.locale), ship: slots.find((x) => x.id === String(short.ship))?.name || shipName(short.ship, o.store.get<ShipsInfo>(SHIPS_INFO_KEY, {}), t) }) : '';
    for (const s of slots) {
      const tile = s.input.closest('li');
      if (!tile) continue;
      tile.classList.toggle('fut-fshort', !!short && EXPEDITION_SHIPS.includes(Number(s.id)) && (parseAmount(s.input.value) || 0) > 0);
      // On the chosen ship, how many are missing: the ring alone was easy to miss (Nicola, 2026-12-10).
      tile.querySelector('.fut-fmissing')?.remove();
      if (short && short.missing > 0 && s.id === String(short.ship)) {
        const b = el(doc, 'span', 'fut-fmissing', t('fleet.missingTile', { n: formatUnits(short.missing, o.locale) }));
        b.title = warn;
        tile.append(b);
      }
    }
    const buttons = doc.querySelector('#fleet2 #buttonz');
    let line = doc.querySelector<HTMLElement>('.fut-fexpwarn');
    if (short && buttons && !line) {
      line = el(doc, 'div', 'fut-fexpwarn');
      line.setAttribute('role', 'alert');
      buttons.before(line);
    }
    if (line) {
      line.hidden = !short;
      line.textContent = warn;
    }
    if (!out) return;
    // Lit as the pawn yellow: the one figure on this strip that changes while the player picks ships; red when short.
    out.replaceChildren();
    out.classList.toggle('short', !!short);
    if (room > 0 || short) {
      const ico = el(doc, 'span', 'ico');
      ico.innerHTML = iconSvg('cargo', 14);
      out.append(ico, el(doc, 'span', '', short ? t('fleet.cargoShort', { n: formatUnits(short.room, o.locale), need: formatUnits(short.need, o.locale) }) : t('fleet.cargoPicked', { n: formatUnits(room, o.locale) })));
    }
    out.title = short ? warn : room > 0 ? t('fleet.cargoPickedHint', { n: room.toLocaleString(o.locale) }) : '';
  };
  drawCargo = draw;
  draw();
  const list = doc.querySelector('#fleet1 #technologies');
  if (!list || (list as HTMLElement).dataset.futCap) return;
  (list as HTMLElement).dataset.futCap = '1';
  // After the game's own handler (its max and select-all buttons too).
  const later = () => (doc.defaultView ?? globalThis).setTimeout(draw, 0);
  for (const type of ['input', 'keyup', 'change', 'click']) list.addEventListener(type, later);
  // Also the mission picked on page 2 and the step from page 1 to page 2 (button or Invio).
  doc.addEventListener('click', (e) => {
    if ((e.target as Element | null)?.closest?.('#sendall, a.send_all, #resetall, a.reset_all, #fleet2, #continueToFleet2')) later();
  });
  doc.addEventListener('keyup', (e) => {
    if (e.key === 'Enter') later();
  });
}

/** What may leave of each resource with the reserve kept home (deuterium also keeps the flight's fuel). */
export function cappedByReserve(loaded: Reserve['resources'], onPlanet: Reserve['resources'], keep: Reserve['resources'], fuel: number): Reserve['resources'] {
  const cap = (k: keyof Reserve['resources']) => Math.max(0, Math.min(loaded[k], Math.floor(onPlanet[k] - keep[k] - (k === 'deuterium' ? fuel : 0))));
  return { metal: cap('metal'), crystal: cap('crystal'), deuterium: cap('deuterium') };
}

/**
 * The game's orange "all resources" on page 2: right after it, the resources reserve (when switched on)
 * stays home, as in Future's own actions. Not during an expedition or a fleetsave round, nor when the settings
 * leave the resources rule aside for the game's buttons (reserveFor 'game'). Nicola, 2026-11-26 / 2026-12-04.
 * COMPLIANCE: only the game's cargo fields change, through its own dispatcher; nothing is sent.
 */
/**
 * Firefox for Android: the game's speed bar takes its touch path there (document.createTouch exists), and on
 * lifting the finger reads the position from `event.pageX`, which a touch event does not have (it is in
 * `changedTouches`). The bar then fell to its lowest step and every later tap did the same: «goes to 10 and
 * sticks» (Nicola, 2026-11-26; reproduced in the Android emulator with a Firefox-like event). Before the game
 * reads it, the missing position is filled in with the finger's own. Chrome (mouse path) is untouched.
 * COMPLIANCE: only the event of the player's own tap is completed; no game action.
 */
export function fixSpeedBarTouch(doc: Document): void {
  const root = doc.documentElement;
  if (root.dataset.futSpeedTouch) return;
  root.dataset.futSpeedTouch = '1';
  doc.addEventListener(
    'touchend',
    (e) => {
      if (!(e.target as Element | null)?.closest?.('.percentageBar')) return;
      const touch = (e as TouchEvent).changedTouches?.[0];
      const ev = e as unknown as { pageX?: number; pageY?: number };
      if (!touch || typeof ev.pageX === 'number') return;
      Object.defineProperty(e, 'pageX', { value: touch.pageX, configurable: true });
      Object.defineProperty(e, 'pageY', { value: touch.pageY, configurable: true });
    },
    true,
  );
}

/**
 * A new speed on page 2 changes the fuel: the cargo Future loaded above a reserve is loaded again with it, so
 * what stays home is the reserve again (Nicola, 2026-12-08). Listened on the page once; the game's bar answers
 * a click (also a tap) and has set the new speed by the next turn.
 */
function followSpeed(doc: Document): void {
  const root = doc.documentElement;
  if (root.dataset.futFollowSpeed) return;
  root.dataset.futFollowSpeed = '1';
  doc.addEventListener('click', (e) => {
    if (!(e.target as Element | null)?.closest?.('#speedPercentage')) return;
    (doc.defaultView ?? globalThis).setTimeout(() => {
      const state = pageState.get(doc);
      const fd = getDispatcher();
      if (!state?.loaded || !fd) return;
      // Changed by hand: no longer followed.
      state.loaded = reloadCargo(fd, state.loaded) ?? undefined;
    }, 0);
  });
}

/**
 * Page 2 can change the fuel without a click on the speed: the game checks the target and gets the real distance
 * (Nicola, 2026-12-08: a fleetsave 100 systems away, page 1 said 12865, page 2 12200, and the 18181 deuterium of
 * fuel saved stayed on the moon). Each time the game redraws its fuel, the cargo Future loaded is loaded again
 * with it. COMPLIANCE: wraps the game's own redraw only to set the form's cargo fields; the player still sends.
 */
function followFuel(doc: Document): void {
  const fd = getDispatcher() as (FleetDispatcher & { futFuel?: boolean }) | null;
  if (!fd || fd.futFuel || typeof fd.refreshConsumption !== 'function') return;
  fd.futFuel = true;
  const redraw = fd.refreshConsumption.bind(fd);
  let busy = false;
  fd.refreshConsumption = () => {
    redraw();
    const state = pageState.get(doc);
    if (busy || !state?.loaded) return;
    busy = true;
    try {
      // Changed by hand: no longer followed.
      state.loaded = reloadCargo(fd, state.loaded) ?? undefined;
    } finally {
      busy = false;
    }
  };
}

function keepReserveOnLoadAll(o: FleetOptions): void {
  const { doc } = o;
  const root = doc.documentElement;
  if (root.dataset.futLoadAll) return;
  root.dataset.futLoadAll = '1';
  doc.addEventListener('click', (e) => {
    const b = (e.target as Element | null)?.closest?.('#allresources, #loadAllResources, .allresources');
    if (!b) return;
    (doc.defaultView ?? globalThis).setTimeout(() => {
      const current = pageState.get(doc)?.o ?? o;
      const mode = pageState.get(doc)?.active?.mode;
      if (mode === 'expedition' || mode === 'fleetsave') return;
      const settings = loadSettings(current.store);
      const keep = reserveFor(activeProfile(profileFor(loadProfiles(current.store), current.bodyId), settings).reserve, settings, 'game').resources;
      if (!keep.metal && !keep.crystal && !keep.deuterium) return;
      const fd = getDispatcher();
      if (!fd) return;
      const left = cappedByReserve(
        { metal: Number(fd.cargoMetal) || 0, crystal: Number(fd.cargoCrystal) || 0, deuterium: Number(fd.cargoDeuterium) || 0 },
        { metal: Number(fd.metalOnPlanet) || 0, crystal: Number(fd.crystalOnPlanet) || 0, deuterium: Number(fd.deuteriumOnPlanet) || 0 },
        keep,
        Math.ceil(Number(fd.getConsumption()) || 0),
      );
      fd.cargoMetal = left.metal;
      fd.cargoCrystal = left.crystal;
      fd.cargoDeuterium = left.deuterium;
      fd.refresh();
    }, 0);
  });
}

/** Shows `menu` under `anchor`, on <body> with fixed position, and closes it on a click away or a page scroll. */
function popup(doc: Document, anchor: HTMLElement, menu: HTMLElement): void {
  doc.querySelectorAll('.fut-fmenu').forEach((n) => n.remove());
  // On <body> with fixed position: inside the bar the game's ship panels covered and clipped it.
  const r = anchor.getBoundingClientRect();
  menu.style.top = `${Math.round(r.bottom + 4)}px`;
  menu.style.left = `${Math.round(r.left)}px`;
  doc.body.append(menu);
  const away = (e: MouseEvent) => {
    if (!menu.contains(e.target as Node)) {
      menu.remove();
      doc.removeEventListener('mousedown', away, true);
    }
  };
  doc.addEventListener('mousedown', away, true);
  // Fixed on screen: close it when the page scrolls instead of leaving it floating.
  // Its own list scrolls with the wheel; only a scroll of the page behind closes it.
  const onScroll = (e: Event) => {
    if (e.target instanceof Node && menu.contains(e.target)) return;
    menu.remove();
    doc.defaultView?.removeEventListener('scroll', onScroll, true);
  };
  doc.defaultView?.addEventListener('scroll', onScroll, true);
}

/** One row per position: the planet on the left, its moon on the right. */
function bodyGrid(o: FleetOptions, menu: HTMLElement, current: number | null, onPick: (id: number) => void, allowHere = false): HTMLElement[] {
  const { doc } = o;
  const cell = (id: number | null, moon: boolean, b: FleetBody) => {
    if (id === null) return el(doc, 'span');
    const item = button(doc, moon ? '' : b.name, () => {
      menu.remove();
      onPick(id);
    }, `${moon ? 'moon' : 'planet'}${id === current ? ' on' : ''}`);
    if (moon) item.innerHTML = iconSvg('moon', 14);
    else item.append(el(doc, 'small', '', b.coords));
    item.setAttribute('aria-label', `${b.name}${moon ? ` (${o.t('fleet.typeMoon')})` : ''} [${b.coords}]`);
    if (moon) item.title = `${b.name} (${o.t('fleet.typeMoon')})`;
    if (id === current) item.setAttribute('aria-current', 'true');
    // Where the fleet leaves from cannot be where it goes.
    item.disabled = !allowHere && id === o.bodyId;
    return item;
  };
  return o.bodies.flatMap((b) => [cell(b.planetId, false, b), cell(b.moonId, true, b)]);
}

/** Small list to pick an own planet or moon. */
function destinationMenu(o: FleetOptions, anchor: HTMLElement, current: number | null, onPick: (id: number) => void): void {
  const menu = el(o.doc, 'div', 'fut-fmenu');
  menu.append(...bodyGrid(o, menu, current, onPick));
  popup(o.doc, anchor, menu);
}

/**
 * "Raccolta spedizioni": the two collection sends towards the favourite (transport, then deploy,
 * both with the reserves). Another body for one round: after C or V, a click on it in the planet list
 * (Nicola, 2026-12-04, in place of the menu's own "once towards" list; see watchPlanetPick).
 */
function collectMenu(
  o: FleetOptions,
  anchor: HTMLElement,
  settings: FleetSettings,
  keys: { transport: string; deploy: string },
  run: (mode: 'collect' | 'collectDeploy', dest: number | null) => void,
): void {
  const { doc, t } = o;
  const menu = el(doc, 'div', 'fut-fmenu fut-fcollect');
  menu.setAttribute('role', 'menu');
  menu.append(el(doc, 'p', 'fut-fmhead', t('fleet.btn.collect')));
  const main = (mode: 'collect' | 'collectDeploy', ico: IconName, label: string, fav: number | null, key: string) => {
    const b = button(doc, '', () => {
      menu.remove();
      run(mode, fav);
    }, 'fut-fmain');
    b.setAttribute('role', 'menuitem');
    const i = el(doc, 'span', 'ico');
    i.innerHTML = iconSvg(ico, 18);
    const text = el(doc, 'span', 'txt');
    text.append(el(doc, 'b', '', label), el(doc, 'span', '', fav ? `→ ${shortLabel(o, fav)}` : t('fleet.collectNoFav')));
    b.append(i, text);
    if (key) b.append(el(doc, 'kbd', '', keyLabel(key)));
    if (!fav) b.classList.add('dim');
    return b;
  };
  menu.append(
    main('collect', 'transport', t('fleet.collect.transport'), settings.favTransport, keys.transport),
    main('collectDeploy', 'deploy', t('fleet.collect.deploy'), settings.favDeploy, keys.deploy),
  );
  menu.append(el(doc, 'p', 'fut-fmsub', t('fleet.collectPick')));
  popup(doc, anchor, menu);
}

/** The typed destination as a game target: empty galaxy/system = the origin's; named when it is an own body. */
function sendTargetOf(o: FleetOptions, t: SendTarget | null, origin: { galaxy: number; system: number }): Target | null {
  if (!t || !(t.position >= 1 && t.position <= 17)) return null;
  const r = resolveSend(t, origin);
  const b = o.bodies.find((x) => x.coords === `${r.galaxy}:${r.system}:${r.position}`);
  return { ...r, name: b?.name };
}

/** Cargo tiles of Trasporto / Schiera: small and large cargo, pathfinder, recycler (Nicola, 2026-11-29). */
const SEND_CARGO = [202, 203, 219, 209] as const;
const SEND_SHORT: Record<number, string> = { 202: 'fleet.send.small', 203: 'fleet.send.large', 219: 'fleet.send.pathfinder', 209: 'fleet.send.recycler' };

/**
 * Page 1 panel of the plain Trasporto / Schiera, shown while one of the two is on: where to
 * (galaxy, system, position; empty galaxy/system = this body's; the arrow picks an own body),
 * planet or moon, the resources to bring (empty = all, 0 = none), and the cargo tiles (lit in order), which prepare
 * the fleet with as many of those ships as the resources need, the first lit first. Kept across redraws of the page.
 */
function sendPanel(
  o: FleetOptions,
  peek: (node: HTMLElement, name: string, detail: string) => void,
  onCargo: (ship: number) => void,
  onTarget: () => void,
): HTMLElement {
  const { doc, t } = o;
  const settings = loadSettings(o.store);
  const save = (part: Partial<FleetSettings>) => {
    o.store.set(SETTINGS_KEY, { ...loadSettings(o.store), ...part });
    if ('sendTarget' in part) onTarget();
  };
  const origin = originCoords(doc);
  const panel = el(doc, 'div', 'fut-fsend');
  panel.setAttribute('role', 'group');
  panel.setAttribute('aria-label', t('fleet.send.label'));

  // Destination: galaxy, system, position; the list of own bodies; planet or moon.
  const st = settings.sendTarget;
  let type: 1 | 3 = st?.type ?? 1;
  const coordIn = (label: string, ph: string, v: number | null | undefined, cls: string) => {
    const input = el(doc, 'input', `fut-fin ${cls}`);
    input.type = 'text';
    input.inputMode = 'numeric';
    input.placeholder = ph;
    input.value = v ? String(v) : '';
    input.setAttribute('aria-label', label);
    input.title = label;
    isolate(input);
    return input;
  };
  const gIn = coordIn(t('fleet.galaxy'), origin ? String(origin.galaxy) : 'G', st?.galaxy, 'g');
  const sIn = coordIn(t('fleet.system'), origin ? String(origin.system) : 'S', st?.system, 's');
  const pIn = coordIn(t('fleet.position'), 'P', st?.position, 'p');
  const typeSeg = el(doc, 'span', 'fut-fseg');
  typeSeg.setAttribute('role', 'group');
  typeSeg.setAttribute('aria-label', t('fleet.type'));
  const showType = () => typeSeg.querySelectorAll<HTMLElement>('button').forEach((x) => x.setAttribute('aria-pressed', String(Number(x.dataset.type) === type)));
  const store = () => {
    const num = (i: HTMLInputElement) => parseAmount(i.value) || null;
    const position = num(pIn) ?? 0;
    pIn.classList.toggle('bad', Boolean(pIn.value.trim()) && !(position >= 1 && position <= 17));
    const empty = !gIn.value.trim() && !sIn.value.trim() && !pIn.value.trim();
    save({ sendTarget: empty ? null : { galaxy: num(gIn), system: num(sIn), position, type } });
  };
  const fill = (g: number, sys: number, pos: number) => {
    gIn.value = String(g);
    sIn.value = String(sys);
    pIn.value = String(pos);
  };
  for (const input of [gIn, sIn, pIn]) {
    input.addEventListener('input', () => {
      // "1:234:5" pasted or typed in any field fills all three.
      const c = /\D/.test(input.value.trim()) ? parseCoords(input.value) : null;
      if (c) fill(c[0], c[1], c[2]);
      store();
    });
  }
  const typeBtn = (v: 1 | 3, ico: IconName, label: string) => {
    const b = el(doc, 'button', 'fut-ftype');
    b.type = 'button';
    b.dataset.type = String(v);
    b.title = label;
    b.setAttribute('aria-label', label);
    b.innerHTML = iconSvg(ico, 15);
    b.addEventListener('click', (e) => {
      e.preventDefault();
      type = v;
      showType();
      store();
    });
    return b;
  };
  typeSeg.append(typeBtn(1, 'planet', t('fleet.typePlanet')), typeBtn(3, 'moon', t('fleet.typeMoon')));
  showType();
  const dest = el(doc, 'span', 'fut-fdest');
  const pick = el(doc, 'button', 'fut-fpick');
  pick.type = 'button';
  pick.setAttribute('aria-label', t('fleet.send.pick'));
  pick.setAttribute('aria-haspopup', 'menu');
  pick.innerHTML = iconSvg('caret', 14);
  peek(pick, t('fleet.send.pick'), t('fleet.send.pickHint'));
  pick.addEventListener('click', (e) => {
    e.preventDefault();
    destinationMenu(o, dest, null, (id) => {
      const tg = bodyTarget(o.bodies, id);
      if (!tg) return;
      fill(tg.galaxy, tg.system, tg.position);
      type = tg.type === 3 ? 3 : 1;
      showType();
      store();
    });
  });
  const sep = () => el(doc, 'span', 'colon', ':');
  dest.append(gIn, sep(), sIn, sep(), pIn, pick, typeSeg);
  for (const input of [gIn, sIn, pIn]) peek(input, t('fleet.send.dest'), t('fleet.send.destHint'));

  // Resources: each with its symbol; empty = all, a number = at most that much (k / m / g understood).
  const res = el(doc, 'span', 'fut-fres');
  const inputs = (['metal', 'crystal', 'deuterium'] as const).map((k) => {
    const wrap = el(doc, 'span', `fut-fresin ${k}`);
    // The symbol is a button: it fills the field with all of that resource here.
    const sym = el(doc, 'button', 'sym');
    sym.type = 'button';
    sym.innerHTML = iconSvg(k, 18);
    sym.setAttribute('aria-label', `${t(`res.${k}`)}: ${t('fleet.send.max')}`);
    peek(sym, t(`res.${k}`), t('fleet.send.maxHint'));
    const input = el(doc, 'input', 'fut-fin amount');
    input.type = 'text';
    input.inputMode = 'numeric';
    input.placeholder = '0';
    input.setAttribute('aria-label', t(`res.${k}`));
    const v = settings.sendPick[k];
    input.value = v === null ? '' : groupInt(v, o.locale);
    isolate(input);
    groupWhileTyping(input, o.locale);
    wrap.append(sym, input);
    res.append(wrap);
    peek(input, t(`res.${k}`), t('fleet.send.resHint'));
    return [k, input] as const;
  });
  const readPick = (): ResourcePick => {
    const out: ResourcePick = { metal: null, crystal: null, deuterium: null };
    for (const [k, input] of inputs) out[k] = input.value.trim() ? parseAmount(input.value) : null;
    return out;
  };
  const clear = el(doc, 'button', 'fut-fclear');
  clear.type = 'button';
  clear.innerHTML = iconSvg('erase', 15);
  clear.title = t('fleet.send.clearBtn');
  clear.setAttribute('aria-label', t('fleet.send.clearHint'));
  peek(clear, t('fleet.send.clearBtn'), t('fleet.send.clearHint'));
  // All three at once: every resource here (the flight's fuel is kept back when loading). An icon, three layers in the
  // resource colours, as wide as a resource symbol: under the crystal's, beside the eraser (Nicola, 2026-12-08).
  const all = el(doc, 'button', 'fut-fall');
  all.type = 'button';
  all.innerHTML = iconSvg('all', 17);
  all.title = t('fleet.send.allBtn');
  all.setAttribute('aria-label', t('fleet.send.allHint'));
  peek(all, t('fleet.send.allBtn'), t('fleet.send.allHint'));
  const acts = el(doc, 'span', 'fut-fresact');
  acts.append(all, clear);
  res.append(acts);

  // The cargo tiles, lit in order: the first lit is used first, the next ones cover the rest (a mix).
  // Each shows how many of it go: in the mix when lit, alone when not (fuel is added when preparing).
  const cargoBox = el(doc, 'span', 'fut-fcargo');
  const counts = new Map<number, HTMLElement>();
  const lit = settings.sendShips.filter((id) => (SEND_CARGO as readonly number[]).includes(id));
  for (const id of SEND_CARGO) {
    const b = el(doc, 'button', 'fut-fcl');
    b.type = 'button';
    b.dataset.ship = String(id);
    const short = t(SEND_SHORT[id]!);
    const full = t(`ship.${id}`);
    const place = lit.indexOf(id);
    b.setAttribute('aria-pressed', String(place >= 0));
    b.setAttribute('aria-label', `${t('fleet.send.cargoWith')} ${full}${place >= 0 ? `, ${place + 1}` : ''}`);
    const n = el(doc, 'small', 'n');
    // The game's own picture of the ship (same CDN as its fleet page), the short name in the corner.
    const pic = el(doc, 'img', 'pic');
    pic.src = SHIP_ICONS[id] ?? '';
    pic.alt = '';
    // No picture (offline CDN): the tile keeps its name and count.
    pic.addEventListener('error', () => pic.remove());
    b.append(pic, el(doc, 'b', '', short), n);
    // Its place in the mix, when lit.
    if (place >= 0) b.append(el(doc, 'i', 'ord', String(place + 1)));
    counts.set(id, n);
    peek(b, `${short} · ${full}`, t('fleet.send.cargoHint'));
    b.addEventListener('click', (e) => {
      e.preventDefault();
      onCargo(id);
    });
    cargoBox.append(b);
  }
  const recount = () => {
    const fd = getDispatcher();
    if (!fd) {
      for (const n of counts.values()) n.textContent = '';
      return;
    }
    const have = shipsOnPlanet(fd);
    const w = pickedLoad({ metal: fd.metalOnPlanet, crystal: fd.crystalOnPlanet, deuterium: fd.deuteriumOnPlanet }, readPick(), 0, Number.MAX_SAFE_INTEGER);
    const amount = w.metal + w.crystal + w.deuterium;
    const stock = SEND_CARGO.map((id) => ({ id, available: have[String(id)] ?? 0, capacity: shipCapacityOf(fd, id) }));
    const mix = cargoMix(amount, lit, stock);
    for (const [id, n] of counts) {
      const here = have[String(id)] ?? 0;
      const alone = cargoMix(amount, [id], stock);
      const going = lit.includes(id) ? (mix.ships[id] ?? 0) : (alone.ships[id] ?? 0);
      // Not enough (or none) here: the whole count it would take, in red, not the ones there are (Nicola, 2026-12-08
      // and 2026-12-09: to know at once what to build or bring). Lit, the mix as a whole falls short: on the last lit.
      const missing = lit.includes(id) ? (id === lit.at(-1) ? mix.missing : 0) : alone.missing;
      const shown = going + missing;
      // From 100.000 up the count goes short (829,8k, 3,3M): the whole one spilled out of the 48px tile (Nicola,
      // 2026-12-09); the exact number stays in the tooltip.
      const big = shown >= 100_000;
      const whole = shown.toLocaleString(o.locale);
      n.textContent = shown ? `×${big ? formatUnits(shown, o.locale) : whole}` : '0';
      if (missing) n.title = here ? t('fleet.send.cargoShort', { have: here.toLocaleString(o.locale), n: whole }) : t('fleet.send.cargoNone', { n: whole });
      else if (big) n.title = `×${whole}`;
      else n.removeAttribute('title');
      n.parentElement?.classList.toggle('short', missing > 0);
      n.parentElement?.classList.toggle('none', !here);
    }
  };
  for (const [k, input] of inputs) {
    input.addEventListener('input', () => {
      save({ sendPick: readPick() });
      recount();
    });
    input.parentElement?.querySelector('.sym')?.addEventListener('click', (e) => {
      e.preventDefault();
      const fd = getDispatcher();
      if (!fd) return;
      const have = { metal: fd.metalOnPlanet, crystal: fd.crystalOnPlanet, deuterium: fd.deuteriumOnPlanet }[k];
      // All of it: the flight's fuel is kept back when loading.
      input.value = groupInt(Math.max(0, Math.floor(have || 0)), o.locale);
      save({ sendPick: readPick() });
      recount();
    });
  }
  all.addEventListener('click', (e) => {
    e.preventDefault();
    const fd = getDispatcher();
    if (!fd) return;
    const here = { metal: fd.metalOnPlanet, crystal: fd.crystalOnPlanet, deuterium: fd.deuteriumOnPlanet };
    for (const [k, input] of inputs) input.value = groupInt(Math.max(0, Math.floor(here[k] || 0)), o.locale);
    save({ sendPick: readPick() });
    recount();
  });
  clear.addEventListener('click', (e) => {
    e.preventDefault();
    for (const [, input] of inputs) input.value = '';
    save({ sendPick: readPick() });
    recount();
  });
  recount();
  void whenDispatcherReady().then(recount);

  const label = (text: string) => el(doc, 'span', 'lbl', text);
  panel.append(label(t('fleet.send.dest')), dest, label(t('fleet.send.res')), res, cargoBox);
  return panel;
}

/**
 * The game's own Trasporto / Schiera links (galaxy view, planet menu) open the fleet page with the
 * target in the URL: mission 3 or 4, galaxy, system, position, type. Read once per page.
 */
export function readMissionLink(href: string): { mode: 'transport' | 'deploy'; target: SendTarget } | null {
  let p: URLSearchParams;
  try {
    p = new URL(href).searchParams;
  } catch {
    return null;
  }
  if (p.get('futmode')) return null;
  const mission = Number(p.get('mission'));
  const mode = mission === 3 ? 'transport' : mission === 4 ? 'deploy' : null;
  const [g, sys, pos] = ['galaxy', 'system', 'position'].map((k) => Number(p.get(k)));
  if (!mode || !(g! > 0) || !(sys! > 0) || !(pos! >= 1 && pos! <= 17)) return null;
  return { mode, target: { galaxy: g!, system: sys!, position: pos!, type: p.get('type') === '3' ? 3 : 1 } };
}

/** The page was opened towards a target (galaxy, spy table, a link with coordinates) or by "Ripeti". */
function pageHasTarget(href: string): boolean {
  try {
    const p = new URL(href).searchParams;
    return ['galaxy', 'system', 'position', 'mission', 'futmode'].some((k) => p.has(k));
  } catch {
    return false;
  }
}

/** The planet-list link of a body (planet or moon id), or null. */
function bodyLink(doc: Document, id: number): HTMLAnchorElement | null {
  return Array.from(doc.querySelectorAll<HTMLAnchorElement>('#planetList a.planetlink, #planetList a.moonlink')).find((a) => idFromLink(a) === id) ?? null;
}

/** The destination picked from the planet list, framed there (cosmetic, gone on the next page). */
function markPicked(doc: Document, id: number | null): void {
  doc.querySelectorAll('#planetList a.fut-fpicked').forEach((a) => a.classList.remove('fut-fpicked'));
  if (id !== null) bodyLink(doc, id)?.classList.add('fut-fpicked');
}

/** A collection (Accentra, C or V) prepared on page 1: the planet list picks its destination for this round. */
function collectActive(doc: Document, fd: FleetDispatcher): RepeatState | null {
  const a = pageState.get(doc)?.active;
  return a && fd.currentPage === 'fleet1' && (a.mode === 'collect' || a.mode === 'collectDeploy') ? a : null;
}

/**
 * While the planet list picks a destination: Trasporto / Schiera on, ships picked by hand on a page opened
 * without a target, or a collection prepared on page 1 (it is prepared again towards the body clicked). Never
 * over a fleet another Future action prepared (expedition, fleetsave, Ultima: its round would go on with another
 * mission) nor on a page opened towards a target (galaxy, spy table): there a click on the list opens the planet
 * as usual. Shown by a crosshair on the other bodies of the list.
 */
function pickArmed(o: FleetOptions, fd: FleetDispatcher | null): boolean {
  if (!fd || (fd.currentPage !== 'fleet1' && fd.currentPage !== 'fleet2')) return false;
  if (pageState.get(o.doc)?.active) return collectActive(o.doc, fd) !== null;
  if (loadSettings(o.store).sendMode) return true;
  return !pageHasTarget(o.href ?? o.doc.location?.href ?? '') && pickedByHand(fd);
}

function showPickArmed(o: FleetOptions): void {
  o.doc.getElementById('planetList')?.classList.toggle('fut-fpickdest', pickArmed(o, getDispatcher()));
}

/**
 * The planet list as a destination picker on the fleet page, as Nicola reports OGLight does (NOT verified
 * in OGLight's code, docs/OGLIGHT-RULES.md rule 12): with ships chosen or Trasporto / Schiera on, a click
 * on another planet or moon sets it as the fleet's destination instead of opening it. Otherwise, and with
 * Ctrl / Cmd / Shift / Alt or the middle button, the list opens the planet as usual.
 * COMPLIANCE (AGENTS.md §1.1, §1.5, §4): one click fills the form, nothing is sent. Page 1: only the game's
 * form object (no request). Page 2: the game's own shortcut list of the player's bodies (#slbox) is set
 * and its change fired, so the game checks the target exactly as when the player picks it there.
 * GRAY AREA: requires ToolDev approval before publishing — see AGENTS.md §3 (it changes what a click on
 * the game's planet list does on this page).
 */
function watchPlanetPick(o: FleetOptions): void {
  const { doc } = o;
  if (doc.documentElement.dataset.futPlanetPick) return;
  doc.documentElement.dataset.futPlanetPick = '1';
  doc.addEventListener(
    'click',
    (e) => {
      const now = pageState.get(doc)?.o ?? o;
      const node = e.target as Element | null;
      const link = node?.closest?.<HTMLAnchorElement>('#planetList a.planetlink, #planetList a.moonlink');
      if (!link || e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
      // Future's own details on the row (fleets in flight, queue) keep their tap.
      if (node?.closest('.fut-flights, [role="button"], button')) return;
      const id = idFromLink(link);
      const fd = getDispatcher();
      if (id === null || id === now.bodyId || !fd || !pickArmed(now, fd)) return;
      const target = bodyTarget(now.bodies, id);
      if (!target) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      pickDestination(now, fd, id, target);
    },
    true,
  );
  // The crosshair follows the page: ships picked, Avanti to page 2, back (cosmetic, a DOM class only).
  doc.addEventListener('click', () => (doc.defaultView ?? globalThis).setTimeout(() => showPickArmed(pageState.get(doc)?.o ?? o), 0));
}

function pickDestination(o: FleetOptions, fd: FleetDispatcher, id: number, target: Target): void {
  const { doc, t } = o;
  const say = (msg: string, err = false) => pageState.get(doc)?.say?.(msg, err);
  const where = `${target.name ?? ''} [${target.galaxy}:${target.system}:${target.position}]${target.type === 3 ? ` · ${t('fleet.typeMoon')}` : ''}`.trim();
  // Accentra: the same send prepared again towards this body, which the round keeps (the favourite stays).
  const collect = collectActive(doc, fd);
  if (collect) {
    pageState.get(doc)?.rerun?.(collect.mode, id);
    markPicked(doc, id);
    return;
  }
  if (fd.currentPage === 'fleet2') {
    const box = doc.getElementById('slbox') as HTMLSelectElement | null;
    const option = Array.from(box?.options ?? []).find((x) => x.value.startsWith(`${target.galaxy}#${target.system}#${target.position}#${target.type}#`));
    if (!box || !option) return;
    box.value = option.value;
    box.dispatchEvent(new Event('change', { bubbles: true }));
    markPicked(doc, id);
    return;
  }
  const settings = loadSettings(o.store);
  if (settings.sendMode) {
    // Trasporto / Schiera on: its destination fields take the body (and the form follows them).
    o.store.set(SETTINGS_KEY, { ...settings, sendTarget: { galaxy: target.galaxy, system: target.system, position: target.position, type: target.type === 3 ? 3 : 1 } });
    renderFleetTools(o);
  } else {
    // Ships picked by hand: the destination, and the default mission unless the player chose transport or deploy.
    const keep = fd.mission === 3 || fd.mission === 4;
    const mission = keep ? null : settings.defaultMission === 4 ? 'deploy' : settings.defaultMission === 3 ? 'transport' : null;
    aimSend(fd, doc, target, mission);
  }
  markPicked(doc, id);
  say(t('fleet.pickedDest', { body: where, mission: fd.mission ? t(`mission.${fd.mission}`) : '–' }));
}

/**
 * OGLight's default mission (its option defaultMission, 3 = transport): ships picked by hand on page 1 with
 * nothing else set go to this body's moon (its planet from a moon) with the chosen mission, so Avanti does
 * something. Never over a target the page was opened with, a Future action, or Trasporto / Schiera.
 * COMPLIANCE: only the game's form object changes on the player's own pick; nothing is sent, no request.
 */
function watchDefaultMission(o: FleetOptions, href: string): void {
  const { doc } = o;
  const list = doc.querySelector<HTMLElement>('#fleet1 #technologies');
  if (!list || list.dataset.futDefMission) return;
  list.dataset.futDefMission = '1';
  const check = () => {
    const now = pageState.get(doc)?.o ?? o;
    const fd = getDispatcher();
    showPickArmed(now);
    const settings = loadSettings(now.store);
    if (!fd || fd.currentPage !== 'fleet1' || !settings.defaultMission || settings.sendMode || pageHasTarget(href) || pageState.get(doc)?.active) return;
    if (!pickedByHand(fd)) return;
    const c = fd.currentPlanet;
    const tp = fd.targetPlanet;
    // Already aimed somewhere (the player, or the list): leave it.
    if (tp.galaxy !== c.galaxy || tp.system !== c.system || tp.position !== c.position || (tp.type ?? 1) !== (c.type ?? 1)) return;
    const twin = twinTarget(now.bodies, now.bodyId);
    const target = twin ? sendTargetOf(now, twin, c) : null;
    if (!twin || !target) return;
    const here = now.bodies.find((b) => b.planetId === now.bodyId || b.moonId === now.bodyId);
    const twinId = here ? (here.moonId === now.bodyId ? here.planetId : here.moonId) : null;
    aimSend(fd, doc, target, settings.defaultMission === 4 ? 'deploy' : 'transport');
    markPicked(doc, twinId);
    pageState.get(doc)?.say?.(now.t('fleet.defaultAimed', { mission: now.t(`mission.${settings.defaultMission}`), body: `${target.name ?? ''} [${target.galaxy}:${target.system}:${target.position}]${target.type === 3 ? ` · ${now.t('fleet.typeMoon')}` : ''}`.trim() }));
  };
  // After the game's own handler (its max and select-all buttons too).
  const later = () => (doc.defaultView ?? globalThis).setTimeout(check, 0);
  for (const type of ['input', 'keyup', 'change', 'click']) list.addEventListener(type, later);
  doc.addEventListener('click', (e) => {
    if ((e.target as Element | null)?.closest?.('#sendall, a.send_all, #resetall, a.reset_all')) later();
  });
}

/** The rounds «Salta questo corpo» holds in, as words: «Spedizioni, Fleetsave». */
function skipUsesText(t: FleetOptions['t'], uses: readonly SkipUse[]): string {
  const on = SKIP_USES.filter((u) => uses.includes(u)).map((u) => t(`fleet.skipUse.${u}`));
  return on.length ? on.join(', ') : t('fleet.skipUse.none');
}

/**
 * "Salta questo corpo" for this planet or moon: the rounds chosen in Riserve («Dove vale», expeditions by
 * default) pass over it, empty or not (Ripeti, Salta). Only a list of bodies in Future's settings; nothing is sent.
 */
function skipSwitch(o: FleetOptions, out: ReturnType<typeof readout>, redraw: () => void): HTMLButtonElement {
  const { doc, t } = o;
  const skipped = loadSettings(o.store).skipBodies.includes(o.bodyId);
  const b = ruleSwitch(doc, 'skip', t('fleet.rule.skipHere'), skipped, () => {
    const now = loadSettings(o.store);
    const others = now.skipBodies.filter((id) => id !== o.bodyId);
    o.store.set(SETTINGS_KEY, { ...now, skipBodies: skipped ? others : [...others, o.bodyId] });
    redraw();
  });
  out.peek(b, `${t('fleet.rule.skip')}: ${skipped ? t('fleet.on') : t('fleet.off')}.`, t('fleet.rule.skipHint', { uses: skipUsesText(o.t, loadSettings(o.store).skipIn) }));
  return b;
}

export function renderFleetTools(o: FleetOptions): void {
  const { doc, t } = o;
  if (!doc.getElementById(STYLE_ID)) {
    const style = el(doc, 'style');
    style.id = STYLE_ID;
    style.textContent = FLEET_CSS;
    doc.head.append(style);
  }
  doc.querySelectorAll('.fut-fbar').forEach((n) => n.remove());
  const href = o.href ?? doc.location?.href ?? '';
  const navigate = o.navigate ?? ((url: string) => doc.location.assign(url));
  // Opened from the galaxy's Trasporto / Schiera: that mode on, its target typed, the panel open.
  // Only fills our fields (no request, nothing selected); once per page so a redraw keeps the player's edits.
  // Trasporto / Schiera, its destination and resources belong to this page only: a new page (refresh,
  // another planet or moon) starts clean. Kept across redraws of the same page.
  if (!doc.documentElement.dataset.futSendPage) {
    doc.documentElement.dataset.futSendPage = '1';
    o.store.set(SETTINGS_KEY, { ...loadSettings(o.store), sendMode: null, sendTarget: null, sendPick: { metal: null, crystal: null, deuterium: null }, sendShips: [] });
  }
  const link = readMissionLink(href);
  let focusRes = false;
  if (link && !doc.documentElement.dataset.futMissionLink) {
    doc.documentElement.dataset.futMissionLink = '1';
    o.store.set(SETTINGS_KEY, { ...loadSettings(o.store), sendMode: link.mode, sendTarget: link.target });
    focusRes = true;
  }
  const settings = loadSettings(o.store);
  const stored = profileFor(loadProfiles(o.store), o.bodyId);
  // Switched-off rules are kept in the settings, not applied. The fleetsave's own reserve always is.
  const profile = activeProfile(stored, settings);
  const redraw = () => renderFleetTools(o);

  const fleet1 = doc.getElementById('fleet1');
  const anchor1 = fleet1?.querySelector('#technologies') ?? null;
  const fleet2 = doc.getElementById('fleet2');
  const anchor2 = fleet2?.querySelector('#buttonz') ?? null;
  if (fleet2) enableOriginAutofill(doc);

  // Which button prepared the fleet on this page, for "Ripeti". Kept per document so a
  // redraw (after changing a setting) does not forget it.
  const incoming = readRepeatParams(href);
  // Opened by "Ripeti": until the fleet is prepared here, Invio / Avanti spammed after the previous
  // send must not reach the game with an empty or half-filled form. Released as soon as the
  // preparation is done (or failed), at the latest after a few seconds.
  let releaseHold = () => {};
  if (incoming && fleet1 && !doc.documentElement.dataset.futAutoRun && !doc.documentElement.dataset.futHold) {
    doc.documentElement.dataset.futHold = '1';
    releaseHold = holdContinue(doc);
  }
  const state = pageState.get(doc) ?? { active: incoming, o };
  state.o = o;
  pageState.set(doc, state);

  const out = readout(doc, t('fleet.readyHint'));
  // What is said after a redraw (a tile lit, Trasporto on) lands in the bar on the page, not in the one it replaced.
  state.say = out.say;
  const say = (msg: string, err = false) => (pageState.get(doc)?.say ?? out.say)(msg, err);
  const report = (r: PrepareResult, okKey: string, vars: Record<string, string | number> = {}) => {
    state.loaded = r.ok ? r.loaded : undefined;
    return r.ok
      ? say(t(okKey, { ships: r.ships.toLocaleString(o.locale), cargo: r.cargo.toLocaleString(o.locale), ...vars }))
      : say(t(r.reason ?? 'fleet.err.noShips'), true);
  };
  const expUniverse = () => ({
    economySpeed: universeSpeed(doc),
    topScore: topScore(o.store),
    lfBooster: o.store.get<LfBonuses | null>(LF_BONUS_KEY, null)?.expedition ?? 0,
    itemBoost: expeditionItemBoost(o.store.get<ActiveItems | null>(ITEMS_KEY, null)),
    // Size and donut of the universe, for the random system (public API cache, else the page's meta tags).
    ...(({ systems, donutSystem }) => ({ systems, donutSystem }))(universeOf(doc, o.store.get<ServerData | null>(SERVER_DATA_KEY, null))),
  });
  // What the game allows one expedition to bring back, kept for the settings ("Carico da coprire").
  // Read from the page already loaded: no request.
  if (fleet1)
    void whenDispatcherReady().then((fd) => {
      const max = fd ? expeditionLimits(fd, expUniverse()).max : 0;
      if (!fd || max <= 0) return;
      const here = shipsOnPlanet(fd);
      const cargo = Object.fromEntries([219, 203, 202].map((id) => [String(id), here[String(id)] ?? 0]));
      const free = Math.max(0, (fd.maxExpeditionCount || 0) - (fd.expeditionCount || 0));
      o.store.set(EXPEDITION_MAX_KEY, { max, at: Date.now(), cargo, free } satisfies ExpeditionMaxSeen);
    });
  const withDispatcher = (fn: (fd: FleetDispatcher) => void) => {
    const fd = getDispatcher();
    if (!fd || fd.currentPage !== 'fleet1') {
      releaseHold();
      return say(t(fd ? 'fleet.err.page1' : 'fleet.err.notReady'), true);
    }
    // The game checks the target on its own (e.g. right after the page loads): when that
    // answer lands it rewrites the target, so we prepare only once it is back.
    void whenTargetIdle(fd).then(() => {
      try {
        fn(fd);
        state.prepared = Math.round(fd.speedPercent * 10);
        drawCargo?.();
      } finally {
        releaseHold();
      }
    });
  };
  // The "Salta" button, drawn in the round's row under the ships; shown while a skippable round is on.
  let drawSkip = () => {};
  let skipTile: HTMLButtonElement | null = null;
  /** The action that prepared the fleet on this page, marked on its button (both collection sends mark the collection's). */
  const markUsed = (mode: FleetMode | null) => {
    const key = mode === 'collectDeploy' ? 'collect' : mode;
    for (const b of Array.from(doc.querySelectorAll<HTMLElement>('.fut-fbar .fut-fact[data-mode]'))) b.classList.toggle('used', b.dataset.mode === key);
  };
  const begin = (mode: FleetMode, dest: number | null = null) => {
    const prev = state.active;
    const same = prev && prev.mode === mode;
    state.active = REPEATABLE.includes(mode) ? { mode, first: same ? prev.first : o.bodyId, dest, ...(same && prev.speed ? { speed: prev.speed } : {}) } : null;
    markUsed(mode);
    drawSkip();
    // C or V by key: the crosshair on the planet list at once (a collection's destination is picked there).
    showPickArmed(o);
  };
  /** Fleetsave round: the speed the player chose for the rest of it, if any (in place of the preset, only for this round). */
  const roundSpeed = (): number | undefined => state.active?.speed;
  /** The body "Salta" opens: the next of the round, past the bodies marked to skip; null = none. */
  const skipTarget = (): number | null => {
    const a = state.active;
    if (!a || !SKIPPABLE.includes(a.mode)) return null;
    return nextInRound(a, o.bodyId, o.bodies, roundSkips(a.mode, loadSettings(o.store)));
  };
  // "Salta": nothing to move from here, open the next body of the round with the same action prepared.
  // COMPLIANCE: a normal page change with cp on the player's own click or key (the same as the planet
  // list or I / O); nothing is sent, and the next page only gets the form prepared (see ./repeat.ts).
  const skip = () => {
    const a = state.active;
    const next = skipTarget();
    if (!a || next === null) return say(t('fleet.err.noSkip'), true);
    navigate(repeatUrl(href, next, a));
  };
  /** After a collection that found nothing to move: say so and point at "Salta". */
  const reportRound = (r: PrepareResult) => {
    report(r, 'fleet.ok.cargo');
    const next = r.ok ? null : skipTarget();
    if (next === null) return;
    say(`${t(r.reason ?? 'fleet.err.noShips')} · ${t('fleet.skipOffer', { body: shortLabel(o, next) })}`, true);
    // Without scrolling: it sits under the ships, and the page must not jump.
    skipTile?.focus({ preventScroll: true });
  };

  /** Resources held on this body for its levels queued in the game: the collection and the plan leave them (Nicola, 2026-12-04). */
  const queuedHold = () => reservedFor(o.store.get<Queued>(QUEUED_KEY, {}), o.bodyId);
  const run: Record<FleetMode, (dest?: number | null) => void> = {
    moon: () =>
      withDispatcher((fd) => {
        const here = o.bodies.find((b) => b.planetId === o.bodyId);
        const target = here?.moonId ? bodyTarget(o.bodies, here.moonId) : null;
        if (!target) return say(t('fleet.err.noMoon'), true);
        begin('moon');
        reportRound(prepareTransport(fd, doc, profile, settings, target, queuedHold()));
      }),
    collect: (dest) =>
      withDispatcher((fd) => {
        const target = dest ? bodyTarget(o.bodies, dest) : null;
        if (!dest || !target) return say(t('fleet.err.noDest'), true);
        begin('collect', dest);
        reportRound(prepareTransport(fd, doc, profile, settings, target, queuedHold()));
      }),
    collectDeploy: (dest) =>
      withDispatcher((fd) => {
        const target = dest ? bodyTarget(o.bodies, dest) : null;
        if (!dest || !target) return say(t('fleet.err.noDest'), true);
        begin('collectDeploy', dest);
        reportRound(prepareDeploy(fd, doc, profile, settings, target, queuedHold()));
      }),
    // Plain game actions: destination and resources from the row on page 1, read when pressed.
    // Plain game actions: a switch that stays on; the cargo tiles below then prepare the fleet.
    transport: () => toggleSend('transport'),
    deploy: () => toggleSend('deploy'),
    expedition: () =>
      withDispatcher((fd) => {
        begin('expedition');
        const r = prepareExpedition(fd, doc, profile, settings, expUniverse());
        // Where it goes and how the cargo was shared, after the usual line.
        const extra = [
          settings.expeditionSpread > 0 ? t('fleet.ok.expSystem', { coords: `${fd.currentPlanet.galaxy}:${r.system}:16`, n: settings.expeditionSpread }) : '',
          r.ok && r.slots ? t('fleet.ok.expSplit', { slots: r.slots }) : '',
        ].filter(Boolean);
        if (r.ok && extra.length) say(`${t('fleet.ok.expedition', { ships: r.ships.toLocaleString(o.locale), cargo: r.cargo.toLocaleString(o.locale), target: r.target.toLocaleString(o.locale) })} · ${extra.join(' · ')}`);
        else report(r, 'fleet.ok.expedition', { target: r.target.toLocaleString(o.locale) });
      }),
    fleetsave: () =>
      withDispatcher((fd) => {
        if (!profile.save) return say(t('fleet.err.noFleetsave'), true);
        begin('fleetsave');
        const u = expUniverse();
        report(prepareFleetsave(fd, doc, profile, roundSpeed() ? { ...profile.save, speed: roundSpeed()! } : profile.save, { systems: u.systems, donut: u.donutSystem }), 'fleet.ok.cargo');
      }),
    plan: (dest) =>
      withDispatcher((fd) => {
        const delivery = o.store.get<Delivery | null>(DELIVERY_KEY, null);
        const target = dest ? bodyTarget(o.bodies, dest) : null;
        if (!delivery || !dest || delivery.target !== dest || !target) return say(t('fleet.err.noDelivery'), true);
        begin('plan', dest);
        const r = prepareDelivery(fd, doc, profile, settings, target, delivery.need, queuedHold());
        const left = delivery.need.metal + delivery.need.crystal + delivery.need.deuterium;
        report(r, 'fleet.ok.delivery', { left: left.toLocaleString(o.locale) });
      }),
    last: () =>
      withDispatcher((fd) => {
        const last = o.store.get<LastFleet | null>(LAST_FLEET_KEY, null);
        if (!last) return say(t('fleet.err.noLast'), true);
        begin('last');
        report(prepareLast(fd, doc, profile, settings, last), 'fleet.ok.ships');
      }),
  };
  function toggleSend(mode: 'transport' | 'deploy'): void {
    const now = loadSettings(o.store);
    const next = now.sendMode === mode ? null : mode;
    // Nothing typed yet: the destination starts on this body's twin (its moon from the planet, its planet from the moon).
    const sendTarget = next && !now.sendTarget ? twinTarget(o.bodies, o.bodyId) : now.sendTarget;
    o.store.set(SETTINGS_KEY, { ...now, sendMode: next, sendTarget, sendShips: [] });
    // Switching to another kind of send: what another button of ours selected goes (a selection made by hand stays).
    const fd = getDispatcher();
    if (fd && next) clearOurSelection(fd);
    redraw();
    if (next) say(t(next === 'transport' ? 'fleet.send.onTransport' : 'fleet.send.onDeploy'));
    doc.querySelector<HTMLInputElement>('.fut-fsend .fut-fin.p')?.focus();
  }
  /** The panel's destination and mission on the game's form, for ships picked by hand; quiet, nothing selected. */
  function aim(): void {
    const fd = getDispatcher();
    if (!fd || fd.currentPage !== 'fleet1') return;
    void whenTargetIdle(fd).then(() => {
      const now = loadSettings(o.store);
      if (!now.sendMode) return;
      const target = sendTargetOf(o, now.sendTarget, fd.currentPlanet);
      if (target) aimSend(fd, doc, target, now.sendMode);
    });
  }
  /** A cargo tile: lit (last in the mix) or put out, then the fleet is prepared again with the tiles still lit. */
  function toggleCargo(ship: number): void {
    const now = loadSettings(o.store);
    const order = now.sendShips.includes(ship) ? now.sendShips.filter((x) => x !== ship) : [...now.sendShips, ship];
    o.store.set(SETTINGS_KEY, { ...now, sendShips: order });
    redraw();
    doc.querySelector<HTMLElement>(`.fut-fsend .fut-fcl[data-ship="${ship}"]`)?.focus();
    // The bar on the page now prepares it (the redraw replaced this one).
    (pageState.get(doc)?.send ?? sendWith)(order);
  }
  function sendWith(order: number[]): void {
    withDispatcher((fd) => {
      const now = loadSettings(o.store);
      if (!now.sendMode) return;
      const target = sendTargetOf(o, now.sendTarget, fd.currentPlanet);
      if (!target) return say(t('fleet.err.noTarget'), true);
      const c = fd.currentPlanet;
      if (c.galaxy === target.galaxy && c.system === target.system && c.position === target.position && (c.type ?? 1) === target.type)
        return say(t('fleet.err.sameBody'), true);
      begin(now.sendMode);
      // The reserves (if switched on) stay home here too, unless the settings leave them aside for Trasporto / Schiera.
      const keep = reserveFor(profile.reserve, now, 'send');
      const r = prepareSend(fd, doc, now, target, now.sendPick, now.sendMode, order, keep.ships, keep.resources);
      // Every tile put out and nothing picked by hand: what our tiles selected goes.
      if (!order.length && !r.ok) {
        clearOurSelection(fd);
        return say(t('fleet.send.noneLit'));
      }
      if (r.ok && r.missing > 0)
        return say(t('fleet.ok.cargoShort', { ships: r.ships.toLocaleString(o.locale), cargo: r.cargo.toLocaleString(o.locale), missing: r.missing.toLocaleString(o.locale) }), true);
      report(r, 'fleet.ok.cargo');
    });
  }
  // The redraw after a new main ship builds a new `run`: the page state keeps the latest one.
  state.rerun = (mode, dest) => run[mode](dest);
  state.send = sendWith;
  const favRun = {
    collect: () => (settings.favTransport ? run.collect(settings.favTransport) : say(t('fleet.err.noDefault'), true)),
    collectDeploy: () => (settings.favDeploy ? run.collectDeploy(settings.favDeploy) : say(t('fleet.err.noDefault'), true)),
  };

  // No ships on this planet or moon: the game draws no ship list, but the whole bar still shows (Nicola,
  // 2026-12-09: only Salta and the skip switch were there). Its actions say there is nothing to move and
  // offer Salta; Trasporto / Schiera still show how many cargo ships would be needed. It sits where the ships
  // would be listed, above the game's «no ships» box (Nicola, 2026-12-08: at the top it was far from the eye).
  const dispatch = doc.getElementById('fleetdispatchcomponent');
  const emptyHost = !anchor1 && !fleet2?.offsetParent ? (fleet1 ?? dispatch) : null;
  if (anchor1 || emptyHost) {
    const empty = !anchor1;
    // Main cargo ship, chosen on the ship itself (as in OGLight): the automatic transports (planet
    // → moon, collection, plan delivery) take it first. A click saves the choice and prepares the
    // running action again with it. COMPLIANCE: only the form changes, the player still sends.
    const AUTO_CARGO: FleetMode[] = ['moon', 'collect', 'plan'];
    for (const li of Array.from(fleet1?.querySelectorAll<HTMLElement>('#technologies li[data-technology]') ?? [])) {
      li.querySelector('.fut-mainship')?.remove();
      const id = Number(li.dataset.technology);
      if (!CARGO_SHIPS.includes(id)) continue;
      const main = settings.mainShip === id;
      const pick = el(doc, 'button', `fut-mainship${main ? ' on' : ''}`);
      pick.type = 'button';
      pick.innerHTML = iconSvg('cargo', 12);
      pick.title = main ? t('fleet.mainShipIs') : t('fleet.mainShipPick');
      pick.setAttribute('aria-label', `${pick.title}: ${li.getAttribute('aria-label') ?? id}`);
      pick.setAttribute('aria-pressed', String(main));
      pick.addEventListener('click', (e) => {
        // The game selects every ship of this kind on a click on its picture: not this one.
        e.preventDefault();
        e.stopPropagation();
        if (main) return;
        const now = loadSettings(o.store);
        o.store.set(SETTINGS_KEY, { ...now, mainShip: id, secondShip: now.secondShip === id ? now.mainShip : now.secondShip });
        const active = state.active;
        redraw();
        if (active && AUTO_CARGO.includes(active.mode)) pageState.get(doc)?.rerun?.(active.mode, active.dest);
      });
      li.append(pick);
    }
    const bar = el(doc, 'div', 'fut-fbar');
    const keys = keymap(o.store);
    const k = (id: string) => keys.get(id) ?? '';
    const tiles = el(doc, 'div', 'fut-facts');
    tiles.setAttribute('role', 'group');
    tiles.setAttribute('aria-label', t('fleet.actionsLabel'));
    const here = o.bodies.find((b) => b.planetId === o.bodyId);
    /** One action: icon-only tile, described in the readout while pointed at. */
    const act = (ico: IconName, id: string, name: string, where: string, tip: string, onClick: () => void, dim = false) => {
      const b = tile(doc, ico, where ? `${name} ${where}` : name, onClick, dim ? 'dim' : '', k(id), name);
      b.dataset.mode = id.replace(/^fleet\./, '');
      out.peek(b, where ? `${name} ${where}` : name, tip);
      return b;
    };
    const to = (id: number | null) => `→ ${shortLabel(o, id)}`;
    const last = o.store.get<LastFleet | null>(LAST_FLEET_KEY, null);
    // Collection of the expeditions: a secondary tool, its two sends behind one tile.
    const collect = tile(doc, 'collect', t('fleet.btn.collect'), () =>
      collectMenu(o, collect, settings, { transport: k('fleet.collect'), deploy: k('fleet.collectDeploy') }, (mode, dest) =>
        dest ? run[mode](dest) : say(t('fleet.err.noDefault'), true),
      ), 'more', '', t('fleet.btn.collectShort'));
    collect.setAttribute('aria-haspopup', 'menu');
    collect.dataset.mode = 'collect';
    collect.append(el(doc, 'i', 'more-mark'));
    out.peek(collect, t('fleet.btn.collect'), t('fleet.tip.collect'));
    const zone = (text: string, key?: 'mission' | 'dest' | 'reserves' | 'round') => {
      const z = el(doc, 'span', 'fut-fzone');
      // The name repeats the group's label: hidden from screen readers; the «?» is not.
      const name = el(doc, 'span', '', text);
      name.setAttribute('aria-hidden', 'true');
      z.append(name);
      if (key && o.onHelp) {
        const help = o.onHelp;
        z.append(helpButton(doc, `${t('tour.zoneHelp')}: ${text}`, () => help(key), 'fut-fhelp'));
      }
      return z;
    };
    // Each zone: its name printed over its buttons.
    const zoneBox = (text: string, key: 'mission' | 'dest', cls = '') => {
      const box = el(doc, 'span', `fut-fzonebox ${cls}`.trim());
      const row = el(doc, 'span', 'fut-ftiles');
      box.append(zone(text, key), row);
      return { box, row };
    };
    const mission = zoneBox(t('fleet.zone.mission'), 'mission');
    tiles.append(mission.box);
    mission.row.append(
      ...(['transport', 'deploy'] as const).map((m) => {
        const b = act(m, `fleet.${m}`, t(`fleet.btn.${m}`), '', t(`fleet.tip.${m}`), () => run[m]());
        b.setAttribute('aria-pressed', String(settings.sendMode === m));
        return b;
      }),
      act('expedition', 'fleet.expedition', t('fleet.btn.expedition'), '', t('fleet.tip.expedition'), () => run.expedition()),
      act(
        'fleetsave',
        'fleet.fleetsave',
        t('fleet.btn.fleetsave'),
        profile.save ? `→ ${saveTarget(o, profile.save, o.bodyId)}` : '',
        profile.save ? t('fleet.tip.fleetsave') : t('fleet.err.noFleetsave'),
        () => (profile.save ? run.fleetsave() : o.onOpenSettings?.('fleetsave')),
        !profile.save,
      ),
      act('last', 'fleet.last', t('fleet.btn.last'), '', last ? t('fleet.tip.last') : t('fleet.err.noLast'), () => run.last(), !last),
    );
    const dest = zoneBox(t('fleet.zone.dest'), 'dest', 'fut-fsecond');
    const secondary = dest.row;
    if (here?.moonId) secondary.append(act('moon', 'fleet.moon', t('fleet.btn.moon'), to(here.moonId), t('fleet.tip.moon'), () => run.moon()));
    secondary.append(collect);
    tiles.append(dest.box);
    // Same actions on their keys and in the touch bar, like OGLight (one key = one prepared fleet, never a send).
    registerActions(doc, o.store, t, {
      ...(here?.moonId ? { 'fleet.moon': () => run.moon() } : {}),
      'fleet.transport': () => run.transport(),
      'fleet.deploy': () => run.deploy(),
      'fleet.collect': favRun.collect,
      'fleet.collectDeploy': favRun.collectDeploy,
      'fleet.expedition': () => run.expedition(),
      'fleet.fleetsave': () => run.fleetsave(),
      'fleet.last': () => run.last(),
    });

    // Rules: what the actions keep back, one switch each.
    const rules = el(doc, 'div', 'fut-frules');
    rules.setAttribute('role', 'group');
    rules.setAttribute('aria-label', t('fleet.rulesLabel'));
    type Flag = 'shipsOn' | 'resourcesOn' | 'gateOn' | 'ignoreFood' | 'repeat';
    const rulesOut = readout(doc, t(empty ? 'fleet.emptyHint' : 'fleet.reservesHint'));
    const sw = (ico: IconName, label: string, hint: string, key: Flag, after?: () => void, value?: Node | string) => {
      const b = ruleSwitch(doc, ico, label, settings[key], () => {
        o.store.set(SETTINGS_KEY, { ...loadSettings(o.store), [key]: !loadSettings(o.store)[key] });
        after?.();
        redraw();
      }, value);
      rulesOut.peek(b, `${label}: ${settings[key] ? t('fleet.on') : t('fleet.off')}.`, hint);
      return b;
    };
    // What each reserve keeps back, printed on its chip (set in this body's rules).
    const fmtN = (n: number) => formatUnits(n, o.locale);
    const sumOf = (r: Record<string, number> | undefined) => Object.values(r ?? {}).reduce((a, b) => a + b, 0);
    const shipsKept = sumOf(stored.reserve.ships);
    const res = stored.reserve.resources;
    const resValue = el(doc, 'span', 'toks');
    for (const [cls, v] of [['m', res.metal], ['c', res.crystal], ['d', res.deuterium]] as const) {
      if (!v) continue;
      const tk = el(doc, 'span', '');
      tk.append(resToken(doc, cls, 11), doc.createTextNode(fmtN(v)));
      resValue.append(tk);
    }
    const unset = t('fleet.rule.unset');
    const gateKept = sumOf(stored.gate);
    const reserves = el(doc, 'span', 'fut-fgroup');
    reserves.setAttribute('role', 'group');
    reserves.setAttribute('aria-label', t('fleet.zone.reserves'));
    // The label in its own column, the switches in theirs: on a narrow screen they wrap under each other,
    // not back under the label (Ignora cibo sat alone below «Riserve» on a phone).
    const reserveChips = el(doc, 'span', 'fut-fchips');
    reserves.append(zone(t('fleet.zone.reserves'), 'reserves'), reserveChips);
    reserveChips.append(
      sw('ships', t('fleet.rule.ships'), t('fleet.rule.shipsHint'), 'shipsOn', undefined, shipsKept ? fmtN(shipsKept) : unset),
      sw('resources', t('fleet.rule.resources'), t('fleet.rule.resourcesHint'), 'resourcesOn', undefined, res.metal || res.crystal || res.deuterium ? resValue : unset),
      ...(isMoon(o.bodies, o.bodyId) ? [sw('gate', t('fleet.rule.gate'), t('fleet.rule.gateHint'), 'gateOn', undefined, gateKept ? fmtN(gateKept) : unset)] : []),
      sw('food', t('fleet.foodShort'), t('fleet.foodHint'), 'ignoreFood', () => applyFood(o.store)),
    );
    const round = el(doc, 'span', 'fut-fgroup');
    round.setAttribute('role', 'group');
    round.setAttribute('aria-label', t('fleet.zone.round'));
    const roundChips = el(doc, 'span', 'fut-fchips');
    round.append(zone(t('fleet.zone.round'), 'round'), roundChips);
    roundChips.append(sw('repeat', t('fleet.repeatShort'), t('fleet.repeatHint'), 'repeat'));
    rules.append(reserves, round);
    // This body only: the expedition round (Ripeti, Salta) passes over it.
    roundChips.append(skipSwitch(o, rulesOut, redraw));
    // "Salta → next body", only while a collection round is on: in the round's row, not among the actions
    // above, where it did not fit beside Impostazioni and pushed the whole page down a row (Nicola).
    const skipSlot = el(doc, 'span', 'fut-fskip');
    drawSkip = () => {
      const next = skipTarget();
      skipTile = null;
      if (next !== null) {
        const b = el(doc, 'button', 'fut-fchip fut-fgo');
        b.type = 'button';
        const label = `${t('fleet.btn.skip')} ${to(next)}`;
        b.setAttribute('aria-label', label);
        const ico = el(doc, 'span', 'ico');
        ico.innerHTML = iconSvg('skip', 14);
        b.append(ico, el(doc, 'b', '', t('fleet.btn.skip')), el(doc, 'span', 'val', to(next)));
        const key = k('fleet.skip');
        if (key) {
          b.title = `${label} [${keyLabel(key)}]`;
          const cap = el(doc, 'kbd', '', keyLabel(key));
          cap.setAttribute('aria-hidden', 'true');
          b.append(cap);
        }
        b.addEventListener('click', (e) => {
          e.preventDefault();
          skip();
        });
        rulesOut.peek(b, label, t(empty ? 'fleet.tip.skipEmpty' : 'fleet.tip.skip'));
        skipTile = b;
      }
      skipSlot.replaceChildren(...(skipTile ? [skipTile] : []));
      skipSlot.hidden = !skipTile;
      // N and the touch bar's Salta only while there is a next body to open (a round started here too).
      registerActions(doc, o.store, t, { 'fleet.skip': next !== null ? skip : null });
    };
    drawSkip();
    roundChips.append(skipSlot);

    // The editors: this body's rules, and Future's general fleet settings.
    const edit = el(doc, 'span', 'fut-fedit');
    // Icon and a word on a raised button: a bare grey icon was hard to see (Nicola).
    const tool = (ico: IconName, label: string, hint: string, onClick: () => void, cls = '', short = '') => {
      const b = el(doc, 'button', `fut-ftool ${cls}`.trim());
      b.type = 'button';
      b.title = label;
      b.setAttribute('aria-label', label);
      b.innerHTML = iconSvg(ico, 18);
      if (short) b.append(el(doc, 'span', 'name', short));
      b.addEventListener('click', (e) => {
        e.preventDefault();
        onClick();
      });
      out.peek(b, label, hint);
      return b;
    };
    const rulesTool = tool('rules', t('fleet.editRules', { body: shortLabel(o, o.bodyId) }), t('fleet.editRulesHint'), () => o.onOpenSettings?.('bodies'), 'fut-frules-open', t('fleet.rulesShort'));
    rulesOut.peek(rulesTool, t('fleet.editRules', { body: shortLabel(o, o.bodyId) }), t('fleet.editRulesHint'));
    if (o.onOpenSettings) edit.append(tool('settings', t('fleet.general'), t('fleet.generalHint'), () => o.onOpenSettings?.('fleet'), '', t('fleet.general')));

    const top = el(doc, 'div', 'fut-frow');
    top.append(tiles, edit);
    const bottom = el(doc, 'div', 'fut-frow');
    bottom.append(out.box);
    bar.append(top);
    if (settings.sendMode) {
      bar.append(sendPanel(o, out.peek, toggleCargo, aim));
      aim();
    }
    if (focusRes) doc.querySelector<HTMLInputElement>('.fut-fsend .fut-fresin.metal input')?.focus();
    bar.append(bottom);
    const warning = emptyHost?.querySelector('#warning');
    if (anchor1) anchor1.before(bar);
    else if (warning) warning.before(bar);
    else emptyHost?.prepend(bar);
    // A redraw (or a page opened by "Ripeti") keeps the mark on the action in use.
    markUsed(state.active?.mode ?? null);
    // Reserves and the round live under the ships, apart from the actions: what is kept back is a
    // different question from what to send. Same cleanup as the bar (class fut-fbar).
    const strip = el(doc, 'div', 'fut-fbar fut-freserves');
    const stripRow = el(doc, 'div', 'fut-frow');
    // The cargo room of the ships picked now (recyclers included), counted as the player types.
    const cap = el(doc, 'span', 'fut-fcap');
    cap.setAttribute('role', 'status');
    stripRow.append(rules, rulesTool);
    // The cargo room sits on the explanation's line, on the right: in the rules' row it pushed them onto two lines.
    const foot = el(doc, 'div', 'fut-frow fut-ffoot');
    foot.append(rulesOut.box, cap);
    strip.append(stripRow, foot);
    // No ships: the rules right under the bar, whatever the game draws further down.
    const below = anchor1 ? fleet1?.querySelector('#allornone') : null;
    if (below) below.before(strip);
    else (anchor1 ?? bar).after(strip);
    // Once the strip is on the page: the first count shows ships already picked (Ripeti, Ultima…).
    watchSelectedCargo(o, (fd) => expeditionTarget(expeditionLimits(fd, expUniverse()).max, loadSettings(o.store).expeditionValue));
    addInvertButtons(o);
    keepReserveOnSelectAll(o);
    markShipReserve(o, profile.reserve.ships);
  }

  // The game's "all resources" keeps the resources reserve home (page 2; listened on the page once).
  if (fleet2) {
    fixSpeedBarTouch(doc);
    followSpeed(doc);
    followFuel(doc);
    keepReserveOnLoadAll(o);
    markResourceReserve(o, profile.reserve.resources);
  }

  if (fleet2 && anchor2) {
    // Page 2 has nothing of Future's own to offer (the resources are chosen on page 1, Nicola): the bar
    // shows only to ask about the speed during a fleetsave round, and is hidden otherwise.
    const bar = el(doc, 'div', 'fut-fbar fut-faskbar');
    bar.hidden = true;
    const out2 = readout(doc, '');
    const row = el(doc, 'div', 'fut-frow');
    const ask = el(doc, 'span', 'fut-fask');
    ask.hidden = true;
    row.append(out2.box, ask);
    bar.append(row);
    anchor2.before(bar);
    // Speed changed by hand during a fleetsave round (only fleetsave, Nicola): offer it for the next
    // bodies of this round only.
    // The answer lives in the round's URL (futspeed), the preset in the settings stays as it is.
    // COMPLIANCE: a question in our bar; nothing is sent, the next pages are prepared as before.
    const offerSpeed = () => {
      const box = doc.querySelector<HTMLElement>('.fut-fask');
      const fd = getDispatcher();
      const a = state.active;
      if (!box) return;
      const pct = fd ? Math.round(fd.speedPercent * 10) : 0;
      const current = a?.speed ?? state.prepared;
      const next = a ? nextInRound(a, o.bodyId, o.bodies, roundSkips(a.mode, loadSettings(o.store))) : null;
      if (!fd || !a || a.mode !== 'fleetsave' || !loadSettings(o.store).repeat || current === undefined || pct === current || next === null) {
        box.hidden = true;
        return;
      }
      // On a phone the question rides on the touch bar at the bottom: on a zoomed page a box of the page
      // drifted with it and got lost (Nicola). One tap answers it there.
      const note = el(doc, 'div', '');
      const noteYes = el(doc, 'button', 'yes', t('fleet.speedAsk.yes'));
      const noteNo = el(doc, 'button', '', t('fleet.speedAsk.no'));
      noteYes.type = noteNo.type = 'button';
      note.append(el(doc, 'span', 'q', t('fleet.speedAsk.q', { pct })), noteYes, noteNo);
      noteYes.addEventListener('click', (e) => {
        e.preventDefault();
        state.active = { ...a, speed: pct };
        note.replaceChildren(el(doc, 'span', 'q', t('fleet.speedAsk.done', { pct })));
        (doc.defaultView ?? globalThis).setTimeout(() => setTouchNote(doc, null), 3000);
      });
      noteNo.addEventListener('click', (e) => {
        e.preventDefault();
        setTouchNote(doc, null);
      });
      if (setTouchNote(doc, note)) {
        box.hidden = true;
        return;
      }
      // The bar holding the question as it is on the page now: a redraw replaces it, and this listener,
      // set once per page, would otherwise show the first one, long gone (seen in the emulator).
      const host = box.closest<HTMLElement>('.fut-fbar');
      if (host) host.hidden = false;
      const yes = el(doc, 'button', 'fut-fask-b yes', t('fleet.speedAsk.yes'));
      const no = el(doc, 'button', 'fut-fask-b', t('fleet.speedAsk.no'));
      yes.type = no.type = 'button';
      yes.addEventListener('click', (e) => {
        e.preventDefault();
        state.active = { ...a, speed: pct };
        box.hidden = true;
        const said = host?.querySelector<HTMLElement>('.fut-finfo');
        if (said) said.textContent = t('fleet.speedAsk.done', { pct });
      });
      no.addEventListener('click', (e) => {
        e.preventDefault();
        box.hidden = true;
      });
      box.replaceChildren(el(doc, 'span', 'fut-fask-q', t('fleet.speedAsk.q', { pct })), yes, no);
      box.title = t('fleet.speedAsk.hint', { pct: current });
      box.hidden = false;
    };
    const speedBar = doc.getElementById('speedPercentage');
    if (speedBar && !speedBar.dataset.futAsk) {
      speedBar.dataset.futAsk = '1';
      speedBar.addEventListener('click', () => setTimeout(offerSpeed, 0));
    }
  }
  // The planet list picks the destination while ships are chosen; ships picked by hand get the default mission.
  if (fleet1 || fleet2) {
    watchPlanetPick(o);
    showPickArmed(o);
  }
  if (fleet1) watchDefaultMission(o, href);
  // Touch bar on both pages (Avanti / Invia), even when no action is on a key here.
  registerActions(doc, o.store, t, {});

  void whenDispatcherReady().then((fd) => {
    if (!fd) return;
    showPickArmed(o);
    applyFood(o.store, fd);
    // Names and capacities for the inbox summaries (spy loot, ships found): kept locally.
    const ships = readShipsInfo(fd);
    if (ships) o.store.set(SHIPS_INFO_KEY, ships);
    try {
      recordShipsHere(o, fd);
    } catch {
      /* storage full or blocked: only the planet menu's fleet value stays as it was */
    }
    // "Ripeti": know when the game accepted the send, and move on as OGLight does.
    hookSend(fd, () => {
      // Remember what was sent, for "Ultima flotta".
      try {
        o.store.set(LAST_FLEET_KEY, snapshotFleet(fd));
        recordLeft(o, fd);
        recordShipment(o, fd);
        recordOrionFuel(o.store, fd);
      } catch {
        /* storage full or blocked: the send itself is unaffected */
      }
      const current = pageState.get(doc);
      if (current?.active?.mode === 'plan') {
        // Planner delivery: count what left, go on while something is still missing.
        const d = current.o.store.get<Delivery | null>(DELIVERY_KEY, null);
        if (!d) return false;
        const need = {
          metal: Math.max(0, d.need.metal - fd.cargoMetal),
          crystal: Math.max(0, d.need.crystal - fd.cargoCrystal),
          deuterium: Math.max(0, d.need.deuterium - fd.cargoDeuterium),
        };
        const done = need.metal + need.crystal + need.deuterium <= 0;
        current.o.store.set(DELIVERY_KEY, done ? null : { ...d, need });
        if (done) return false;
        const nextBody = nextInRound(current.active, current.o.bodyId, current.o.bodies, roundSkips(current.active.mode, loadSettings(current.o.store)));
        if (nextBody === null) return false;
        navigate(repeatUrl(href, nextBody, current.active));
        return true;
      }
      if (!current?.active || !loadSettings(current.o.store).repeat) return false;
      if (current.active.mode === 'expedition' && loadSettings(current.o.store).expeditionStay) {
        // Expeditions from this same planet or moon: open it again, prepared, while a slot is still free
        // after this send; then stop here. Same compliance as the round (see ./repeat.ts): a normal page
        // change after the player's own send, the next fleet is only prepared.
        if (freeExpeditionSlots(fd.expeditionCount, fd.maxExpeditionCount) <= 1) return false;
        navigate(repeatUrl(href, current.o.bodyId, current.active));
        return true;
      }
      // Expeditions go round and round: once this send took the last free slot, the round is over.
      if (current.active.mode === 'expedition' && freeExpeditionSlots(fd.expeditionCount, fd.maxExpeditionCount) <= 1) return false;
      const next = nextInRound(current.active, current.o.bodyId, current.o.bodies, roundSkips(current.active.mode, loadSettings(current.o.store)));
      if (next === null) return false;
      navigate(repeatUrl(href, next, current.active));
      return true;
    });
    // Opened by "Ripeti": prepare the same button here (OGLight does the same on its modes).
    // Once per page: a redraw must not prepare it again.
    if (incoming && fd.currentPage === 'fleet1' && !doc.documentElement.dataset.futAutoRun) {
      doc.documentElement.dataset.futAutoRun = '1';
      // After the page has fully loaded, so the game's own first target check has started
      // (withDispatcher then waits for its answer before preparing).
      const go = () => {
        if (incoming.mode === 'collect' || incoming.mode === 'collectDeploy' || incoming.mode === 'plan') run[incoming.mode](incoming.dest);
        else run[incoming.mode]();
      };
      if (doc.readyState === 'complete') setTimeout(go, 0);
      else doc.defaultView?.addEventListener('load', () => setTimeout(go, 0), { once: true });
    }
    // Joining an ACS: how much this fleet delays it, and until when it can still join (as OGLight).
    // Last, so nothing above (the send hook, the round) waits on it.
    if (fleet2) watchAcs(doc, t, o.locale, o.offset ?? 0);
  });
}

/**
 * Swallows Invio and clicks on the game's Avanti / Invia flotta until the returned function is called
 * (or `maxMs` has passed). It only holds back the player's own input for a moment: no game action.
 */
export function holdContinue(doc: Document, maxMs = 8000): () => void {
  const win = doc.defaultView;
  if (!win) return () => {};
  const keys = (e: KeyboardEvent) => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    e.stopImmediatePropagation();
  };
  const clicks = (e: MouseEvent) => {
    const t = e.target as Element | null;
    if (!t?.closest?.('#continueToFleet2, #sendFleet')) return;
    e.preventDefault();
    e.stopImmediatePropagation();
  };
  const types = ['keydown', 'keypress', 'keyup'] as const;
  types.forEach((type) => win.addEventListener(type, keys, true));
  win.addEventListener('click', clicks, true);
  let done = false;
  const release = () => {
    if (done) return;
    done = true;
    types.forEach((type) => win.removeEventListener(type, keys, true));
    win.removeEventListener('click', clicks, true);
    delete doc.documentElement.dataset.futHold;
  };
  win.setTimeout(release, maxMs);
  return release;
}

/**
 * Resources sent to a body that has a construction plan are marked as sent in the planner,
 * whether they left from "Porta qui le risorse" or from any other transport.
 */
/**
 * The body the fleet left: its resources minus the cargo and the fuel, in the stored account snapshot,
 * so the planet menu and the totals are right on the next page too. The page's own figures (the game's
 * dispatcher), no request.
 */
function recordLeft(o: FleetOptions, fd: FleetDispatcher): void {
  const snapshot = o.store.get<AccountSnapshot | null>(SNAPSHOT_KEY, null);
  if (!snapshot) return;
  const onPlanet = { metal: Number(fd.metalOnPlanet) || 0, crystal: Number(fd.crystalOnPlanet) || 0, deuterium: Number(fd.deuteriumOnPlanet) || 0 };
  const cargo = { metal: Number(fd.cargoMetal) || 0, crystal: Number(fd.cargoCrystal) || 0, deuterium: Number(fd.cargoDeuterium) || 0 };
  const res = applyPageResources(snapshot, o.bodyId, leftAfterSend(onPlanet, cargo, Number(fd.getConsumption()) || 0), Date.now());
  // The ships that left are no longer here: the planet menu's fleet value drops at once (fleetsave, expeditions…).
  const ships = applyPageShips(snapshot, o.bodyId, shipsAfterSend(shipsOnPlanet(fd), fd.shipsToSend ?? []));
  if (res || ships) o.store.set(SNAPSHOT_KEY, snapshot);
}

/** The ships the fleet page shows on this body (a fleet back home, ships built), into the stored snapshot. No request. */
function recordShipsHere(o: FleetOptions, fd: FleetDispatcher): void {
  const snapshot = o.store.get<AccountSnapshot | null>(SNAPSHOT_KEY, null);
  if (snapshot && applyPageShips(snapshot, o.bodyId, shipsOnPlanet(fd))) o.store.set(SNAPSHOT_KEY, snapshot);
}

function recordShipment(o: FleetOptions, fd: FleetDispatcher): void {
  if (fd.mission !== 3 && fd.mission !== 4) return;
  const cargo = { metal: Math.floor(fd.cargoMetal || 0), crystal: Math.floor(fd.cargoCrystal || 0), deuterium: Math.floor(fd.cargoDeuterium || 0) };
  if (cargo.metal + cargo.crystal + cargo.deuterium <= 0) return;
  const tp = fd.targetPlanet;
  const coords = `${tp.galaxy}:${tp.system}:${tp.position}`;
  const body = o.bodies.find((b) => b.coords === coords);
  const target = body ? (tp.type === 3 ? body.moonId : body.planetId) : null;
  if (!target) return;
  const plan = o.store.get<Plan>(PLAN_KEY, {});
  if (!plan[String(target)]?.length) return;
  const seconds = Number(fd.getDuration?.()) || 0;
  const now = Date.now();
  const list = o.store.get<Shipment[]>(SENT_KEY, []);
  o.store.set(SENT_KEY, [...list, { target, cargo, sentAt: now, arriveAt: now + Math.max(0, seconds) * 1000 }]);
}

/**
 * Project Orion: the fuel of a fleet the game accepted, when it went to an anomaly (deep space, the
 * anomaly mission, or coordinates the archive knows). The figure is the page's own consumption.
 * Read only, after the game's own send (see hookSend).
 */
function recordOrionFuel(store: Store, fd: FleetDispatcher): void {
  const tp = fd.targetPlanet;
  const archive = loadArchive(store.get<Archive | null>(ARCHIVE_KEY, null));
  const next = noteFuel(archive, { at: Date.now(), coords: `${tp.galaxy}:${tp.system}:${tp.position}`, type: Number(tp.type), mission: Number(fd.mission), deut: Math.round(Number(fd.getConsumption()) || 0) });
  if (next) store.set(ARCHIVE_KEY, next);
}

const initialFood = new WeakMap<FleetDispatcher, number>();

/**
 * "Ignora cibo", as OGLight's limiter does: the game sees no food on the planet, so neither
 * our buttons nor the game's own "max" ones load it. Switching it off gives it back.
 */
export function applyFood(store: Store, fd: FleetDispatcher | null = getDispatcher()): void {
  if (!fd) return;
  const f = fd as FleetDispatcher & { foodOnPlanet?: number; cargoFood?: number };
  if (f.foodOnPlanet === undefined) return;
  if (!initialFood.has(fd)) initialFood.set(fd, f.foodOnPlanet);
  const ignore = loadSettings(store).ignoreFood;
  f.foodOnPlanet = ignore ? 0 : (initialFood.get(fd) ?? f.foodOnPlanet);
  if (ignore) f.cargoFood = 0;
  try {
    fd.refresh();
  } catch {
    /* refresh is cosmetic here */
  }
}

/** Resolves when the game's own target check is not running (client-side wait, at most 5 s). */
function whenTargetIdle(fd: FleetDispatcher, timeoutMs = 5000): Promise<void> {
  const busy = () => Boolean((fd as { fetchTargetPlayerDataTimeout?: unknown }).fetchTargetPlayerDataTimeout);
  if (!busy()) return Promise.resolve();
  const started = Date.now();
  return new Promise((resolve) => {
    const check = () => (!busy() || Date.now() - started > timeoutMs ? resolve() : setTimeout(check, 50));
    check();
  });
}
