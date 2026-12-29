/** The frame of a Future window: dimmed page, panel, head with its close button. Escape, the ✕ and a click outside close it. */
import { el } from './dom';
import { icon } from './icons';
import { WINDOW_SHEET } from './sheet';
import { followViewport } from './viewport';

const open = new Map<string, () => void>();
export const closeWindow = (id: string): void => open.get(id)?.();

export interface WindowOptions { id: string; css: string; title: string; sub: string; closeWord: string; locale: string; onClose?: () => void }
/** The panel to fill; `show` puts the window on the page. Another one with the same id is closed first. */
export function makeWindow(doc: Document, o: WindowOptions): { panel: HTMLElement; root: ShadowRoot; show: () => void } {
  closeWindow(o.id);
  const host = el(doc, 'div');
  host.id = o.id;
  host.lang = o.locale;
  const root = host.attachShadow({ mode: 'open' });
  const backdrop = el(doc, 'div', 'backdrop');
  const panel = el(doc, 'section', 'panel');
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-modal', 'true');
  panel.setAttribute('aria-label', o.title);
  backdrop.append(panel);
  root.append(el(doc, 'style', '', WINDOW_SHEET + o.css), backdrop);
  const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); };
  const close = () => {
    open.delete(o.id);
    host.remove();
    doc.removeEventListener('keydown', onKey);
    o.onClose?.();
  };
  open.set(o.id, close);
  doc.addEventListener('keydown', onKey);
  // Only a press that starts outside closes it: not a selection dragged out of a field, nor the second click of a
  // double click on the button that opened it.
  let shown = 0;
  let pressed: EventTarget | null = backdrop;
  backdrop.addEventListener('pointerdown', (e) => { pressed = e.target; });
  backdrop.addEventListener('click', (e) => { if (e.target === backdrop && pressed === backdrop && e.timeStamp - shown > 350) close(); });
  const head = el(doc, 'header', 'head');
  const titles = el(doc, 'div', 'titles');
  titles.append(el(doc, 'h2', '', o.title), el(doc, 'span', 'sub', o.sub));
  const x = el(doc, 'button', 'close');
  x.type = 'button';
  x.setAttribute('aria-label', o.closeWord);
  x.append(icon(doc, 'close', 16));
  x.addEventListener('click', close);
  head.append(titles, x);
  panel.append(head);
  return { panel, root, show: () => { shown = performance.now(); doc.body.append(host); followViewport(doc, backdrop, 'cover'); x.focus(); } };
}
