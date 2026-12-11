/**
 * Inbox summaries: one clear line on top of each report (expedition, discovery, spy report,
 * transport, recycling, combat), the game's text folded under it like OGLight does.
 * Expedition reports also go into the expedition journal. Reads the page only: no network,
 * no game action (the game's own buttons, probe included, stay as they are).
 */
import { icon, type IconName } from '../../core/icons';
import { OUTCOME_ICON, SELF_EVIDENT } from './outcomes';
import { resIconSvg } from '../../core/res-icons';
import type { Store } from '../../core/storage';
import { formatUnits } from '../../core/format';
import { ARCHIVE_KEY, loadArchive, noteBattle, noteReward, type Archive } from '../../engines/orion';
import { readMessage, type ExpeditionMessage, type ParsedMessage, type Res, type SpyMessage } from '../../data/messages';
import { SHIPS_INFO_KEY, type ShipsInfo } from '../../data/fleet-dispatcher';
import { shipIcon, shipName } from '../../data/ship-icons';
import type { T } from '../../core/i18n';
import { dedupe, JOURNAL_KEY, record, recordCombat, recordDebris, recordHarvest, recordRaid, recordSuffered, setRaidShare, trim, unitsValue, msu, type Journal, type JournalEntry } from '../../engines/expeditions';
import { byReport, dropDeleted, rememberSpies, SPY_BOARD_KEY, SPY_DISMISSED_KEY, type InboxSlice, type SpyBoard, type SpyDismissed, type Universe } from '../../engines/raids';
import { MESSAGES_CSS } from './style';
import { mountSpyPanel, universeOf, type SpyContext } from './spy-table';
import { showFreshExpeditions } from './exp-fresh';
import { SERVER_DATA_KEY, type ServerData } from '../../data/server-data';
import { converterLink, SIM_KEY, simTool, type SimTool } from '../../engines/sim-links';
import { ASTRO_KEY, noteAstro, ptreAutoOn, ptreSendCounterSpies, teamKeyOf, type PtreAstro, type PtreDeps } from '../../data/ptre';
import { counterSpyPayload } from '../../engines/ptre-galaxy';


export const FOLD_KEY = 'msg.fold';

/**
 * Expedition reports with another tool around (OGame Tracker, OGLight, OGame Infinity, …), as
 * OGLight does: Future steps aside and only records. 'auto' = silent when another tool decorates
 * the reports; 'always' = our summary anyway; 'never' = always silent. The journal records in every case.
 */
export const EXP_STYLE_KEY = 'msg.expStyle';
export type ExpStyle = 'auto' | 'always' | 'never';
/** When another tool was last seen on the expedition reports (auto mode starts silent after it). */
export const FOREIGN_KEY = 'msg.foreignAt';
/** How long that sighting makes the next pages start silent; each page checks again. */
const FOREIGN_MS = 3 * 86_400_000;
/** On a page started silent: if no other tool shows up on the reports by then, ours come back. */
export const FOREIGN_CHECK_MS = 4_000;

const FOREIGN_NAME = /ogame-?tracker|ogt[-_]|ogk[-_]|ogi[-_]|ogl[-_]|oginfinity|ogame-?infinity/i;

/**
 * Does another tool decorate this report? Read from the page only: elements that are not ours with
 * the marks extensions leave (Vue's data-v-* attributes, a shadow root, a known tool prefix).
 */
export function foreignTool(msg: Element): boolean {
  for (const el of Array.from(msg.querySelectorAll('*'))) {
    // Ours (the report itself carries our fold / tint classes: only what is inside it counts).
    const ours = el.closest('[class*="fut-"]');
    if (ours && ours !== msg && msg.contains(ours)) continue;
    if (el.shadowRoot) return true;
    if (Array.from(el.attributes).some((a) => a.name.startsWith('data-v-'))) return true;
    const cls = typeof el.className === 'string' ? el.className : el.getAttribute('class') ?? '';
    if (FOREIGN_NAME.test(cls) || FOREIGN_NAME.test(el.id)) return true;
  }
  return false;
}

/**
 * The Espionage tab's page (or the alliance's shared reports', `shared`) as `dropDeleted` needs it: null outside the
 * tab, while it loads, or when the game sorts it by another column than the age (its default; a page is then not a
 * span of time).
 */
export function espionageSlice(doc: Document): InboxSlice | null {
  const tab = (id: string) => !!doc.querySelector(`[data-subtab-id="${id}"].active, [data-subtab-id="${id}"][aria-selected="true"]`);
  const shared = tab('11');
  if (!shared && !tab('20')) return null;
  if (doc.querySelector('#messagesTrashcanBtns button[disabled]')) return null;
  const holder = doc.querySelector('#messages .messagesHolder');
  if (!holder) return null;
  if (holder.querySelector(':scope > .noEntry')) return { ids: new Set(), min: 0, max: 0, oldestEnd: true, newestEnd: true, shared };
  if (!doc.querySelector('#filteredHeaderCell_reportAge.sortBy')) return null;
  // Ascending age = newest first, the game's default and the only order seen in game (2026-12-08): pages split
  // the list by time there. The other order is not known to do the same.
  if (!doc.querySelector('#messagesFiltersSortOrder.ascending')) return null;
  const current = Number(doc.querySelector('.messagePaginator .current')?.textContent);
  const total = Number(doc.querySelector('.messagePaginator .total')?.textContent);
  if (!(current >= 1 && total >= current)) return null;
  const ids = new Set<string>();
  let min = Infinity;
  let max = -Infinity;
  for (const m of Array.from(holder.querySelectorAll<HTMLElement>('.msg[data-msg-id]'))) {
    ids.add(m.getAttribute('data-msg-id')!);
    const at = Number(m.querySelector<HTMLElement>('.rawMessageData')?.dataset.rawTimestamp) * 1000;
    if (at > 0) [min, max] = [Math.min(min, at), Math.max(max, at)];
  }
  if (!ids.size || max < 0) return null;
  // A page before the last is full: the pages after it hold at most as many messages each.
  return { ids, min, max, newestEnd: current === 1, oldestEnd: current === total, olderSlots: (total - current) * ids.size, shared };
}

