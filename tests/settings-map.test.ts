// @vitest-environment jsdom
/**
 * Every setting, walked: each control of the settings window is pressed, and what it writes must be what a new
 * window shows, what «Azzera le impostazioni» forgets and what a backup carries. A setting added later is walked too.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MemoryStore, Store } from '../src/core/storage';
import { translator } from '../src/core/i18n';
import { exportBackup } from '../src/core/backup';
import { resetKeys } from '../src/engines/reset';
import { closeSettings, openSettings, SETTINGS_ID, type SettingsOptions } from '../src/modules/settings';
import { loadMenuSettings, saveMenuSettings } from '../src/modules/planet-menu/prefs';
import { SPY_HIGHLIGHT_KEY } from '../src/modules/messages/spy-highlight';

const t = translator('it');
const NS = 'future:s1-it.ogame.gameforge.com:7';
const SECTIONS = ['menu', 'look', 'fleet', 'expedition', 'mail', 'journal', 'galaxy', 'keys', 'team'] as const;
afterEach(() => closeSettings(document));

const setup = () => {
  const kv = new MemoryStore();
  const store = new Store(kv, NS);
  // As main wires it: the menu's settings live in memory, read again after a reset or an import.
  let menu = loadMenuSettings(store);
  const open = (section: SettingsOptions['section'], over: Partial<SettingsOptions> = {}) => {
    openSettings({
      doc: document, store, t, section,
      menu: { get settings() { return menu; }, onChange: (next) => { menu = next; saveMenuSettings(store, next); } },
      theme: { current: 'plancia', onPick: () => {} },
      ostats: { available: true, connected: () => false, connectUrl: 'https://sync.ostats.eu/', connect: async () => ({ ok: true, message: '' }), disconnect: async () => {} },
      reset: (kind) => {
        for (const k of resetKeys(kv.keys(), NS, kind)) kv.delete(k);
        menu = loadMenuSettings(store);
        return '';
      },
      backup: { onExport: () => 0, onImport: (text) => { for (const [k, v] of Object.entries(JSON.parse(text) as Record<string, unknown>)) store.set(k, v); menu = loadMenuSettings(store); return 1; } },
      ...over,
    });
    return document.getElementById(SETTINGS_ID)!.shadowRoot!;
  };
  return { kv, store, open };
};
const controls = (root: ShadowRoot) => [...root.querySelectorAll<HTMLElement>('.page .switch, .page .seg[aria-pressed="false"], .page .shot[aria-pressed="false"], .page .swatch[aria-pressed="false"], .page select')];
const name = (c: HTMLElement) => `${c.closest('.row')?.querySelector('.name')?.textContent} / ${c.textContent!.slice(0, 20) || c.title}`;

describe('every setting of the window', () => {
  it('is kept, shown again, forgotten by «Azzera le impostazioni» and carried by a backup', () => {
    let walked = 0;
    for (const section of SECTIONS) {
      const n = controls(setup().open(section)).length;
      closeSettings(document);
      for (let i = 0; i < n; i++) {
        const { kv, open } = setup();
        const c = controls(open(section))[i]!;
        const what = `${section}: ${name(c)}`;
        if ((c as HTMLButtonElement).disabled) continue;
        const before = JSON.stringify(kv.keys().map((k) => [k, kv.get(k, null)]));
        if (c instanceof HTMLSelectElement) {
          if (c.options.length < 2) continue;
          c.selectedIndex = (c.selectedIndex + 1) % c.options.length;
          c.dispatchEvent(new Event('change'));
        } else c.click();
        // The look is every universe's, saved by main; everything else is written here.
        const keys = kv.keys().filter((k) => !k.endsWith(':settings.tab'));
        if (section === 'look' || c.closest('.row')?.textContent?.includes('notifica del PC')) continue;
        expect(JSON.stringify(kv.keys().map((k) => [k, kv.get(k, null)])), `${what} writes nothing`).not.toBe(before);
        const shown = (root: ShadowRoot) => [...root.querySelectorAll('.page [aria-pressed], .page .switch, .page select')].map((x) => x.getAttribute('aria-pressed') ?? x.getAttribute('aria-checked') ?? (x as HTMLSelectElement).value);
        const now = shown(document.getElementById(SETTINGS_ID)!.shadowRoot!);
        closeSettings(document);
        expect(shown(open(section)), `${what} is shown again`).toEqual(now);
        const file = exportBackup(kv, 0).data;
        for (const k of keys) expect(file, `${what} in the backup`).toHaveProperty([k]);
        const gone = new Set(resetKeys(kv.keys(), NS, 'settings'));
        expect(keys.filter((k) => !gone.has(k)), `${what} forgotten by the reset`).toEqual([]);
        walked++;
      }
    }
    expect(walked).toBeGreaterThan(60);
  });

  it('after «Azzera», one more choice does not write the old ones back', () => {
    const { store, open } = setup();
    const root = open('menu');
    root.querySelector<HTMLButtonElement>('.switch[aria-label="Alto contrasto"]')!.click();
    expect(store.get('planetMenu.contrast', false)).toBe(true);
    root.querySelector<HTMLButtonElement>('.item[data-section="data"]')!.click();
    const reset = () => [...root.querySelectorAll('.row')].find((r) => r.querySelector('.name')!.textContent === 'Azzera le impostazioni')!.querySelector<HTMLButtonElement>('.seg')!;
    reset().click();
    reset().click();
    root.querySelector<HTMLButtonElement>('.item[data-section="menu"]')!.click();
    expect(root.querySelector('.switch[aria-label="Alto contrasto"]')!.getAttribute('aria-checked')).toBe('false');
    root.querySelector<HTMLButtonElement>('.switch[aria-label="Età dei dati"]')!.click();
    expect(store.get('planetMenu.contrast', false)).toBe(false);
  });

  it('after an import, one more choice keeps what the file brought', async () => {
    const { store, open } = setup();
    const root = open('data');
    const picker = root.querySelector<HTMLInputElement>('input[type="file"]')!;
    Object.defineProperty(picker, 'files', { value: [{ text: async () => '{"planetMenu.contrast":true}' }] });
    picker.dispatchEvent(new Event('change'));
    await vi.waitFor(() => expect(root.querySelector('.status')!.textContent).toContain('importati'));
    root.querySelector<HTMLButtonElement>('.item[data-section="menu"]')!.click();
    root.querySelector<HTMLButtonElement>('.switch[aria-label="Età dei dati"]')!.click();
    expect(store.get('planetMenu.contrast', false)).toBe(true);
  });

  it('the keyboard stays on the control just used', () => {
    const root = setup().open('menu');
    const sw = () => root.querySelector<HTMLButtonElement>('.switch[aria-label="Età dei dati"]')!;
    sw().focus();
    sw().click();
    expect(root.activeElement).toBe(sw());
  });

  it('a threshold typed, then a click elsewhere: both count', () => {
    const { store, open } = setup();
    const root = open('mail');
    const row = [...root.querySelectorAll('.row')].find((r) => r.querySelector('.name')!.textContent === 'Bottino')!;
    const add = row.querySelector<HTMLButtonElement>('.seg')!;
    const input = row.querySelector<HTMLInputElement>('input')!;
    // The browser's order: the field's change comes on the press, the click after it, on the button pressed.
    input.value = '2M';
    input.dispatchEvent(new Event('change'));
    expect(add.isConnected).toBe(true);
    add.click();
    const loot = store.get<{ loot: { min: number }[] }>(SPY_HIGHLIGHT_KEY, { loot: [] }).loot.map((x) => x.min);
    expect(loot).toHaveLength(3);
    expect(loot).toContain(2_000_000);
  });

  it('the summary\'s place rests while the summary is off', () => {
    const root = setup().open('menu');
    const sw = (n: string) => root.querySelector<HTMLButtonElement>(`.switch[aria-label="${n}"]`)!;
    const names = [...root.querySelectorAll('.switch')].map((x) => x.getAttribute('aria-label')!);
    const [on, top] = [names.find((n) => n === t('settings.totals'))!, names.find((n) => n === t('settings.totalsTop'))!];
    expect(sw(top).disabled).toBe(false);
    sw(on).click();
    expect(sw(top).disabled).toBe(true);
  });

  it('the planet\'s card is shown with the parts chosen, only while Future draws it', () => {
    const cardPreview = vi.fn((parts: string[]) => Object.assign(document.createElement('div'), { className: 'fut-pcard', textContent: parts.join(',') }));
    const root = setup().open('menu', { cardPreview });
    const card = () => root.querySelector('.fut-pcard')?.textContent;
    expect(card()).toBe('activity,mines,facilities,lifeform,links');
    [...root.querySelectorAll<HTMLButtonElement>('.seg')].find((b) => b.textContent === 'Miniere')!.click();
    expect(card()).toBe('activity,facilities,lifeform,links');
    [...root.querySelectorAll<HTMLButtonElement>('.seg')].find((b) => b.textContent === 'Gioco')!.click();
    expect(card()).toBeUndefined();
  });
});
