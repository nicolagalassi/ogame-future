/**
 * «Future» tab in the inbox, after the game's own (Flotte … Favoriti): what changed in each version (data/news),
 * with the way to support Future. A dot on the tab until the player has opened it once for this version.
 *
 * COMPLIANCE: drawn from data in the script, nothing is asked of any server; the game's tabs keep working as
 * before (a click on one of them closes this one).
 */
import logo from '../../assets/logo-mark.png';
import type { Locale, T } from '../../core/i18n';
import { WINDOW_TOKENS } from '../../core/sheet';
import type { Store } from '../../core/storage';
import { NEWS, newerVersion } from '../../data/news';
import { DONATE_URL } from '../welcome';

/** The last version whose news the player opened (one per browser). */
export const NEWS_SEEN_KEY = 'news.seen';
const TAB = 'fut-newstab';
const PANEL = 'fut-news';
const SITE_URL = 'https://future.ovalue.net/';

export interface NewsDeps {
  doc: Document;
  /** Future's shared store (not per universe): seen once, seen everywhere. */
  shared: Store;
  t: T;
  locale: Locale;
  /** The version running. */
  version: string;
}

const CSS = `
.${TAB} { cursor: pointer; }
.${TAB} .fut-newsimg { display: flex; align-items: center; justify-content: center; width: 54px; height: 54px; margin: 7px 0 0; }
.${TAB} .fut-newsimg img { width: 40px; height: 40px; border-radius: calc(6px * var(--fut-t-round, 1)); opacity: 0.8; transition: opacity 150ms ease-out; }
.${TAB}:hover .fut-newsimg img, .${TAB}.marker .fut-newsimg img { opacity: 1; }
.${TAB}:focus-visible { outline: 1px solid var(--accent, currentColor); outline-offset: -2px; }
#${PANEL} { ${WINDOW_TOKENS} margin: 8px 6px 6px; color: var(--text-2); font: 12px/1.5 var(--body); }
#${PANEL} .head { display: flex; flex-wrap: wrap; align-items: center; gap: 10px 12px; padding: 10px 12px; border-radius: calc(8px * var(--fut-t-round, 1)); background: var(--raised); }
#${PANEL} .head img { width: 36px; height: 36px; border-radius: calc(6px * var(--fut-t-round, 1)); }
#${PANEL} .head .who { flex: 1 1 200px; }
#${PANEL} .head b { display: block; color: var(--text); font: var(--fut-t-display-weight, 600) 15px/1.3 var(--display); }
#${PANEL} .head .links { display: flex; gap: 8px; }
#${PANEL} .head a { display: inline-flex; align-items: center; height: 28px; padding: 0 12px; border-radius: calc(6px * var(--fut-t-round, 1)); background: var(--surface); color: var(--text); text-decoration: none; box-shadow: inset 0 0 0 1px var(--line-strong); transition: transform 140ms var(--ease-out), background-color 150ms ease, box-shadow 150ms ease; }
#${PANEL} .head a.give { background: var(--accent); color: var(--on-accent); box-shadow: none; font-weight: 700; }
#${PANEL} .head a:active { transform: scale(0.97); }
#${PANEL} .head a:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
@media (hover: hover) and (pointer: fine) {
  #${PANEL} .head a:hover { box-shadow: inset 0 0 0 1px var(--accent); }
  #${PANEL} .head a.give:hover { background: var(--accent-hi); box-shadow: none; }
}
@media (prefers-reduced-motion: reduce) { #${PANEL} .head a { transition: none; } #${PANEL} .head a:active { transform: none; } }
#${PANEL} section { padding: 12px 12px 4px; }
#${PANEL} section + section { border-top: 1px solid var(--line); }
#${PANEL} h4 { margin: 0 0 6px; color: var(--text); font: var(--fut-t-display-weight, 600) 14px/1.3 var(--display); }
#${PANEL} h4 span { margin-left: 8px; color: var(--muted); font: 12px var(--body); }
#${PANEL} ul { margin: 0; padding: 0; list-style: none; }
#${PANEL} li { display: grid; grid-template-columns: 80px minmax(0, 72ch); column-gap: 8px; margin: 0 0 8px; }
#${PANEL} .kind { color: var(--label); font-weight: 700; }
`;