/**
 * A report the player shared themself: the copy in the shared tab repeats the one in the Espionage tab, and would bring
 * it back to the spy table after the player deleted it. The sharer's id is in the name's tooltip (its highscore link).
 */
export function sharedByMe(msg: Element, playerId: number): boolean {
  const who = msg.querySelector('.msgHead .delActions .player');
  if (!who) return false;
  const id = /searchRelId=(\d+)/.exec(who.getAttribute('data-tooltip-title') ?? '')?.[1];
  if (id) return Number(id) === playerId;
  const me = msg.ownerDocument.querySelector('meta[name="ogame-player-name"]')?.getAttribute('content');
  return !!me && who.textContent?.trim() === me;
}

/** A report an alliance member shared: the game writes "Condiviso da <player>" in its header. */
export function sharedBy(msg: Element): boolean {
  return !!msg.querySelector(':scope .msgHead .delActions .player, :scope .msgHead .delActions [data-playerid]');
}

/** Takes our summary, folding and tint off a report (the game's own markup stays). */
function quiet(msg: Element): void {
  msg.querySelectorAll(':scope .fut-msg, :scope .fut-msg-acts').forEach((n) => n.remove());
  msg.classList.remove('fut-msg-folded', 'fut-msgrar', 'fut-msgrar-0', 'fut-msgrar-1', 'fut-carded', 'fut-cr');
  msg.setAttribute('data-fut-quiet', '');
}

export interface MessagesOptions {
  doc: Document;
  store: Store;
  playerId: number;
  locale: string;
  t: T;
  now?: () => number;
  /** Called when new expeditions entered the journal. */
  onJournal?: (added: number) => void;
  /** The spy table's data (bases, research, server); none = no table. */
  spy?: SpyContext;
  /** The team's PTRE: counter-espionage read here goes to it, only with «Send while playing» on. */
  ptre?: PtreDeps;
}

/** Counter-espionage already sent to PTRE (message id → when), so a report read again goes once. */
export const PTRE_COUNTER_KEY = 'ptre.counterSent';
const PTRE_COUNTER_MAX = 500;
/** Sent and not answered yet (this page). */
const ptreCounterPending = new Set<string>();

/**
 * Counter-espionage reports just read, to the team's PTRE activity database, all in one call, as OGLight
 * sends them when the inbox's espionage tab is read. COMPLIANCE (AGENTS.md §1.9): only with the team key
 * and «Send while playing» on; who spied, from where and when, nothing else of the report.
 */
function sendCounterSpies(store: Store, ptre: PtreDeps, counters: SpyMessage[]): void {
  const teamKey = teamKeyOf(store);
  if (!teamKey || !ptreAutoOn(store)) return;
  const sent = store.get<Record<string, number>>(PTRE_COUNTER_KEY, {});
  const reports: Record<string, Record<string, unknown>> = {};
  for (const m of counters) {
    if (sent[m.id] || ptreCounterPending.has(m.id)) continue;
    const body = counterSpyPayload(m, teamKey);
    if (body) reports[m.id] = body;
  }
  const ids = Object.keys(reports);
  if (!ids.length) return;
  ids.forEach((id) => ptreCounterPending.add(id));
  void ptreSendCounterSpies(ptre, reports)
    .catch(() => false)
    .then((ok) => {
      ids.forEach((id) => ptreCounterPending.delete(id));
      if (!ok) return;
      const now = Date.now();
      const all = { ...store.get<Record<string, number>>(PTRE_COUNTER_KEY, {}), ...Object.fromEntries(ids.map((id) => [id, now])) };
      store.set(PTRE_COUNTER_KEY, Object.fromEntries(Object.entries(all).sort((a, b) => a[1] - b[1]).slice(-PTRE_COUNTER_MAX)));
    });
}

function h<K extends keyof HTMLElementTagNameMap>(doc: Document, tag: K, cls = '', text?: string): HTMLElementTagNameMap[K] {
  const node = doc.createElement(tag);
  if (cls) node.className = cls;
  if (text !== undefined) node.textContent = text;
  return node;
}

/** What a summary line needs besides the report. */
export interface SummaryContext {
  locale: string;
  t: T;
  ships: ShipsInfo;
  spy?: SpyContext;
  universe?: Universe;
  /** The simulator picked in the settings. */
  sim?: SimTool;
}

/**
 * The summary line's grammar, shared by every report kind:
 * [pill: outcome] [body: what it holds] [value: MSU, right-aligned] [actions].
 * The value sits in the same place on every report, so the eye reads it down the list.
 */
