/**
 * Spy board: every espionage report of the last three days, one row each (Nicola, 2026-12-06: «it is a list of
 * the spies, show them all»), and how much each target is worth per hour of flight from the player's nearest
 * planet or moon. A report superseded by a newer one of the same target stays, marked as not the latest.
 * Pure functions: no DOM, no network.
 *
 * Flight maths as the game (and OGLight) do it: distance by galaxy / system / position,
 * duration = 10 + 3500 * (100 / percent) * sqrt(10 * distance / speed), divided by the fleet speed
 * (checked against the game's own fleetHelper.calcDuration on 2026-11-06).
 */
import type { SpyMessage } from '../data/messages';

export interface SpyEntry {
  /** The target: "g:s:p" plus ":m" for a moon. */
  key: string;
  /** The report's message id: the board's key since 2026-12-06 (before, the target was). */
  id: string;
  at: number;
  coords: string;
  moon: boolean;
  playerId: number;
  playerName: string;
  statuses: string[];
  /** Minutes since last activity, 0 = active now, 60 = none seen. */
  activity: number;
  res: { metal: number; crystal: number; deuterium: number };
  loot: number;
  fleetValue: number;
  defValue: number;
  /** API key of the report, for the simulators ('' in entries saved before 2026-11-06). */
  apiKey?: string;
  /** Read from Communication › shared espionage reports: an alliance member's probe, not yours. */
  shared?: boolean;
  /** Ships and defences by tech id, when the report showed them ({} = seen, none); sent to OStats Sync. */
  fleet?: Record<string, number>;
  defense?: Record<string, number>;
}

/** Report id → report. Boards saved before 2026-12-06 are keyed by target: `byReport` rekeys them. */
export type SpyBoard = Record<string, SpyEntry>;

/**
 * Keys every entry by its report id and keeps each report once, in place: a board saved by target keeps working, and
 * a report the player shared with the alliance (its copy in the shared tab has another message id, the same API key)
 * stays as the player's own.
 */
export function byReport(board: SpyBoard): SpyBoard {
  for (const [k, e] of Object.entries(board)) {
    if (!e.id || k === e.id) continue;
    delete board[k];
    const known = board[e.id];
    if (!known || known.at < e.at) board[e.id] = e;
  }
  const byApiKey = new Map<string, string>();
  for (const [k, e] of Object.entries(board)) {
    if (!e.apiKey) continue;
    const other = byApiKey.get(e.apiKey);
    if (other === undefined) {
      byApiKey.set(e.apiKey, k);
      continue;
    }
    // The player's own copy wins over the shared one.
    const drop = board[other]!.shared && !e.shared ? other : k;
    if (drop === other) byApiKey.set(e.apiKey, k);
    delete board[drop];
  }
  return board;
}

export const SPY_BOARD_KEY = 'spy.board';
/** Reports older than this leave the board: the target has moved on. */
export const SPY_MAX_AGE = 72 * 3_600_000;

export const spyKey = (coords: string, moon: boolean) => `${coords}${moon ? ':m' : ''}`;

/**
 * Reports the player took off the table: report id → its time (kept as long as the board keeps reports), so
 * a re-read of the inbox (another page, the shared tab, a delete the game refused) does not bring it back.
 * Removals saved before 2026-12-06 are by target (target key → time of its newest report): reports of that
 * target no newer than it stay off.
 */
export const SPY_DISMISSED_KEY = 'spy.dismissed';
export type SpyDismissed = Record<string, number>;

/** Notes a removed report (or, before 2026-12-06, target) and forgets removals older than the board keeps reports. */
export function dismissSpy(dismissed: SpyDismissed, key: string, at: number, now: number): SpyDismissed {
  const out: SpyDismissed = {};
  for (const [k, t] of Object.entries(dismissed)) if (now - t <= SPY_MAX_AGE) out[k] = t;
  out[key] = Math.max(out[key] ?? 0, at);
  return out;
}

/** A player's newest report on each body (`spyKey`), none older than the board keeps them. */
export function latestSpies(board: SpyBoard, playerId: number, now: number): Map<string, SpyEntry> {
  const out = new Map<string, SpyEntry>();
  for (const e of Object.values(board)) {
    if (e.playerId !== playerId || now - e.at > SPY_MAX_AGE) continue;
    const key = spyKey(e.coords, e.moon);
    if ((out.get(key)?.at ?? 0) < e.at) out.set(key, e);
  }
  return out;
}

