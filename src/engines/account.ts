/**
 * Account-wide figures for the dashboard, computed from the stored snapshot and the
 * game's planet list. Pure functions: no DOM writes, no network.
 */
import { rawCost } from './tech';
import type { AccountSnapshot, Resources } from '../data/account-info';
import type { PlanetListEntry } from '../data/planet-list';
import { activeItems, type QueueSnapshot } from '../data/queues';
import { effectiveStorage, estimateResources, storageFill } from './resources';

const KEYS = ['metal', 'crystal', 'deuterium'] as const;
type Key = (typeof KEYS)[number];

/** Metal-standard units at 3:2:1. */
export const msu = (r: Resources): number => r.metal + r.crystal * 1.5 + r.deuterium * 3;

/** A Metal Package from the shop holds one day of the account's metal production: a cost in packages, at 3:2:1. */
export const metalPackages = (cost: Resources, metalPerDay: number): number | null => (metalPerDay > 0 ? msu(cost) / metalPerDay : null);

/** The account's metal production per day, all bodies, from the last sync (null without one). */
export const metalPerDay = (snapshot: Pick<AccountSnapshot, 'bodies'> | null): number | null => {
  const day = (snapshot?.bodies ?? []).reduce((s, b) => s + b.production.metal, 0) * 24;
  return day > 0 ? day : null;
};

/** Ships that fly: everything in the shipyard but solar satellites and crawlers. */
const FLYING = [202, 203, 204, 205, 206, 207, 208, 209, 210, 211, 213, 214, 215, 218, 219];
/** What the ships on a body cost, the three resources summed 1:1:1 (as of the last reading of that body). */
export function fleetValue(body: { levels: Record<string, number> }): number {
  let total = 0;
  for (const id of FLYING) {
    const n = body.levels[String(id)] ?? 0;
    if (!n) continue;
    const c = rawCost(id, 1);
    total += n * (c.metal + c.crystal + c.deuterium);
  }
  return total;
}

/**
 * The ships a body holds now, as the fleet page shows them, written into the stored snapshot so the
 * planet menu's fleet value follows what is really there (ships that left, ships back home), without
 * waiting for the next account reading. `ships` lists every ship on the body: a flying ship it does
 * not list has none there. Returns whether anything changed.
 */
export function applyPageShips(snapshot: AccountSnapshot, bodyId: number, ships: Record<string, number>): boolean {
  const body = snapshot.bodies.find((b) => b.id === bodyId);
  if (!body) return false;
  let changed = false;
  for (const id of FLYING) {
    const n = Math.max(0, Math.floor(Number(ships[String(id)]) || 0));
    if ((body.levels[String(id)] ?? 0) === n) continue;
    body.levels[String(id)] = n;
    changed = true;
  }
  return changed;
}

/**
 * Bodies with the levels seen on the game's pages added for `ids`: accountInfo does not list Project
 * Orion's buildings, so their levels come from the Orion page. Of the two, the higher wins (a level is
 * never lost, and the one seen last may be the newer). The stored bodies are not changed.
 */
export function withSeenLevels<B extends { id: number; levels: Record<string, number> }>(bodies: readonly B[], seen: Record<string, Record<string, number>>, ids: readonly number[]): B[] {
  return bodies.map((b) => {
    const page = seen[String(b.id)] ?? {};
    const levels = { ...b.levels };
    for (const id of ids) {
      const v = Math.max(levels[String(id)] ?? 0, page[String(id)] ?? 0);
      if (v) levels[String(id)] = v;
    }
    return { ...b, levels };
  });
}

/** What stays on a body after a fleet the game accepted: the ships here minus those sent (never below zero). */
export function shipsAfterSend(onPlanet: Record<string, number>, sent: readonly { id: number; number: number }[]): Record<string, number> {
  const out: Record<string, number> = { ...onPlanet };
  for (const s of sent) out[String(s.id)] = Math.max(0, (out[String(s.id)] ?? 0) - (Number(s.number) || 0));
  return out;
}

