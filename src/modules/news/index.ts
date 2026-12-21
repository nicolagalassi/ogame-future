/**
 * «Future» tab in the inbox, after the game's own (Flotte … Favoriti): what changed in each version (data/news),
 * with the way to support Future. A dot on the tab until the player has opened it once for this version.
 *
 * COMPLIANCE: drawn from data in the script, nothing is asked of any server; the game's tabs keep working as
 * before (a click on one of them closes this one).
 */
import logo from '../../assets/logo-mark.png';
import type { Locale, T } from '../../core/i18n';
import { NEWS_TONES, PAGE_TOKENS, WINDOW_TOKENS } from '../../core/sheet';
import type { Store } from '../../core/storage';
import { NEWS, newerVersion } from '../../data/news';
import { DONATE_URL } from '../welcome';

/** The last version whose news the player opened (one per browser). */
export const NEWS_SEEN_KEY = 'news.seen';
const TAB = 'fut-newstab';
const PANEL = 'fut-news';
const SITE_URL = 'https://future.ovalue.net/';
const KINDS = ['new', 'better', 'fix'] as const;
const toneRules = () => KINDS.map((k) => `--tone-${k}: ${NEWS_TONES[k]};`).join(' ');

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
.${TAB} { ${WINDOW_TOKENS} cursor: pointer; }
/* Our own frame in the tones of the game's tab icons: a blue tile with a dark edge and a light bevel. */
.${TAB} .fut-newsimg { display: flex; align-items: center; justify-content: center; box-sizing: border-box; width: 52px; height: 52px; margin: 8px 0 0;
  border-radius: calc(6px * var(--fut-t-round, 1)); background: color-mix(in srgb, var(--link) 25%, var(--band-2)); box-shadow: 0 0 0 1px var(--bg), inset 0 1px 0 color-mix(in srgb, var(--on-band) 28%, transparent), inset 0 0 0 1px color-mix(in srgb, var(--on-band) 14%, transparent);
  transition: filter 150ms ease-out; }
/* The mark's own dark square melts into the tile: the gold glyph stands on the tile face, as the game's do. */
.${TAB} .fut-newsimg img { width: 40px; height: 40px; mix-blend-mode: lighten; }
@media (hover: hover) and (pointer: fine) { .${TAB}:hover .fut-newsimg { filter: brightness(1.1); } }
.${TAB}:active .fut-newsimg { filter: brightness(0.9); }
.${TAB}:focus-visible { outline: none; }
.${TAB}:focus-visible .fut-newsimg { outline: 2px solid var(--accent); outline-offset: 2px; }
/* Inside the game's message area, on its background and in its type; the game's own content waits hidden. */
#messagescomponent .messageContent.${PANEL}-on > :not(#${PANEL}) { display: none !important; }
#${PANEL} { ${WINDOW_TOKENS} ${PAGE_TOKENS} ${toneRules()} padding: 10px 12px 4px; color: var(--txt); font: 12px/1.55 Verdana, Arial, sans-serif; }
#${PANEL} .head { display: flex; flex-wrap: wrap; align-items: center; gap: 10px 12px; padding: 0 0 12px; border-bottom: 1px solid color-mix(in srgb, var(--on-band) 14%, transparent); }
#${PANEL} .head img { width: 36px; height: 36px; mix-blend-mode: lighten; }
#${PANEL} .head .who { flex: 1 1 200px; }
#${PANEL} .head b { display: block; color: var(--hi); font-size: 14px; }
#${PANEL} .head span { color: var(--mute); font-size: 11px; }
#${PANEL} .head .links { display: flex; gap: 8px; }
#${PANEL} .head a { display: inline-flex; align-items: center; height: 26px; padding: 0 12px; border-radius: calc(13px * var(--fut-t-round, 1)); color: var(--text); font-size: 11px; text-decoration: none;
  box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--on-band) 30%, transparent); transition: transform 140ms var(--ease-out), background-color 150ms ease, box-shadow 150ms ease; }
