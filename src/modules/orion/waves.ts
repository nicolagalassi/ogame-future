/**
 * «Simulate waves»: one fleet against every wave of a mission, and the search for a cheaper one
 * (engines/wave-sim, in a worker so the page never waits).
 *
 * Nothing is rebuilt: every piece is made once and filled in place, so no click moves another (tests/wave-sim.test.ts).
 * COMPLIANCE (AGENTS.md §1.2): figures only, started by the player's click. Nothing is asked of the network or sent.
 * «Prepare the fleet» opens the game's fleet page with the link of the mission's own «Send fleet» button, plus the
 * ships: one click, one page, and sending stays the player's.
 */
import { bodyPicker } from '../../core/body-picker';
import { el } from '../../core/dom';
import { icon, type IconName } from '../../core/icons';
import { formatUnits } from '../../core/format';
import { display, round, MOUSE, themed } from '../../core/sheet';
import { closeWindow, makeWindow } from '../../core/window';
import type { OwnBody } from '../../data/account-info';
import { ENCOUNTER_PARAM, type ShipsInfo } from '../../data/fleet-dispatcher';
import { shipIcon, shipName } from '../../data/ship-icons';
import { msu, unitsValue } from '../../engines/expeditions';
import { parseAmount } from '../../engines/fleet';
import { distance, type Universe } from '../../engines/raids';
import { mySide, waveSide, type Attacker, type WaveFleet } from '../../engines/sim-links';
import type { Flight } from '../../engines/flights';
import { workerSource, type Fleet, type FleetResult, type SearchState, type Shift, type WaveInput } from '../../engines/wave-sim';

const ID = 'fut-orion-waves';
/** The planet or moon the simulation starts from, when the player chose one. */
export const WAVES_HOME_KEY = 'orion.from';
/** The ships that go to battle, in the fleet page's order: no cargo, probe, recycler, colony ship or Deathstar (Nicola, 2026-12-29). */
export const BATTLE_SHIPS = ['204', '205', '206', '207', '215', '211', '213', '218', '219'];
/** Ids of those the player leaves out (Settings, beside the simulator). */
export const WAVES_SKIP_KEY = 'orion.simSkip';
/** Whether the search also divides the waves among several fleets. */
export const WAVES_SHIFTS_KEY = 'orion.shifts';
export const simShips = (skip: unknown): string[] => {
  const kept = BATTLE_SHIPS.filter((id) => !(Array.isArray(skip) && skip.includes(id)));
  return kept.length ? kept : BATTLE_SHIPS;
};
/** The game's own mission against an anomaly, and its kind of target: as in the link of its «Send fleet» button. */
const ENCOUNTER = 14;
const ANOMALY = 4;
const RUNS = 40;

export interface WavesFacts {
  doc: Document;
  t: (key: string, vars?: Record<string, string | number>) => string;
  locale: string;
  name: string;
  coords: string;
  /** Each with its number and when it strikes (ms). */
  waves: { n: number; at: number; fleet: WaveFleet }[];
  /** When the anomaly ends (ms). */
  end: number;
  /** The ships to simulate with, by id. */
  use: string[];
  /** Opens a page of the game. */
  go: (url: string) => void;
  player: Attacker | null;
  bodies: OwnBody[];
  here: number | null;
  /** Where the player always starts from; null: the planet they are on. */
  home: number | null;
  setHome: (id: number | null) => void;
  shifts: boolean;
  setShifts: (on: boolean) => void;
  /** Remembers what was foretold of a fleet being prepared, to compare it with what happens. */
  keep: (flight: Flight) => void;
  ships: ShipsInfo;
  universe: Universe;
  /** When the player's research and lifeform bonuses were read (ms); null: they are not known. */
  read: { research: number | null; lf: number | null };
}

type Tile = (value: string, note: string) => void;

