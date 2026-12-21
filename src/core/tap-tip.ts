/**
 * On a touch screen a title never shows, and much of Future explains itself in one (what a bar measures, where
 * a figure comes from). A tap on a part of Future that carries a title, and does nothing else when tapped,
 * shows that text in a small bubble under it, until the next tap or scroll. The game's own elements are left
 * alone, and so is anything a tap acts on (a button, a link, a row that opens something).
 *
 * COMPLIANCE (AGENTS.md §1.2): it only shows text already on the page; no click is made, no game call.
 */
import { themed } from './sheet';
import { PHONE_TEXT, ZOOMED_OUT } from './viewport';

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

/** The element whose title a tap shows, or null: the first with a title from the tapped one up, if no part of the way acts. */
export function tipTarget(path: EventTarget[]): Element | null {
  for (const n of path) {
    if (!(n instanceof Element)) continue;
    if (n.matches(ACTS)) return null;
    const view = n.ownerDocument.defaultView;
    if (view && view.getComputedStyle(n).cursor === 'pointer') return null;
    if (n.getAttribute('title')) return ours(n) ? n : null;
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
    // The page as the phone shows it: a game page zoomed out to fit is drawn larger, as Future's windows are
    // (core/viewport), so the text reads at the phone's own size.
    const vv = view.visualViewport;
    const s = vv?.scale || 1;
    const k = s < ZOOMED_OUT ? PHONE_TEXT / s : 1;
    const area = { left: vv?.offsetLeft ?? 0, top: vv?.offsetTop ?? 0, width: vv?.width ?? view.innerWidth, height: vv?.height ?? view.innerHeight };
    const margin = 8 / s;
    const tip = doc.createElement('div');
    tip.id = TAP_TIP_ID;
    // The title already tells a screen reader: the bubble is only for the eyes.
    tip.setAttribute('aria-hidden', 'true');
    tip.textContent = at.getAttribute('title');
    tip.style.cssText = [
      'position:fixed', 'left:0', 'top:0', 'width:max-content', `max-width:${Math.min(320, (area.width - 2 * margin) / k)}px`,
      'z-index:2147483646', 'box-sizing:border-box', 'padding:8px 12px', 'white-space:pre-line', 'pointer-events:none',
      `background:${themed('raised')}`, `color:${themed('text')}`, `border:1px solid ${themed('line-strong')}`,
      'border-radius:calc(6px * var(--fut-t-round, 1))', 'box-shadow:0 8px 24px rgba(0,0,0,0.5)',
      `font:13px/1.4 ${themed('body')}`, 'transform-origin:0 0', `transform:scale(${k})`,
    ].join(';');
    doc.body.append(tip);
    // Measured once in the page, then put under what was tapped, or over it when it does not fit below.
    const box = at.getBoundingClientRect();
    const w = tip.offsetWidth * k;
    const h = tip.offsetHeight * k;
    const gap = 6 / s;
    const below = box.bottom + gap + h <= area.top + area.height - margin;
    const left = Math.max(area.left + margin, Math.min(box.left + box.width / 2 - w / 2, area.left + area.width - w - margin));
    tip.style.left = `${left}px`;
    tip.style.top = `${below ? box.bottom + gap : Math.max(area.top + margin, box.top - gap - h)}px`;
    const still = view.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const from = still ? `scale(${k})` : `translateY(${(below ? -4 : 4) / s}px) scale(${k})`;
    tip.animate?.([{ opacity: 0, transform: from }, { opacity: 1, transform: `scale(${k})` }], { duration: 140, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' });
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
