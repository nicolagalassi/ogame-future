import { onPageChange } from '../../core/page-watch';
import { display, GAME_MISSION_TONES, tint, WINDOW_TOKENS, round } from '../../core/sheet';
/**
 * Manual reminders on the page.
 *
 * COMPLIANCE (AGENTS.md §1.4, §1.2): the player sets each reminder by hand on one specific event
 * (a bell on a queue item or on a fleet of the game's event list). When it is due, Future shows a
 * message on the page; only if the player turned it on in the settings (off by default, Nicola's
 * choice pending a ToolDev confirmation of the "external channel"), the same message also goes to the
 * browser's own notification on the computer. No sound, no e-mail or webhook, no game action, no
 * network call. The one timer below only waits to draw that message; it never talks to the server.
 */
import { icon } from '../../core/icons';
import type { Store } from '../../core/storage';
import { dueReminders, hasReminder, markFired, nextReminder, REMIND_DESKTOP_KEY, REMINDERS_KEY, toggleReminder, type Reminder } from '../../engines/reminders';

type T = (key: string, vars?: Record<string, string | number>) => string;

export interface RemindersOptions {
  doc: Document;
  store: Store;
  t: T;
  locale: string;
  /** Server clock minus local clock, in ms (from the page's ogame-timestamp). */
  offset: number;
}

const HOST_ID = 'fut-reminders';
let timer: ReturnType<typeof setTimeout> | null = null;
let current: RemindersOptions | null = null;

/** Server time minus local time, from the timestamp the game writes into every page. */
export function clockOffset(doc: Document, localNow: number): number {
  const ts = Number(doc.querySelector('meta[name="ogame-timestamp"]')?.getAttribute('content'));
  return ts ? ts * 1000 - localNow : 0;
}

const serverNow = (o: RemindersOptions) => Date.now() + o.offset;

function toastHost(doc: Document): ShadowRoot {
  const existing = doc.getElementById(HOST_ID)?.shadowRoot;
  if (existing) return existing;
  const host = doc.createElement('div');
  host.id = HOST_ID;
  const root = host.attachShadow({ mode: 'open' });
  const style = doc.createElement('style');
  style.textContent = `
:host { ${WINDOW_TOKENS} }
.panel { position: fixed; right: 16px; bottom: 16px; z-index: 1000002; box-sizing: border-box; width: min(350px, calc(100vw - 32px)); max-height: 60vh; display: flex; flex-direction: column;
  border: 1px solid var(--line-strong); border-radius: ${round(6)}; overflow: hidden; background: var(--bg); color: var(--text); font: 13px/1.35 var(--body); box-shadow: 0 10px 30px ${tint('shade', 60)};
  transition: opacity 180ms var(--ease-out), transform 180ms var(--ease-out); }
@starting-style { .panel { opacity: 0; transform: translateY(8px); } }
.head { display: flex; align-items: center; gap: 8px; padding: 4px 4px 4px 12px; background: var(--band); font: ${display('14px')}; }
.head svg { color: var(--accent); }
.head button { margin-left: auto; min-height: 28px; padding: 0 12px; border: 1px solid var(--line-strong); border-radius: ${round(4)}; background: var(--surface); color: var(--text); font: ${display('12px')}; cursor: pointer; }
.head button:hover, .head button:focus-visible { border-color: var(--accent); }
.head button:focus-visible { outline: 2px solid var(--accent); outline-offset: 1px; }
.head button:active { transform: scale(.97); }
.list { overflow-y: auto; }
.toast { display: grid; grid-template-columns: 8px 1fr auto; gap: 8px; align-items: baseline; margin-top: 2px; padding: 7px 12px; background: var(--surface); }
.toast i { width: 8px; height: 8px; border-radius: 50%; background: var(--tone, var(--accent)); }
.toast b { font-weight: 600; overflow-wrap: anywhere; }
.toast span { color: var(--text-2); font-size: 12px; font-variant-numeric: tabular-nums; }
@media (prefers-reduced-motion: reduce) { .panel { transition: none; } }`;
  root.append(style);
  doc.body.append(host);
  return root;
}

/** Everything due goes in one panel, a line each, closed by one button: nine expeditions are nine lines, not nine boxes. */
function show(o: RemindersOptions, r: Reminder, late: boolean): void {
  const { doc, t, locale } = o;
  const root = toastHost(doc);
  let list = root.querySelector('.list');
  if (!list) {
    const panel = doc.createElement('section');
    panel.className = 'panel';
    const head = doc.createElement('div');
    head.className = 'head';
    const ok = doc.createElement('button');
    ok.type = 'button';
    ok.textContent = t('remind.ok');
    ok.addEventListener('click', () => panel.remove());
    head.append(icon(doc, 'bell', 14), t('settings.remindGroup'), ok);
    list = doc.createElement('div');
    list.className = 'list';
    list.setAttribute('role', 'alert');
    panel.append(head, list);
    root.append(panel);
  }
  const line = doc.createElement('div');
  line.className = 'toast';
  const dot = doc.createElement('i');
  const tone = r.mission && GAME_MISSION_TONES[r.mission];
  if (tone) dot.style.setProperty('--tone', tone);
  const title = doc.createElement('b');
  title.textContent = r.label;
  const when = doc.createElement('span');
  const time = new Date(r.at - o.offset).toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' });
  when.textContent = t(late ? 'remind.late' : 'remind.now', { time });
  line.append(dot, title, when);
  list.append(line);
  desktop(o, r.label, when.textContent ?? '', r.id);
}

