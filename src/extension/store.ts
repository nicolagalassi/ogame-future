/**
 * Future's storage when it runs as a browser extension: the page half of the bridge (see channel.ts).
 *
 * The rest of Future reads storage synchronously (GM_getValue). Here every value is loaded once at the start,
 * kept as JSON text and parsed on each read, so a caller that changes what it read never changes the stored
 * value (as with GM_getValue). Writes update the copy at once and go to the bridge; other tabs' writes come
 * back from the bridge and update the copy, so a merge with another tab's newer data still sees it.
 */
import type { KeyValueStore } from '../core/storage';
import { listen, send, TO_BRIDGE, TO_PAGE, type ToPage } from './channel';

export class ExtensionStore implements KeyValueStore {
  private readonly data: Map<string, string>;

  constructor(
    private readonly doc: Document,
    values: Record<string, string>,
  ) {
    this.data = new Map(Object.entries(values));
  }

  get<T>(key: string, fallback: T): T {
    const text = this.data.get(key);
    if (text === undefined) return fallback;
    try {
      return JSON.parse(text) as T;
    } catch {
      return fallback;
    }
  }

  set(key: string, value: unknown): void {
    const text = JSON.stringify(value);
    if (text === undefined) return this.delete(key); // undefined or a function: nothing to keep
    this.data.set(key, text);
    send(this.doc, TO_BRIDGE, { type: 'set', key, value: text });
  }

  keys(): string[] {
    return [...this.data.keys()];
  }

  delete(key: string): void {
    this.data.delete(key);
    send(this.doc, TO_BRIDGE, { type: 'delete', key });
  }

  /** Another tab's writes, as the bridge saw them. */
  apply(changes: Record<string, string | null>): void {
    for (const [key, text] of Object.entries(changes)) {
      if (text === null) this.data.delete(key);
      else this.data.set(key, text);
    }
  }
}

/**
 * Asks the bridge for everything stored. The two scripts start in no fixed order: the page says hello when it
 * starts and again when the bridge says it is ready, and takes the first load. Resolves null when no bridge
 * answers within the wait (not the extension, or the bridge failed).
 */
export function connectExtension(doc: Document, waitMs = 5000): Promise<{ store: ExtensionStore; version: string } | null> {
  return new Promise((resolve) => {
    let store: ExtensionStore | null = null;
    const timer = setTimeout(() => {
      if (!store) resolve(null);
    }, waitMs);
    listen<ToPage>(doc, TO_PAGE, (message) => {
      if (message.type === 'ready' && !store) send(doc, TO_BRIDGE, { type: 'hello' });
      else if (message.type === 'load' && !store) {
        store = new ExtensionStore(doc, message.values ?? {});
        clearTimeout(timer);
        resolve({ store, version: message.version ?? '' });
      } else if (message.type === 'changed' && store) store.apply(message.changes ?? {});
    });
    send(doc, TO_BRIDGE, { type: 'hello' });
  });
}
