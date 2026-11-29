import { describe, expect, it } from 'vitest';
import { markQueueEnds, QUEUE_END_CLASS } from '../src/modules/queue-ends';
import { formatEnd } from '../src/core/format';

const t = (key: string, vars?: Record<string, string | number>) => `${key}:${vars?.time ?? ''}`;

function page(endSec: number): Document {
  document.body.innerHTML = `
    <div id="productionboxBottom"><div id="productionboxbuildingcomponent"><table><tr><td class="desc timer">
      <time class="countdown buildingCountdown" data-end="${endSec}">1g 4o 49m</time>
    </td></tr></table></div></div>
    <div id="productionboxresearchcomponent"><table><tr><td>Nessuna ricerca in corso.</td></tr></table></div>`;
  return document;
}

describe('markQueueEnds', () => {
  const now = new Date(2026, 10, 28, 12, 0).getTime();

  it('writes the end beside the countdown, once, on the local clock', () => {
    const end = now + 3 * 3_600_000;
    const doc = page((end + 5_000) / 1000);
    markQueueEnds(doc, t, 'it', 5_000, now);
    markQueueEnds(doc, t, 'it', 5_000, now);
    expect(doc.querySelectorAll(`.${QUEUE_END_CLASS}`)).toHaveLength(1);
    const label = doc.querySelector<HTMLElement>(`.${QUEUE_END_CLASS}`);
    expect(label?.previousElementSibling?.tagName).toBe('TIME');
    expect(label?.textContent).toBe(`→ ${formatEnd(end, now, 'it')}`);
    expect(label?.title).toMatch(/^queue\.endsAt:/);
  });

  it('updates the label when the game changes the end, and drops it once the end has passed', () => {
    const doc = page((now + 3_600_000) / 1000);
    markQueueEnds(doc, t, 'it', 0, now);
    const time = doc.querySelector('time')!;
    time.dataset.end = String((now + 2 * 86_400_000) / 1000);
    markQueueEnds(doc, t, 'it', 0, now);
    expect(doc.querySelector(`.${QUEUE_END_CLASS}`)?.textContent).toBe(`→ ${formatEnd(now + 2 * 86_400_000, now, 'it')}`);
    time.dataset.end = String((now - 1000) / 1000);
    markQueueEnds(doc, t, 'it', 0, now);
    expect(doc.querySelector(`.${QUEUE_END_CLASS}`)).toBeNull();
  });
});