/** The same message as a browser notification, when the player turned it on and the browser allows it. */
function desktop(o: RemindersOptions, title: string, body: string, tag: string): void {
  const view = o.doc.defaultView as (Window & { Notification?: typeof Notification }) | null;
  const N = view?.Notification;
  if (!N || N.permission !== 'granted' || !o.store.get<boolean>(REMIND_DESKTOP_KEY, false)) return;
  try {
    const n = new N(title, { body, tag });
    n.onclick = () => {
      view.focus();
      n.close();
    };
  } catch {
    // Some browsers only allow notifications from a service worker: the page message is still there.
  }
}

/** Shows what is due, then waits for the next one. Call again after the list changes. */
export function startReminders(o: RemindersOptions, late = true): void {
  current = o;
  if (timer) clearTimeout(timer);
  timer = null;
  const list = o.store.get<Reminder[]>(REMINDERS_KEY, []);
  const now = serverNow(o);
  const due = dueReminders(list, now);
  for (const r of due) show(o, r, late && now - r.at > 60_000);
  if (due.length) o.store.set(REMINDERS_KEY, markFired(list, due.map((r) => r.id), now));
  const next = nextReminder(o.store.get<Reminder[]>(REMINDERS_KEY, []), now);
  // Display-only timer (see the header). Capped so a far reminder is re-checked, never polled.
  if (next) timer = setTimeout(() => startReminders(o, false), Math.min(next.at - now + 500, 2 ** 31 - 1));
}

/** Toggles a reminder from a user click and re-arms the page timer. */
export function toggleFromClick(store: Store, r: Reminder): boolean {
  const list = toggleReminder(store.get<Reminder[]>(REMINDERS_KEY, []), r);
  store.set(REMINDERS_KEY, list);
  if (current) startReminders(current, false);
  return hasReminder(list, r.id);
}

/** A bell button bound to one event. */
export function bellButton(doc: Document, store: Store, t: T, r: Reminder, cls = 'fut-bell'): HTMLButtonElement {
  const b = doc.createElement('button');
  b.type = 'button';
  b.className = cls;
  b.append(icon(doc, 'bell', 12));
  const paint = (on: boolean) => {
    b.classList.toggle('on', on);
    b.setAttribute('aria-pressed', String(on));
    b.title = t(on ? 'remind.remove' : 'remind.add');
    b.setAttribute('aria-label', `${b.title}: ${r.label}`);
  };
  paint(hasReminder(store.get<Reminder[]>(REMINDERS_KEY, []), r.id));
  b.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    paint(toggleFromClick(store, r));
  });
  return b;
}

/**
 * Bells on the fleets of the game's event list (#eventContent, loaded by the game on demand).
 * Reads the row attributes the game writes (data-arrival-time in seconds, server clock).
 */
export function decorateEventList(o: RemindersOptions): void {
  const { doc, store, t } = o;
  const list = doc.getElementById('eventContent');
  if (!list) return;
  for (const row of list.querySelectorAll<HTMLElement>('tr.eventFleet, tr.allianceAttack')) {
    if (row.querySelector('.fut-bell')) continue;
    const arrival = Number(row.dataset.arrivalTime);
    const cell = row.querySelector('td.arrivalTime');
    if (!arrival || !cell) continue;
    const img = row.querySelector('td.missionFleet img');
    // «Own fleet | Attack (R)»: the game's own word, in the attribute its version uses.
    const mission = (img?.getAttribute('data-tooltip-title') ?? img?.getAttribute('title') ?? '').replace(/^.*\|/, '').replace(/\([^)]*\)\s*$/, '').trim();
    const back = row.dataset.returnFlight === 'true';
    const at = (sel: string) => row.querySelector(sel)?.textContent?.trim() ?? '';
    // Where it lands: a return comes back to the planet or moon it left.
    const place = (back && at('td.coordsOrigin')) || at('td.destCoords');
    const label = [mission, back && t('remind.return'), place].filter(Boolean).join(' ');
    cell.append(bellButton(doc, store, t, { id: `f:${row.id || `${arrival}:${place}`}`, label, at: arrival * 1000, mission: Number(row.dataset.missionType) || undefined }));
  }
}

const EVENT_CSS = `
/* Window tokens (core/sheet.ts) on the bells only, never on the game's event list itself: the game's own
   (mobile) styles may use variables of the same names, and turned red (Nicola, 2026-11-26). */
#eventContent .fut-bell { ${WINDOW_TOKENS} }
/* Quiet until it is set: a list shows one per row. */
#eventContent .fut-bell { display: inline-flex; align-items: center; justify-content: center; width: 20px; height: 18px; margin-left: 2px; padding: 0;
  border: 0; border-radius: ${round(4)}; background: none; color: var(--muted); cursor: pointer; vertical-align: middle; }
#eventContent .fut-bell:hover { background: var(--accent-soft); color: var(--text); }
#eventContent .fut-bell:focus-visible { outline: 2px solid var(--accent); }
#eventContent .fut-bell.on { color: var(--accent); }
#eventContent .fut-bell.on svg { fill: currentColor; }`;

export function watchEventList(o: RemindersOptions): void {
  if (!o.doc.getElementById('fut-bell-style')) {
    const style = o.doc.createElement('style');
    style.id = 'fut-bell-style';
    style.textContent = EVENT_CSS;
    o.doc.head.append(style);
  }
  decorateEventList(o);
  // The game loads and refreshes the event list without a page change.
  onPageChange(o.doc, 50, () => decorateEventList(o));
}