export function summaryLine(doc: Document, cls: string, o: Pick<SummaryContext, 'locale' | 't' | 'ships'>) {
  const { t, locale } = o;
  const fmt = (n: number) => formatUnits(n, locale);
  const exact = (n: number) => Math.round(n).toLocaleString(locale);
  const box = h(doc, 'div', `fut-msg ${cls}`);
  const pillCell = h(doc, 'div', 'fut-msg-pillcell');
  const body = h(doc, 'div', 'fut-msg-body');
  const value = h(doc, 'div', 'fut-msg-val');
  const acts = h(doc, 'div', 'fut-msg-acts');
  box.append(pillCell, body, value, acts);

  return {
    box,
    body,
    /** The outcome pill; `size` 0 huge, 1 big, 2 normal (brighter = bigger find). */
    /** The report's word in its colour; with `ico`, a drawn symbol (core/icons) in place of the dot. */
    pill(text: string, tone: string, title?: string, ico?: IconName) {
      const p = h(doc, 'span', `fut-pill fut-out-${tone}${ico ? ' fut-pill-ico' : ''}`, text);
      if (ico) p.prepend(icon(doc, ico, 14, 'fut-out-ico'));
      if (title) p.title = title;
      pillCell.append(p);
      return p;
    },
    /** Resources, each with its symbol (core/res-icons) in its colour; `sign` −1 for what was taken from you. */
    res(r: Partial<Res & { food: number; darkMatter: number }>, sign = 1, prefix = '', into: Element = body) {
      const keys = [['metal', 'm'], ['crystal', 'c'], ['deuterium', 'd'], ['food', 'f'], ['darkMatter', 'dm']] as const;
      let any = false;
      for (const [key, c] of keys) {
        const v = (r[key] ?? 0) * sign;
        if (!v) continue;
        any = true;
        const s = h(doc, 'span', `fut-r fut-r-${c}${v < 0 ? ' fut-neg' : ''}`, `${v < 0 ? '−' : prefix}${fmt(Math.abs(v))}`);
        // The symbol tells the resource apart by its shape, not only by its colour.
        s.insertAdjacentHTML('afterbegin', resIconSvg(key, 15));
        s.title = `${t(`msg.res.${key}`)}: ${exact(v)}`;
        s.dataset.l = t(`msg.res.${key}`);
        s.setAttribute('aria-label', s.title);
        into.append(s);
      }
      return any;
    },
    /** Ships with the game's picture: found (+), lost (−) or just counted. */
    ships(units: Record<number, number>, mode: 'found' | 'lost' | 'count') {
      for (const [id, n] of Object.entries(units).sort((a, b) => Number(a[0]) - Number(b[0]))) {
        if (!n) continue;
        const name = shipName(Number(id), o.ships, t);
        const s = h(doc, 'span', `fut-u${mode === 'lost' ? ' fut-neg' : ''}`, `${mode === 'found' ? '+' : mode === 'lost' ? '−' : ''}${n.toLocaleString(locale)}`);
        s.prepend(shipIcon(doc, Number(id), name, 'fut-msg-icon'));
        s.title = name;
        s.dataset.l = name;
        body.append(s);
      }
    },
    /** A short labelled fact ("Difesa 876M"); `tone` warn / neg / muted. */
    note(text: string, tone = '', title?: string, label?: string) {
      const s = h(doc, 'span', `fut-note${tone ? ` fut-${tone}` : ''}`, text);
      if (title) s.title = title;
      if (label) s.dataset.l = label;
      body.append(s);
      return s;
    },
    /** An amount that is not MSU (dark matter), in the value column with its own unit. */
    amount(n: number, unit: string, cls: string, title: string) {
      value.replaceChildren(h(doc, 'b', cls, `+${fmt(n)}`), h(doc, 'small', '', unit));
      value.title = `${exact(n)} ${title}`;
    },
    /** The value in MSU, or a dash when the report carries nothing. */
    value(msuValue: number | null, title = t('msg.msuHint')) {
      value.replaceChildren();
      if (!msuValue) {
        value.append(h(doc, 'span', 'fut-dash', '—'));
        return;
      }
      value.append(h(doc, 'b', msuValue < 0 ? 'fut-neg' : '', `${msuValue < 0 ? '−' : ''}${fmt(Math.abs(msuValue))}`), h(doc, 'small', '', 'MSU'));
      value.title = `${exact(msuValue)} MSU · ${title}`;
    },
    /** A small text button that opens an outside tool in a new tab (the player's click). */
    link(text: string, href: string, title: string) {
      acts.append(toolLink(doc, text, href, title));
    },
    /** The report's API key, copied with one click. */
    api(key: string) {
      acts.append(apiButton(doc, key, t));
    },
    acts,
    /** Depletion of the expedition spot, as three ticks, top right of the card: away from the game's buttons under the value. */
    depletion(n: number) {
      const meter = h(doc, 'span', 'fut-depl');
      meter.title = t('msg.depletion', { n });
      meter.setAttribute('role', 'img');
      meter.setAttribute('aria-label', meter.title);
      for (let i = 1; i <= 3; i++) meter.append(h(doc, 'i', i <= n ? 'on' : ''));
      box.append(meter);
    },
  };
}

/** A link to an outside tool, in a new tab. */
function toolLink(doc: Document, text: string, href: string, title: string): HTMLAnchorElement {
  const a = h(doc, 'a', 'fut-msg-link', text);
  a.href = href;
  a.target = '_blank';
  a.rel = 'noopener noreferrer';
  a.title = title;
  a.prepend(icon(doc, 'next', 11));
  return a;
}

/**
 * Future's API button: one click copies the report's key (for converters and simulators), and it says so
 * for a moment. Not the game's button (its tooltip with the key stays reachable from the game's own footer).
 */
export function apiButton(doc: Document, key: string, t: T): HTMLButtonElement {
  const b = h(doc, 'button', 'fut-msg-link fut-api');
  b.type = 'button';
  b.title = `${t('msg.apiHint')}\n${key}`;
  // Same width before and after: only the symbol and colour change; the words go to screen readers.
  const label = (sym: Parameters<typeof icon>[1]) => b.replaceChildren(icon(doc, sym, 11), 'API');
  label('copy');
  let timer = 0;
  b.addEventListener('click', (e) => {
    e.stopPropagation();
    const done = (ok: boolean) => {
      label(ok ? 'check' : 'warn');
      b.setAttribute('aria-label', t(ok ? 'msg.apiCopied' : 'msg.apiCopyFailed'));
      b.classList.toggle('fut-api-ok', ok);
      const w = doc.defaultView ?? globalThis;
      w.clearTimeout(timer);
      timer = w.setTimeout(() => {
        b.classList.remove('fut-api-ok');
        b.removeAttribute('aria-label');
        label('copy');
      }, 1600) as unknown as number;
    };
    const clip = doc.defaultView?.navigator?.clipboard;
    if (clip?.writeText) clip.writeText(key).then(() => done(true), () => done(false));
    else done(false);
  });
  return b;
}

/** The game's mission behind each cargo report, for its colour. */
const CARGO_MISSION = { transport: 3, deploy: 4, recycle: 8 } as const;
/** …and its symbol: a delivery, a station's flag, home, the recycling arrows. */
const CARGO_ICON = { transport: 'deliver', deploy: 'flag', return: 'home', recycle: 'recycle' } as const satisfies Record<string, IconName>;

