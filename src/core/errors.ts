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
  /** For a request that did not get through: offline or not, and how long after the page opened. */
  net?: string;
}

// Module state with names of their own: the bundle shares one scope, and a common name (`list`, `store`) would make
// the bundler rename hundreds of other variables, which costs bytes under the size ceiling (CONSTRAINTS.md).
/** This page load's own errors; the store holds every tab's and every earlier page's. */
let errMine: LoggedError[] = [];
let errStore: Store | null = null;
let errContext = { page: '', version: '' };
let errWritten = 0;
let errDirty = false;
/** Errors the log itself could not keep (a storage refusing, an error that cannot be printed). */
let errDropped = 0;
/** A new error is written at most once a second, the same one again once every 10 seconds; the rest on `pagehide`. */
const NEW_GAP = 1000;

/**
 * Every address cut to its file name (`https://x/game/index.php?page=ingame&cp=1` → `index.php`,
 * `chrome-extension://a/future.js:12:3` → `future.js:12:3`), the values of id- and token-like pairs left in the text
 * hidden (`cp=33624011` → `cp=…`), and the whole kept short: a message can carry a page's payload.
 */
export function cutAddresses(text: string, max = 300): string {
  return text
    .replace(/(?:[a-z][\w+.-]*:)?\/\/[^\s)'"]+/gi, (url) => {
      const m = /([^/?#]*)(?:[?#].*?)?(:\d+:\d+)?$/.exec(url);
      return `${m?.[1] ?? ''}${m?.[2] ?? ''}`;
    })
    .replace(/\b(cp|id|token|key|sid|session\w*|hash\w*)=[^\s&)'"]*/gi, '$1=…')
    .slice(0, max);
}

/** When the player started leaving the page; reads still under way are cut off by the browser. */
let errLeaving = -Infinity;
/** `beforeunload` also comes for a download, or when the player then stays: after this long, failures count again. */
const LEAVING_FOR = 10_000;
/** What Chrome, Firefox and Safari call a request that did not get through: the same words when it was cut off. */
const CUT_OFF = /^TypeError: (Failed to fetch|NetworkError when attempting to fetch resource|Load failed)|^AbortError/;
/**
 * On `beforeunload`: from here a request that does not get through is the page going away, not a fault to report.
 * Firefox rejects every read under way on a page change; Chrome does not (tried 2026-12-25), so there it is a real failure.
 */
export function leavingPage(now = Date.now()): void {
  errLeaving = now;
}

const sameError = (a: LoggedError, b: LoggedError) => a.where === b.where && a.message === b.message;

/**
 * `mine` written over `kept`: one entry per part and message, the latest time and the highest count (a count can
 * come from another tab or an earlier page; summing them would count twice on every write).
 */
function errJoin(kept: unknown, mine: LoggedError[]): LoggedError[] {
  const out = Array.isArray(kept) ? [...(kept as LoggedError[])] : [];
  for (const e of mine) {
    const i = out.findIndex((k) => sameError(k, e));
    if (i < 0) out.push(e);
    else out[i] = { ...e, at: Math.max(e.at, out[i]!.at), count: Math.max(e.count, out[i]!.count) };
  }
  return out.sort((a, b) => a.at - b.at).slice(-ERRORS_MAX);
}

/** Read again before writing: another tab may have written, or cleared, since this page opened. */
function errSave(now: number, gap: number): void {
  if (!errStore || !errDirty || now - errWritten < gap) return;
  errWritten = now;
  errDirty = false;
  errStore.set(ERRORS_KEY, errJoin(errStore.get<unknown>(ERRORS_KEY, []), errMine));
}

/**
 * Logs an error of Future's part `where`: to the console as before, and to the device's list. Never throws: it runs
 * inside `safely`'s catch, and an error here would stop every part mounted after the broken one.
 */
export function recordError(where: string, error: unknown, now = Date.now()): void {
  try {
    console.warn('[Future]', where, error);
    const message = cutAddresses(error instanceof Error ? `${error.name}: ${error.message}` : String(error));
    const cut = CUT_OFF.test(message);
    if (cut && now - errLeaving < LEAVING_FOR) return;
    const net = cut ? `${navigator.onLine === false ? 'offline' : 'online'}, ${(performance.now() / 1000).toFixed(1)} s after the page opened` : undefined;
    errDirty = true;
    const same = errMine.find((e) => e.where === where && e.message === message);
    if (same) {
      same.count++;
      same.at = now;
      if (net) same.net = net;
      errSave(now, WRITE_GAP);
      return;
    }
    const frames = error instanceof Error && error.stack ? error.stack.split('\n').map((l) => cutAddresses(l.trim(), 200)) : [];
    // Chrome starts the stack with the message, already on a line of its own; Firefox does not.
    if (frames[0] === message) frames.shift();
    errMine = [...errMine, { at: now, where, message, stack: frames.slice(0, 5).join('\n'), page: errContext.page, version: errContext.version, count: 1, ...(net && { net }) }].slice(-ERRORS_MAX);
    errSave(now, NEW_GAP);
  } catch (failed) {
    // Nothing safer is left to report it with: counted, and shown at the top of the report.
    errDropped++;
  }
}

/** Once the storage is open: the errors of this page load so far get the page and version, and are written. */
export function attachErrors(shared: Store, ctx: { page: string; version: string }, now = Date.now()): void {
  errContext = ctx;
  for (const e of errMine) {
    e.page ||= ctx.page;
    e.version ||= ctx.version;
  }
  errStore = shared;
  errSave(now, 0);
}

/** On `pagehide`: what the gaps held back. */
export function flushErrors(now = Date.now()): void {
  errSave(now, 0);
}

/** Future's version on this page, as the storage gave it (Settings shows it where a bug report looks for it). */
export function loggedVersion(): string {
  return errContext.version;
}

/** Every error kept on this device (all tabs and pages) with this page's not yet written, newest last. */
export function loggedErrors(): readonly LoggedError[] {
  return errJoin(errStore?.get<unknown>(ERRORS_KEY, []) ?? [], errMine);
}

export function clearErrors(): void {
  errMine = [];
  errDirty = false;
  errStore?.set(ERRORS_KEY, []);
}

/** The text shown in Settings and put on the clipboard by «Copy»: Future's version, the browser, every error newest first. */
export function errorsReport(userAgent: string, locale: string): string {
  const lines = [`Future ${errContext.version || '?'} · ${userAgent}${errDropped ? ` · ${errDropped} not logged` : ''}`];
  for (const e of [...loggedErrors()].reverse()) {
    lines.push('', `${new Date(e.at).toLocaleString(locale)} · ${e.where} · ${e.page || '?'} · ${e.version || '?'}${e.count > 1 ? ` · ×${e.count}` : ''}`, e.message);
    if (e.net) lines.push(`(${e.net})`);
    if (e.stack) lines.push(e.stack);
  }
  return lines.join('\n');
}

/** The file of one stack frame (V8: `at x (url:1:2)` or `at url:1:2`, Firefox: `x@url:1:2`). */
const frameFile = (line: string) => /(?:\(|@|at )([^\s()@]+?):\d+:\d+\)?$/.exec(line.trim())?.[1] ?? null;

/**
 * The file Future runs from, read from the first frame of a stack. Only a real address or a `.js` name: a script
 * run through eval shows `<anonymous>`, which would match any stack.
 */
export function scriptFile(stack: string | undefined): string | null {
  for (const line of (stack ?? '').split('\n')) {
    const file = frameFile(line);
    if (file) return file.includes('://') || file.endsWith('.js') ? file : null;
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
  // Frame by frame, the whole file name: a game script whose address only contains Future's name is not Future's.
  const ours = (error: unknown, file = '') => file === self || (error instanceof Error && !!error.stack?.split('\n').some((l) => frameFile(l) === self));
  win.addEventListener('error', (e) => {
    if (ours(e.error, e.filename)) recordError('page', e.error ?? e.message);
  });
  win.addEventListener('unhandledrejection', (e) => {
    if (ours(e.reason)) recordError('page', e.reason);
  });
}
