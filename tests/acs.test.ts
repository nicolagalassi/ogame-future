// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { unionArrival, type FleetDispatcher } from '../src/data/fleet-dispatcher';
import { acsTiming, clockSpan } from '../src/engines/fleet';
import { drawAcs, watchAcs } from '../src/modules/fleet/acs';
import { clockOffset } from '../src/modules/reminders';

const MIN = 60_000;
const NOW = Date.UTC(2026, 10, 30, 20, 0, 0);

describe('acsTiming', () => {
  it('a fleet that lands before the ACS does not delay it', () => {
    const t = acsTiming(NOW + 60 * MIN, NOW, 40 * MIN)!;
    expect(t).toMatchObject({ delay: 0, state: 'onTime' });
    // Sent by 60 - 40 / 1.3 minutes from now, it still makes it.
    expect(t.sendBy).toBeCloseTo(NOW + 60 * MIN - (40 * MIN) / 1.3);
    expect(t.spare).toBeCloseTo(60 * MIN - (40 * MIN) / 1.3);
    expect(acsTiming(NOW + 60 * MIN, NOW, 60 * MIN)?.state).toBe('onTime');
  });

  it('a slower fleet delays it, up to 30 % of the flight the ACS still has', () => {
    const t = acsTiming(NOW + 60 * MIN, NOW, 70 * MIN)!;
    expect(t).toMatchObject({ delay: 10 * MIN, state: 'delays' });
    expect(t.spare).toBeGreaterThan(0);
    // Exactly 30 % later still joins.
    expect(acsTiming(NOW + 100 * MIN, NOW, 130 * MIN)).toMatchObject({ delay: 30 * MIN, state: 'delays', spare: 0 });
  });

  it('beyond 30 % the game refuses it: too late, no time left to send', () => {
    const t = acsTiming(NOW + 100 * MIN, NOW, 131 * MIN)!;
    expect(t.state).toBe('tooLate');
    expect(t.spare).toBeLessThan(0);
    // An ACS already landed takes nobody.
    expect(acsTiming(NOW - MIN, NOW, MIN)?.state).toBe('tooLate');
  });

  it('nothing to say without a landing time or a flight', () => {
    expect(acsTiming(0, NOW, MIN)).toBeNull();
    expect(acsTiming(NOW + MIN, NOW, 0)).toBeNull();
    expect(acsTiming(NOW + MIN, NOW, Number.NaN)).toBeNull();
  });

  it('clockSpan writes hours, minutes and seconds as the game does', () => {
    expect(clockSpan(0)).toBe('0:00:00');
    expect(clockSpan(3_723_999)).toBe('1:02:03');
    expect(clockSpan(26 * 3_600_000)).toBe('26:00:00');
    expect(clockSpan(-5)).toBe('0:00:00');
  });
});

const fd = (over: Partial<FleetDispatcher> = {}) => ({ mission: 2, union: 7, unions: { a: { id: '7', time: (NOW + 60 * MIN) / 1000 } }, getDuration: () => 70 * 60, ...over }) as FleetDispatcher;

describe('unionArrival', () => {
  it('the landing time of the ACS picked, ids as numbers or strings', () => {
    expect(unionArrival(fd())).toBe(NOW + 60 * MIN);
    expect(unionArrival(fd({ unions: [{ id: 7, time: String((NOW + MIN) / 1000) }] }))).toBe(NOW + MIN);
  });

  it('none without the ACS mission, an ACS picked, or one the game lists', () => {
    expect(unionArrival(fd({ mission: 1 }))).toBeNull();
    expect(unionArrival(fd({ union: 0 }))).toBeNull();
    expect(unionArrival(fd({ union: 8 }))).toBeNull();
    expect(unionArrival(fd({ unions: undefined }))).toBeNull();
  });
});

const t = (key: string, vars: Record<string, string | number> = {}) => `${key}${Object.values(vars).length ? `(${Object.values(vars).join('|')})` : ''}`;
const setDispatcher = (value: unknown) => ((window as unknown as { fleetDispatcher: unknown }).fleetDispatcher = value);

