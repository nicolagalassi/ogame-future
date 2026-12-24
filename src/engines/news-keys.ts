/**
 * The journal, the history and Orion's archive grow for years, and one expedition more changes the whole value.
 * So the whole goes to the other devices once a day, and in between only what is new travels, in a small key per
 * device and statistic, `synced.new.<device>.<statistic>`. It has two parts, each in the statistic's own shape:
 * `fresh`, the records the whole on the server lacks, and `edits`, those of the last day it has, which can still
 * change. An edit only updates a record that is there: one the player deleted elsewhere does not come back with it.
 *
 * Each device writes only its own, so two never clash; the others join its records into their own statistic when it
 * arrive (engines/merge). A Future without this file carries the key along
 * untouched and gets the same records with the whole.
 *
 * Nothing here decides that a record is on the server: the daily whole goes through as ever (engines/sync-plan).
 *
 * COMPLIANCE (AGENTS.md §1.9): local data only, no network.
 */
import type { Erased } from './erased';
import { JOURNAL_KEY, KEEP_MS, MAX_ENTRIES } from './expeditions';
import { mergeStored } from './merge';
import { DELETED, hashOf, isKept, only, records, shortName, timeOf, type BaseEntry } from './sync-plan';

const NEWS = /^(future:[^:]+:\d+:)synced\.new\.[a-z0-9]+\.(.+)$/;
export const newsName = (name: string, device: string): string => name.replace(/^(future:[^:]+:\d+:)/, `$1synced.new.${device}.`);
/** The statistic a news key belongs to; null for any other key. */
export function newsOf(name: string): string | null {
  const m = NEWS.exec(name);
  return m && isKept(m[1]! + m[2]!) ? m[1]! + m[2]! : null;
}
export interface News {
  fresh: unknown;
  edits: unknown;
}
const loadNews = (v: unknown): News => (v && typeof v === 'object' ? { fresh: (v as News).fresh, edits: (v as News).edits } : { fresh: null, edits: null });

const DAY = 24 * 3_600_000;
/** More records than this are no news: the whole goes. */
const MOST = 400;

/**
 * Deletions count by id only: whoever empties a statistic lists the news they had seen (noteErased). The moment alone
 * would also take a report the other device had logged and they never saw.
 */
const stands = (name: string, id: string, erased: Erased): boolean => erased[shortName(name)]?.[id] === undefined;

/**
 * What this device has to tell of a statistic. `before`: what it told last; `others`: what the other
 * devices told, not repeated here. null when the whole has to go: never sent, too much is new, or records are
 * missing here (the full look tells a loss from a deletion).
 */
export function newsToTell(name: string, value: unknown, base: BaseEntry | undefined, before: unknown, others: unknown[], erased: Erased, now: number): News | null {
  if (!base?.ids || base.h === DELETED || base.at === undefined) return null;
  const here = records(name, value) ?? {};
  const ids = Object.keys(here);
  const agreed = new Set(base.ids);
  let shared = 0;
  const fresh = new Set<string>();
  const edits = new Set<string>();
  const since = base.at - DAY;
  const told = others.map(loadNews).flatMap((o) => [records(name, o.fresh) ?? {}, records(name, o.edits) ?? {}]);
  let oldest = Infinity;
  for (const id of ids) {
    const at = timeOf(here[id]);
    if (at) oldest = Math.min(oldest, at);
    const known = agreed.has(id);
    if (known) shared++;
    if ((known && at < since) || told.some((t) => Object.hasOwn(t, id) && hashOf(t[id]) === hashOf(here[id]))) continue;
    (known ? edits : fresh).add(id);
  }
  // A full journal drops its oldest report at each new one: only there is a missing record no reason to look.
  const trims = shortName(name) === JOURNAL_KEY && (ids.length >= MAX_ENTRIES || oldest < now - KEEP_MS + 30 * DAY);
  if (shared < agreed.size && !trims) return null;
  // Told before and gone from here, not yet in the whole: the browser lost it, this may be its only copy.
  const last = loadNews(before).fresh;
  const kept = new Set(Object.keys(records(name, last) ?? {}).filter((id) => !Object.hasOwn(here, id) && !agreed.has(id) && stands(name, id, erased)));
  if (fresh.size + edits.size + kept.size > MOST) return null;
  const mine = only(name, value, (id) => fresh.has(id));
  return { fresh: kept.size ? mergeStored(name, mine, only(name, last, (id) => kept.has(id))) : mine, edits: only(name, value, (id) => edits.has(id)) };
}

/** The statistic with another device's news joined in; undefined when it has them all already. */
export function joinNews(name: string, mine: unknown, value: unknown, erased: Erased): unknown {
  const news = loadNews(value);
  const was = records(name, mine) ?? {};
  const good = (part: unknown, takes: (id: string) => boolean) => new Set(Object.keys(records(name, part) ?? {}).filter((id) => stands(name, id, erased) && takes(id)));
  const fresh = good(news.fresh, () => true);
  const edits = good(news.edits, (id) => Object.hasOwn(was, id));
  let out = mine;
  if (fresh.size) out = mergeStored(name, out, only(name, news.fresh, (id) => fresh.has(id)));
  if (edits.size) out = mergeStored(name, out, only(name, news.edits, (id) => edits.has(id)));
  const is = records(name, out) ?? {};
  return [...fresh, ...edits].some((id) => Object.hasOwn(is, id) && hashOf(is[id]) !== hashOf(was[id])) ? out : undefined;
}

/** The ids of the new records a news key holds: seen by the player of the device that keeps it. */
export const freshIds = (name: string, value: unknown): string[] => Object.keys(records(name, loadNews(value).fresh) ?? {});
