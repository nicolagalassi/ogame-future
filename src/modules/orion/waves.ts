/**
 * «Simulate waves»: one fleet against every wave of a mission, and the search for a cheaper one
 * (engines/wave-sim, in a worker so the page never waits).
 *
 * COMPLIANCE (AGENTS.md §1.2): figures only, started by the player's click. Nothing is asked of the network, sent,
 * or filled in on the game's pages.
 */
import { bodyPicker } from '../../core/body-picker';
import { el } from '../../core/dom';
import { icon } from '../../core/icons';
import { formatUnits } from '../../core/format';
import { display, round, MOUSE } from '../../core/sheet';
import { closeWindow, makeWindow } from '../../core/window';
import type { OwnBody } from '../../data/account-info';
import type { ShipsInfo } from '../../data/fleet-dispatcher';
import { FLEET_PAGE_SHIPS } from '../../data/fleet-page';
import { shipIcon, shipName } from '../../data/ship-icons';
import { msu, unitsValue } from '../../engines/expeditions';
import { parseAmount } from '../../engines/fleet';
import { distance, flightSeconds, type Universe } from '../../engines/raids';
import { mySide, waveSide, type Attacker, type WaveFleet } from '../../engines/sim-links';
import { workerSource, type Fleet, type FleetResult, type SearchState, type WaveInput } from '../../engines/wave-sim';

const ID = 'fut-orion-waves';
/** The planet or moon the simulation starts from, when the player chose one. */
export const WAVES_HOME_KEY = 'orion.from';
/** Hours of hold the game offers. */
const HOLDS = [1, 2, 4, 8, 16, 32];
const RUNS = 40;

export interface WavesFacts {
  doc: Document;
  t: (key: string, vars?: Record<string, string | number>) => string;
  locale: string;
  name: string;
  coords: string;
  waves: WaveFleet[];
  /** Number of the first of them. */
  first: number;
  /** Seconds to the next wave, and to the end of the anomaly. */
  next: number;
  end: number;
  player: Attacker | null;
  bodies: OwnBody[];
  here: number | null;
  /** Where the player always starts from; null: the planet they are on. */
  home: number | null;
  setHome: (id: number | null) => void;
  ships: ShipsInfo;
  universe: Universe;
}

const CSS = `
:host { --panel-w: 760px; }
/* Room for the open planet list before the first figures: a shorter window would scroll its own head away. */
.panel { min-height: min(440px, 100vh - 80px); }
.bar { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
.bar > :first-child { display: flex; align-items: center; gap: 8px; margin-right: auto; }
.bar .act { height: 32px; padding: 0 16px; }
.bar .home { display: inline-flex; align-items: center; gap: 6px; padding: 0 10px; }
.home[aria-pressed="true"] { color: var(--accent); } .home[aria-pressed="true"] svg { fill: currentColor; }
.ships { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 2px; margin: 12px 0 0; }
.ship { display: flex; align-items: center; gap: 8px; min-width: 0; padding: 4px; background: var(--raised); cursor: text; }
.ship:focus-within { outline: 2px solid var(--accent); outline-offset: -2px; }
.ship .pic { width: 32px; height: 32px; }
.pic { flex: none; width: 20px; height: 20px; border-radius: ${round(3)}; }
.ship input { flex: 1; min-width: 0; height: 32px; padding: 0 6px 0 0; border: 0; outline: 0; background: none; color: var(--text); font: ${display('17px')}; text-align: right; }
/* What the fleet does not have steps back, still there to be entered. */
.ship.zero input { color: var(--muted); }
.ship.zero .pic { opacity: 0.4; }
.late { margin: 10px 0 0; color: var(--warn); }
.kpis { margin-bottom: 12px; } .card .kpi { padding: 0 12px 0 0; background: none; }
.wave { display: grid; grid-template-columns: 76px 48px 96px minmax(0, 1fr) 72px; align-items: center; gap: 4px 12px; min-height: 40px; padding: 6px 0; border-top: 1px solid var(--line); }
b { font: ${display('16px/20px')}; color: var(--text); } b.pos { color: var(--ok); } b.neg { color: var(--bad); }
.wave > :last-child { text-align: right; }
/* How much of the fleet is left after the wave. */
.rest { height: 6px; background: var(--line); } .rest i { display: block; height: 100%; background: var(--ok); }
.fleet { display: flex; flex-wrap: wrap; gap: 4px 12px; font-variant-numeric: tabular-nums; }
.fleet span { display: inline-flex; align-items: center; gap: 4px; }
.try { display: grid; grid-template-columns: minmax(0, 1fr) 92px 72px 116px; align-items: center; gap: 4px 12px; width: 100%; min-height: 48px; margin-top: 2px; padding: 6px 10px; border: 0; background: var(--raised); color: inherit; font: inherit; text-align: left; cursor: pointer; }
.try[aria-pressed="true"] { box-shadow: inset 0 0 0 1px var(--accent); }
.cols { min-height: 0; padding-bottom: 0; background: none; color: var(--label); font-size: 12px; cursor: default; }
.try > :not(:first-child) { text-align: right; }
button.try:active { background: var(--hover); }
@media ${MOUSE} { button.try:hover { background: var(--hover); } }
@container (max-width: 640px) {
  .ships { grid-template-columns: repeat(3, minmax(0, 1fr)); } .bar .act { flex: 1; height: 44px; } .bar > :first-child { width: 100%; white-space: nowrap; } .bpick { flex: 1; min-width: 0; } .bpick-btn { width: 100%; min-width: 0; } .bar .home { flex: none; } .home span { display: none; }
  .wave { grid-template-columns: 76px 48px minmax(0, 1fr) 72px; } .wave .fleet { grid-area: 2 / 1 / 3 / -1; } .kpis { row-gap: 10px; }
  .try { grid-template-columns: repeat(3, 1fr); } .try > :first-child { grid-column: 1 / -1; }
}
`;

