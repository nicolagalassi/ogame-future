// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { GuardError, NetworkGuard, SCRIPT_INFO_URL } from '../src/core/guard';
import { attachErrors } from '../src/core/errors';
import { translator } from '../src/core/i18n';
import { MemoryStore, Store } from '../src/core/storage';
import { publishedVersion, SCRIPT_URL } from '../src/data/updates';
import { closeSettings, openSettings, SETTINGS_ID } from '../src/modules/settings';

const guardWith = (answer: () => Response) => {
  const send = vi.fn(async (_url: string, _init?: RequestInit) => answer());
  const guard = new NetworkGuard(send, 'https://s1-it.ogame.gameforge.com');
  guard.closePageLoadWindow();
  return { guard, send };
};

describe('published version', () => {
  it('reads it from Greasy Fork, without cookies or the page it comes from', async () => {
    const { guard, send } = guardWith(() => new Response('{"version":"1.60.0"}'));
    expect(await publishedVersion(guard)).toBe('1.60.0');
    expect(send).toHaveBeenCalledTimes(1);
    expect(send.mock.calls[0]![1]).toMatchObject({ credentials: 'omit', referrerPolicy: 'no-referrer' });
  });

  it('rejects an error page or an answer without a version', async () => {
    await expect(publishedVersion(guardWith(() => new Response('{"version":"1.60.0"}', { status: 503 })).guard)).rejects.toThrow();
    await expect(publishedVersion(guardWith(() => new Response('{"version":"<b>9"}')).guard)).rejects.toThrow();
    await expect(publishedVersion(guardWith(() => new Response('<html>')).guard)).rejects.toThrow();
  });

  it('goes only on a click, only as a read, only to that address', async () => {
    const { send } = guardWith(() => new Response('{}'));
    const guard = new NetworkGuard(send, 'https://s1-it.ogame.gameforge.com');
    for (const reason of ['page-load', 'user-view', 'user-browse', 'report-read'] as const) {
      await expect(guard.request(SCRIPT_INFO_URL, reason)).rejects.toThrow(GuardError);
    }
    await expect(guard.request(SCRIPT_INFO_URL, 'user-sync', { method: 'POST' })).rejects.toThrow(GuardError);
    await expect(guard.request(`${SCRIPT_INFO_URL}?x=1`, 'user-sync')).rejects.toThrow(GuardError);
    expect(send).not.toHaveBeenCalled();
  });
});

describe('«Check for updates» in Settings › Data', () => {
  afterEach(() => closeSettings(document));
  const open = (published?: () => Promise<string>) => {
    const store = new Store(new MemoryStore(), 'x');
    attachErrors(new Store(new MemoryStore(), 'future'), { page: '', version: '1.57.0' });
    openSettings({ doc: document, store, t: translator('it'), menu: { settings: { showTotals: true }, onChange: vi.fn() }, section: 'data', backup: { onExport: () => 0, onImport: () => 0 }, published });
    const row = () => document.getElementById(SETTINGS_ID)!.shadowRoot!.querySelector('.fut-update')!;
    return { row, text: () => row().querySelector('.desc')!.textContent, press: () => row().querySelector<HTMLButtonElement>('button')!.click() };
  };

  it('asks nothing until pressed, then offers the new version', async () => {
    const published = vi.fn(async () => '1.58.0');
    const w = open(published);
    expect(w.row().querySelector('.name')!.textContent).toBe('Future 1.57.0');
    expect(published).not.toHaveBeenCalled();
    w.press();
    expect(w.row().querySelector('button')!.disabled).toBe(true);
    await vi.waitFor(() => expect(w.row().querySelector('a')!.href).toBe(SCRIPT_URL));
    expect(w.text()).toContain('1.58.0');
    expect(published).toHaveBeenCalledTimes(1);
  });

  it('says when this is the latest, or ahead of the published one', async () => {
    const same = open(async () => '1.57.0');
    same.press();
    await vi.waitFor(() => expect(same.text()).toBe('È l’ultima versione.'));
    closeSettings(document);
    const ahead = open(async () => '1.53.1');
    ahead.press();
    await vi.waitFor(() => expect(ahead.text()).toBe('Più recente di quella su Greasy Fork (1.53.1).'));
    expect(ahead.row().querySelector('a')).toBeNull();
  });

  it('can be tried again after a failure', async () => {
    const w = open(async () => { throw new Error('offline'); });
    w.press();
    await vi.waitFor(() => expect(w.text()).toContain('non risponde'));
    expect(w.row().querySelector('button')!.disabled).toBe(false);
  });

  it('leaves the extension to its store', () => {
    const w = open();
    expect(w.text()).toBe('La aggiorna il browser, dallo store.');
    expect(w.row().querySelector('button, a')).toBeNull();
  });
});