/** Summary line for one report, or null when there is nothing worth showing. */
export function summaryFor(doc: Document, m: ParsedMessage, o: SummaryContext): HTMLElement | null {
  const { t, locale } = o;
  const fmt = (n: number) => formatUnits(n, locale);
  const line = summaryLine(doc, `fut-msg-${m.kind}`, o);

  switch (m.kind) {
    case 'expedition':
    case 'discovery': {
      const sizeName = m.size >= 0 ? t(`msg.size.${m.size}`) : '';
      // Short pill label where the full one would not fit; the full one is in the tooltip.
      const full = t(`msg.out.${m.result}`);
      const short = t(`msg.pill.${m.result}`);
      const name = short === `msg.pill.${m.result}` ? full : short;
      const label = m.kind === 'discovery' ? `${t('msg.discovery')} · ${name}` : name;
      // The pill only where the line does not already say it: resources, ships, dark matter, artefacts
      // and lifeform XP show themselves; delay, early return, nothing, item, trader, pirates… need the word.
      if (m.kind === 'discovery' || !SELF_EVIDENT.has(m.result)) {
        // A drawn symbol per outcome instead of the dot: aliens, pirates, an item… told apart by shape, not only by colour.
        const p = line.pill(label, m.result, [m.kind === 'discovery' ? t('msg.discovery') : '', full, sizeName].filter(Boolean).join(' · '), OUTCOME_ICON[m.result] ?? 'help');
        // What happened, in a few words, beside the outcome (the item's own name for an item).
        const sayKey = `msg.say.${m.result}`;
        const say = m.item ?? (t(sayKey) === sayKey ? '' : t(sayKey));
        if (say) p.append(h(doc, 'span', 'fut-say', say));
      }
      // Size as game rarity: normal = common (no tint), big = rare (blue), huge = epic (purple).
      if (sizeName) line.box.dataset.size = sizeName;
      if (m.size === 0 || m.size === 1) line.box.classList.add(`fut-rar-${m.size}`);
      line.res(m.res, 1, '+');
      line.ships(m.ships, 'found');
      line.ships(m.lost, 'lost');
      if (m.item && SELF_EVIDENT.has(m.result)) line.note(m.item, 'item');
      if (m.lfXp) line.note(t('msg.lfXp', { n: m.lfXp.toLocaleString(locale) }), 'lf');
      if (m.artefacts) line.note(t('msg.artefacts', { n: m.artefacts.toLocaleString(locale) }), 'art');
      const worth = msu(m.res) + msu(unitsValue(m.ships)) - msu(unitsValue(m.lost));
      // Dark matter has no MSU value: its amount takes the value column instead of a dash.
      if (!worth && m.res.darkMatter) line.amount(m.res.darkMatter, t('msg.dmUnit'), 'fut-dm', t('msg.res.darkMatter'));
      else line.value(worth);
      if (m.depletion > 0) line.depletion(m.depletion);
      return line.box;
    }
    case 'anomaly': {
      // Project Orion: what the anomaly paid out (the journal's Orion tab counts it).
      line.pill(t('msg.anomaly'), 'mission-14', m.coords ? `[${m.coords}]` : undefined, 'orbit');
      line.res(m.res, 1, '+');
      line.ships(m.ships, 'found');
      if (m.res.lithium) line.note(`${t('msg.lithium')} ${m.res.lithium.toLocaleString(locale)}`, 'muted');
      for (const text of m.other) line.note(text, 'item');
      if (m.lfXp) line.note(t('msg.lfXp', { n: m.lfXp.toLocaleString(locale) }), 'lf');
      line.value(msu(m.res) + msu(unitsValue(m.ships)));
      return line.box;
    }
    case 'spy': {
      if (m.counter) {
        // One line: who spied, from where (Nicola: compact).
        const who = h(doc, 'span', 'fut-say', `${m.sourceName || '?'} `);
        if (m.sourceCoords) {
          const [g, s] = m.sourceCoords.split(':');
          const a = h(doc, 'a', 'fut-coords', `[${m.sourceCoords}]`);
          a.href = `/game/index.php?page=ingame&component=galaxy&galaxy=${g}&system=${s}`;
          who.append(a);
        }
        line.pill(t('msg.spy.counterPill'), 'alien', undefined, 'eye').append(who);
        line.box.classList.add('fut-msg-one');
        return line.box;
      }
      // Spy reports: the spy table above the list already shows all of this, so no summary here.
      return null;
    }
    case 'transport':
    case 'deploy':
    case 'return':
    case 'recycle': {
      // The mission's own colour, as in the fleet movements (core/sheet GAME_MISSION_TONES); a return is grey.
      line.pill(t(`msg.${m.kind}`), m.kind === 'return' ? 'return' : `mission-${CARGO_MISSION[m.kind]}`, undefined, CARGO_ICON[m.kind]);
      if (m.from && m.to) {
        const place = (p: { name: string; coords: string; moon: boolean }) => {
          const s = h(doc, 'span', 'fut-place', p.name ? `${p.name} ` : '');
          if (p.moon) s.prepend(icon(doc, 'moon', 10, 'fut-msg-moon'));
          s.append(h(doc, 'span', 'fut-coords', `[${p.coords}]`));
          return s;
        };
        const route = h(doc, 'span', 'fut-route');
        const arrow = icon(doc, 'next', 12, 'fut-arrow');
        arrow.setAttribute('aria-label', '→');
        route.append(place(m.from), arrow, place(m.to));
        line.body.append(route);
      }
      const any = line.res(m.res);
      if (!any) line.note(t('msg.empty'), 'muted');
      const left = m.left ? m.left.metal + m.left.crystal + m.left.deuterium : 0;
      if (left > 0) line.note(t('msg.debrisLeft', { n: fmt(left) }), 'warn', `${Math.round(m.left!.metal).toLocaleString(locale)} / ${Math.round(m.left!.crystal).toLocaleString(locale)} / ${Math.round(m.left!.deuterium).toLocaleString(locale)}`);
      line.value(any ? msu(m.res) : null);
      return line.box;
    }
    case 'combat': {
      // Under the game's own report (it stays first, as OGLight leaves it): one row per thing, resource by
      // resource: what the player lost (the cost of the units), what was plundered, the debris field.
      const p = line.pill(t(`msg.combat.${m.winner}`), m.winner === 'won' ? 'resource' : m.winner === 'lost' ? 'late' : 'nothing', undefined, 'blade');
      const role = t(m.attacker ? 'msg.combat.asAttacker' : 'msg.combat.asDefender');
      p.append(h(doc, 'span', 'fut-say', m.foe ? t('msg.combat.against', { role, foe: m.foe }) : role));
      const unitList = (u: Record<number, number>) => Object.entries(u).map(([id, n]) => `${n.toLocaleString(locale)} ${shipName(Number(id), o.ships, t)}`).join(', ');
      // Debris carry no sign: they are only there to be collected, not gained yet.
      const row = (label: string, r: Res, sign: number, title = '', plus = sign > 0 ? '+' : '') => {
        const x = h(doc, 'div', 'fut-cr-row');
        const name = h(doc, 'span', 'fut-cr-name', label);
        if (title) name.title = title;
        x.append(name);
        if (line.res(r, sign, plus, x)) line.body.append(x);
      };
      const lostRes = unitsValue(m.lost);
      row(t('msg.combat.losses'), lostRes, -1, unitList(m.lost));
      const plundered = m.loot.metal + m.loot.crystal + m.loot.deuterium;
      if (plundered) row(t(plundered > 0 ? 'msg.combat.loot' : 'msg.combat.raided'), m.loot, 1);
      row(t('msg.combat.debris'), m.debris, 1, '', '');
      const foeLost = msu(unitsValue(m.foeLost));
      if (foeLost) line.body.append(h(doc, 'span', 'fut-cr-foe', `${t('msg.combat.foeLosses')} ${fmt(foeLost)} MSU`));
      const net = msu(m.loot) - msu(lostRes);
      line.value(net, t('msg.combat.netHint'));
      const val = line.box.querySelector('.fut-msg-val')!;
      if (!net) val.replaceChildren(h(doc, 'b', 'fut-zero', '0'), h(doc, 'small', '', 'MSU'));
      // With the debris collected (when they are the player's to take): the most the fight can be worth.
      const debrisMsu = msu(m.debris);
      if (debrisMsu) val.append(h(doc, 'small', 'fut-cr-with', t('msg.combat.withDebris', { v: `${net + debrisMsu < 0 ? '−' : ''}${fmt(Math.abs(net + debrisMsu))}` })));
      if (m.apiKey) {
        line.api(m.apiKey);
        line.link(t('msg.combat.converter'), converterLink(m.apiKey, o.spy?.lang || locale), t('msg.combat.converterHint'));
      }
      return line.box;
    }
  }
}

