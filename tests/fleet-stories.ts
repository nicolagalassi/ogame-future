/**
 * Random stories on the fleet page: reserves, settings, buttons, fields, late or lost answers, double clicks, a
 * second tab. Whatever the player did, what leaves is what was shown and the reserves stay home. One seed = one
 * story, so a broken one can be told again (tests/fleet-stories.test.ts).
 */
import { JSDOM } from 'jsdom';
import { vi } from 'vitest';
import { MemoryStore, Store } from '../src/core/storage';
import { DEFAULT_SETTINGS, reserveFor, activeProfile, profileFor, SETTINGS_KEY, PROFILES_KEY, type FleetSettings, type ReserveUse } from '../src/engines/fleet';
import { renderFleetTools } from '../src/modules/fleet';
import { drawGame, HOLD, startGame, type World } from './fleet-game';

export const rng = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let x = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
  return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
};
const num = (v: unknown) => Number(String(v ?? '').replace(/\D/g, '')) || 0;

export interface Fault { rule: string; detail: string }

export async function story(seed: number): Promise<{ faults: Fault[]; sent: number; steps: string[] }> {
  const r = rng(seed);
  const pick = <T>(xs: readonly T[]): T => xs[Math.floor(r() * xs.length)]!;
  const chance = (p: number) => r() < p;
  const faults: Fault[] = [];
  const steps: string[] = [];
  const bodies = Array.from({ length: 2 + Math.floor(r() * 3) }, (_, i) => ({ planetId: 10 + i, moonId: chance(0.7) ? 100 + i : null, name: `B${i}`, coords: `${1 + (i % 2)}:${50 + i * 7}:${4 + i}` }));
  const ids = bodies.flatMap((b) => (b.moonId ? [b.planetId, b.moonId] : [b.planetId]));
  const body = pick(ids);
  const amount = () => pick([0, 1, 999, 50_000, 3_000_000, 110_925_000, 2_000_000_000]);
  const w: World = { bodies, body, ships: Object.fromEntries(Object.keys(HOLD).map((id) => [id, pick([0, 0, 1, 40, 900, 60_000])])), res: [amount(), amount(), amount() + 5_000], slots: [0, pick([1, 5, 30]), 0, pick([1, 6])] };
  const kv = new MemoryStore();
  const store = new Store(kv, 's');
  const bool = () => chance(0.3);
  const settings: Partial<FleetSettings> = {
    mainShip: pick([203, 202, 219, 209]), secondShip: pick([202, 203, 0, 210]), transportSpeed: pick([100, 100, 50, 10]), favTransport: pick([...ids, null, 999]), favDeploy: pick([...ids, null]),
    expeditionShip: pick([203, 202, 219]), expeditionValue: pick(['', '50%', '2000000', '0', 'x']), expeditionExtras: bool(), expeditionBig: pick([0, -1, 207]), repeat: chance(0.6), expeditionStay: bool(), expeditionSpread: pick([0, 0, 5]), expeditionSplit: bool(),
    shipsOn: !bool(), resourcesOn: !bool(), collectIgnoreShips: bool(), collectDeployIgnoreShips: bool(), sendIgnoreShips: bool(), sendIgnoreResources: bool(), planIgnoreShips: bool(), planIgnoreResources: bool(), lastIgnoreShips: bool(), gameIgnoreShips: bool(), gameIgnoreResources: bool(),
    collectDeployRes: !bool(), defaultMission: pick([0, 3, 4] as const), skipBodies: chance(0.3) ? [pick(ids)] : [], skipIn: ['expedition', 'collect'],
  };
  store.set(SETTINGS_KEY, { ...DEFAULT_SETTINGS, ...settings });
  const keepShips = () => (chance(0.5) ? {} : { [pick(Object.keys(HOLD))]: pick([1, 30, 70_000]), 203: pick([0, 20, 500]) });
  const keepRes = () => ({ metal: pick([0, 0, 40_000]), crystal: pick([0, 999]), deuterium: pick([0, 0, 2_000, 1_000_000]) });
  const save = chance(0.7) ? { galaxy: null, system: null, systemDelta: pick([0, 1, 40]), position: 16, type: 1 as const, mission: pick([16, 15]), speed: pick([10, 50, 100]) } : null;
  store.set(PROFILES_KEY, Object.fromEntries(ids.map((id) => [id, { reserve: { ships: keepShips(), resources: keepRes() }, saveReserve: { ships: keepShips(), resources: keepRes() }, save }])));
  if (chance(0.4)) store.set('plan.delivery', { target: pick(ids), need: { metal: 500_000, crystal: 0, deuterium: 9_000 } });
  if (chance(0.4)) store.set('fleet.last', { ships: { 203: 30, 204: 5 }, target: { galaxy: 1, system: 57, position: 5, type: 1 }, mission: pick([3, 5, 4]), speed: 70, hours: 8 });

  // One page: its own window and clock.
  let clock = 0;
  const timers: { id: number; at: number; f: () => void }[] = [];
  let timer = 0;
  const later = (f: () => void, ms = 0) => {
    timers.push({ id: ++timer, at: clock + (Number(ms) || 0), f });
    return timer;
  };
  const forget = (id: number) => {
    const i = timers.findIndex((x) => x.id === id);
    if (i >= 0) timers.splice(i, 1);
  };
  const now = vi.spyOn(Date, 'now').mockImplementation(() => 1.8e12 + clock);
  const dom = new JSDOM('<!doctype html><html><head></head><body></body></html>', { url: 'https://s1/game/index.php' });
  const doc = dom.window.document as Document;
  // The page's clock is the story's: no timer outlives it.
  Object.assign(dom.window, { setTimeout: later, clearTimeout: forget });
  vi.stubGlobal('setTimeout', later);
  vi.stubGlobal('clearTimeout', forget);
  vi.stubGlobal('unsafeWindow', dom.window);
  vi.stubGlobal('window', dom.window);
  for (const k of ['KeyboardEvent', 'Event', 'MouseEvent', 'Node', 'HTMLElement'] as const) vi.stubGlobal(k, dom.window[k]);
  const settle = async (ms = 0) => {
    const end = clock + ms;
    for (let n = 0; n < 4; n++) await Promise.resolve();
    for (let due; (due = timers.filter((x) => x.at <= end).sort((a, b) => a.at - b.at)[0]); ) {
      timers.splice(timers.indexOf(due), 1);
      clock = Math.max(clock, due.at);
      due.f();
      for (let n = 0; n < 3; n++) await Promise.resolve();
    }
    clock = end;
  };
  drawGame(doc, w);
  const game = startGame(doc, w);
  const { fd } = game;
  const went: string[] = [];
  const mode = chance(0.35) ? pick(['expedition', 'fleetsave', 'moon', 'collect', 'collectDeploy', 'plan']) : null;
  const dest = settings.favTransport ?? ids[0]!;
  const href = `https://s1/game/index.php?page=ingame&component=fleetdispatch${mode ? `&futmode=${mode}&futfirst=${ids[0]}&futdest=${dest}` : ''}`;
  const o = { doc, store, bodyId: body, bodies, t: (k: string, v?: object) => (v ? `${k} ${JSON.stringify(v)}` : k), locale: 'en', href, navigate: (u: string) => void went.push(u) };
  renderFleetTools(o);
  await settle();
  const click = (sel: string) => {
    const e = doc.querySelector<HTMLElement>(sel);
    e?.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true, cancelable: true }));
    return !!e;
  };
  const type = (e: HTMLInputElement, v: string) => {
    e.value = v;
    e.dispatchEvent(new dom.window.Event('input', { bubbles: true }));
    e.dispatchEvent(new dom.window.KeyboardEvent('keyup', { bubbles: true, key: '1' }));
  };
  const said = () => doc.querySelector('.fut-finfo')?.textContent ?? '';
  const info = () => {
    const m = said().match(/^(\S+) (\{.*?\})/);
    return m ? { key: m[1]!, vars: JSON.parse(m[2]!) as Record<string, string> } : { key: said(), vars: {} as Record<string, string> };
  };
  const fault = (rule: string, detail: string) => faults.push({ rule, detail: `${detail} @ ${steps.join(' > ')}` });
  /** What prepared the fleet now on the form, while the player has not chosen otherwise by hand. */
  let use: ReserveUse | 'fleetsave' | 'expedition' | null = mode === 'moon' || mode === 'collect' ? 'collect' : (mode as never);
  let by: string | null = mode;
  /** The round in progress: Trasporto / Schiera and «Ultima» end it. */
  let round: string | null = mode;

  const look = () => {
    const ships = fd.shipsToSend.reduce((n, x) => n + x.number, 0);
    const cargo = fd.cargoMetal + fd.cargoCrystal + fd.cargoDeuterium;
    const { key, vars } = info();
    if (fd.currentPage !== 'fleet1') return;
    if (/^fleet\.ok\.(cargo|cargoShort|delivery)$/.test(key) && (num(vars.ships) !== ships || num(vars.cargo) !== cargo)) fault('mostrato', `${key} ${vars.ships}/${vars.cargo} ma ${ships}/${cargo}`);
    if (/^fleet\.err\.(noResources|nothingPicked|noTarget|sameBody|noCargoShip)/.test(key) && by && ships && !byHand) fault('resta pronta', `${key} con ${ships} navi`);
    // Trasporto / Schiera: the panel is what leaves.
    if (doc.querySelector('.fut-fsend') && doc.querySelector('.fut-fcl[aria-pressed="true"]') && by === 'send' && ships && key.startsWith('fleet.ok')) {
      const v = (c: string) => num(doc.querySelector<HTMLInputElement>(`.fut-fsend .${c}`)?.value);
      const want = [v('fut-fin.g') || fd.currentPlanet.galaxy, v('fut-fin.s') || fd.currentPlanet.system, v('fut-fin.p')].join(':');
      const to = [fd.targetPlanet.galaxy, fd.targetPlanet.system, fd.targetPlanet.position].join(':');
      if (want !== to) fault('destinazione', `riquadro ${want}, flotta ${to}`);
      const over = (['metal', 'crystal', 'deuterium'] as const).filter((k, i) => [fd.cargoMetal, fd.cargoCrystal, fd.cargoDeuterium][i]! > v(`fut-fresin.${k} input`));
      if (over.length) fault('risorse', `caricate più di quelle nel riquadro: ${over}`);
      const all = (['metal', 'crystal', 'deuterium'] as const).reduce((n, k) => n + v(`fut-fresin.${k} input`), 0);
      if (all > 0 && cargo === 0 && key === 'fleet.ok.cargo' && fd.getCargoCapacity() > 0 && fd.getConsumption() < fd.deuteriumOnPlanet && Math.min(...w.res) > 2_000_000) fault('risorse', 'riquadro pieno, stiva vuota');
    }
  };
  let byHand = false;
  let free = false;
  const act = async () => {
    const page1 = fd.currentPage === 'fleet1';
    const what = page1 ? pick(['azione', 'azione', 'azione', 'nave', 'campo', 'tutte', 'zero', 'ts', 'ts', 'ts', 'avanti', 'avanti', 'risposta', 'altra scheda', 'impostazioni', 'lista']) : pick(['velocità', 'tutte risorse', 'indietro', 'invia', 'invia', 'invia', 'risposta', 'risposta', 'carico a mano']);
    if (what === 'azione') {
      const k = pick(['expedition', 'fleetsave', 'last', 'moon', 'collect']);
      // None set: its button opens the settings, the fleet stays.
      if (k === 'fleetsave' && !save) return;
      steps.push(k);
      if (k === 'collect') {
        click('.fut-fact[data-mode="collect"]');
        const i = pick([0, 1]);
        const b = doc.querySelectorAll<HTMLElement>('.fut-fcollect .fut-fmain')[i];
        doc.querySelector('.fut-fmenu')?.remove();
        b?.click();
        use = i ? 'collectDeploy' : 'collect';
      } else if (!click(`.fut-fact[data-mode="${k}"]`)) return;
      else use = k === 'moon' ? 'collect' : (k as never);
      // Nothing prepared (no fleetsave, no favourite): the fleet before stays as it was.
      if (/noFleetsave|noDefault|noDest|noLast|noMoon/.test(said())) use = by = null;
      else if (said().startsWith('fleet.ok')) [by, byHand, free] = [k, false, false];
      if (doc.querySelector('.fut-fbar .fut-fact.used')?.getAttribute('data-mode') === k) round = k;
      else by = null;
    } else if (what === 'nave' || what === 'campo') {
      const inputs = Array.from(doc.querySelectorAll<HTMLInputElement>('#technologies input'));
      const e = pick(inputs);
      steps.push(what);
      if (what === 'nave') {
        type(e, String(pick([0, 1, 25, 5_000])));
        byHand = true;
        if (use !== 'send') use = null;
      }
      e.dispatchEvent(new dom.window.FocusEvent('focusout', { bubbles: true }));
    } else if (what === 'tutte' || what === 'zero') {
      steps.push(what);
      click(what === 'tutte' ? '#sendall' : '#resetall');
      [use, byHand, by] = [null, true, null];
    } else if (what === 'ts') {
      if (!doc.querySelector('.fut-fsend')) {
        steps.push('T/S');
        click(`.fut-fact[data-mode="${pick(['transport', 'deploy'])}"]`);
        [use, by, round] = [null, null, null];
        return;
      }
      const k = pick(['ris', 'ris', 'pos', 'nave T', 'nave T', 'svuota', 'tutto']);
      steps.push(k);
      if (k === 'ris') type(pick(Array.from(doc.querySelectorAll<HTMLInputElement>('.fut-fresin input'))), String(pick(['', 1_000, 700_000, 90_000_000])));
      if (k === 'pos') type(doc.querySelector<HTMLInputElement>('.fut-fsend .fut-fin.p')!, String(pick(['', 4, 9, 12])));
      if (k === 'svuota') click('.fut-fclear');
      if (k === 'tutto') click('.fut-fall');
      if (k === 'nave T') {
        click(`.fut-fcl[data-ship="${pick([202, 203, 219])}"]`);
        byHand = fd.shipsToSend.length > 0 && byHand;
      }
      if (doc.querySelector('.fut-fcl[aria-pressed="true"]')) [use, by] = ['send', 'send'];
    } else if (what === 'avanti') {
      steps.push(what);
      click('#continueToFleet2');
    } else if (what === 'risposta') {
      const x = game.pending.shift();
      steps.push(`${what} ${x?.kind ?? '-'}`);
      x?.answer(!chance(0.1));
    } else if (what === 'altra scheda') {
      steps.push(what);
      store.set(SETTINGS_KEY, { ...store.get<object>(SETTINGS_KEY, {}), sendMode: 'deploy', sendTarget: { galaxy: 3, system: 3, position: 3, type: 1 }, sendPick: { metal: 7, crystal: null, deuterium: null }, sendShips: [202] });
    } else if (what === 'impostazioni') {
      steps.push(what);
      renderFleetTools(o);
    } else if (what === 'lista') {
      steps.push(what);
      click(`#planetList a[href="?cp=${pick(ids)}"]`);
    } else if (what === 'velocità') {
      steps.push(what);
      game.setSpeed(pick([1, 5, 10]));
      click('#speedPercentage');
    } else if (what === 'tutte risorse') {
      steps.push(what);
      click('#allresources');
      // An expedition round loads all; a fleetsave has its own reserve.
      use = round === 'expedition' ? null : round === 'fleetsave' ? 'fleetsave' : 'game';
      by = by === 'send' ? null : by;
    } else if (what === 'carico a mano') {
      steps.push(what);
      fd.cargoMetal = 0;
      free = true;
    } else if (what === 'indietro') {
      steps.push(what);
      click('#backToFleet1');
    } else if (what === 'invia') {
      await send();
    }
  };
  const send = async () => {
      steps.push('invia');
      const warned = !!doc.querySelector('#fleet2 .fut-ffuel:not([hidden])');
      click('#sendFleet');
      if (chance(0.4)) click('#sendFleet');
      await settle(1);
      const at = game.pending.findIndex((x) => x.kind === 'send');
      if (game.pending.filter((x) => x.kind === 'send').length > 1) fault('un clic', 'due invii insieme');
      if (at < 0) return;
      const had = game.sent.length;
      game.pending.splice(at, 1)[0]!.answer(!chance(0.15));
      if (game.sent.length === had) return;
      const f = game.sent.at(-1)!;
      const s = { ...DEFAULT_SETTINGS, ...settings } as FleetSettings;
      const p = activeProfile(profileFor(store.get(PROFILES_KEY, {}), body), s);
      if (use && use !== 'expedition' && !free) {
        const keep = use === 'fleetsave' ? p.saveReserve : reserveFor(p.reserve, s, use as ReserveUse);
        if (use !== 'game' && !byHand) for (const [id, n] of Object.entries(keep.ships)) {
          const home = (w.ships[Number(id)] ?? 0) - (f.ships[Number(id)] ?? 0);
          if (home < Math.min(n, w.ships[Number(id)] ?? 0)) fault('riserva navi', `${use}: ${id} resta ${home}, riserva ${n}`);
        }
        (['metal', 'crystal', 'deuterium'] as const).forEach((k, i) => {
          const home = w.res[i]! - f.cargo[i]! - (k === 'deuterium' ? f.fuel : 0);
          // The fuel alone can go below the deuterium kept: then no deuterium is on board, and it was said.
          if (k === 'deuterium' && home < keep.resources[k] && use !== 'game' && !byHand && !warned) fault('avviso riserva', `${use}: resta ${home}, riserva ${keep.resources[k]}, nessun avviso`);
          if (home < Math.min(keep.resources[k], w.res[i]!) && f.cargo[i]! > 0) fault('riserva risorse', `[${said()}] ${use}: ${k} resta ${home}, riserva ${keep.resources[k]}`);
        });
      }
      const c = fd.currentPlanet;
      if (f.target.galaxy === c.galaxy && f.target.system === c.system && f.target.position === c.position && f.target.type === c.type) fault('verso se stessi', `missione ${f.mission}`);
      if (by === 'expedition' && !byHand && f.mission !== 15) fault('missione', `spedizione partita come ${f.mission}`);
      if (by === 'last' && !byHand && f.mission === 5 && f.hours !== 8) fault('ore', `ultima flotta con ${f.hours} ore invece di 8`);
      if (went.length && fd.fleetCount + 1 >= fd.maxFleetCount) fault('slot', 'il giro prosegue senza slot liberi');
      if (went.length > 1) fault('un clic', `${went.length} pagine aperte`);
      for (const u of went) if (by === 'expedition' && f.mission !== 15) fault('giro', `il giro continua dopo una missione ${f.mission}: ${u.length}`);
  };
  try {
    for (let n = 5 + Math.floor(r() * 12); n > 0 && !game.sent.length; n--) {
      await act();
      await settle(chance(0.8) ? 20 : 0);
      look();
    }
    // The player goes on to the end: what is on the form leaves, if the game lets it.
    for (let n = 0; n < 3 && !game.sent.length; n++) {
      while (game.pending[0]?.kind === 'check') game.pending.shift()!.answer(true);
      await settle(20);
      if (fd.currentPage === 'fleet1') {
        look();
        click('#continueToFleet2');
        await settle(20);
        continue;
      }
      await send();
      await settle(20);
    }
  } catch (e) {
    fault('errore', String((e as Error).stack).split('\n').slice(0, 3).join(' '));
  } finally {
    now.mockRestore();
    vi.unstubAllGlobals();
    dom.window.close();
  }
  return { faults, sent: game.sent.length, steps };
}
