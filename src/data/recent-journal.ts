/**
 * The journal's last days, kept beside it. The dock shows today and yesterday on every page, and reading them
 * meant reading the whole journal (thousands of reports, over a megabyte) each time it was drawn. Every write
 * of the journal, whoever makes it (inbox, backup, another device's sync, reset), goes through `keepRecent`
 * and leaves the last days in a small key of their own. Local storage only, no network (AGENTS.md §1.9).
 */
import type { KeyValueStore, Store } from '../core/storage';
import { dayStart, JOURNAL_KEY, periodRange, type Journal, type JournalEntry } from '../engines/expeditions';

export const RECENT_KEY = 'exp.recent';
interface Recent {
  /** Every report from this moment on is in the list. */
  from: number;
  list: JournalEntry[];
}

const DAY = 86_400_000;
const isJournal = (key: string) => key.startsWith('future:') && key.endsWith(`:${JOURNAL_KEY}`);
const besideJournal = (key: string) => key.slice(0, -JOURNAL_KEY.length) + RECENT_KEY;

function recentOf(journal: Journal, now: number): Recent {
  // One day more than the dock needs: a clock set back a little still finds its days.
  const from = dayStart(now - 3 * DAY);
  return { from, list: Object.values(journal).filter((e) => e.at >= from) };
}

/** The store every module writes through: a journal written or deleted takes its last days with it. */
export function keepRecent(kv: KeyValueStore, now: () => number = Date.now): KeyValueStore {
  return {
    get: (key, fallback) => kv.get(key, fallback),
    keys: () => kv.keys(),
    set(key, value) {
      kv.set(key, value);
      if (!isJournal(key)) return;
      if (value && typeof value === 'object') kv.set(besideJournal(key), recentOf(value as Journal, now()));
      else kv.delete(besideJournal(key));
    },
    delete(key) {
      kv.delete(key);
      if (isJournal(key)) kv.delete(besideJournal(key));
    },
  };
}

/** The reports since the start of yesterday (and maybe some before); from the whole journal while the last days are not kept yet. */
export function recentEntries(store: Store, now: number): JournalEntry[] {
  const kept = store.get<Recent | null>(RECENT_KEY, null);
  if (kept && kept.from <= periodRange('yesterday', now)[0]) return kept.list;
  return refreshRecent(store, now).list;
}

function refreshRecent(store: Store, now: number): Recent {
  const fresh = recentOf(store.get<Journal>(JOURNAL_KEY, {}), now);
  store.set(RECENT_KEY, fresh);
  return fresh;
}

/**
 * Once per browser tab, with the page quiet: the last days against the whole journal. Something may have written
 * the journal without them (an older Future still open in another tab during an update): put right here. True when they differed.
 */
export function checkRecent(store: Store, session: Pick<globalThis.Storage, 'getItem' | 'setItem'>, now: number): boolean {
  const mark = `${store.namespace}:${RECENT_KEY}`;
  if (session.getItem(mark)) return false;
  session.setItem(mark, '1');
  const [from] = periodRange('yesterday', now);
  const inUse = (list: JournalEntry[]) => JSON.stringify(list.filter((e) => e.at >= from));
  const before = inUse(recentEntries(store, now));
  return inUse(refreshRecent(store, now).list) !== before;
}
