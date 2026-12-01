/**
 * The words the two halves of the browser extension say to each other.
 *
 * The extension runs Future in the page's own world (manifest `"world": "MAIN"`), because Future calls the
 * game's functions (fleetDispatcher, loadContentNew, jQuery) as the userscript does. That world cannot reach
 * `chrome.storage`, so a small bridge script in the extension's world (bridge.ts) keeps the data and the two
 * talk through DOM events on the document.
 *
 * DOM events, not window.postMessage: dispatchEvent runs the other side's listener at once, so a value saved
 * just before the page goes away (the idle saver on beforeunload) still reaches the bridge. The detail is a
 * JSON string: a plain string crosses between the two worlds in every browser without wrappers.
 *
 * Any script on the page can send these events too. The bridge only loads, sets and deletes Future's own
 * keys: what a page script could do is what it could already do to Future running in the page.
 */

/** Page → bridge. */
export const TO_BRIDGE = 'future:to-bridge';
/** Bridge → page. */
export const TO_PAGE = 'future:to-page';

/** Every value travels and is kept as its JSON text, as the userscript managers keep it. */
export type ToBridge =
  | { type: 'hello' }
  | { type: 'set'; key: string; value: string }
  | { type: 'delete'; key: string };

export type ToPage =
  | { type: 'ready' }
  | { type: 'load'; version: string; values: Record<string, string> }
  /** Keys another tab changed: the new JSON text, or null when deleted. */
  | { type: 'changed'; changes: Record<string, string | null> };

export function send(doc: Document, name: typeof TO_BRIDGE | typeof TO_PAGE, message: ToBridge | ToPage): void {
  doc.dispatchEvent(new CustomEvent(name, { detail: JSON.stringify(message) }));
}

export function listen<T extends ToBridge | ToPage>(doc: Document, name: typeof TO_BRIDGE | typeof TO_PAGE, handler: (message: T) => void): void {
  doc.addEventListener(name, (event) => {
    const detail = (event as CustomEvent<unknown>).detail;
    if (typeof detail !== 'string') return;
    let message: unknown;
    try {
      message = JSON.parse(detail);
    } catch {
      return;
    }
    if (message && typeof message === 'object' && typeof (message as { type?: unknown }).type === 'string') handler(message as T);
  });
}
