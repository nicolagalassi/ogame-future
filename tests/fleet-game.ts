/**
 * A stand-in for the game's fleet page, for the tests: the same steps as its own form (read on the test server,
 * 2026-12-24), written from scratch and only as far as Future touches it. What matters here:
 * - every change of a ship's number empties the hold, also when a field is only left;
 * - the page starts one check of the target by itself; its answer writes the target again when the coordinates are
 *   those in the fields, and takes the mission away when page 2 is open and the mission is not offered;
 * - a failed check never ends.
 */
import type { FleetDispatcher } from '../src/data/fleet-dispatcher';

export interface GameBody { planetId: number; moonId: number | null; name: string; coords: string }
export interface World {
  bodies: GameBody[];
  body: number;
  ships: Record<number, number>;
  res: [number, number, number];
  slots: [number, number, number, number];
}
type Target = { galaxy: number; system: number; position: number; type: number };
export interface Sent { ships: Record<number, number>; target: Target; mission: number; speed: number; cargo: [number, number, number]; fuel: number; hours: number }

export const HOLD: Record<number, number> = { 202: 7_000, 203: 35_000, 204: 70, 207: 2_100, 209: 28_000, 210: 0, 219: 14_000 };
const FUEL: Record<number, number> = { 202: 20, 203: 50, 204: 20, 207: 500, 209: 300, 210: 1, 219: 300 };

export function drawGame(doc: Document, w: World): void {
  const here = w.bodies.find((b) => b.planetId === w.body || b.moonId === w.body)!;
  doc.head.innerHTML = `<meta name="ogame-planet-coordinates" content="${here.coords}"><meta name="ogame-universe-speed" content="1">`;
  const slots = Object.keys(HOLD).map((id) => `<li data-technology="${id}" aria-label="${id}"><span class="icon"></span><span class="amount" data-value="${w.ships[Number(id)] ?? 0}"></span><input></li>`);
  doc.body.innerHTML = `<div id="planetList">${w.bodies.map((b) => `<div id="planet-${b.planetId}"><a class="planetlink" href="?cp=${b.planetId}"></a>${b.moonId ? `<a class="moonlink" href="?cp=${b.moonId}"></a>` : ''}</div>`).join('')}</div>
    <div id="fleetdispatchcomponent"><div id="fleet1"><ul id="technologies">${slots.join('')}</ul><div id="allornone"><a id="sendall"></a><a id="resetall"></a><a id="continueToFleet2"></a></div></div>
    <div id="fleet2"><input id="galaxy"><input id="system"><input id="position"><div id="speedPercentage"></div><a id="allresources"></a>
      <input id="metal"><input id="crystal"><input id="deuterium"><select id="holdingtime">${[0, 1, 2, 4, 8, 16, 32].map((n) => `<option value="${n}"${n === 1 ? ' selected' : ''}>${n}</option>`).join('')}</select>
      <div id="buttonz"></div><a id="backToFleet1"></a><a id="sendFleet"></a></div></div>`;
}

