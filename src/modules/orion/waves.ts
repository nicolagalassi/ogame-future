/**
 * «Simulate waves»: one fleet against every wave of a mission, and the search for a cheaper one
 * (engines/wave-sim, in a worker so the page never waits).
 *
 * COMPLIANCE (AGENTS.md §1.2): figures only, started by the player's click. Nothing is asked of the network or sent.
 * «Prepare the fleet» opens the game's fleet page with the link of the mission's own «Send fleet» button, plus the
 * ships: one click, one page, and sending stays the player's.
 */
import { bodyPicker } from '../../core/body-picker';
import { el } from '../../core/dom';
import { icon } from '../../core/icons';
import { formatUnits } from '../../core/format';
import { display, round, MOUSE } from '../../core/sheet';
import { closeWindow, makeWindow } from '../../core/window';
import type { OwnBody } from '../../data/account-info';
import { ENCOUNTER_PARAM, type ShipsInfo } from '../../data/fleet-dispatcher';
import { shipIcon, shipName } from '../../data/ship-icons';
import { msu, unitsValue } from '../../engines/expeditions';
import { parseAmount } from '../../engines/fleet';
import { distance, type Universe } from '../../engines/raids';
import { mySide, waveSide, type Attacker, type WaveFleet } from '../../engines/sim-links';
import { workerSource, type Fleet, type FleetResult, type SearchState, type WaveInput } from '../../engines/wave-sim';

