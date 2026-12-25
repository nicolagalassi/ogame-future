/**
 * Galaxy view helpers, as in OGLight: a summary of the system on screen, a light mark on inactive
 * players and on the player's own planets, debris (metal + crystal + deuterium), a flag on players and a colour on planets
 * (Future's targets, no probe button: AGENTS.md §1.5.1) and a card with the player's points and ranks.
 *
 * COMPLIANCE: everything is read from the system the game drew itself. Calls: the public API card
 * (modules/player-card, reason 'user-view', cached an hour), asked when the player points at a name or
 * a rank badge; PTRE only with «Send while playing» on (sendToPtre). No game action, no game request.
 */
import { highscoreHref } from '../../core/game-links';
import { loadMarks, MARKS_KEY, renamePlayers, type Marks } from '../../engines/marks';
import { PLAYER_STATUS_KEY, recordStatuses, type SeenStatuses } from '../../engines/player-status';
import { POSITIONS_KEY, recordSystem, type Positions } from '../../engines/positions';
import { ensureMarksStyle, flagButton } from '../marks/picker';
import type { NetworkGuard } from '../../core/guard';
import type { Store } from '../../core/storage';
import { formatUnits, groupInt } from '../../core/format';
import { debrisTotal, readGalaxy, type Debris, type GalaxyRow, type GalaxySystem } from '../../data/galaxy';
import { PLAYER_SCORES_KEY, type PlayerScores } from '../../data/player-api';
import { GALAXY_CSS } from './style';
import { attachPlayerCard } from '../player-card';
import { ptreAutoOn, ptreSendGalaxy, teamKeyOf, type PtreDeps } from '../../data/ptre';
import { osyncGalaxyOn, osyncSendGalaxy, type OsyncDeps } from '../../data/ostats-sync';
import { GALAXY_IDS_KEY, galaxyPayloads, type GalaxyIds } from '../../engines/ptre-galaxy';
import { BIG_DEBRIS, BIG_DEBRIS_KEY } from '../marks/side';
import { el } from '../../core/dom';

/** Galaxy targets saved before 2026-11-06, moved into the planet marks (engines/marks). */
export const TARGETS_KEY = 'galaxy.targets';

export interface GalaxyOptions {
  doc: Document;
  store: Store;
  guard: NetworkGuard;
  ownPlanetIds: Set<number>;
  locale: string;
  t: (key: string, vars?: Record<string, string | number>) => string;
  /** After the game drew a system and Future read it (the side bar redraws). */
  onSystem?: () => void;
  /** A click on a player's name: the side bar opens on that player's planets. */
  onPlayer?: (id: number, name: string) => void;
  /** The team's PTRE: each system the game draws goes to it, only with «Send while playing» on. */
  ptre?: PtreDeps;
  /** The player's teams on OStats Sync: each system the game draws goes to them, once connected (data/ostats-sync). */
  ostats?: OsyncDeps;
}

/**
 * What Future last sent to PTRE from each table the game drew: its first row → the rows' contents. The game
 * may refill the same rows for the next system, so the contents decide, not the element: a new system's
 * rows go once; the same rows touched again (a tooltip, Future's own marks) go never. The coordinate
 * inputs alone never trigger a call, so a system's planets never leave under another system's coordinates.
 */
const ptreSent = new WeakMap<Element, string>();
/** The same for OStats Sync, which also takes statuses, alliances and debris. */
const ostatsSent = new WeakMap<Element, string>();

/** Position to mark in the next system drawn ("g:s:p"): the one the side bar or the URL asked for. */
let highlight = '';
export function highlightPosition(coords: string): void {
  highlight = coords;
}

/** Reads the system on screen again into Future's memory (set while the galaxy is open). */
export let rememberShown: (() => void) | null = null;

export const isGalaxyPage = (doc: Document): boolean => new URL(doc.location?.href ?? 'http://x/').searchParams.get('component') === 'galaxy';

