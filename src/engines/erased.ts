/**
 * What the player deleted of their statistics, kept so the other devices can tell a deletion from a loss. A
 * browser can lose a value (a damaged store, the last write before a crash): without this list a sync cannot
 * know, and one device's loss would empty the others (issue 477). Only what is listed here is deleted elsewhere;
 * any other record that vanished comes back from the devices that still have it.
 *
 * A synced key like any setting: an object of objects, so a Future without this file carries it along untouched.
 *
 * COMPLIANCE (AGENTS.md §1.9): local data only, no network.
 */
import type { Store } from '../core/storage';
import { freshIds } from './news-keys';
import { isOff, loadOff, OFF_KEY } from './sync-plan';

export const ERASED_KEY = 'synced.erased';
/** When this device's own player emptied a key: stays here, so another device's emptying never explains a loss of this one. */
export const EMPTIED_KEY = 'sync.emptied';
/** Under a key's name: everything up to that moment. */
export const ALL = '*';
/** Per stored key (its short name): the ids deleted, and when (ms). */
export type Erased = Record<string, Record<string, number>>;

const isMap = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);

export function loadErased(value: unknown): Erased {
  const out: Erased = {};
  if (!isMap(value)) return out;
  for (const [key, ids] of Object.entries(value)) {
    if (isMap(ids)) out[key] = Object.fromEntries(Object.entries(ids).filter((e): e is [string, number] => typeof e[1] === 'number'));
  }
  return out;
}

/** Every deletion of either list, the later moment of each. */
export function joinErased(...lists: Erased[]): Erased {
  const out: Erased = {};
  for (const list of lists) {
    for (const [key, ids] of Object.entries(list)) {
      const into = (out[key] ??= {});
      for (const [id, at] of Object.entries(ids)) into[id] = Math.max(into[id] ?? 0, at);
    }
  }
  return out;
}

/** The ids of the news of `key` kept here, this device's and the others' (engines/news-keys): seen by its player. */
function newsSeen(store: Store, key: string): string[] {
  const out: string[] = [];
  for (const k of store.keys()) {
    if (!k.startsWith('synced.new.') || !k.endsWith(`.${key}`)) continue;
    out.push(...(freshIds(`${store.namespace}:${key}`, store.get<unknown>(k, null))));
  }
  return out;
}

/**
 * The player deletes records of `key` (all of them when no id is given): noted before the value is written. Not
 * noted while that part of the sync is off here: what is done to it stays on this device.
 */
export function noteErased(store: Store, key: string, now: number, ids: string[] = [ALL]): void {
  if (isOff(`${store.namespace}:${key}`, loadOff(store.shared<unknown>(OFF_KEY, null)))) return;
  const all = ids.includes(ALL) ? [...ids, ...newsSeen(store, key)] : ids;
  store.set(ERASED_KEY, joinErased(loadErased(store.get<unknown>(ERASED_KEY, null)), { [key]: Object.fromEntries(all.map((id) => [id, now])) }));
  if (ids.includes(ALL)) store.set(EMPTIED_KEY, { ...store.get<Record<string, number>>(EMPTIED_KEY, {}), [key]: now });
}
