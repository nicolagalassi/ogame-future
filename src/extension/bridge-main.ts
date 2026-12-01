// Entry of the extension's bridge script (dist/extension/bridge.js, scripts/build-extension.mjs).
import { runBridge } from './bridge';

declare const chrome: {
  runtime: { getManifest(): { version: string } };
  storage: {
    local: Parameters<typeof runBridge>[0]['area'];
    onChanged: { addListener(listener: (changes: Record<string, { newValue?: unknown }>, area: string) => void): void };
  };
};

runBridge({
  doc: document,
  area: chrome.storage.local,
  version: chrome.runtime.getManifest().version,
  onChanged: (listener) => chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'local') listener(changes);
  }),
});