const ID = 'fut-orion-waves';
/** The planet or moon the simulation starts from, when the player chose one. */
export const WAVES_HOME_KEY = 'orion.from';
/** The ships that go to battle, in the fleet page's order: no cargo, probe, recycler, colony ship or Deathstar (Nicola, 2026-12-29). */
export const BATTLE_SHIPS = ['204', '205', '206', '207', '215', '211', '213', '218', '219'];
/** Ids of those the player leaves out (Settings, beside the simulator). */
export const WAVES_SKIP_KEY = 'orion.simSkip';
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
.ships { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 2px; margin: 12px 0 0; }
.ships.two { grid-template-columns: repeat(2, minmax(0, 1fr)); }
.ship { display: flex; align-items: center; gap: 8px; min-width: 0; padding: 4px; background: var(--raised); cursor: text; }
.ship:focus-within { outline: 2px solid var(--accent); outline-offset: -2px; }
.ship .pic { width: 32px; height: 32px; }
.ship span { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.pic { flex: none; width: 20px; height: 20px; border-radius: ${round(3)}; }
.ship input { flex: 1 0 84px; min-width: 0; height: 32px; padding: 0 6px 0 0; border: 0; outline: 0; background: none; color: var(--text); font: ${display('17px')}; text-align: right; }
/* What the fleet does not have steps back, still there to be entered. */
.ship.zero input { color: var(--muted); }
.ship.zero .pic { opacity: 0.4; }
.late { margin: 10px 0 0; color: var(--warn); }
.kpis { margin-bottom: 12px; } .card .kpi { padding: 0 12px 0 0; background: none; }
.wave { display: grid; grid-template-columns: 76px 48px 96px minmax(0, 1fr) 72px; align-items: center; gap: 4px 12px; min-height: 40px; padding: 6px 0; border-top: 1px solid var(--line); }
b { font: ${display('16px/20px')}; color: var(--text); } b.pos { color: var(--ok); } b.neg { color: var(--bad); } b.late { margin: 0; font: inherit; color: var(--warn); }
.wave > :last-child { text-align: right; }
.wave.missed { color: var(--muted); } .wave.missed > :nth-child(2) { grid-column: 2 / -1; text-align: left; }
.go { justify-content: space-between; padding-top: 12px; border-top: 1px solid var(--line); } .go > p:first-child { flex: 1 1 240px; margin: 0; white-space: normal; }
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
  .ships { grid-template-columns: repeat(2, minmax(0, 1fr)); } .ship span { display: none; } .ship input { flex-basis: 0; } .bar .act { flex: 1; height: 44px; } .bar > :first-child { width: 100%; white-space: nowrap; } .bpick { flex: 1; min-width: 0; } .bpick-btn { width: 100%; min-width: 0; } .bar .home { flex: none; } .home span { display: none; }
  .wave { grid-template-columns: 76px 48px minmax(0, 1fr) 72px; } .wave .fleet { grid-area: 2 / 1 / 3 / -1; } .kpis { row-gap: 10px; }
  .try { grid-template-columns: repeat(3, 1fr); } .try > :first-child { grid-column: 1 / -1; }
}
`;

const clock = (s: number) => `${s >= 3600 ? `${Math.floor(s / 3600)}h ` : ''}${Math.floor((s % 3600) / 60)}m`;
/** The game's fleet page from `cp`, towards the anomaly with these ships: the hold lasts until the anomaly ends (fixAnomalyHold). */
export const encounterUrl = (cp: number, coords: string, fleet: Fleet): string => {
  const [g, s, p] = coords.split(':');
  return `/game/index.php?page=ingame&component=fleetdispatch&cp=${cp}&galaxy=${g}&system=${s}&position=${p}&type=${ANOMALY}&mission=${ENCOUNTER}${Object.entries(fleet).map(([id, n]) => (n > 0 ? `&am${id}=${n}` : '')).join('')}&${ENCOUNTER_PARAM}=1`;
};

export const closeWaves = (): void => closeWindow(ID);

export function openWaves(f: WavesFacts, back?: () => void): void {
  const { doc, t, locale } = f;
  const SHIPS = f.use;
  /** Those still to come: the page may have been open for a while. */
  const waves = f.waves.filter((w) => w.at > Date.now());
  const h = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text?: string) => el(doc, tag, cls, text);
  const fmt = (n: number) => formatUnits(n, locale);
  const share = (n: number) => n.toLocaleString(locale, { style: 'percent', maximumFractionDigits: 0 });
  let worker: Worker | null = null;
  const stop = () => { worker?.terminate(); worker = null; };
  const { panel, show } = makeWindow(doc, {
    id: ID, css: CSS, title: t('orion.ws.open'), sub: t('orion.ws.sub', { name: f.name, c: f.coords, n: waves.length }), closeWord: t('dash.close'), locale,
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
  const grid = h('div', SHIPS.length === 2 || SHIPS.length === 4 ? 'ships two' : 'ships');
  for (const id of SHIPS) {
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
    label.append(shipIcon(doc, Number(id), name, 'pic'), h('span', '', name), input);
    label.title = name;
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

  const input = (): WaveInput => {
    const now = Date.now();
    const known = from && SHIPS.every((id) => f.ships[id]?.speed || !most[id]);
    return {
      me: mySide(f.player, SHIPS),
      waves: waves.map((w) => ({ ...waveSide(w.fleet), at: (w.at - now) / 1000 })),
      value: Object.fromEntries(SHIPS.map((id) => [id, msu(unitsValue({ [Number(id)]: 1 }))])),
      flight: known ? { ships: Object.fromEntries(Object.entries(f.ships).map(([id, s]) => [id, { fuel: s.fuel ?? 0, speed: s.speed ?? 1 }])), distance: distance(from!.coords, f.coords, f.universe), fleetSpeed: f.universe.fleetSpeed, end: (f.end - now) / 1000 } : null,
    };
  };
  const sameFleet = (a: Fleet, b: Fleet) => SHIPS.every((id) => (a[id] ?? 0) === (b[id] ?? 0));
  /** The fleets compared: those that beat every wave first, there for the most of them, then by what they cost. */
  const note = (rs: FleetResult[]) => {
    tries = [...rs, ...tries.filter((o) => !rs.some((r) => sameFleet(r.fleet, o.fleet)))]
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
    for (const id of SHIPS) {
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
    late.textContent = failed;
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
      tile(t('orion.ws.won'), r.missed < waves.length ? share(r.won) : '—', r.missed ? t('orion.ws.missed', { n: r.missed }) : '');
      tile(t('orion.ws.lost'), fmt(r.lost), t('orion.ws.worst', { v: fmt(r.worst) }));
      tile(t('orion.ws.deut'), r.deut ? fmt(r.deut) : '—', r.deut ? t('orion.ws.hold', { h: r.hold }) : t('orion.ws.fuelNone'));
      tile(t('orion.ws.total'), fmt(r.total), 'MSU');
      out.append(kpis);
      const worth = msu(unitsValue(r.fleet));
      let left = worth;
      r.waves.forEach((w, i) => {
        const name = h('span', '', t('orion.waveN', { n: waves[i]!.n }));
        if (w.missed) {
          const line = h('div', 'wave missed');
          line.append(name, h('span', '', t('orion.ws.before')));
          out.append(line);
          return;
        }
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
        line.append(name, h('b', tone(w.won), share(w.won)), bar, lost, h('b', '', gone ? '—' : fmt(w.msu)));
        out.append(line);
      });
      const slow = SHIPS.filter((id) => r.fleet[id]).sort((a, b) => (f.ships[a]?.speed ?? 0) - (f.ships[b]?.speed ?? 0))[0]!;
      const foot = h('div', 'bar go');
      const go = h('button', 'act ghost', t('orion.ws.go'));
      go.type = 'button';
      go.title = t('orion.ws.goHint');
      go.addEventListener('click', () => f.go(encounterUrl(from!.id, f.coords, r.fleet)));
      const short = SHIPS.some((id) => (r.fleet[id] ?? 0) > (from?.levels[id] ?? 0));
      foot.append(h('p', 'hint', [
        r.seconds ? t('orion.ws.trip', { t: clock(r.seconds), ship: shipName(Number(slow), f.ships, t) }) : '',
        short ? t('orion.ws.short') : '',
      ].filter(Boolean).join(' ')), go);
      out.append(foot);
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
      if (r.missed) ships.append(h('b', 'late', t('orion.ws.missed', { n: r.missed })));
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
    setFleet(Object.fromEntries(SHIPS.map((id) => [id, from?.levels[id] ?? 0])));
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