export interface BodyRow {
  id: number;
  type: 'planet' | 'moon';
  name: string;
  coords: string;
  amount: Resources;
  perHour: Resources;
  fill: Resources | null;
  /** Hours until each storage is full: 0 = already full, null = not filling or unknown. */
  hoursToFull: { metal: number | null; crystal: number | null; deuterium: number | null };
  /** Minutes since the numbers were last read. */
  ageMinutes: number;
  /** Mine levels: metal mine (1), crystal mine (2), deuterium synthesizer (3). */
  mines: Resources;
  /** true = nothing in construction (planets only), null = unknown. */
  idle: boolean | null;
}

/**
 * Builds the rows. Idle = no building or lifeform building running: from the production
 * queues when known, otherwise from the game's construction icon in the planet list.
 */
export function bodyRows(
  snapshot: AccountSnapshot | null,
  entries: PlanetListEntry[],
  now: number,
  queues: QueueSnapshot | null = null,
): BodyRow[] {
  if (!snapshot) return [];
  const byId = new Map(snapshot.bodies.map((b) => [b.id, b]));
  const rows: BodyRow[] = [];
  for (const entry of entries) {
    for (const type of ['planet', 'moon'] as const) {
      const id = type === 'planet' ? entry.planetId : entry.moonId;
      const body = id ? byId.get(id) : undefined;
      if (!body) continue;
      const amount = estimateResources(body, now);
      const cap = effectiveStorage(body);
      const perHour = type === 'planet' ? { ...body.production } : { metal: 0, crystal: 0, deuterium: 0 };
      const toFull = (k: Key): number | null => {
        if (cap[k] <= 0) return null;
        if (amount[k] >= cap[k]) return 0;
        return perHour[k] > 0 ? (cap[k] - amount[k]) / perHour[k] : null;
      };
      rows.push({
        id: body.id,
        type,
        name: type === 'planet' ? entry.name || body.name : body.name || entry.name,
        coords: entry.coords || body.coords,
        amount,
        perHour,
        fill: storageFill(body, amount),
        hoursToFull: { metal: toFull('metal'), crystal: toFull('crystal'), deuterium: toFull('deuterium') },
        ageMinutes: Math.max(0, Math.floor((now - body.resourcesAt) / 60_000)),
        mines: { metal: body.levels['1'] ?? 0, crystal: body.levels['2'] ?? 0, deuterium: body.levels['3'] ?? 0 },
        idle:
          type !== 'planet'
            ? null
            : queues
              ? !activeItems(queues.bodies[String(body.id)], now).some((i) => i.kind === 'building' || i.kind === 'lfbuilding')
              : !entry.construction.planet,
      });
    }
  }
  return rows;
}

export interface AccountSummary {
  stock: Resources;
  perHour: Resources;
  planets: number;
  moons: number;
  idle: number;
}

export function summarize(rows: BodyRow[]): AccountSummary {
  const stock = { metal: 0, crystal: 0, deuterium: 0 };
  const perHour = { metal: 0, crystal: 0, deuterium: 0 };
  for (const row of rows) for (const k of KEYS) {
    stock[k] += row.amount[k];
    perHour[k] += row.perHour[k];
  }
  return {
    stock,
    perHour,
    planets: rows.filter((r) => r.type === 'planet').length,
    moons: rows.filter((r) => r.type === 'moon').length,
    idle: rows.filter((r) => r.idle === true).length,
  };
}

export interface AccountAlert {
  /** go: something to do now; warn: production being lost; info: worth a look; quiet: housekeeping. */
  level: 'go' | 'warn' | 'info' | 'quiet';
  /** i18n key of the title; body lists the bodies concerned. */
  key: 'alert.ready' | 'alert.missing' | 'alert.full' | 'alert.soonFull' | 'alert.stock' | 'alert.idle' | 'alert.stale';
  count: number;
  names: string[];
  /** Per name: whether that body is a moon (a moon shares its planet's name and coordinates). */
  moons: boolean[];
  /** Per name, when the alert says what about it: what is ready or what there is to do. */
  details?: string[];
  /** Per name, for resources sitting there: how much, in MSU. */
  msu?: number[];
}

