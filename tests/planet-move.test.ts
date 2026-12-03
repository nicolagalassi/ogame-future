// @vitest-environment jsdom
// @vitest-environment-options { "url": "https://s808-en.ogame.gameforge.com/game/index.php?page=ingame&component=overview" }
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fleetsAfterMove, MOVE_REMIND_BEFORE, readPlanetMove, recordPlanetMove } from '../src/data/planet-move';
import { decorateOverviewMove, moveReminder } from '../src/modules/planet-move';
import { readPlanetList } from '../src/data/planet-list';
import { icon } from '../src/core/icons';
import { renderPlanetMenu } from '../src/modules/planet-menu';
import { closeDashboard, openDashboard } from '../src/modules/dashboard';
import { MemoryStore, Store } from '../src/core/storage';
import { translator } from '../src/core/i18n';
import { REMINDERS_KEY, type Reminder } from '../src/engines/reminders';
import { PLANET_LIST_HTML, SNAPSHOT } from './fixtures';

const t = translator('it');
const TS = 1_796_315_757;
// The overview's relocation block and countdown script (OGame 13.2, 2026-12-03), made-up ids and token.
const overview = (opts: { breakup?: boolean; moving?: boolean } = {}) => {
  document.head.innerHTML = `<meta name="ogame-planet-id" content="3"><meta name="ogame-timestamp" content="${TS}"><meta name="ogame-planet-name" content="Roshar">`;
  const icon = opts.breakup
    ? '<span class="tooltip planetMoveIcons planetMoveBreakup icon" data-tooltip-title="Durante il trasferimento del tuo pianeta sono subentrati i seguenti problemi: \n\nFlotte attive\n"></span>'
    : '<span class="tooltip planetMoveIcons planetMoveOk icon" data-tooltip-title="Nessun ostacolo."></span>';
  const block = opts.moving === false ? '' : `<span class="planetMoveProgress fleft">${icon}<span id="moveProgress">
    <a id="moveCountdown" class="tooltip js_hideTipOnMobile undermark" href="https://s808-en.ogame.gameforge.com/game/index.php?page=ingame&amp;component=galaxy&amp;galaxy=1&amp;system=473&amp;position=4" data-tooltip-title="[1:473:4]">23o 59m</a>
    <a class="tooltip js_hideTipOnMobile cancelMove icon_link" href="javascript:void(0);" rel="https://s808-en.ogame.gameforge.com/game/index.php?page=ingame&amp;component=overview&amp;action=planetMove&amp;moveAction=cancelMove&amp;planetId=3&amp;asJson=1&amp;token=x" data-tooltip-title="annulla"><span class="icon icon_quit"></span></a></span></span>`;
  document.body.innerHTML = `<div id="planetdata"><div id="planetOptions">${block}</div></div>
    <script>var planetMoveCooldown = 86395;
            new SimpleCountdownTimer(
            \`#moveCountdown\`,
            86395,
            "https://s808-en.ogame.gameforge.com/game/index.php?page=ingame&component=overview"
        )</script>`;
};

beforeEach(() => {
  document.head.innerHTML = '';
  document.body.innerHTML = '';
});

