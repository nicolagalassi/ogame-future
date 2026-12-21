/**
 * On a touch screen a title never shows, and much of Future explains itself in one (what a bar measures, where
 * a figure comes from). A tap on a part of Future that carries a title, and does nothing else when tapped,
 * shows that text in a small bubble under it, until the next tap or scroll. The game's own elements are left
 * alone, and so is anything a tap acts on (a button, a link, a row that opens something).
 *
 * COMPLIANCE (AGENTS.md §1.2): it only shows text already on the page; no click is made, no game call.
 */
import { themed } from './sheet';

export const TAP_TIP_ID = 'fut-taptip';

/** Something of Future's: its own classes and ids, or the shadow root of one of its windows. */
const ours = (n: EventTarget): boolean =>
  (n instanceof ShadowRoot && n.host.id.startsWith('fut')) ||
  (n instanceof Element && (n.id.startsWith('fut') || [...n.classList].some((c) => c.startsWith('fut-'))));

const ACTS = 'a, button, input, select, textarea, label, summary, [role=button], [role=tab], [contenteditable]';

/** The element whose title a tap shows, or null: the first with a title from the tapped one up, if no part of the way acts. */
export function tipTarget(path: EventTarget[]): Element | null {
  if (!path.some(ours)) return null;
  for (const n of path) {
    if (!(n instanceof Element)) continue;
    if (n.matches(ACTS)) return null;
    const view = n.ownerDocument.defaultView;
    if (view && view.getComputedStyle(n).cursor === 'pointer') return null;
    if (n.getAttribute('title')) return n;
  }
  return null;
}

/** Watches the taps of a touch screen (nothing with a mouse); what it returns stops it. */
export function watchTapTips(doc: Document): () => void {
  const view = doc.defaultView;
  if (!view?.matchMedia('(pointer: coarse)').matches) return () => undefined;
  const hide = () => doc.getElementById(TAP_TIP_ID)?.remove();
  const onTap = (e: Event) => {
    hide();
    const at = tipTarget(e.composedPath());
    if (!at) return;
    const box = at.getBoundingClientRect();
    const tip = doc.createElement('div');
    tip.id = TAP_TIP_ID;
    tip.setAttribute('role', 'tooltip');
    tip.textContent = at.getAttribute('title');
    const width = Math.min(320, view.innerWidth - 16);
    const left = Math.max(8, Math.min(box.left + box.width / 2 - width / 2, view.innerWidth - width - 8));
    // Under what was tapped, or over it near the bottom of the screen.
    const below = box.bottom + 8 < view.innerHeight - 120;
    tip.style.cssText = [
      'position:fixed', `left:${left}px`, `width:${width}px`, below ? `top:${box.bottom + 6}px` : `bottom:${view.innerHeight - box.top + 6}px`,
      'z-index:2147483646', 'box-sizing:border-box', 'padding:8px 10px', 'white-space:pre-line', 'pointer-events:none',
      `background:${themed('raised')}`, `color:${themed('text')}`, `border:1px solid ${themed('line-strong')}`,
      'border-radius:calc(6px * var(--fut-t-round, 1))', 'box-shadow:0 8px 24px rgba(0,0,0,0.5)',
      `font:13px/1.4 ${themed('body')}`,
    ].join(';');
    doc.body.append(tip);
  };
  doc.addEventListener('click', onTap, true);
  view.addEventListener('scroll', hide, { capture: true, passive: true });
  return () => {
    hide();
    doc.removeEventListener('click', onTap, true);
    view.removeEventListener('scroll', hide, { capture: true });
  };
}