/** Adds every report not on the board yet, drops old ones. Returns how many entries changed. */
export function rememberSpies(board: SpyBoard, reports: SpyMessage[], now: number, shared = false, dismissed: SpyDismissed = {}): number {
  const before = Object.keys(board).length;
  byReport(board);
  let changed = before - Object.keys(board).length;
  for (const r of reports) {
    if (r.counter || !r.playerId || !r.id) continue;
    const key = spyKey(r.coords, r.moon);
    // Taken off the table by the player: this report, or (removals saved before 2026-12-06) its target up to then.
    if (dismissed[r.id] !== undefined || (dismissed[key] ?? -1) >= r.at) continue;
    const known = board[r.id];
    // The same report met again in the shared tab: it was an alliance member's probe.
    if (known && shared && !known.shared) {
      known.shared = true;
      changed++;
    }
    // Same report seen again: skip, unless the stored copy predates the API key.
    if (known && (known.apiKey || !r.apiKey)) continue;
    // The same report under another message id (the player's own and its copy shared with the alliance): once,
    // as the player's own.
    const copy = r.apiKey ? Object.values(board).find((e) => e.apiKey === r.apiKey && e.id !== r.id) : undefined;
    if (copy) {
      if (!copy.shared || shared) continue;
      delete board[copy.id];
      changed++;
    }
    board[r.id] = {
      key, id: r.id, at: r.at, coords: r.coords, moon: r.moon, playerId: r.playerId, playerName: r.playerName, statuses: r.statuses,
      activity: r.activity, res: { metal: r.res.metal, crystal: r.res.crystal, deuterium: r.res.deuterium }, loot: r.loot, fleetValue: r.fleetValue, defValue: r.defValue, apiKey: r.apiKey,
      ...(shared ? { shared: true } : {}),
      // Kept also when empty (seen, nothing there): a row without them is a report read before 1.4.0.
      ...(r.fleet ? { fleet: r.fleet } : {}),
      ...(r.defense ? { defense: r.defense } : {}),
    };
    changed++;
  }
  for (const [key, e] of Object.entries(board)) if (now - e.at > SPY_MAX_AGE) { delete board[key]; changed++; }
  return changed;
}

/**
 * One page of the game's Espionage tab (or of the alliance's shared reports, `shared`) sorted by age: the report ids it
 * shows and the time span they cover. `oldestEnd` / `newestEnd`: no older / newer report sits on another page. An empty
 * tab is both ends with no ids. `olderSlots`: how many messages the pages after this one hold at most (pages after it
 * times the messages on this full page), when known.
 */
export interface InboxSlice {
  ids: ReadonlySet<string>;
  min: number;
  max: number;
  oldestEnd: boolean;
  newestEnd: boolean;
  olderSlots?: number;
  shared?: boolean;
}

/**
 * Takes off the board the reports the game no longer has (deleted with the game's buttons, on another device, by
 * another tool, or gone with time): those inside the span the page covers but not on it. The player's own reports on
 * the Espionage tab, the alliance's on its shared tab.
 * Older than the page: the pages after it hold at most `olderSlots` messages, so more reports than that cannot all be
 * there; the oldest go (Nicola, 2026-12-11: rows stayed a day after their reports were gone, on page 1 of several).
 * Only off the board, not dismissed: a wrong guess comes back on the next read of the report. Returns how many went.
 */
export function dropDeleted(board: SpyBoard, page: InboxSlice): number {
  let dropped = 0;
  const shared = !!page.shared;
  for (const [k, e] of Object.entries(board)) {
    if (!!e.shared !== shared || page.ids.has(e.id)) continue;
    const empty = page.ids.size === 0;
    // Equal times can sit on the next page: only strictly inside the span.
    const gone = empty || (e.at > page.min && e.at < page.max) || (page.oldestEnd && e.at < page.min) || (page.newestEnd && e.at > page.max);
    if (gone) {
      delete board[k];
      dropped++;
    }
  }
  if (page.olderSlots !== undefined && !page.oldestEnd) {
    const older = Object.entries(board)
      .filter(([, e]) => !!e.shared === shared && !page.ids.has(e.id) && e.at <= page.min)
      .sort((a, b) => a[1].at - b[1].at);
    for (const [k] of older.slice(0, Math.max(0, older.length - page.olderSlots))) {
      delete board[k];
      dropped++;
    }
  }
  return dropped;
}

