/**
 * On a touch screen a title never shows, and much of Future explains itself in one (what a bar measures, where
 * a figure comes from). A tap on a part of Future that carries a title, and does nothing else when tapped,
 * shows that text in a small bubble under it, until the next tap or scroll. The game's own elements are left
 * alone, and so is anything a tap acts on (a button, a link, a row that opens something).
 *
 * COMPLIANCE (AGENTS.md §1.2): it only shows text already on the page; no click is made, no game call.
 */
import { themed } from './sheet';
import { buildCard, explained, placeTip } from './hover-card';

export const TAP_TIP_ID = 'fut-taptip';

/**
 * Made by Future: inside one of its windows (a shadow root of its own), or carrying its own class or id.
 * Not an ancestor's: Future marks some of the game's containers too (a message it decorates), and the
 * game's elements inside them keep their own tooltips.
 */
const ours = (n: Element): boolean => {
  const root = n.getRootNode();
  if (root instanceof ShadowRoot && root.host.id.startsWith('fut')) return true;
  return n.id.startsWith('fut') || [...n.classList].some((c) => c.startsWith('fut-'));
};

const ACTS = 'a, button, input, select, textarea, label, summary, [role=button], [role=tab], [contenteditable]';

/** The element a tap explains, or null: the first with a title or a small window from the tapped one up, if no part of the way acts. */
export function tipTarget(path: EventTarget[]): Element | null {
  for (const n of path) {
    if (!(n instanceof Element)) continue;
    if (n.matches(ACTS)) return null;
    const view = n.ownerDocument.defaultView;
    if (view && view.getComputedStyle(n).cursor === 'pointer') return null;
    if (n.getAttribute('title') || explained(n) === n) return ours(n) ? n : null;
  }
  return null;
}

/** Watches the taps of a touch screen (nothing with a mouse); what it returns stops it. */
export function watchTapTips(doc: Document): () => void {
  const view = doc.defaultView;
  if (!view?.matchMedia('(pointer: coarse)').matches) return () => undefined;
  let owner: Element | null = null;
  const hide = () => {
    doc.getElementById(TAP_TIP_ID)?.remove();
    owner = null;
  };
  const onTap = (e: Event) => {
    const at = tipTarget(e.composedPath());
    // A second tap on what is explained only closes it.
    const again = at !== null && at === owner;
    hide();
    if (!at || again) return;
    owner = at;
    // A part that explains itself in a small window (core/hover-card) opens that; the others, their title.
    const part = explained(at);
    const card = part && buildCard(part);
    const tip = card || doc.createElement('div');
    tip.id = TAP_TIP_ID;
    // The title already tells a screen reader: the bubble is only for the eyes.
    tip.setAttribute('aria-hidden', 'true');
    if (!card) {
      tip.textContent = at.getAttribute('title');
      tip.style.cssText = [
        'position:fixed', 'left:0', 'top:0', 'width:max-content',
        'z-index:2147483646', 'box-sizing:border-box', 'padding:8px 12px', 'white-space:pre-line', 'pointer-events:none',
        `background:${themed('raised')}`, `color:${themed('text')}`, `border:1px solid ${themed('line-strong')}`,
        'border-radius:calc(6px * var(--fut-t-round, 1))', `box-shadow:${themed('shadow-panel')}`,
        `font:13px/1.4 ${themed('body')}`, 'transform-origin:0 0',
      ].join(';');
    }
    placeTip(view, tip, card ? part : at);
  };
  doc.addEventListener('click', onTap, true);
  view.addEventListener('scroll', hide, { capture: true, passive: true });
  // A pinch or a pan moves the page under it without a scroll.
  view.visualViewport?.addEventListener('resize', hide);
  view.visualViewport?.addEventListener('scroll', hide);
  return () => {
    hide();
    doc.removeEventListener('click', onTap, true);
    view.removeEventListener('scroll', hide, { capture: true });
    view.visualViewport?.removeEventListener('resize', hide);
    view.visualViewport?.removeEventListener('scroll', hide);
  };
}
