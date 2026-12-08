import { MISSION_TONES } from '../../core/sheet';

/**
 * Fleet missions told apart by colour, and the time a fleet would be home if recalled now
 * (Nicola, 2026-12-08; OGLight 5.4.2 does both, docs/OGLIGHT-RULES.md rule 15).
 *
 * COMPLIANCE: only reads what the game drew. No request, no click of ours: the recall stays the
 * game's own link, and the time beside it only follows the game's clock (it is redrawn when the
 * game rewrites its own countdowns, no timer of ours). AGENTS.md §1.1, §1.2, §4.
 */

/** A colour per game mission (`data-mission-type`). Future's own for transport, deploy and expedition
 * (core/sheet), the others as the game's mission icons (red attack, green recycle, pink Orion); no yellow,
 * the selection's colour. */
export const GAME_MISSION_TONES: Record<number, string> = {
  1: '#EF5F5F', 2: '#EF5F5F', 3: MISSION_TONES.transport, 4: MISSION_TONES.deploy, 5: '#E08A4A', 6: '#C3A8F5',
  7: '#5AE8EA', 8: '#3FCF6E', 9: '#FF6A4D', 10: '#97B0C3', 14: '#E86FC0', 15: MISSION_TONES.expedition, 17: '#7EACB5', 18: '#7EACB5',
};

/* The player's own fleets only (`.friendly`): hostile and others' fleets keep the game's colours. */
export const MISSION_STYLE = `${Object.entries(GAME_MISSION_TONES).map(([m, c]) => `[data-mission-type="${m}"] { --fut-mt: ${c}; }`).join('\n')}
#eventContent tr td.countDown .friendly, #movementcomponent .fleetDetails .mission { color: var(--fut-mt, inherit); }
/* Under the game's recall link, on the empty top band of the route (the dotted line and the fleet run lower). */
.fut-recall { position: absolute; top: 26px; transform: translateX(-50%); padding: 0 5px; border-radius: 3px; background: rgba(8, 13, 20, 0.8);
  color: var(--fut-mt, #9AA3AE); font: 11px/16px Verdana, Arial, sans-serif; white-space: nowrap; pointer-events: none; z-index: 2; }`;

/** A game date and time ("08.12.2026<br>18:20:05", "08.12.2026 16:14:32") as milliseconds of that wall clock, or null. */
export function wallTime(text: string): number | null {
  const m = /(\d{1,2})\.(\d{1,2})\.(\d{4})\D+(\d{1,2}):(\d{2}):(\d{2})/.exec(text);
  return m ? Date.UTC(+m[3]!, +m[2]! - 1, +m[1]!, +m[4]!, +m[5]!, +m[6]!) : null;
}

/** The game's recall time (its title, written with the page), moved on to `now` on the game's clock.
 * Still flying out (before `arrival`), each second recalled later is a second more out and one more back;
 * holding at the target, the way back stays one flight long, so the time only moves with the clock. */
export function recallTime(title: string, loaded: number, now: number, arrival = Infinity): string | null {
  const base = wallTime(title);
  if (base === null) return null;
  const out = Math.max(0, Math.min(now, arrival) - loaded);
  const hold = Math.max(0, now - Math.max(loaded, arrival));
  return new Date(base + 2 * out + hold).toISOString().slice(11, 19);
}

/** Every page: the colours (the event list opens anywhere). Movement page: the recall time on each recallable fleet. */
export function watchMovement(doc: Document, t: (k: string) => string): void {
  if (!doc.getElementById('fut-mission-style')) {
    const s = doc.createElement('style');
    s.id = 'fut-mission-style';
    s.textContent = MISSION_STYLE;
    doc.head.append(s);
  }
  const page = doc.getElementById('movementcomponent');
  if (!page) return;
  // The game's clock in its header, the same wall clock as its recall titles; the computer's as a fallback.
  const clock = () => wallTime(doc.querySelector('.OGameClock')?.textContent ?? '') ?? Date.now();
  const loaded = clock();
  const draw = () => {
    const now = clock();
    // Not on Orion missions (14): measured in game, their recall time moved 1.74 s per second, not 2 (the way
    // back is faster than the way out, by a ratio one page does not show); the game's own tooltip stays.
    for (const a of page.querySelectorAll<HTMLElement>('.fleetDetails:not([data-mission-type="14"]) .reversal_time a')) {
      const span = a.parentElement!;
      // The game's own titles, read once: its tooltip library may move them away later.
      const base = (span.dataset.futRecall ??= a.getAttribute('data-tooltip-title') ?? a.getAttribute('title') ?? '');
      const at = (span.dataset.futArrive ??= span.closest('.fleetDetails')?.querySelector('.timer')?.getAttribute('data-tooltip-title') ?? '');
      const time = recallTime(base, loaded, now, wallTime(at) ?? Infinity);
      if (!time) continue;
      let out = span.parentElement!.querySelector<HTMLElement>(':scope > .fut-recall');
      if (!out) {
        out = doc.createElement('span');
        out.className = 'fut-recall';
        out.title = t('movement.recallAt');
        span.before(out);
      }
      out.style.left = `${span.offsetLeft + span.offsetWidth / 2}px`;
      if (out.textContent !== time) out.textContent = time;
    }
  };
  draw();
  // The game rewrites its countdowns every second: the recall time moves with them.
  new MutationObserver(draw).observe(page, { subtree: true, characterData: true, childList: true });
}