#${PANEL} .head a.give { background: var(--accent); color: var(--on-accent); box-shadow: none; font-weight: 700; }
#${PANEL} .head a:active { transform: scale(0.97); }
#${PANEL} .head a:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
@media (hover: hover) and (pointer: fine) {
  #${PANEL} .head a:hover { box-shadow: inset 0 0 0 1px var(--accent); }
  #${PANEL} .head a.give:hover { background: var(--accent-hi); box-shadow: none; }
}
@media (prefers-reduced-motion: reduce) { #${PANEL} .head a, .${TAB} .fut-newsimg { transition: none; } #${PANEL} .head a:active { transform: none; } }
#${PANEL} .legend { display: flex; flex-wrap: wrap; gap: 4px 20px; padding: 10px 0 2px; color: var(--mute); font-size: 11px; }
#${PANEL} .legend span { display: inline-flex; align-items: center; gap: 6px; }
#${PANEL} section { padding: 12px 0 4px; }
#${PANEL} section + section { border-top: 1px solid color-mix(in srgb, var(--on-band) 14%, transparent); }
#${PANEL} h4 { display: flex; align-items: baseline; gap: 8px; margin: 0 0 8px; color: var(--hi); font-size: 13px; font-weight: 700; }
#${PANEL} h4 .date { color: var(--mute); font-size: 11px; font-weight: 400; }
#${PANEL} h4 .now { color: var(--accent); font-size: 11px; font-weight: 400; }
#${PANEL} ul { margin: 0; padding: 0; list-style: none; }
#${PANEL} li { display: grid; grid-template-columns: 84px minmax(0, 72ch); column-gap: 10px; align-items: start; margin: 0 0 8px; }
/* Each kind its colour, on a chip that reads before the text does. */
#${PANEL} .kind.new, #${PANEL} .legend .new { --tone: var(--tone-new); }
#${PANEL} .kind.better, #${PANEL} .legend .better { --tone: var(--tone-better); }
#${PANEL} .kind.fix, #${PANEL} .legend .fix { --tone: var(--tone-fix); }
#${PANEL} .kind { justify-self: start; padding: 0 8px; border-radius: calc(9px * var(--fut-t-round, 1)); background: color-mix(in srgb, var(--tone) 16%, transparent);
  box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--tone) 45%, transparent); color: color-mix(in srgb, var(--tone) 60%, var(--on-band)); font-size: 10px; font-weight: 700; line-height: 18px; white-space: nowrap; }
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
  // What the colours mean, once, above the list.
  const legend = el(doc, 'div', 'legend');
  for (const k of KINDS) {
    const item = el(doc, 'span');
    item.append(el(doc, 'span', `kind ${k}`, t(`news.kind.${k}`)), doc.createTextNode(t(`news.kindHint.${k}`)));
    legend.append(item);
  }
  box.append(head, legend);
  for (const entry of NEWS) {
    const sec = el(doc, 'section');
    const h = el(doc, 'h4', '', t('news.version', { version: entry.version }));
    h.append(el(doc, 'span', 'date', new Date(`${entry.date}T12:00:00`).toLocaleDateString(locale, { day: 'numeric', month: 'long', year: 'numeric' })));
    if (entry.version === d.version) h.append(el(doc, 'span', 'now', t('news.current')));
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
  const mark = el(doc, 'img');
  mark.src = `data:image/png;base64,${logo}`;
  mark.alt = '';
  pic.append(mark);
  const badge = el(doc, 'div', 'newMessagesCount', '1');
  badge.style.display = !seen || newerVersion(latest, seen) ? '' : 'none';
  badge.setAttribute('aria-label', t('news.unseen'));
  tab.append(pic, el(doc, 'div', 'tabLabel', 'Future'), badge);

  const content = () => doc.querySelector<HTMLElement>('#messagescomponent .messageContent');
  const close = () => {
    doc.getElementById(PANEL)?.remove();
    tab.classList.remove('marker');
    content()?.classList.remove(`${PANEL}-on`);
  };
  const open = () => {
    if (doc.getElementById(PANEL)) return;
    for (const other of tabs.querySelectorAll('.singleTab.marker')) other.classList.remove('marker');
    tab.classList.add('marker');
    // In the game's message area, so it sits on the game's own background; the game's content stays, hidden.
    const c = content();
    if (c) {
      c.classList.add(`${PANEL}-on`);
      c.append(panel(d));
    } else tabs.after(panel(d));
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
