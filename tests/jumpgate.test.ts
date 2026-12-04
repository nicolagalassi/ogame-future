// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { afterJump, gateClock, gateCooldownMs, GATE_KEY, liveTimers } from '../src/engines/jumpgate';
import { gateLevelInList, recordJump, watchJumpgate } from '../src/modules/fleet/jumpgate';
import { readPlanetList } from '../src/data/planet-list';
import { renderPlanetMenu } from '../src/modules/planet-menu';
import { translator } from '../src/core/i18n';
import { PLANET_LIST_HTML, SNAPSHOT } from './fixtures';

const t = translator('it');
const memory = () => {
  const map = new Map<string, unknown>();
  return { map, get: <T,>(k: string, d: T) => (map.has(k) ? (map.get(k) as T) : d), set: (k: string, v: unknown) => void map.set(k, v) };
};

beforeEach(() => {
  document.head.innerHTML = '';
  document.body.innerHTML = '';
});
afterEach(() => vi.useRealTimers());

describe('jump gate recharge', () => {
  it('follows the level (60 min at 1, 10 at 15, never longer past 15) and the war fleet speed', () => {
    expect(gateCooldownMs(1, 1)).toBe(Math.round(60.02 * 60_000));
    expect(gateCooldownMs(15, 1)).toBe(Math.round(10.04 * 60_000));
    expect(gateCooldownMs(20, 1)).toBe(gateCooldownMs(15, 1));
    expect(gateCooldownMs(1, 4)).toBe(Math.round((60.02 / 4) * 60_000));
    expect(gateCooldownMs(1, 0)).toBe(gateCooldownMs(1, 1));
    for (const unknown of [null, undefined, 0, -1, Number.NaN]) expect(gateCooldownMs(unknown, 1)).toBeNull();
  });

  it('starts both moons after a jump, forgets the timers that ran out and skips a moon of unknown level', () => {
    const next = afterJump({ '9': 500, '8': 5_000 }, 1_000, [{ id: 7, level: 15 }, { id: 2, level: null }], 2);
    expect(next).toEqual({ '8': 5_000, '7': 1_000 + gateCooldownMs(15, 2)! });
    expect(liveTimers(next, 5_000)).toEqual({ '7': next['7'] });
    expect(liveTimers(null, 0)).toEqual({});
  });

  it('prints the time left as a clock', () => {
    expect(gateClock(65_000, 0)).toBe('1:05');
    expect(gateClock(3_601_000, 0)).toBe('1:00:01');
    expect(gateClock(0, 10)).toBe('0:00');
  });

  it('records the game reply to a jump: both moons, or the departure only', () => {
    const s = memory();
    const gate = { levelOf: (id: number) => (id === 7 ? 15 : 1), warSpeed: () => 1 };
    expect(recordJump(s as never, 7, JSON.stringify({ success: true, targetMoon: '2' }), gate, 0)).toBe(true);
    expect(s.get(GATE_KEY, {})).toEqual({ '7': gateCooldownMs(15, 1), '2': gateCooldownMs(1, 1) });
    const only = memory();
    expect(recordJump(only as never, 7, { success: true }, gate, 0)).toBe(true);
    expect(Object.keys(only.get(GATE_KEY, {}))).toEqual(['7']);
    // A refused jump, or a reply that is not JSON, starts nothing.
    expect(recordJump(only as never, 7, { success: false, error: 'x' }, gate, 0)).toBe(false);
    expect(recordJump(only as never, 7, '<html>', gate, 0)).toBe(false);
    expect(recordJump(only as never, 7, null, gate, 0)).toBe(false);
  });

  it('wraps the game reply once: records first, then always runs the game function with its own arguments', () => {
    const s = memory();
    const calls: unknown[] = [];
    const win = window as unknown as { jumpgateDone?: (d: unknown) => void; initJumpgate?: () => void };
    win.jumpgateDone = (d: unknown) => void calls.push(d);
    win.initJumpgate = () => undefined;
    const onJump = vi.fn();
    const gate = { levelOf: () => 3, warSpeed: () => 1, onJump };
    watchJumpgate(document, s as never, 7, (k) => k, undefined, gate);
    watchJumpgate(document, s as never, 7, (k) => k, undefined, gate);
    const reply = JSON.stringify({ success: true, targetMoon: 2, redirectUrl: 'x' });
    win.jumpgateDone!(reply);
    expect(calls).toEqual([reply]);
    expect(onJump).toHaveBeenCalledTimes(1);
    expect(Object.keys(s.get(GATE_KEY, {})).sort()).toEqual(['2', '7']);
    // A dialog that brings its own jumpgateDone is wrapped when it opens.
    win.jumpgateDone = (d: unknown) => void calls.push(`again ${String(d)}`);
    win.initJumpgate!();
    win.jumpgateDone!('{"success":true}');
    expect(calls.at(-1)).toBe('again {"success":true}');
    expect(onJump).toHaveBeenCalledTimes(2);
    delete win.jumpgateDone;
    delete win.initJumpgate;
  });

  it('reads the gate level from the moon link of the planet list', () => {
    document.body.innerHTML = PLANET_LIST_HTML;
    expect(gateLevelInList(document, 2)).toBeNull();
    document.querySelector('a.moonlink')!.setAttribute('data-jumpgatelevel', '6');
    expect(gateLevelInList(document, 2)).toBe(6);
    expect(gateLevelInList(document, 99)).toBeNull();
  });

  const draw = (now: number, gates: Record<string, number>, events?: Parameters<typeof renderPlanetMenu>[0]['events']) =>
    renderPlanetMenu({ doc: document, entries: readPlanetList(document), snapshot: SNAPSHOT, settings: { showTotals: true }, now, locale: 'it', t, onSync: vi.fn(async () => true), events, gates });
  /** Lays the tab out at x 300–360 in a 1000px-wide window, with the banner starting at `bannerLeft`. */
  const layout = (bannerLeft: number | null) => {
    Object.defineProperty(document.documentElement, 'clientWidth', { configurable: true, value: 1000 });
    if (bannerLeft !== null) {
      const banner = document.createElement('div');
      banner.id = 'bannerskyscrapercomponent';
      banner.getBoundingClientRect = () => ({ left: bannerLeft, right: bannerLeft + 160, width: 160, top: 0, bottom: 600, height: 600 }) as DOMRect;
      document.body.append(banner);
    }
    return vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
      return (this.classList.contains('fut-gate') ? { left: 300, right: 360, width: 60, top: 10, bottom: 32, height: 22 } : { left: 0, right: 0, width: 0, top: 0, bottom: 0, height: 0 }) as DOMRect;
    });
  };
  afterEach(() => {
    vi.restoreAllMocks();
    Reflect.deleteProperty(document.documentElement, 'clientWidth');
  });

  it('hangs the time left off the planet row, ticks it, and greys the moon until the gate is ready', () => {
    vi.useFakeTimers();
    vi.setSystemTime(0);
    document.body.innerHTML = PLANET_LIST_HTML;
    layout(400);
    draw(0, { '2': 65_000 });
    const row = document.querySelector<HTMLElement>('#planet-1')!;
    const tab = row.querySelector<HTMLElement>(':scope > .fut-gate')!;
    expect(row.classList.contains('fut-gate-out')).toBe(true);
    expect(tab.querySelector('.t')!.textContent).toBe('1:05');
    expect(tab.title).toMatch(/^Portale della luna in ricarica: di nuovo pronto alle /);
    // Nothing on the planet's own lines: the flights keep their room.
    expect(row.querySelector('.fut-line3')).toBeNull();
    const moon = row.querySelector<HTMLElement>('a.moonlink')!;
    expect(moon.classList.contains('fut-gate-wait')).toBe(true);
    expect(moon.querySelector('.fut-gate-sr')!.textContent).toBe(tab.title);
    expect(document.querySelector('#planet-3 .fut-gate')).toBeNull();
    vi.advanceTimersByTime(5_000);
    expect(tab.querySelector('.t')!.textContent).toBe('1:00');
    vi.advanceTimersByTime(60_000);
    expect(tab.isConnected).toBe(false);
    expect(row.classList.contains('fut-gate-out')).toBe(false);
    expect(moon.classList.contains('fut-gate-wait')).toBe(false);
    expect(moon.querySelector('.fut-gate-sr')).toBeNull();
    // A redraw leaves nothing behind.
    draw(0, { '2': 65_000 });
    draw(70_000, {});
    expect(document.querySelector('.fut-gate, .fut-gate-wait, .fut-gate-sr, .fut-gate-out')).toBeNull();
  });

  it('never lays the tab over the banner or past the screen: it sits on the moon tile instead', () => {
    document.body.innerHTML = PLANET_LIST_HTML;
    layout(340);
    draw(0, { '2': 65_000 });
    const row = document.querySelector<HTMLElement>('#planet-1')!;
    expect(row.classList.contains('fut-gate-out')).toBe(false);
    expect(row.querySelector('a.moonlink > .fut-gate.fut-gate-in .t')!.textContent).toBe('1:05');
    // No banner, but a window that ends before the tab does.
    document.body.innerHTML = PLANET_LIST_HTML;
    layout(null);
    Object.defineProperty(document.documentElement, 'clientWidth', { configurable: true, value: 350 });
    draw(0, { '2': 65_000 });
    expect(document.querySelector('#planet-1 a.moonlink > .fut-gate-in')).not.toBeNull();
  });

  it('leaves the line of fleets in flight alone', () => {
    document.body.innerHTML = PLANET_LIST_HTML;
    layout(null);
    const entries = readPlanetList(document);
    draw(0, { '2': 12 * 60_000 + 1_000 }, new Map([[`${entries[0]!.coords}|p`, { attack: null, spy: null, own: [{ mission: 15, way: 'out' as const, count: 2, first: 3_000 }] }]]));
    expect(document.querySelector('#planet-1 .fut-line3 .fut-gate')).toBeNull();
    expect(document.querySelector('#planet-1 .fut-line3 .fut-flights')).not.toBeNull();
    expect(document.querySelector('#planet-1 > .fut-gate .t')!.textContent).toBe('12:01');
  });
});