const coordsOf = (s: GalaxySystem, r: GalaxyRow): string => `${s.galaxy}:${s.system}:${r.position}`;

/** Counts for the summary strip. */
export function systemSummary(s: GalaxySystem, ownPlanetIds: Set<number>) {
  const players = new Set<number | string>();
  const inactive = new Set<number | string>();
  const longInactive = new Set<number | string>();
  const vacation = new Set<number | string>();
  let moons = 0;
  let debris = 0;
  let fields = 0;
  for (const r of s.rows) {
    const who = r.playerId ?? r.playerName;
    if (r.moonId) moons++;
    if (r.debris) {
      fields++;
      debris += debrisTotal(r.debris);
    }
    if (!who || (r.planetId && ownPlanetIds.has(r.planetId))) continue;
    players.add(who);
    if (r.statuses.includes('vacation')) vacation.add(who);
    else if (r.statuses.includes('longinactive')) longInactive.add(who);
    if (!r.statuses.includes('vacation') && (r.statuses.includes('inactive') || r.statuses.includes('longinactive'))) inactive.add(who);
  }
  return { players: players.size, inactive: inactive.size, longInactive: longInactive.size, vacation: vacation.size, moons, debris, fields, deep: s.deepDebris ? debrisTotal(s.deepDebris) : 0 };
}

/** True for nodes Future added itself, so its own drawing does not wake the watcher again. */
// nodeType instead of instanceof: no reliance on the window's Element (it may be gone when a late mutation arrives).
const isOurs = (n: Node): boolean => n.nodeType === 1 && (/(^|\s)fut-/.test((n as Element).getAttribute('class') ?? '') || !!(n as Element).closest('.fut-mk, [class*="fut-g-"]'));

export function watchGalaxy(o: GalaxyOptions): void {
  const { doc } = o;
  // The game may replace #galaxyContent itself when it loads a system: watch the stable component around it.
  const component = doc.getElementById('galaxycomponent') ?? doc.getElementById('galaxyContent')?.parentElement;
  if (!component || !doc.defaultView) return;
  if (!doc.getElementById('fut-galaxy-css')) {
    const style = el(doc, 'style');
    style.id = 'fut-galaxy-css';
    style.textContent = GALAXY_CSS;
    doc.head.append(style);
  }
  ensureMarksStyle(doc);
  highlight = (() => {
    const q = new URL(doc.location.href).searchParams;
    return q.get('galaxy') && q.get('system') && q.get('position') ? `${q.get('galaxy')}:${q.get('system')}:${q.get('position')}` : '';
  })();
  let queued = false;
  let drawnAt = Date.now();
  const run = () => {
    queued = false;
    const content = doc.getElementById('galaxyContent');
    if (!content) return;
    remember(o, drawnAt);
    decorate(o, content);
    o.onSystem?.();
  };
  // A player flagged or opened after the table was drawn: what the table says of them is kept too, dated when it was drawn.
  rememberShown = () => remember(o, drawnAt);
  // Event-driven, not polling: the game redraws the table each time the player moves to another system.
  new doc.defaultView.MutationObserver((records) => {
    const theirs = records.some((r) => ![...r.addedNodes, ...r.removedNodes].every(isOurs));
    if (!theirs) return;
    // Cells filled again (or the whole table): a new reading. Anything else around them is not.
    if (records.some((r) => (r.target as Element).matches?.('.galaxyCell, .galaxyRow, #galaxyContent') || r.target === component)) drawnAt = Date.now();
    if (queued) return;
    queued = true;
    setTimeout(run, 30);
  }).observe(component, { childList: true, subtree: true });
  run();
}

/**
 * Silences the game's tooltip on a player's name (the card replaces it): the class the game looks for when
 * it binds its tooltips goes, and a tooltip it already bound is turned off, now and on every pointing (the
 * game may bind after Future's pass). Reads `_tippy`, the game's own handle on the element (as OGLight).
 */
