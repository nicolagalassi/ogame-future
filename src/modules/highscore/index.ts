import { WINDOW_TOKENS } from '../../core/sheet';
/**
 * Highscore page (players): on the total points, under each score the difference from OStats' reading
 * at midnight when the player saved an OStats key (data/ostats), otherwise from PTRE's last snapshot
 * (green up, red down) with its age in the column header, as OGLight shows it; a cleaner
 * table in OGLight's manner (compact rows for everyone, small pictures, hairlines, quieter row
 * colours, honour points kept but quiet); the player flag of Future's targets beside the game's
 * "i" button; the player card on each name (modules/player-card); a button back to the top.
 *
 * COMPLIANCE: reads the page the player opened, Future's stored data, OStats' midnight reading
 * (data/ostats: 'user-view', once a day, no cookies) or PTRE's ranking (data/ptre: 'user-view', at most
 * every 6 hours, no cookies). The flag only edits Future's own list.
 */
import type { Store } from '../../core/storage';
import { formatUnits } from '../../core/format';
import { readHighscore } from '../../data/highscore';
import { ptreRanks, type PtreRanks } from '../../data/ptre';
import { ostatsMidnight } from '../../data/ostats';
import { ostatsUrl } from '../footer-links';
import type { NetworkGuard } from '../../core/guard';
import { icon } from '../../core/icons';
import { ensureMarksStyle, flagButton } from '../marks/picker';
import { attachPlayerCard } from '../player-card';
import { recordRanks, RANKS_KEY, type SeenRanks } from '../../engines/live-ranks';
import { refreshSide } from '../marks/side';

type T = (key: string, vars?: Record<string, string | number>) => string;

export interface HighscoreOptions {
  doc: Document;
  store: Store;
  locale: string;
  t: T;
  guard?: NetworkGuard;
  now?: () => number;
}

/** Where the points to compare with come from. */
type Snapshot = PtreRanks & { source: 'ostats' | 'ptre' };
/** The snapshot for this page (per store): missing = not asked yet, null = asked, nothing usable. */
const seen = new WeakMap<Store, Snapshot | null>();

/** OStats' reading at midnight when the player has a key and OStats answers, otherwise PTRE's snapshot. */
async function snapshot(deps: { guard: NetworkGuard; store: Store; host: string; now: number }): Promise<Snapshot | null> {
  const o = await ostatsMidnight(deps);
  if (o) return { ...o, source: 'ostats' };
  const p = await ptreRanks(deps);
  return p ? { ...p, source: 'ptre' } : null;
}

export const isHighscorePage = (doc: Document) => new URL(doc.location?.href ?? 'http://x/').searchParams.get('component') === 'highscore';