describe('planet relocation', () => {
  it('reads destination and arrival (server clock) from the overview of the moving planet', () => {
    overview();
    expect(readPlanetMove(document)).toEqual({ planetId: '3', move: { to: '1:473:4', end: (TS + 86_395) * 1000, problem: null } });
  });

  it("keeps the game's warning when something stands in the way", () => {
    overview({ breakup: true });
    expect(readPlanetMove(document)?.move?.problem).toBe('Durante il trasferimento del tuo pianeta sono subentrati i seguenti problemi: Flotte attive');
  });

  it('says "not moving" on an overview without a relocation, and nothing when the page cannot tell', () => {
    overview({ moving: false });
    expect(readPlanetMove(document)).toEqual({ planetId: '3', move: null });
    overview();
    document.querySelector('script')!.remove();
    expect(readPlanetMove(document)).toBeUndefined();
  });

  it('stores what the overview said, forgets a cancelled or landed relocation', () => {
    const move = { to: '1:473:4', end: 10_000, problem: null };
    const kept = recordPlanetMove({ 9: { to: '2:2:2', end: 500, problem: null } }, { planetId: '3', move }, 1_000);
    expect(kept).toEqual({ 3: move });
    expect(recordPlanetMove(kept, { planetId: '3', move: null }, 1_000)).toEqual({});
    expect(recordPlanetMove(kept, undefined, 20_000)).toEqual({});
  });

  it('sees an own fleet of the planet or its moon still flying when the relocation lands', () => {
    const fleet = (side: string, arrival: number, from: string, to: string, type = 'planet') => ({ side, arrival, from: { coords: from, type }, to: { coords: to, type: 'planet' } });
    expect(fleetsAfterMove([fleet('own', 5_000, '1:473:7', '2:2:2')], '1:473:7', 6_000)).toBe(false);
    expect(fleetsAfterMove([fleet('own', 7_000, '1:473:7', '2:2:2')], '1:473:7', 6_000)).toBe(true);
    expect(fleetsAfterMove([fleet('own', 7_000, '1:473:7', '2:2:2', 'moon')], '1:473:7', 6_000)).toBe(true);
    expect(fleetsAfterMove([fleet('own', 7_000, '3:3:3', '1:473:7')], '1:473:7', 6_000)).toBe(true);
    expect(fleetsAfterMove([fleet('hostile', 7_000, '3:3:3', '1:473:7')], '1:473:7', 6_000)).toBe(false);
    expect(fleetsAfterMove([fleet('own', 7_000, '3:3:3', '4:4:4')], '1:473:7', 6_000)).toBe(false);
  });

  it('reminds an hour before arrival, and offers no reminder once that hour has begun', () => {
    const move = { to: '1:473:4', end: 10 * MOVE_REMIND_BEFORE, problem: null };
    expect(moveReminder(3, move, 'Roshar', t, 0)).toEqual({ id: `move:3:${move.end}`, label: "Roshar: il trasferimento verso [1:473:4] arriva tra un'ora", at: 9 * MOVE_REMIND_BEFORE });
    expect(moveReminder(3, move, 'Roshar', t, 9 * MOVE_REMIND_BEFORE)).toBeNull();
  });

  it("writes the arrival and the bell beside the game's countdown, leaving its cancel link alone", () => {
    overview();
    const store = new Store(new MemoryStore(), 'x');
    const seen = readPlanetMove(document)!;
    vi.useFakeTimers({ now: TS * 1000 });
    decorateOverviewMove({ doc: document, store, t, locale: 'it', planetId: seen.planetId, move: seen.move!, offset: 0, name: 'Roshar' });
    vi.useRealTimers();
    const end = document.querySelector('#moveCountdown + .fut-move-end')!;
    expect(end.textContent).toMatch(/^→ \S+ \d\d:\d\d$/);
    const bell = document.querySelector<HTMLButtonElement>('.fut-move-end + .fut-move-obell')!;
    expect(bell.title).toBe("Avvisami un'ora prima dell'arrivo");
    bell.click();
    expect(store.get<Reminder[]>(REMINDERS_KEY, []).map((r) => r.at)).toEqual([(TS + 86_395) * 1000 - MOVE_REMIND_BEFORE]);
    expect(bell.title).toBe("Togli l'avviso di un'ora prima");
    expect(document.querySelectorAll('.cancelMove')).toHaveLength(1);
  });

  it('shows the relocation on the moving planet of the menu: icon and time left, where and when in the tooltip, no bell', () => {
    document.body.innerHTML = PLANET_LIST_HTML;
    const now = 1_000_000;
    renderPlanetMenu({ doc: document, entries: readPlanetList(document), snapshot: SNAPSHOT, settings: { showTotals: true }, now, locale: 'it', t, onSync: vi.fn(async () => true),
      moves: { 1: { to: '1:473:4', end: now + 5_000 + 2 * 3_600_000 + 5 * 60_000, problem: 'Flotte attive' } }, offset: 5_000 });
    const chip = document.querySelector<HTMLElement>('#planet-1 .fut-line3 .fut-move')!;
    expect(chip.querySelector('.t')!.textContent).toBe('2h 05m');
    expect(chip.title).toMatch(/^Trasferimento verso \[1:473:4\], arrivo .+\nFlotte attive$/);
    // A problem turns the time orange; the icon stays the relocation's (no warning triangle), the reason in the tooltip.
    expect(chip.classList.contains('fut-move-warn')).toBe(true);
    expect(chip.querySelector('svg')!.outerHTML).toBe(icon(document, 'swap', 11).outerHTML);
    // The bell lives on the overview and in the Dashboard: the menu is full enough (Nicola, 2026-12-03).
    expect(document.querySelector('#planet-1 button')).toBeNull();
    expect(document.querySelector('#planet-1')!.classList.contains('fut-has-flights')).toBe(true);
    expect(document.querySelector('#planet-3 .fut-move')).toBeNull();
  });

  it('shrinks to the hours when fleets in flight share the line', () => {
    document.body.innerHTML = PLANET_LIST_HTML;
    const entries = readPlanetList(document);
    const e = entries.find((x) => x.planetId === 1)!;
    const events = new Map([[`${e.coords}|p`, { attack: null, spy: null, own: [{ mission: 15, way: 'out' as const, count: 2, first: 3_000 }] }]]);
    renderPlanetMenu({ doc: document, entries, snapshot: SNAPSHOT, settings: { showTotals: true }, now: 0, locale: 'it', t, onSync: vi.fn(async () => true), events,
      moves: { 1: { to: '1:473:4', end: 23 * 3_600_000 + 52 * 60_000, problem: null } } });
    const line = document.querySelector('#planet-1 .fut-line3')!;
    expect(line.querySelector('.fut-move .t')!.textContent).toBe('23h');
    expect(line.querySelector('.fut-move')!.getAttribute('title')).toMatch(/^Trasferimento verso \[1:473:4\]/);
    expect(line.querySelector('.fut-flights .fut-fl')).not.toBeNull();
  });

  it('warns on the menu when an own fleet would break the relocation off', () => {
    document.body.innerHTML = PLANET_LIST_HTML;
    renderPlanetMenu({ doc: document, entries: readPlanetList(document), snapshot: SNAPSHOT, settings: { showTotals: true }, now: 0, locale: 'it', t, onSync: vi.fn(async () => true),
      moves: { 1: { to: '1:473:4', end: 7_200_000, problem: null } }, moveClash: new Set(['1']) });
    const chip = document.querySelector<HTMLElement>('#planet-1 .fut-move')!;
    expect(chip.classList.contains('fut-move-warn')).toBe(true);
    expect(chip.title).toMatch(/ancora in volo all'arrivo/);
  });

  it('leaves fleets and relocations off the menu when the player switched them off', () => {
    document.body.innerHTML = PLANET_LIST_HTML;
    const entries = readPlanetList(document);
    const e = entries.find((x) => x.planetId === 1)!;
    const events = new Map([[`${e.coords}|p`, { attack: null, spy: null, own: [{ mission: 15, way: 'out' as const, count: 2, first: 3_000 }] }]]);
    const moves = { 1: { to: '1:473:4', end: 7_200_000, problem: null } };
    const draw = (settings: { showFlights?: boolean; showMoves?: boolean }) =>
      renderPlanetMenu({ doc: document, entries, snapshot: SNAPSHOT, settings: { showTotals: true, ...settings }, now: 0, locale: 'it', t, onSync: vi.fn(async () => true), events, moves });
    draw({ showFlights: false });
    expect(document.querySelector('#planet-1 .fut-flights')).toBeNull();
    // Alone on the line again: the full time.
    expect(document.querySelector('#planet-1 .fut-move .t')!.textContent).toBe('2h 00m');
    draw({ showMoves: false });
    expect(document.querySelector('#planet-1 .fut-move')).toBeNull();
    expect(document.querySelector('#planet-1 .fut-flights')).not.toBeNull();
  });

  it('lists the relocation first in the dashboard «Da controllare», with way, arrival, warning and bell', () => {
    document.body.innerHTML = PLANET_LIST_HTML;
    const now = new Date(2026, 11, 3, 17, 50).getTime();
    const bell = vi.fn(() => document.createElement('button'));
    openDashboard({ doc: document, snapshot: SNAPSHOT, entries: readPlanetList(document), score: null, now, locale: 'it', t, moveBell: bell,
      moves: [{ name: 'Roshar', from: '1:473:7', to: '1:473:4', end: now + 23 * 3_600_000 + 45 * 60_000, warn: 'Flotte attive', reminder: { id: 'move:1:1', label: 'x', at: 1 } }] });
    const card = document.getElementById('fut-dashboard')!.shadowRoot!.querySelector('.alert.move')!;
    expect(card.classList.contains('warn')).toBe(true);
    expect(card.querySelector('strong')!.textContent).toBe('Trasferimento di Roshar');
    expect([...card.querySelectorAll('li')].map((li) => li.textContent)).toEqual(['[1:473:7] → [1:473:4]', expect.stringMatching(/^arrivo .+ · tra 23h 45m$/), 'Flotte attive']);
    expect(bell).toHaveBeenCalledOnce();
    expect(card.previousElementSibling?.tagName).toBe('H3');
    closeDashboard(document);
  });
});