function page(): HTMLUListElement {
  document.body.innerHTML = '<div id="fleet2"><ul id="fleetBriefingPart1"><li>Durata <span class="value" id="duration">1:10:00 h</span></li></ul></div>';
  delete document.documentElement.dataset.futAcs;
  return document.getElementById('fleetBriefingPart1') as HTMLUListElement;
}
const rows = () => [...document.querySelectorAll<HTMLElement>('.fut-acs')];

afterEach(() => setDispatcher(undefined));

describe('ACS lines on page 2', () => {
  it('shows the delay and the time left to join above the game summary', () => {
    const list = page();
    setDispatcher(fd());
    drawAcs(document, t, 'it', NOW);
    expect(rows().map((r) => r.querySelector('.value')!.textContent)).toEqual(['+0:10:00', expect.stringMatching(/^fleet\.acs\.by\(0:06:09\|/)]);
    expect(list.firstElementChild).toBe(rows()[0]);
    expect(list.children[2]!.querySelector('#duration')).not.toBeNull();
    expect(rows()[0]!.title).toContain('fleet.acs.hint');
    // Drawn again: the same two lines, updated in place.
    drawAcs(document, t, 'it', NOW + 5 * MIN);
    expect(rows()).toHaveLength(2);
    expect(rows()[0]!.querySelector('.value')!.textContent).toBe('+0:15:00');
  });

  it('says too late past 30 %, and goes away when the ACS is dropped', () => {
    page();
    setDispatcher(fd({ getDuration: () => 90 * 60 }));
    drawAcs(document, t, 'it', NOW);
    expect(rows().map((r) => r.querySelector('.value')!.textContent)).toEqual(['fleet.acs.tooLate', 'fleet.acs.tooLate']);
    setDispatcher(fd({ union: 0 }));
    drawAcs(document, t, 'it', NOW);
    expect(rows()).toHaveLength(0);
  });

  it("follows the game's clock and the player's changes, once per page, on the server's time", async () => {
    page();
    document.body.insertAdjacentHTML('afterbegin', '<span class="OGameClock">20:00:00</span>');
    // The game's clock is three hours ahead of this computer's.
    const ts = document.createElement('meta');
    ts.name = 'ogame-timestamp';
    ts.content = String((Date.now() + 3 * 3_600_000) / 1000);
    document.head.append(ts);
    const offset = clockOffset(document, Date.now());
    let arrival = Date.now() + offset + 60 * MIN;
    setDispatcher({ ...fd(), unions: { a: { id: 7, time: arrival / 1000 } }, getDuration: () => 30 * 60 });
    watchAcs(document, t, 'it', offset);
    watchAcs(document, t, 'it', offset);
    expect(rows()).toHaveLength(2);
    expect(rows()[0]!.querySelector('.value')!.textContent).toBe('+0:00:00');
    // The ACS now lands in 25 minutes: the next tick of the game's clock redraws.
    arrival = Date.now() + offset + 25 * MIN;
    setDispatcher({ ...fd(), unions: { a: { id: 7, time: arrival / 1000 } }, getDuration: () => 30 * 60 });
    document.querySelector('.OGameClock')!.textContent = '20:00:01';
    await new Promise((r) => setTimeout(r, 0));
    expect(rows()[0]!.querySelector('.value')!.textContent).toMatch(/^\+0:0(4:5\d|5:00)$/);
    // The game rewrites its summary (slower speed): redrawn from that change too, and it settles.
    setDispatcher({ ...fd(), unions: { a: { id: 7, time: arrival / 1000 } }, getDuration: () => 35 * 60 });
    document.getElementById('duration')!.textContent = '0:35:00 h';
    await new Promise((r) => setTimeout(r, 0));
    expect(rows()[0]!.querySelector('.value')!.textContent).toBe('fleet.acs.tooLate');
    // The player picks another mission: the lines go at once.
    setDispatcher(fd({ mission: 1 }));
    document.getElementById('fleet2')!.click();
    await new Promise((r) => setTimeout(r, 0));
    expect(rows()).toHaveLength(0);
    ts.remove();
  });
});
