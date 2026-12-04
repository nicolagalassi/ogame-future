/**
 * Planet relocation: the reminder an hour before arrival (a bell the player sets by hand), and on the
 * overview the arrival time next to the game's own countdown, with the same bell. The planet menu shows
 * the relocation on every page (modules/planet-menu).
 *
 * COMPLIANCE (AGENTS.md §1.4): the reminder is set by the player on this one event and shows on the page
 * (modules/reminders); no request, no game action, the game's countdown and cancel link stay untouched.
 */
import type { Store } from '../../core/storage';
import { MOVE_REMIND_BEFORE, type PlanetMove } from '../../data/planet-move';
import type { Reminder } from '../../engines/reminders';
import { bellButton } from '../reminders';
import { themed } from '../../core/sheet';

type T = (key: string, vars?: Record<string, string | number>) => string;

/** The reminder an hour before the relocation lands, or null when that hour has already begun. */
export function moveReminder(planetId: number | string, move: PlanetMove, name: string, t: T, serverNow: number): Reminder | null {
  const at = move.end - MOVE_REMIND_BEFORE;
  if (at <= serverNow) return null;
  return { id: `move:${planetId}:${move.end}`, label: t('move.remind', { name, to: move.to }), at };
}

/** The bell for one relocation, styled by the caller's class; its words say "an hour before". */
export function moveBell(doc: Document, store: Store, t: T, r: Reminder, cls: string): HTMLButtonElement {
  const b = bellButton(doc, store, t, r, cls);
  const say = () => {
    b.title = t(b.classList.contains('on') ? 'move.bellOff' : 'move.bellOn');
    b.setAttribute('aria-label', `${b.title}: ${r.label}`);
  };
  say();
  b.addEventListener('click', say);
  return b;
}

const CSS = `
/* The game floats its countdown left on a 17px line: the arrival and the bell join it on that line. */
.fut-move-end { float: left; margin-left: 4px; line-height: 17px; color: ${themed('label')}; font-variant-numeric: tabular-nums; white-space: nowrap; cursor: help; }
.fut-move-obell { float: left; display: inline-flex; align-items: center; justify-content: center; width: 17px; height: 17px; margin: 0 4px; padding: 0; box-sizing: border-box;
  border: 1px solid ${themed('line')}; border-radius: calc(4px * var(--fut-t-round, 1)); background: ${themed('bg')}; color: ${themed('muted')}; cursor: pointer; }
.fut-move-obell:focus-visible { border-color: #E3BB28; color: ${themed('text')}; outline: none; }
.fut-move-obell.on { border-color: #E3BB28; color: #E3BB28; }
@media (hover: hover) and (pointer: fine) { .fut-move-obell:hover { border-color: #E3BB28; color: ${themed('text')}; } }`;

/** On the overview: "→ gio 14:20" after the game's countdown, then the bell. */
export function decorateOverviewMove(o: { doc: Document; store: Store; t: T; locale: string; planetId: string; move: PlanetMove; offset: number; name: string }): void {
  const { doc, t, locale, move } = o;
  const countdown = doc.querySelector('.planetMoveProgress #moveCountdown');
  if (!countdown || doc.querySelector('.fut-move-end')) return;
  if (!doc.getElementById('fut-move-style')) {
    const style = doc.createElement('style');
    style.id = 'fut-move-style';
    style.textContent = CSS;
    doc.head.append(style);
  }
  const end = move.end - o.offset;
  const label = doc.createElement('span');
  label.className = 'fut-move-end';
  label.textContent = `→ ${new Date(end).toLocaleString(locale, { weekday: 'short', hour: '2-digit', minute: '2-digit' })}`;
  label.title = t('move.chip', { to: move.to, time: new Date(end).toLocaleString(locale, { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }) });
  countdown.after(label);
  const r = moveReminder(o.planetId, move, o.name, t, Date.now() + o.offset);
  if (r) label.after(moveBell(doc, o.store, t, r, 'fut-move-obell'));
}
