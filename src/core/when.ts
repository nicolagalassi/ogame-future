/**
 * When a piece of page work runs. Asking the page for a size or a computed style makes the browser lay the whole
 * page out on the spot, and again after the next change: asked at the right moment it costs next to nothing.
 * Page only: nothing here ever calls the server.
 */

/**
 * Right after the browser has laid out the frame that first shows `el`, and before it paints it: sizes are known
 * already, so asking for them costs nothing, and what `run` places is never seen out of place.
 */
export function onceLaidOut(el: Element, run: () => void): void {
  const Observer = el.ownerDocument.defaultView?.ResizeObserver;
  if (!Observer) return run();
  const once = new Observer(() => {
    once.disconnect();
    run();
  });
  once.observe(el);
}

/** Once the page is quiet: for what the player does not see (kept for a later page). */
export function whenQuiet(doc: Document, run: () => void): void {
  const view = doc.defaultView;
  if (view?.requestIdleCallback) view.requestIdleCallback(() => run(), { timeout: 2000 });
  else run();
}

/** The longest stretch of work, in ms, after which the page gets its turn. A computer mounts everything within it. */
const STRETCH = 20;

/**
 * Between two parts of a long job: gives the page back to the player (a tap, a scroll, a frame) when the work
 * since the last pause has been long, as on a phone; otherwise goes straight on, since a pause also lets the
 * game's own scripts go first.
 */
export function pacer(view: Window, stretch = STRETCH): () => Promise<void> {
  let since = view.performance.now();
  return async () => {
    if (view.performance.now() - since < stretch) return;
    const scheduler = (view as Window & { scheduler?: { yield?: () => Promise<void> } }).scheduler;
    await (scheduler?.yield ? scheduler.yield() : new Promise<void>((done) => { view.setTimeout(done, 0); }));
    since = view.performance.now();
  };
}