const CSS = `
:host { --panel-w: 760px; }
/* Room for the open planet list before the first figures: a shorter window would scroll its own head away. */
.panel { min-height: min(440px, 100vh - 80px); }
.head { position: relative; z-index: 6; }
.alpha { display: inline-block; margin-left: 10px; vertical-align: 2px; text-shadow: none; padding: 1px 8px 2px; border-radius: ${round(9)}; background: var(--accent-soft); color: var(--accent); font: ${display('12px/16px')}; }
.know[aria-expanded="true"] { background: var(--band-2); color: var(--text); }
.know + .close { margin-left: -8px; }
.about { position: absolute; top: calc(100% + 6px); right: 10px; width: min(400px, 100% - 20px); box-sizing: border-box; padding: 12px 14px; border-radius: ${round(6)}; background: var(--band-2); outline: 1px solid var(--line-strong); box-shadow: ${themed('shadow-panel')}; color: var(--text-2); transform-origin: top right; transition: opacity 140ms var(--ease-out), transform 140ms var(--ease-out); }
.about[hidden] { display: none; }
@starting-style { .about { opacity: 0; transform: scale(0.97); } }
.about p { margin: 0; } .about p + p { margin-top: 8px; }
.bar { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
.bar > :first-child { display: flex; align-items: center; gap: 8px; margin-right: auto; }
.bar .act, .now .act { flex: none; height: 32px; padding: 0 16px; }
.bar .home { display: inline-flex; align-items: center; gap: 6px; padding: 0 10px; }
.home[aria-pressed="true"] { color: var(--accent); } .home[aria-pressed="true"] svg { fill: currentColor; }
/* Both words in one place: the button keeps its width when they change. */
.shifts { display: flex; align-items: center; gap: 8px; margin: 12px 0 0; cursor: pointer; } .shifts input { flex: none; width: 18px; height: 18px; margin: 0; accent-color: var(--accent); } .shifts small { margin-left: 4px; color: var(--muted); font-size: inherit; }
.two { display: inline-grid; } .two > * { grid-area: 1 / 1; } .two > .off { visibility: hidden; }
.ships { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 6px; margin: 12px 0 0; }
.ships.pair { grid-template-columns: repeat(2, minmax(0, 1fr)); }
.ship { display: flex; align-items: center; gap: 8px; min-width: 0; padding: 4px; border-radius: ${round(6)}; background: var(--raised); cursor: text; }
.ship:focus-within { outline: 2px solid var(--accent); outline-offset: -2px; }
.ship .pic { width: 32px; height: 32px; border-radius: ${round(4)}; transition: opacity 140ms ease; }
.ship span { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.pic { flex: none; width: 20px; height: 20px; border-radius: ${round(3)}; }
.ship input { flex: 1 0 84px; min-width: 0; height: 32px; padding: 0 6px 0 0; border: 0; outline: 0; background: none; color: var(--text); font: ${display('17px')}; text-align: right; }
/* What the fleet does not have steps back, still there to be entered. */
.ship.zero input { color: var(--muted); }
.ship.zero .pic { opacity: 0.4; }
.lack { display: flex; align-items: center; gap: 8px; margin: 10px 0 0; color: var(--warn); } .lack svg { flex: none; }
/* One line for what to do, what is wrong and how far the search is: always there, so nothing moves. */
.now { overflow: clip; overflow-clip-margin: 4px; display: flex; align-items: center; gap: 12px; min-height: 36px; margin: 10px 0 -4px; color: var(--muted); }
.now.bad { color: var(--warn); }
.track { position: relative; flex: 1; height: 20px; margin-right: 20px; visibility: hidden; }
.track::before { content: ''; position: absolute; inset: 9px -20px 0 0; border-top: 2px dotted var(--line-strong); }
.track.on { visibility: visible; }
.track i { position: absolute; inset: 0; color: var(--accent); transition: transform 260ms linear; } .track svg { display: block; transform: rotate(90deg); background: ${themed('zone-fill')}; }
b { font: ${display('16px/20px')}; color: var(--text); } b.pos { color: var(--ok); } b.neg { color: var(--bad); } b.late { font: inherit; color: var(--warn); }
.kpis { margin-bottom: 12px; } .card .kpi { padding: 0 12px 0 0; background: none; } .kpi .note { min-height: 17px; }
.route, .foot, .kpis { transition: opacity 140ms ease; } .stale .route, .stale .kpis, .stale .foot p { opacity: 0.45; }
/* The route: a stop for each wave, and the fleet's own stop where it gets there. */
.stop { position: relative; display: grid; grid-template-columns: 24px 76px 48px 80px minmax(0, 1fr) 64px; align-items: center; gap: 4px 12px; min-height: 40px; }
.stop::before { content: ''; position: absolute; left: 11px; top: calc(50% + 14px); height: calc(100% - 28px); border-left: 2px dotted var(--line-strong); }
.stop:last-child::before { display: none; }
.dot { display: grid; place-items: center; width: 24px; height: 24px; box-sizing: border-box; border: 2px solid var(--line-strong); border-radius: 50%; color: var(--muted); transition: background-color 160ms ease, border-color 160ms ease, color 160ms ease; }
.dot.pos { border-color: var(--ok); background: var(--ok); color: var(--bg); } .dot.neg { border-color: var(--bad); background: var(--bad); color: var(--bg); } .dot.mid { border-color: var(--warn); color: var(--warn); } .dot.gone { border-style: dashed; }
.arrive .dot { border-color: var(--accent); background: var(--accent-soft); color: var(--accent); }
.stop > :last-child { text-align: right; }
.stop.missed, .stop.wait { color: var(--muted); }
.stop > .say { grid-column: 3 / -1; text-align: left; } .arrive > .say { grid-column: 2 / -1; color: var(--text-2); }
/* A plan in shifts: each fleet's own stop, before the first wave it is there for. */
.turn { padding: 6px 0; } .turn[hidden], .arrive[hidden], .foot .act[hidden] { display: none; } .turn .say { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 12px; } .turn p { flex: 1 1 220px; margin: 0; }
.turn .say > div { flex: 1 1 100%; } .turn .say .fleet { flex-wrap: wrap; gap: 4px 12px; } .turn .act { flex: none; height: 32px; padding: 0 14px; }
.foot { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 12px; min-height: 32px; padding-top: 12px; } .foot p { flex: 1 1 240px; margin: 0; }
.foot .act { display: inline-flex; align-items: center; justify-content: center; gap: 8px; height: 32px; padding: 0 16px; } .foot .act:disabled { text-decoration: none; }
/* How much of the fleet is left after the wave. */
.rest { height: 8px; border-radius: ${round(4)}; background: var(--line); overflow: hidden; } .rest i { display: block; height: 100%; border-radius: inherit; background: var(--ok); }
.fleet { display: flex; flex-wrap: wrap; gap: 4px 12px; font-variant-numeric: tabular-nums; } .stop .fleet { flex-wrap: nowrap; gap: 8px; }
.fleet span { display: inline-flex; align-items: center; gap: 4px; }
.try { display: grid; grid-template-columns: 20px minmax(0, 1fr) 92px 72px 116px; align-items: center; gap: 4px 12px; width: 100%; min-height: 48px; margin-top: 6px; padding: 6px 10px; border: 0; border-radius: ${round(6)}; background: var(--raised); color: var(--text-2); font: inherit; text-align: left; cursor: pointer; transition: background-color 120ms ease, opacity 140ms ease; }
.try[aria-pressed="true"] { box-shadow: inset 0 0 0 2px var(--accent); }
.try > svg { color: var(--accent); fill: currentColor; visibility: hidden; } .try.best > svg { visibility: visible; }
.try:disabled { opacity: 0.45; cursor: default; }
.cols[hidden] { display: none; } .cols { min-height: 0; margin-top: 0; padding-bottom: 0; background: none; color: var(--label); font-size: 12px; cursor: default; }
.try > :nth-child(n+3) { text-align: right; }
button.try:active { background: var(--hover); }
@media ${MOUSE} { button.try:not(:disabled):hover { background: var(--hover); } }
@media (prefers-reduced-motion: reduce) { .about, .track i { transition: none; } }
@container (max-width: 640px) {
  .ships { grid-template-columns: repeat(2, minmax(0, 1fr)); } .ship span { display: none; } .ship input { flex-basis: 0; } .bar .act { flex: 1; height: 44px; } .bar > :first-child { width: 100%; white-space: nowrap; } .bar .bpick { flex: 1; } .bar .bpick-btn { width: 100%; min-width: 0; } .bar .home { flex: none; width: 44px; justify-content: center; } .home span { display: none; }
  .stop { grid-template-columns: 24px 68px 48px minmax(0, 1fr) 64px; min-height: 56px; align-content: center; } .stop .fleet { grid-area: 2 / 2 / 3 / -1; } .kpis { grid-template-columns: repeat(2, minmax(0, 1fr)); row-gap: 10px; }
  .foot p { order: 2; flex-basis: 100%; min-height: 34px; } .board > .hint { min-height: 34px; } .foot .act { flex: 1; height: 44px; } .now { display: grid; grid-template-columns: minmax(0, auto) 1fr; } .late[role] { min-height: 36px; align-content: center; } .now .act { grid-column: 1 / -1; height: 44px; margin-bottom: 4px; }
  .try { grid-template-columns: repeat(3, 1fr); position: relative; } .try > :nth-child(2) { grid-column: 1 / -1; padding-right: 28px; } .try > svg { position: absolute; top: 8px; right: 10px; } .cols > :nth-child(-n+2) { display: none; }
}
`;