function el<K extends keyof HTMLElementTagNameMap>(doc: Document, tag: K, cls = '', text?: string): HTMLElementTagNameMap[K] {
  const e = doc.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}

function panel(d: NewsDeps): HTMLElement {
  const { doc, t, locale } = d;
  const box = el(doc, 'div');
  box.id = PANEL;
  const head = el(doc, 'div', 'head');
  const img = el(doc, 'img');
  img.src = `data:image/png;base64,${logo}`;
  img.alt = '';
  const who = el(doc, 'div', 'who');
  who.append(el(doc, 'b', '', t('news.title')), el(doc, 'span', '', t('news.running', { version: d.version })));
  const links = el(doc, 'div', 'links');
  for (const [href, label, cls] of [[DONATE_URL, t('news.donate'), 'give'], [SITE_URL, t('news.site'), '']] as const) {
    const a = el(doc, 'a', cls, label);
    a.href = href;
    a.target = '_blank';
    a.rel = 'noopener';
    links.append(a);
  }
  head.append(img, who, links);
  box.append(head);
  for (const entry of NEWS) {
    const sec = el(doc, 'section');
    const h = el(doc, 'h4', '', t('news.version', { version: entry.version }));
    h.append(el(doc, 'span', '', new Date(`${entry.date}T12:00:00`).toLocaleDateString(locale, { day: 'numeric', month: 'long', year: 'numeric' })));
    const list = el(doc, 'ul');
    for (const [kind, text] of entry.items) {
      const li = el(doc, 'li');
      li.append(el(doc, 'span', `kind ${kind}`, t(`news.kind.${kind}`)), el(doc, 'span', '', text[locale]));
      list.append(li);
    }
    sec.append(h, list);
    box.append(sec);
  }
  return box;
}

/** The tab, once, on the inbox page; nothing where the game draws no tabs. */
export function mountNewsTab(d: NewsDeps): void {
  const { doc, t } = d;
  const tabs = doc.querySelector<HTMLElement>('#messagescomponent .mainTabs');
  if (!tabs || tabs.querySelector(`.${TAB}`)) return;
  if (!doc.getElementById(`${PANEL}-style`)) {
    const style = el(doc, 'style', '', CSS);
    style.id = `${PANEL}-style`;
    doc.head.append(style);
  }
  const latest = NEWS[0]?.version ?? '';
  const seen = d.shared.get<string>(NEWS_SEEN_KEY, '');
  const tab = el(doc, 'div', `singleTab ${TAB}`);
  tab.setAttribute('role', 'button');
  tab.tabIndex = 0;
  tab.title = t('news.title');
  const pic = el(doc, 'div', 'fut-newsimg');
  const img = el(doc, 'img');
  img.src = `data:image/png;base64,${logo}`;
  img.alt = '';
  pic.append(img);
  const badge = el(doc, 'div', 'newMessagesCount', '1');
  badge.style.display = !seen || newerVersion(latest, seen) ? '' : 'none';
  badge.setAttribute('aria-label', t('news.unseen'));
  tab.append(pic, el(doc, 'div', 'tabLabel', 'Future'), badge);

  const content = () => doc.querySelector<HTMLElement>('#messagescomponent .messageContent');
  const close = () => {
    doc.getElementById(PANEL)?.remove();
    tab.classList.remove('marker');
    const c = content();
    if (c) c.style.display = '';
  };
  const open = () => {
    if (doc.getElementById(PANEL)) return;
    for (const other of tabs.querySelectorAll('.singleTab.marker')) other.classList.remove('marker');
    tab.classList.add('marker');
    const c = content();
    if (c) c.style.display = 'none';
    tabs.after(panel(d));
    d.shared.set(NEWS_SEEN_KEY, latest);
    badge.style.display = 'none';
  };
  // Not the game's: its own handler for the tabs never sees this click.
  const pick = (e: Event) => {
    e.preventDefault();
    e.stopPropagation();
    open();
  };
  tab.addEventListener('click', pick);
  tab.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') pick(e);
  });
  // One of the game's tabs: the game draws its messages again, this tab steps aside.
  // Caught on the way down, before the game's own handler can stop the click.
  tabs.addEventListener('click', (e) => {
    if ((e.target as Element | null)?.closest('.singleTab') !== tab) close();
  }, true);
  tabs.append(tab);
}
