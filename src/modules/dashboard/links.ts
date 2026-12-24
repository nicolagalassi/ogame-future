/**
 * The Dashboard's «Link» tab: sites players use beside the game (asked by Nicola, 2026-12-07; moved here from the
 * targets bar on 2026-12-24). Plain links opening a new tab on the player's click: no request of ours, and no
 * picture from those sites: the drawings are Future's own.
 */
import type { T } from '../../core/i18n';
import { RES_COLORS, SCORE_COLORS, SPECIES_COLORS, themed } from '../../core/sheet';

/**
 * One hand for all nine (64x64): solid shapes in the card's colour (--sp), its darker tone (--lo), a light glint (--hi)
 * and dark details (--ink).
 */
const PICS = {
  proxy: '<rect x="14" y="8" width="36" height="48" rx="8" fill="var(--sp)"/><rect x="19" y="13" width="26" height="15" rx="4" fill="var(--ink)"/><path d="M24 24c5-1 9-4 13-8 1 5-2 9-7 11l-3-1z" fill="var(--hi)"/><circle cx="26" cy="17.5" r="1" fill="var(--hi)"/><circle cx="40" cy="24" r="1" fill="var(--hi)"/><g fill="var(--lo)"><rect x="19" y="33" width="7" height="6" rx="2.5"/><rect x="28.5" y="33" width="7" height="6" rx="2.5"/><rect x="19" y="43" width="7" height="6" rx="2.5"/><rect x="28.5" y="43" width="7" height="6" rx="2.5"/></g><rect x="38" y="33" width="7" height="16" rx="3" fill="var(--hi)"/>',
  utils: '<path d="M22 30L16 13a4 4 0 0 1 7.5-2.700L29 30z" fill="var(--hi)"/><path d="M36 30V17a7 7 0 0 1-3-9l4 4h4l4-4a7 7 0 0 1-3 9v13z" fill="var(--lo)"/><path d="M12 28h36v20a8 8 0 0 1-8 8H20a8 8 0 0 1-8-8z" fill="var(--sp)"/><path d="M48 33h3a6 6 0 0 1 0 14h-3" fill="none" stroke="var(--sp)" stroke-width="4"/><circle cx="24" cy="40" r="2.2" fill="var(--ink)"/><circle cx="36" cy="40" r="2.2" fill="var(--ink)"/><path d="M27 45c1.5 2 4.5 2 6 0" fill="none" stroke="var(--ink)" stroke-width="2" stroke-linecap="round"/>',
  ovalue: '<path d="M10 28h44v22a6 6 0 0 1-6 6H16a6 6 0 0 1-6-6z" fill="var(--sp)"/><rect x="7" y="20" width="50" height="11" rx="4" fill="var(--lo)"/><path d="M27.5 20h9v36h-9z" fill="var(--hi)"/><path d="M32 20c-3-9-15-13-17-7-1 5 8 7 17 7zM32 20c3-9 15-13 17-7 1 5-8 7-17 7z" fill="none" stroke="var(--hi)" stroke-width="4" stroke-linejoin="round"/><circle cx="20" cy="41" r="2" fill="var(--ink)"/><circle cx="44" cy="41" r="2" fill="var(--ink)"/>',
  rules: '<path d="M32 6l21 7v16c0 14-9 23-21 28C20 52 11 43 11 29V13z" fill="var(--sp)"/><path d="M32 6v51C20 52 11 43 11 29V13z" fill="var(--lo)"/><path d="M22 31l7.5 7.500L43 24" fill="none" stroke="var(--ink)" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round"/>',
  faq: '<path d="M8 14c8-3 17-3 24 2v38c-7-4-16-4-24-1z" fill="var(--sp)"/><path d="M56 14c-8-3-17-3-24 2v38c7-4 16-4 24-1z" fill="var(--lo)"/><path d="M39 28a5.5 5.5 0 1 1 7 5.300c-1.4.5-1.7 1.5-1.7 3.2" fill="none" stroke="var(--hi)" stroke-width="3.5" stroke-linecap="round"/><circle cx="44.5" cy="42.5" r="2.2" fill="var(--hi)"/><path d="M14 24c4-1 8-1 12 1M14 32c4-1 8-1 12 1M14 40c4-1 8-1 12 1" stroke="var(--ink)" stroke-width="2.5" stroke-linecap="round" fill="none"/>',
  human: '<path d="M12 60c1-9 9-13 20-13s19 4 20 13z" fill="var(--lo)"/><circle cx="32" cy="28" r="22" fill="var(--sp)"/><rect x="7" y="22" width="7" height="13" rx="3.5" fill="var(--lo)"/><rect x="50" y="22" width="7" height="13" rx="3.5" fill="var(--lo)"/><rect x="16" y="17" width="32" height="23" rx="11.5" fill="var(--ink)"/><path d="M22 24c1-2 3-3 6-3" stroke="var(--hi)" stroke-width="2.5" stroke-linecap="round" fill="none"/><circle cx="26" cy="30" r="2.3" fill="var(--hi)"/><circle cx="38" cy="30" r="2.3" fill="var(--hi)"/><path d="M29.5 34c1.5 1.5 3.5 1.5 5 0" stroke="var(--hi)" stroke-width="2" stroke-linecap="round" fill="none"/>',
  rocktal: '<path d="M8 60l4-13 13-4h14l13 4 4 13z" fill="var(--lo)"/><path d="M14 20l9-12 17-2 11 11 3 18-9 13-24 2-11-12z" fill="var(--sp)"/><path d="M23 8l-3 12 11 3 9-17zM54 35l-10-3-4 9 5 7z" fill="var(--lo)"/><path d="M19 28l10 2M46 28l-9 2" stroke="var(--ink)" stroke-width="3" stroke-linecap="round"/><circle cx="25" cy="34" r="2.7" fill="var(--ink)"/><circle cx="40" cy="34" r="2.7" fill="var(--ink)"/><path d="M27 42h11" stroke="var(--ink)" stroke-width="2.6" stroke-linecap="round"/>',
  mecha: '<path d="M32 12V5" stroke="var(--lo)" stroke-width="3"/><circle cx="32" cy="5.5" r="3.5" fill="var(--hi)"/><rect x="18" y="49" width="28" height="11" rx="4" fill="var(--lo)"/><rect x="6" y="24" width="8" height="14" rx="3" fill="var(--lo)"/><rect x="50" y="24" width="8" height="14" rx="3" fill="var(--lo)"/><rect x="11" y="12" width="42" height="36" rx="9" fill="var(--sp)"/><rect x="17" y="20" width="30" height="13" rx="6.5" fill="var(--ink)"/><rect x="22" y="23.5" width="6" height="6" rx="2" fill="var(--hi)"/><rect x="36" y="23.5" width="6" height="6" rx="2" fill="var(--hi)"/><path d="M25 40h14" stroke="var(--ink)" stroke-width="3" stroke-dasharray="2.5 2.5"/>',
  kaelesh: '<path d="M16 60c0-9 7-14 16-14s16 5 16 14z" fill="var(--lo)"/><path d="M12 20C8 16 7 10 9 5c5 2 9 5 11 10zM52 20c4-4 5-10 3-15-5 2-9 5-11 10z" fill="var(--lo)"/><path d="M32 8c13 0 21 8 21 19 0 13-11 24-21 24S11 40 11 27C11 16 19 8 32 8z" fill="var(--sp)"/><path d="M32 11l4 6-4 6-4-6z" fill="var(--hi)"/><path d="M17 27c5-1 10 2 11 8-6 1-10-2-11-8zM47 27c-5-1-10 2-11 8 6 1 10-2 11-8z" fill="var(--ink)"/><circle cx="23" cy="31" r="1.5" fill="var(--hi)"/><circle cx="41" cy="31" r="1.5" fill="var(--hi)"/><path d="M29.5 43c1.5 1.2 3.5 1.2 5 0" stroke="var(--ink)" stroke-width="2" stroke-linecap="round" fill="none"/>',
} as const;