/** The form and its two requests, answered when the test says so. */
export function startGame(doc: Document, w: World) {
  const here = w.bodies.find((b) => b.planetId === w.body || b.moonId === w.body)!;
  const [g, s, p] = here.coords.split(':').map(Number) as [number, number, number];
  const own: Target = { galaxy: g, system: s, position: p, type: here.moonId === w.body ? 3 : 1 };
  const field = (id: string) => doc.querySelector<HTMLInputElement>(`#fleet2 #${id}`)!;
  const pending: { kind: 'check' | 'send'; target: Target; answer: (ok: boolean) => void }[] = [];
  const sent: Sent[] = [];
  const left: string[] = [];
  let offered = new Set<number>();
  /** The missions the game offers from here to there. */
  const missionsTo = (t: Target): Set<number> => {
    const self = t.galaxy === g && t.system === s && t.position === p && t.type === own.type;
    if (self) return new Set();
    if (t.position === 16) return new Set([15, 16]);
    if (t.type === 2) return new Set([8]);
    const mine = w.bodies.some((b) => b.coords === `${t.galaxy}:${t.system}:${t.position}` && (t.type === 1 || b.moonId));
    return mine ? new Set([3, 4, 5]) : new Set([1, 3, 5, 6, 7]);
  };
  const win = doc.defaultView as unknown as { $?: unknown };
  const $ = {
    post(url: string, params: unknown, cb: (r: string) => void) {
      if (url === 'send') {
        const f = fd;
        const fleet: Sent = { ships: Object.fromEntries(f.shipsToSend.map((x) => [x.id, x.number])), target: { ...f.targetPlanet }, mission: f.mission, speed: f.speedPercent * 10, cargo: [f.cargoMetal, f.cargoCrystal, f.cargoDeuterium], fuel: f.getConsumption(), hours: f.mission === 15 ? f.expeditionTime : f.mission === 5 ? (f.holdingTime ?? 0) : 0 };
        pending.push({ kind: 'send', target: fleet.target, answer: (ok) => {
          if (ok) sent.push(fleet);
          cb(JSON.stringify(ok ? { success: true, redirectUrl: 'overview' } : { success: false, errors: [] }));
        } });
      } else {
        const target = { ...fd.targetPlanet };
        pending.push({ kind: 'check', target, answer: (ok) => ok && cb(JSON.stringify(target)) });
      }
      void params;
    },
  };
  win.$ = $;
  const fd = {
    currentPage: 'fleet1', currentPlanet: { ...own }, targetPlanet: { ...own }, shipsToSend: [] as { id: number; number: number }[],
    shipsOnPlanet: Object.keys(HOLD).map((id) => ({ id: Number(id), number: w.ships[Number(id)] ?? 0 })),
    mission: 0, speedPercent: 10, expeditionTime: 0, holdingTime: 0, useHalfSteps: false, cargoMetal: 0, cargoCrystal: 0, cargoDeuterium: 0,
    metalOnPlanet: w.res[0], crystalOnPlanet: w.res[1], deuteriumOnPlanet: w.res[2],
    fleetCount: w.slots[0], maxFleetCount: w.slots[1], expeditionCount: w.slots[2], maxExpeditionCount: w.slots[3],
    fleetHelper: { shipsData: Object.fromEntries(Object.entries(HOLD).map(([id, n]) => [id, { cargoCapacity: n, name: id }])) },
    apiDataJson: { characterClassId: 1, bonuses: {} }, orderNames: { 3: 'T', 16: 'V' }, sendFleetUrl: 'send', fetchTargetPlayerDataTimeout: null as unknown,
    resetShips() { fd.shipsToSend = []; },
    resetCargo() { fd.cargoMetal = fd.cargoCrystal = fd.cargoDeuterium = 0; },
    selectShip(id: number, n: number) {
      const have = Math.min(n, w.ships[id] ?? 0);
      const at = fd.shipsToSend.find((x) => x.id === id);
      if (have <= 0) fd.shipsToSend = fd.shipsToSend.filter((x) => x.id !== id);
      else if (at) at.number = have;
      else fd.shipsToSend.push({ id, number: have });
      fd.resetCargo();
    },
    getCargoCapacity: () => fd.shipsToSend.reduce((a, x) => a + x.number * HOLD[x.id]!, 0),
    getConsumption() {
      const t = fd.targetPlanet;
      const far = t.galaxy !== g ? 20_000 * Math.abs(t.galaxy - g) : t.system !== s ? 2_700 + 95 * Math.abs(t.system - s) : t.position !== p ? 1_000 + 5 * Math.abs(t.position - p) : 5;
      return Math.round(fd.shipsToSend.reduce((a, x) => a + (x.number * FUEL[x.id]! * far) / 35_000, 0) * (fd.speedPercent / 10 + 1) ** 2) + (fd.shipsToSend.length ? 1 : 0);
    },
    isCargoAllowed: () => fd.mission !== 6,
    setTargetPlanet(t: Target) { fd.targetPlanet = { ...t }; },
    refreshConsumption() {},
    refresh() {
      if (fd.currentPage === 'fleet1') for (const li of Array.from(doc.querySelectorAll<HTMLElement>('#technologies li'))) li.querySelector<HTMLInputElement>('input')!.value = String(fd.shipsToSend.find((x) => x.id === Number(li.dataset.technology))?.number ?? '');
      else fd.refreshFleet2();
    },
    refreshFleet2() {
      for (const k of ['galaxy', 'system', 'position'] as const) field(k).value = String(fd.targetPlanet[k]);
      if (fd.mission === 5) fd.holdingTime = Number(doc.querySelector<HTMLSelectElement>('#holdingtime')!.value);
      fd.refreshConsumption();
    },
    focusSubmitFleet1() {},
    check() {
      fd.fetchTargetPlayerDataTimeout = true;
      $.post('check', {}, (r) => {
        const t = JSON.parse(r) as Target;
        if (Number(field('galaxy').value) === t.galaxy && Number(field('system').value) === t.system && Number(field('position').value) === t.position) {
          offered = missionsTo(t);
          fd.setTargetPlanet(t);
        }
        if (fd.currentPage === 'fleet2' && !offered.has(fd.mission)) fd.mission = 0;
        fd.refreshFleet2();
        fd.fetchTargetPlayerDataTimeout = null;
      });
    },
    submitFleet2() { (win.$ as typeof $).post('send', {}, () => left.push('game')); },
  };
  (win as unknown as { fleetDispatcher: unknown }).fleetDispatcher = fd;
  const on = (id: string, type: string, f: () => void) => doc.getElementById(id)!.addEventListener(type, f);
  for (const li of Array.from(doc.querySelectorAll<HTMLElement>('#technologies li'))) {
    const input = li.querySelector('input')!;
    const pick = () => fd.selectShip(Number(li.dataset.technology), Number(input.value.replace(/\D/g, '')) || 0);
    input.addEventListener('keyup', pick);
    input.addEventListener('focusout', () => { pick(); fd.refresh(); });
  }
  on('sendall', 'click', () => { for (const x of fd.shipsOnPlanet) fd.selectShip(x.id, x.number); fd.refresh(); });
  on('resetall', 'click', () => { fd.resetShips(); fd.refresh(); });
  on('continueToFleet2', 'click', () => {
    if (!fd.shipsToSend.length || fd.fleetCount >= fd.maxFleetCount) return;
    fd.currentPage = 'fleet2';
    fd.check();
    fd.refresh();
  });
  on('backToFleet1', 'click', () => { fd.currentPage = 'fleet1'; fd.refresh(); });
  on('allresources', 'click', () => {
    fd.resetCargo();
    let room = fd.getCargoCapacity();
    const take = (n: number) => { const v = Math.max(0, Math.min(room, Math.floor(n))); room -= v; return v; };
    fd.cargoDeuterium = take(fd.deuteriumOnPlanet - fd.getConsumption());
    fd.cargoCrystal = take(fd.crystalOnPlanet);
    fd.cargoMetal = take(fd.metalOnPlanet);
    fd.refresh();
  });
  on('sendFleet', 'click', () => {
    if (fd.currentPage !== 'fleet2' || !offered.has(fd.mission) || fd.fetchTargetPlayerDataTimeout || pending.some((x) => x.kind === 'send')) return;
    // The server refuses what is not there.
    if (fd.cargoDeuterium + fd.getConsumption() > fd.deuteriumOnPlanet || fd.cargoMetal + fd.cargoCrystal + fd.cargoDeuterium > fd.getCargoCapacity()) return;
    fd.submitFleet2();
  });
  for (const k of ['galaxy', 'system', 'position'] as const) field(k).value = String(own[k]);
  fd.check();
  return { fd: fd as typeof fd & FleetDispatcher, pending, sent, left, setSpeed(v: number) { fd.speedPercent = v; fd.refresh(); } };
}
