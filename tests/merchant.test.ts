import { describe, expect, it, vi } from 'vitest';
import { fetchImportExport, forgetImportExportRead, importExportOncePerSession, IMPORT_EXPORT_KEY, parseImportExport } from '../src/data/import-export';
import { isTraderPage, markMerchant, MERCHANT_CLASS, MERCHANT_CSS } from '../src/modules/merchant';
import { NetworkGuard } from '../src/core/guard';
import { MemoryStore, Store } from '../src/core/storage';

class Session {
  data = new Map<string, string>();
  getItem(k: string) { return this.data.get(k) ?? null; }
  setItem(k: string, v: string) { this.data.set(k, v); }
}

describe('import/export offer', () => {
  it('reads strings or booleans; anything else says nothing', () => {
    expect(parseImportExport({ hasBought: 'false', gotItem: 'false', rarity: 'uncommon' })).toBe(true);
    expect(parseImportExport({ hasBought: true, gotItem: false })).toBe(true);
    expect(parseImportExport({ hasBought: 'true', gotItem: 'true' })).toBe(false);
    expect(parseImportExport({ hasBought: true })).toBe(false);
    expect(parseImportExport({ other: 1 })).toBeNull();
    expect(parseImportExport('An error has occured!')).toBeNull();
    expect(parseImportExport(null)).toBeNull();
  });

  it('one call per session, none after a failure; again after the Merchant page or on Sync; errors keep the stored state', async () => {
    let answer = '{"hasBought":"false","gotItem":"false"}';
    const fetchImpl = vi.fn(async () => new Response(answer));
    const guard = new NetworkGuard(fetchImpl, 'https://s1-it.ogame.gameforge.com');
    const store = new Store(new MemoryStore(), 'ie');
    const session = new Session();
    expect(await importExportOncePerSession({ guard, store, session, now: () => 5 })).toEqual({ available: true, at: 5 });
    expect(await importExportOncePerSession({ guard, store, session })).toEqual({ available: true, at: 5 });
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    expect(guard.log.every((e) => e.reason === 'page-load' && e.allowed && !e.url.includes('cp='))).toBe(true);
    forgetImportExportRead(store, session);
    answer = '{"hasBought":"true","gotItem":"true"}';
    expect(await importExportOncePerSession({ guard, store, session, now: () => 9 })).toEqual({ available: false, at: 9 });
    expect(fetchImpl).toHaveBeenCalledTimes(2);
    answer = '<html>An error has occured!</html>';
    guard.closePageLoadWindow();
    expect(await fetchImportExport({ guard, store }, 'user-sync')).toEqual({ available: false, at: 9 });
    expect(store.get(IMPORT_EXPORT_KEY, null)).toEqual({ available: false, at: 9 });
    // A failed first read is not retried on the next page.
    const s2 = new Session();
    const failing = new NetworkGuard(vi.fn(async () => { throw new Error('down'); }), 'https://s1-it.ogame.gameforge.com');
    await expect(importExportOncePerSession({ guard: failing, store: new Store(new MemoryStore(), 'x'), session: s2 })).rejects.toThrow();
    expect(s2.getItem('x:importexport.read')).toBe('1');
  });

  it('a used-up offer is read again at a page load 10 minutes after the last try (an event renews it every 8 hours)', async () => {
    let answer = '{"hasBought":"true","gotItem":"true"}';
    const fetchImpl = vi.fn(async () => new Response(answer));
    const guard = new NetworkGuard(fetchImpl, 'https://s1-it.ogame.gameforge.com');
    const store = new Store(new MemoryStore(), 'ev');
    const session = new Session();
    const min = 60_000;
    expect(await importExportOncePerSession({ guard, store, session, now: () => 0 })).toEqual({ available: false, at: 0 });
    // Within 10 minutes: no new call.
    expect(await importExportOncePerSession({ guard, store, session, now: () => 9 * min })).toEqual({ available: false, at: 0 });
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    // After 10 minutes, at a page load: asked again, and the new offer lights the Merchant.
    answer = '{"hasBought":"false","gotItem":"false"}';
    guard.closePageLoadWindow();
    const g2 = new NetworkGuard(fetchImpl, 'https://s1-it.ogame.gameforge.com');
    expect(await importExportOncePerSession({ guard: g2, store, session, now: () => 10 * min })).toEqual({ available: true, at: 10 * min });
    expect(fetchImpl).toHaveBeenCalledTimes(2);
    expect(g2.log.every((e) => e.reason === 'page-load' && e.allowed && !e.url.includes('cp='))).toBe(true);
    // A waiting offer is not asked again, however long ago it was read.
    const g3 = new NetworkGuard(fetchImpl, 'https://s1-it.ogame.gameforge.com');
    expect(await importExportOncePerSession({ guard: g3, store, session, now: () => 600 * min })).toEqual({ available: true, at: 10 * min });
    expect(fetchImpl).toHaveBeenCalledTimes(2);
    // A failed read is not retried at once: 10 minutes after the try, not after the last answer.
    store.set(IMPORT_EXPORT_KEY, { available: false, at: 0 });
    const down = vi.fn(async () => { throw new Error('down'); });
    await expect(importExportOncePerSession({ guard: new NetworkGuard(down, 'https://s1-it.ogame.gameforge.com'), store, session, now: () => 700 * min })).rejects.toThrow();
    expect(await importExportOncePerSession({ guard: new NetworkGuard(down, 'https://s1-it.ogame.gameforge.com'), store, session, now: () => 705 * min })).toEqual({ available: false, at: 0 });
    expect(down).toHaveBeenCalledTimes(1);
  });

  it('the Merchant label is coloured through a class on body; the menu item itself is never written to', () => {
    document.head.innerHTML = '';
    document.body.innerHTML = '<ul id="menuTable"><li><a class="menubutton" data-ipi-hint="ipiToolbarTrader" href="#"><span class="textlabel">Mercante</span></a></li></ul>';
    const item = document.querySelector('.menubutton')!;
    const before = item.outerHTML;
    markMerchant(document, { available: true, at: 1 });
    expect(document.body.classList.contains(MERCHANT_CLASS)).toBe(true);
    expect(document.getElementById('fut-merchant-style')!.textContent).toContain('ipiToolbarTrader');
    markMerchant(document, { available: false, at: 2 });
    expect(document.body.classList.contains(MERCHANT_CLASS)).toBe(false);
    markMerchant(document, null);
    expect(document.body.classList.contains(MERCHANT_CLASS)).toBe(false);
    expect(item.outerHTML).toBe(before);
    expect(document.querySelectorAll('#fut-merchant-style')).toHaveLength(1);
    expect(isTraderPage('https://x/game/index.php?page=ingame&component=traderOverview')).toBe(true);
    expect(isTraderPage('https://x/game/index.php?page=ingame&component=trader&page2')).toBe(true);
    expect(isTraderPage('https://x/game/index.php?page=ingame&component=overview')).toBe(false);
  });
});

describe('the Merchant lit in the menu', () => {
  it('only paint, only while lit, only the Merchant: nothing that hides, moves, resizes or animates it', () => {
    const rules = [...MERCHANT_CSS.matchAll(/([^{}]+)\{([^{}]+)\}/g)];
    expect(rules).toHaveLength(3);
    const allowed = ['--ie', 'color', 'text-shadow', 'outline', 'outline-offset', 'border-radius', 'box-shadow'];
    for (const [, selectors, body] of rules) {
      for (const s of selectors!.split(',')) expect(s).toMatch(/^\s*body\.fut-ie-open #(menuTable|leftMenu) \.menubutton\[data-ipi-hint="ipiToolbarTrader"\]/);
      for (const d of body!.split(';').map((x) => x.split(':')[0]!.trim()).filter(Boolean)) expect(allowed).toContain(d);
    }
  });
});
