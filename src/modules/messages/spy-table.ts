/**
 * Spy table, inside the inbox's Espionage tab above the reports. Every target spied in the last
 * three days, one compact row per planet or moon (newest report wins), with what matters for a raid:
 * the resources you can carry away, the fleet and the defence; the columns can be sorted and moved,
 * and each row opens the next three raids with the cargo ships each one needs. Idea and layout from
 * OGLight's spy table. A report the game no longer has (deleted anywhere, or gone with time) leaves the board when an
 * inbox page shows it gone, or when the pages after it cannot hold it any more (messages/index espionageSlice; the
 * alliance's from their shared tab). Reports shared by the alliance count too, unless turned off in the settings.
 *
 * COMPLIANCE: stored data only, no network call (§4). No probe button (§1.5.1): the name opens the
 * game's own report window, Attack opens the game's fleet page of the selected planet or moon with the
 * target filled in (the raid links add the cargo ships) (one normal navigation, no `cp=`, §4.2; Send stays with
 * the player, §1.1), Simulate opens the picked simulator with the report's API key.
 */
import { icon } from '../../core/icons';
import type { Store } from '../../core/storage';
import { formatUnits } from '../../core/format';
import { SHIPS_INFO_KEY, type ShipsInfo } from '../../data/fleet-dispatcher';
import { SERVER_DATA_KEY, type ServerData } from '../../data/server-data';
import type { LfBonuses } from '../../data/bonuses';
import { byReport, dismissSpy, raidWaves, SPY_BOARD_KEY, SPY_DISMISSED_KEY, targetRows, type Base, type SpyBoard, type SpyDismissed, type SpyEntry, type TargetRow, type Universe } from '../../engines/raids';
import { teamKeyOf } from '../../data/ptre';
import { OSYNC_SENT_KEY, osyncConnected } from '../../data/ostats-sync';
import { EVENTS_KEY, raidsByPlace, type Events } from '../../data/events';
import { SIM_KEY, SIM_TOOLS, simLink, simPrefill, simTool } from '../../engines/sim-links';
import { shipIcon, shipName } from '../../data/ship-icons';
import type { T } from '../../core/i18n';
import { ensureMarksStyle, flagButton } from '../marks/picker';
import { highlights, SPY_HIGHLIGHT_KEY, tierFor, type HlMetric } from './spy-highlight';

export const SPY_PANEL_ID = 'fut-spypanel';
/** Status chips in the name cell, most telling first (an unknown one after these). */
const CHIP_ORDER = ['vacation', 'banned', 'admin', 'noob', 'strong', 'outlaw', 'inactive', 'longinactive', 'honorableTarget'];
const chipRank = (s: string) => (CHIP_ORDER.includes(s) ? CHIP_ORDER.indexOf(s) : CHIP_ORDER.length);
const VIEW_KEY = 'spy.view';
/** Settings: show the reports the alliance shared (default yes). */
export const SPY_SHARED_KEY = 'spy.shared';

/** Columns the player can sort and move; the row number and the actions stay at the ends. */
export type ColKey = 'age' | 'act' | 'coords' | 'target' | 'loot' | 'fleet' | 'def';
export const COLS: ColKey[] = ['age', 'act', 'coords', 'target', 'loot', 'fleet', 'def'];
const WIDTH: Record<ColKey, string> = { age: '36px', act: '28px', coords: '74px', target: 'minmax(0, 1fr)', loot: '62px', fleet: '56px', def: '50px' };
const RIGHT: ColKey[] = ['loot', 'fleet', 'def'];

export interface View {
  sort: ColKey;
  desc: boolean;
  cols: ColKey[];
  hideDefended: boolean;
  inactiveOnly: boolean;
  open: boolean;
}
const DEFAULT_VIEW: View = { sort: 'loot', desc: true, cols: COLS, hideDefended: false, inactiveOnly: false, open: true };

/** Rows whose raid details are open (this page only). */
const expanded = new Set<string>();

/** What the table needs from the rest of Future (built once per page in main). */
export interface SpyContext {
  bases: Base[];
  /** Combat research levels and character class, for the simulators' attacker side. */
  researches: Record<string, number>;
  classId: number;
  /** Server id for the simulators ("s808-en") and the player's interface language. */
  server: string;
  lang: string;
  /** Alliance class id and lifeform bonuses, for the simulators (as OGLight fills them). */
  allianceClass?: number;
  lf?: LfBonuses | null;
  /** Saves one report to the team's PTRE; its button shows only while a team key is saved. */
  ptre?: (apiKey: string) => Promise<{ ok: boolean; message: string }>;
  /** Sends one report to the player's teams on OStats Sync; its button shows only while this account is connected. */
  ostats?: (entry: SpyEntry) => Promise<{ ok: boolean; message: string }>;
}

