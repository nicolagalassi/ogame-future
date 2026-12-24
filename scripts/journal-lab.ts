/**
 * The journal window on made-up accounts, in an empty page of a real browser (scripts/bench.mjs journal). Never part
 * of Future. jsdom has no layout: what lies over what can only be measured here.
 */
import { translator, type Lang } from '../src/core/i18n';
import { MemoryStore, Store } from '../src/core/storage';
import { ARCHIVE_KEY, emptyArchive, type Archive, type Entry } from '../src/engines/orion';
import { JOURNAL_KEY, type Journal, type JournalEntry, type Period } from '../src/engines/expeditions';
import { JOURNAL_ID, openJournal, type Kind } from '../src/modules/messages/journal-view';
import { applyTheme, type ThemeId } from '../src/themes';

export interface Scene {
  lang: Lang;
  theme: ThemeId;
  kind: Kind;
  period: Period;
  /** How many anomalies; 0 leaves only the fuel spent on them, so the tab stays. */
  anomalies: number;
  /** An account with nothing in the journal. */
  empty?: boolean;
}

const NOW = new Date(2026, 11, 24, 20, 0, 0).getTime();
const MIN = 60_000;
const DAY = 86_400_000;
/** Something today, something yesterday, the rest over 40 days: no period is empty. */
const when = (i: number) => NOW - (i % 3 === 0 ? (i % 60) * 15 * MIN : i % 3 === 1 ? DAY + (i % 60) * 15 * MIN : ((i * 7) % 40) * DAY) - 5 * MIN;

function journal(): Journal {
  const out: Journal = {};
  const results = ['resource', 'ship', 'darkmatter', 'nothing', 'pirate', 'item', 'late'] as const;
  for (let i = 0; i < 240; i++) {
    const kind = (['expedition', 'expedition', 'raid', 'discovery'] as const)[i % 4]!;
    const won = kind !== 'discovery';
    out[String(i + 1)] = {
      kind, at: when(i), result: won ? results[i % results.length]! : i % 8 < 4 ? 'lifeform' : 'artefact', size: i % 3, depletion: 0,
      res: { metal: won ? 48_000_000 : 0, crystal: won ? 21_000_000 : 0, deuterium: won ? 9_000_000 : 0, darkMatter: 0, food: 0 },
      ships: kind === 'expedition' ? { 202: 900, 203: 400, 204: 1200, 205: 300, 206: 88, 207: 40, 215: 12 } : {}, lost: i % 5 ? {} : { 204: 120, 207: 9 },
      item: null, lfXp: 0, lifeform: 1 + (i % 4), artefacts: won ? 0 : 12, coords: `3:${100 + i}:8`,
    } as JournalEntry;
  }
  return out;
}

function archive(n: number): Archive {
  const a = emptyArchive();
  const names = ['Incontro alieno', 'Covo dei pirati', 'Missione Caos', 'Cimitero di navi abbandonate', 'Tempesta'];
  for (let i = 0; i < n; i++) {
    const at = when(i);
    const coords = `3:${200 + i}:7`;
    const done = i % 4 !== 3;
    const e: Entry = {
      id: `a${i}`, name: names[i % names.length]!, coords, level: 600 + i, stars: 1 + (i % 5), mode: i % 3 ? 'PvP' : 'PvE', kind: 'Battaglia', spawnedAt: at, wave: done ? 9 : 5, waves: 9,
      located: true, firstSeen: at, lastSeen: at, status: done ? 'collected' : 'running', endedAt: done ? at + MIN : 0,
      collections: done ? [{ at: at + MIN, wave: 9, waves: 9, cost: 5_400_000, lithium: 200_000, metal: 98_000_000 + i * 1e6, crystal: 41_000_000, deuterium: 11_000_000, other: [], ships: { 204: 1200, 206: 88, 207: 40 } }] : [],
    };
    a.entries[e.id] = e;
    a.battles[`b${i}`] = { at: at + MIN / 2, coords, entry: e.id, lost: { 204: 300, 205: 40, 206: 26, 207: 9, 215: 3 }, won: true, draw: false };
  }
  for (let i = 0; i < Math.max(n, 6); i++) a.fuel.push({ at: when(i) + 1000, coords: `3:${200 + i}:7`, deut: 2_200_000, mission: 1 });
  return a;
}

const sources = journal();

export function draw(s: Scene): void {
  applyTheme(document, s.theme);
  const store = new Store(new MemoryStore(), 'lab');
  if (!s.empty) store.set(JOURNAL_KEY, sources);
  if (!s.empty) store.set(ARCHIVE_KEY, archive(s.anomalies));
  store.set('exp.period', s.period);
  openJournal({ doc: document, store, now: NOW, locale: s.lang, t: translator(s.lang), kind: s.kind });
  const root = document.getElementById(JOURNAL_ID)!.shadowRoot!;
  // Where it is, not where it is going: the window's entrance has nothing to say here.
  root.querySelector('.backdrop')!.classList.add('again');
}

const root = () => document.getElementById(JOURNAL_ID)!.shadowRoot!;

/** Opens the expeditions' «In depth» page. */
export const deep = (): void => root().querySelector<HTMLElement>('.deep-open')!.click();

/** Scrolls whatever scrolls (the sheet, or the whole window when narrow) to a share of its way; says how far it could go. */
export function scroll(share: number): number {
  let way = 0;
  for (const e of root().querySelectorAll('.sheet, .panel, .backdrop')) {
    const room = e.scrollHeight - e.clientHeight;
    if (room > 1 && /auto|scroll/.test(getComputedStyle(e).overflowY)) {
      e.scrollTop = room * share;
      way = Math.max(way, room);
    }
  }
  return way;
}

/** What is wrong in the sheet as it stands: zones over each other, or the result not kept in sight beside its details. */
export function inspect(kind: Kind): string[] {
  const faults: string[] = [];
  const sheet = root().querySelector('.sheet')!;
  const zone = (c: string) => sheet.querySelector(`.${c}`)?.getBoundingClientRect();
  const [side, main, wide] = [zone('side'), zone('main'), zone('wide')];
  if (!side || !main) return [`${kind}: nothing drawn`];
  if (root().querySelector('.kinds [aria-pressed="true"]')?.getAttribute('data-key') !== `kind-${kind}`) faults.push(`${kind}: another tab is open`);
  if (kind === 'orion' && !wide) faults.push('orion: no anomalies zone');
  const zones: [string, DOMRect | undefined][] = [['side', side], ['main', main], ['wide', wide]];
  zones.forEach(([a, x], i) => zones.slice(i + 1).forEach(([b, y]) => {
    if (!x || !y) return;
    const w = Math.min(x.right, y.right) - Math.max(x.left, y.left);
    const h = Math.min(x.bottom, y.bottom) - Math.max(x.top, y.top);
    if (w > 0.5 && h > 0.5) faults.push(`${kind}: .${a} over .${b} «${Math.round(h)}px»`);
  }));
  // Side by side: at the top of the sheet as long as its row lasts, then leaving with it.
  if (main.left >= side.right - 1) {
    const top = sheet.getBoundingClientRect().top;
    const want = Math.max(main.top, Math.min(top, main.bottom - side.height));
    if (Math.abs(side.top - want) > 1.5) faults.push(`${kind}: the result is not where it stays in sight «${Math.round(side.top - want)}px»`);
  }
  return faults;
}