export interface UsefulLink {
  /** The site's own name (not translated). */
  name: string;
  /** i18n key of the one-line description, or null for the species guides (the group's line says it for all). */
  desc: string | null;
  href: string;
  pic: keyof typeof PICS;
  color: string;
}

const FORUM = 'https://forum.origin.ogame.gameforge.com/forum/';
export const LINK_GROUPS: { title: string; hint?: string; row: 'three' | 'four' | 'two'; links: UsefulLink[] }[] = [
  {
    title: 'links.tools',
    row: 'three',
    links: [
      { name: 'ProxyForGame', desc: 'links.proxyforgame', href: 'https://proxyforgame.com/', pic: 'proxy', color: RES_COLORS.crystal },
      { name: 'OGame Utilities', desc: 'links.ogameutilities', href: 'https://ogameutilities.it/', pic: 'utils', color: RES_COLORS.deuterium },
      { name: 'OValue', desc: 'links.ovalue', href: 'https://ovalue.net/', pic: 'ovalue', color: SCORE_COLORS.total },
    ],
  },
  {
    title: 'links.lifeforms',
    hint: 'links.lfGuide',
    row: 'four',
    links: [
      { name: 'Human', desc: null, href: 'https://i.rivnull.de/human-v2.png', pic: 'human', color: SPECIES_COLORS[0] },
      { name: "Rock'tal", desc: null, href: 'https://i.rivnull.de/rocktal-v2.png', pic: 'rocktal', color: SPECIES_COLORS[1] },
      { name: 'Mecha', desc: null, href: 'https://i.rivnull.de/mecha-v2.png', pic: 'mecha', color: SPECIES_COLORS[2] },
      { name: 'Kaelesh', desc: null, href: 'https://i.rivnull.de/kaelesh-v2.png', pic: 'kaelesh', color: SPECIES_COLORS[3] },
    ],
  },
  {
    title: 'links.forum',
    row: 'two',
    links: [
      { name: 'Lifeforms FAQ', desc: 'links.lfFaq', href: `${FORUM}thread/153-lifeforms-faq/?postID=401#post401`, pic: 'faq', color: SCORE_COLORS.lifeform },
      { name: 'Tolerated Tools', desc: 'links.tolerated', href: `${FORUM}board/13-tolerated-tools/`, pic: 'rules', color: SCORE_COLORS.ships },
    ],
  },
];