/** Settings › OStats: where the send button goes when both PTRE and OStats Sync are set (they are alternatives). */
export const SPY_SEND_KEY = 'spy.sendTo';
export type SendTo = 'ptre' | 'ostats';

/** The send button's service: the one set up, or the player's choice when both are (PTRE by default). */
export function sendTarget(store: Store, spy: Pick<SpyContext, 'ptre' | 'ostats'>): SendTo | null {
  const ptre = !!(spy.ptre && teamKeyOf(store));
  const ostats = !!(spy.ostats && osyncConnected(store));
  if (ptre && ostats) return store.get<string>(SPY_SEND_KEY, 'ptre') === 'ostats' ? 'ostats' : 'ptre';
  return ptre ? 'ptre' : ostats ? 'ostats' : null;
}

/** Reports saved to PTRE (API id → when), so the mark stays after a reload. */
export const PTRE_SENT_KEY = 'ptre.sentReports';
const PTRE_SENT_MAX = 500;
/** A save under way or refused, for this page only: PTRE's message on the button. */
const ptreState = new Map<string, { busy: boolean; error: string }>();

export interface SpyPanelOptions {
  doc: Document;
  store: Store;
  locale: string;
  t: T;
  spy: SpyContext;
  now?: () => number;
}

/** Universe shape from the public API (cached), else from the page's meta tags. */
export function universeOf(doc: Document, data: ServerData | null): Universe {
  const meta = (name: string) => doc.querySelector(`meta[name="${name}"]`)?.getAttribute('content') ?? '';
  return {
    galaxies: data?.galaxies || 9,
    systems: data?.systems || 499,
    donutGalaxy: data ? data.donutGalaxy : meta('ogame-donut-galaxy') !== '0',
    donutSystem: data ? data.donutSystem : meta('ogame-donut-system') !== '0',
    fleetSpeed: data?.speedFleetWar || Number(meta('ogame-universe-speed-fleet-war')) || 1,
  };
}

const INACTIVE = ['inactive', 'longinactive'];
const defended = (r: TargetRow) => r.entry.defValue !== 0 || r.entry.fleetValue !== 0;

/** "1:476:11" → a number that sorts by galaxy, system, position. */
const coordsRank = (c: string) => c.split(':').reduce((n, x) => n * 1000 + Number(x), 0);

export function sortRows(rows: TargetRow[], view: Pick<View, 'sort' | 'desc'>): TargetRow[] {
  const val = (r: TargetRow): number | string => {
    switch (view.sort) {
      case 'target': return r.entry.playerName.toLowerCase();
      // To the second (Nicola).
      case 'age': return -r.entry.at;
      // Active now first, then by minutes; no activity (60+) last.
      case 'act': return r.entry.activity;
      case 'coords': return coordsRank(r.entry.coords) * 2 + (r.entry.moon ? 1 : 0);
      case 'loot': return r.lootRes;
      case 'fleet': return r.entry.fleetValue;
      case 'def': return r.entry.defValue;
    }
  };
  const dir = view.desc ? -1 : 1;
  return [...rows].sort((a, b) => {
    const x = val(a), y = val(b);
    return (x < y ? -1 : x > y ? 1 : 0) * dir;
  });
}

/** The saved column order when it still names every column once, else the default one. */
export function columnOrder(saved: unknown): ColKey[] {
  return Array.isArray(saved) && saved.length === COLS.length && COLS.every((c) => saved.includes(c)) ? (saved as ColKey[]) : COLS;
}

/** `cols` with `key` moved to where `to` is. */
export function moveColumn(cols: ColKey[], key: ColKey, to: ColKey): ColKey[] {
  if (key === to) return cols;
  const rest = cols.filter((c) => c !== key);
  const at = rest.indexOf(to) + (cols.indexOf(key) < cols.indexOf(to) ? 1 : 0);
  return [...rest.slice(0, at), key, ...rest.slice(at)];
}

/** The ships a raid's counts are given in: large and small cargo, and the Pathfinder (Nicola, 2026-12-22). */
const RAID_SHIPS = [203, 202, 219] as const;
type RaidShip = (typeof RAID_SHIPS)[number];
const BASE_LOAD: Record<RaidShip, number> = { 202: 5000, 203: 25000, 219: 10000 };

const isSpyTab = (doc: Document) => !!doc.querySelector('[data-subtab-id="20"].active, [data-subtab-id="20"][aria-selected="true"]');

/**
 * The report's own message in the inbox, deleted with the game's own delete button: one click of the
 * player on the table's bin = that one message, with the game's request (no request of ours, never a
 * loop over older reports of the target). Not on this page, or shared by the alliance (no button):
 * nothing to do, the table forgets the target anyway.
 * GRAY AREA: requires ToolDev approval before publishing — see AGENTS.md §3 (one click doing the table's
 * removal and the game's delete together; no OGLight precedent recorded in docs/OGLIGHT-RULES.md).
 */
