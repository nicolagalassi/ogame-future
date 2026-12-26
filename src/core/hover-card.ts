/**
 * A small window that explains a figure with figures: opened by resting the mouse on a part of Future, by
 * the keyboard's focus, or by a tap (core/tap-tip). A part registers how to draw its window; nothing is built until
 * it opens. The part keeps its plain title for screen readers and for what cannot open a window; the title is
 * put aside only while the window is open, or the browser would draw it over it.
 *
 * COMPLIANCE (AGENTS.md §1.2): it only shows data already on the page or stored; no click is made, no game call.
 * It takes no clicks itself (pointer-events: none), so it never stands between the player and a game button.
 */
import { PHONE_TEXT, ZOOMED_OUT } from './viewport';

export const HOVER_CARD_ID = 'fut-hovercard';
/** The rest before the first window opens; from one part to the next the change is at once. */
const REST = 160;
const EASE = 'cubic-bezier(0.23, 1, 0.32, 1)';

const builders = new WeakMap<Element, () => HTMLElement | null>();

/** `at` is explained by what `build` draws. */
export const explain = (at: Element, build: () => HTMLElement | null): void => void builders.set(at, build);

/** The nearest part, from `from` up, that has a window. */
export function explained(from: Element | null): Element | null {
  for (let n = from; n; n = n.parentElement) if (builders.has(n)) return n;
  return null;
}

export const buildCard = (at: Element): HTMLElement | null => builders.get(at)?.() ?? null;

/** Puts a tip on the page under what it explains, else over it, else beside it; smaller where no side holds it. Always inside the screen. */
export function placeTip(view: Window, tip: HTMLElement, at: Element, animate = true): void {
  // The page as the phone shows it: a game page zoomed out to fit is drawn larger, as Future's windows are
  // (core/viewport), so the text reads at the phone's own size.
  const vv = view.visualViewport;
  const s = vv?.scale || 1;
  const area = { left: vv?.offsetLeft ?? 0, top: vv?.offsetTop ?? 0, width: vv?.width ?? view.innerWidth, height: vv?.height ?? view.innerHeight };
  const margin = 8 / s;
  tip.style.maxWidth = '320px';
  at.ownerDocument.body.append(tip);
  const wanted = s < ZOOMED_OUT ? PHONE_TEXT / s : 1;
  // Never larger than the screen, whatever the text's size.
  let k = Math.min(wanted, (area.width - 2 * margin) / (tip.offsetWidth || 1), (area.height - 2 * margin) / (tip.offsetHeight || 1));
  const box = at.getBoundingClientRect();
  const gap = 6 / s;
  const right = area.left + area.width - margin;
  const bottom = area.top + area.height - margin;
  const under = bottom - box.bottom - gap;
  const over = box.top - gap - area.top - margin;
  const tall = tip.offsetHeight * k > Math.max(under, over);
  const wide = tip.offsetWidth * k + gap;
  const side = !tall ? null : right - box.right >= wide ? box.right + gap : box.left - area.left - margin >= wide ? box.left - wide : null;
  if (tall && side === null) k = Math.max(k / 2, Math.min(k, Math.max(under, over) / tip.offsetHeight));
  const w = tip.offsetWidth * k;
  const h = tip.offsetHeight * k;
  const below = h <= under || under >= over;
  const left = side ?? Math.max(area.left + margin, Math.min(box.left + box.width / 2 - w / 2, area.left + area.width - w - margin));
  tip.style.left = `${left}px`;
  tip.style.top = `${side !== null ? Math.max(area.top + margin, Math.min(box.top, bottom - h)) : below ? Math.min(box.bottom + gap, bottom - h) : Math.max(area.top + margin, box.top - gap - h)}px`;
  tip.style.transform = `scale(${k})`;
  if (!animate) return;
  const still = view.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const from = still ? `scale(${k})` : `translateY(${(below ? -4 : 4) / s}px) scale(${k})`;
  tip.animate?.([{ opacity: 0, transform: from }, { opacity: 1, transform: `scale(${k})` }], { duration: 140, easing: EASE });
}

/** Watches the mouse and the keyboard; what it returns stops it. A touch screen's taps are core/tap-tip's. */
export function watchHoverCards(doc: Document): () => void {
  const view = doc.defaultView;
  if (!view) return () => undefined;
  let owner: Element | null = null;
  let timer = 0;
  let aside: [Element, string][] = [];
  const close = () => {
    view.clearTimeout(timer);
    doc.getElementById(HOVER_CARD_ID)?.remove();
    for (const [n, title] of aside) if (!n.hasAttribute('title')) n.setAttribute('title', title);
    aside = [];
    owner = null;
  };
  /** The plain titles from here up would open over the window. */
  const quiet = (from: Element | null) => {
    for (let n = from; n; n = n.parentElement) {
      const title = n.getAttribute('title');
      if (!title) continue;
      aside.push([n, title]);
      n.removeAttribute('title');
    }
  };
  const open = (at: Element, animate: boolean) => {
    if (!at.isConnected) return;
    const card = buildCard(at);
    if (!card) return close();
    card.id = HOVER_CARD_ID;
    // The part's own label tells a screen reader: the window is for the eyes.
    card.setAttribute('aria-hidden', 'true');
    placeTip(view, card, at, animate);
  };
  const onOver = (e: Event) => {
    if (view.matchMedia && !view.matchMedia('(hover: hover)').matches) return;
    const from = e.target instanceof Element ? e.target : null;
    const at = explained(from);
    if (at && at === owner) return quiet(from);
    const swap = !!doc.getElementById(HOVER_CARD_ID);
    if (owner) close();
    if (!at) return;
    owner = at;
    quiet(from);
    if (swap) open(at, false);
    else timer = view.setTimeout(() => open(at, true), REST);
  };
  const onOut = (e: Event) => {
    if (!(e as MouseEvent).relatedTarget) close();
  };
  const onFocus = (e: Event) => {
    const from = e.target instanceof Element ? e.target : null;
    // The keyboard only: a click focuses too, on its way to what it does.
    const at = from?.matches(':focus-visible') ? explained(from) : null;
    if (at === owner) return;
    close();
    if (!at) return;
    owner = at;
    quiet(from);
    open(at, false);
  };
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Escape') close();
  };
  const on: [EventTarget, string, EventListener][] = [
    [doc, 'mouseover', onOver], [doc, 'mouseout', onOut], [doc, 'focusin', onFocus], [doc, 'focusout', close],
    [doc, 'mousedown', close], [doc, 'keydown', onKey as EventListener], [view, 'scroll', close],
  ];
  for (const [n, type, fn] of on) n.addEventListener(type, fn, { capture: true, passive: true });
  return () => {
    close();
    for (const [n, type, fn] of on) n.removeEventListener(type, fn, { capture: true });
  };
}