/**
 * «Your share: [100] %» on a raid's or harvest's card: what the player types is kept on the journal's entry
 * (engines/expeditions setRaidShare), and the journal counts only that part of the loot or the debris.
 */
function shareControl(doc: Document, store: Store, t: SummaryContext['t'], locale: string, id: string, whole: number, pct: number, now?: () => number): HTMLElement {
  const wrap = h(doc, 'label', 'fut-share');
  wrap.title = t('msg.shareHint');
  const input = h(doc, 'input');
  // Text, not number: the browser's spin arrows (and the game's input styles) left no room for «100».
  input.type = 'text';
  input.inputMode = 'numeric';
  input.maxLength = 3;
  input.className = 'fut-share-in';
  input.setAttribute('aria-label', t('msg.share'));
  input.value = String(pct);
  const part = h(doc, 'span', 'fut-share-v');
  const show = (p: number) => {
    part.textContent = p < 100 ? t('msg.sharePart', { v: formatUnits((whole * p) / 100, locale) }) : '';
    wrap.classList.toggle('on', p < 100);
  };
  let kept = pct;
  input.addEventListener('change', () => {
    // Only digits count; nothing typed (or only letters) leaves the share as it was.
    const digits = input.value.replace(/\D/g, '');
    const p = digits ? Math.min(100, Number(digits)) : kept;
    kept = p;
    input.value = String(p);
    store.set(JOURNAL_KEY, setRaidShare(store.get<Journal>(JOURNAL_KEY, {}), id, p, now?.() ?? Date.now()));
    show(p);
  });
  // The card's own clicks (open or fold the report) stay out of it.
  wrap.addEventListener('click', (e) => e.stopPropagation());
  wrap.append(h(doc, 'span', '', t('msg.share')), input, h(doc, 'span', '', '%'), part);
  show(pct);
  return wrap;
}

/** Where the summary goes: right under the report's header, in both of the game's views. */
function place(msg: Element, box: HTMLElement): void {
  // List view (13.x, "collapsible" reports): the body stays hidden until opened, so the
  // summary goes under the game's header row to be seen with the report closed.
  const header = msg.querySelector(':scope > .msgFilteredHeaderRow');
  if (header) return void header.after(box);
  // Card view: under the title and sender, above the game's text.
  const head = msg.querySelector(':scope .msgHead');
  if (head && !head.closest('.messageContentWrapper')) return void head.after(box);
  const actions = msg.querySelector('.msg_actions, message-footer');
  if (actions?.parentElement) actions.before(box);
  else (msg.querySelector('.msgContent') ?? msg).after(box);
}

/** Reads and summarises every report on the page not done yet. Returns new journal entries. */
/** The API key in the game's API button: its tooltip holds `<input value='sr-…'>`. */
export function apiKeyOf(button: Element): string | null {
  const tip = `${button.getAttribute('data-tooltip-title') ?? ''} ${button.getAttribute('title') ?? ''}`;
  return /value=['"]([^'"]+)['"]/.exec(tip)?.[1] ?? /\b([a-z]{2}-[a-z]{2}-\d+-[0-9a-f]{20,})\b/i.exec(tip)?.[1] ?? null;
}

