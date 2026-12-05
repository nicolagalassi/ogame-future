import { afterEach, describe, expect, it, vi } from 'vitest';
import { translator } from '../src/core/i18n';
import { DEFENCES, SHIPS, techName } from '../src/data/tech-names';
import { decorateTooltip, foldName, phalanxClock, readFleetRow, rowSimLink, scanAge, watchFleetSim, type FleetSimOptions } from '../src/modules/fleet-sim';
import { EVENT_ROW_V13, PHALANX_V13 } from './fleet-sim-v13';

const t = translator('it');
const names = () => {
  const map = new Map<string, number>();
  for (const id of [...SHIPS, ...DEFENCES]) map.set(foldName(techName(id, 'it', {}, t)), id);
  return map;
};
const options = (home: FleetSimOptions['home'] = () => null, now = () => 0): FleetSimOptions => ({
  doc: document,
  t,
  names,
  home,
  now,
  sim: { server: 's284-it', lang: 'it', tool: () => 'osims', player: () => ({ coords: '6:190:8', researches: { 109: 20 }, classId: 0 }) },
});
const prefillOf = (url: string) => JSON.parse(atob(url.split('#prefill=')[1]!));

afterEach(() => {
  document.body.innerHTML = '';
});

describe('fleets in the event list and the phalanx', () => {
  it('reads an own transport of the event list: ships by id, cargo, own side', () => {
    document.body.innerHTML = EVENT_ROW_V13;
    const f = readFleetRow(document.querySelector('.eventFleet')!, names())!;
    expect(f).toMatchObject({ origin: '7:301:8', destination: '6:190:8', side: 'own', destMoon: false, ships: { 203: 118102 } });
    expect(f.cargo).toEqual({ metal: 3411439568, crystal: 4332248714, deuterium: 1636276509 });
  });

  it('reads the phalanx rows: someone else s fleets, names in any case', () => {
    document.body.innerHTML = PHALANX_V13;
    const [a, b] = [...document.querySelectorAll('#phalanxEventContent .eventFleet')].map((r) => readFleetRow(r, names())!);
    expect(a).toMatchObject({ origin: '1:53:16', destination: '1:53:12', side: 'neutral', ships: { 204: 1706, 205: 1615, 206: 378, 207: 212 } });
    expect(b!.ships).toEqual({ 215: 9995 });
  });

  it('simulates the phalanx fleet as the defender where it lands, the player attacking', () => {
    document.body.innerHTML = PHALANX_V13;
    const d = prefillOf(rowSimLink(options(), document.querySelector('#phalanxEventContent .eventFleet')!)!);
    expect(d[0][0].planet).toEqual({ galaxy: '6', system: '190', position: '8' });
    expect(d[0][0].research[109].level).toBe(20);
    expect(d[1][0].planet).toEqual({ galaxy: '1', system: '53', position: '12' });
    expect(d[1][0].ships[204]).toEqual({ count: 1706 });
  });

  it('a hostile fleet coming at a body of the player: the player defends there', () => {
    document.body.innerHTML = PHALANX_V13;
    const row = document.querySelector('#phalanxEventContent .eventFleet')!;
    row.querySelector('.countDown span')!.className = 'hostile textBeefy';
    const home = vi.fn((coords: string, moon: boolean) => (coords === '1:53:12' && !moon ? { ships: { 202: 3 }, defence: { 401: 50 } } : null));
    const d = prefillOf(rowSimLink(options(home), row)!);
    expect(home).toHaveBeenCalledWith('1:53:12', false);
    expect(d[0][0].ships[205]).toEqual({ count: 1615 });
    expect(d[1][0].defence).toEqual({ 401: { count: 50 } });
  });

  it('no button when the ships are not known', () => {
    document.body.innerHTML = PHALANX_V13;
    const row = document.querySelector('#phalanxEventContent .eventFleet')!;
    const tip = row.querySelector('.detailsFleet [data-tooltip-title]')!;
    tip.setAttribute('data-tooltip-title', '<div class="htmlTooltip"><table class="fleetinfo"><tr><td>Caccia Leggero:</td><td class="value">?</td></tr></table></div>');
    expect(rowSimLink(options(), row)).toBeNull();
  });

  it('puts «Simula» in the tooltip the game draws for a row, once, and makes it reachable', () => {
    document.body.innerHTML = PHALANX_V13;
    const ref = document.querySelector<HTMLElement>('#phalanxEventContent .eventFleet .detailsFleet span')!;
    const setProps = vi.fn();
    Object.assign(ref, { _tippy: { props: { interactive: false }, setProps } });
    ref.setAttribute('aria-describedby', 'tippy-9');
    const root = document.createElement('div');
    root.id = 'tippy-9';
    root.setAttribute('data-tippy-root', '');
    root.innerHTML = ref.getAttribute('data-tooltip-title')!;
    document.body.append(root);
    const open = vi.spyOn(window, 'open').mockReturnValue(null);
    decorateTooltip(options(), root);
    decorateTooltip(options(), root);
    const b = root.querySelectorAll<HTMLButtonElement>('.fut-fsim');
    expect(b).toHaveLength(1);
    expect(b[0]!.textContent).toBe('Simula');
    expect(setProps).toHaveBeenCalledWith({ interactive: true });
    b[0]!.click();
    expect(open.mock.calls[0]![0]).toMatch(/^https:\/\/www\.ogameutilities\.it\/Osims\/it#prefill=/);
    open.mockRestore();
  });

  it('only enemy fleets: never the player own, in the event list only hostile ones', () => {
    document.body.innerHTML = EVENT_ROW_V13;
    const row = document.querySelector('.eventFleet')!;
    expect(rowSimLink(options(), row)).toBeNull();
    row.querySelector('.countDown span')!.className = 'neutral textBeefy';
    expect(rowSimLink(options(), row)).toBeNull();
    row.querySelector('.countDown span')!.className = 'hostile textBeefy';
    expect(rowSimLink(options(), row)).toMatch(/#prefill=/);
    document.body.innerHTML = PHALANX_V13;
    const phx = document.querySelector('#phalanxEventContent .eventFleet')!;
    phx.querySelector('.countDown span')!.className = 'friendly textBeefy';
    expect(rowSimLink(options(), phx)).toBeNull();
  });

  it('the watcher decorates tooltips as the game adds them to the page', async () => {
    document.body.innerHTML = EVENT_ROW_V13;
    document.querySelector('.countDown span')!.className = 'hostile textBeefy';
    watchFleetSim(options());
    const ref = document.querySelector('#eventContent .icon_movement span')!;
    ref.setAttribute('aria-describedby', 'tippy-3');
    const root = document.createElement('div');
    root.id = 'tippy-3';
    root.setAttribute('data-tippy-root', '');
    root.innerHTML = `<div class="tippy-box"><div class="tippy-content">${ref.getAttribute('data-tooltip-title')}</div></div>`;
    document.body.append(root);
    await new Promise((r) => setTimeout(r, 0));
    expect(root.querySelector('.fut-fsim')).not.toBeNull();
  });
});

describe('phalanx: time since the scan', () => {
  it('counts in the title and starts again with a new scan', () => {
    let now = 1_000_000;
    document.body.innerHTML = PHALANX_V13;
    const tick = phalanxClock(options(undefined, () => now));
    tick();
    const age = () => document.querySelector('.ui-dialog-title .fut-phx-age')!.textContent;
    expect(age()).toBe('0s');
    now += 12_400;
    tick();
    expect(age()).toBe('12s');
    // The game's refresh draws new rows.
    document.getElementById('phalanxEventContent')!.replaceWith(Object.assign(document.createElement('div'), { id: 'phalanxEventContent' }));
    tick();
    expect(age()).toBe('0s');
    document.body.innerHTML = '';
    tick();
  });

  it('writes seconds, then minutes past a minute and a half', () => {
    expect(scanAge(-5)).toBe('0s');
    expect(scanAge(89_999)).toBe('89s');
    expect(scanAge(125_000)).toBe('2m 05s');
  });
});