function quietGameTooltip(nameEl: HTMLElement): void {
  nameEl.classList.remove('tooltipRel');
  const off = () => (nameEl as HTMLElement & { _tippy?: { disable?: () => void } })._tippy?.disable?.();
  off();
  if (!nameEl.dataset.futQuiet) {
    nameEl.dataset.futQuiet = '1';
    nameEl.addEventListener('mouseenter', off);
    nameEl.addEventListener('focus', off);
  }
}

/** The game tooltip's action links (write, buddy request, ignore…), copied: the rank line is the card's own. */
function gameActions(tip: Element | null): Node[] {
  return [...(tip?.querySelectorAll('.ListLinks > li') ?? [])].filter((li) => !li.classList.contains('rank') && li.querySelector('a')).map((li) => li.cloneNode(true));
}

/**
 * Keeps the system the game drew in Future's position memory, for the players and planets the
 * player marked or opened lately (engines/positions). Only when the game redrew it.
 */
function remember(o: GalaxyOptions, at: number): void {
  const s = readGalaxy(o.doc);
  if (!s) return;
  const marks = loadMarks(o.store.get<Partial<Marks> | null>(MARKS_KEY, null));
  const recent = new Set(marks.recent.map((r) => r.id));
  // An empty position is kept when the API (a card already read) still gives it to a followed player.
  const cards = o.store.get<Record<string, PlayerScores>>(PLAYER_SCORES_KEY, {});
  const listed = new Set<string>();
  for (const [pid, card] of Object.entries(cards)) {
    if (!marks.players[pid] && !recent.has(Number(pid))) continue;
    for (const p of card.planets ?? []) listed.add(p.coords);
  }
  const keep = (id: number, coords: string) => (id ? followed(id) : listed.has(coords));
  // A status is the player's, whatever the system: it needs no proof of where the row is.
  const followed = (id: number) => !!marks.players[String(id)] || recent.has(id);
  const statuses = recordStatuses(o.store.get<SeenStatuses>(PLAYER_STATUS_KEY, {}), s.rows, followed, at);
  if (statuses) o.store.set(PLAYER_STATUS_KEY, statuses);
  // Marked and recent players under the name the game shows now (the targets list kept the old one).
  const renamed = renamePlayers(marks, s.rows.map((r) => [r.playerId ?? 0, r.playerName] as const));
  if (renamed) o.store.set(MARKS_KEY, renamed);
  // Not sure which system these rows are: nothing is stored, nothing goes to the team.
  if (!s.proven) return;
  const rows = s.rows.filter((r) => !(r.planetId && o.ownPlanetIds.has(r.planetId))).map((r) => ({ ...r, debris: r.debris ? debrisTotal(r.debris) : 0 }));
  const next = recordSystem(o.store.get<Positions>(POSITIONS_KEY, {}), s.galaxy, s.system, rows, keep, at);
  if (next) o.store.set(POSITIONS_KEY, next);
  sendToPtre(o, s, marks, recent, cards);
  sendToOstats(o, s, at);
}

/**
 * The system the game just drew, to the player's teams on OStats Sync. COMPLIANCE (AGENTS.md §1.3, §1.9): once per
 * table the game draws, never the player's own planets, only once the player accepted it (osyncGalaxyOn); no timer and
 * no call to the game.
 * GRAY AREA: requires ToolDev approval before publishing — see AGENTS.md §3 (galaxy sent on its own to an outside service).
 */
function sendToOstats(o: GalaxyOptions, s: GalaxySystem, at: number): void {
  const first = s.rows[0]?.row;
  if (!o.ostats || !first || !osyncGalaxyOn(o.store)) return;
  const sig = JSON.stringify([s.galaxy, s.system, s.rows.map((r) => [r.position, r.playerId, r.planetId, r.moonId, r.activity, r.statuses, r.alliance, r.debris])]);
  if (ostatsSent.get(first) === sig) return;
  ostatsSent.set(first, sig);
  void osyncSendGalaxy(o.ostats, s, o.ownPlanetIds, at).catch(() => undefined);
}

