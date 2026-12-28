/**
 * Network guardian: the ONLY place in Future that may talk to a server.
 *
 * COMPLIANCE (AGENTS.md §1.3, §4, §4.2):
 * - Background calls may fire only while the page is loading. After bootstrap
 *   the window closes and any further 'page-load' call is refused.
 * - 'user-sync' calls are allowed later, but only from a handler bound to a
 *   real user click (e.g. the Sync button). Never call it from a timer.
 * - 'user-view' calls are allowed later too, but only to the universe's public API
 *   (/api/*.xml, no session, no cookies) and only from what the player points at
 *   (as OGLight does for player data in the galaxy view). The caller caches the answer.
 * - The one outside service is PTRE (https://ptre.chez.gg), never with cookies, and only on the
 *   scripts listed in `PTRE_SCRIPTS`, as OGLight uses them: its public ranking as 'user-view' from the
 *   highscore page the player opened; the team's own calls (they carry the player's team key) only once
 *   the player has typed a key, and only from a click ('user-sync', e.g. «Save to PTRE» on one report).
 *   The team key never reaches the log: it is masked there (AGENTS.md §1.9).
 * - 'user-browse' is only for PTRE's scripts in `PTRE_BROWSE`, as OGLight sends them while the player plays:
 *   once per galaxy system the game drew, once per inbox read, once an hour per player sheet opened. Only
 *   when the player turned on «Send while playing» in Settings › PTRE (data/ptre checks it); never on timers.
 * - The second outside service is OStats Sync (https://sync.ostats.eu/v1/), the teams' service other tools
 *   (OGameOne, OGLight, Infinity, AGR) join through the same adapter contract: only the calls listed in
 *   `OSTATS_SYNC_CALLS` (method and path), only once the player has connected this game account to their own
 *   OStats account, never with cookies. Connecting and disconnecting go only from the player's click
 *   ('user-sync'), and so does one spy report from the spy table's send button; the planets of a player only
 *   when the player opens that player's sheet ('user-browse', not again within two minutes, data/ostats-sync) or
 *   clicks the sheet's «Update» ('user-sync'); the teams' target notes only from the click in the side bar's
 *   OStats list ('user-sync', read only); a player's hours of activity (with the ids of the player's teams on
 *   this universe) only from the click on the sheet's «Hours» ('user-sync', read only); each system the game
 *   draws in the galaxy, without the player's own planets ('user-browse', data/ostats-sync), once the player accepted
 *   it: by connecting after reading so, or with one click for a connection older than that. OStats answers without CORS, so these calls go through the
 *   userscript manager's GM_xmlhttpRequest with `anonymous` (no cookies of any site), built here.
 * - The third outside address is Future's own sync server (DEVICE_SYNC_BASE), only once the player turned
 *   sync on with a code (data/device-sync): one vault's sync started by the page load ('page-load', at most every
 *   few minutes; it may finish after the page is drawn through `openSyncPass`, its own calls only, never the
 *   game's) or on the player's click ('user-sync'), and the vault's deletion only from a click. What goes
 *   is encrypted on the device; no cookies. A report just read in the inbox that Future had not logged yet sends its
 *   news at once ('report-read'): one call per such reading (`reportRead`), at most REPORTS_PER_MINUTE, never
 *   on a timer and never to another address. GRAY AREA: it can go after the page has loaded (AGENTS.md §4).
 *   GRAY AREA: requires ToolDev approval before publishing — see AGENTS.md §3 (a server of Future's own).
 * - Greasy Fork, one address only (SCRIPT_INFO_URL): the script's public page as data, for the version published
 *   there. Only from the player's click on «Check for updates» ('user-sync', data/updates), nothing of the player's
 *   in it, no cookies; never on its own (AGENTS.md §1.3 forbids checking for updates in a loop).
 * - The `cp` (change planet) parameter is refused on every game URL:
 *   it mutates the session's active planet.
 * - Every attempt, allowed or refused, is written to an in-memory log so the
 *   behaviour can be shown to a ToolDev during review.
 */

export type CallReason = 'page-load' | 'user-sync' | 'user-view' | 'user-browse' | 'report-read';

