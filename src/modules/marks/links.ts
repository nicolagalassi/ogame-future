/**
 * The targets bar's «Link» tab: sites players use beside the game (asked by Nicola, 2026-12-07), in three
 * groups. Plain links opening a new tab: no request of ours, no picture loaded here (the lifeform guides are
 * images on another site: the player's click opens them).
 */
import type { T } from '../../core/i18n';

export interface UsefulLink {
  /** The site's own name (not translated). */
  name: string;
  /** i18n key of the one-line description, or null for the species guides (their name says it). */
  desc: string | null;
  href: string;
}

export const LINK_GROUPS: { title: string; links: UsefulLink[] }[] = [
  {
    title: 'links.tools',
    links: [
      { name: 'ProxyForGame', desc: 'links.proxyforgame', href: 'https://proxyforgame.com/' },
      { name: 'OGame Utilities', desc: 'links.ogameutilities', href: 'https://ogameutilities.it/' },
      { name: 'OValue', desc: 'links.ovalue', href: 'https://ovalue.net/' },
    ],
  },
  {
    title: 'links.rules',
    links: [{ name: 'Tolerated Tools', desc: 'links.tolerated', href: 'https://forum.origin.ogame.gameforge.com/forum/board/13-tolerated-tools/' }],
  },
  {
    title: 'links.lifeforms',
    links: [
      { name: 'Lifeforms FAQ', desc: 'links.lfFaq', href: 'https://forum.origin.ogame.gameforge.com/forum/thread/153-lifeforms-faq/?postID=401#post401' },
      { name: "Rock'tal", desc: null, href: 'https://i.rivnull.de/rocktal-v2.png' },
      { name: 'Mecha', desc: null, href: 'https://i.rivnull.de/mecha-v2.png' },
      { name: 'Human', desc: null, href: 'https://i.rivnull.de/human-v2.png' },
      { name: 'Kaelesh', desc: null, href: 'https://i.rivnull.de/kaelesh-v2.png' },
    ],
  },
];

/** The groups, each a heading and its links: name, then what it is and the site's address. */
export function linksView(doc: Document, t: T): HTMLElement {
  const h = <K extends keyof HTMLElementTagNameMap>(tag: K, cls: string, text?: string) => {
    const n = doc.createElement(tag);
    n.className = cls;
    if (text !== undefined) n.textContent = text;
    return n;
  };
  const box = h('div', 'links-tab');
  for (const g of LINK_GROUPS) {
    box.append(h('h3', 'lk-h', t(g.title)));
    const list = h('ul', 'lk');
    for (const l of g.links) {
      const a = h('a', 'lk-a');
      a.href = l.href;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.title = `${l.href} · ${t('links.newTab')}`;
      a.append(h('b', '', l.name), h('span', 'lk-d', l.desc ? t(l.desc) : t('links.lfGuide')), h('span', 'lk-u', new URL(l.href).hostname));
      const li = h('li', '');
      li.append(a);
      list.append(li);
    }
    box.append(list);
  }
  return box;
}