/**
 * The system the game just drew, to the team's PTRE (engines/ptre-galaxy), as OGLight sends it on each
 * system loaded. COMPLIANCE (AGENTS.md §1.3, §1.9): once per table the game draws (Future's own redraws and
 * the observer's other wake-ups send nothing), only with the team key and «Send while playing» on.
 */
function sendToPtre(o: GalaxyOptions, s: GalaxySystem, marks: Marks, recent: Set<number>, cards: Record<string, PlayerScores>): void {
  const first = s.rows[0]?.row;
  const teamKey = teamKeyOf(o.store);
  if (!o.ptre || !first || !teamKey || !ptreAutoOn(o.store)) return;
  const sig = s.rows.map((r) => `${r.position}.${r.playerId ?? ''}.${r.planetId ?? ''}.${r.moonId ?? ''}.${r.activity.planet ?? ''}.${r.activity.moon ?? ''}`).join('|');
  if (ptreSent.get(first) === sig) return;
  ptreSent.set(first, sig);
  const homes = new Set(Object.values(cards).map((c) => (c.planets ?? []).reduce<{ id: number; coords: string } | null>((lo, p) => (p.id > 0 && (!lo || p.id < lo.id) ? p : lo), null)?.coords));
  const rows = s.rows.map((r) => ({ ...r, debris: r.debris ? debrisTotal(r.debris) : 0 }));
  const p = galaxyPayloads({ galaxy: s.galaxy, system: s.system, rows }, o.store.get<GalaxyIds>(GALAXY_IDS_KEY, {}), {
    teamKey,
    now: Date.now(),
    follow: (id) => !!marks.players[String(id)] || recent.has(id),
    home: (coords) => homes.has(coords),
    scores: (id) => {
      const c = cards[String(id)]?.scores;
      return c?.total ? { score: c.total.points, fleet: c.military?.points ?? -1 } : null;
    },
  });
  if (p.changed) o.store.set(GALAXY_IDS_KEY, p.ids);
  void ptreSendGalaxy(o.ptre, p).catch(() => undefined);
}

