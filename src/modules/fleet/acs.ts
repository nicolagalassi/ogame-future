/**
 * Joining an ACS on page 2, as OGLight shows it: how much later this fleet makes the ACS land, and how
 * long there is still to send it before the game refuses it (a joining fleet may delay the ACS by at most
 * 30 % of the flight it still has). Two lines at the top of the game's own summary, shown only while the
 * mission is ACS attack with an ACS picked.
 *
 * COMPLIANCE: display only. It reads the game's own form and follows the game's own clock, which rewrites
 * itself every second: no request, no timer of ours (AGENTS.md §1.3), nothing selected or sent.
 */
import { getDispatcher, unionArrival } from '../../data/fleet-dispatcher';
import { STATE_COLORS } from '../../core/sheet';
import { acsTiming, clockSpan, type AcsTiming } from '../../engines/fleet';

type T = (key: string, vars?: Record<string, string | number>) => string;

const ROW = 'fut-acs';
// Future's state colours (yellow is the player's pawn, not a warning).
const COLORS: Record<AcsTiming['state'], string> = { onTime: STATE_COLORS.ok, delays: STATE_COLORS.warn, tooLate: STATE_COLORS.bad };

/** The value of the line `slot` (0, 1) of the summary, added under the previous one when missing. */
function row(doc: Document, list: Element, label: string, slot: number): HTMLElement {
  const rows = list.querySelectorAll<HTMLElement>(`.${ROW}`);
  const found = rows[slot]?.querySelector<HTMLElement>('.value');
  if (found) return found;
  const li = doc.createElement('li');
  li.className = ROW;
  const value = doc.createElement('span');
  value.className = 'value';
  // Figures that tick every second keep their width.
  value.style.fontVariantNumeric = 'tabular-nums';
  li.append(`${label} `, value);
  const before = rows[slot - 1];
  if (before) before.after(li);
  else list.prepend(li);
  return value;
}

function set(el: HTMLElement, text: string, color: string): void {
  if (el.textContent !== text) el.textContent = text;
  el.style.color = color;
}

/** Draws (or removes) the ACS lines for the form as it is now; `now` is the server's clock. */
export function drawAcs(doc: Document, t: T, locale: string, now: number): void {
  const list = doc.querySelector('#fleet2 #fleetBriefingPart1');
  const fd = getDispatcher();
  const arrival = fd ? unionArrival(fd) : null;
  const timing = fd && arrival ? acsTiming(arrival, now, (Number(fd.getDuration?.()) || 0) * 1000) : null;
  if (!list || !arrival || !timing) {
    doc.querySelectorAll(`.${ROW}`).forEach((n) => n.remove());
    return;
  }
  const color = COLORS[timing.state];
  const late = timing.state === 'tooLate';
  const at = (ms: number) => new Date(ms).toLocaleTimeString(locale);
  set(row(doc, list, t('fleet.acs.delay'), 0), late ? t('fleet.acs.tooLate') : `+${clockSpan(timing.delay)}`, color);
  set(row(doc, list, t('fleet.acs.spare'), 1), late ? t('fleet.acs.tooLate') : t('fleet.acs.by', { left: clockSpan(timing.spare), time: at(timing.sendBy) }), color);
  const hint = t('fleet.acs.hint', { time: at(arrival) });
  list.querySelectorAll<HTMLElement>(`.${ROW}`).forEach((li) => (li.title = hint));
}

/**
 * Keeps the lines right on page 2: on every tick of the game's clock, on every change the game makes to
 * its summary (the arrival it rewrites), and when the player changes the form. Once per page. Our own
 * writes change the summary only when a figure changes, so the redraw they cause settles at once.
 */
export function watchAcs(doc: Document, t: T, locale: string, offset: number): void {
  const fleet2 = doc.getElementById('fleet2');
  const win = doc.defaultView;
  if (!fleet2 || !win || doc.documentElement.dataset.futAcs) return;
  doc.documentElement.dataset.futAcs = '1';
  const draw = () => drawAcs(doc, t, locale, Date.now() + offset);
  const observer = new win.MutationObserver(draw);
  for (const tick of doc.querySelectorAll('.OGameClock, #fleet2 #fleetBriefingPart1')) observer.observe(tick, { childList: true, characterData: true, subtree: true });
  for (const type of ['click', 'change', 'keyup']) fleet2.addEventListener(type, () => win.setTimeout(draw, 0));
  draw();
}