/** What the dashboard knows beyond the rows: the plan and the investments, per body id. */
export interface AlertContext {
  /** Bodies whose next plan items the resources there already pay for, with what they are. */
  ready?: ReadonlyMap<number, string>;
  /** Planets with something worth building (in the plan or among the best investments), with what. */
  todo?: ReadonlyMap<number, string>;
}

/** Hours ahead for the "storage full soon" warning. */
export const SOON_FULL_HOURS = 6;
/** Data older than this many minutes counts as stale. */
export const STALE_MINUTES = 60;
/** Resources worth collecting: more than this many days of the body's production (moons: of an average planet). */
export const STOCK_DAYS = 3;

export function accountAlerts(rows: BodyRow[], snapshot: AccountSnapshot | null, entries: PlanetListEntry[], ctx: AlertContext = {}): AccountAlert[] {
  const label = (r: { name: string; coords: string }) => `${r.name} [${r.coords}]`;
  const known = new Set((snapshot?.bodies ?? []).map((b) => b.id));
  const missing = entries.filter((e) => (e.planetId && !known.has(e.planetId)) || (e.moonId && !known.has(e.moonId)));
  const planets = rows.filter((r) => r.type === 'planet');
  const minHours = (r: BodyRow) => {
    const hours = KEYS.map((k) => r.hoursToFull[k]).filter((h): h is number => h !== null);
    return hours.length ? Math.min(...hours) : null;
  };
  const full = planets.filter((r) => minHours(r) === 0 || (r.fill !== null && KEYS.some((k) => r.fill![k] >= 0.9)));
  const soon = planets.filter((r) => !full.includes(r) && (minHours(r) ?? Infinity) <= SOON_FULL_HOURS);
  // A planet with nothing to build is normal on a grown account: only those with something to do count
  // (those whose plan is ready are already listed above).
  const idle = planets.filter((r) => r.idle === true && (!ctx.todo || ctx.todo.has(r.id)) && !ctx.ready?.has(r.id));
  const stale = rows.filter((r) => r.ageMinutes > STALE_MINUTES);
  const ready = ctx.ready ? rows.filter((r) => ctx.ready!.has(r.id)) : [];
  // Stock left lying: planets against their own production, moons (and idle mines) against an average planet.
  const producing = planets.map((r) => msu(r.perHour)).filter((v) => v > 0);
  const average = producing.length ? producing.reduce((a, b) => a + b, 0) / producing.length : 0;
  const stock = rows
    .filter((r) => !full.includes(r))
    .map((r) => ({ r, value: msu(r.amount), perHour: msu(r.perHour) || average }))
    .filter((x) => x.perHour > 0 && x.value > x.perHour * 24 * STOCK_DAYS)
    .sort((a, b) => b.value - a.value);

  const out: AccountAlert[] = [];
  const push = (level: AccountAlert['level'], key: AccountAlert['key'], list: { name: string; coords: string; type?: string }[], extra: Partial<AccountAlert> = {}) => {
    if (list.length) out.push({ level, key, count: list.length, names: list.map(label), moons: list.map((r) => r.type === 'moon'), ...extra });
  };
  push('go', 'alert.ready', ready, { details: ready.map((r) => ctx.ready!.get(r.id)!) });
  push('warn', 'alert.missing', missing);
  push('warn', 'alert.full', full);
  push('warn', 'alert.soonFull', soon);
  push('info', 'alert.stock', stock.map((x) => x.r), { msu: stock.map((x) => x.value) });
  push('info', 'alert.idle', idle, ctx.todo ? { details: idle.map((r) => ctx.todo!.get(r.id)!) } : {});
  push('quiet', 'alert.stale', stale);
  return out;
}