/**
 * Once per page: a click on any of the game's API buttons (reports in the list or opened in detail,
 * spy or combat) copies the key at once, instead of opening the tooltip to select it.
 */
export function copyApiOnClick(doc: Document, t: (k: string, v?: Record<string, string | number>) => string): void {
  const root = doc.documentElement;
  if (root.dataset.futApi) return;
  root.dataset.futApi = '1';
  doc.addEventListener(
    'click',
    (e) => {
      const b = (e.target as Element | null)?.closest?.<HTMLElement>('.msgApiKeyBtn, .icon_apikey');
      const key = b ? apiKeyOf(b) : null;
      if (!b || !key) return;
      // Ours: the game's tooltip does not open for this click.
      e.preventDefault();
      e.stopPropagation();
      const done = (ok: boolean) => {
        b.setAttribute('aria-label', t(ok ? 'msg.apiCopied' : 'msg.apiCopyFailed'));
        b.classList.toggle('fut-api-copied', ok);
        (doc.defaultView ?? globalThis).setTimeout(() => b.classList.remove('fut-api-copied'), 1500);
      };
      const clip = doc.defaultView?.navigator?.clipboard;
      if (clip?.writeText) clip.writeText(key).then(() => done(true), () => done(false));
      else done(false);
    },
    true,
  );
}

/** A combat report opened in detail («Più dettagli»): the same API button and converter link as in the list. */
function decorateDetails(doc: Document, t: T, lang: string): void {
  for (const d of Array.from(doc.querySelectorAll<HTMLElement>('.detail_msg[data-msg-id]:not([data-fut-done])'))) {
    d.setAttribute('data-fut-done', '');
    const b = d.querySelector('.msgApiKeyBtn, .icon_apikey');
    const key = b ? apiKeyOf(b) : null;
    if (!key?.startsWith('cr-')) continue;
    const acts = h(doc, 'div', 'fut-msg-acts fut-detail-acts');
    acts.append(apiButton(doc, key, t), toolLink(doc, t('msg.combat.converter'), converterLink(key, lang), t('msg.combat.converterHint')));
    // One row of buttons, as in the list: after the game's own.
    const at = d.querySelector('.footerHolder message-footer-actions');
    if (at) at.after(acts);
    else d.prepend(acts);
  }
}

