/**
 * Future's own errors, kept on this device so the player sees them (Settings › Data › Diagnostics) and can paste
 * them into a bug report. Before this a broken part only wrote to the browser console, which no player opens.
 *
 * COMPLIANCE (AGENTS.md §1.9): nothing is sent anywhere; the list leaves the browser only when the player presses
 * «Copy», and a report may end up public. So no page address is kept: every address in a message or a stack is cut
 * to its file name (a query can hold a token or a planet id), and the page is only the game's component.
 * Not in the backup either (core/backup): it describes this device, not the account.
 */
import type { Store } from './storage';

/** In the store shared by every universe of this browser (`future:errors`). */
export const ERRORS_KEY = 'errors';
export const ERRORS_MAX = 20;
/** The same error again within this time only counts in memory: a broken observer cannot hammer the storage. */
const WRITE_GAP = 10_000;

export interface LoggedError {
  /** Last time seen. */
  at: number;
  /** Future's part (the name given to `safely`, or 'page' for an error thrown later in Future's code). */
  where: string;
  message: string;
  /** The first lines of the stack. */
  stack: string;
  /** The game's component (`overview`, `fleetdispatch`…) and Future's version when it happened. */
  page: string;
  version: string;
  count: number;
}

// Module state with names of their own: the bundle shares one scope, and a common name (`list`, `store`) would make
// the bundler rename hundreds of other variables, which costs bytes under the size ceiling (CONSTRAINTS.md).
let errList: LoggedError[] = [];
let errStore: Store | null = null;
let errContext = { page: '', version: '' };
let errWritten = 0;

/** Every address cut to its file name: `https://x/game/index.php?page=ingame&cp=1` → `index.php`, `chrome-extension://a/future.js:12:3` → `future.js:12:3`. */
export function cutAddresses(text: string): string {
  return text.replace(/[a-z][\w+.-]*:\/\/[^\s)'"]+/g, (url) => {
    const m = /([^/?#]*)(?:[?#].*?)?(:\d+:\d+)?$/.exec(url);
    return `${m?.[1] ?? ''}${m?.[2] ?? ''}`;
  });
}

function errSave(now: number, force: boolean): void {
  if (!errStore || (!force && now - errWritten < WRITE_GAP)) return;
  errWritten = now;
  errStore.set(ERRORS_KEY, errList);
}

/**
 * Logs an error of Future's part `where`: to the console as before, and to the device's list. Never throws: it runs
 * inside `safely`'s catch, and an error here would stop every part mounted after the broken one.
 */
export function recordError(where: string, error: unknown, now = Date.now()): void {
  console.warn('[Future]', where, error);
  try {
    const message = cutAddresses(error instanceof Error ? `${error.name}: ${error.message}` : String(error));
    const same = errList.find((e) => e.where === where && e.message === message);
    if (same) {
      same.count++;
      same.at = now;
      errSave(now, false);
      return;
    }
    const frames = error instanceof Error && error.stack ? cutAddresses(error.stack).split('\n').map((l) => l.trim()) : [];
    // Chrome starts the stack with the message, already on a line of its own; Firefox does not.
    if (frames[0] === message) frames.shift();
    const stack = frames.slice(0, 5).join('\n');
    errList = [...errList, { at: now, where, message, stack, page: errContext.page, version: errContext.version, count: 1 }].slice(-ERRORS_MAX);
    errSave(now, true);
  } catch (failed) {
    console.warn('[Future] the error log failed', failed);
  }
}

/** Once the storage is open: the errors kept before join the ones of this page load, and new ones are written. */
export function attachErrors(shared: Store, ctx: { page: string; version: string }, now = Date.now()): void {
  errContext = ctx;
  const fresh = errList.length;
  for (const e of errList) {
    e.page ||= ctx.page;
    e.version ||= ctx.version;
  }
  const kept = shared.get<LoggedError[]>(ERRORS_KEY, []);
  errStore = shared;
  errList = [...(Array.isArray(kept) ? kept : []), ...errList].slice(-ERRORS_MAX);
  if (fresh) errSave(now, true);
}

/** Future's version on this page, as the storage gave it (Settings shows it where a bug report looks for it). */
export function loggedVersion(): string {
  return errContext.version;
}

/** The errors kept, newest last. */
export function loggedErrors(): readonly LoggedError[] {
  return errList;
}

export function clearErrors(): void {
  errList = [];
  errStore?.set(ERRORS_KEY, []);
}

/** The text shown in Settings and put on the clipboard by «Copy»: Future's version, the browser, every error newest first. */
export function errorsReport(userAgent: string, locale: string): string {
  const lines = [`Future ${errContext.version || '?'} · ${userAgent}`];
  for (const e of [...errList].reverse()) {
    lines.push('', `${new Date(e.at).toLocaleString(locale)} · ${e.where} · ${e.page || '?'} · ${e.version || '?'}${e.count > 1 ? ` · ×${e.count}` : ''}`, e.message);
    if (e.stack) lines.push(e.stack);
  }
  return lines.join('\n');
}

/**
 * The file Future runs from, read from the first frame of a stack (V8: `at x (url:1:2)`, Firefox: `x@url:1:2`).
 * Only a real address or a `.js` name: a script run through eval shows `<anonymous>`, which would match any stack.
 */
export function scriptFile(stack: string | undefined): string | null {
  for (const line of (stack ?? '').split('\n')) {
    const m = /(?:\(|@|at )([^\s()@]+?):\d+:\d+\)?$/.exec(line.trim());
    if (m) return m[1]!.includes('://') || m[1]!.endsWith('.js') ? m[1]! : null;
  }
  return null;
}

/**
 * Errors thrown later in Future's own code (an observer, a click handler, a promise), which `safely` cannot catch:
 * kept when their stack runs through Future's file. `self` is that file; null or the page itself (a script without
 * an address of its own) turns this off, so the game's own errors are never taken for Future's.
 */
export function listenForErrors(win: Window, self: string | null): void {
  if (!self || self.startsWith(win.location.origin)) return;
  const ours = (error: unknown, file = '') => file === self || (error instanceof Error && !!error.stack?.includes(self));
  win.addEventListener('error', (e) => {
    if (ours(e.error, e.filename)) recordError('page', e.error ?? e.message);
  });
  win.addEventListener('unhandledrejection', (e) => {
    if (ours(e.reason)) recordError('page', e.reason);
  });
}
