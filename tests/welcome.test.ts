// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MemoryStore, Store } from '../src/core/storage';
import { translator, type Locale } from '../src/core/i18n';
import { closeWelcome, DONATE_URL, markFirstRun, showWelcome, WELCOME_KEY, welcomeDue, type WelcomeDeps } from '../src/modules/welcome';
import { guidePanel } from '../src/modules/guide';

const t = translator('it');
const shared = () => new Store(new MemoryStore(), 'future');
const root = () => document.getElementById('fut-welcome')?.shadowRoot ?? null;
const button = (text: string) => Array.from(root()!.querySelectorAll<HTMLButtonElement>('button')).find((b) => b.textContent === text)!;
const deps = (store: Store, extra: Partial<WelcomeDeps> = {}): WelcomeDeps => ({ doc: document, store, t, version: '1.2.3', onGuide: vi.fn(), onClose: vi.fn(), ...extra });

afterEach(() => {
  closeWelcome(document);
  document.body.innerHTML = '';
});

describe('welcome', () => {
  it('waits only on a new install, until the player answers', () => {
    const fresh = shared();
    markFirstRun(fresh, true);
    expect(welcomeDue(fresh)).toBe(true);
    const old = shared();
    markFirstRun(old, false);
    expect(welcomeDue(old)).toBe(false);
  });

  it('thanks, lists what Future does, shows the version and the Ko-fi link that opens a tab', () => {
    showWelcome(deps(shared()));
    const r = root()!;
    expect(r.querySelector('h3')!.textContent).toBe('Grazie per aver installato Future');
    expect(r.querySelector('.sub')!.textContent).toContain('1.2.3');
    expect(r.querySelectorAll('li')).toHaveLength(6);
    expect(r.querySelector('.logo')!.getAttribute('src')).toBeTruthy();
    const link = r.querySelector<HTMLAnchorElement>('a.b')!;
    expect(link.getAttribute('href')).toBe(DONATE_URL);
    expect(link.target).toBe('_blank');
    expect(link.rel).toContain('noopener');
    // Nothing dims the page: no veil, and the wrapper lets the clicks through.
    expect(r.querySelector('.veil')).toBeNull();
    expect(r.querySelector('style')!.textContent).toMatch(/\.center \{[^}]*pointer-events: none/);
  });

  it('«Avvia la guida» starts the guide and is not asked again', () => {
    const store = shared();
    markFirstRun(store, true);
    const onGuide = vi.fn();
    const onClose = vi.fn();
    showWelcome(deps(store, { onGuide, onClose }));
    button('Avvia la guida').click();
    expect(onGuide).toHaveBeenCalledOnce();
    expect(onClose).not.toHaveBeenCalled();
    expect(root()).toBeNull();
    expect(welcomeDue(store)).toBe(false);
    expect(typeof store.get(WELCOME_KEY, null)).toBe('number');
  });

  it('«Chiudi» and Escape close it and let the guide invites follow', () => {
    for (const how of ['Chiudi', 'Escape']) {
      const store = shared();
      markFirstRun(store, true);
      const onClose = vi.fn();
      showWelcome(deps(store, { onClose }));
      if (how === 'Escape') document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      else button(how).click();
      expect(onClose, how).toHaveBeenCalledOnce();
      expect(root(), how).toBeNull();
      expect(welcomeDue(store), how).toBe(false);
    }
  });

  it('the Ko-fi link stays open (the player may still start the guide)', () => {
    showWelcome(deps(shared()));
    root()!.querySelector<HTMLAnchorElement>('a.b')!.dispatchEvent(new MouseEvent('click', { cancelable: true }));
    expect(root()).not.toBeNull();
  });

  it('has its words in every language', () => {
    const keys = ['welcome.title', 'welcome.intro', 'welcome.support', 'welcome.guide', 'welcome.donate', 'welcome.close', 'settings.support', 'settings.donate', 'settings.donateHint', 'welcome.again', 'welcome.againHint', 'welcome.againDo', ...['menu', 'plan', 'board', 'fleet', 'mail', 'galaxy'].map((k) => `welcome.f.${k}`)];
    for (const locale of ['it', 'en', 'fr', 'de'] as Locale[]) {
      const tl = translator(locale);
      for (const k of keys) expect(tl(k), `${locale} ${k}`).not.toBe(k);
      for (const k of keys.filter((k) => k.startsWith('welcome.f.'))) expect(tl(k).split('|'), `${locale} ${k}`).toHaveLength(2);
    }
  });
});

describe('settings › Guide: welcome again', () => {
  it('«Rivedi» is there only with its action, and runs it', () => {
    const onWelcome = vi.fn();
    const rows = guidePanel({ doc: document, t, store: shared(), steps: [], onStart: vi.fn(), redraw: vi.fn(), onWelcome });
    const row = rows.find((r) => r.textContent?.includes('Benvenuto'))!;
    row.querySelector<HTMLButtonElement>('button')!.click();
    expect(onWelcome).toHaveBeenCalledOnce();
    const none = guidePanel({ doc: document, t, store: shared(), steps: [], onStart: vi.fn(), redraw: vi.fn() });
    expect(none.some((r) => r.textContent?.includes('Benvenuto'))).toBe(false);
  });
});

describe('settings › Guide: donation', () => {
  it('ends with the Ko-fi link', () => {
    const rows = guidePanel({ doc: document, t, store: shared(), steps: [], onStart: vi.fn(), redraw: vi.fn() });
    const link = rows.at(-1)!.querySelector<HTMLAnchorElement>('a.seg')!;
    expect(link.href).toContain('ko-fi.com/galax95');
    expect(link.target).toBe('_blank');
    expect(rows.at(-2)!.textContent).toContain('Sostieni Future');
  });
});
