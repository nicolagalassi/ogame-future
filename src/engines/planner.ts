/**
 * The construction plan ("pianificazione"): what the player wants to build next on each
 * planet or moon, with its cost. Pure functions over the stored plan: no DOM, no network.
 * Stored locally only (AGENTS.md §1.9).
 */
import { addCost, missing, ZERO_COST, type Cost } from './tech';

export const PLAN_KEY = 'planner';

export interface PlanItem {
  /** Technology id. */
  id: number;
  /** Level to reach (buildings, research). */
  level?: number;
  /** How many (ships, defences). */
  amount?: number;
  name: string;
  cost: Cost;
  added: number;
}

/** Plan per body id. */
export type Plan = Record<string, PlanItem[]>;

/**
 * Research (ids 106–199) is the same on every planet: it is done wherever it was planned.
 * Lifeform research (11201, 12201…) is not: each planet researches its own, so it stays per body
 * like buildings (counting it account-wide dropped the same level planned on other planets).
 */
export const isResearch = (id: number): boolean => id > 100 && id < 200;

/** Adds items to a body's plan. A level already planned is replaced, not doubled. */
export function addToPlan(plan: Plan, bodyId: number, items: PlanItem[]): Plan {
  const key = String(bodyId);
  const list = [...(plan[key] ?? [])];
  for (const item of items) {
    const same = item.level !== undefined ? list.findIndex((x) => x.id === item.id && x.level === item.level) : -1;
    if (same >= 0) list[same] = item;
    else list.push(item);
  }
  list.sort((a, b) => a.added - b.added || a.id - b.id || (a.level ?? 0) - (b.level ?? 0));
  return { ...plan, [key]: list };
}

/**
 * Copies a body's plan onto another body of the same kind. What the target already has is left out:
 * levels it has reached (`levels`, built or in construction) and what is already in its own plan.
 * Research is account-wide and is not copied; lifeform technologies only when both planets have the
 * same species (`sameSpecies`). The costs are the source's (a lifeform discount may differ a little
 * there; the cost panel of that planet shows the exact one). `only`: indexes of the source rows picked
 * (none = all). Returns the plan and how many items were added.
 */
export function copyPlan(plan: Plan, from: number, to: number, o: { levels: Record<string, number>; sameSpecies: boolean; only?: ReadonlySet<number> }): { plan: Plan; added: number } {
  if (from === to) return { plan, added: 0 };
  const there = plan[String(to)] ?? [];
  const items = (plan[String(from)] ?? []).filter((item, index) => {
    if (o.only?.size && !o.only.has(index)) return false;
    if (isResearch(item.id)) return false;
    if (item.id > 10000 && !o.sameSpecies) return false;
    // Ships and defences: once per technology (copying twice does not double the order).
    if (item.level === undefined) return !there.some((x) => x.id === item.id && x.level === undefined);
    if ((o.levels[String(item.id)] ?? 0) >= item.level) return false;
    return !there.some((x) => x.id === item.id && x.level === item.level);
  });
  if (!items.length) return { plan, added: 0 };
  return { plan: addToPlan(plan, to, items.map((item) => ({ ...item, cost: { ...item.cost } }))), added: items.length };
}

export function removeFromPlan(plan: Plan, bodyId: number, index: number): Plan {
  const key = String(bodyId);
  const list = (plan[key] ?? []).filter((_, i) => i !== index);
  const next = { ...plan };
  if (list.length) next[key] = list;
  else delete next[key];
  return next;
}

export function clearBody(plan: Plan, bodyId: number): Plan {
  const next = { ...plan };
  delete next[String(bodyId)];
  return next;
}

/**
 * Drops the levels already reached. `levels` = levels seen on the current page (a level in
 * construction counts as reached: its resources are already spent). Research is pruned on
 * every body, buildings only on the body the page belongs to. `leaving` gets what goes, with the body it was planned on.
 */
export function prune(plan: Plan, bodyId: number, levels: Record<number, number>, leaving?: (item: PlanItem, body: number) => unknown): { plan: Plan; changed: boolean } {
  let changed = false;
  const next: Plan = {};
  for (const [key, list] of Object.entries(plan)) {
    const kept = list.filter((item) => {
      if (item.level === undefined) return true;
      const here = key === String(bodyId) || isResearch(item.id);
      const reached = levels[item.id];
      if (here && reached !== undefined && reached >= item.level) {
        changed = true;
        leaving?.(item, Number(key));
        return false;
      }
      return true;
    });
    if (kept.length) next[key] = kept;
  }
  return { plan: changed ? next : plan, changed };
}