/** Syncs started by reading reports, per page and minute: under the 30 the sync server takes from one address. */
export const REPORTS_PER_MINUTE = 20;

/** PTRE's scripts: the only outside addresses Future may call. */
export const PTRE_BASE = 'https://ptre.chez.gg/scripts/';
/** PTRE's public ranking snapshot (no team key). */
export const PTRE_RANKS = `${PTRE_BASE}api_get_ranks.php`;
/**
 * Each PTRE script Future calls, and why (the same scripts OGLight calls, AGENTS.md exception in
 * docs/OGLIGHT-RULES.md). A script not listed here is refused.
 */
export const PTRE_SCRIPTS: Record<string, string> = {
  'api_get_ranks.php': "every player's points at PTRE's last reading (highscore page)",
  'oglight_import.php': 'one spy report the player chose to save to the team (its API id only)',
  'api_sync_target_list.php': "the team's target list: the players the player flagged PTRE go up, the team's come back",
  'oglight_import_player_activity.php': 'activity of followed players seen in the galaxy, and counter-espionage read in the inbox',
  'api_galaxy_import_infos.php': 'planets and moons that appeared, changed or went in a system the game drew',
  'api_galaxy_get_infos.php': "a player's planets known to the team, when the player opens that player's sheet",
  'oglight_get_player_infos.php': "one player's activity and best spy report in the team's data, when the player asks for them",
};

/** The PTRE scripts sent to while the player plays ('user-browse'), never from a timer. */
export const PTRE_BROWSE = new Set(['oglight_import_player_activity.php', 'api_galaxy_import_infos.php', 'api_galaxy_get_infos.php']);

/**
 * The one OStats Sync call whose path carries ids: a team (uuid) and a player (number). Only this exact shape is
 * let through (never a `teams/` prefix: OStats' team routes also delete, transfer and merge teams).
 */
const OSYNC_MATRIX_CALL = 'GET userscript/intel/teams/{team}/players/{player}/activity-matrix';
const OSYNC_MATRIX_PATH = /^GET userscript\/intel\/teams\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\/players\/\d{1,12}\/activity-matrix$/;

/** OStats Sync's API: the third-party base Future may call, besides PTRE. */
export const OSTATS_SYNC_BASE = 'https://sync.ostats.eu/v1/';
/**
 * Each OStats Sync call Future makes, by method and path, and why. A call not listed here is refused.
 * Its token (the player's, one per device) goes in the Authorization header, never in the URL or the log.
 */
export const OSTATS_SYNC_CALLS: Record<string, string> = {
  'POST auth/userscript/exchange': 'the one-time code the player copied from sync.ostats.eu, turned into this device\'s token',
  'POST me/game-identity': 'the game account this device is (universe, nickname, player id), right after connecting',
  'DELETE auth/userscript/self': 'disconnecting this device, on the player\'s click',
  'GET ingest/player-planets': "a player's planets known to the player's teams, when the player opens that player's sheet",
  'POST ingest/spy-report': 'one spy report the player chose to send to their teams (the spy table\'s send button)',
  'POST ingest/galaxy-scan': 'the systems the player opens in the galaxy, to their teams, once each time the game draws one',
  'GET ingest/target-notes': "the target board of the player's teams with its notes, read on the player's click in the side bar's OStats list",
  'GET ingest/team-streams': "which of the player's teams follow this universe (their ids), before a player's hours are read on the player's click",
  [OSYNC_MATRIX_CALL]: "a player's hours of activity as the player's teams saw them, on the player's click in that player's sheet (with the browser's time zone)",
};
/** The OStats Sync calls made while the player plays ('user-browse'), never from a timer. */
export const OSTATS_SYNC_BROWSE = new Set(['GET ingest/player-planets', 'POST ingest/galaxy-scan']);

/** Future's own sync server (sync/worker.ts): the vault of the player's devices, encrypted on the device. */
export const DEVICE_SYNC_BASE = 'https://future-sync.ovalue.net/v1/';
/** Its two calls, by method and path: a vault's sync, and its deletion. */
const DEVICE_SYNC_CALLS = { sync: /^POST vault\/[0-9a-f]{32}\/sync$/, wipe: /^DELETE vault\/[0-9a-f]{32}$/ };