export function deleteReportInGame(doc: Document, id: string): boolean {
  if (!id) return false;
  const msg = Array.from(doc.querySelectorAll<HTMLElement>('.msg[data-msg-id]')).find((m) => m.getAttribute('data-msg-id') === id);
  const del = msg?.querySelector<HTMLButtonElement>('.msgHead .delActions .msgDeleteBtn');
  if (!del) return false;
  del.click();
  return true;
}

/**
 * Draws the panel above the reports when the Espionage tab is open, removes it elsewhere.
 * Idempotent: called after every change the game makes to the inbox, it redraws only when the
 * board or the view changed.
 */
export function mountSpyPanel(o: SpyPanelOptions): void {
  const { doc } = o;
  ensureMarksStyle(doc);
  const holder = doc.querySelector('#messages .messagesHolder');
  // Above the game's own column headers (sort row), which belong to the reports below.
  const sortRow = doc.querySelector('#messages #filteredHeadersRow');
  const anchor = sortRow && sortRow.parentElement === holder?.parentElement ? sortRow : holder;
  const old = doc.getElementById(SPY_PANEL_ID);
  if (!holder || !isSpyTab(doc)) {
    old?.remove();
    return;
  }
  const board = o.store.get<SpyBoard>(SPY_BOARD_KEY, {});
  const view: View = { ...DEFAULT_VIEW, ...o.store.get<Partial<View>>(VIEW_KEY, {}) };
  // A sort saved before 2026-11-10 (MSU per hour, flight) falls back to the loot.
  if (!COLS.includes(view.sort)) view.sort = 'loot';
  view.cols = columnOrder(view.cols);
  const prefs = [o.store.get<boolean>(SPY_SHARED_KEY, true), o.store.get<string>(SIM_KEY, 'osims'), [...expanded], sendTarget(o.store, o.spy), o.store.get<unknown>(SPY_HIGHLIGHT_KEY, null)];
  // Own attacks in flight (stored event list): the table redraws when that list lands after the page load.
  const raids = [...raidsByPlace(o.store.get<Events | null>(EVENTS_KEY, null)?.list ?? [], o.now?.() ?? Date.now())];
  const sig = JSON.stringify([Object.values(board).map((e) => e.id), view, prefs, raids, Math.floor((o.now?.() ?? Date.now()) / 60_000)]);
  const sent = sentCount(o.store);
  if (old && old.dataset.sig === sig && old.dataset.sent === sent && old.nextElementSibling === anchor) return;
  // Keep the keyboard where it was across the redraw.
  const focus = (doc.activeElement as HTMLElement | null)?.closest(`#${SPY_PANEL_ID}`) ? (doc.activeElement as HTMLElement).dataset.focus : undefined;
  const panel = renderPanel(o, board, view);
  panel.dataset.sig = sig;
  panel.dataset.sent = sent;
  if (old) old.remove();
  anchor!.before(panel);
  if (focus) panel.querySelector<HTMLElement>(`[data-focus="${focus}"]`)?.focus();
}

/** How many reports are marked sent, to either service: the table redraws when another tab sends one. */
const sentCount = (store: Store): string => [PTRE_SENT_KEY, OSYNC_SENT_KEY].map((k) => Object.keys(store.get<Record<string, number>>(k, {})).length).join();