const CSS = `
/* Window tokens (core/sheet.ts) for every surface this sheet styles. */
#ranks, #fut-hs-top { ${WINDOW_TOKENS} }
#ranks { --fut-up: var(--ok); --fut-down: #E57B70; --fut-mute: var(--muted); --fut-line: var(--faint); --fut-btn: var(--surface); --fut-txt: var(--text-2); --fut-hi: #FFFFFF; --fut-link: var(--link); }
#fut-hs-top { --fut-line: var(--faint); --fut-btn: var(--surface); --fut-txt: var(--text-2); --fut-hi: #FFFFFF; --fut-link: var(--link); }
#ranks .fut-hs-gap { display: block; font-size: 11px; line-height: 1.2; font-variant-numeric: tabular-nums; }
#ranks .fut-hs-gap.up { color: var(--fut-up); } #ranks .fut-hs-gap.down { color: var(--fut-down); }
#ranks .fut-hs-age { margin-left: 4px; color: var(--fut-mute); font-weight: 400; }
#ranks a.fut-hs-age { text-decoration: none; } #ranks a.fut-hs-age:focus-visible { color: var(--fut-link); text-decoration: underline; }
@media (hover: hover) and (pointer: fine) { #ranks a.fut-hs-age:hover { color: var(--fut-link); text-decoration: underline; } }
/* A cleaner table, as OGLight's: no cell borders, one hairline between rows, the game's row colours
   (own, alliance) kept but quieter, every row compact with a small picture. */
#ranks tbody tr > td { border: 0 !important; border-bottom: 1px solid rgba(255, 255, 255, 0.06) !important; box-shadow: inset 0 0 0 9999px rgba(6, 10, 16, 0.45); padding-top: 2px !important; padding-bottom: 2px !important; line-height: 1.25; vertical-align: middle; }
#ranks tbody tr.myrank > td { box-shadow: inset 0 0 0 9999px rgba(6, 10, 16, 0.55); }
#ranks tbody tr.myrank > td:first-child { box-shadow: inset 3px 0 0 var(--link), inset 0 0 0 9999px rgba(6, 10, 16, 0.55); }
#ranks tbody tr:hover > td { box-shadow: inset 0 0 0 9999px rgba(6, 10, 16, 0.25); }
#ranks .highscoreNameFieldWrapper { height: 34px !important; align-items: center; }
#ranks .highscoreNameFieldWrapper profile-picture { zoom: .6; }
#ranks .highscoreNameAndTitleHolder { width: calc(100% - 30px) !important; justify-content: center; }
#ranks tr:not(.fut-hs-top) .highscoreNameAndTitleHolder { flex-direction: row !important; align-items: center; gap: 6px; }
/* Name and honour points on one line; the top three keep their title under it, smaller. */
#ranks .highscoreNameHolder { display: flex !important; align-items: baseline; gap: 6px; min-width: 0; }
#ranks .honorScore { line-height: 1; font-size: 10px; opacity: 0.75; }
#ranks tr.fut-hs-top .highscoreNameFieldWrapper { height: 40px !important; }
#ranks tr.fut-hs-top .highscoreNameAndTitleHolder > :not(.highscoreNameHolder) { font-size: 11px !important; line-height: 1.2; }
/* The flag at the right edge of the name cell, next to the game's "i" (whose cell is left alone);
   the name and honour points keep clear of it. */
#ranks td.fut-hs-fl { position: relative; }
/* Above the game's own layers: on the top three rows the name, title and picture are a link to the
   galaxy that would otherwise take the click. */
#ranks td.fut-hs-fl > .fut-mk-flag { position: absolute; right: 4px; top: 50%; transform: translateY(-50%); margin: 0; z-index: 3; }
#ranks td.fut-hs-fl .highscoreNameAndTitleHolder { width: calc(100% - 54px) !important; }
#fut-hs-top { position: fixed; right: 18px; bottom: 44px; z-index: 1000; display: none; width: 34px; height: 34px; padding: 0; align-items: center; justify-content: center; cursor: pointer; border: 1px solid var(--fut-line); border-radius: 6px; background: var(--fut-btn); color: var(--fut-txt); }
#fut-hs-top.on { display: flex; } #fut-hs-top:hover, #fut-hs-top:focus-visible { border-color: var(--fut-link); color: var(--fut-hi); }
#fut-hs-top svg { transform: rotate(180deg); }`;

