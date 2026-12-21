import { afterEach, describe, expect, it, vi } from 'vitest';
import { TAP_TIP_ID, tipTarget, watchTapTips } from '../src/core/tap-tip';

const tap = (el: Element) => el.dispatchEvent(new MouseEvent('click', { bubbles: true, composed: true }));

describe('tap tips: on a phone, a tap shows what a title explains', () => {
  afterEach(() => {
    document.body.innerHTML = '';
    vi.unstubAllGlobals();
  });

  it('shows the title of a part of Future, never of the game\'s own or of what a tap acts on', () => {
    vi.stubGlobal('matchMedia', (q: string) => ({ matches: q === '(pointer: coarse)' }));
    document.body.innerHTML = `
      <div class="fut-or-val"><span class="fut-or-meter" title="Questa rende il 88% del massimo"><i></i></span>
        <button class="fut-x" title="Copia">C</button></div>
      <div class="game" title="del gioco"><span id="g">x</span></div>
      <div class="msg fut-carded"><span id="gm" title="tooltip del gioco">y</span></div>`;
    const stop = watchTapTips(document);
    tap(document.querySelector('.fut-or-meter i')!);
    expect(document.getElementById(TAP_TIP_ID)!.textContent).toBe('Questa rende il 88% del massimo');
    // A second tap on it only closes it.
    tap(document.querySelector('.fut-or-meter')!);
    expect(document.getElementById(TAP_TIP_ID)).toBeNull();
    tap(document.querySelector('.fut-or-meter')!);
    expect(document.getElementById(TAP_TIP_ID)).not.toBeNull();
    // The next tap takes it away; a button does what it does, without a bubble.
    tap(document.querySelector('button')!);
    expect(document.getElementById(TAP_TIP_ID)).toBeNull();
    tap(document.getElementById('g')!);
    expect(document.getElementById(TAP_TIP_ID)).toBeNull();
    // A game element inside a message Future decorates keeps the game's own tooltip.
    tap(document.getElementById('gm')!);
    expect(document.getElementById(TAP_TIP_ID)).toBeNull();
    stop();
  });

  it('reaches inside Future\'s windows (shadow roots), and stays away from a row that opens something', () => {
    const host = document.createElement('div');
    host.id = 'fut-journal';
    document.body.append(host);
    const root = host.attachShadow({ mode: 'open' });
    root.innerHTML = `<b class="tot" title="Bilancio del giorno">12M</b><div class="row" style="cursor: pointer"><span title="no">r</span></div>`;
    const path = (el: Element) => {
      let got: EventTarget[] = [];
      el.addEventListener('click', (e) => { got = e.composedPath(); }, { once: true });
      tap(el);
      return got;
    };
    expect(tipTarget(path(root.querySelector('.tot')!))?.getAttribute('title')).toBe('Bilancio del giorno');
    expect(tipTarget(path(root.querySelector('.row span')!))).toBeNull();
  });

  it('does nothing with a mouse', () => {
    vi.stubGlobal('matchMedia', () => ({ matches: false }));
    document.body.innerHTML = '<span class="fut-a" title="t">x</span>';
    watchTapTips(document);
    tap(document.querySelector('span')!);
    expect(document.getElementById(TAP_TIP_ID)).toBeNull();
  });
});