export function planTotal(items: PlanItem[]): Cost {
  return items.reduce((sum, item) => addCost(sum, item.cost), { ...ZERO_COST });
}

export function planCount(plan: Plan): number {
  return Object.values(plan).reduce((n, list) => n + list.length, 0);
}

export function planMissing(items: PlanItem[], have: { metal: number; crystal: number; deuterium: number }): Cost {
  return missing(planTotal(items), have);
}

/** The plan's first items, in its order, that the resources free on the body already pay for. */
export function readyItems(items: PlanItem[], have: Res | null): PlanItem[] {
  if (!have) return [];
  const out: PlanItem[] = [];
  let spent: Cost = { ...ZERO_COST };
  for (const item of items) {
    spent = addCost(spent, item.cost);
    const short = missing(spent, have);
    if (short.metal || short.crystal || short.deuterium) break;
    out.push(item);
  }
  return out;
}

/** One line per planned technology: consecutive levels of it read as one ("liv. 46–48"). */
export interface PlanLine {
  name: string;
  from?: number;
  to?: number;
  amount?: number;
}

export function planLines(items: PlanItem[]): PlanLine[] {
  const lines: PlanLine[] = [];
  for (const i of items) {
    const last = lines[lines.length - 1];
    if (last && last.name === i.name && i.level !== undefined && last.to !== undefined && i.level === last.to + 1) last.to = i.level;
    else lines.push({ name: i.name, from: i.level, to: i.level, amount: i.amount });
  }
  return lines;
}

/** "Miniera di metallo liv. 46–48" or "Caccia leggero ×500". */
export function planLineText(l: PlanLine, t: (key: string, vars?: Record<string, string | number>) => string, locale: string): string {
  return l.amount !== undefined
    ? `${l.name} ×${l.amount.toLocaleString(locale)}`
    : `${l.name} ${l.from === l.to ? t('plan.level', { level: l.from ?? 0 }) : t('plan.levels', { from: l.from ?? 0, to: l.to ?? 0 })}`;
}

/** True if this level (or any of them) is already in the body's plan. */
export function inPlan(plan: Plan, bodyId: number, id: number, level?: number): boolean {
  return (plan[String(bodyId)] ?? []).some((x) => x.id === id && (level === undefined || x.level === level));
}

/* ------------------------------------------------------------------ */
/* Resources already sent to a planned body                            */
/* ------------------------------------------------------------------ */

export const SENT_KEY = 'plan.sent';

type Res = { metal: number; crystal: number; deuterium: number };

/** One transport (or deployment) with resources towards a body that has a plan. */
export interface Shipment {
  target: number;
  cargo: Res;
  sentAt: number;
  arriveAt: number;
}

/**
 * Resources on their way, or arrived but not yet in the numbers we have for that body:
 * a shipment counts until the body's resources were read after it landed.
 */
export function pendingFor(list: Shipment[], target: number, seenAt: number): Res & { arriveAt: number } {
  const out = { metal: 0, crystal: 0, deuterium: 0, arriveAt: 0 };
  for (const s of list) {
    if (s.target !== target || s.arriveAt <= seenAt) continue;
    out.metal += s.cargo.metal;
    out.crystal += s.cargo.crystal;
    out.deuterium += s.cargo.deuterium;
    out.arriveAt = Math.max(out.arriveAt, s.arriveAt);
  }
  return out;
}

export type PlanState = 'ready' | 'arriving' | 'arrived' | 'missing' | 'unknown';

/**
 * Where a body's plan stands: its resources are there (`ready`), will be once what was sent lands
 * (`arriving`), have landed but the body was not read since (`arrived`), still lack something
 * (`missing`, even with part on the way), or the body's stock is not known (`unknown`).
 */
export function planStatus(items: PlanItem[], have: Res | null, pending: Res & { arriveAt: number }, now: number): { state: PlanState; lack: Cost | null } {
  if (!have) return { state: 'unknown', lack: null };
  const total = planTotal(items);
  const now0 = missing(total, have);
  if (!now0.metal && !now0.crystal && !now0.deuterium) return { state: 'ready', lack: null };
  const lack = missing(total, { metal: have.metal + pending.metal, crystal: have.crystal + pending.crystal, deuterium: have.deuterium + pending.deuterium });
  if (lack.metal || lack.crystal || lack.deuterium) return { state: 'missing', lack };
  return { state: pending.arriveAt > now ? 'arriving' : 'arrived', lack: null };
}