/** Future's public entry on Greasy Fork (data/updates). */
export const SCRIPT_INFO_URL = 'https://api.greasyfork.org/en/scripts/609808.json';

/** A URL as the log shows it: PTRE's team key masked. */
export function redactUrl(url: string): string {
  return url.replace(/([?&]team_?key=)[^&#]*/gi, '$1***');
}

export interface GuardLogEntry {
  at: number;
  url: string;
  reason: CallReason;
  allowed: boolean;
  why?: string;
}

export class GuardError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'GuardError';
  }
}

type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

// Cross-site request of the userscript manager (OStats Sync has no CORS); declared here, the one file that may use it.
interface GmXhrDetails {
  method: string;
  url: string;
  headers?: Record<string, string>;
  data?: string;
  anonymous?: boolean;
  timeout?: number;
  onload?: (r: { status: number; responseText: string }) => void;
  onerror?: () => void;
  ontimeout?: () => void;
}
declare const GM_xmlhttpRequest: ((details: GmXhrDetails) => unknown) | undefined;

/**
 * The userscript manager's cross-site request as a fetch, for the outside services that answer without CORS
 * (OStats Sync). Undefined where there is none (the browser extension): those services are then unavailable.
 * COMPLIANCE: `anonymous` sends no cookies of any site, as `credentials: 'omit'` does for fetch.
 */
export function gmTransport(): FetchLike | undefined {
  if (typeof GM_xmlhttpRequest !== 'function') return undefined;
  const gm = GM_xmlhttpRequest;
  return (url, init = {}) =>
    new Promise<Response>((resolve, reject) => {
      gm({
        method: init.method ?? 'GET',
        url,
        headers: (init.headers ?? {}) as Record<string, string>,
        data: typeof init.body === 'string' ? init.body : undefined,
        anonymous: true,
        timeout: 20_000,
        onload: (r) => {
          const status = r.status >= 200 && r.status <= 599 ? r.status : 502;
          resolve(new Response([204, 205, 304].includes(status) ? null : (r.responseText ?? ''), { status }));
        },
        onerror: () => reject(new TypeError('network error')),
        ontimeout: () => reject(new TypeError('timeout')),
      });
    });
}

/** The longest a call to the game may take before it is given up (the calls queued after it go on). */
export const GAME_CALL_WAIT = 20_000;

export class NetworkGuard {
  private pageLoadOpen = true;
  /** The device sync started by this page load and still under way (openSyncPass). */
  private syncPass = false;
  /** When each sync for reports just read was granted (reportRead), and those not used yet. */
  private readings: number[] = [];
  private readingsLeft = 0;
  readonly log: GuardLogEntry[] = [];

  constructor(
    private readonly fetchImpl: FetchLike,
    private readonly gameOrigin: string,
    private readonly now: () => number = () => Date.now(),
    /** Cross-site transport for OStats Sync (gmTransport); without it OStats Sync is refused. */
    private readonly crossSite?: FetchLike,
  ) {}

  /** Whether OStats Sync can be reached here (not in the browser extension). */
  get canReachOstatsSync(): boolean {
    return !!this.crossSite;
  }

  /** Called once bootstrap is done: from here on only user-initiated calls pass. */
  closePageLoadWindow(): void {
    this.pageLoadOpen = false;
  }

  get isPageLoadOpen(): boolean {
    return this.pageLoadOpen;
  }

  /**
   * The device sync this page load starts, let finish after the page is drawn: only its own calls to Future's
   * sync server (never the game's, which would show activity), only while it runs, at most one per page.
   * Opened while the page loads; the returned function ends it.
   * COMPLIANCE (AGENTS.md §4): triggered by the page load, once, never by a timer or a loop; the sync server is
   * not the game, so no activity reaches the galaxy view.
   */
  openSyncPass(): () => void {
    if (!this.pageLoadOpen || this.syncPass) throw new GuardError('Sync pass refused: only one, and only while the page loads.');
    this.syncPass = true;
    return () => {
      this.syncPass = false;
    };
  }