export interface Universe {
  galaxies: number;
  systems: number;
  donutGalaxy: boolean;
  donutSystem: boolean;
  /** Fleet speed factor for attacks ("war" speed). */
  fleetSpeed: number;
}

const parse = (coords: string) => coords.split(':').map(Number) as [number, number, number];
const ring = (d: number, size: number, donut: boolean) => (donut ? Math.min(d, size - d) : d);

export function distance(from: string, to: string, u: Universe): number {
  const [g1, s1, p1] = parse(from);
  const [g2, s2, p2] = parse(to);
  if (g1 !== g2) return 20_000 * ring(Math.abs(g1 - g2), u.galaxies, u.donutGalaxy);
  if (s1 !== s2) return 2_700 + 95 * ring(Math.abs(s1 - s2), u.systems, u.donutSystem);
  if (p1 !== p2) return 1_000 + 5 * Math.abs(p1 - p2);
  return 5;
}

/** One-way flight in seconds at `percent` (10..100) with the slowest ship's `speed`. */
export function flightSeconds(dist: number, speed: number, u: Universe, percent = 100): number {
  return Math.round((10 + 3500 * (100 / percent) * Math.sqrt((10 * dist) / speed)) / u.fleetSpeed);
}

export interface Base {
  id: number;
  name: string;
  coords: string;
  moon: boolean;
}

/** The player's planet or moon closest to `coords`. */
export function nearestBase(bases: Base[], coords: string, u: Universe): { base: Base | null; dist: number } {
  let base: Base | null = null;
  let dist = Infinity;
  for (const b of bases) {
    const d = distance(b.coords, coords, u);
    if (d < dist) { dist = d; base = b; }
  }
  return { base, dist };
}

export interface TargetRow {
  entry: SpyEntry;
  /** Resources the attack can take. */
  lootRes: number;
  /** The same in MSU (3:2:1 → metal 1, crystal 1.5, deuterium 3). */
  lootMsu: number;
  ships: number;
  base: Base | null;
  /** One-way seconds from the base, null when the ship speed is unknown. */
  flight: number | null;
  /** Loot MSU per hour of the round trip, null when the flight time is unknown. */
  msuPerHour: number | null;
  ageMinutes: number;
  /** The newest report of its target on the board: only these count in the totals. */
  latest: boolean;
}

/** Rows for the board: loot, cargo ships needed, nearest base and value per hour of flight. */
export function targetRows(board: SpyBoard, bases: Base[], o: { capacity: number; speed: number; universe: Universe; now: number }): TargetRow[] {
  // Too old to show, even while no new report has come to clear it from the store (an empty inbox).
  const live = Object.values(board).filter((e) => o.now - e.at <= SPY_MAX_AGE);
  const newest = new Map<string, SpyEntry>();
  for (const e of live) {
    const n = newest.get(e.key);
    if (!n || e.at > n.at || (e.at === n.at && e.id > n.id)) newest.set(e.key, e);
  }
  return live.map((entry) => {
    const lootRes = Math.floor((entry.res.metal + entry.res.crystal + entry.res.deuterium) * entry.loot);
    const lootMsu = (entry.res.metal + entry.res.crystal * 1.5 + entry.res.deuterium * 3) * entry.loot;
    const { base, dist } = nearestBase(bases, entry.coords, o.universe);
    const flight = base && o.speed > 0 ? flightSeconds(dist, o.speed, o.universe) : null;
    return {
      entry,
      lootRes,
      lootMsu,
      ships: o.capacity > 0 ? Math.ceil(lootRes / o.capacity) : 0,
      base,
      flight,
      msuPerHour: flight ? lootMsu / ((2 * flight) / 3600) : null,
      ageMinutes: Math.max(0, Math.round((o.now - entry.at) / 60_000)),
      latest: newest.get(entry.key) === entry,
    };
  });
}

/**
 * Resources taken by each of the next `n` raids on the same target, when nothing changes in
 * between: every raid takes the loot share (`loot`, 0..1) of what is still there.
 */
export function raidWaves(total: number, loot: number, n = 3): number[] {
  const waves: number[] = [];
  let left = total;
  for (let i = 0; i < n; i++) {
    const take = Math.floor(left * loot);
    waves.push(take);
    left -= take;
  }
  return waves;
}