/** Drops shipments already counted in the body's resources, or towards bodies with no plan. */
export function prunePending(list: Shipment[], plan: Plan, seenAtOf: (target: number) => number): Shipment[] {
  return list.filter((s) => (plan[String(s.target)]?.length ?? 0) > 0 && s.arriveAt > seenAtOf(s.target));
}

const norm = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');

/**
 * Drops planned levels already started, from the game's construction queues (any page).
 * Queue entries carry the name and level, not the id: names are compared loosely. `leaving` gets what goes: the
 * item, the body it was planned on, and the queue entry with its body.
 */
export function pruneByQueues<Q extends { name: string; level: number }>(plan: Plan, queues: Record<string, Q[]>, leaving?: (item: PlanItem, body: number, entry: Q, on: number) => unknown): { plan: Plan; changed: boolean } {
  let changed = false;
  const started: { body: string; name: string; level: number; entry: Q }[] = [];
  for (const [body, items] of Object.entries(queues)) for (const q of items) if (q.level > 0 && q.name) started.push({ body, name: norm(q.name), level: q.level, entry: q });
  const next: Plan = {};
  for (const [key, list] of Object.entries(plan)) {
    const kept = list.filter((item) => {
      if (item.level === undefined) return true;
      const hit = started.find((s) => (s.body === key || isResearch(item.id)) && s.name === norm(item.name) && s.level >= item.level!);
      if (hit) {
        changed = true;
        leaving?.(item, Number(key), hit.entry, Number(hit.body));
      }
      return !hit;
    });
    if (kept.length) next[key] = kept;
  }
  return { plan: changed ? next : plan, changed };
}

/** The player started building: the planned level (or units) leaves the plan. */
export function startBuild(plan: Plan, bodyId: number, id: number, o: { level?: number; amount?: number }): { plan: Plan; changed: boolean; removed: PlanItem[] } {
  const key = String(bodyId);
  let changed = false;
  const removed: PlanItem[] = [];
  const next: Plan = {};
  for (const [k, list] of Object.entries(plan)) {
    let left = o.amount ?? 0;
    const kept: PlanItem[] = [];
    for (const item of list) {
      if (item.id !== id || (k !== key && !isResearch(id))) {
        kept.push(item);
        continue;
      }
      if (item.level !== undefined && o.level !== undefined && item.level <= o.level) {
        changed = true;
        if (item.level === o.level) removed.push(item);
        continue;
      }
      if (item.amount !== undefined && left > 0 && k === key) {
        changed = true;
        if (item.amount <= left) {
          left -= item.amount;
          continue;
        }
        const keep = item.amount - left;
        const share = keep / item.amount;
        kept.push({ ...item, amount: keep, cost: { metal: Math.round(item.cost.metal * share), crystal: Math.round(item.cost.crystal * share), deuterium: Math.round(item.cost.deuterium * share), energy: item.cost.energy } });
        left = 0;
        continue;
      }
      kept.push(item);
    }
    if (kept.length) next[k] = kept;
  }
  return { plan: changed ? next : plan, changed, removed };
}

/* ------------------------------------------------------------------ */
/* The plan seen by technology, against the whole account               */
/* ------------------------------------------------------------------ */

/** One body's share of a technology in the plan (consecutive levels together: "46–48"). */
export interface TechRow {
  bodyId: number;
  from?: number;
  to?: number;
  amount?: number;
  cost: Cost;
  /** Indexes in the body's list, for removal. */
  indexes: number[];
  /** What this body still lacks for these items, its earlier items counted first. */
  short: Cost | null;
}

/** A technology over every body where it is planned ("Miniera di metallo × 13 pianeti"). */
export interface TechGroup {
  id: number;
  name: string;
  cost: Cost;
  rows: TechRow[];
  added: number;
}

/**
 * The plan grouped by technology, in the order it was planned. `haveOf` gives what a body holds
 * (resources on the way included), or null when unknown.
 */