  /**
   * A report the player just opened was new to Future: grants one 'report-read' call to the sync server.
   * False when this minute has had its share: the news then wait for the next page load.
   */
  reportRead(): boolean {
    const now = this.now();
    this.readings = this.readings.filter((at) => now - at < 60_000);
    if (this.readings.length >= REPORTS_PER_MINUTE) return false;
    this.readings.push(now);
    this.readingsLeft = 1;
    return true;
  }

  async request(url: string, reason: CallReason, init: RequestInit = {}): Promise<Response> {
    const refusal = this.check(url, reason, init.method ?? 'GET');
    this.log.push({ at: this.now(), url: redactUrl(url), reason, allowed: refusal === null, why: refusal ?? undefined });
    if (refusal !== null) throw new GuardError(refusal);

    // The universe's public API (/api/*.xml) never gets the session cookies, whatever the reason.
    const isGame = this.isGameUrl(url) && !this.isPublicApi(url);
    const send = () =>
      this.fetchImpl(url, {
        ...init,
        credentials: isGame ? 'include' : 'omit',
        headers: isGame ? { 'X-Requested-With': 'XMLHttpRequest', ...(init.headers ?? {}) } : init.headers,
      });
    if (this.isOstatsSync(url)) return this.crossSite!(url, { ...init, credentials: 'omit' });
    if (!isGame) return send();
    // One session call at a time: two at once make the game answer one of them with
    // {"components":[],"newAjaxToken":…} instead of the data (seen on s269-it, 2026-11-10).
    // The body is read inside the queue, so the next call starts only when this one is done.
    const run = this.sessionQueue.then(async () => {
      // A game answer that never comes never holds the calls queued after it.
      const res = await this.fetchImpl(url, {
        ...init,
        credentials: 'include',
        headers: { 'X-Requested-With': 'XMLHttpRequest', ...(init.headers ?? {}) },
        signal: init.signal ?? AbortSignal.timeout(this.gameWait),
      });
      return new Response(await res.text(), { status: res.status, statusText: res.statusText, headers: res.headers });
    });
    this.sessionQueue = run.catch(() => undefined);
    return run;
  }

  private sessionQueue: Promise<unknown> = Promise.resolve();
  /** How long a call to the game may take (GAME_CALL_WAIT; shorter in tests). */
  gameWait = GAME_CALL_WAIT;

  private check(url: string, reason: CallReason, method = 'GET'): string | null {
    if (reason === 'page-load' && !this.pageLoadOpen && !(this.syncPass && this.isDeviceSync(url))) {
      return 'Background call refused: the page has finished loading (AGENTS.md §4).';
    }
    if (reason === 'report-read' && !this.isDeviceSync(url)) return "Call refused: 'report-read' reaches only Future's sync server.";
    if (reason === 'user-view' && !this.isPublicApi(url) && !this.isPtre(url)) {
      return "Call refused: 'user-view' reaches only the universe's public API and PTRE (AGENTS.md §6).";
    }
    if (this.isOstatsSync(url)) return this.checkOstatsSync(url, reason, method);
    if (this.isDeviceSync(url)) return this.checkDeviceSync(url, reason, method);
    if (url === SCRIPT_INFO_URL) {
      return reason === 'user-sync' && method.toUpperCase() === 'GET' ? null : "Call refused: the published version is read only on the player's click.";
    }
    if (this.isOutside(url) && !this.isPtre(url)) {
      return 'Call refused: no outside service but the PTRE scripts and the OStats Sync calls Future lists (PTRE_SCRIPTS, OSTATS_SYNC_CALLS).';
    }
    if (this.isPtre(url) && reason === 'page-load') {
      return 'Call refused: PTRE only from what the player opens or clicks, never on its own.';
    }
    // The scripts sent to while playing go only with 'user-browse' (behind «Send while playing»), and that
    // reason reaches nothing else: the two kinds of PTRE call never borrow each other's way out.
    const browse = this.isPtre(url) && PTRE_BROWSE.has(new URL(url).pathname.split('/').pop() ?? '');
    if ((reason === 'user-browse') !== browse && (reason === 'user-browse' || this.isPtre(url))) {
      return reason === 'user-browse' ? "Call refused: 'user-browse' reaches only PTRE's scripts sent to while playing (PTRE_BROWSE)." : "Call refused: PTRE's scripts sent to while playing go only as 'user-browse'.";
    }
    // The team's calls carry the player's key: only from a click, never from simply looking at a page.
    if (this.isPtre(url) && reason === 'user-view' && new URL(url).searchParams.has('team_key')) {
      return 'Call refused: a call with the team key needs a click of the player (user-sync).';
    }
    if (this.isGameUrl(url) && new URL(url, this.gameOrigin).searchParams.has('cp')) {
      return 'Call refused: the cp parameter changes the active planet (AGENTS.md §4.2).';
    }
    return null;
  }

