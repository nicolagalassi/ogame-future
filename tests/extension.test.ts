import { describe, expect, it, vi } from 'vitest';
import { connectExtension } from '../src/extension/store';
import { runBridge, type LocalArea } from '../src/extension/bridge';

/** chrome.storage.local in memory, with onChanged as the browser fires it (after the write). */
function fakeArea(initial: Record<string, unknown> = {}) {
  const data = new Map(Object.entries(initial));
  const listeners: ((changes: Record<string, { newValue?: unknown }>) => void)[] = [];
  const fire = (changes: Record<string, { newValue?: unknown }>) => listeners.forEach((l) => l(changes));
  const area: LocalArea = {
    get: async () => Object.fromEntries(data),
    set: async (items) => {
      for (const [k, v] of Object.entries(items)) data.set(k, v);
      fire(Object.fromEntries(Object.entries(items).map(([k, v]) => [k, { newValue: v }])));
    },
    remove: async (key) => {
      data.delete(key);
      fire({ [key]: {} });
    },
  };
  return { area, data, fire, onChanged: (l: (typeof listeners)[number]) => void listeners.push(l) };
}

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

describe('extension storage bridge', () => {
  it('loads what is stored whichever half starts first, with the version', async () => {
    for (const bridgeFirst of [true, false]) {
      const doc = document.implementation.createHTMLDocument('');
      const fake = fakeArea({ 'future:a': JSON.stringify({ n: 1 }) });
      const start = () => runBridge({ doc, area: fake.area, version: '9.9.9', onChanged: fake.onChanged });
      if (bridgeFirst) start();
      const opening = connectExtension(doc, 1000);
      if (!bridgeFirst) start();
      const opened = await opening;
      expect(opened?.version).toBe('9.9.9');
      expect(opened?.store.get('future:a', null)).toEqual({ n: 1 });
      expect(opened?.store.get('missing', 'fallback')).toBe('fallback');
    }
  });

  it('a read value changed by its caller does not change what is stored', async () => {
    const doc = document.implementation.createHTMLDocument('');
    const fake = fakeArea({ k: JSON.stringify({ list: [1] }) });
    runBridge({ doc, area: fake.area, version: '', onChanged: fake.onChanged });
    const { store } = (await connectExtension(doc, 1000))!;
    store.get<{ list: number[] }>('k', { list: [] }).list.push(2);
    expect(store.get('k', null)).toEqual({ list: [1] });
  });

  it('writes and deletes reach chrome.storage as JSON text; keys() lists them', async () => {
    const doc = document.implementation.createHTMLDocument('');
    const fake = fakeArea({ old: '1' });
    runBridge({ doc, area: fake.area, version: '', onChanged: fake.onChanged });
    const { store } = (await connectExtension(doc, 1000))!;
    store.set('k', { a: [1, 2] });
    store.delete('old');
    store.set('gone', undefined);
    await flush();
    expect(fake.data.get('k')).toBe('{"a":[1,2]}');
    expect(fake.data.has('old')).toBe(false);
    expect(store.keys()).toEqual(['k']);
  });

  it("another tab's write updates the copy; this tab's own echo does not undo a newer write", async () => {
    const doc = document.implementation.createHTMLDocument('');
    const fake = fakeArea();
    runBridge({ doc, area: fake.area, version: '', onChanged: fake.onChanged });
    const { store } = (await connectExtension(doc, 1000))!;
    store.set('k', 1);
    store.set('k', 2);
    await flush();
    expect(store.get('k', 0)).toBe(2);
    fake.fire({ k: { newValue: '3' }, other: {} }); // another tab
    expect(store.get('k', 0)).toBe(3);
    expect(store.keys()).not.toContain('other');
  });

  it('no bridge: nothing opens after the wait', async () => {
    vi.useFakeTimers();
    const opening = connectExtension(document.implementation.createHTMLDocument(''), 5000);
    vi.advanceTimersByTime(5000);
    await expect(opening).resolves.toBeNull();
    vi.useRealTimers();
  });

  it('the bridge ignores what is not one of its messages', async () => {
    const doc = document.implementation.createHTMLDocument('');
    const fake = fakeArea();
    runBridge({ doc, area: fake.area, version: '', onChanged: fake.onChanged });
    doc.dispatchEvent(new CustomEvent('future:to-bridge', { detail: { type: 'set', key: 'x', value: '1' } }));
    doc.dispatchEvent(new CustomEvent('future:to-bridge', { detail: 'not json' }));
    doc.dispatchEvent(new CustomEvent('future:to-bridge', { detail: JSON.stringify({ type: 'set', key: 'x', value: 5 }) }));
    await flush();
    expect(fake.data.size).toBe(0);
  });
});
