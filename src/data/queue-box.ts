/**
 * The game's own queue boxes under the page ("Ricerca Forme di vita"…): what runs on the open body and what
 * waits behind it. Read from the page the player opened, no network.
 */
import type { PageQueue, QueueKind } from '../engines/planner';

const KINDS: QueueKind[] = ['building', 'research', 'lfbuilding', 'lfresearch'];
/** `cancellfresearch(11208, 171782, "…")`: the technology, then its entry in the game's list. */
const CANCEL = /\bcancel\w*\(\s*(\d+)\s*,/;

export function readQueueBoxes(doc: Document): Partial<Record<QueueKind, PageQueue>> {
  const out: Partial<Record<QueueKind, PageQueue>> = {};
  for (const kind of KINDS) {
    const content = doc.querySelector(`#productionbox${kind}component .content`);
    const now = content?.querySelector(':scope > table.construction');
    if (!content || !now) continue;
    const cancel = CANCEL.exec(now.querySelector('[onclick*="cancel"]')?.getAttribute('onclick') ?? '');
    const level = Number(now.querySelector('.level')?.textContent?.replace(/\D/g, '') || 0);
    const running = cancel && level ? { id: Number(cancel[1]), level } : null;
    // Neither a build nor the "nothing here" line: a box not understood says nothing.
    if (!running && !now.querySelector('.idle')) continue;
    const rest = [...content.children].filter((e) => e !== now && !/^(SCRIPT|STYLE)$/.test(e.tagName));
    const waiting = new Set<number>();
    for (const e of rest.flatMap((r) => [r, ...r.querySelectorAll('[onclick]')])) {
      const m = CANCEL.exec(e.getAttribute('onclick') ?? '');
      if (m) waiting.add(Number(m[1]));
    }
    out[kind] = { running, waiting: rest.length && !waiting.size ? null : [...waiting] };
  }
  return out;
}
