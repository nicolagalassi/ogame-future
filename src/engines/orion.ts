/**
 * Project Orion (anomalies), pure maths. Ported from Nicola's "OGame Orion Calculator" 1.3.7:
 * - how much a scanned anomaly or an active mission pays per unit of lithium (and per hour of production);
 * - the lithium bar over time, with what the anomalies already under way will want when they end;
 * - the archive of the anomalies taken on (collections, fuel, battles), summed per period.
 * No DOM, no network: the readers are in data/orion.ts, the page work in modules/orion.
 */
import { msu, unitsValue, type JournalEntry } from './expeditions';

export const LEDGER_KEY = 'orion.ledger';
export const IGNORED_KEY = 'orion.ignored';
export const ARCHIVE_KEY = 'orion.archive';
export const PENDING_KEY = 'orion.pending';
/** Set once the Orion Calculator's own data (page localStorage) has been copied in. */
export const IMPORTED_KEY = 'orion.imported';

const HOUR = 3_600_000;

export interface Res3 {
  metal: number;
  crystal: number;
  deuterium: number;
}

/** A reward the page gives as "min – max" (or one figure: min = max). */
export interface Span {
  min: number;
  max: number;
}

/**
 * What a list of reward lines holds: resources by their icon, lithium apart, anything else as its text
 * (`other`, kept whole: the archive and the learned multipliers read it). The kinds the game names are
 * also counted apart: random ships (their icon), lifeform artifacts and lifeform experience (the scanner's
 * own words, scannerLoca).
 */
export interface Rewards extends Res3 {
  lithium: number;
  other: string[];
  ships?: Span;
  artifacts?: Span;
  experience?: Span;
  /** Set when some lines were of a known kind: the `other` lines that were not (for display). */
  rest?: string[];
}

export type RewardKind = 'ships' | 'artifacts' | 'experience';
export const REWARD_KINDS: readonly RewardKind[] = ['ships', 'artifacts', 'experience'];
/** One figure for a range: its middle. */
export const spanMid = (x: Span | undefined): number => (x ? (x.min + x.max) / 2 : 0);

export const noRewards = (): Rewards => ({ metal: 0, crystal: 0, deuterium: 0, lithium: 0, other: [] });

// ---------- profitability ----------

export interface Profit {
  /** Ranking value: MSU per unit of lithium the redemption really costs (×); -1 without a cost. */
  index: number;
  /** Lithium the redemption really costs: the cost minus the lithium it gives back. */
  net: number;
  /** The lithium back covers the cost: ranked above every other. */
  free: boolean;
  /** Hours of production the net cost takes (0 when unknown). */
  hours: number;
  msu: number;
}

/**
 * The index: the rewards in MSU per unit of lithium the redemption costs, «×29» (Nicola, 2026-12-21: the same
 * order as per hour of production, but a figure that does not change with the production). The hours of
 * production the redemption takes stay apart. The scan cost is left out: it is already paid when the results
 * are on screen.
 */
export function profit(cost: number, rewards: Rewards, perHour: number): Profit {
  const value = msu(rewards);
  const net = cost - rewards.lithium;
  if (!cost) return { index: -1, net: 0, free: false, hours: 0, msu: value };
  if (net <= 0) return { index: 1e18 + value, net, free: true, hours: 0, msu: value };
  return { index: value / net, net, free: false, hours: perHour > 0 ? net / perHour : 0, msu: value };
}

// ---------- the anomalies under way (ledger) ----------

/**
 * One anomaly already taken on, keyed by its coordinates (the one thing the scanner card and the
 * mission share). cost / lithium are the WHOLE redemption at the last wave.
 * - 'scanner': noted at Discover from the card's figures; ends when the mission would if flown at once.
 * - 'mission': rewritten every time the missions tab is drawn, with the real end and projected totals.
 */
export interface LedgerRecord {
  coords: string;
  name: string;
  cost: number;
  lithium: number;
  endAt: number;
  source: 'scanner' | 'mission';
  at: number;
  /** Cost so far only: no wave done yet, the total is not known. */
  partial?: boolean;
  /** Rewards in MSU the scanner showed at Discover (kept when the mission takes over). */
  msu?: number;
}
export type Ledger = Record<string, LedgerRecord>;
/** Anomalies the player leaves out of the lithium planning, by coordinates. */
export type Ignored = Record<string, true>;

/** A scanner record the missions tab never confirmed is forgotten after a day. */
export const SCANNER_TTL = 24 * HOUR;

export function pruneLedger(ledger: Ledger, now: number): { ledger: Ledger; changed: boolean } {
  const out: Ledger = {};
  let changed = false;
  for (const [k, r] of Object.entries(ledger)) {
    if (r.source === 'scanner' && now - r.at > SCANNER_TTL) changed = true;
    else out[k] = r;
  }
  return { ledger: changed ? out : ledger, changed };
}

/** The records that count: every remembered one but those the player ignores. */
export const counted = (ledger: Ledger, ignored: Ignored): LedgerRecord[] => Object.values(ledger).filter((r) => !ignored[r.coords]);

/**
 * An active mission projected onto its last wave. The collect cost grows by the same amount every
 * wave, so total = now / waves done * all waves. "Wave 2 / 7" is the one on its way: one fewer is
 * done. The total never shrinks: the largest figure ever seen wins (the scanner's included).
 */
export function projectMission(now: { cost: number; lithium: number }, wave: { incoming: number; total: number }, seconds: number, known: LedgerRecord | undefined, at: number): Pick<LedgerRecord, 'cost' | 'lithium' | 'partial' | 'endAt'> {
  const done = wave.total ? Math.max(0, wave.incoming - 1) : 0;
  const scale = wave.total && done ? wave.total / done : 0;
  const cost = Math.max(scale ? Math.round(now.cost * scale) : now.cost, known?.cost ?? 0);
  const lithium = Math.max(scale ? Math.round(now.lithium * scale) : now.lithium, known?.lithium ?? 0);
  return {
    cost,
    lithium,
    partial: !scale && !((known?.cost ?? 0) > now.cost) && !!wave.total && done < wave.total,
    endAt: seconds ? at + seconds * 1000 : (known?.endAt ?? at),
  };
}

/** The missions tab is the full list: write each mission, drop the missions it no longer lists. Scanner records stay. */
export function syncLedger(ledger: Ledger, missions: { coords: string; name: string; cost: number; lithium: number; incoming: number; total: number; seconds: number; totalCost?: number; possible?: Rewards }[], now: number): Ledger {
  const out: Ledger = {};
  for (const [k, r] of Object.entries(ledger)) if (r.source !== 'mission') out[k] = r;
  for (const m of missions) {
    if (!m.coords) continue;
    const known = ledger[m.coords];
    const p = projectMission(m, { incoming: m.incoming, total: m.total }, m.seconds, known, now);
    // The card's details give the whole mission's reward cost and possible rewards: better than the projection.
    const total = m.totalCost ?? 0;
    const value = m.possible ? msu(m.possible) : 0;
    out[m.coords] = {
      coords: m.coords,
      name: m.name || m.coords,
      ...p,
      cost: Math.max(p.cost, total),
      lithium: Math.max(p.lithium, m.possible?.lithium ?? 0),
      partial: p.partial && !total,
      source: 'mission',
      at: now,
      ...(value || known?.msu ? { msu: value || known!.msu } : {}),
    };
  }
  return out;
}

// ---------- the lithium bar over time ----------

