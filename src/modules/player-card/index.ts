/**
 * The player card: pointing at a player's name (galaxy, highscore) shows their points and rank in every
 * category, the military split into fleet and defences, the ships, as OGLight's player tooltip does.
 *
 * COMPLIANCE (AGENTS.md §4, §6): the points come from the universe's public API (playerData.xml), read
 * as 'user-view' only for the player pointed at, and cached (data/player-api). A short pause before the
 * card opens (hover intent) keeps a pointer sweeping down a list from asking for every row; it is UI
 * timing for what the player points at, never a game action nor a repeated call.
 */
import { SCORE_COLORS, tint, WINDOW_TOKENS } from '../../core/sheet';
import type { NetworkGuard } from '../../core/guard';
import type { Store } from '../../core/storage';
import { formatUnits } from '../../core/format';
import { icon, type IconName } from '../../core/icons';
import { playerScores, type PlayerScores, type ScoreType } from '../../data/player-api';
import { splitMilitary } from '../../engines/military';
import { latestScores, RANKS_KEY, type SeenRanks } from '../../engines/live-ranks';

export interface PlayerCardOptions {
  doc: Document;
  store: Store;
  guard: NetworkGuard;
  t: (key: string, vars?: Record<string, string | number>) => string;
  locale: string;
}

export const CARD_ID = 'fut-player-card';
/** Pause before the card opens under a pointer (ms): long enough to cross a row, short enough to feel immediate. */
const INTENT_MS = 180;

/** Categories in the card, as the side bar's player sheet colours them. */
const LOOK: [ScoreType, IconName, string][] = [
  ['total', 'star', SCORE_COLORS.total], ['economy', 'swap', SCORE_COLORS.economy], ['research', 'eye', SCORE_COLORS.research],
  ['lifeform', 'user', SCORE_COLORS.lifeform], ['military', 'fleet', SCORE_COLORS.military],
];

const CSS = `
#${CARD_ID} { ${WINDOW_TOKENS} }
#${CARD_ID} {
  position: fixed; z-index: 1000002; width: 260px; padding: 10px 12px; border: 1px solid var(--line-strong); border-radius: calc(8px * var(--fut-t-round, 1));
  background: var(--bg); box-shadow: 0 10px 30px ${tint('shade', 60)}; font: 12px/16px var(--body); color: var(--text-2);
  text-align: left; pointer-events: none;
}
#${CARD_ID} h4 { display: flex; align-items: baseline; gap: 8px; margin: 0 0 6px; font-size: 13px; font-weight: 700; color: var(--text); }
#${CARD_ID} h4 .name { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
#${CARD_ID} h4 .rank { margin-left: auto; color: var(--accent); font: var(--fut-t-display-weight, 600) var(--fut-t-display-stretch, condensed) 14px var(--display); font-variant-numeric: tabular-nums; }
#${CARD_ID} table { width: 100%; border-collapse: collapse; }
#${CARD_ID} td { padding: 2px 0; border-bottom: 1px solid var(--line-soft); font-variant-numeric: tabular-nums; white-space: nowrap; }
#${CARD_ID} td .k { display: inline-flex; align-items: center; gap: 6px; vertical-align: middle; }
#${CARD_ID} td + td { text-align: right; color: var(--text); font: var(--fut-t-display-weight, 600) var(--fut-t-display-stretch, condensed) 14px/18px var(--display); }
#${CARD_ID} td.r { color: var(--accent); padding-left: 10px; font-weight: 400; }
/* Fleet and defences under Militare: indented and quieter, an estimate without a rank. */
#${CARD_ID} tr.sub td { color: var(--muted); font-size: 11px; }
#${CARD_ID} tr.sub td:first-child { padding-left: 18px; }
#${CARD_ID} p { margin: 6px 0 0; color: var(--muted); font-size: 11px; }
#${CARD_ID} .err { color: var(--bad); }
/* The game's own actions on the player (from its tooltip, which the card replaces in the galaxy): clickable. */
#${CARD_ID}.live { pointer-events: auto; }
#${CARD_ID} .acts { display: flex; flex-wrap: wrap; gap: 4px 12px; margin: 8px 0 0; padding: 6px 0 0; border-top: 1px solid var(--line-soft); list-style: none; }
#${CARD_ID} .acts li { margin: 0; padding: 0; }
#${CARD_ID} .acts a { color: var(--accent); text-decoration: none; font-size: 12px; }
#${CARD_ID} .acts a:hover, #${CARD_ID} .acts a:focus-visible { color: var(--text); text-decoration: underline; }
`;

let cardFor = 0;
let pending: ReturnType<typeof setTimeout> | undefined;
/** A card with actions stays open while the pointer crosses from the name to it. */
const GRACE_MS = 200;
let closing: ReturnType<typeof setTimeout> | undefined;

function el<K extends keyof HTMLElementTagNameMap>(doc: Document, tag: K, cls = '', text = ''): HTMLElementTagNameMap[K] {
  const n = doc.createElement(tag);
  if (cls) n.className = cls;
  if (text) n.textContent = text;
  return n;
}

export function closePlayerCard(doc: Document): void {
  clearTimeout(pending);
  clearTimeout(closing);
  cardFor = 0;
  doc.getElementById(CARD_ID)?.remove();
}

/**
 * Shows the card while the pointer (or the keyboard focus) is on `anchor`. Once per element: calling it
 * again on the same element does nothing.
 */