export const closeWaves = (): void => closeWindow(ID);

export function openWaves(f: WavesFacts, back?: () => void): void {
  const { doc, t, locale } = f;
  const h = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text?: string) => el(doc, tag, cls, text);
  const fmt = (n: number) => formatUnits(n, locale);
  const share = (n: number) => n.toLocaleString(locale, { style: 'percent', maximumFractionDigits: 0 });
  let worker: Worker | null = null;
  const stop = () => { worker?.terminate(); worker = null; };
  const { panel, show } = makeWindow(doc, {
    id: ID, css: CSS, title: t('orion.ws.open'), sub: t('orion.ws.sub', { name: f.name, c: f.coords, n: f.waves.length }), closeWord: t('dash.close'), locale,
    onClose: () => { stop(); back?.(); },
  });

  // ---------- the fleet ----------
  // A default planet or moon that is gone leaves the choice to the one the player is on.
  let home = f.home;
  let from = f.bodies.find((b) => b.id === home) ?? f.bodies.find((b) => b.id === f.here) ?? f.bodies[0];
  let fleet: Fleet = {};
  /** The most of each ship the search may use: what the player entered, not what a click on a result put back. */
  let most: Fleet = {};
  let result: FleetResult | null = null;
  let tries: FleetResult[] = [];
  let tried = 0;
  /** The best of a search still going: kept when the player stops it. */
  let soFar: FleetResult[] = [];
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
  const grid = h('div', 'ships');
  for (const id of FLEET_PAGE_SHIPS) {
    const label = h('label', 'ship');
    const input = h('input');
    const name = shipName(Number(id), f.ships, t);
    input.inputMode = 'numeric';
    input.setAttribute('aria-label', name);
    input.addEventListener('focus', () => input.select());
    input.addEventListener('change', () => {
      setFleet({ ...fleet, [id]: Math.floor(parseAmount(input.value)) });
      most = { ...fleet };
      changed();
    });
    inputs.set(id, input);
    label.append(shipIcon(doc, Number(id), name, 'pic'), input);
    grid.append(label);
  }
  const late = h('p', 'late');
  const run = h('button', 'act', t('orion.ws.run'));
  const find = h('button', 'act ghost', t('orion.ws.find'));
  run.type = find.type = 'button';
  const row = h('div', 'bar');
  const pick = h('div', '', t('orion.ws.from'));
  pick.append(bodyPicker(doc, {
    bodies: f.bodies.map((b) => ({ id: b.id, name: b.name, coords: b.coords, moon: b.type === 'moon' })),
    current: from?.id ?? null, moonWord: t('dash.moon'), label: t('orion.ws.from'), align: 'left',
    onPick: (id) => { from = f.bodies.find((b) => b.id === id); load(); },
  }));
  const star = h('button', 'act ghost home');
  star.type = 'button';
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
  row.append(pick, find, run);
  setup.append(row, grid, late);
  const out = h('div', 'card');
  const board = h('div', 'card');

  const flight = (of: Fleet): { seconds: number; hold: number; distance: number } | null => {
    const speeds = Object.keys(of).filter((id) => of[id]).map((id) => f.ships[id]?.speed ?? 0);
    if (!from || !speeds.length || !speeds.every(Boolean)) return null;
    const far = distance(from.coords, f.coords, f.universe);
    const seconds = flightSeconds(far, Math.min(...speeds), f.universe);
    return { seconds, distance: far, hold: HOLDS.find((x) => x * 3600 >= f.end - seconds) ?? HOLDS.at(-1)! };
  };
  const input = (): WaveInput => {
    const trip = flight(fleet);
    const known = Object.keys(most).filter((id) => most[id]).every((id) => f.ships[id]?.fuel);
    return {
      me: mySide(f.player, FLEET_PAGE_SHIPS),
      waves: f.waves.map(waveSide),
      value: Object.fromEntries(FLEET_PAGE_SHIPS.map((id) => [id, msu(unitsValue({ [Number(id)]: 1 }))])),
      flight: trip && known ? { ships: Object.fromEntries(Object.entries(f.ships).map(([id, s]) => [id, { fuel: s.fuel ?? 0, speed: s.speed ?? 1 }])), distance: trip.distance, fleetSpeed: f.universe.fleetSpeed, hold: trip.hold } : null,
    };
  };
  const sameFleet = (a: Fleet, b: Fleet) => FLEET_PAGE_SHIPS.every((id) => (a[id] ?? 0) === (b[id] ?? 0));
  /** The fleets compared: those that beat every wave first, then by what they cost. */
  const note = (rs: FleetResult[]) => {
    tries = [...rs, ...tries.filter((o) => !rs.some((r) => sameFleet(r.fleet, o.fleet)))]
      .sort((a, b) => Number(b.won > 0.99) - Number(a.won > 0.99) || (a.won > 0.99 ? 0 : b.won - a.won) || a.total - b.total).slice(0, 8);
  };
  const ask = <R>(order: object, on: (r: R) => void) => {
    stop();
    failed = '';
    try {
      const url = URL.createObjectURL(new Blob([workerSource()], { type: 'text/javascript' }));
      worker = new Worker(url);
      URL.revokeObjectURL(url);
      worker.onmessage = (e: MessageEvent<R>) => on(e.data);
      worker.onerror = () => { failed = t('orion.ws.fail'); stop(); draw(); };
      worker.postMessage({ input: input(), fleet, ...order });
    } catch {
      failed = t('orion.ws.fail');
      stop();
    }
    draw();
  };
  const simulate = () => {
    if (!Object.values(fleet).some(Boolean)) { failed = t('orion.ws.empty'); draw(); return; }
    ask<FleetResult>({ times: RUNS }, (r) => { stop(); result = r; note([r]); draw(); });
  };
  const search = () => {
    if (worker) { stop(); note(soFar); draw(); return; }
    soFar = [];
    if (!Object.values(most).some(Boolean)) { failed = t('orion.ws.empty'); draw(); return; }
    ask<SearchState>({ find: true, fleet: most }, (s) => {
      tried = s.tried;
      soFar = s.best;
      if (s.done) { stop(); note(s.best); }
      draw();
    });
  };
  run.addEventListener('click', simulate);
  find.addEventListener('click', search);

  const fleetOf = (of: Fleet, minus = false) => {
    const box = h('div', 'fleet');
    for (const id of FLEET_PAGE_SHIPS) {
      const n = of[id] ?? 0;
      if (n < 0.05) continue;
      const s = h('span');
      s.append(shipIcon(doc, Number(id), shipName(Number(id), f.ships, t), 'pic'), `${minus ? '−' : ''}${n < 10 ? n.toLocaleString(locale, { maximumFractionDigits: 1 }) : fmt(Math.round(n))}`);
      box.append(s);
    }
    return box;
  };
  const tone = (won: number) => (won > 0.99 ? 'pos' : won < 0.5 ? 'neg' : '');
  const draw = () => {
    find.textContent = t(worker ? 'orion.ws.stop' : 'orion.ws.find');
    const trip = flight(fleet);
    late.textContent = failed || (trip && f.next && trip.seconds > f.next ? t('orion.ws.late', { t: `${Math.floor(trip.seconds / 3600)}h ${Math.floor((trip.seconds % 3600) / 60)}m` }) : '');
    late.hidden = !late.textContent;
    out.hidden = !result;
    out.replaceChildren();
    if (result) {
      const r = result;
      const kpis = h('div', 'kpis');
      const tile = (label: string, value: string, sub: string) => {
        const k = h('div', 'kpi');
        k.append(h('span', 'label', label), h('span', 'value', value), h('span', 'note', sub));
        kpis.append(k);
      };
      tile(t('orion.ws.won'), share(r.won), '');
      tile(t('orion.ws.lost'), fmt(r.lost), t('orion.ws.worst', { v: fmt(r.worst) }));
      tile(t('orion.ws.deut'), r.deut ? fmt(r.deut) : '—', r.deut && trip ? t('orion.ws.hold', { h: trip.hold }) : t('orion.ws.fuelNone'));
      tile(t('orion.ws.total'), fmt(r.total), 'MSU');
      out.append(kpis);
      const worth = msu(unitsValue(r.fleet));
      let left = worth;
      r.waves.forEach((w, i) => {
        // The fleet is gone already: nothing left to lose is not «no losses».
        const gone = left < worth * 1e-6;
        left -= w.msu;
        const line = h('div', 'wave');
        const bar = h('span', 'rest');
        const fill = h('i');
        fill.style.width = `${worth && Math.max(0, (left / worth) * 100)}%`;
        bar.append(fill);
        bar.title = t('orion.ws.left', { v: share(worth && left / worth) });
        const lost = fleetOf(w.lost, true);
        if (!lost.childElementCount) lost.textContent = gone ? '—' : t('orion.ws.none');
        line.append(h('span', '', t('orion.waveN', { n: f.first + i })), h('b', tone(w.won), share(w.won)), bar, lost, h('b', '', gone ? '—' : fmt(w.msu)));
        out.append(line);
      });
    }
    board.hidden = !tries.length && !worker && !tried;
    board.replaceChildren(h('h3', '', t('orion.ws.tried')));
    if (tried) board.append(h('p', 'hint', t(soFar.length ? 'orion.ws.triedN' : 'orion.ws.noWin', { n: tried })));
    const rows = worker && soFar.length ? soFar : tries;
    const cols = h('div', 'try cols');
    cols.append(h('span'), ...['lost', 'deut', 'total'].map((k) => h('span', '', t(`orion.ws.${k}`))));
    if (rows.length) board.append(cols);
    for (const r of rows) {
      const b = h('button', 'try');
      b.type = 'button';
      b.setAttribute('aria-pressed', String(sameFleet(r.fleet, fleet)));
      const ships = fleetOf(r.fleet);
      if (r.won < 0.99) ships.append(h('b', 'neg', `${t('orion.ws.won')}: ${share(r.won)}`));
      b.append(ships, h('b', '', fmt(r.lost)), h('b', '', r.deut ? fmt(r.deut) : '—'), h('b', '', fmt(r.total)));
      b.addEventListener('click', () => { setFleet(r.fleet); simulate(); });
      board.append(b);
    }
    board.append(h('p', 'hint', t('orion.ws.note')));
  };
  /** Another fleet or planet: the figures shown are no longer its own. */
  const changed = () => { stop(); result = null; draw(); };
  const load = () => {
    drawStar();
    setFleet(Object.fromEntries(FLEET_PAGE_SHIPS.map((id) => [id, from?.levels[id] ?? 0])));
    most = { ...fleet };
    // From elsewhere the trip costs something else: the comparison starts again.
    tries = [];
    tried = 0;
    changed();
  };
  panel.append(setup, out, board);
  load();
  show();
}