function decorate(o: GalaxyOptions, content: Element): void {
  const { doc, store, t, locale } = o;
  const s = readGalaxy(doc);
  if (!s) return;
  const redraw = () => {
    rememberShown?.();
    decorate(o, content);
  };
  // Debris from this size up is lit (the player's own threshold, set in the settings).
  const big = store.get<number>(BIG_DEBRIS_KEY, BIG_DEBRIS);
  hideDebrisTip(doc); // its figure is drawn again below
  /** The game's own recycle link in a field's tooltip (`sendShips(8, …)`), when it offers one. */
  const recycleLink = (box: ParentNode | null) => box?.querySelector<HTMLElement>('a[onclick*="sendShips(8"]') ?? null;
  /** The field's size as a number, in place of the game's icon (which stays there, unseen, for its tooltip). */
  const value = (d: Debris, cls = '', box: ParentNode | null = null) => {
    const total = debrisTotal(d);
    const recycle = recycleLink(box);
    const v = el(doc, 'span', `fut-g-dval${total >= big ? ' big' : ''}${cls}`, formatUnits(total, locale));
    v.title = total.toLocaleString(locale);
    // GRAY AREA: requires ToolDev approval before publishing — see AGENTS.md §3 (the tooltip's link is reached
    // without opening the tooltip; docs/OGLIGHT-RULES.md, 18). Not in the 1.19.5 toleration request.
    // A click on the figure is a click on the game's own «Ricicla» in the field's tooltip (OGLight 5.4.2,
    // updateDebris, calls sendShips with that link's figures): the game sends its recyclers, one click, one
    // send, in the galaxy view, where the game itself sends from (§1.5.1). Future sends nothing of its own.
    if (recycle) {
      const action = (recycle.textContent ?? '').replace(/\s+/g, ' ').trim();
      v.classList.add('go');
      v.setAttribute('role', 'button');
      v.tabIndex = 0;
      // The figure now covers the game's icon, so its tooltip (what the field holds) is Future's: same facts.
      v.removeAttribute('title');
      v.setAttribute('aria-label', `${total.toLocaleString(locale)} · ${t('galaxy.debrisClick', { action })}`);
      const recyclers = (box?.querySelector('.debris-recyclers')?.textContent ?? '').replace(/\s+/g, ' ').trim();
      const show = () => debrisTip(o, v, d, recyclers, t('galaxy.debrisClick', { action }));
      v.addEventListener('mouseenter', show);
      v.addEventListener('focus', show);
      v.addEventListener('mouseleave', () => hideDebrisTip(doc));
      v.addEventListener('blur', () => hideDebrisTip(doc));
      const go = (e: Event) => {
        e.preventDefault();
        e.stopPropagation();
        hideDebrisTip(doc);
        recycle.click();
      };
      v.addEventListener('click', go);
      v.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') go(e);
      });
    }
    return v;
  };
  const picker = { doc, store, t, onChange: redraw };

  for (const r of s.rows) {
    const coords = coordsOf(s, r);
    const own = r.planetId !== null && o.ownPlanetIds.has(r.planetId);
    const inactive = !r.statuses.includes('vacation') && (r.statuses.includes('inactive') || r.statuses.includes('longinactive'));
    r.row.classList.toggle('fut-g-own', own);
    r.row.classList.toggle('fut-g-inactive', inactive && !own);
    r.row.classList.toggle('fut-g-hl', coords === highlight);

    // Rank badge (hover: scores card) and the player's flag.
    const playerCell = r.row.querySelector('.cellPlayerName');
    // The name itself: one click opens the side bar on this player's planets. The game's own
    // tooltip on the name keeps working (nothing is prevented).
    const nameEl = playerCell?.querySelector<HTMLElement>('.playerName');
    if (nameEl && r.playerId && !own && o.onPlayer && !nameEl.dataset.futPlayer) {
      nameEl.dataset.futPlayer = String(r.playerId);
      nameEl.classList.add('fut-g-name');
      const id = r.playerId;
      nameEl.addEventListener('click', () => o.onPlayer?.(id, r.playerName));
    }
    // Pointing at the name shows the player's card (points and rank in every category) in place of the
    // game's tooltip, as OGLight does; the tooltip's own actions (write, buddy request…) move into the card.
    if (nameEl && r.playerId && !own) {
      quietGameTooltip(nameEl);
      const tip = nameEl.querySelector('.htmlTooltip');
      attachPlayerCard(o, nameEl, r.playerId, r.playerName, () => gameActions(tip));
    }
    if (playerCell && r.playerId && r.rank && !playerCell.querySelector('.fut-g-rank')) {
      const id = r.playerId;
      // The rank opens the highscore on the player's page (a plain link: the player's click, one navigation);
      // pointing at it still shows the card with the points.
      const badge = el(doc, 'a', 'fut-g-rank', `#${r.rank.toLocaleString(locale)}`);
      badge.href = highscoreHref(id, r.rank);
      badge.setAttribute('aria-label', `${t('galaxy.rankTitle', { name: r.playerName })} · ${t('galaxy.rankOpen')}`);
      attachPlayerCard(o, badge, id, r.playerName);
      playerCell.querySelector('.playerName')?.after(badge);
      if (!own) badge.after(flagButton(picker, id, r.playerName));
    }

    // Debris: the value alone, lit from the threshold up.
    const debrisCell = r.row.querySelector('.cellDebris');
    debrisCell?.querySelector('.fut-g-dval')?.remove();
    if (debrisCell && r.debris) debrisCell.append(value(r.debris, '', debrisCell));
  }
  // Deep space (position 16): the same, next to the game's own slot.
  const deep = doc.getElementById('expeditionDebrisSlotDebrisContainer');
  deep?.querySelector('.fut-g-dval')?.remove();
  if (deep && s.deepDebris) deep.append(value(s.deepDebris, ' deep', recycleLink(deep) ? deep : doc.getElementById('debris16')));

  renderBar(o, content, s);
}

