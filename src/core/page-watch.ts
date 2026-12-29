/**
 * One watch over the whole page for every part of Future that follows what the game draws on its own (the event
 * list, inbox pages, tooltips). Each had an observer on <body>, woken many times a second by the game's clock and
 * countdowns: here the records are looked at once, and a change of plain text (a countdown rewriting its figures)
 * wakes nobody. Reads the page only: no network, no game action.
 */
interface Watcher {
  delay: number;
  run: () => void;
  queued: boolean;
}
const watchers = new WeakMap<Document, Set<Watcher>>();

const isText = (n: Node) => n.nodeType === 3;
/** The game's own clock and countdowns: rewritten every second, some of them with new elements. */
const TICKING = '.OGameClock, .countdown';
/** Did an element come or go, the clocks aside? */
export const elementsChanged = (records: MutationRecord[]): boolean =>
  records.some((r) => (![...r.addedNodes].every(isText) || ![...r.removedNodes].every(isText)) && !(r.target as Element).matches?.(TICKING));

/** Calls `run`, `delay` ms after elements come or go anywhere on the page (once for a burst). Returns the way to stop. */
export function onPageChange(doc: Document, delay: number, run: () => void): () => void {
  let set = watchers.get(doc);
  if (!set) {
    const all = (set = new Set<Watcher>());
    watchers.set(doc, all);
    new MutationObserver((records) => {
      if (![...all].some((w) => !w.queued) || !elementsChanged(records)) return;
      for (const w of all) {
        if (w.queued) continue;
        w.queued = true;
        setTimeout(() => {
          w.queued = false;
          if (all.has(w)) w.run();
        }, w.delay);
      }
    }).observe(doc.body, { childList: true, subtree: true });
  }
  const watcher: Watcher = { delay, run, queued: false };
  set.add(watcher);
  return () => void set.delete(watcher);
}

/** Reads now and whenever the page changes; `onRead` hears only a reading that differs from the last one. */
export function onNewReading<T>(doc: Document, read: () => T | null, onRead: (value: T) => void): void {
  let last = '';
  const look = () => {
    const value = read();
    if (!value) return;
    const sig = JSON.stringify(value);
    if (sig === last) return;
    last = sig;
    onRead(value);
  };
  look();
  onPageChange(doc, 100, look);
}