  /** OStats Sync: a listed call, by the way it is listed for, with the transport that reaches it. */
  private checkOstatsSync(url: string, reason: CallReason, method: string): string | null {
    const path = `${method.toUpperCase()} ${new URL(url).pathname.slice(new URL(OSTATS_SYNC_BASE).pathname.length)}`;
    const call = OSYNC_MATRIX_PATH.test(path) ? OSYNC_MATRIX_CALL : path;
    if (!Object.hasOwn(OSTATS_SYNC_CALLS, call)) return `Call refused: ${call} is not an OStats Sync call Future lists (OSTATS_SYNC_CALLS).`;
    if (reason === 'page-load' || reason === 'user-view') return 'Call refused: OStats Sync only from what the player opens or clicks, never on its own.';
    // The calls made while playing may also go from a click (the sheet's «Update»); the others only from a click.
    if (reason === 'user-browse' && !OSTATS_SYNC_BROWSE.has(call)) {
      return "Call refused: 'user-browse' reaches only the OStats Sync calls made while playing (OSTATS_SYNC_BROWSE).";
    }
    if (reason !== 'user-browse' && call === 'POST ingest/galaxy-scan') return 'Call refused: the galaxy goes to OStats only from a system the player opened.';
    if (!this.crossSite) return 'Call refused: OStats Sync needs the userscript manager\'s cross-site request (not in the extension).';
    return null;
  }

  /** Future's sync server: a vault's sync while the page loads or on a click, its deletion only on a click. */
  private checkDeviceSync(url: string, reason: CallReason, method: string): string | null {
    const call = `${method.toUpperCase()} ${new URL(url).pathname.slice(new URL(DEVICE_SYNC_BASE).pathname.length)}`;
    if (DEVICE_SYNC_CALLS.sync.test(call) && reason === 'report-read') {
      return this.readingsLeft-- > 0 ? null : ((this.readingsLeft = 0), 'Call refused: one sync for each reading of new reports.');
    }
    if (DEVICE_SYNC_CALLS.sync.test(call)) return reason === 'page-load' || reason === 'user-sync' ? null : 'Call refused: the device sync goes while the page loads or on the player\'s click.';
    if (DEVICE_SYNC_CALLS.wipe.test(call)) return reason === 'user-sync' ? null : 'Call refused: a vault is deleted only on the player\'s click.';
    return `Call refused: ${call} is not a call of Future's sync server.`;
  }

  private isDeviceSync(url: string): boolean {
    const u = new URL(url, this.gameOrigin);
    return `${u.origin}${u.pathname}`.startsWith(DEVICE_SYNC_BASE);
  }

  private isOstatsSync(url: string): boolean {
    const u = new URL(url, this.gameOrigin);
    return `${u.origin}${u.pathname}`.startsWith(OSTATS_SYNC_BASE);
  }

  private isPublicApi(url: string): boolean {
    return this.isGameUrl(url) && /^\/api\/\w+\.xml$/.test(new URL(url, this.gameOrigin).pathname);
  }

  private isPtre(url: string): boolean {
    const u = new URL(url, this.gameOrigin);
    const path = `${u.origin}${u.pathname}`;
    return path.startsWith(PTRE_BASE) && Object.hasOwn(PTRE_SCRIPTS, path.slice(PTRE_BASE.length));
  }

  private isOutside(url: string): boolean {
    return !this.isGameUrl(url);
  }

  private isGameUrl(url: string): boolean {
    return new URL(url, this.gameOrigin).origin === new URL(this.gameOrigin).origin;
  }
}
