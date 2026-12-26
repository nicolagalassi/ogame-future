/**
 * «Future» tab in the inbox, after the game's own (Flotte … Favoriti): what changed in each version (data/news),
 * with the way to support Future. A dot on the tab until the player has opened it once for this version.
 *
 * COMPLIANCE: drawn from data in the script, nothing is asked of any server; the game's tabs keep working as
 * before (a click on one of them closes this one).
 */
import logo from '../../assets/logo-mark.webp';
import type { Locale, T } from '../../core/i18n';
import { GAME_UNREAD, NEWS_TONES, PAGE_TOKENS, WINDOW_TOKENS } from '../../core/sheet';
import type { Store } from '../../core/storage';
import { NEWS, newerVersion } from '../../data/news';
import { DONATE_URL } from '../welcome';
import { el } from '../../core/dom';
import { icon } from '../../core/icons';

/** The last version whose news the player opened (one per browser). */
export const NEWS_SEEN_KEY = 'news.seen';
const TAB = 'fut-newstab';
const PANEL = 'fut-news';
const SITE_URL = 'https://future.ovalue.net/';
const KINDS = ['new', 'better', 'fix'] as const;
const STAMPS = { new: 'star', better: 'up', fix: 'check' } as const;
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
/* Inside the game's message area; the game's own content waits hidden. Each version wears the game's message classes
   (ground, title, date), so it follows the game's look. Not «messagesHolder» nor «msg_new»: the game empties the first
   and counts the second. */