export function attachPlayerCard(o: PlayerCardOptions, anchor: HTMLElement, id: number, name: string, actions?: () => Node[]): void {
  if (anchor.dataset.futCard) return;
  anchor.dataset.futCard = String(id);
  anchor.addEventListener('mouseenter', () => {
    clearTimeout(pending);
    clearTimeout(closing);
    if (cardFor === id && o.doc.getElementById(CARD_ID)) return;
    pending = setTimeout(() => void openPlayerCard(o, anchor, id, name, actions), INTENT_MS);
  });
  anchor.addEventListener('focus', () => void openPlayerCard(o, anchor, id, name, actions));
  // With actions the pointer may be on its way to the card: a short grace before closing.
  anchor.addEventListener('mouseleave', () => {
    clearTimeout(pending);
    if (!actions) return closePlayerCard(o.doc);
    clearTimeout(closing);
    closing = setTimeout(() => closePlayerCard(o.doc), GRACE_MS);
  });
  anchor.addEventListener('blur', (e) => {
    // Tabbing into the card's own links keeps it open.
    if (!(e.relatedTarget instanceof Node && o.doc.getElementById(CARD_ID)?.contains(e.relatedTarget))) closePlayerCard(o.doc);
  });
}

export async function openPlayerCard(o: PlayerCardOptions, anchor: Element, id: number, name: string, actions?: () => Node[]): Promise<void> {
  const { doc, t, locale } = o;
  if (!doc.getElementById('fut-player-card-css')) {
    const style = el(doc, 'style');
    style.id = 'fut-player-card-css';
    style.textContent = CSS;
    doc.head.append(style);
  }
  closePlayerCard(doc);
  cardFor = id;
  const card = el(doc, 'div');
  card.id = CARD_ID;
  card.setAttribute('role', 'tooltip');
  const head = el(doc, 'h4');
  head.append(el(doc, 'span', 'name', name));
  card.append(head);
  const note = el(doc, 'p', '', t('galaxy.loading'));
  card.append(note);
  // The game's own actions on this player (write, buddy request…), when the caller hands them over.
  const acts = actions?.() ?? [];
  if (acts.length) {
    const list = el(doc, 'ul', 'acts');
    list.append(...acts);
    card.append(list);
    card.classList.add('live');
    card.addEventListener('mouseenter', () => clearTimeout(closing));
    card.addEventListener('mouseleave', () => closePlayerCard(doc));
    card.addEventListener('focusout', (e) => {
      if (!(e.relatedTarget instanceof Node && (card.contains(e.relatedTarget) || e.relatedTarget === anchor))) closePlayerCard(doc);
    });
    // A click on one of them is the game's: the card goes, the game does the rest.
    card.addEventListener('click', (e) => {
      if ((e.target as Element).closest('a')) closePlayerCard(doc);
    });
  }
  doc.body.append(card);
  // Beside the name, inside the window: right of it when there is room, else left; level with it when possible.
  const place = () => {
    const box = anchor.getBoundingClientRect();
    const view = doc.defaultView;
    const w = card.offsetWidth;
    const h = card.offsetHeight;
    const vw = view?.innerWidth ?? 1200;
    const vh = view?.innerHeight ?? 800;
    const left = box.right + 10 + w <= vw - 8 ? box.right + 10 : Math.max(8, box.left - 10 - w);
    card.style.left = `${left}px`;
    card.style.top = `${Math.max(8, Math.min(box.top - 8, vh - h - 8))}px`;
  };
  place();
  let data: PlayerScores | null = null;
  try {
    data = await playerScores(o.guard, o.store, doc.location.origin, id, Date.now());
  } catch {
    data = null;
  }
  if (cardFor !== id || !card.isConnected) return; // the pointer moved on
  if (!data) {
    note.textContent = t('galaxy.apiError');
    note.className = 'err';
    return;
  }
  // The API's points, with what the game's highscore showed since in their place.
  const pts = latestScores(data, o.store.get<SeenRanks>(RANKS_KEY, {})[String(id)]).scores;
  const rank = pts.total?.rank;
  if (rank) head.append(el(doc, 'span', 'rank', `#${rank.toLocaleString(locale)}`));
  const table = el(doc, 'table');
  const line = (cls: string, glyph: SVGSVGElement | null, label: string, value: string, rankText: string) => {
    const tr = el(doc, 'tr', cls);
    const k = el(doc, 'span', 'k');
    if (glyph) k.append(glyph);
    k.append(doc.createTextNode(label));
    const first = el(doc, 'td');
    first.append(k);
    tr.append(first, el(doc, 'td', '', value), el(doc, 'td', 'r', rankText));
    table.append(tr);
    return tr;
  };
  for (const [key, ico, color] of LOOK) {
    const v = pts[key];
    if (!v) continue;
    const g = icon(doc, ico, 12);
    g.style.color = color;
    line('', g, t(`galaxy.score.${key}`), formatUnits(v.points, locale), `#${v.rank.toLocaleString(locale)}`);
    // Military split into fleet and defences, worked out from the other scores (engines/military).
    if (key === 'military') {
      const split = splitMilitary(pts);
      if (split) for (const [part, points] of [['fleet', split.fleet], ['defence', split.defence]] as const) {
        line('sub', null, t(`galaxy.score.${part}`), formatUnits(points, locale), '').title = t('galaxy.splitHint');
      }
    }
  }
  note.before(table);
  const parts = [t('galaxy.apiAge', { time: new Date(data.at).toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' }) })];
  if (data.ships) parts.unshift(t('galaxy.ships', { count: data.ships.toLocaleString(locale) }));
  note.textContent = parts.join(' · ');
  place();
}
