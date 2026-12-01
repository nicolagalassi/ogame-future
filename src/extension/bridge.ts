/**
 * The extension half of the storage bridge (see channel.ts): runs in the extension's own world, holds Future's
 * data in `chrome.storage.local` and answers the page. It loads, sets and deletes; nothing else, no network.
 */
import { listen, send, TO_BRIDGE, TO_PAGE, type ToBridge } from './channel';

/** The part of chrome.storage.local the bridge uses (the same in Chrome and Firefox). */
export interface LocalArea {
  get(keys: null): Promise<Record<string, unknown>>;
  set(items: Record<string, unknown>): Promise<void>;
  remove(key: string): Promise<void>;
}

export interface BridgeDeps {
  doc: Document;
  area: LocalArea;
  version: string;
  /** chrome.storage.onChanged for the 'local' area. */
  onChanged(listener: (changes: Record<string, { newValue?: unknown }>) => void): void;
}

export function runBridge({ doc, area, version, onChanged }: BridgeDeps): void {
  // Writes of this tab still on their way: their echo in onChanged is not another tab's news.
  const pending = new Map<string, number>();
  const track = (key: string, write: Promise<void>) => {
    pending.set(key, (pending.get(key) ?? 0) + 1);
    write
      .catch((error: unknown) => console.warn('[Future] storage', key, error))
      .finally(() => {
        const left = (pending.get(key) ?? 1) - 1;
        if (left > 0) pending.set(key, left);
        else pending.delete(key);
      });
  };

  listen<ToBridge>(doc, TO_BRIDGE, (message) => {
    if (message.type === 'hello') {
      area.get(null).then(
        (all) => {
          const values: Record<string, string> = {};
          for (const [key, value] of Object.entries(all)) if (typeof value === 'string') values[key] = value;
          send(doc, TO_PAGE, { type: 'load', version, values });
        },
        (error: unknown) => console.warn('[Future] storage', error),
      );
    } else if (message.type === 'set' && typeof message.key === 'string' && typeof message.value === 'string') {
      track(message.key, area.set({ [message.key]: message.value }));
    } else if (message.type === 'delete' && typeof message.key === 'string') {
      track(message.key, area.remove(message.key));
    }
  });

  onChanged((changes) => {
    const news: Record<string, string | null> = {};
    let any = false;
    for (const [key, change] of Object.entries(changes)) {
      if (pending.has(key)) continue;
      news[key] = typeof change.newValue === 'string' ? change.newValue : null;
      any = true;
    }
    if (any) send(doc, TO_PAGE, { type: 'changed', changes: news });
  });

  send(doc, TO_PAGE, { type: 'ready' });
}