export interface Lithium {
  /** In the bar now. */
  now: number;
  perHour: number;
  /** Hours until the resources being converted run out (Infinity = never). */
  stopsIn: number;
  /** Storage: production stops when the bar is this full (Infinity = unknown). Rewards may go over it. */
  cap: number;
}

export interface Due {
  h: number;
  /** Cost minus lithium back. */
  net: number;
  record: LedgerRecord;
}

/** Each anomaly as a checkpoint, hours from now (one already over is due now), earliest first. */
export function dueList(records: LedgerRecord[], now: number): Due[] {
  return records.map((r) => ({ h: Math.max(0, (r.endAt - now) / HOUR), net: (r.cost || 0) - (r.lithium || 0), record: r })).sort((a, b) => a.h - b.h);
}

/**
 * The bar `h` hours from now: lithium now, plus production (until the conversion runs dry, and only
 * while the storage is not full), minus each anomaly's net cost at its own end.
 */
export function poolAt(l: Lithium, due: Due[], h: number): number {
  let pool = l.now;
  let t = 0;
  const run = (to: number) => {
    const hours = Math.max(0, Math.min(to, l.stopsIn) - Math.min(t, l.stopsIn));
    if (hours > 0 && l.perHour > 0 && pool < l.cap) pool = Math.min(l.cap, pool + l.perHour * hours);
    t = Math.max(t, to);
  };
  for (const d of due) {
    if (d.h > h) break;
    run(d.h);
    pool -= d.net;
  }
  run(h);
  return pool;
}

export interface LaunchPlan {
  /** Lithium free for this anomaly at its collection. */
  free: number;
  /** Waves that lithium pays for (the cost is split evenly over the waves, as the rewards are). */
  covered: number;
  waves: number;
  due: LedgerRecord[];
  /** Held back for the anomalies under way. */
  reserved: number;
  /** Rewards of the covered waves, in MSU. */
  msu: number;
  /** Hours from now to launch so that all waves are covered (that late or later); null = never (production stops first). */
  wait: number | null;
}

/**
 * Launching now and collecting at the end. Every anomaly already taken on is paid when IT ends, so
 * the lithium free for this one is the LOWEST the bar would go from this one's collection onwards.
 * This one's own lithium back arrives with its collection: it helps the later checkpoints, it cannot
 * pay for itself. The card's own coordinates are left out, should a record for it exist.
 */
export function launchPlan(card: { cost: number; lithium: number; msu: number }, hours: number, waves: number, l: Lithium, records: LedgerRecord[], ownCoords: string, now: number): LaunchPlan | null {
  // Without production (conversion idle) the plan still holds: the bar only goes down.
  if (!(hours > 0) || !(waves > 0) || !card.cost) return null;
  const due = dueList(records.filter((r) => r.coords !== ownCoords), now);
  const freeAt = (h: number) => Math.min(poolAt(l, due, h), ...due.filter((d) => d.h > h).map((d) => poolAt(l, due, d.h) + card.lithium));
  const free = freeAt(hours);
  const covered = Math.max(0, Math.min(waves, Math.floor(free / (card.cost / waves))));
  // freeAt only grows with a later collection (a minimum over fewer checkpoints): the earliest launch
  // that covers everything is found by halving. Past the last checkpoint, the end of the conversion
  // and a full storage nothing changes any more: if it is not enough there, it never is.
  let wait: number | null = 0;
  if (free < card.cost) {
    const totalNet = due.reduce((s, d) => s + d.net, 0);
    const last = due.length ? due[due.length - 1]!.h : 0;
    const producing = l.perHour > 0 && l.stopsIn > 0;
    const fill = producing && Number.isFinite(l.cap) ? last + l.cap / l.perHour : 0;
    const need = !producing ? 0 : Number.isFinite(l.stopsIn) ? l.stopsIn : (card.cost + totalNet - l.now) / l.perHour;
    const top = Math.max(hours, last, fill, need) + 1;
    if (freeAt(top) < card.cost) wait = null;
    else {
      let lo = hours;
      let hi = top;
      for (let i = 0; i < 40; i++) {
        const mid = (lo + hi) / 2;
        if (freeAt(mid) >= card.cost) hi = mid;
        else lo = mid;
      }
      wait = hi - hours;
    }
  }
  return { free, covered, waves, due: due.map((d) => d.record), reserved: Math.max(0, poolAt(l, [], hours) - free), msu: (card.msu * covered) / waves, wait };
}

/**
 * How many scans the bar can pay now. A scan is paid on the spot, so the lithium free for scans is
 * the lowest the bar would go from now on, every anomaly under way paid at its end. What a scan might
 * find is not known yet, so nothing is reserved for it.
 */
export function scansPossible(l: Lithium, records: LedgerRecord[], scanCost: number, now: number): { cost: number; free: number; count: number } | null {
  if (!scanCost) return null;
  const free = freeLithium(l, records, now);
  return { cost: scanCost, free, count: Math.max(0, Math.floor(free / scanCost)) };
}

/** Lithium free to spend now: the lowest the bar would go from now on, every anomaly under way paid at its end. */
export function freeLithium(l: Lithium, records: LedgerRecord[], now: number): number {
  const due = dueList(records, now);
  return Math.min(poolAt(l, due, 0), ...due.map((d) => poolAt(l, due, d.h)));
}

// ---------- the archive ----------

export interface Collection extends Res3 {
  at: number;
  wave: number;
  waves: number;
  /** Lithium paid. */
  cost: number;
  /** Lithium received. */
  lithium: number;
  other: string[];
  /** Ships received, by id (from a reward report; older collections name them in `other`). */
  ships?: Record<string, number>;
  /**
   * A claim seen at its button (lithium paid, waves): what it paid out counts only from its reward report
   * (orionEvents). Collections without it were written before Future read the reports and count as written.
   */
  note?: boolean;
}

/**
 * The game's reward report (message 76), by the message's id: what an anomaly really paid out, whichever way
 * it was claimed (lithium or dark matter), on any device that opens the inbox. It does not say how much
 * lithium was paid, nor which anomaly beyond its coordinates.
 */
export interface RewardReport extends Res3 {
  at: number;
  /** The anomaly's coordinates. */
  coords: string;
  lithium: number;
  ships: Record<string, number>;
  other: string[];
}

export interface Entry {
  /** The game's own id for the anomaly (data-space-object-id). */
  id: string;
  name: string;
  coords: string;
  level: number;
  stars: number;
  mode: string;
  kind: string;
  spawnedAt: number;
  wave: number;
  waves: number;
  /** The coordinates are the anomaly's own (entries of the Orion Calculator before 1.3.2 lack this). */
  located?: boolean;
  firstSeen: number;
  lastSeen: number;
  status: 'running' | 'collected' | 'expired';
  endedAt: number;
  collections: Collection[];
  /** Known only from the inbox (reward reports, battles): never stored, rebuilt by inferredEntries. */
  inferred?: boolean;
}

export interface Fuel {
  at: number;
  coords: string;
  deut: number;
  mission: number;
}

export interface Battle {
  at: number;
  coords: string;
  entry: string;
  lost: Record<string, number>;
  won: boolean;
  draw: boolean;
  /** Debris left there by the battle (reports read since 1.62.0). */
  debris?: Res3;
}

export interface Archive {
  entries: Record<string, Entry>;
  fuel: Fuel[];
  battles: Record<string, Battle>;
  /** Reward reports by message id. */
  rewards: Record<string, RewardReport>;
}

export const emptyArchive = (): Archive => ({ entries: {}, fuel: [], battles: {}, rewards: {} });

