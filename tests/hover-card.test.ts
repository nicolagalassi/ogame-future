// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { explain, HOVER_CARD_ID, watchHoverCards } from '../src/core/hover-card';
import { TAP_TIP_ID, watchTapTips } from '../src/core/tap-tip';
import { BOARD_KEY } from '../src/engines/orion';
import { watchOrion } from '../src/modules/orion';
import { hoverCards, type HoverKit } from '../src/modules/orion/hover';
import { MemoryStore, Store } from '../src/core/storage';
import { translator } from '../src/core/i18n';

const over = (el: Element) => el.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
const card = () => document.getElementById(HOVER_CARD_ID);
const media = (...on: string[]) => vi.stubGlobal('matchMedia', (q: string) => ({ matches: on.includes(q) }));
const esc = () => document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));

describe('small windows on Future\'s figures', () => {
  let stop = () => undefined as void;
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => {
    stop();
    document.body.innerHTML = '';
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });
  const two = () => {
    document.body.innerHTML = '<div class="fut-a" title="testo A"><b title="dentro">1</b></div><div class="fut-b" title="testo B">2</div><p>3</p>';
    const [a, b] = [document.querySelector('.fut-a')!, document.querySelector('.fut-b')!];
    const build = vi.fn((s: string) => Object.assign(document.createElement('div'), { textContent: s }));
    explain(a, () => build('A'));
    explain(b, () => build('B'));
    return { a, b, build };
  };

  it('opens after a rest, passes at once to the next, and gives the plain titles back', () => {
    media('(hover: hover)');
    const { a, b, build } = two();
    stop = watchHoverCards(document);
    over(a.querySelector('b')!);
    expect(card()).toBeNull();
    // Nothing is built for a mouse that only passes by.
    expect(build).not.toHaveBeenCalled();
    vi.advanceTimersByTime(200);
    expect(card()!.textContent).toBe('A');
    // The browser's own bubble would open over it.
    expect([a.getAttribute('title'), a.querySelector('b')!.getAttribute('title')]).toEqual([null, null]);
    over(b);
    expect(card()!.textContent).toBe('B');
    expect([a.getAttribute('title'), a.querySelector('b')!.getAttribute('title'), b.getAttribute('title')]).toEqual(['testo A', 'dentro', null]);
    over(document.querySelector('p')!);
    expect(card()).toBeNull();
    expect(b.getAttribute('title')).toBe('testo B');
  });

  it('closes with Esc, a click and a scroll, and never opens for a mouse that left first', () => {
    media('(hover: hover)');
    const { a } = two();
    stop = watchHoverCards(document);
    for (const end of [esc, () => a.dispatchEvent(new MouseEvent('mousedown', { bubbles: true })), () => window.dispatchEvent(new Event('scroll'))]) {
      over(a);
      vi.advanceTimersByTime(200);
      expect(card()).not.toBeNull();
      end();
      expect(card()).toBeNull();
      expect(a.getAttribute('title')).toBe('testo A');
    }
    over(a);
    over(document.querySelector('p')!);
    vi.advanceTimersByTime(500);
    expect(card()).toBeNull();
  });

  it('opens on a tap where there is no mouse, in place of the plain text, and once', () => {
    media('(pointer: coarse)');
    const { a } = two();
    const offTap = watchTapTips(document);
    const offHover = watchHoverCards(document);
    stop = () => { offTap(); offHover(); };
    // The mouse events a tap also makes open nothing.
    over(a);
    vi.advanceTimersByTime(200);
    expect(card()).toBeNull();
    a.dispatchEvent(new MouseEvent('click', { bubbles: true, composed: true }));
    expect(document.getElementById(TAP_TIP_ID)!.textContent).toBe('A');
    a.dispatchEvent(new MouseEvent('click', { bubbles: true, composed: true }));
    expect(document.getElementById(TAP_TIP_ID)).toBeNull();
  });

  it('draws a delivery\'s fleets against the largest, and the ships it takes', () => {
    const x = hoverCards({ doc: document, t: translator('it'), fmt: String } as unknown as HoverKit).cargo([{ n: 2, cap: 50 }, { n: 3, cap: 100 }], [{ name: 'Cargo Pesante', n: '4' }]);
    expect([...x.querySelectorAll<HTMLElement>('.bar i')].map((i) => i.style.width)).toEqual(['50%', '100%']);
    expect(x.querySelector('.on')!.textContent).toBe('Ondata 3');
    expect(x.querySelector('.foot')!.textContent).toBe('Cargo Pesante4');
  });

  it('says on Orion the same figures as the part it opens on', () => {
    media('(hover: hover)');
    vi.spyOn(Element.prototype, 'getClientRects').mockReturnValue([{}] as never);
    const res = (cls: string, name: string, n: string) => `<span class="rewardLine"><resource-icon class="${cls}"></resource-icon><span class="rewardName">${name}</span><span class="rewardAmount">≈${n}</span></span>`;
    document.body.innerHTML = `<span id="lithiumAmount">60.000.000</span><div id="scannerResultHolder"><div class="scannerResultCard"><div class="scannerResultTitle"><span class="scannerResultName">Difendere</span></div>
      <div class="scannerResultTable"><div class="scannerResultRow header"></div><div class="scannerResultRow"><span class="cell">10</span><span class="cell"><a href="#">[1:2:5]</a></span><span class="cell">2h</span><span class="cell">1</span><span class="cell">1</span><span class="cell">Battaglia</span><span class="cell" data-tooltip-title="5.000.000"><lithium-icon></lithium-icon>5M</span></div></div>
      <div class="scannerResultRewards"><span class="scannerResultRewardsList">${res('metal', 'Metallo', '60.000.000')}${res('crystal', 'Cristallo', '20.000.000')}</span></div></div></div>`;
    const store = new Store(new MemoryStore(), 't-hover');
    store.set(BOARD_KEY, true);
    watchOrion({ doc: document, store, t: translator('it'), locale: 'it', sim: { server: 's1-it', lang: 'it', tool: () => 'ogametools', player: () => null } } as never);
    stop = watchHoverCards(document);
    const read = (q: string) => {
      esc();
      over(document.querySelector(q)!);
      vi.advanceTimersByTime(200);
      return card()!;
    };
    const row = read('.fut-or-brow .rw');
    for (const x of ['Difendere', '[1:2:5]', '60,0M', '20,0M', '5,0M', 'Puoi lanciarla', '55,0M']) expect(row.textContent).toContain(x);
    const shares = [...row.querySelectorAll('.pc')].map((x) => parseInt(x.textContent!, 10));
    expect(shares.reduce((a, b) => a + b, 0)).toBe(100);
    // The × of the window is the row's own.
    const x = document.querySelector('.fut-or-brow .bar b')!.textContent!;
    expect(read('.fut-or-brow .bar').querySelector('.hd b')!.textContent).toBe(x);
    expect(read('.fut-or-tag').querySelector('.hd b')!.textContent).toBe(x);
    expect(read('.fut-or-free').textContent).toContain(document.querySelector('.fut-or-free b')!.textContent);
    expect(read('.fut-or-go').textContent).toContain('1/1');
    // Nothing a player cannot read: no key, no missing figure.
    for (const q of ['.fut-or-brow', '.fut-or-tag', '.fut-or-worth', '.fut-or-go', '.fut-or-tank', '.fut-or-kline .fut-or-k']) if (document.querySelector(q)) expect(read(q).textContent).not.toMatch(/orion\.|NaN|undefined/);
  });
});