export function groupByTech(plan: Plan, haveOf: (bodyId: number) => Res | null): TechGroup[] {
  const groups = new Map<number, TechGroup>();
  for (const [key, items] of Object.entries(plan)) {
    const bodyId = Number(key);
    const have = haveOf(bodyId);
    let spent: Cost = { ...ZERO_COST };
    let before = have ? missing(spent, have) : null;
    items.forEach((item, index) => {
      // What this item adds to the body's shortfall, the earlier ones taken first.
      spent = addCost(spent, item.cost);
      const after = have ? missing(spent, have) : null;
      const short = after && before ? { metal: after.metal - before.metal, crystal: after.crystal - before.crystal, deuterium: after.deuterium - before.deuterium, energy: 0 } : null;
      before = after;
      let g = groups.get(item.id);
      if (!g) groups.set(item.id, (g = { id: item.id, name: item.name, cost: { ...ZERO_COST }, rows: [], added: item.added }));
      g.cost = addCost(g.cost, item.cost);
      g.added = Math.min(g.added, item.added);
      const last = g.rows[g.rows.length - 1];
      if (last && last.bodyId === bodyId && item.level !== undefined && last.to !== undefined && item.level === last.to + 1) {
        last.to = item.level;
        last.cost = addCost(last.cost, item.cost);
        last.indexes.push(index);
        last.short = last.short && short ? addCost(last.short, short) : null;
      } else g.rows.push({ bodyId, from: item.level, to: item.level, amount: item.amount, cost: { ...item.cost }, indexes: [index], short });
    });
  }
  return [...groups.values()].sort((a, b) => a.added - b.added || a.id - b.id);
}

/** Total cost, what the account holds and what is missing over the whole account. */
export function accountGap(plan: Plan, account: Res | null): { total: Cost; missing: Cost | null } {
  const total = Object.values(plan).reduce((sum, items) => addCost(sum, planTotal(items)), { ...ZERO_COST });
  return { total, missing: account ? missing(total, account) : null };
}

/* ------------------------------------------------------------------ */
/* Builds queued in the game but not started yet                       */
/* ------------------------------------------------------------------ */

/**
 * With a build already running, "Sviluppa" puts the next level in the game's queue: the game takes
 * its resources only when it starts. Until then those resources sit on the body but are already
 * spoken for, so the plan (and the transports it prepares) must not count them as free.
 * Stored locally only (AGENTS.md §1.9); read from what the player's own pages show, no network.
 */
export const QUEUED_KEY = 'plan.queued';

export type QueueKind = 'building' | 'research' | 'lfbuilding' | 'lfresearch';

export interface QueuedItem extends PlanItem {
  level: number;
  kind: QueueKind;
  /** When the player queued it. */
  queuedAt: number;
  /** The body whose plan it came from: there it goes back if it is cancelled. None = it was never planned. */
  planned?: number;
  /** Under way (only planned levels are followed that far): paid for, so nothing is held back. */
  running?: boolean;
  /** When it ends, once known: gone before then, it was cancelled. */
  end?: number;
}

/** Queued levels per body id. */
export type Queued = Record<string, QueuedItem[]>;

/** The game queue a levelled technology goes into (ships and defences: null, they are paid when ordered). */
export function queueKindOf(id: number): QueueKind | null {
  if (id < 100) return 'building';
  if (id < 200) return 'research';
  // Units have no levels; the control centre (4001-4007): which queue the game uses is not known yet, so nothing is held back.
  if (id < 5000) return null;
  return Math.floor((id % 1000) / 100) === 1 ? 'lfbuilding' : 'lfresearch';
}

/** Resources held back on a body for its queued levels. */
export function reservedFor(queued: Queued, bodyId: number): Res {
  const out = { metal: 0, crystal: 0, deuterium: 0 };
  for (const q of queued[String(bodyId)] ?? []) {
    if (q.running) continue;
    out.metal += q.cost.metal;
    out.crystal += q.cost.crystal;
    out.deuterium += q.cost.deuterium;
  }
  return out;
}

/** What is free on a body once its queued levels are set aside (may go below 0: then it lacks that much). */
export function lessReserved(have: Res, hold: Res): Res {
  return { metal: have.metal - hold.metal, crystal: have.crystal - hold.crystal, deuterium: have.deuterium - hold.deuterium };
}

/** Highest level of a technology already queued on a body (0 when none). */
export function queuedLevel(queued: Queued, bodyId: number, id: number): number {
  const list = isResearch(id) ? Object.values(queued).flat() : (queued[String(bodyId)] ?? []);
  return list.reduce((top, q) => (q.id === id ? Math.max(top, q.level) : top), 0);
}