export function loadArchive(raw: Partial<Archive> | null | undefined): Archive {
  return { entries: raw?.entries ?? {}, fuel: raw?.fuel ?? [], battles: raw?.battles ?? {}, rewards: raw?.rewards ?? {} };
}

/** What a mission card says about its anomaly. */
export interface MissionSeen {
  id: string;
  name: string;
  coords: string;
  level: number;
  stars: number;
  mode: string;
  kind: string;
  spawnedAt: number;
  wave: number;
  waves: number;
}

/** The missions tab: each anomaly listed written down or updated; one no longer listed is closed. */
export function syncArchive(archive: Archive, seen: MissionSeen[], now: number): Archive {
  const entries = { ...archive.entries };
  const reported = reportedEntries(archive, now);
  const claimed = (e: Entry) => e.collections.length > 0 || reported.has(e.id);
  const listed = new Set<string>();
  for (const s of seen) {
    if (!s.id) continue;
    listed.add(s.id);
    const old: Entry = entries[s.id] ?? { id: s.id, name: '', coords: '', level: 0, stars: 0, mode: '', kind: '', spawnedAt: 0, wave: 0, waves: 0, firstSeen: now, lastSeen: now, status: 'running', endedAt: 0, collections: [] };
    // Never blank what was known.
    const known = Object.fromEntries(Object.entries(s).filter(([, v]) => v !== '' && v !== 0));
    entries[s.id] = { ...old, ...known, ...(s.coords ? { located: true } : {}), wave: Math.max(old.wave, s.wave), lastSeen: now, status: 'running', endedAt: 0 } as Entry;
  }
  for (const e of Object.values(entries)) {
    if (e.status === 'running' && !listed.has(e.id)) entries[e.id] = { ...e, status: claimed(e) ? 'collected' : 'expired', endedAt: now };
    // Its collection is settled a moment after the card goes, or its report read later.
    else if (e.status === 'expired' && claimed(e)) entries[e.id] = { ...e, status: 'collected' };
  }
  return { ...archive, entries };
}

// ---------- collections ----------

