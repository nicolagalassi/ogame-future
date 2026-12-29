/**
 * Production queues per planet/moon (buildings, research, shipyard, lifeform), read from
 * the game's productionqueue component, the same source tolerated OGLight uses.
 *
 * COMPLIANCE: one background call per page load at most, through the guard with reason
 * 'page-load' and no cp parameter (AGENTS.md §4); never repeated on a timer. It is also
 * skipped when the last reading is under a minute old (OGLight waits 10 s).
 */
import type { NetworkGuard, CallReason } from '../core/guard';
import type { Store } from '../core/storage';
import type { PageBoxes } from '../engines/planner';

export type QueueKind = 'building' | 'research' | 'ship' | 'lfbuilding' | 'lfresearch';

export interface QueueItem {
  kind: QueueKind;
  name: string;
  /** Target level; for the shipyard (ships and defences) the amount ordered, as the game shows it. */
  level: number;
  /** End time, ms since epoch (server clock). */
  end: number;
  /** The second shipyard (the game's "Cantiere Spaziale Mecha"), a queue of its own beside the first. */
  mecha?: true;
}

export interface QueueSnapshot {
  at: number;
  bodies: Record<string, QueueItem[]>;
}

export const QUEUES_KEY = 'queues';
export const PRODUCTION_QUEUE_PATH = '/game/index.php?page=ajax&component=productionqueue&ajax=1';
export const QUEUE_MIN_INTERVAL_MS = 60_000;

/** Order used for stripes and tooltips. */
export const QUEUE_KINDS: QueueKind[] = ['building', 'lfbuilding', 'research', 'lfresearch', 'ship'];

const SELECTORS: [QueueKind, string, boolean?][] = [
  ['building', 'building'],
  ['research', 'research'],
  ['ship', 'ship'],
  ['ship', 'ship_2nd', true],
  ['lfbuilding', 'lifeformBuilding'],
  ['lfresearch', 'lifeformResearch'],
];

export function parseProductionQueue(html: string, ids: number[], now: number): QueueSnapshot {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const bodies: Record<string, QueueItem[]> = {};
  for (const id of ids) {
    const items: QueueItem[] = [];
    const seen = new Set<Element>();
    for (const [kind, cls, mecha] of SELECTORS) {
      const time = doc.querySelector(`time.${cls}${id}`);
      // One element of the game is one queue, even if it carried both shipyards' classes.
      if (!time || seen.has(time)) continue;
      seen.add(time);
      // Research runs once for the account: the game shows it in its own box (`.planetQueues.research`,
      // name in `.researchName`, "Livello: 26"), not in a `.productionDetails` (seen on s277-it, 2026-12-06).
      const details = time.closest('.productionDetails') ?? time.closest('.planetQueues');
      const name = (details?.querySelector('.productionName') ?? details?.querySelector('.researchName'))?.childNodes[0]?.textContent?.trim() ?? '';
      const listed = Number(details?.querySelector('.productionLevel')?.textContent?.replace(/\D/g, '') || 0);
      // For a lifeform research the game lists the level it starts from: "(11)" while level 12 is running
      // (s284-it, 2026-12-27). The other kinds list the level being built.
      const level = kind === 'lfresearch' && details?.querySelector('.productionLevel') ? listed + 1 : listed;
      const end = Number(time.getAttribute('data-end')) * 1000;
      if (Number.isFinite(end) && end > 0) items.push(mecha ? { kind, name, level, end, mecha } : { kind, name, level, end });
    }
    bodies[String(id)] = items;
  }
  return { at: now, bodies };
}

/**
 * The queues without what the player's page, loaded after they were read, no longer shows under way: a build just
 * cancelled is not running, though the last reading says so. The same snapshot when nothing changes.
 */
export function withoutCancelled(snap: QueueSnapshot, page: PageBoxes): QueueSnapshot {
  if (snap.at >= page.at) return snap;
  let changed = false;
  const bodies: Record<string, QueueItem[]> = {};
  for (const [body, items] of Object.entries(snap.bodies)) {
    bodies[body] = items.filter((i) => {
      const box = i.kind !== 'ship' && (i.kind === 'research' || body === String(page.bodyId)) ? page.boxes[i.kind] : undefined;
      // One level less is the same build: the game lists some kinds by the level they start from.
      const on = !box || (box.running !== null && [i.level, i.level + 1].includes(box.running.level));
      if (!on) changed = true;
      return on;
    });
  }
  return changed ? { ...snap, bodies } : snap;
}

/** i18n key naming the queue: "Cantiere" or, for the second shipyard, "Mecha". */
export const queueKindKey = (i: QueueItem): string => (i.mecha ? 'queue.shipMecha' : `queue.${i.kind}`);

/** "Metal Mine → 31" or "42.171× Light Laser". */
export const queueLabel = (i: QueueItem, locale: string): string =>
  i.kind === 'ship' ? `${i.level ? `${i.level.toLocaleString(locale)}× ` : ''}${i.name}` : `${i.name}${i.level ? ` → ${i.level}` : ''}`;

/** Kinds still running at `now`, in display order. */
export function activeItems(items: QueueItem[] | undefined, now: number): QueueItem[] {
  return (items ?? [])
    .filter((i) => i.end > now)
    .sort((a, b) => QUEUE_KINDS.indexOf(a.kind) - QUEUE_KINDS.indexOf(b.kind));
}

export interface QueueDeps {
  guard: NetworkGuard;
  store: Store;
  ids: number[];
  now?: () => number;
}

async function fetchQueues(deps: QueueDeps, reason: CallReason): Promise<QueueSnapshot> {
  const now = deps.now ?? (() => Date.now());
  const response = await deps.guard.request(PRODUCTION_QUEUE_PATH, reason);
  const snapshot = parseProductionQueue(await response.text(), deps.ids, now());
  deps.store.set(QUEUES_KEY, snapshot);
  return snapshot;
}

/** Page load only: returns the stored queues, reading them again when older than a minute. */
export async function loadQueuesOnPageLoad(deps: QueueDeps): Promise<QueueSnapshot | null> {
  const now = (deps.now ?? (() => Date.now()))();
  const stored = deps.store.get<QueueSnapshot | null>(QUEUES_KEY, null);
  if (stored && now - stored.at < QUEUE_MIN_INTERVAL_MS) return stored;
  return fetchQueues(deps, 'page-load');
}

/** For the Sync button only. */
export function syncQueuesOnUserClick(deps: QueueDeps): Promise<QueueSnapshot> {
  return fetchQueues(deps, 'user-sync');
}