const clock = (s: number) => `${s >= 3600 ? `${Math.floor(s / 3600)}h ` : ''}${Math.floor((s % 3600) / 60)}m`;
/** The game's fleet page from `cp`, towards the anomaly with these ships: the hold lasts until the anomaly ends, or `hold` hours (fixAnomalyHold). */
export const encounterUrl = (cp: number, coords: string, fleet: Fleet, hold = 0): string => {
  const [g, s, p] = coords.split(':');
  return `/game/index.php?page=ingame&component=fleetdispatch&cp=${cp}&galaxy=${g}&system=${s}&position=${p}&type=${ANOMALY}&mission=${ENCOUNTER}${Object.entries(fleet).map(([id, n]) => (n > 0 ? `&am${id}=${n}` : '')).join('')}&${ENCOUNTER_PARAM}=${hold ? `h${hold}` : 1}`;
};

export const closeWaves = (): void => closeWindow(ID);

export function openWaves(f: WavesFacts, back?: () => void): void {
  const { doc, t, locale } = f;
  const SHIPS = f.use;
  /** Those still to come: the page may have been open for a while. */
  const waves = f.waves.filter((w) => w.at > Date.now());
  const h = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text?: string) => el(doc, tag, cls, text);
  const button = (cls: string, text = '') => { const b = h('button', cls, text); b.type = 'button'; return b; };
  const fmt = (n: number) => formatUnits(n, locale);
  const share = (n: number) => n.toLocaleString(locale, { style: 'percent', maximumFractionDigits: 0 });
  const nameOf = (id: string) => shipName(Number(id), f.ships, t);
  let worker: Worker | null = null;
  const stop = () => { worker?.terminate(); worker = null; };
  const { panel, root, show } = makeWindow(doc, {
    id: ID, css: CSS, title: t('orion.ws.open'), sub: t('orion.ws.sub', { name: f.name, c: f.coords, n: waves.length }), closeWord: t('dash.close'), locale,
    onClose: () => { stop(); back?.(); },
  });
  const me = mySide(f.player, SHIPS);
  const lacking = [f.read.research ? '' : t('orion.ws.noTech'), f.read.lf ? '' : t('orion.ws.noLf')].filter(Boolean).join(' ');

  // ---------- the head: alpha, and what the figures stand on ----------
  const head = panel.querySelector('.head')!;
  const alpha = h('span', 'alpha', 'Alpha');
  alpha.title = t('orion.ws.alpha');
  head.querySelector('h2')!.append(alpha);
  const know = button('close know');
  know.append(icon(doc, 'info', 18));
  know.title = t('orion.ws.about');
  know.setAttribute('aria-label', know.title);
  const about = h('div', 'about');
  about.id = 'about';
  know.setAttribute('aria-controls', about.id);
  const plus = SHIPS.flatMap((id) => (me.units[id]?.weapon ? [`${nameOf(id)} +${share(me.units[id]!.weapon!)}`] : []));
  const when = (at: number | null) => (at ? new Date(at).toLocaleString(locale, { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '—');
  about.append(...[
    t('orion.ws.alpha'), t('orion.ws.systems'), t('orion.ws.note'), t('orion.ws.shiftsNote'),
    t('orion.ws.levels', { w: me.tech[0], s: me.tech[1], a: me.tech[2], at: when(f.read.research) }),
    t('orion.ws.lf', { v: plus.join(', ') || '0', at: when(f.read.lf) }),
  ].map((x) => h('p', '', x)));
  const tell = (on: boolean) => { about.hidden = !on; know.setAttribute('aria-expanded', String(on)); };
  tell(false);
  know.addEventListener('click', () => tell(about.hidden));
  root.addEventListener('pointerdown', (e) => { if (!about.contains(e.target as Node) && !know.contains(e.target as Node)) tell(false); });
  root.addEventListener('keydown', (e) => {
    if ((e as KeyboardEvent).key !== 'Escape' || about.hidden) return;
    e.stopPropagation();
    tell(false);
    know.focus({ preventScroll: true });
  });
  head.lastElementChild!.before(know);
  head.append(about);

  // ---------- the fleet ----------
  // A default planet or moon that is gone leaves the choice to the one the player is on.
  let home = f.home;
  let from = f.bodies.find((b) => b.id === home) ?? f.bodies.find((b) => b.id === f.here) ?? f.bodies[0];
  let fleet: Fleet = {};
  /** The most of each ship the search may use: what the player entered, not what a click on a result put back. */
  let most: Fleet = {};
  /** The figures shown and where that fleet starts: for another fleet or planet they are stale, and say so. */
  let result: FleetResult | null = null;
  let resultFrom = from;
  let tries: FleetResult[] = [];
  let triesFrom = from;
  let tried = 0;
  let late = false;
  let shifts = f.shifts;
  /** The best plan in shifts of the last search (undefined: not looked for), and when its times start from (ms). */
  let plan: FleetResult | null | undefined;
  let planFrom = 0;
  /** The best of a search still going: kept when the player stops it. */
  let soFar: FleetResult[] = [];
  let searching = false;
  let failed = '';
  const inputs = new Map<string, HTMLInputElement>();
  const setFleet = (next: Fleet) => {
    fleet = { ...next };
    for (const [id, input] of inputs) {
      input.value = (fleet[id] ?? 0).toLocaleString(locale);
      input.parentElement?.classList.toggle('zero', !fleet[id]);
    }
  };
  const setup = h('div', 'card');
  const grid = h('div', SHIPS.length === 2 || SHIPS.length === 4 ? 'ships pair' : 'ships');
  for (const id of SHIPS) {
    const label = h('label', 'ship');
    const input = h('input');
    const name = nameOf(id);
    input.inputMode = 'numeric';
    input.setAttribute('aria-label', name);
    input.addEventListener('focus', () => input.select());
    input.addEventListener('change', () => {
      setFleet({ ...fleet, [id]: Math.floor(parseAmount(input.value)) });
      // Only the ship just written: a found fleet shown in the boxes does not narrow the next search.
      most = { ...most, [id]: fleet[id]! };
      changed();
    });
    inputs.set(id, input);
    label.append(shipIcon(doc, Number(id), name, 'pic'), h('span', '', name), input);
    label.title = name;
    grid.append(label);
  }
  // The search is the way in; one fleet of the player's own is the exception, next to the ships it is made of.
  const run = button('act ghost', t('orion.ws.run'));
  const find = button('act');
  const words = [h('span', '', t('orion.ws.find')), h('span', '', t('orion.ws.stop'))] as const;
  const two = h('span', 'two');
  two.append(...words);
  find.append(two);
  const row = h('div', 'bar');
  const pick = h('div', '', t('orion.ws.from'));
  pick.append(bodyPicker(doc, {
    bodies: f.bodies.map((b) => ({ id: b.id, name: b.name, coords: b.coords, moon: b.type === 'moon' })),
    current: from?.id ?? null, moonWord: t('dash.moon'), label: t('orion.ws.from'), align: 'left',
    onPick: (id) => { from = f.bodies.find((b) => b.id === id); load(); },
  }));
  const star = button('act ghost home');
  star.append(icon(doc, 'star', 16), h('span', '', t('orion.ws.home')));
  star.setAttribute('aria-label', t('orion.ws.home'));
  const drawStar = () => {
    const on = !!from && from.id === home;
    star.setAttribute('aria-pressed', String(on));
    star.title = t(on ? 'orion.ws.homeOn' : 'orion.ws.homeOff');
  };
  star.addEventListener('click', () => {
    home = from && from.id !== home ? from.id : null;
    f.setHome(home);
    drawStar();
  });
  pick.append(star);
  row.append(pick, find);
  const line = h('div', 'now');
  const says = h('span', 'late');
  says.setAttribute('role', 'status');
  const track = h('span', 'track');
  const ship = h('i');
  ship.append(icon(doc, 'fleet', 20));
  track.append(ship);
  line.append(says, track, run);
  const turnsBox = h('label', 'shifts');
  const turns = h('input');
  turns.type = 'checkbox';
  turns.checked = shifts;
  turns.addEventListener('change', () => { shifts = turns.checked; f.setShifts(shifts); });
  const what = h('span', '', `${t('orion.ws.shifts')} `);
  what.append(h('small', '', t('orion.ws.shiftsHint')));
  turnsBox.append(turns, what);
  setup.append(row, grid);
  // One wave cannot be divided.
  if (waves.length > 1) setup.append(turnsBox);
  if (lacking) {
    const lack = h('p', 'lack');
    lack.append(icon(doc, 'warn', 16), lacking);
    setup.append(lack);
  }
  setup.append(line);

  const fuelKnown = () => !!from && SHIPS.every((id) => f.ships[id]?.speed || !most[id]);
  const input = (): WaveInput => {
    const now = Date.now();
    return {
      me,
      waves: waves.map((w) => ({ ...waveSide(w.fleet), at: (w.at - now) / 1000 })),
      value: Object.fromEntries(SHIPS.map((id) => [id, msu(unitsValue({ [Number(id)]: 1 }))])),
      flight: fuelKnown() ? { ships: Object.fromEntries(Object.entries(f.ships).map(([id, s]) => [id, { fuel: s.fuel ?? 0, speed: s.speed ?? 1 }])), distance: distance(from!.coords, f.coords, f.universe), fleetSpeed: f.universe.fleetSpeed, end: (f.end - now) / 1000 } : null,
    };
  };
  const sameFleet = (a: Fleet, b: Fleet) => SHIPS.every((id) => (a[id] ?? 0) === (b[id] ?? 0));
  /** The fleets compared: those that beat every wave first, there for the most of them, then by what they cost. */
  const note = (rs: FleetResult[]) => {
    if (triesFrom !== from) { tries = []; tried = 0; }
    triesFrom = from;
    tries = [...rs, ...tries.filter((o) => !rs.some((r) => (r.shifts || o.shifts ? r.shifts && o.shifts : sameFleet(r.fleet, o.fleet))))]
      .sort((a, b) => Number(b.won > 0.99) - Number(a.won > 0.99) || a.missed - b.missed || (a.won > 0.99 ? 0 : b.won - a.won) || a.total - b.total).slice(0, 8);
  };
  const ask = <R>(order: object, on: (r: R) => void) => {
    stop();
    failed = '';
    try {
      const url = URL.createObjectURL(new Blob([workerSource()], { type: 'text/javascript' }));
      worker = new Worker(url);
      URL.revokeObjectURL(url);
      worker.onmessage = (e: MessageEvent<R>) => on(e.data);
      worker.onerror = () => { failed = t('orion.ws.fail'); searching = false; stop(); draw(); };
      worker.postMessage({ input: input(), fleet, ...order });
    } catch {
      failed = t('orion.ws.fail');
      searching = false;
      stop();
    }
    draw();
  };
  const simulate = () => {
    searching = false;
    if (!Object.values(fleet).some(Boolean)) { stop(); failed = t('orion.ws.empty'); draw(); return; }
    ask<FleetResult>({ times: RUNS }, (r) => { stop(); result = r; resultFrom = from; note([r]); draw(); });
  };
  /** The search is over: its best is shown wave by wave, the others are a click away. */
  const found = (best: FleetResult[]) => {
    stop();
    searching = false;
    note(best);
    const first = tries[0];
    if (best.length && first?.won) { setFleet(first.fleet); result = first; resultFrom = from; }
  };
  const search = () => {
    if (searching) { found(soFar); draw(); return; }
    soFar = [];
    if (!Object.values(most).some(Boolean)) { stop(); failed = t('orion.ws.empty'); draw(); return; }
    note([]);
    tries = tries.filter((r) => !r.shifts);
    if (result?.shifts) result = null;
    plan = undefined;
    planFrom = Date.now();
    tried = 0;
    searching = true;
    ask<SearchState>({ find: true, fleet: most, shifts: shifts && waves.length > 1 }, (s) => {
      tried = s.tried;
      soFar = s.best;
      late = !!s.late;
      if (s.done) { plan = s.plan; found(plan?.won ? [...s.best, plan] : s.best); }
      draw();
    });
  };
  run.addEventListener('click', simulate);
  find.addEventListener('click', search);

  /** `few`: on one line, those worth the most, the others counted. */
  const fleetOf = (of: Fleet, few = false) => {
    const box = h('div', 'fleet');
    const ids = SHIPS.filter((id) => (of[id] ?? 0) >= 0.05);
    const worth = (id: string) => of[id]! * msu(unitsValue({ [Number(id)]: 1 }));
    const shown = few && ids.length > 4 ? [...ids].sort((a, b) => worth(b) - worth(a)).slice(0, 3) : ids;
    const count = (id: string) => { const n = of[id]!; return `${few ? '−' : ''}${n < 10 ? n.toLocaleString(locale, { maximumFractionDigits: 1 }) : fmt(Math.round(n))}`; };
    for (const id of ids.filter((x) => shown.includes(x))) {
      const s = h('span');
      s.append(shipIcon(doc, Number(id), nameOf(id), 'pic'), count(id));
      box.append(s);
    }
    if (shown.length < ids.length) box.append(h('span', '', `+${ids.length - shown.length}`));
    if (few) box.title = ids.map((id) => `${nameOf(id)} ${count(id)}`).join('\n');
    return box;
  };
  const tone = (won: number) => (won > 0.99 ? 'pos' : won < 0.5 ? 'neg' : 'mid');

  // ---------- the outcome: every piece is made once, then filled ----------
  const out = h('div', 'card');
  const kpis = h('div', 'kpis');
  const [won, lost, deut, total] = ['won', 'lost', 'deut', 'total'].map((k) => {
    const box = h('div', 'kpi');
    const value = h('span', 'value');
    const sub = h('span', 'note');
    box.append(h('span', 'label', t(`orion.ws.${k}`)), value, sub);
    kpis.append(box);
    return (v: string, n: string) => { value.textContent = v; sub.textContent = n; };
  }) as [Tile, Tile, Tile, Tile];
  const route = h('div', 'route');
  const stops = waves.map((w) => {
    const line = h('div', 'stop wave');
    const dot = h('span', 'dot');
    const name = h('span', '', t('orion.waveN', { n: w.n }));
    /** Its figures, or a few words in their place. */
    const fill = (dotTone: string, mark: IconName, ...rest: Node[]) => {
      dot.className = `dot ${dotTone}`;
      dot.replaceChildren(icon(doc, mark, 14));
      line.replaceChildren(name, dot, ...rest);
      line.prepend(dot);
    };
    return { line, fill, say: (cls: string, words: string) => { line.className = `stop wave ${cls}`; fill(cls === 'missed' ? 'gone' : '', cls === 'missed' ? 'clock' : 'sword', h('span', 'say', words)); } };
  });
  const arrive = h('div', 'stop arrive');
  const arriveDot = h('span', 'dot');
  arriveDot.append(icon(doc, 'fleet', 14));
  const arriveSay = h('span', 'say');
  arrive.append(arriveDot, arriveSay);
  const hour = (at: number) => new Date(at).toLocaleString(locale, { hour: '2-digit', minute: '2-digit', ...(new Date(at).toDateString() === new Date().toDateString() ? {} : { weekday: 'short' }) });
  /** One stop for each fleet a plan may have. */
  const legs = waves.map((_, k) => {
    const line = h('div', 'stop arrive turn');
    const dot = h('span', 'dot');
    dot.append(icon(doc, 'fleet', 14));
    const say = h('div', 'say');
    const words = h('p');
    const ships = h('div');
    const b = button('act ghost', t('orion.ws.go'));
    b.title = t('orion.ws.goHint');
    b.addEventListener('click', () => { const s = result?.shifts?.[k]; if (s) prepare(s.fleet, s); });
    say.append(words, b, ships);
    line.append(dot, say);
    line.hidden = true;
    return { line, b, fill: (s: Shift) => {
      const at = (x: number) => hour(planFrom + x * 1000);
      words.replaceChildren(h('b', '', t('orion.ws.turn', { n: k + 1 })), ` ${s.send ? t('orion.ws.sendAt', { t: at(s.send) }) : t('orion.ws.sendNow')} ${t(s.recall ? 'orion.ws.recallAt' : 'orion.ws.staysFor', { h: s.hold, t: at(s.leave) })}`);
      ships.replaceChildren(fleetOf(s.fleet));
    } };
  });
  route.append(arrive, ...stops.map((s) => s.line), ...legs.map((l) => l.line));
  const foot = h('div', 'foot');
  const hint = h('p', 'hint');
  const go = button('act ghost');
  go.append(icon(doc, 'fleet', 16), t('orion.ws.go'));
  go.title = t('orion.ws.goHint');
  /** Opens the fleet page with these ships, and remembers what was foretold of them. */
  const prepare = (ships: Fleet, s?: Shift) => {
    const r = result;
    if (!r || !resultFrom) return;
    const now = Date.now();
    const met = waves.map((_, i) => !r.waves[i]?.missed && (!s || (i >= s.from && i <= s.to)));
    f.keep({
      asked: now, sent: 0, coords: f.coords, name: f.name, ships, deut: s ? s.deut : r.deut, used: 0, waves: waves.filter((_, i) => met[i]).map((w) => ({ n: w.n, at: w.at })),
      input: { me, waves: waves.filter((_, i) => met[i]).map((w) => waveSide(w.fleet)), value: input().value, flight: null },
    });
    f.go(encounterUrl(resultFrom.id, f.coords, ships, s && s !== r.shifts?.at(-1) ? s.hold : 0));
  };
  go.addEventListener('click', () => { if (result) prepare(result.fleet); });
  foot.append(hint, go);
  out.append(kpis, route, foot);

  const drawOut = () => {
    const r = result;
    const fresh = !!r && resultFrom === from && sameFleet(r.fleet, fleet);
    out.classList.toggle('stale', !!r && !fresh);
    go.disabled = !fresh;
    go.hidden = !!r?.shifts;
    arrive.hidden = !!r?.shifts;
    legs.forEach((l, k) => { l.line.hidden = !r?.shifts?.[k]; l.b.disabled = !fresh; });
    if (!r) {
      for (const put of [won, lost, total]) put('—', '');
      deut('—', fuelKnown() ? '' : t('orion.ws.fuelNone'));
      arriveSay.textContent = t('orion.ws.start');
      stops.forEach((s, i) => s.say('wait', t('orion.ws.in', { t: clock((waves[i]!.at - Date.now()) / 1000) })));
      hint.textContent = '';
      return;
    }
    won(r.missed < waves.length ? share(r.won) : '—', r.missed ? t('orion.ws.missed', { n: r.missed }) : '');
    lost(fmt(r.lost), t('orion.ws.worst', { v: fmt(r.worst) }));
    deut(r.deut ? fmt(r.deut) : '—', r.shifts ? t('orion.ws.trips', { n: r.shifts.length, s: Math.max(...r.shifts.map((x) => r.shifts!.filter((o) => o.send <= x.send && o.home > x.send).length)) }) : r.deut ? t('orion.ws.hold', { h: r.hold }) : t('orion.ws.fuelNone'));
    total(fmt(r.total), 'MSU');
    const slow = SHIPS.filter((id) => r.fleet[id]).sort((a, b) => (f.ships[a]?.speed ?? 0) - (f.ships[b]?.speed ?? 0))[0]!;
    arriveSay.textContent = r.seconds ? t('orion.ws.trip', { t: clock(r.seconds), ship: nameOf(slow) }) : t('orion.ws.start');
    const next = stops[r.waves.findIndex((w) => !w.missed)]?.line ?? null;
    if (arrive.nextElementSibling !== next) route.insertBefore(arrive, next);
    r.shifts?.forEach((s, k) => { legs[k]!.fill(s); route.insertBefore(legs[k]!.line, stops[s.from]!.line); });
    let worth = msu(unitsValue(r.fleet));
    let left = worth;
    r.waves.forEach((w, i) => {
      const s = stops[i];
      if (!s) return;
      const leg = r.shifts?.find((x) => x.from === i);
      if (leg) left = worth = msu(unitsValue(leg.fleet));
      if (w.missed) { s.say('missed', t('orion.ws.before')); return; }
      // The fleet is gone already: nothing left to lose is not «no losses».
      const gone = left < worth * 1e-6;
      left -= w.msu;
      const bar = h('span', 'rest');
      const fill = h('i');
      fill.style.width = `${worth && Math.max(0, (left / worth) * 100)}%`;
      bar.append(fill);
      bar.title = t('orion.ws.left', { v: share(worth && left / worth) });
      const gave = fleetOf(w.lost, true);
      if (!gave.childElementCount) gave.textContent = gone ? '—' : t('orion.ws.none');
      s.line.className = 'stop wave';
      s.fill(tone(w.won), w.won > 0.99 ? 'check' : w.won < 0.5 ? 'close' : 'warn', h('b', tone(w.won), share(w.won)), bar, gave, h('b', '', gone ? '—' : fmt(w.msu)));
    });
    hint.textContent = !fresh ? t('orion.ws.stale') : r.shifts ? t('orion.ws.byHand') : SHIPS.some((id) => (r.fleet[id] ?? 0) > (from?.levels[id] ?? 0)) ? t('orion.ws.short') : '';
  };

  // ---------- the fleets compared: a row for each, kept as long as the fleet is ----------
  const board = h('div', 'card board');
  const boardHint = h('p', 'hint');
  const cols = h('div', 'try cols');
  cols.append(h('span'), h('span'), ...['lost', 'deut', 'total'].map((k) => h('span', '', t(`orion.ws.${k}`))));
  const list = h('div');
  board.append(h('h3', '', t('orion.ws.tried')), boardHint, cols, list);
  const rows = new Map<string, HTMLButtonElement>();
  /** Whether dividing the waves pays, with the figures. */
  const verdict = () => {
    if (plan === undefined) return '';
    const one = tries.find((r) => !r.shifts && r.won > 0.99);
    if (!plan || plan.won < 0.99) return ` ${t('orion.ws.shiftsNone')}`;
    if (!one || one.missed > plan.missed) return ` ${t('orion.ws.shiftsOnly')}`;
    const less = one.total - plan.total;
    return ` ${t(less > 0 ? 'orion.ws.shiftsWin' : 'orion.ws.shiftsLose', { v: fmt(Math.abs(less)) })}`;
  };
  const drawBoard = () => {
    const other = triesFrom !== from;
    boardHint.textContent = other ? t('orion.ws.stale') : tried && !searching ? t(tries.some((r) => r.won) ? 'orion.ws.triedN' : late ? 'orion.ws.tooLate' : 'orion.ws.noWin', { n: tried }) + verdict() : t('orion.ws.boardHint');
    cols.hidden = !tries.length;
    const keys = tries.map((r) => (r.shifts ? 's' : '') + SHIPS.map((id) => r.fleet[id] ?? 0).join());
    for (const [k, b] of rows) if (!keys.includes(k)) { b.remove(); rows.delete(k); }
    tries.forEach((r, i) => {
      let b = rows.get(keys[i]!);
      if (!b) rows.set(keys[i]!, (b = button('try')));
      const ships = fleetOf(r.fleet);
      if (r.shifts) ships.prepend(h('b', '', t('orion.ws.shiftsN', { n: r.shifts.length })));
      if (r.missed) ships.append(h('b', 'late', t('orion.ws.missed', { n: r.missed })));
      if (r.won < 0.99) ships.append(h('b', 'neg', `${t('orion.ws.won')}: ${share(r.won)}`));
      b.replaceChildren(icon(doc, 'star', 16), ships, h('b', '', fmt(r.lost)), h('b', '', r.deut ? fmt(r.deut) : '—'), h('b', '', fmt(r.total)));
      b.classList.toggle('best', !i && tries.length > 1 && r.won > 0.99);
      b.disabled = other;
      // The row has its whole outcome already: shown at once, nothing to compute again.
      b.onclick = () => { stop(); searching = false; failed = ''; setFleet(r.fleet); result = r; resultFrom = from; draw(); };
    });
    // In their order, and the keyboard stays on the row it was on.
    const order = keys.map((k) => rows.get(k)!);
    if (order.some((b, i) => list.children[i] !== b)) {
      const at = root.activeElement;
      list.append(...order);
      if (at instanceof HTMLElement && list.contains(at)) at.focus({ preventScroll: true });
    }
    for (const [i, r] of tries.entries()) order[i]!.setAttribute('aria-pressed', String(!other && sameFleet(r.fleet, fleet) && !!r.shifts === !!result?.shifts));
  };
  const draw = () => {
    words.forEach((w, i) => { w.classList.toggle('off', searching !== !!i); w.setAttribute('aria-hidden', String(searching !== !!i)); });
    line.classList.toggle('bad', !!failed);
    const text = failed || (searching ? t('orion.ws.going', { n: tried }) : t('orion.ws.hint'));
    if (says.textContent !== text) says.textContent = text;
    track.classList.toggle('on', searching);
    ship.style.transform = `translateX(${Math.min(100, tried / 4)}%)`;
    drawOut();
    drawBoard();
  };
  /** Another fleet or planet: what was going no longer matters. */
  const changed = () => { stop(); searching = false; failed = ''; draw(); };
  const load = () => {
    drawStar();
    setFleet(Object.fromEntries(SHIPS.map((id) => [id, from?.levels[id] ?? 0])));
    most = { ...fleet };
    changed();
  };
  panel.append(setup, out, board);
  load();
  show();
}