export const LINKS_CSS = `
.lk-g { margin-bottom: 6px; } .lk-g h3 { margin: 0; }
.lk-hint { margin: 2px 0 0; font-size: 12px; color: var(--label); }
.lk-row { display: grid; gap: 8px; margin: 8px 0 0; padding: 0; list-style: none; }
.lk-three { grid-template-columns: repeat(3, minmax(0, 1fr)); } .lk-four { grid-template-columns: repeat(4, minmax(0, 1fr)); } .lk-two { grid-template-columns: repeat(2, minmax(0, 1fr)); }
.lk-row li { display: grid; min-width: 0; }
.lk { --ink: var(--bg); --hi: color-mix(in srgb, var(--sp) 30%, ${themed('glare')}); --lo: color-mix(in srgb, var(--sp) 62%, var(--bg));
  display: grid; grid-template-rows: auto 1fr; min-width: 0; border-radius: calc(8px * var(--fut-t-round, 1)); background: var(--surface); color: var(--text-2);
  text-decoration: none; overflow: hidden; transition: background-color 120ms ease, transform 120ms var(--ease-out); }
.lk-pic { display: flex; align-items: center; justify-content: center; height: 104px; background: color-mix(in srgb, var(--sp) 20%, var(--surface)); }
.lk-pic svg { display: block; width: 78px; height: 78px; transition: transform 160ms var(--ease-out); }
.lk-t { display: flex; flex-direction: column; gap: 2px; min-width: 0; padding: 10px 12px 12px; }
.lk-t b { font: var(--fut-t-display-weight, 600) var(--fut-t-display-stretch, condensed) 16px/20px var(--display); color: var(--text); }
.lk-d { font-size: 12px; line-height: 16px; color: var(--label); text-wrap: pretty; }
.lk-u { font-size: 11px; line-height: 14px; color: var(--quiet); overflow-wrap: anywhere; }
.lk-four .lk-t { align-items: center; }
.lk-two .lk { grid-template: none / 72px minmax(0, 1fr); } .lk-two .lk-pic { height: auto; } .lk-two .lk-pic svg { width: 48px; height: 48px; } .lk-two .lk-t { justify-content: center; }
.lk:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
@media (hover: hover) and (pointer: fine) { .lk:hover { background: var(--hover); } .lk:hover b { color: var(--accent-hi); } }
@media (hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference) { .lk:hover .lk-pic svg { transform: translateY(-2px) rotate(-4deg); } }
@media (prefers-reduced-motion: no-preference) { .lk:active { transform: scale(0.98); } }
/* Not about the account: the last tab stands apart from the others. */
.tab[data-tab="links"] { display: inline-flex; align-items: center; justify-content: center; gap: 6px; margin-left: auto; }
@container (max-width: 640px) {
  .lk-three, .lk-two { grid-template-columns: minmax(0, 1fr); } .lk-four { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .lk-three .lk { grid-template: none / 96px minmax(0, 1fr); } .lk-three .lk-pic { height: auto; min-height: 84px; } .lk-three .lk-t { justify-content: center; }
  .lk-four .lk-pic { height: 92px; }
}
`;

/** The groups, each a heading and its cards: the drawing, the name, what it is and the site's address. */
export function linksView(doc: Document, t: T): HTMLElement[] {
  const h = <K extends keyof HTMLElementTagNameMap>(tag: K, cls: string, text?: string) => {
    const n = doc.createElement(tag);
    n.className = cls;
    if (text !== undefined) n.textContent = text;
    return n;
  };
  return LINK_GROUPS.map((g) => {
    const box = h('section', 'lk-g');
    box.append(h('h3', '', t(g.title)));
    if (g.hint) box.append(h('p', 'lk-hint', t(g.hint)));
    const list = h('ul', `lk-row lk-${g.row}`);
    for (const l of g.links) {
      const a = h('a', 'lk');
      a.href = l.href;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.title = `${l.href} · ${t('links.newTab')}`;
      a.style.setProperty('--sp', l.color);
      const pic = h('span', 'lk-pic');
      pic.innerHTML = `<svg viewBox="0 0 64 64" aria-hidden="true">${PICS[l.pic]}</svg>`;
      const text = h('span', 'lk-t');
      text.append(h('b', '', l.name));
      if (l.desc) text.append(h('span', 'lk-d', t(l.desc)));
      text.append(h('span', 'lk-u', new URL(l.href).hostname));
      a.append(pic, text);
      const li = h('li', '');
      li.append(a);
      list.append(li);
    }
    box.append(list);
    return box;
  });
}