/** Adds a queued level (the same level again replaces it). */
export function holdQueued(queued: Queued, bodyId: number, item: QueuedItem): Queued {
  const key = String(bodyId);
  const list = (queued[key] ?? []).filter((q) => !(q.id === item.id && q.level === item.level));
  return { ...queued, [key]: [...list, item].sort((a, b) => a.queuedAt - b.queuedAt) };
}

export function dropQueued(queued: Queued, bodyId: number, index: number): Queued {
  const key = String(bodyId);
  const list = (queued[key] ?? []).filter((_, i) => i !== index);
  const next = { ...queued };
  if (list.length) next[key] = list;
  else delete next[key];
  return next;
}

/** The game's running builds (productionqueue), as stored by `data/queues`. */
export interface RunningQueues {
  at: number;
  bodies: Record<string, { kind: string; name: string; level: number; end: number }[]>;
}

/** A queue as the game's own page shows it: what runs, and the technologies waiting behind it (null: not readable). */
export interface PageQueue {
  running: { id: number; level: number } | null;
  waiting: number[] | null;
}

/**
 * Lets go of queued levels whose resources the game has taken, or that are gone:
 * - the game's queues, read after the level was queued, run that level (or a higher one): started;
 * - nothing of its kind runs there any more: it was built, or the player cancelled it
 *   (a queued level only waits while something of its kind is running);
 * - the levels seen on a technology page (`built`, not the target) reach it: built;
 * - the queue on the body's own page (`page`, loaded after it was queued) does not list it: started, cancelled
 *   or refused, even while something else of its kind runs.
 * Research runs once for the whole account: its queue is looked up on every body.
 *
 * A level that came from the plan is followed until it is built: once started it stays, marked as running; gone
 * before its end, it was cancelled (or the game refused it) and is in `back`, to be planned again.
 */
export function releaseQueued(queued: Queued, o: Seen): { queued: Queued; changed: boolean; back: QueuedItem[] } {
  let changed = false;
  const next: Queued = {};
  const back: QueuedItem[] = [];
  const running = (key: string, kind: QueueKind, at: number) => {
    const lists = kind === 'research' ? Object.values(o.queues?.bodies ?? {}) : [o.queues?.bodies[key] ?? []];
    return lists.flat().filter((r) => r.kind === kind && r.end > at);
  };
  const follow = (key: string, q: QueuedItem): QueuedItem | null => {
    const about = (body: number | undefined) => body === Number(key) || isResearch(q.id);
    const started = (end = q.end): QueuedItem | null => (!q.planned ? null : q.running && end === q.end ? q : { ...q, running: true, end });
    const gone = (at: number): null => {
      if (q.planned && !(q.end && q.end <= at + END_SLACK_MS)) back.push(q);
      return null;
    };
    if (o.built && about(o.built.bodyId)) {
      const built = o.built.levels[q.id];
      if (built !== undefined && built >= q.level) return null;
      const tile = o.built.running?.[q.id];
      if (tile?.level === q.level) return started(tile.end);
    }
    const snap = o.queues && o.queues.at > q.queuedAt ? o.queues : null;
    const now = snap ? running(key, q.kind, snap.at) : [];
    // A level under way is found by its name or its level: the game lists some kinds one level lower.
    const hit = now.find((r) => (norm(r.name) === norm(q.name) ? q.running || r.level >= q.level : q.running && r.level === q.level));
    const box = o.page && o.page.at > q.queuedAt && about(o.page.bodyId) ? o.page.boxes[q.kind] : undefined;
    if (box) {
      const own = box.running?.id === q.id ? box.running : null;
      if (own && own.level > q.level) return null;
      if (own && (q.running || own.level === q.level)) return started(hit?.end);
      // One entry of the game may stand for several levels ("+5"): a technology still listed keeps them all.
      if (q.running || (box.waiting && !box.waiting.includes(q.id))) return gone(o.page!.at);
    }
    if (hit) return hit.level > q.level && norm(hit.name) === norm(q.name) ? null : started(hit.end);
    return snap && (!now.length || q.running) ? gone(snap.at) : q;
  };
  for (const [key, list] of Object.entries(queued)) {
    const kept = list.flatMap((q) => {
      const after = follow(key, q);
      if (after !== q) changed = true;
      return after ?? [];
    });
    if (kept.length) next[key] = kept;
  }
  return { queued: changed ? next : queued, changed, back };
}

