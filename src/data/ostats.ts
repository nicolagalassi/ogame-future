/**
 * OStats' highscore at midnight (https://ostats.eu, «Past highscore»): every player's total points at
 * OStats' last hourly reading before today's midnight, for the points made today on the highscore page.
 * Asked by Nicola (2026-12-03) in place of PTRE's snapshot, once the player has saved a key of their own.
 *
 * COMPLIANCE (AGENTS.md §1.9, §6): read only while the player has the highscore page open (reason
 * 'user-view'), without cookies. Only the universe code and the midnight time are sent; the player's own
 * key goes in the Authorization header, never in the address (the network log shows addresses). OStats'
 * data is public: it comes from Gameforge's public API.
 *
 * Budget (a key has 100,000 units a month and 60 calls a minute; this call costs 20 units): at most one
 * answered call a day per universe, kept until the next midnight; after a refusal, no new try for an hour.
 */
import { OSTATS_API, type NetworkGuard } from '../core/guard';
import type { Store } from '../core/storage';
import { ostatsUniverse } from '../modules/footer-links';
import type { PtreRanks } from './ptre';

/** The player's personal OStats API key (Settings › OStats): like a password, never in a backup (core/backup). */
export const OSTATS_KEY = 'ostats.key';
/** The last midnight reading, kept until the next midnight. */
export const OSTATS_MIDNIGHT = 'ostats.midnight';
/** The last refused or empty call: no new try before an hour has gone. */
export const OSTATS_MISS = 'ostats.miss';
const RETRY = 3_600_000;

export interface OstatsMidnight extends PtreRanks {
  /** The midnight asked for (ms). */
  midnight: number;
}

/** A key as OStats issues them ("osk_" then letters, digits, "-" or "_"), or null. */
export function normalOstatsKey(text: string): string | null {
  const key = text.trim();
  return /^osk_[\w-]{16,}$/.test(key) ? key : null;
}

export const ostatsKeyOf = (store: Store): string | null => normalOstatsKey(store.get<string>(OSTATS_KEY, ''));

/** Today's midnight in the player's time zone (ms). */
export const midnightOf = (now: number): number => {
  const d = new Date(now);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
};

/** OStats' "2026-12-02 22:17:12.617" (UTC, no zone written) or an ISO time → ms. */
const utc = (s: unknown): number => (typeof s === 'string' && s ? Date.parse(/[zZ]$|[+-]\d\d:?\d\d$/.test(s) ? s : `${s.replace(' ', 'T')}Z`) : NaN);

export function parseOstatsSnapshot(json: unknown, midnight: number, readAt: number): OstatsMidnight | null {
  const d = (json ?? {}) as { ok?: unknown; capturedAt?: unknown; entries?: { id?: unknown; score?: unknown }[] };
  if (d.ok !== true || !Array.isArray(d.entries) || !d.entries.length) return null;
  const scores: Record<string, number> = {};
  for (const e of d.entries) {
    const id = String(e.id ?? '');
    const score = Number(e.score);
    if (/^\d+$/.test(id) && Number.isFinite(score)) scores[id] = score;
  }
  const at = utc(d.capturedAt);
  return Object.keys(scores).length && Number.isFinite(at) ? { readAt, at, midnight, scores } : null;
}

/**
 * The points at midnight for this universe: the stored reading when it is today's, otherwise one call
 * to OStats. Null without a key, on a universe OStats does not know, or when OStats refuses: the
 * highscore page then falls back to PTRE.
 */
export async function ostatsMidnight(deps: { guard: NetworkGuard; store: Store; host: string; now?: number }): Promise<OstatsMidnight | null> {
  const key = ostatsKeyOf(deps.store);
  const uni = ostatsUniverse(deps.host);
  if (!key || !uni) return null;
  const now = deps.now ?? Date.now();
  const midnight = midnightOf(now);
  const stored = deps.store.get<OstatsMidnight | null>(OSTATS_MIDNIGHT, null);
  if (stored?.midnight === midnight) return stored;
  const miss = deps.store.get<{ midnight: number; at: number } | null>(OSTATS_MISS, null);
  if (miss?.midnight === midnight && now - miss.at < RETRY) return null;
  const query = new URLSearchParams({ category: '1', type: '0', at: new Date(midnight).toISOString() });
  const res = await deps.guard.request(`${OSTATS_API}${uni}/highscore-snapshot?${query}`, 'user-view', { headers: { Authorization: `Bearer ${key}` } }).catch(() => null);
  const fresh = res?.ok ? parseOstatsSnapshot(await res.json().catch(() => null), midnight, now) : null;
  if (!fresh) {
    deps.store.set(OSTATS_MISS, { midnight, at: now });
    return null;
  }
  deps.store.set(OSTATS_MIDNIGHT, fresh);
  deps.store.delete(OSTATS_MISS);
  return fresh;
}