export function decorateHighscore(o: HighscoreOptions): void {
  const { doc, store, t, locale } = o;
  const hs = readHighscore(doc);
  if (!hs) return;
  // The points on screen are newer than the API's file: the player sheet and card show them from now on.
  if (hs.type && hs.rows.length) {
    store.set(RANKS_KEY, recordRanks(store.get<SeenRanks>(RANKS_KEY, {}), hs.type, hs.rows, o.now?.() ?? Date.now()));
    refreshSide();
  }
  const fmt = (n: number) => formatUnits(n, locale);
  const total = hs.category === 'points';
  const now = o.now?.() ?? Date.now();
  // The old note above the table (points since midnight) is gone.
  doc.querySelector('.fut-hs-note')?.remove();
  if (total && !seen.has(store) && o.guard) {
    seen.set(store, null);
    void snapshot({ guard: o.guard, store, host: doc.location.host, now })
      .then((r) => { seen.set(store, r); })
      .catch(() => {})
      .finally(() => decorateHighscore(o));
  }
  const snap = total ? (seen.get(store) ?? null) : null;
  const ostats = snap?.source === 'ostats';
  const since = snap ? new Date(snap.at).toLocaleString(locale, { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '';
  // Column header: how old the snapshot is, as OGLight writes it: "(Δ 15h)". OStats' data carries its
  // name and a link to ostats.eu, as its terms ask.
  const head = doc.querySelector('#ranks thead .score, #ranks tr:first-child > .score');
  head?.querySelector('.fut-hs-age')?.remove();
  if (head && snap) {
    const delta = `Δ ${Math.max(0, Math.floor((now - snap.at) / 3_600_000))}h`;
    const age = doc.createElement(ostats ? 'a' : 'span');
    age.className = 'fut-hs-age';
    age.textContent = ostats ? `(OStats · ${delta})` : `(${delta})`;
    age.title = t(ostats ? 'hs.ostatsAge' : 'hs.ptreAge', { time: since });
    if (ostats) {
      const link = age as HTMLAnchorElement;
      link.href = ostatsUrl(doc.location.host);
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
    }
    head.append(age);
  }

  for (const r of hs.rows) {
    r.row.querySelectorAll('.fut-hs-gap').forEach((n) => n.remove());
    r.row.classList.toggle('fut-hs-top', r.rank <= 3);
    const scoreCell = r.row.querySelector('td.score');
    // Points since the snapshot: score on the page now − score at the snapshot.
    const base = snap?.scores[String(r.playerId)];
    // Nothing under the score when the player has not moved: only who moved stands out.
    if (scoreCell && base !== undefined && r.score !== base) {
      const made = r.score - base;
      const g = doc.createElement('span');
      g.className = `fut-hs-gap ${made > 0 ? 'up' : 'down'}`;
      g.textContent = made > 0 ? `+${fmt(made)}` : `−${fmt(-made)}`;
      g.title = t(ostats ? 'hs.sinceOstats' : 'hs.sincePtre', { n: made.toLocaleString(locale), time: since });
      scoreCell.append(g);
    }
    // The flag sits at the outer edge of the name cell, right next to the game's "i" column, as
    // OGLight's pin. The "i" cell itself is never touched: the game lays it out (and fills it) on its own.
    // Pointing at the name shows the player's card (points and rank in every category), as OGLight.
    const nameEl = r.row.querySelector<HTMLElement>('.playername');
    if (nameEl && o.guard) attachPlayerCard({ doc, store, guard: o.guard, t, locale }, nameEl, r.playerId, r.name);
    const nameCell = r.row.querySelector('td.name');
    if (nameCell && !r.mine && !r.row.querySelector('.fut-mk-flag')) {
      nameCell.classList.add('fut-hs-fl');
      nameCell.append(flagButton({ doc, store, t }, r.playerId, r.name));
    }
  }
}

/** The game swaps the table on category and page changes without reloading: redraw each time. */
export function watchHighscore(o: HighscoreOptions): void {
  ensureMarksStyle(o.doc);
  if (!o.doc.getElementById('fut-hs-style')) {
    const style = o.doc.createElement('style');
    style.id = 'fut-hs-style';
    style.textContent = CSS;
    o.doc.head.append(style);
  }
  decorateHighscore(o);
  addTopButton(o);
  const box = o.doc.getElementById('stat_list_content') ?? o.doc.body;
  let queued = false;
  new MutationObserver((list) => {
    // Our own nodes do not count: only a table the game drew anew.
    if (queued || list.every((m) => [...m.addedNodes].every((n) => n instanceof Element && (/^fut-(hs|mk)/.test(n.getAttribute('class') ?? '') || !!n.closest('.fut-mk'))))) return;
    queued = true;
    setTimeout(() => {
      queued = false;
      decorateHighscore(o);
    }, 50);
  }).observe(box, { childList: true, subtree: true });
}

/** Button back to the top of the page, shown once the table has been scrolled. */
function addTopButton(o: HighscoreOptions): void {
  const { doc, t } = o;
  if (doc.getElementById('fut-hs-top')) return;
  const b = doc.createElement('button');
  b.id = 'fut-hs-top';
  b.type = 'button';
  b.title = t('hs.top');
  b.setAttribute('aria-label', t('hs.top'));
  b.append(icon(doc, 'chevron', 18));
  b.addEventListener('click', () => doc.defaultView?.scrollTo({ top: 0, behavior: 'smooth' }));
  doc.body.append(b);
  const sync = () => b.classList.toggle('on', (doc.defaultView?.scrollY ?? 0) > 400);
  doc.defaultView?.addEventListener('scroll', sync, { passive: true });
  sync();
}
