/**
 * Welcome, once, on the first game page after Future is installed: thanks, what Future does in six lines, the
 * first guide and the donation link (Ko-fi). «Chiudi» or Esc close it.
 *
 * COMPLIANCE (AGENTS.md §1.7, §1.8): a card in the middle of the screen with nothing dimmed or blocked around
 * it (the game's banners and ads stay as they are); the donation is an optional link that opens a tab on the
 * player's click (§1.8 allows a donation button). No game action, no network call.
 */
import type { Store } from '../../core/storage';
import type { T } from '../../core/i18n';
import { icon, type IconName } from '../../core/icons';
import { CARD_CSS } from '../../core/tour';
import { followViewport, ZOOMED_OUT } from '../../core/viewport';
import logo from '../../assets/logo-mark.webp';
import { tint } from '../../core/sheet';

/** In the store shared by every universe: 'pending' from the first run until the player answers, then the time. */
export const WELCOME_KEY = 'welcome';
export const DONATE_URL = 'https://ko-fi.com/galax95';
const HOST_ID = 'fut-welcome';

/** The first run of this install (nothing stored yet): the welcome waits for the player. Others never see it. */
export function markFirstRun(store: Store, firstRun: boolean): void {
  if (firstRun) store.set(WELCOME_KEY, 'pending');
}

export const welcomeDue = (store: Store): boolean => store.get<string | number | null>(WELCOME_KEY, null) === 'pending';

export interface WelcomeDeps {
  doc: Document;
  /** Shared by every universe (as the guides'). */
  store: Store;
  t: T;
  version: string;
  /** «Avvia la guida»: the first guide (the planet menu's). */
  onGuide: () => void;
  /** Closed without the guide: the page's usual guide invites may follow. */
  onClose: () => void;
}

const FEATURES: [string, IconName][] = [
  ['menu', 'planet'],
  ['plan', 'target'],
  ['board', 'chart'],
  ['fleet', 'fleet'],
  ['mail', 'note'],
  ['galaxy', 'eye'],
];

const CSS = `${CARD_CSS}
/* The screen's middle, without a veil: the wrapper lets every click through to the page. */
.center { position: fixed; inset: 0; z-index: 1000004; display: grid; place-items: center; padding: 16px; pointer-events: none; }
.card { position: relative; pointer-events: auto; width: min(460px, calc(100vw - 32px)); max-height: calc(100vh - 32px); overflow: auto;
  padding: 18px 20px 14px; box-shadow: 0 0 0 1px var(--line), 0 24px 64px ${tint('shade', 60)}; }
.card:focus { outline: none; }
/* Docked on a phone: its height is capped from the script (a part of the screen), it scrolls inside. */
.card.docked { position: fixed; overflow: auto; padding-bottom: calc(14px + env(safe-area-inset-bottom)); }
/* The answers stay in reach while the card scrolls. */
.acts { position: sticky; bottom: 0; background: var(--raised); padding-top: 8px; }
.head { display: flex; align-items: center; gap: 14px; }
.logo { width: 56px; height: 56px; border-radius: calc(6px * var(--fut-t-round, 1)); flex: none; }
.head h3 { font-size: 19px; }
.sub { margin: 2px 0 0; font: var(--fut-t-display-weight, 600) 12px var(--display); color: var(--label); letter-spacing: 0.02em; }
.intro { margin: 14px 0 0; }
ul { list-style: none; margin: 12px 0 0; padding: 0; display: grid; gap: 8px; }
li { display: grid; grid-template-columns: 18px 1fr; gap: 10px; align-items: start; }
li svg { margin-top: 1px; color: var(--label); }
li b { font: var(--fut-t-display-weight, 600) 14px var(--display); color: var(--text); }
.support { margin: 14px 0 0; padding-top: 10px; border-top: 1px solid var(--line-soft); color: var(--muted); font-size: 12px; }
a.b { display: inline-flex; align-items: center; gap: 6px; text-decoration: none; line-height: 30px; }
@media (pointer: coarse) { a.b { line-height: 40px; } }
/* Narrow: the guide on its own row, full width, under the other two. */
@media (max-width: 440px) { .acts .primary { flex: 1 0 100%; } }
`;

export function closeWelcome(doc: Document): void {
  doc.getElementById(HOST_ID)?.remove();
}

export function showWelcome(d: WelcomeDeps): void {
  const { doc, t } = d;
  if (doc.getElementById(HOST_ID) || !doc.body) return;
  const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text = '') => {
    const n = doc.createElement(tag);
    if (cls) n.className = cls;
    if (text) n.textContent = text;
    return n;
  };
  const host = el('div');
  host.id = HOST_ID;
  const root = host.attachShadow({ mode: 'open' });
  const style = el('style');
  style.textContent = CSS;
  const center = el('div', 'center');
  const card = el('div', 'card');
  card.setAttribute('role', 'dialog');
  card.setAttribute('aria-labelledby', 'fut-welcome-title');
  // Focus on the card itself: read out by a screen reader, no ring drawn on a button the player did not touch.
  card.tabIndex = -1;
  let unfit = () => {};

  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Escape') answer(d.onClose);
  };
  const answer = (then: () => void) => {
    d.store.set(WELCOME_KEY, Date.now());
    doc.removeEventListener('keydown', onKey, true);
    unfit();
    closeWelcome(doc);
    then();
  };

  const head = el('div', 'head');
  const img = el('img', 'logo');
  img.src = `data:image/webp;base64,${logo}`;
  img.alt = '';
  const titles = el('div');
  const h = el('h3', '', t('welcome.title'));
  h.id = 'fut-welcome-title';
  titles.append(h, el('p', 'sub', d.version ? `Future for OGame · ${d.version}` : 'Future for OGame'));
  head.append(img, titles);

  const list = el('ul');
  for (const [key, glyph] of FEATURES) {
    const [name = '', text = ''] = t(`welcome.f.${key}`).split('|');
    const li = el('li');
    const words = el('span');
    words.append(el('b', '', name), doc.createTextNode(` · ${text}`));
    li.append(icon(doc, glyph, 18), words);
    list.append(li);
  }

  const acts = el('div', 'acts');
  const close = el('button', 'b quiet', t('welcome.close'));
  close.type = 'button';
  close.addEventListener('click', () => answer(d.onClose));
  const donate = el('a', 'b ghost');
  donate.href = DONATE_URL;
  donate.target = '_blank';
  donate.rel = 'noopener noreferrer';
  donate.append(icon(doc, 'heart', 15), doc.createTextNode(t('welcome.donate')));
  const guide = el('button', 'b primary', t('welcome.guide'));
  guide.type = 'button';
  guide.addEventListener('click', () => answer(d.onGuide));
  acts.append(close, donate, guide);

  card.append(head, el('p', 'intro', t('welcome.intro')), list, el('p', 'support', t('welcome.support')), acts);
  center.append(card);
  root.append(style, center);
  doc.body.append(host);
  doc.addEventListener('keydown', onKey, true);
  // On a phone showing the page zoomed out: along the bottom, at the phone's own size (as the guide invites).
  const vv = doc.defaultView?.visualViewport;
  if (vv && vv.scale < ZOOMED_OUT) {
    card.classList.add('docked');
    followViewport(doc, card, 'bottom');
    // At most 60% of the screen (in the card's own pixels, the phone's): the top keeps the game's officers (§1.7).
    const cap = () => {
      card.style.maxHeight = `${Math.round(vv.height * vv.scale * 0.6)}px`;
    };
    cap();
    vv.addEventListener('resize', cap);
    unfit = () => vv.removeEventListener('resize', cap);
  }
  card.focus({ preventScroll: true });
}