export function processMessages(o: MessagesOptions): number {
  copyApiOnClick(o.doc, o.t);
  decorateDetails(o.doc, o.t, o.spy?.lang || o.locale);
  const { doc, store, t, locale } = o;
  const ships = store.get<ShipsInfo>(SHIPS_INFO_KEY, {});
  const universe = universeOf(doc, store.get<ServerData | null>(SERVER_DATA_KEY, null));
  const fold = store.get<boolean>(FOLD_KEY, true);
  const sim = simTool(store.get<string>(SIM_KEY, 'osims'));
  const now = o.now?.() ?? Date.now();
  const style = store.get<ExpStyle>(EXP_STYLE_KEY, 'auto');
  // Another tool already decorates the expedition reports here: Future only records them.
  for (const msg of Array.from(doc.querySelectorAll('.msg[data-fut-kind="expedition"]:not([data-fut-quiet])'))) {
    if (style !== 'auto' || !foreignTool(msg)) continue;
    quiet(msg);
    store.set(FOREIGN_KEY, now);
  }
  const seen = store.get<number>(FOREIGN_KEY, 0);
  const silentNow = (msg: Element) => style === 'never' || (style === 'auto' && ((seen > 0 && now - seen < FOREIGN_MS) || foreignTool(msg)));
  // Communication › shared espionage reports: an alliance member's probes.
  const sharedTab = !!doc.querySelector('[data-subtab-id="11"].active, [data-subtab-id="11"][aria-selected="true"]');
  // Communication › shared reports (11 spy, 12 combat, 13 expeditions): an alliance member's, not the player's.
  const sharedAny = !!doc.querySelector(['11', '12', '13'].map((n) => `[data-subtab-id="${n}"].active, [data-subtab-id="${n}"][aria-selected="true"]`).join(', '));
  // The game's Trash keeps the tab active and its button disabled: the reports there were deleted, not for the spy table.
  const trash = !!doc.querySelector('#messagesTrashcanBtns button[disabled]');
  const expeditions: ExpeditionMessage[] = [];
  const spies: SpyMessage[] = [];
  const counters: SpyMessage[] = [];
  let journal: Journal | null = null;
  let added = 0;
  /** Shared reports found in the journal and taken out. */
  let dropped = 0;
  let archive: Archive | null = null;
  let archiveChanged = false;
  /** What entered the journal in this pass, for the "just read" panel. */
  const fresh: JournalEntry[] = [];
  /** Messages the game drew since the last pass. */
  let read = 0;
  for (const msg of Array.from(doc.querySelectorAll('.msg[data-msg-id]'))) {
    if (msg.hasAttribute('data-fut-done') || msg.closest('#fut-journal')) continue;
    msg.setAttribute('data-fut-done', '');
    read++;
    const parsed = readMessage(msg, o.playerId);
    if (!parsed) continue;
    if (parsed.kind === 'expedition') msg.setAttribute('data-fut-kind', 'expedition');
    const silent = parsed.kind === 'expedition' && silentNow(msg);
    if (silent) msg.setAttribute('data-fut-quiet', '');
    const box = silent ? null : summaryFor(doc, parsed, { locale, t, ships, spy: o.spy, universe, sim });
    if (box) {
      if (box.dataset.size) box.title = box.dataset.size;
      const cell = () => msg.querySelector<HTMLElement>(':scope > .msgFilteredHeaderRow .msgFilteredHeaderCell');
      // A combat: the game's report stays first and whole (Nicola, as OGLight), Future's detail under it.
      const combat = parsed.kind === 'combat';
      // The game's own text, folded under the card: its own button (the card holds other controls).
      const more = h(doc, 'button', 'fut-msg-link fut-msg-more', t('msg.gameText'));
      more.type = 'button';
      more.append(icon(doc, 'chevron', 11));
      const sync = () => {
        if (!cell()) more.setAttribute('aria-expanded', String(!msg.classList.contains('fut-msg-folded')));
      };
      more.addEventListener('click', (e) => {
        e.stopPropagation();
        // List view: open/close the report the way the game's own header row does.
        const c = cell();
        if (c) return void c.click();
        msg.classList.toggle('fut-msg-folded');
        sync();
      });
      if (!combat && parsed.kind !== 'spy') box.querySelector('.fut-msg-acts')!.append(more);
      // Loot tiles: each thing found with its symbol over its amount, the value on the right.
      box.classList.add('fut-msg-b');
      // The whole report drawn as one of Future's cards (CSS on the game's box; nothing of it removed).
      msg.classList.add(combat ? 'fut-cr' : 'fut-carded');
      const text = combat ? msg.querySelector(':scope > .msgContent') : null;
      if (text) text.after(box);
      else place(msg, box);
      // Card view: the actions join the game's footer row (favourite, share…), one row of buttons.
      // Only where the game put buttons there: an empty footer would hold ours on a row of their own.
      const footer = msg.querySelector(':scope > message-footer > message-footer-actions');
      const acts = box.querySelector('.fut-msg-acts');
      if (footer?.children.length && acts) footer.after(acts);
      // Big and huge finds tint the whole message, not only our line.
      const rar = box.className.match(/fut-rar-([01])/);
      if (rar) msg.classList.add('fut-msgrar', `fut-msgrar-${rar[1]}`);
      // The game's text is long and the same every time: folded for expeditions and recycling.
      if (fold && parsed.kind !== 'spy' && !combat) msg.classList.add('fut-msg-folded');
      sync();
    }
    // Reports an alliance member shared are not the player's: never in the journal, and taken out
    // if an older version put them there (they keep their message id).
    if (sharedAny || sharedBy(msg)) {
      journal ??= store.get<Journal>(JOURNAL_KEY, {});
      if (journal[parsed.id]) {
        const { [parsed.id]: _gone, ...rest } = journal;
        journal = rest;
        dropped++;
      }
      if (parsed.kind === 'spy' && !sharedByMe(msg, o.playerId)) spies.push(parsed);
      continue;
    }
    if (parsed.kind === 'expedition' || parsed.kind === 'discovery') expeditions.push(parsed);
    if (parsed.kind === 'spy') spies.push(parsed);
    // The player's own counter-espionage (not an alliance member's shared one): for PTRE's activity database.
    if (parsed.kind === 'spy' && parsed.counter) counters.push(parsed);
    // Pathfinders on an expedition harvest the debris at position 16: those resources count with
    // the expeditions (not as one more expedition), as OGLight does.
    if (parsed.kind === 'recycle' && parsed.coords?.replace(/[[\]]/g, '').split(':')[2] === '16') {
      journal ??= store.get<Journal>(JOURNAL_KEY, {});
      const r = recordDebris(journal, parsed.id, parsed.at, parsed.res, parsed.coords);
      journal = r.journal;
      added += r.added;
    }
    // Project Orion: a battle at an anomaly the archive knows, its ships lost (modules/orion, journal Orion tab).
    if (parsed.kind === 'combat') {
      archive ??= loadArchive(store.get<Archive | null>(ARCHIVE_KEY, null));
      const next = noteBattle(archive, { id: parsed.id, at: parsed.at, coords: parsed.coords ?? '', targetType: parsed.place?.type, targetId: parsed.place?.id, lost: parsed.lost, won: parsed.winner === 'won', draw: parsed.winner === 'draw' }, now);
      if (next) {
        archive = next;
        archiveChanged = true;
      }
    }
    // Project Orion: a reward paid out, read from its report whichever way it was claimed; kept by the message's
    // id, so any device that opens the inbox has it (engines/orion noteReward).
    if (parsed.kind === 'anomaly' && parsed.coords) {
      archive ??= loadArchive(store.get<Archive | null>(ARCHIVE_KEY, null));
      const { lithium, ...res } = parsed.res;
      const next = noteReward(archive, parsed.id, { at: parsed.at, coords: parsed.coords, ...res, lithium, ships: Object.fromEntries(Object.entries(parsed.ships).map(([k, n]) => [k, n])), other: parsed.other });
      if (next) {
        archive = next;
        archiveChanged = true;
      }
    }
    // The player's own attacks, the raids on them and the debris harvested elsewhere than at an expedition:
    // the journal's Raid tab (Nicola). Orion anomalies have their own tab; position 16 belongs to the expeditions.
    const pos = parsed.kind === 'combat' || parsed.kind === 'recycle' ? parsed.coords?.replace(/[[\]]/g, '').split(':')[2] : undefined;
    if (pos && pos !== '16' && ((parsed.kind === 'combat' && parsed.place?.type !== 'anomaly') || parsed.kind === 'recycle')) {
      journal ??= store.get<Journal>(JOURNAL_KEY, {});
      const r: { journal: Journal; added: number } =
        parsed.kind !== 'combat' ? recordHarvest(journal, parsed.id, parsed.at, parsed.res, parsed.coords)
        : parsed.attacker ? recordRaid(journal, parsed.id, parsed.at, parsed.loot, parsed.lost, parsed.coords)
        : recordSuffered(journal, parsed.id, parsed.at, parsed.loot, parsed.lost, parsed.coords);
      journal = r.journal;
      added += r.added;
      // A raid or harvest done with others (ACS): the player says their part, and only that counts.
      const e = journal[parsed.id];
      const whole = msu(parsed.kind === 'combat' ? parsed.loot : parsed.res);
      const at = box?.querySelector('.fut-msg-body');
      if (at && e?.kind === 'raid' && !e.suffered && whole > 0) at.append(shareControl(doc, store, t, locale, parsed.id, whole, e.share?.pct ?? 100, o.now));
    }
    // Pirates and aliens: the losses are in the combat report at position 16.
    if (parsed.kind === 'combat' && parsed.coords?.split(':')[2] === '16' && Object.keys(parsed.lost).length) {
      journal ??= store.get<Journal>(JOURNAL_KEY, {});
      const r = recordCombat(journal, parsed.id, parsed.at, parsed.lost, parsed.coords);
      journal = r.journal;
      added += r.added;
      if (r.added) fresh.push(journal[parsed.id]!);
    }
  }
  if (expeditions.length) {
    journal ??= store.get<Journal>(JOURNAL_KEY, {});
    // Reports recorded twice under different ids by older versions: once is enough.
    const clean = dedupe(journal);
    if (clean.removed) {
      journal = clean.journal;
      store.set(JOURNAL_KEY, journal);
    }
    const before = journal;
    const r = record(journal, expeditions);
    journal = r.journal;
    added += r.added;
    for (const e of expeditions) if (!before[e.id]) fresh.push(journal[e.id]!);
  }
  // Spy board: newest report per target, kept locally for the spy table (no network).
  // The reports the game no longer has (deleted) leave it: the page shows which ones are gone. Only right after the
  // game drew the page: an old one left open in another browser tab would drop reports read since elsewhere.
  const emptied = doc.querySelector('#messages .messagesHolder > .noEntry:not([data-fut-done])');
  emptied?.setAttribute('data-fut-done', '');
  const slice = read || emptied ? espionageSlice(doc) : null;
  if ((spies.length && !trash) || slice) {
    const board = store.get<SpyBoard>(SPY_BOARD_KEY, {});
    // Targets the player took off the table stay off until a newer report of them arrives.
    let changed = spies.length && !trash ? rememberSpies(board, spies, o.now?.() ?? Date.now(), sharedTab, store.get<SpyDismissed>(SPY_DISMISSED_KEY, {})) : 0;
    if (slice) changed += dropDeleted(board, slice);
    if (changed) store.set(SPY_BOARD_KEY, board);
  }
  // Astrophysics seen in a report (the player's or an alliance member's): the player sheet's planets.
  let astro = store.get<PtreAstro>(ASTRO_KEY, {});
  let astroChanged = false;
  for (const s of spies) {
    const next = !s.counter && s.astro ? noteAstro(astro, s.playerId, s.astro, s.at, true) : null;
    if (next) [astro, astroChanged] = [next, true];
  }
  if (astroChanged) store.set(ASTRO_KEY, astro);
  if (o.ptre && counters.length) sendCounterSpies(store, o.ptre, counters);
  if (o.spy) mountSpyPanel({ doc, store, t, locale, spy: o.spy, now: o.now });
  if (archive && archiveChanged) store.set(ARCHIVE_KEY, archive);
  if (journal && (added || dropped)) {
    store.set(JOURNAL_KEY, trim(journal, o.now?.() ?? Date.now()));
    o.onJournal?.(added);
  }
  if (fresh.length) showFreshExpeditions({ doc, store, t, locale }, fresh);
  return added;
}

