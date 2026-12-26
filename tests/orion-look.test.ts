import { afterEach, describe, expect, it } from 'vitest';
import { translator } from '../src/core/i18n';
import { MemoryStore, Store } from '../src/core/storage';
import { BASE_YIELD, mergeLog, noteAccount, yieldChanges, type AccountLog } from '../src/engines/orion-yield';
import { watchOrion } from '../src/modules/orion';

const METAL = (n: string) => `<div class="resourceReward"><resource-icon class="metal"></resource-icon><div class="amount">${n}</div></div>`;
const scan = (name: string, coords: string, metal: string) => `<div class="scannerResultCard"><div class="scannerResultTitle"><div class="scannerResultName">${name}</div></div>
  <div class="scannerResultTable"><div class="scannerResultRow header"></div><div class="scannerResultRow">
  <div class="cell">600</div><div class="cell"><a>[${coords}]</a></div><div class="cell">2h</div><div class="cell">1</div><div class="cell">3.000</div><div class="cell">Battaglia</div>
  <div class="cell" data-tooltip-title="2.000.000"><lithium-icon></lithium-icon>2M</div></div></div>
  <div class="scannerResultRewardsList">${METAL(metal)}</div><button class="discoverButton"></button></div>`;
const PAGE = `<span id="lithiumAmount">7.282.153</span><div id="scannerResultHolder">${scan('Missione Caos', '1:2:5', '20.000.000')}${scan('Incontro alieno', '1:2:6', '30.000.000')}</div>`;
const frame = () => new Promise((r) => setTimeout(r, 40));
/** The pages opened before in this file still watch the same document: told to stay out of it. */
const opened: Store[] = [];
const start = (look: string, html = PAGE) => {
  const mem = new MemoryStore();
  const store = new Store(mem, 'look');
  for (const x of opened) x.set('orion.look', 'never');
  opened.push(store);
  store.set('orion.look', look);
  document.body.innerHTML = html;
  const redraw = watchOrion({ doc: document, store, t: translator('it'), locale: 'it', sim: { server: 's1-it', lang: 'it', tool: () => 'ogametools', player: () => null } } as never);
  const kept = () => Object.fromEntries(['orion.mult', 'orion.units', 'orion.offers', 'orion.archive', 'orion.ledger', 'orion.pending'].map((k) => {
    const v = store.get<unknown>(k, null);
    // The hour it was read is not what is compared.
    return [k, JSON.stringify(v)?.replace(/\b1[78]\d{11}\b/g, 'T')];
  }));
  return { store, redraw, kept };
};
const ours = () => document.querySelectorAll('[class*="fut-or-"], #fut-orion-style').length;
afterEach(() => { document.head.innerHTML = ''; document.body.innerHTML = ''; });

describe('Orion without Future\'s graphics', () => {
  it('draws nothing and leaves the game\'s order, yet learns exactly the same', () => {
    const on = start('always').kept();
    expect(ours()).toBeGreaterThan(0);
    expect(on['orion.offers']).toContain('Missione Caos');
    document.head.innerHTML = '';
    const off = start('never').kept();
    expect(ours()).toBe(0);
    expect([...document.querySelectorAll('.scannerResultName')].map((n) => n.textContent)).toEqual(['Missione Caos', 'Incontro alieno']);
    expect(off).toEqual(on);
  });
  it('goes and comes back with the setting, on the page as it is', () => {
    const { store, redraw } = start('always');
    store.set('orion.look', 'never');
    redraw();
    expect(ours()).toBe(0);
    store.set('orion.look', 'always');
    redraw();
    expect(document.querySelectorAll('.fut-or-tag')).toHaveLength(2);
    expect(document.getElementById('fut-orion-style')).not.toBeNull();
  });
  it('automatic: steps aside once another tool decorates these pages, also inside the titles Future dressed', async () => {
    start('auto');
    expect(document.querySelectorAll('.fut-or-tag')).toHaveLength(2);
    const x = document.createElement('div');
    x.setAttribute('data-v-1a2b3c', '');
    document.querySelector('.scannerResultTitle')!.append(x);
    await frame();
    expect(ours()).toBe(0);
    expect(x.isConnected).toBe(true);
  });
});

describe('why the yield moved', () => {
  const D = 86_400_000;
  const T = Date.UTC(2026, 11, 1);
  const u = (general: boolean, boost: number, bonus: number) => BASE_YIELD * (general ? 2 + 2 * (1 + boost) : 2) * (1 + bonus);
  const today = { general: true, boost: 0, lab: 0.45, item: 0.35 };
  it('works the past out from the figures: control centre, class, amplifier, lifeforms', () => {
    const pts: [number, number][] = [
      [T, u(true, 0, 0)], [T + D, u(true, 0, 0.45)], [T + 2 * D, u(false, 0, 0.45)], [T + 3 * D, u(true, 0.281, 0.45)],
      [T + 4 * D, u(true, 0.288, 0.8)], [T + 5 * D, u(true, 0, 0.8)],
    ];
    const out = yieldChanges(pts, 'pvp', today, {});
    expect(out.map((c) => c.causes.map((x) => x.cause).join())).toEqual(['lab', 'class', 'class', 'item', 'boost']);
    expect(out.every((c) => !c.sure)).toBe(true);
    expect(out[3]!.causes[0]).toMatchObject({ from: 0, to: 0.35 });
  });
  it('names no cause when no single one fits, when days went by, or when the account is not known', () => {
    expect(yieldChanges([[T, 9], [T + D, u(true, 0, 0.8)]], 'pvp', today, {})[0]!.causes).toEqual([]);
    expect(yieldChanges([[T, u(true, 0, 0.45)], [T + 9 * D, u(true, 0, 0.8)]], 'pvp', today, {})[0]!.causes).toEqual([]);
    expect(yieldChanges([[T, u(true, 0, 0.45)], [T + D, u(true, 0, 0.8)]], 'pvp', null, {})[0]!.causes).toEqual([]);
  });
  it('takes the game\'s word when it was read, two causes together too, and lists a better scanner apart', () => {
    const log: AccountLog = { cls: [[T - D, 1], [T + D, 2]], res: [[T - D, 0], [T + D + 60_000, 0.35]], lab: [[T - D, 0.45]], boost: [[T - D, 0]], scan: [[T - D, 9], [T + 2 * D, 10]] };
    const out = yieldChanges([[T, u(false, 0, 0.45)], [T + D, u(true, 0, 0.8)]], 'pvp', today, log);
    expect(out).toHaveLength(2);
    expect(out[0]).toMatchObject({ sure: true, causes: [{ cause: 'class', from: 1, to: 2 }, { cause: 'item', from: 0, to: 0.35 }] });
    expect(out[1]).toMatchObject({ from: null, to: null, causes: [{ cause: 'scan', from: 9, to: 10 }] });
  });
  it('writes a reading only when it changes, and joins two devices without a stale one coming on top', () => {
    const a = noteAccount({}, [['lab', T, 0.4]])!;
    expect(noteAccount(a, [['lab', T + D, 0.4]])).toBeNull();
    const b = noteAccount(a, [['lab', T + 2 * D, 0.45]])!;
    const old = noteAccount({}, [['lab', T + D, 0.4], ['res', T, 0.35]])!;
    expect(mergeLog(b, old)).toEqual({ lab: [[T, 0.4], [T + 2 * D, 0.45]], res: [[T, 0.35]] });
    expect(mergeLog(old, b)).toEqual(mergeLog(b, old));
  });
});
