import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TOUR_ID, endTour } from '../src/core/tour';
import { startWhenReady, type GuideDeps } from '../src/modules/guide';

/** The galaxy draws its bar first and its rows a moment later: the guide used to start on the bar alone, one step of five. */
const deps = () => ({ doc: document, store: { get: (_k: string, d: unknown) => d, set: () => {} }, t: (k: string) => `${k}|text` }) as unknown as GuideDeps;
const add = (html: string) => document.body.insertAdjacentHTML('beforeend', html);
const count = () => document.getElementById(TOUR_ID)?.shadowRoot?.querySelectorAll('.track i').length ?? 0;
const ROWS = '<div class="cellPlayerName"><b class="fut-g-name"></b><i class="fut-mk-flag"></i><i class="fut-g-rank"></i></div><i class="fut-g-dval"></i>';

describe('a guide asked for from another page', () => {
  beforeEach(() => { vi.useFakeTimers(); document.body.replaceChildren(); });
  afterEach(() => { endTour(); vi.useRealTimers(); });

  it('waits for the whole surface, then shows every step', async () => {
    startWhenReady(deps(), 'galaxy');
    add('<div id="fut-galaxy-bar"></div>');
    await vi.advanceTimersByTimeAsync(300);
    expect(count()).toBe(0);
    add(ROWS);
    await vi.advanceTimersByTimeAsync(0);
    expect(count()).toBe(5);
  });

  it('starts with what there is when the rest never comes (an empty system), and only once', async () => {
    add('<div id="fut-galaxy-bar"></div>');
    startWhenReady(deps(), 'galaxy');
    await vi.advanceTimersByTimeAsync(4100);
    expect(document.getElementById(TOUR_ID)).not.toBeNull();
    endTour();
    add(ROWS);
    await vi.advanceTimersByTimeAsync(9000);
    expect(document.getElementById(TOUR_ID)).toBeNull();
  });
});