/** What the pages and the game's queues say about the levels being built. */
export interface Seen {
  queues?: RunningQueues | null;
  /** The technology page of a body: the levels built, and those its tiles show under way. */
  built?: { bodyId: number; levels: Record<number, number>; running?: Record<number, { level: number; end?: number }> };
  page?: PageBoxes;
}
/** The game's queue boxes on a body's page, and when it was loaded. */
export interface PageBoxes {
  bodyId: number;
  at: number;
  boxes: Partial<Record<QueueKind, PageQueue>>;
}
/** The player's clock and the game's may differ by this much: a build gone just before its end was finished. */
const END_SLACK_MS = 60_000;

/**
 * The plan after what was just seen (Nicola, 2026-12-29: a build started and then cancelled must not be lost).
 * Planned levels under way move beside the plan, followed until they are built; the cancelled ones come back.
 */
export function settlePlan(plan: Plan, queued: Queued, seen: Seen & { now?: number }): { plan: Plan; queued: Queued; changed: boolean } {
  let held = queued;
  const hold = (item: PlanItem, planned: number, kind: string | null, body: number, queuedAt: number, end?: number) => {
    const twin = isResearch(item.id) && Object.values(held).flat().some((q) => q.id === item.id && q.level === item.level);
    if (kind && !twin) held = holdQueued(held, body, { ...item, level: item.level!, kind: kind as QueueKind, queuedAt, planned, running: true, end });
  };
  let next = plan;
  const { queues, built } = seen;
  if (queues) next = pruneByQueues(next, queues.bodies, (item, home, r, body) => r.level === item.level && r.end > queues.at && hold(item, home, queueKindOf(item.id), body, queues.at, r.end)).plan;
  if (built?.running) {
    const tiles = built.running;
    const reached = { ...built.levels };
    for (const [id, r] of Object.entries(tiles)) reached[Number(id)] = r.level;
    next = prune(next, built.bodyId, reached, (item, home) => tiles[item.id]?.level === item.level && hold(item, home, queueKindOf(item.id), built.bodyId, seen.now ?? Date.now(), tiles[item.id]!.end)).plan;
  }
  const released = releaseQueued(held, seen);
  for (const { id, level, name, cost, added, planned } of released.back) next = addToPlan(next, planned!, [{ id, level, name, cost, added }]);
  return { plan: next, queued: released.queued, changed: next !== plan || released.queued !== queued };
}

/** The player took a body's plan away (no body: all of it): what was started from it is not to come back. */
export function forgetStarted(queued: Queued, bodyId?: number): Queued {
  const next: Queued = {};
  for (const [key, list] of Object.entries(queued)) {
    const kept = list.flatMap((q) => (!q.planned || (bodyId !== undefined && q.planned !== bodyId) ? [q] : q.running ? [] : [{ ...q, planned: undefined }]));
    if (kept.length) next[key] = kept;
  }
  return next;
}

const queuedId = (body: string, q: QueuedItem) => `${body}|${q.id}|${q.level}|${q.queuedAt}`;
/** The queued levels by id, for the sync between devices. */
export const queuedIds = (queued: Queued): string[] => Object.entries(queued).flatMap(([body, list]) => list.map((q) => queuedId(body, q))).sort();

/** Two devices' queued levels: those of both, minus the ones both had (`was`) and either let go of since. */
export function joinQueued(mine: Queued, theirs: Queued, was: string[]): Queued {
  const [m, t] = [new Set(queuedIds(mine)), new Set(queuedIds(theirs))];
  const gone = new Set(was.filter((id) => !m.has(id) || !t.has(id)));
  let out: Queued = {};
  for (const side of [mine, theirs]) {
    for (const [body, list] of Object.entries(side)) for (const q of list) {
      // The device that saw it start knows more than the one that still has it waiting.
      const known = out[body]?.find((x) => x.id === q.id && x.level === q.level);
      if (!gone.has(queuedId(body, q)) && !(known?.running && !q.running)) out = holdQueued(out, Number(body), q);
    }
  }
  return out;
}

/** Plan and queue together, for totals over the account (queued resources are still on the bodies). */
export function withQueued(plan: Plan, queued: Queued): Plan {
  const out: Plan = { ...plan };
  for (const [key, list] of Object.entries(queued)) {
    const held = list.filter((q) => !q.running);
    if (held.length) out[key] = [...(out[key] ?? []), ...held];
  }
  return out;
}