const DEBRIS_TIP = 'fut-g-dtip';

export function hideDebrisTip(doc: Document): void {
  doc.getElementById(DEBRIS_TIP)?.remove();
}

/**
 * What a debris field holds (metal, crystal, deuterium and the recyclers the game says it takes), beside
 * its figure: the game's tooltip in Future's look, since the clickable figure sits over the game's icon.
 */
function debrisTip(o: GalaxyOptions, anchor: HTMLElement, d: Debris, recyclers: string, hint: string): void {
  const { doc, t, locale } = o;
  hideDebrisTip(doc);
  const tip = el(doc, 'div');
  tip.id = DEBRIS_TIP;
  tip.setAttribute('role', 'tooltip');
  const list = el(doc, 'dl');
  for (const key of ['metal', 'crystal', 'deuterium'] as const) {
    const row = el(doc, 'div', key);
    row.append(el(doc, 'dt', '', t(`res.${key}`)), el(doc, 'dd', '', groupInt(d[key], locale)));
    list.append(row);
  }
  tip.append(list);
  if (recyclers) tip.append(el(doc, 'p', 'need', recyclers));
  tip.append(el(doc, 'p', 'hint', hint));
  doc.body.append(tip);
  // Under the figure, inside the window; above it when only there it fits (never over the figure).
  const box = anchor.getBoundingClientRect();
  const vw = doc.defaultView?.innerWidth ?? 1200;
  const vh = doc.defaultView?.innerHeight ?? 800;
  const left = Math.max(8, Math.min(box.left + box.width / 2 - tip.offsetWidth / 2, vw - tip.offsetWidth - 8));
  const below = box.bottom + 6;
  const above = box.top - 6 - tip.offsetHeight;
  const top = below + tip.offsetHeight > vh - 8 && above >= 8 ? above : below;
  tip.style.left = `${left}px`;
  tip.style.top = `${top}px`;
}

function renderBar(o: GalaxyOptions, content: Element, s: GalaxySystem): void {
  const { doc, t, locale } = o;
  const BIG = o.store.get<number>(BIG_DEBRIS_KEY, BIG_DEBRIS);
  const sum = systemSummary(s, o.ownPlanetIds);
  const bar = el(doc, 'div', 'fut-g-bar');
  bar.id = 'fut-galaxy-bar';
  const part = (cls: string, text: string) => bar.append(el(doc, 'span', cls, text));
  part('', t('galaxy.players', { count: sum.players }));
  part('fut-g-inact', t('galaxy.inactive', { count: sum.inactive }) + (sum.longInactive ? ` (${t('galaxy.longInactive', { count: sum.longInactive })})` : ''));
  part('fut-g-vac', t('galaxy.vacation', { count: sum.vacation }));
  part('fut-g-muted', t('galaxy.moons', { count: sum.moons }));
  part(sum.debris >= BIG ? 'fut-g-deb' : 'fut-g-muted', sum.fields ? t('galaxy.debris', { msu: formatUnits(sum.debris, locale), count: sum.fields }) : t('galaxy.noDebris'));
  if (sum.deep) part(sum.deep >= BIG ? 'fut-g-deb' : 'fut-g-muted', t('galaxy.deep', { msu: formatUnits(sum.deep, locale) }));
  doc.getElementById(bar.id)?.remove();
  content.before(bar);
}