/** "Esperienza delle Forme di vita 15.794" → ['Esperienza delle Forme di vita', 15794]; null without a plain number at the end. */
export function splitCount(text: string): [string, number] | null {
  const m = /^(.*?)\s*(\d[\d.,' ]*)$/.exec(text.replace(/\s+/g, ' ').trim());
  return m && m[1] ? [m[1], Number(m[2]!.replace(/\D/g, '')) || 0] : null;
}

/**
 * Only what was really collected counts, never what the dialog or the card promised: each resource
 * at most what left the card between the click (`before`) and the payout (`after`, null = card gone).
 * Non-resource lines with a plain count likewise; anything else is kept as read.
 */
export function collectedOnly(r: Rewards, before: Rewards | null, after: Rewards | null): Rewards {
  if (!before) return r;
  const out: Rewards = { ...r, other: [] };
  for (const k of ['metal', 'crystal', 'deuterium', 'lithium'] as const) out[k] = Math.min(r[k] || 0, Math.max(0, (before[k] || 0) - (after ? after[k] || 0 : 0)));
  const counts = (list: string[]) =>
    list.reduce<Record<string, number>>((acc, text) => {
      const x = splitCount(text);
      if (x) acc[x[0]] = (acc[x[0]] ?? 0) + x[1];
      return acc;
    }, {});
  const had = counts(before.other);
  const still = after ? counts(after.other) : {};
  for (const text of r.other) {
    const x = splitCount(text);
    if (!x || !(x[0] in had)) {
      out.other.push(text);
      continue;
    }
    const n = Math.min(x[1], Math.max(0, had[x[0]]! - (still[x[0]] ?? 0)));
    if (n) out.other.push(n === x[1] ? text : `${x[0]} ${n}`);
  }
  return out;
}

/** A collect clicked, waiting for the game to pay out. */
export interface Pending {
  at: number;
  /** 'dialog' = Accept in the collect dialog; 'card' = the card's own button (no dialog that day). */
  via: 'dialog' | 'card';
  cost: number;
  rewards: Rewards;
  /** The card's rewards at the click. */
  before: Rewards | null;
  /** What was waiting on the card at the click: collect cost, and rewards in MSU + lithium. */
  cardCost: number;
  cardValue: number;
  wave: number;
  waves: number;
  /** Since when the card is missing from the list (it may only be being redrawn). */
  goneSince?: number;
}
export type PendingMap = Record<string, Pending>;

export const PENDING_TTL = 60_000;
/** A card missing this long is really gone, not being redrawn. */
export const GONE_SETTLE = 3_000;

/** A mission card as the settlement needs it. */
export interface CardState {
  cost: number;
  value: number;
  rewards: Rewards;
}

export const cardValue = (r: Rewards): number => msu(r) + r.lithium;

/**
 * Has the game paid out? Not "the card changed": a wave arriving changes it too. Only what was
 * waiting on the card going DOWN says so, or the card staying gone. A payout becomes a collection of
 * its anomaly; a note nothing came of is forgotten after a minute.
 */
export function settle(pending: PendingMap, archive: Archive, cards: Map<string, CardState>, dialogFor: (id: string) => boolean, now: number): { pending: PendingMap; archive: Archive; changed: boolean } {
  const out: PendingMap = {};
  const entries = { ...archive.entries };
  let changed = false;
  for (const [id, p] of Object.entries(pending)) {
    // A dialog came late after all: the card-button note is not a collection, Accept will be.
    if (p.via === 'card' && dialogFor(id)) {
      changed = true;
      continue;
    }
    const card = cards.get(id);
    if (card) {
      const q = p.goneSince ? (({ goneSince: _g, ...rest }) => rest)(p) : p;
      if (p.goneSince) changed = true;
      const paid = q.cardCost ? card.cost < q.cardCost : card.value < q.cardValue;
      if (!paid) {
        if (now - q.at > PENDING_TTL) changed = true;
        else out[id] = q;
        continue;
      }
    } else {
      if (!p.goneSince) {
        out[id] = { ...p, goneSince: now };
        changed = true;
        continue;
      }
      if (now - p.goneSince < GONE_SETTLE) {
        out[id] = p;
        continue;
      }
    }
    const entry = entries[id];
    if (entry) {
      const r = collectedOnly(p.rewards, p.before, card ? card.rewards : null);
      entries[id] = { ...entry, collections: [...entry.collections, { at: p.at, wave: p.wave, waves: p.waves, cost: p.cost, lithium: r.lithium, metal: r.metal, crystal: r.crystal, deuterium: r.deuterium, other: r.other, note: true }] };
    }
    changed = true;
  }
  return { pending: out, archive: { ...archive, entries }, changed };
}

// ---------- fuel and battles ----------

/** The game's anomaly mission (its own "Send fleet" link on an anomaly card), and deep space as the target type. */
export const ANOMALY_MISSION = 14;
export const DEEP_SPACE = 4;

const MARGIN = 12 * HOUR;

/** The anomaly an event at `coords` / `at` belongs to: the same coordinates host several anomalies over time. */
export function matchEntry(entries: Entry[], coords: string, at: number, now: number): Entry | null {
  const fits = entries.filter((e) => e.coords === coords && at >= (e.spawnedAt || e.firstSeen || 0) - MARGIN && at <= (e.endedAt || now) + MARGIN);
  const start = (e: Entry) => e.spawnedAt || e.firstSeen;
  return fits.sort((a, b) => Math.abs(at - start(a)) - Math.abs(at - start(b)))[0] ?? null;
}

/** A fleet sent: kept when it went to an anomaly (deep space, the anomaly mission, or coordinates the archive knows). */
export function noteFuel(archive: Archive, f: Fuel & { type: number }): Archive | null {
  if (!(f.deut > 0)) return null;
  const known = new Set(Object.values(archive.entries).filter((e) => e.located).map((e) => e.coords));
  if (!(f.type === DEEP_SPACE || f.mission === ANOMALY_MISSION || known.has(f.coords))) return null;
  return { ...archive, fuel: [...archive.fuel, { at: f.at, coords: f.coords, deut: f.deut, mission: f.mission }] };
}

/**
 * A combat report at an anomaly: the player's own ships destroyed in the last round. It counts when
 * it names an archived anomaly by id (the report's defender space object), or falls at its
 * coordinates during its life; a battle on a planet or moon never does.
 */
export function noteBattle(archive: Archive, b: { id: string; at: number; coords: string; targetType?: string; targetId?: string; lost: Record<number, number>; won: boolean; draw: boolean; debris?: Res3 }, now: number): Archive | null {
  if (!b.id || archive.battles[b.id]) return null;
  if (b.targetType && b.targetType !== 'anomaly') return null;
  const byId = b.targetId ? archive.entries[b.targetId] : undefined;
  const entry = byId ?? matchEntry(Object.values(archive.entries).filter((e) => e.located), b.coords, b.at, now);
  // The report itself says it was fought at an anomaly: kept even where this device never saw that anomaly.
  if (!entry && b.targetType !== 'anomaly') return null;
  const entries = entry && !entry.located && b.coords ? { ...archive.entries, [entry.id]: { ...entry, coords: b.coords, located: true } } : archive.entries;
  const lost = Object.fromEntries(Object.entries(b.lost).map(([k, n]) => [k, n]));
  return { ...archive, entries, battles: { ...archive.battles, [b.id]: { at: b.at, coords: b.coords, entry: entry?.id ?? b.targetId ?? '', lost, won: b.won, draw: b.draw, ...(b.debris ? { debris: b.debris } : {}) } } };
}

// ---------- debris harvested at an anomaly ----------

/** A harvest just before the anomaly's own start: the clocks of the device and of the server differ a little. */
const HARVEST_EARLY = 10 * 60_000;
/** A raid at the same coordinates this long before the harvest may have left that debris too. */
const RAID_BEFORE = 48 * HOUR;

/**
 * The harvests at an anomaly told apart from those of the raids (issue 576), worked out each time from what is
 * stored: so it holds for the reports read long ago, for those of another device, and for an anomaly known only
 * later. `unsure`: a raid at the same coordinates may have left that debris; the sizes of the two fields decide,
 * and when they cannot it stays with the raids until the player moves it.
 */
export function splitHarvests(entries: JournalEntry[], archive: Archive, now: number): { rest: JournalEntry[]; orion: { entry: string; e: JournalEntry }[]; unsure: JournalEntry[] } {
  const place = (e: JournalEntry) => e.coords?.replace(/[[\]]/g, '') ?? '';
  const orion: { entry: string; e: JournalEntry }[] = [];
  const unsure: JournalEntry[] = [];
  const harvests = entries.filter((e) => e.kind === 'raid' && e.debris && place(e));
  if (!harvests.length) return { rest: entries, orion, unsure };
  const known = [...Object.values(archive.entries).filter((e) => e.located), ...inferredEntries(archive, now)];
  const raids = entries.filter((e) => e.kind === 'raid' && !e.debris);
  const battles = Object.values(archive.battles);
  for (const e of harvests) {
    const at = place(e);
    const anomaly = matchEntry(known.filter((x) => e.at >= (x.spawnedAt || x.firstSeen || 0) - HARVEST_EARLY), at, e.at, now);
    if (e.side ? e.side.to === 'orion' : anomaly) {
      const near = (x: { at: number }) => x.at <= e.at && e.at - x.at < RAID_BEFORE;
      const rivals = raids.filter((r) => place(r) === at && near(r));
      if (rivals.length || e.side) {
        // Enough debris there for this harvest: null when a report did not say.
        const enough = (fields: (Res3 | undefined)[]) => (fields.length && fields.every(Boolean) ? fields.reduce((n, f) => n + msu(f!), 0) >= msu(e.res) : null);
        const mine = enough(battles.filter((b) => b.coords === at && near(b)).map((b) => b.debris));
        const clear = mine === true && enough(rivals.map((r) => r.field)) === false;
        if (e.side || !clear) unsure.push(e);
        if (!e.side && !clear) continue;
      }
      orion.push({ entry: anomaly?.id ?? '', e });
    } else if (e.side) unsure.push(e);
  }
  const gone = new Set(orion.map((x) => x.e));
  return { rest: entries.filter((e) => !gone.has(e)), orion, unsure };
}

// ---------- reward reports ----------

/** A reward report read in the inbox: kept once by its message id (null when known or empty). */
export function noteReward(archive: Archive, id: string, r: RewardReport): Archive | null {
  if (!id || !r.coords || archive.rewards[id]) return null;
  if (!(r.metal + r.crystal + r.deuterium + r.lithium) && !Object.keys(r.ships).length && !r.other.length) return null;
  return { ...archive, rewards: { ...archive.rewards, [id]: r } };
}

/**
 * How long after its claim the reward report may come: it lands when the rewards reach the planet, 22-32 min
 * later in Nicola's universes (2026-12-22, issue 426), longer from far away.
 */
export const PAIR_WINDOW = 6 * HOUR;
/** A report a little before its claim: the clocks of the device and of the server differ a little. */
const PAIR_EARLY = 2 * 60_000;

/** The anomaly each report belongs to (by coordinates and time; '' when this device never saw it). */
function reportEntry(located: Entry[], r: RewardReport, now: number): string {
  return matchEntry(located, r.coords, r.at, now)?.id ?? '';
}

/** Reports and battles this far apart at the same coordinates belong to different anomalies (twice matchEntry's margin, so their spans never overlap). */
export const INFERRED_GAP = 2 * MARGIN;

/**
 * The anomalies this device never saw on the Orion page but that its inbox tells of: the reward reports and
 * battles no archived anomaly takes, grouped by coordinates, a new one after a gap of INFERRED_GAP. Name,
 * level, stars and type are unknown; "appeared" is the first report or battle. A battle naming the
 * anomaly's id lends it that id, so the anomaly is the same one when the Orion page shows it later.
 */
export function inferredEntries(archive: Archive, now: number): Entry[] {
  const real = Object.values(archive.entries).filter((e) => e.located);
  const free = (coords: string, at: number) => !!coords && !matchEntry(real, coords, at, now);
  const seeds: { at: number; coords: string; id: string; report: boolean }[] = [
    ...Object.values(archive.rewards).filter((r) => free(r.coords, r.at)).map((r) => ({ at: r.at, coords: r.coords, id: '', report: true })),
    ...Object.values(archive.battles).filter((b) => !archive.entries[b.entry] && free(b.coords, b.at)).map((b) => ({ at: b.at, coords: b.coords, id: b.entry, report: false })),
  ].sort((a, b) => a.coords.localeCompare(b.coords) || a.at - b.at);
  const groups: (typeof seeds)[] = [];
  for (const s of seeds) {
    const g = groups[groups.length - 1];
    const last = g?.[g.length - 1];
    if (g && last && last.coords === s.coords && s.at - last.at <= INFERRED_GAP) g.push(s);
    else groups.push([s]);
  }
  return groups.map((g) => {
    const first = g[0]!;
    const last = g[g.length - 1]!;
    const status: Entry['status'] = g.some((s) => s.report) ? 'collected' : now - last.at < INFERRED_GAP ? 'running' : 'expired';
    return {
      id: g.find((s) => s.id)?.id || `inbox:${first.coords}:${first.at}`,
      name: '', coords: first.coords, level: 0, stars: 0, mode: '', kind: '',
      spawnedAt: first.at, wave: 0, waves: 0, located: true, firstSeen: first.at, lastSeen: last.at,
      status, endedAt: status === 'running' ? 0 : last.at, collections: [], inferred: true,
    };
  });
}

/** Anomalies with at least one reward report. */
export function reportedEntries(archive: Archive, now: number): Set<string> {
  const located = Object.values(archive.entries).filter((e) => e.located);
  return new Set(Object.values(archive.rewards).map((r) => reportEntry(located, r, now)).filter(Boolean));
}

/**
 * The collections of an anomaly as they count: each reward report, with the lithium paid and the waves of
 * the claim noted at its button. In order, oldest first: a report takes the oldest note not yet used that was
 * made before it, within PAIR_WINDOW (the rewards fly home, so each report comes some time after its claim,
 * and the claims of one anomaly come home in the order they were made). Notes without a report wait for it;
 * collections written before the reports were read count as written.
 */
function collectionsOf(e: Entry, reports: RewardReport[]): Collection[] {
  const notes = e.collections.filter((c) => c.note);
  const used = new Set<Collection>();
  const out: Collection[] = e.collections.filter((c) => !c.note);
  for (const r of [...reports].sort((a, b) => a.at - b.at)) {
    const note = notes.filter((c) => !used.has(c) && c.at <= r.at + PAIR_EARLY && r.at - c.at <= PAIR_WINDOW).sort((a, b) => a.at - b.at)[0];
    if (note) used.add(note);
    const got = { metal: r.metal, crystal: r.crystal, deuterium: r.deuterium };
    out.push({ at: r.at, wave: note?.wave ?? 0, waves: note?.waves ?? 0, cost: note?.cost ?? 0, lithium: r.lithium || note?.lithium || 0, ...got, other: r.other, ships: r.ships });
  }
  return out;
}

// ---------- per period ----------

export type OrionEvent = { at: number; entry: string } & ({ kind: 'collect'; c: Collection } | { kind: 'fuel'; deut: number } | { kind: 'battle'; lost: Record<string, number> } | { kind: 'debris'; res: Res3 });

/**
 * Every dated event, each tied to its anomaly. A flight to one of the player's own planets is left
 * out unless it carries the anomaly mission (the Orion Calculator before 1.3.2 noted flights home).
 */
export function orionEvents(archive: Archive, home: Set<string>, now: number): OrionEvent[] {
  const inferred = inferredEntries(archive, now);
  const entries = [...Object.values(archive.entries), ...inferred];
  const located = Object.values(archive.entries).filter((e) => e.located);
  // An archived anomaly first; else one known only from the inbox.
  const entryAt = (coords: string, at: number) => (matchEntry(located, coords, at, now) ?? matchEntry(inferred, coords, at, now))?.id ?? '';
  const out: OrionEvent[] = [];
  const byEntry = new Map<string, RewardReport[]>();
  for (const r of Object.values(archive.rewards)) {
    const id = entryAt(r.coords, r.at);
    byEntry.set(id, [...(byEntry.get(id) ?? []), r]);
  }
  for (const e of entries) for (const c of collectionsOf(e, byEntry.get(e.id) ?? [])) out.push({ kind: 'collect', at: c.at, entry: e.id, c });
  // Every report has coordinates (noteReward), so each one has its anomaly: archived, or known from the inbox.
  for (const f of archive.fuel) {
    if (f.mission !== ANOMALY_MISSION && home.has(f.coords)) continue;
    out.push({ kind: 'fuel', at: f.at, entry: entryAt(f.coords, f.at), deut: f.deut });
  }
  for (const b of Object.values(archive.battles)) out.push({ kind: 'battle', at: b.at, entry: archive.entries[b.entry] ? b.entry : entryAt(b.coords, b.at) || b.entry, lost: b.lost });
  return out;
}

/** An anomaly with a collection (its report read, maybe after it left the list) is collected, not expired. */
export function shownStatus(e: Entry, events: OrionEvent[]): Entry['status'] {
  return e.status === 'expired' && events.some((ev) => ev.kind === 'collect' && ev.entry === e.id) ? 'collected' : e.status;
}

export interface OrionTotals {
  collections: number;
  waves: number;
  /** Lithium paid and received. */
  paid: number;
  back: number;
  res: Res3;
  /** Resource rewards in MSU. */
  gain: number;
  other: string[];
  /** Ships received as rewards, by id, and their build cost in MSU. */
  got: Record<string, number>;
  gotN: number;
  gotMsu: number;
  fuel: number;
  fuelMsu: number;
  /** Debris harvested there. */
  debris: Res3;
  battles: number;
  lost: Record<string, number>;
  lostN: number;
  lostMsu: number;
}

export const noTotals = (): OrionTotals => ({ collections: 0, waves: 0, paid: 0, back: 0, res: { metal: 0, crystal: 0, deuterium: 0 }, gain: 0, other: [], got: {}, gotN: 0, gotMsu: 0, fuel: 0, fuelMsu: 0, debris: { metal: 0, crystal: 0, deuterium: 0 }, battles: 0, lost: {}, lostN: 0, lostMsu: 0 });

const unitsMsu = (units: Record<string, number>) => msu(unitsValue(Object.fromEntries(Object.entries(units).map(([k, n]) => [Number(k), n]))));

/**
 * Sums events. A reward line that names a ship (`shipOf`) is a ship received, valued at its build
 * cost like ships lost; any other non-resource reward stays under "other", not valued.
 */
export function orionTotals(events: OrionEvent[], shipOf: (text: string) => { id: number; n: number } | null): OrionTotals {
  const t = noTotals();
  for (const ev of events) {
    if (ev.kind === 'collect') {
      const c = ev.c;
      t.collections++;
      t.waves += c.waves || 0;
      t.paid += c.cost || 0;
      t.back += c.lithium || 0;
      t.res.metal += c.metal || 0;
      t.res.crystal += c.crystal || 0;
      t.res.deuterium += c.deuterium || 0;
      t.gain += msu(c);
      for (const [id, n] of Object.entries(c.ships ?? {})) {
        t.got[id] = (t.got[id] ?? 0) + n;
        t.gotN += n;
        t.gotMsu += unitsMsu({ [id]: n });
      }
      for (const text of c.other ?? []) {
        const ship = shipOf(text);
        if (!ship) {
          t.other.push(text);
          continue;
        }
        t.got[ship.id] = (t.got[ship.id] ?? 0) + ship.n;
        t.gotN += ship.n;
        t.gotMsu += unitsMsu({ [ship.id]: ship.n });
      }
    } else if (ev.kind === 'fuel') {
      t.fuel += ev.deut || 0;
      t.fuelMsu += msu({ metal: 0, crystal: 0, deuterium: ev.deut || 0 });
    } else if (ev.kind === 'debris') {
      for (const k of ['metal', 'crystal', 'deuterium'] as const) t.debris[k] += ev.res[k];
    } else {
      t.battles++;
      for (const [id, n] of Object.entries(ev.lost)) {
        t.lost[id] = (t.lost[id] ?? 0) + n;
        t.lostN += n;
      }
      t.lostMsu += unitsMsu(ev.lost);
    }
  }
  return t;
}

/** Rewards + ships received + debris − ships lost − fuel, in MSU (lithium apart). */
export const balance = (t: OrionTotals): number => t.gain + t.gotMsu + msu(t.debris) - t.lostMsu - t.fuelMsu;

/** The same balance by resource: rewards and debris, plus the ships received at their cost, minus the ships lost and the fuel. */
export function balanceRes(t: OrionTotals): Res3 {
  const units = (u: Record<string, number>) => unitsValue(Object.fromEntries(Object.entries(u).map(([k, n]) => [Number(k), n])));
  const got = units(t.got);
  const lost = units(t.lost);
  return {
    metal: t.res.metal + t.debris.metal + got.metal - lost.metal,
    crystal: t.res.crystal + t.debris.crystal + got.crystal - lost.crystal,
    deuterium: t.res.deuterium + t.debris.deuterium + got.deuterium - lost.deuterium - t.fuel,
  };
}

/** Reads "<ship name> <count>" with the names given (longest first, so "Incrociatore da battaglia" is not "Incrociatore"). */
export function shipMatcher(names: [number, string][]): (text: string) => { id: number; n: number } | null {
  const list = names.filter(([, n]) => n).sort((a, b) => b[1].length - a[1].length);
  return (text) => {
    const tx = text.replace(/\s+/g, ' ').trim().toLowerCase();
    const hit = list.find(([, name]) => tx.startsWith(name.toLowerCase()) && !/[a-zà-ÿ]/i.test(tx.charAt(name.length)));
    if (!hit) return null;
    const n = Number(tx.slice(hit[1].length).replace(/\D/g, '')) || 0;
    return n ? { id: hit[0], n } : null;
  };
}

/** "Other" with the same reward added up; a line without a plain number listed once with ×count. */
export function otherSummary(list: string[], locale: string): string {
  const sums = new Map<string, { n: number; times: number; counted: boolean }>();
  for (const text of list) {
    const x = splitCount(text);
    const key = x ? x[0] : text.replace(/\s+/g, ' ').trim();
    const cur = sums.get(key) ?? { n: 0, times: 0, counted: !!x };
    if (x) cur.n += x[1];
    cur.times++;
    sums.set(key, cur);
  }
  return [...sums].map(([name, v]) => (v.counted ? `${name} ${v.n.toLocaleString(locale)}` : name + (v.times > 1 ? ` ×${v.times}` : ''))).join(', ');
}

// ---------- the Orion Calculator's own data ----------

/**
 * One-time copy of what the Orion Calculator userscript kept in the page's localStorage
 * ("orionArchive.v1", "orionAddons.anomalies", "orionAddons.ignored"): what Future already has wins.
 * Its battles noted before 1.3.2 (no `v`) were fights at home and are left out; its collections keep
 * their resources, the MSU is computed again with Future's rates.
 */
export function importLegacy(cur: { archive: Archive; ledger: Ledger; ignored: Ignored }, old: { archive?: unknown; ledger?: unknown; ignored?: unknown }): { archive: Archive; ledger: Ledger; ignored: Ignored } {
  const a = (old.archive ?? {}) as { entries?: Record<string, Partial<Entry> & { collections?: Partial<Collection>[] }>; fuel?: Partial<Fuel>[]; battles?: Record<string, Partial<Battle> & { v?: number }> };
  const entries = { ...cur.archive.entries };
  for (const [id, e] of Object.entries(a.entries ?? {})) {
    if (entries[id] || !e) continue;
    entries[id] = {
      id,
      name: e.name ?? '',
      coords: e.coords ?? '',
      level: e.level ?? 0,
      stars: e.stars ?? 0,
      mode: e.mode ?? '',
      kind: e.kind ?? '',
      spawnedAt: e.spawnedAt ?? 0,
      wave: e.wave ?? 0,
      waves: e.waves ?? 0,
      ...(e.located ? { located: true } : {}),
      firstSeen: e.firstSeen ?? 0,
      lastSeen: e.lastSeen ?? 0,
      status: e.status === 'collected' || e.status === 'expired' ? e.status : 'running',
      endedAt: e.endedAt ?? 0,
      collections: (e.collections ?? []).map((c) => ({ at: c.at ?? 0, wave: c.wave ?? 0, waves: c.waves ?? 0, cost: c.cost ?? 0, lithium: c.lithium ?? 0, metal: c.metal ?? 0, crystal: c.crystal ?? 0, deuterium: c.deuterium ?? 0, other: c.other ?? [] })),
    };
  }
  const seenFuel = new Set(cur.archive.fuel.map((f) => `${f.at}|${f.coords}`));
  const fuel = [...cur.archive.fuel];
  for (const f of a.fuel ?? []) {
    if (!f.at || !f.coords || seenFuel.has(`${f.at}|${f.coords}`)) continue;
    fuel.push({ at: f.at, coords: f.coords, deut: f.deut ?? 0, mission: f.mission ?? 0 });
  }
  const battles = { ...cur.archive.battles };
  for (const [id, b] of Object.entries(a.battles ?? {})) {
    if (battles[id] || !b?.v) continue;
    battles[id] = { at: b.at ?? 0, coords: b.coords ?? '', entry: b.entry ?? '', lost: b.lost ?? {}, won: !!b.won, draw: !!b.draw };
  }
  const ledger = { ...cur.ledger };
  for (const [k, r] of Object.entries((old.ledger ?? {}) as Ledger)) if (!ledger[k] && r?.coords) ledger[k] = r;
  const ignored = { ...cur.ignored };
  for (const k of Object.keys((old.ignored ?? {}) as Ignored)) ignored[k] = true;
  return { archive: { entries, fuel, battles, rewards: cur.archive.rewards }, ledger, ignored };
}

// ---------- reward model (reverse-engineered by the community, checked on s808: see docs/ORION-NOTES.md) ----------
//   rewards MSU = base × m × level × stars × waves × (1 + (waves − 1) / 51) × mode
//   lithium cost = c × level × stars × waves
// So MSU per lithium does not depend on level or stars: k = MSU / (cost × wave bonus) is a constant of
// the mission type (its name) and mode (PvE / PvP, with the player's class), learned from any card
// whose rewards are all resources.

export const MULT_KEY = 'orion.mult';
/** Learned k by "name|mode". */
export type Mults = Record<string, number>;

export const waveBonus = (waves: number): number => 1 + (Math.max(1, waves) - 1) / 51;
export const multKey = (name: string, mode: string): string => `${name.trim()}|${mode.trim().toLowerCase()}`;

/** The most waves an anomaly has: its wave bonus is then at its highest (+17.6%). */
export const MAX_WAVES = 10;

/**
 * The best MSU per lithium the types learned can give (Nicola, 2026-12-21: «il massimo × ottenibile teorico»): the
 * best k, at the most waves. Level and stars do not change it. Null before any type is learned.
 */
export function maxRatio(mults: Mults): { x: number; name: string; mode: string } | null {
  let best: [string, number] | null = null;
  for (const e of Object.entries(mults)) if (e[1] > 0 && (!best || e[1] > best[1])) best = e;
  if (!best) return null;
  const at = best[0].lastIndexOf('|');
  return { x: best[1] * waveBonus(MAX_WAVES), name: best[0].slice(0, at), mode: best[0].slice(at + 1) };
}

/**
 * Community figure: a ship reward is worth 0.75 of the MSU the same budget would give in resources.
 * (Another guide says 75% of the ships' build cost: the archive values ships really received at
 * their build cost, so the two can be compared once collections come in.)
 */
export const SHIP_RATE = 0.75;

/** The MSU budget of a card, from its learned k; what the resources do not take went to other rewards (ships…). */
export function budgetOf(k: number | undefined, cost: number, waves: number, r: Rewards): { budget: number; extra: number } | null {
  if (!k || !cost || !waves) return null;
  const budget = k * cost * waveBonus(waves);
  return { budget, extra: Math.max(0, budget - msu(r)) };
}

/**
 * What each type really paid per lithium (before the wave bonus), by "name|mode": the resources and the ships at
 * their build cost of the claims whose rewards were read from a reward report; the typical claim, the median, so
 * one lucky claim does not move it (Nicola, 2026-12-22). It values the cards no budget can, those that give only
 * ships (the hunting squadrons: light fighters in a random number; Nicola, 2026-12-21), and from TRUST_CLAIMS on
 * it is the type's value, before what the scanner's offers promise: the Missione Caos pays about twice its offer.
 * `toNow` carries each claim to what it would pay today (engines/orion-yield.ts).
 */
export function paidRates(archive: Archive, now: number, toNow: (mode: string, at: number) => number = () => 1): Record<string, { k: number; n: number }> {
  const ks: Record<string, number[]> = {};
  // The claims joined to their reward reports, as the journal counts them: the ships are in the reports (issue 384).
  for (const ev of orionEvents(archive, new Set(), now)) {
    const e = archive.entries[ev.entry];
    if (ev.kind !== 'collect' || !e?.name || !ev.c.ships || !ev.c.cost) continue;
    (ks[multKey(e.name, e.mode)] ??= []).push(((msu(ev.c) + unitsMsu(ev.c.ships)) / (ev.c.cost * waveBonus(e.waves))) * toNow(e.mode, ev.c.at));
  }
  return Object.fromEntries(Object.entries(ks).map(([key, x]) => [key, { k: median(x), n: x.length }]));
}

/** The middle value; of an even count, the mean of the middle two. */
export const median = (xs: number[]): number => {
  const s = [...xs].sort((a, b) => a - b);
  const mid = s.length >> 1;
  return s.length % 2 ? s[mid]! : (s[mid - 1]! + s[mid]!) / 2;
};

/** Claims of a type from which what it really paid is its value, before its offers (Nicola, 2026-12-22). */
export const TRUST_CLAIMS = 3;

/**
 * The best each type can give, for the theoretical best: what its offers promise, or what it really paid where there
 * are TRUST_CLAIMS claims of it and that is more (the Missione Caos pays about twice its offer; Nicola, 2026-12-22).
 */
export function trustedMults(mults: Mults, rates: Record<string, { k: number; n: number }>): Mults {
  const out = { ...mults };
  for (const [key, r] of Object.entries(rates)) if (r.n >= TRUST_CLAIMS && r.k > (out[key] ?? 0)) out[key] = r.k;
  return out;
}

/**
 * A mission's value from what its done waves left to collect: the resources and the ships named on the
 * card (at their build cost, as the archive counts ships received), for the lithium they cost now; the
 * whole mission carried at the same MSU per lithium (`wholeCost` 0 or not above `nowCost`: what is
 * waiting is the whole). Null when nothing waiting has a cost or a value.
 */
export function fromWaves(now: Rewards, nowCost: number, wholeCost: number, shipOf: (text: string) => { id: number; n: number } | null): { now: number; whole: number } | null {
  if (!nowCost) return null;
  const units: Record<number, number> = {};
  for (const text of now.other) {
    const s = shipOf(text);
    if (s) units[s.id] = (units[s.id] ?? 0) + s.n;
  }
  const value = msu(now) + msu(unitsValue(units));
  if (!value) return null;
  return { now: value, whole: wholeCost > nowCost ? (value * wholeCost) / nowCost : value };
}

/** What a mission really gave so far: the waves ready to collect and those already claimed (their reward reports). */
export interface RealValue {
  msu: number;
  cost: number;
  /** The whole mission, the waves to come at this same mission's yield. */
  whole: number;
  /** Waves whose value is real, of `total`; `all`: none is left to estimate. */
  waves: number;
  total: number;
  all: boolean;
}

/**
 * A mission's own waves pay the same per lithium (docs/ORION-NOTES.md: paid and received in proportion), while its
 * type's yield moves with the player's bonuses: once a wave is known, it says more than any estimate of the type.
 */
export function realValue(parts: { msu: number; cost: number; res?: number }[], wholeCost: number, total: number, rest?: (cost: number, res: number) => number | null): RealValue | null {
  const cost = parts.reduce((s, p) => s + p.cost, 0);
  const value = parts.reduce((s, p) => s + p.msu, 0);
  if (!cost || !value) return null;
  // The game rounds each wave's cost: a few lithium short is still the whole.
  const all = cost >= wholeCost * 0.999;
  const waves = all ? total : Math.min(Math.max(total - 1, 0), Math.max(1, Math.round((cost / wholeCost) * total)));
  // The waves to come: what the card still promises, when it can be valued; else as the ones done.
  const left = all ? 0 : rest?.(wholeCost - cost, parts.reduce((s, p) => s + (p.res ?? 0), 0)) ?? ((value * wholeCost) / cost - value);
  return { msu: value, cost, whole: value + left, waves, total, all };
}

/** One reward of a mission, as its folded card shows it. */
export interface Prize {
  kind: 'metal' | 'crystal' | 'deuterium' | 'lithium' | RewardKind | 'ship' | 'other';
  span: Span;
  /** A ship's id; a reward Future has no figure for, as the game names it. */
  id?: number;
  name?: string;
  /** In MSU; 0 for what has no MSU value (artifacts, experience, items). */
  msu: number;
}

/**
 * The rewards one by one, the one worth most first; those without an MSU value after, in the game's order.
 * `rest`: what the mission's estimate leaves for its random ships, which the page only counts.
 */
export function prizesOf(r: Rewards, shipOf: (text: string) => { id: number; n: number } | null, rest = 0): Prize[] {
  const one = (n: number): Span => ({ min: n, max: n });
  const out: Prize[] = [];
  for (const kind of ['metal', 'crystal', 'deuterium'] as const) if (r[kind]) out.push({ kind, span: one(r[kind]), msu: msu({ metal: 0, crystal: 0, deuterium: 0, [kind]: r[kind] }) });
  const kinds = REWARD_KINDS.filter((k) => r[k]?.max);
  for (const kind of kinds) out.push({ kind, span: r[kind]!, msu: kind === 'ships' ? rest : 0 });
  if (r.lithium) out.push({ kind: 'lithium', span: one(r.lithium), msu: 0 });
  for (const text of r.rest ?? (kinds.length ? [] : r.other)) {
    const s = shipOf(text);
    if (s) {
      const same = out.find((p) => p.id === s.id);
      const value = unitsMsu({ [s.id]: s.n });
      if (same) {
        same.span = one(same.span.max + s.n);
        same.msu += value;
      } else out.push({ kind: 'ship', id: s.id, span: one(s.n), msu: value });
    } else {
      const m = /^(.*?)\s*([\d.,\s]+)$/.exec(text);
      const n = Number(m?.[2]!.replace(/\D/g, '')) || 0;
      out.push({ kind: 'other', name: n ? m![1]! : text, span: one(n), msu: 0 });
    }
  }
  return out.map((p, i) => ({ p, i })).sort((a, b) => b.p.msu - a.p.msu || a.i - b.i).map((x) => x.p);
}

/** What each anomaly already paid, by its id: the claims whose reward report was read, ships at their build cost. */
export function claimedValues(archive: Archive, now: number): Record<string, { msu: number; cost: number; res: number }> {
  const out: Record<string, { msu: number; cost: number; res: number }> = {};
  for (const ev of orionEvents(archive, new Set(), now)) {
    if (ev.kind !== 'collect' || !ev.c.ships || !ev.c.cost) continue;
    const o = (out[ev.entry] ??= { msu: 0, cost: 0, res: 0 });
    o.msu += msu(ev.c) + unitsMsu(ev.c.ships);
    o.cost += ev.c.cost;
    o.res += msu(ev.c);
  }
  return out;
}

/**
 * What the waves to come are worth, for `cost` lithium and with `res` MSU of resources already received: the resources
 * the card still promises are exact, the rest of the budget is ships at their rate (a wave gives either). Checked on
 * 9 claims of «Missione Caos» (2026-12-26). Null when the ships cannot be valued.
 */
export function restValue(possible: Rewards, budget: number | null, rate: number, wholeCost: number, cost: number, res: number): number | null {
  const left = Math.max(0, msu(possible) - res);
  if (!possible.other.length) return left;
  if (!budget || !wholeCost) return null;
  return left + Math.max(0, (budget * cost) / wholeCost - left) * rate;
}

/** Lithium per hour of an anomaly scanner at `level` while converting: floor(15.36 × L × 1.1^L × economy speed). */
export const iasProduction = (level: number, economy: number): number => (level > 0 ? Math.floor(15.36 * level * 1.1 ** level * economy) : 0);

// ---------- delivery anomalies ----------
// The game: "send only cargo ships … a cargo capacity at least equal to the incoming fleet's". The waves
// of a delivery are NPC cargo fleets: what each needs is that fleet's capacity (base, with its bonus).

/** Base cargo capacity per ship id (the game's ship data). */
export const BASE_CARGO: Record<number, number> = { 202: 5_000, 203: 25_000, 204: 50, 205: 100, 206: 800, 207: 1_500, 208: 7_500, 209: 20_000, 210: 5, 211: 500, 213: 2_000, 214: 1_000_000, 215: 750, 217: 0, 218: 10_000, 219: 10_000 };

/** Cargo capacity of an incoming NPC fleet (each ship at its base capacity, with its cargo bonus). */
export function fleetCapacity(ships: Record<string, { amount?: number; cargo?: number }> | undefined): number {
  let total = 0;
  for (const [id, x] of Object.entries(ships ?? {})) total += (x.amount ?? 0) * (BASE_CARGO[Number(id)] ?? 0) * (1 + (x.cargo ?? 0));
  return Math.ceil(total);
}

/** Ships of a type to carry `capacity` (0 when the ship carries nothing). */
export const shipsFor = (capacity: number, perShip: number): number => (perShip > 0 ? Math.ceil(capacity / perShip) : 0);

// ---------- ranking: what the player prefers ----------

export const SORT_KEY = 'orion.sort';
/** Future's figures hidden on the Orion pages: the lithium box down to its head line, the cards as the game draws them
 * (Nicola, 2026-12-09: they filled the page when he only wanted to see the missions). */
export const FOLD_KEY = 'orion.folded';
/**
 * How an anomaly's MSU per lithium stands against the best one: the verdict's colour on the Orion page (tag, ranking)
 * and in the journal. Three quarters of the best or more is top, half good, three tenths fair, less poor.
 */
export type ShareTier = 'top' | 'good' | 'fair' | 'poor';
export const shareTier = (share: number): ShareTier => (share >= 0.75 ? 'top' : share >= 0.5 ? 'good' : share >= 0.3 ? 'fair' : 'poor');

/** Whether the ranking board of the scanner's offers is open in the lithium box. */
export const BOARD_KEY = 'orion.board';
/**
 * lithium: MSU per lithium (the default); hour: MSU per hour of the mission (back 2026-12-21, scanner only); rarity: the
 * rarest type first (data/orion-rarity.ts); else that reward per lithium. A saved 'mission' (its old name) falls back to lithium.
 */
export type SortBy = 'lithium' | 'hour' | 'rarity' | 'metal' | 'crystal' | 'deuterium' | RewardKind;
export const SORTS: readonly SortBy[] = ['lithium', 'hour', 'rarity', 'metal', 'crystal', 'deuterium', 'ships', 'artifacts', 'experience'];
export const sortOf = (v: unknown): SortBy => (SORTS.includes(v as SortBy) ? (v as SortBy) : 'lithium');

/** How much of one kind a list of rewards holds (a range counts as its middle). */
export const amountOf = (r: Rewards, k: Exclude<SortBy, 'lithium' | 'hour' | 'rarity'>): number => (k === 'metal' || k === 'crystal' || k === 'deuterium' ? r[k] : spanMid(r[k]));

/**
 * The figure a card is ranked by, null when it has none (no such reward, no cost, a type of unknown rarity, no
 * length): those go after the others. A kind is ranked like the main index, per unit of lithium the redemption
 * costs; one whose lithium back covers the cost comes first. `hour`: MSU per hour of the mission (`hours` long).
 */
export function rankMetric(by: SortBy, p: Profit, r: Rewards, oneIn: number | null, hours = 0): number | null {
  if (by === 'lithium') return p.index >= 0 ? p.index : null;
  if (by === 'rarity') return oneIn;
  if (by === 'hour') return hours > 0 && p.msu ? p.msu / hours : null;
  const amount = amountOf(r, by);
  if (!amount || p.index < 0) return null;
  if (p.free) return 1e18 + amount;
  return amount / p.net;
}

/** Best first: the cards with the figure, highest first; the rest after, by the main index. */
export const byRank = (a: { metric: number | null; index: number }, b: { metric: number | null; index: number }): number =>
  (b.metric !== null ? 1 : 0) - (a.metric !== null ? 1 : 0) || (b.metric ?? 0) - (a.metric ?? 0) || b.index - a.index;

// ---------- the missions under way, summed ----------

export interface MissionsTotal extends Res3 {
  count: number;
  lithium: number;
  ships: Span;
  artifacts: Span;
  experience: Span;
  /** The lithium all the redemptions cost. */
  cost: number;
  /** The resources in MSU, and the other rewards valued from the learned budgets (SHIP_RATE). */
  msu: number;
  extraMsu: number;
  /** Missions with rewards beyond resources whose value could not be estimated (type not learned yet). */
  unvalued: number;
}

/** The whole missions on the page: their possible rewards and costs added up. `extra`: each one's estimate (null when it cannot be made). */
export function missionsTotal(list: { rewards: Rewards; cost: number; extra: number | null }[]): MissionsTotal {
  const t: MissionsTotal = { count: list.length, metal: 0, crystal: 0, deuterium: 0, lithium: 0, ships: { min: 0, max: 0 }, artifacts: { min: 0, max: 0 }, experience: { min: 0, max: 0 }, cost: 0, msu: 0, extraMsu: 0, unvalued: 0 };
  for (const m of list) {
    for (const k of ['metal', 'crystal', 'deuterium', 'lithium'] as const) t[k] += m.rewards[k];
    for (const k of REWARD_KINDS) {
      t[k].min += m.rewards[k]?.min ?? 0;
      t[k].max += m.rewards[k]?.max ?? 0;
    }
    t.cost += m.cost;
    t.msu += msu(m.rewards);
    if (m.extra !== null) t.extraMsu += m.extra;
    else if (m.rewards.other.length) t.unvalued++;
  }
  return t;
}