#messagescomponent .messageContent.${PANEL}-on > :not(#${PANEL}) { display: none !important; }
#${PANEL} { ${WINDOW_TOKENS} ${PAGE_TOKENS} ${toneRules()} padding: 5px; border-radius: calc(5px * var(--fut-t-round, 1)); background: var(--bg); color: var(--txt); font: 11px/15px Verdana, Arial, sans-serif; }
#${PANEL} .top { display: flex; align-items: center; gap: 8px; padding: 3px 6px 8px 8px; color: var(--mute); }
#${PANEL} .top img { width: 24px; height: 24px; mix-blend-mode: lighten; }
#${PANEL} .top span { flex: 1; }
#${PANEL} .top a { display: inline-flex; align-items: center; gap: 5px; padding: 5px 10px; border-radius: calc(13px * var(--fut-t-round, 1)); color: var(--txt); text-decoration: none; transition: transform 140ms var(--ease-out), background-color 150ms ease; }
#${PANEL} .top a:active { transform: scale(0.97); }
#${PANEL} .top a.give { background: color-mix(in srgb, var(--accent) 14%, transparent); color: var(--accent); }
#${PANEL} .top a:focus-visible { outline: 2px solid var(--accent); outline-offset: 1px; }
@media (hover: hover) and (pointer: fine) { #${PANEL} .top a:hover { background: color-mix(in srgb, var(--accent) 24%, transparent); color: var(--hi); } }
/* The game's page is drawn scaled down on a phone: room for a finger. */
@media (pointer: coarse) { #${PANEL} .top a { padding: 11px 14px; border-radius: calc(19px * var(--fut-t-round, 1)); } }
@media (prefers-reduced-motion: reduce) { #${PANEL} .top a { transition: none; } #${PANEL} .top a:active { transform: none; } }
#messagescomponent #${PANEL} .msg { margin: 0 0 6px; padding: 8px 10px 9px; border-radius: calc(7px * var(--fut-t-round, 1)); }
#messagescomponent #${PANEL} .msg:last-child { margin: 0; }
#messagescomponent #${PANEL} .msg.unread { background: ${GAME_UNREAD.ground}; }
#messagescomponent #${PANEL} .msgHead { align-items: baseline; gap: 8px; min-height: 0; padding: 0 0 4px 36px; }
#messagescomponent #${PANEL} .msgHead .msgTitle { flex: none; margin: 0; }
#messagescomponent #${PANEL} .msgHead .msgDate { margin: 0 0 0 auto; color: var(--mute); white-space: nowrap; }
#${PANEL} .unread .msgTitle { font-weight: 700; }
/* Still to read: the turquoise the game gives its new messages. */
#${PANEL} .unread .msgTitle::after { content: ""; width: 7px; height: 7px; border-radius: 50%; background: ${GAME_UNREAD.mark}; }
#${PANEL} .now { color: var(--accent); }
#${PANEL} ul { margin: 0; padding: 0; list-style: none; }
#${PANEL} li { position: relative; min-height: 15px; padding-left: 36px; }
#${PANEL} li + li { margin-top: 12px; }
/* A round stamp for each kind of change, and its word in the same colour. */
#${PANEL} li b { font-weight: 700; color: color-mix(in srgb, var(--tone) 70%, var(--hi)); }
#${PANEL} .stamp { position: absolute; left: 0; top: -9px; display: grid; place-items: center; width: 26px; height: 26px; border-radius: 50%; background: color-mix(in srgb, var(--tone) 22%, transparent); color: color-mix(in srgb, var(--tone) 70%, var(--hi)); }
${KINDS.map((k) => `#${PANEL} .${k} { --tone: var(--tone-${k}); }`).join('\n')}
`;

/** `seen`: the last version the player had opened the news for; what came after it is still to read. */
function panel(d: NewsDeps, seen: string): HTMLElement {
  const { doc, t, locale } = d;
  const box = el(doc, 'div');
  box.id = PANEL;
  const top = el(doc, 'div', 'top');
  const img = el(doc, 'img');
  img.src = `data:image/webp;base64,${logo}`;
  img.alt = '';
  top.append(img, el(doc, 'span', '', t('news.running', { version: d.version })));
  for (const [href, label, cls] of [[DONATE_URL, t('news.donate'), 'give'], [SITE_URL, t('news.site'), '']] as const) {
    const a = el(doc, 'a', cls, label);
    a.href = href;
    a.target = '_blank';
    a.rel = 'noopener';
    if (cls) a.prepend(icon(doc, 'cup', 14));
    top.append(a);
  }
  box.append(top);
  for (const entry of NEWS) {
    const unread = !seen || newerVersion(entry.version, seen);
    // No data-msg-id: neither the game nor Future's inbox takes it for a message.
    const msg = el(doc, 'div', unread ? 'msg unread' : 'msg');
    const head = el(doc, 'div', 'msgHead');
    const title = el(doc, 'div', 'msgTitle', t('news.version', { version: entry.version }));
    if (unread) title.title = t('news.unseen');
    head.append(title);
    if (entry.version === d.version) head.append(el(doc, 'span', 'now', t('news.current')));
    head.append(el(doc, 'div', 'msgDate', new Date(`${entry.date}T12:00:00`).toLocaleDateString(locale, { day: 'numeric', month: 'long', year: 'numeric' })));
    const list = el(doc, 'ul');
    for (const [kind, text] of entry.items) {
      const li = el(doc, 'li', kind);
      const stamp = el(doc, 'span', 'stamp');
      stamp.append(icon(doc, STAMPS[kind], 15));
      li.append(stamp, el(doc, 'b', '', t(`news.kind.${kind}`)), ` ${text[locale]}`);
      list.append(li);
    }
    msg.append(head, list);
    box.append(msg);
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
  const seen = () => d.shared.get<string>(NEWS_SEEN_KEY, '');
  const tab = el(doc, 'div', `singleTab ${TAB}`);
  tab.setAttribute('role', 'button');
  tab.tabIndex = 0;
  tab.title = t('news.title');
  const pic = el(doc, 'div', 'fut-newsimg');
  const mark = el(doc, 'img');
  mark.src = `data:image/webp;base64,${logo}`;
  mark.alt = '';
  pic.append(mark);
  const badge = el(doc, 'div', 'newMessagesCount', '1');
  badge.style.display = !seen() || newerVersion(latest, seen()) ? '' : 'none';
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
      c.append(panel(d, seen()));
    } else tabs.after(panel(d, seen()));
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
