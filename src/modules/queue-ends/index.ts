/**
 * The hour a running construction ends, next to the game's own countdown in its production boxes
 * (buildings, research, lifeform, shipyard: overview and every tech page), as OGLight shows it.
 *
 * COMPLIANCE: reads only the page the player opened (the countdown's data-end attribute); no
 * request, no game action (AGENTS.md §1.3, §4). The observer only redraws this label when the game
 * redraws its box; it never calls the server.
 */
import { formatEnd } from '../../core/format';
import { themed } from '../../core/sheet';

type T = (key: string, vars?: Record<string, string | number>) => string;

export const QUEUE_END_CLASS = 'fut-qend';
const BOXES = '[id^="productionbox"][id$="component"]';

/**
 * Writes "→ dom 09:14" after every countdown of the production boxes. `offset` is server time
 * minus local time: data-end is on the server's clock, the label on the player's.
 */
export function markQueueEnds(doc: Document, t: T, locale: string, offset: number, now = Date.now()): void {
  for (const time of Array.from(doc.querySelectorAll<HTMLElement>(`${BOXES} time.countdown[data-end]`))) {
    const end = Number(time.dataset.end) * 1000 - offset;
    // Beside the countdown, never inside it: the game rewrites its text every second.
    const next = time.nextElementSibling;
    const old = next instanceof HTMLElement && next.classList.contains(QUEUE_END_CLASS) ? next : null;
    if (!Number.isFinite(end) || end <= now) {
      old?.remove();
      continue;
    }
    if (old?.dataset.end === time.dataset.end) continue;
    const label = old ?? doc.createElement('span');
    label.className = QUEUE_END_CLASS;
    label.dataset.end = time.dataset.end;
    label.textContent = `→ ${formatEnd(end, now, locale)}`;
    label.title = t('queue.endsAt', { time: new Date(end).toLocaleString(locale, { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }) });
    label.style.cssText = `margin-left: 6px; color: ${themed('label')}; font-variant-numeric: tabular-nums; white-space: nowrap; cursor: help;`;
    if (!old) time.after(label);
  }
}

/** Marks the boxes now and again whenever the game redraws one (a construction started or cancelled). */
export function watchQueueEnds(doc: Document, t: T, locale: string, offset: number): void {
  markQueueEnds(doc, t, locale, offset);
  const boxes = Array.from(doc.querySelectorAll(BOXES));
  if (!boxes.length) return;
  // The countdown's text changes every second: markQueueEnds skips a label already up to date.
  const observer = new MutationObserver(() => markQueueEnds(doc, t, locale, offset));
  for (const box of boxes) observer.observe(box, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-end'] });
}