/**
 * On the messages page: summaries for the reports shown now and for those loaded later.
 * Returns a redraw for after a change in the settings (simulator, folding, shared reports):
 * the journal does not count a report twice, so redrawing is safe.
 */
export function watchMessages(o: MessagesOptions): () => void {
  const { doc } = o;
  if (!doc.getElementById('fut-msg-style')) {
    const style = h(doc, 'style');
    style.id = 'fut-msg-style';
    style.textContent = MESSAGES_CSS;
    doc.head.append(style);
  }
  processMessages(o);
  // Started silent because another tool was seen lately: if none shows up on these reports, ours come back.
  setTimeout(() => {
    if (o.store.get<ExpStyle>(EXP_STYLE_KEY, 'auto') !== 'auto') return;
    const quietOnes = Array.from(doc.querySelectorAll('.msg[data-fut-quiet]'));
    if (!quietOnes.length || quietOnes.some((m) => foreignTool(m))) return;
    o.store.set(FOREIGN_KEY, 0);
    redraw();
  }, FOREIGN_CHECK_MS);
  // Tabs and pages are loaded by the game without a page change: watch for new reports.
  let queued = false;
  const observer = new MutationObserver(() => {
    if (queued) return;
    queued = true;
    setTimeout(() => {
      queued = false;
      processMessages(o);
    }, 50);
  });
  observer.observe(doc.body, { childList: true, subtree: true });
  // The game's own delete button on a report (list, card or opened report): it leaves the spy table at once.
  // Only off the board, not dismissed: restored from the Trash, the report comes back on the next read.
  doc.addEventListener('click', (e) => {
    const id = (e.target as Element | null)?.closest?.('.msgDeleteBtn[data-message-id]')?.getAttribute('data-message-id');
    if (!id || doc.querySelector('#messagesTrashcanBtns button[disabled]')) return;
    const board = byReport(o.store.get<SpyBoard>(SPY_BOARD_KEY, {}));
    if (!board[id]) return;
    delete board[id];
    o.store.set(SPY_BOARD_KEY, board);
  }, true);
  function redraw(): void {
    doc.querySelectorAll('.msg .fut-msg, .msg .fut-msg-acts').forEach((n) => n.remove());
    doc.querySelectorAll('.msg[data-fut-done]').forEach((m) => {
      m.removeAttribute('data-fut-done');
      m.removeAttribute('data-fut-quiet');
      m.classList.remove('fut-msg-folded', 'fut-msgrar', 'fut-msgrar-0', 'fut-msgrar-1', 'fut-carded', 'fut-cr');
    });
    doc.querySelectorAll('.fut-detail-acts').forEach((n) => n.remove());
    doc.querySelectorAll('.detail_msg[data-fut-done]').forEach((m) => m.removeAttribute('data-fut-done'));
    processMessages(o);
  }
  return redraw;
}