function renderPanel(o: SpyPanelOptions, board: SpyBoard, view: View): HTMLElement {
  const { doc, store, t, locale, spy } = o;
  const now = o.now?.() ?? Date.now();
  const fmt = (n: number) => formatUnits(n, locale);
  const exact = (n: number) => Math.round(n).toLocaleString(locale);
  const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text?: string) => {
    const n = doc.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined) n.textContent = text;
    return n;
  };
  const redraw = (next: Partial<View> = {}) => {
    store.set(VIEW_KEY, { ...view, ...next });
    mountSpyPanel(o);
  };
  const iconButton = (cls: string, name: Parameters<typeof icon>[1], label: string, onClick: () => void) => {
    const b = el('button', `fut-sp-ib ${cls}`);
    b.type = 'button';
    b.title = label;
    b.setAttribute('aria-label', label);
    b.append(icon(doc, name, 16));
    b.addEventListener('click', (ev) => {
      ev.preventDefault();
      onClick();
    });
    return b;
  };

  const ships = store.get<ShipsInfo>(SHIPS_INFO_KEY, {});
  /** The reports already sent, read once for all the rows. */
  const sentMarks: Record<string, Record<string, number>> = {};
  // The report's clock time and 15 minutes later, when the planet's activity is back to 15 (Nicola, 2026-12-22),
  // with the day when not today; and how long ago, for the age.
  const clockAt = (at: number) => {
    const d = new Date(at);
    const time = d.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    return d.toDateString() === new Date(now).toDateString() ? time : `${d.toLocaleDateString(locale, { day: '2-digit', month: '2-digit' })} ${time}`;
  };
  const spiedAt = (at: number, minutes: number, withAge = true) => {
    const when = clockAt(at);
    const later = clockAt(at + 15 * 60_000);
    // In the opened row the later time only: the report's own is in the age's tooltip, and the row stays one line.
    if (!withAge) return t('spy.spiedTime', { later });
    const age = minutes < 60 ? `${minutes} min` : minutes < 2880 ? `${Math.floor(minutes / 60)} h ${String(minutes % 60).padStart(2, '0')} min` : `${Math.floor(minutes / 1440)} ${t('dash.daysShort')}`;
    return t('spy.spiedAt', { time: when, later, age });
  };
  // With the player's hyperspace bonus where the game told it (fleet page), else the ship's base load.
  const cap = (id: RaidShip) => ships[String(id)]?.capacity || BASE_LOAD[id];
  const universe = universeOf(doc, store.get<ServerData | null>(SERVER_DATA_KEY, null));
  const showShared = store.get<boolean>(SPY_SHARED_KEY, true);
  const tool = simTool(store.get<string>(SIM_KEY, 'osims'));
  // Thresholds from the settings: the cell takes the colour of the highest one its value reaches.
  const hl = highlights(store.get<unknown>(SPY_HIGHLIGHT_KEY, null));
  const mark = (c: HTMLElement, v: number, metric: HlMetric) => {
    const tier = tierFor(v, hl[metric]);
    if (tier) {
      c.classList.remove('warm');
      c.classList.add('fut-sp-hl', `hl-${tier.color}`);
    }
    return c;
  };
  const all = targetRows(board, spy.bases, { capacity: cap(203), speed: ships['203']?.speed ?? 0, universe, now }).filter((r) => showShared || !r.entry.shared);
  const rows = sortRows(all.filter((r) => (!view.hideDefended || !defended(r)) && (!view.inactiveOnly || r.entry.statuses.some((s) => INACTIVE.includes(s)))), view);
  // A base's name from Future's data, else from the game's planet list.
  // Attacks leave from the planet or moon the player has selected (no cp=, the game's own choice).
  const meta = (name: string) => doc.querySelector(`meta[name="ogame-planet-${name}"]`)?.getAttribute('content') ?? '';
  const here: Base | null = Number(meta('id')) > 0 ? { id: Number(meta('id')), name: meta('name'), coords: meta('coordinates'), moon: meta('type') === 'moon' } : null;
  const baseName = (b: Base) => b.name || doc.querySelector(`#planet-${b.id} .planet-name, #planet-${b.id} .moon-name`)?.textContent?.trim() || '';
  const sendTo = sendTarget(store, spy);
  // The sorted column also holds the order arrow (10px + 3px gap): it takes that room from the name, the one elastic column.
  const width = (c: ColKey) => (c === view.sort && c !== 'target' ? `calc(${WIDTH[c]} + 13px)` : WIDTH[c]);
  const grid = `22px ${view.cols.map(width).join(' ')} ${sendTo ? 128 : 102}px`;
  // The player's own attacks on their way to each target, or flying home from it (stored event list, no call).
  const raids = raidsByPlace(store.get<Events | null>(EVENTS_KEY, null)?.list ?? [], now);
  const clock = (at: number) => new Date(at).toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' });

  const panel = el('div', 'fut-sp');
  panel.id = SPY_PANEL_ID;

  // Head on one line: title with totals (opens/closes), the two filters on the right.
  const head = el('div', 'fut-sp-head');
  const toggle = el('button', 'fut-sp-title');
  toggle.type = 'button';
  toggle.dataset.focus = 'title';
  toggle.setAttribute('aria-expanded', String(view.open));
  // Every report has its row; the loot counts each target once, from its newest report.
  const lootOf = (list: TargetRow[]) => list.reduce((s, r) => s + (r.latest ? r.lootRes : 0), 0);
  toggle.append(icon(doc, 'chevron', 12, 'fut-sp-chev'), el('b', '', t('spy.title')), el('span', '', t('spy.sub', { n: rows.length, loot: fmt(lootOf(rows)) })));
  toggle.addEventListener('click', () => redraw({ open: !view.open }));
  head.append(toggle);
  if (view.open) {
    // How to read the table, on hover or focus of the «?» instead of a paragraph under it.
    const help = el('span', 'fut-sp-help');
    help.tabIndex = 0;
    help.title = t('spy.hint');
    help.setAttribute('role', 'img');
    help.setAttribute('aria-label', t('spy.hint'));
    help.append(icon(doc, 'help', 14));
    head.append(help);
    const chip = (id: string, text: string, pressed: boolean, next: Partial<View>) => {
      const b = el('button', 'fut-sp-chip', text);
      b.type = 'button';
      b.dataset.focus = id;
      b.setAttribute('aria-pressed', String(pressed));
      b.addEventListener('click', () => redraw(next));
      return b;
    };
    head.append(
      chip('def', t('spy.hideDefended'), view.hideDefended, { hideDefended: !view.hideDefended }),
      chip('ina', t('spy.inactiveOnly'), view.inactiveOnly, { inactiveOnly: !view.inactiveOnly }),
    );
  }
  panel.append(head);
  if (!view.open) return panel;

  if (!rows.length) {
    panel.append(el('p', 'fut-sp-note', t(all.length ? 'spy.noneFiltered' : 'spy.none')));
    return panel;
  }

  // A table for assistive tech: header row with sortable, movable column headers, then the targets.
  const table = el('div', 'fut-sp-table');
  table.setAttribute('role', 'table');
  table.setAttribute('aria-label', t('spy.title'));
  const line = (cls: string) => {
    const r = el('div', `fut-sp-row ${cls}`.trim());
    r.setAttribute('role', 'row');
    r.style.gridTemplateColumns = grid;
    return r;
  };
  const cols = line('fut-sp-cols');
  const fixedHead = (text: string, label: string) => {
    const c = el('div', 'fut-sp-c');
    c.setAttribute('role', 'columnheader');
    const s = el('span', 'fut-sp-h', text);
    s.setAttribute('aria-label', label);
    c.append(s);
    return c;
  };
  cols.append(fixedHead('#', t('spy.col.n')));
  for (const key of view.cols) {
    const cell = el('div', `fut-sp-c${RIGHT.includes(key) ? ' fut-sp-r' : ''}`);
    cell.setAttribute('role', 'columnheader');
    cell.setAttribute('aria-sort', view.sort === key ? (view.desc ? 'descending' : 'ascending') : 'none');
    const b = el('button', `fut-sp-h${view.sort === key ? ' sortBy' : ''}`, t(`spy.col.${key}`));
    b.type = 'button';
    b.dataset.focus = `col-${key}`;
    b.title = t('spy.colHint');
    if (view.sort === key) b.append(icon(doc, 'chevron', 10, 'fut-sp-sort'));
    b.addEventListener('click', () => redraw(view.sort === key ? { desc: !view.desc } : { sort: key, desc: !['target', 'age', 'act', 'coords'].includes(key) }));
    // Move with Alt + arrows, or drag the header onto another one.
    b.addEventListener('keydown', (ev) => {
      if (!ev.altKey || (ev.key !== 'ArrowLeft' && ev.key !== 'ArrowRight')) return;
      ev.preventDefault();
      const i = view.cols.indexOf(key) + (ev.key === 'ArrowLeft' ? -1 : 1);
      if (i >= 0 && i < view.cols.length) redraw({ cols: moveColumn(view.cols, key, view.cols[i]!) });
    });
    cell.draggable = true;
    cell.addEventListener('dragstart', (ev) => {
      ev.dataTransfer?.setData('text/x-fut-col', key);
      cell.classList.add('drag');
    });
    cell.addEventListener('dragend', () => cell.classList.remove('drag'));
    cell.addEventListener('dragover', (ev) => {
      if (!ev.dataTransfer?.types.includes('text/x-fut-col')) return;
      ev.preventDefault();
      cell.classList.add('over');
    });
    cell.addEventListener('dragleave', () => cell.classList.remove('over'));
    cell.addEventListener('drop', (ev) => {
      ev.preventDefault();
      const from = ev.dataTransfer?.getData('text/x-fut-col') as ColKey | undefined;
      if (from && COLS.includes(from)) redraw({ cols: moveColumn(view.cols, from, key) });
    });
    cell.append(b);
    cols.append(cell);
  }
  cols.append(fixedHead('', t('spy.col.actionsName')));
  table.append(cols);

  const list = el('div', 'fut-sp-list');
  list.setAttribute('role', 'rowgroup');
  rows.forEach((r, index) => {
    const e = r.entry;
    const [g, s, p] = e.coords.split(':');
    const raid = raids.get(`${e.coords}|${e.moon ? 'm' : 'p'}`);
    const raidState = raid?.going ? 'going' : raid?.back ? 'back' : '';
    const raidText = !raid
      ? ''
      : raid.going
        ? t(raid.going === 1 ? 'spy.raidGoingOne' : 'spy.raidGoing', { n: raid.going, time: clock(raid.first!) })
        : raid.back
          ? t(raid.back === 1 ? 'spy.raidBackOne' : 'spy.raidBack', { n: raid.back })
          : '';
    const row = line([defended(r) ? 'defended' : '', raidState ? `raid-${raidState}` : '', r.latest ? '' : 'old'].filter(Boolean).join(' '));
    // A newer report of the same target is on the table: this one is shown, dimmed, and left out of the total.
    if (!r.latest) row.title = t('spy.older');
    const open = expanded.has(e.id);
    const from = here ?? r.base;
    // The game's Fleet page towards this target, attack mission; `n` ships of `id` only from the raid links.
    const attackUrl = (n: number, id: number) =>
      `/game/index.php?page=ingame&component=fleetdispatch&galaxy=${g}&system=${s}&position=${p}&type=${e.moon ? 3 : 1}&mission=1${n > 0 ? `&am${id}=${n}` : ''}`;

    const cellOf: Record<ColKey, () => HTMLElement> = {
      age: () => {
        const c = el('div', `fut-sp-c ${r.ageMinutes > 360 ? 'old' : r.ageMinutes > 60 ? 'warm' : 'fresh'}`, r.ageMinutes < 60 ? `${r.ageMinutes}m` : r.ageMinutes < 2880 ? `${Math.floor(r.ageMinutes / 60)}h` : `${Math.floor(r.ageMinutes / 1440)}${t('dash.daysShort')}`);
        c.title = spiedAt(e.at, r.ageMinutes);
        return c;
      },
      act: () => {
        // As OGLight: "*" active now, minutes when recent, a dash when nothing in the last hour.
        const c = el('div', `fut-sp-c ${e.activity === 0 ? 'bad' : e.activity < 60 ? 'warm' : 'zero'}`, e.activity === 0 ? '*' : e.activity < 60 ? String(e.activity) : '–');
        c.title = e.activity === 0 ? t('msg.spy.active') : e.activity < 60 ? t('msg.spy.activity', { n: e.activity }) : t('msg.spy.inactive');
        return c;
      },
      coords: () => {
        const c = el('div', 'fut-sp-c');
        const gal = el('a', 'fut-sp-coords', e.coords);
        gal.href = `/game/index.php?page=ingame&component=galaxy&galaxy=${g}&system=${s}`;
        gal.title = t(e.moon ? 'spy.moon' : 'spy.planet');
        gal.prepend(icon(doc, e.moon ? 'moon' : 'planet', 11, 'fut-sp-kind'));
        c.append(gal);
        return c;
      },
      target: () => {
        // The name opens the full report in the game's own window.
        const c = el('div', 'fut-sp-c fut-sp-who');
        // The name comes first and keeps its room: the status chips after it sit on one line that hides
        // whichever chip does not fit (they wrap onto a clipped second line), never the name (Nicola).
        const line1 = el('span', 'fut-sp-wholine');
        const name = el('a', 'fut-sp-name overlay', e.playerName || '?');
        name.href = `${doc.location.origin}/game/index.php?page=ajax&component=messagedetails&messageId=${encodeURIComponent(e.id)}`;
        name.dataset.overlayTitle = t('spy.report');
        // Most telling first: what forbids or limits an attack (vacation, ban, noob, strong) must never be the
        // chip that runs out of room; «ally» and the honour marks give way first.
        const statuses = e.statuses.filter((x) => x !== 'active').sort((a, b) => chipRank(a) - chipRank(b));
        const chips = statuses.map((st) => t(`spy.status.${st}`));
        if (e.shared) chips.push(t('spy.shared'));
        name.title = [t('spy.reportHint', { name: e.playerName || '?' }), chips.join(' · ')].filter(Boolean).join('\n');
        line1.append(name);
        for (const st of statuses) line1.append(el('span', `fut-sp-st st-${st}`, t(`spy.status.${st}`)));
        if (e.shared) {
          const ally = el('span', 'fut-sp-st st-shared', t('spy.shared'));
          ally.title = t('spy.sharedHint');
          line1.append(ally);
        }
        c.append(line1, flagButton({ doc, store, t }, e.playerId, e.playerName));
        return c;
      },
      loot: () => {
        const c = el('div', 'fut-sp-c fut-sp-r fut-sp-loot', fmt(r.lootRes));
        c.title = t('spy.lootHint', {
          pct: Math.round(e.loot * 100),
          m: fmt(e.res.metal * e.loot), c: fmt(e.res.crystal * e.loot), d: fmt(e.res.deuterium * e.loot),
          large: Math.ceil(r.lootRes / cap(203)).toLocaleString(locale), small: Math.ceil(r.lootRes / cap(202)).toLocaleString(locale),
          pf: Math.ceil(r.lootRes / cap(219)).toLocaleString(locale),
        });
        return mark(c, r.lootRes, 'loot');
      },
      fleet: () => mark(value(e.fleetValue, t('msg.spy.fleet')), e.fleetValue, 'fleet'),
      def: () => value(e.defValue, t('msg.spy.def')),
    };
    const value = (v: number, label: string) => {
      const c = el('div', `fut-sp-c fut-sp-r ${v !== 0 ? 'warm' : 'zero'}`, v < 0 ? '?' : v > 0 ? fmt(v) : '0');
      c.title = `${label}: ${v < 0 ? t('spy.hidden') : exact(v)}`;
      return c;
    };

    // Actions as icons: raid details, attack, simulate, remove.
    const acts = el('div', 'fut-sp-c fut-sp-acts');
    const more = iconButton('fut-sp-more', 'more', t('spy.waves'), () => {
      if (open) expanded.delete(e.id);
      else expanded.add(e.id);
      mountSpyPanel(o);
    });
    more.dataset.focus = `more-${e.id}`;
    more.setAttribute('aria-expanded', String(open));
    more.setAttribute('aria-controls', `fut-sp-w-${index}`);
    acts.append(more);
    // An own attack flying there: the sword lights up (going) or is outlined (on its way home), the
    // count and the first landing in its tooltip, so with many targets the player sees which are hit.
    if (from) {
      const base = from;
      const hint = t('spy.attackHint', { name: baseName(base) });
      const sword = iconButton(`fut-sp-attack${raidState ? ` ${raidState}` : ''}`, 'sword', raidText ? `${raidText} · ${hint}` : hint, () => {
        doc.location.assign(attackUrl(0, 203));
      });
      if (raid?.going && raid.going > 1) sword.append(el('span', 'fut-sp-raidn', String(raid.going)));
      acts.append(sword);
    } else if (raidState) {
      const mark = el('span', `fut-sp-ib fut-sp-attack ${raidState}`);
      mark.title = raidText;
      mark.setAttribute('role', 'img');
      mark.setAttribute('aria-label', raidText);
      mark.append(icon(doc, 'sword', 14));
      acts.append(mark);
    }
    if (e.apiKey) {
      const key = e.apiKey;
      acts.append(iconButton('fut-sp-sim', 'play', t('spy.simulateHint', { tool: SIM_TOOLS[tool].name }), () => {
        const prefill = simPrefill(spy.server, from ? { coords: from.coords, researches: spy.researches, classId: spy.classId, allianceClass: spy.allianceClass, lf: spy.lf ?? undefined } : null, e.coords);
        doc.defaultView?.open(simLink(tool, key, spy.lang, prefill), '_blank', 'noopener');
      }));
    }
    // Send: one click sends this one report to the player's team, on PTRE (its API id only, as OGLight's
    // button does) or on OStats Sync (the report's figures, as OStatsSync's own button does). The two are
    // alternatives: one button, to the service set up or chosen in Settings › OStats.
    // COMPLIANCE (AGENTS.md §1.1, §1.9): one click, one report; only with the player's team key or connection.
    const send = sendTo === 'ptre' && e.apiKey && spy.ptre
      ? { id: e.apiKey, sentKey: PTRE_SENT_KEY, go: () => spy.ptre!(e.apiKey!), p: 'ptre' }
      : sendTo === 'ostats' && e.id && spy.ostats
        ? { id: e.id, sentKey: OSYNC_SENT_KEY, go: () => spy.ostats!(e), p: 'osync' }
        : null;
    if (send) {
      const stateKey = `${sendTo}:${send.id}`;
      const focusKey = `ptre-${e.id}`;
      // Only this button changes with a send: redrawing hundreds of rows would hold back the request, then its answer.
      const paint = (b: HTMLElement, sent: boolean) => {
        const state = ptreState.get(stateKey);
        const done = sent && !state?.error;
        const label = state?.busy ? t(`${send.p}.saving`) : state?.error ? t(`${send.p}.saveFailed`, { message: state.error }) : sent ? t(`${send.p}.saved`) : t(`${send.p}.save`);
        b.classList.toggle('ok', done);
        b.classList.toggle('bad', !!state?.error);
        b.title = label;
        b.setAttribute('aria-label', label);
        b.replaceChildren(icon(doc, done ? 'check' : 'upload', 16));
        if (state?.busy) b.setAttribute('aria-busy', 'true');
        else b.removeAttribute('aria-busy');
      };
      const isSent = () => !!store.get<Record<string, number>>(send.sentKey, {})[send.id];
      const b = iconButton('fut-sp-ptre', 'upload', '', () => {
        if (ptreState.get(stateKey)?.busy) return;
        ptreState.set(stateKey, { busy: true, error: '' });
        const answer = send.go();
        paint(b, isSent());
        void answer.then((r) => {
          if (r.ok) {
            ptreState.delete(stateKey);
            // PTRE's marks are kept here; OStats' by data/ostats-sync.
            if (sendTo === 'ptre') {
              const all = { ...store.get<Record<string, number>>(PTRE_SENT_KEY, {}), [send.id]: Date.now() };
              store.set(PTRE_SENT_KEY, Object.fromEntries(Object.entries(all).sort((a, b) => a[1] - b[1]).slice(-PTRE_SENT_MAX)));
            }
          } else ptreState.set(stateKey, { busy: false, error: r.message === 'no-key' ? t('ptre.noKey') : r.message === 'no-token' ? t('osync.noToken') : r.message === 'server' ? t('ptre.noServer') : r.message || '?' });
          // The table may have been redrawn meanwhile: the button in the page now.
          const panel = doc.getElementById(SPY_PANEL_ID);
          const now = [...(panel?.querySelectorAll<HTMLElement>('.fut-sp-ptre') ?? [])].find((x) => x.dataset.focus === focusKey);
          if (!panel || !now) return;
          paint(now, isSent());
          panel.dataset.sent = sentCount(store);
        });
      });
      paint(b, !!(sentMarks[send.sentKey] ??= store.get<Record<string, number>>(send.sentKey, {}))[send.id]);
      b.dataset.focus = focusKey;
      acts.append(b);
    }
    acts.append(iconButton('fut-sp-del', 'trash', t(e.shared ? 'spy.removeShared' : 'spy.remove'), () => {
      // First locally, so a re-read of the inbox (the game's delete changes it) cannot bring the row back.
      store.set(SPY_DISMISSED_KEY, dismissSpy(store.get<SpyDismissed>(SPY_DISMISSED_KEY, {}), e.id, e.at, Date.now()));
      const b = byReport(store.get<SpyBoard>(SPY_BOARD_KEY, {}));
      delete b[e.id];
      store.set(SPY_BOARD_KEY, b);
      deleteReportInGame(doc, e.id);
      expanded.delete(e.id);
      // Keep the keyboard in the table: the next target's remove button, else the previous, else the title.
      const near = rows[index + 1] ?? rows[index - 1];
      mountSpyPanel(o);
      const panel = doc.getElementById(SPY_PANEL_ID);
      (panel?.querySelector<HTMLElement>(near ? `[data-focus="del-${near.entry.id}"]` : '[data-focus="title"]') ?? panel?.querySelector<HTMLElement>('[data-focus="title"]'))?.focus();
    }));
    acts.lastElementChild!.setAttribute('data-focus', `del-${e.id}`);

    const n = el('div', 'fut-sp-c fut-sp-n', String(index + 1));
    const cells = [n, ...view.cols.map((c) => cellOf[c]()), acts];
    for (const c of cells) c.setAttribute('role', 'cell');
    row.append(...cells);
    list.append(row);

    // Raid details: the six raids a day allows on one target (bashing limit) if nothing changes in
    // between, each with the cargo ships it takes; every count opens the Fleet page with those ships.
    if (open) {
      // A row with one cell spanning every column, for screen readers.
      const det = el('div', 'fut-sp-waves');
      det.id = `fut-sp-w-${index}`;
      det.setAttribute('role', 'row');
      const cell = el('div');
      cell.setAttribute('role', 'cell');
      cell.setAttribute('aria-colspan', String(view.cols.length + 2));
      const waves = raidWaves(e.res.metal + e.res.crystal + e.res.deuterium, e.loot, 6);
      const wgrid = el('div', 'fut-sp-wgrid');
      wgrid.append(el('span', 'k'), ...waves.map((_, i) => el('span', 'h', t('spy.wave', { n: i + 1 }))));
      wgrid.append(el('span', 'k', t('spy.col.loot')), ...waves.map((w) => el('b', '', fmt(w))));
      for (const id of RAID_SHIPS) {
        const label = el('span', 'k');
        label.append(shipIcon(doc, id, shipName(id, ships, t), 'fut-msg-icon'), shipName(id, ships, t));
        wgrid.append(label);
        for (const [i, w] of waves.entries()) {
          const n = Math.ceil(w / cap(id));
          if (!from || n === 0) {
            wgrid.append(el('span', 'cnt', n.toLocaleString(locale)));
            continue;
          }
          const a = el('a', 'cnt', n.toLocaleString(locale));
          a.href = attackUrl(n, id);
          a.title = t('spy.waveHint', { n: i + 1, count: n.toLocaleString(locale), ship: shipName(id, ships, t), name: baseName(from) });
          wgrid.append(a);
        }
      }
      const res = el('div', 'fut-sp-wres');
      res.append(el('span', 'k', t('spy.onPlanet')), el('span', '', `M ${fmt(e.res.metal)}`), el('span', '', `C ${fmt(e.res.crystal)}`), el('span', '', `D ${fmt(e.res.deuterium)}`), el('span', 'when', spiedAt(e.at, r.ageMinutes, false)));
      if (from) res.append(el('span', 'from', t('spy.from', { name: baseName(from), coords: from.coords })));
      cell.append(wgrid, res);
      det.append(cell);
      list.append(det);
    }
  });
  table.append(list);

  // Total of the loot under its column.
  const foot = line('fut-sp-foot');
  foot.append(el('div', 'fut-sp-c'));
  for (const key of view.cols) foot.append(el('div', `fut-sp-c${RIGHT.includes(key) ? ' fut-sp-r' : ''}`, key === 'loot' ? fmt(lootOf(rows)) : key === 'target' ? t('spy.total') : ''));
  foot.append(el('div', 'fut-sp-c'));
  table.append(foot);
  panel.append(table);
  return panel;
}
