/**
 * OStats Sync (https://sync.ostats.eu): the teams' service that OGameOne, OGLight, Infinity and AGR join through
 * one adapter contract (sync.ostats.eu/integrations/ostatssync-client.js). Future follows the same contract for
 * this game account: the player connects it to their own OStats account with the one-time code the OStats
 * site gives, and from then on the sheet of a player shows the planets the player's teams saw.
 *
 * COMPLIANCE (AGENTS.md §1.9, §4; core/guard lists every call):
 * - Nothing goes before the player connects, on their click, after the Settings › OStats tab said what goes:
 *   the code, then the universe, nickname and player id of this account (as the shared contract sends them).
 * - Then a pull: a player's planets when the player opens that player's sheet (not again within two minutes), no
 *   timers. A player's hours of activity only on the click on the sheet's «Hours» (the ids of the player's teams on
 *   this universe first, kept an hour; the player's id, the day asked and the browser's time zone go with it). And one upload, by hand: the spy table's send button sends that one report to the player's teams,
 *   as OStatsSync's own «Send to OStatsSync» button does (PTRE and OStats are alternatives, Nicola 2026-12-05).
 * - Each system the game draws in the galaxy goes to the player's teams (Nicola, 2026-12-25: no switch, as part of
 *   the connection), never the player's own planets. Only with OSYNC_GALAXY_OK: set by connecting, whose text says it;
 *   a connection made before 1.45.0 was told «no galaxy», so there it waits for one click in Settings › Team. No
 *   timers, no call to the game: what the player opened, already drawn.
 *   Nothing else is uploaded: no other reports, not the player's own planets.
 * - The token is the player's, one per device: kept in this browser, out of backups (core/backup SECRETS),
 *   sent only in the Authorization header to sync.ostats.eu, never logged.
 * - Future sends no `client` name: the contract's list holds other tools' names and Future does not borrow one.
 * GRAY AREA: requires ToolDev approval before publishing — see AGENTS.md §3 (a second outside service and the
 * upload of a chosen spy report; no OGLight precedent recorded in docs/OGLIGHT-RULES.md). Nicola chose to publish.
 */
import { OSTATS_SYNC_BASE, type NetworkGuard } from '../core/guard';
import type { Store } from '../core/storage';
import type { OsyncTarget } from '../engines/marks';
import { debrisTotal, type Activity, type GalaxySystem } from './galaxy';
import type { SeenActivity } from '../engines/positions';
import type { PtrePlanet } from '../engines/ptre-galaxy';
import type { SpyEntry } from '../engines/raids';

export const OSYNC_TOKEN_KEY = 'ostatsSync.token';
export const OSYNC_PLANETS_AT_KEY = 'ostatsSync.planetsAt';
/** Reports sent to OStats (message id → when), so the spy table's mark stays after a reload. */
export const OSYNC_SENT_KEY = 'ostatsSync.sentReports';
const SENT_MAX = 500;
/** OStats' page that hands the one-time code (it posts it back to the window that opened it). */
export const OSYNC_CONNECT_PAGE = 'https://sync.ostats.eu/connect';
export const OSYNC_ORIGIN = 'https://sync.ostats.eu';
/** The message type OStats' connect page posts the code with. */
export const OSYNC_CODE_MESSAGE = 'ostatssync:userscript-authorize-code';
/**
 * Each opening of a player's sheet asks for that player's planets (Nicola, 2026-12-05: no hourly limit, the team's
 * data should be current when looked at). Only a reopening within two minutes does not ask again.
 */
const PLANETS_EVERY = 120_000;

export interface OsyncDeps {
  guard: NetworkGuard;
  store: Store;
  host: string;
  now?: () => number;
}

export interface OsyncAccount {
  nick: string;
  playerId: number;
}

/** "s808-en.ogame.gameforge.com" → "s808-en", as OStats names the universes. */
export function osyncUniverse(host: string): string {
  return host.match(/^(s\d+-[a-z]{2})\./i)?.[1]?.toLowerCase() ?? '';
}

export const osyncConnected = (store: Store): boolean => !!store.get<string>(OSYNC_TOKEN_KEY, '');

/** The connect page for this account, labelled as OStats lists the device. */
export function osyncConnectUrl(host: string, nick: string): string {
  const params = new URLSearchParams({ source: 'userscript', label: `${osyncUniverse(host)} ${nick} · Future`.slice(0, 80) });
  return `${OSYNC_CONNECT_PAGE}?${params}`;
}

/** A one-time code as OStats prints it (letters, digits, - and _), else null. */
export function normalCode(text: string): string | null {
  const c = text.trim();
  return /^[A-Za-z0-9_-]{6,200}$/.test(c) ? c : null;
}

const authed = (token: string, extra: Record<string, string> = {}) => ({ Authorization: `Bearer ${token}`, ...extra });
const JSON_TYPE = { 'Content-Type': 'application/json' };
const messageOf = (m: unknown): string => (Array.isArray(m) ? m.join(' · ') : typeof m === 'string' ? m : '');

/**
 * The code into this device's token, then the game account it is: one click of the player («Connect»).
 * `message`: why it failed (OStats' own words when it gave some).
 */
export async function osyncConnect(deps: OsyncDeps, code: string, account: OsyncAccount): Promise<{ ok: boolean; message: string }> {
  const universe = osyncUniverse(deps.host);
  if (!universe || !account.nick || !(account.playerId > 0)) return { ok: false, message: 'account' };
  try {
    const res = await deps.guard.request(`${OSTATS_SYNC_BASE}auth/userscript/exchange`, 'user-sync', {
      method: 'POST',
      headers: JSON_TYPE,
      body: JSON.stringify({ authorize_code: code, label: `${universe} ${account.nick} · Future`.slice(0, 80) }),
    });
    const data = (await res.json().catch(() => null)) as { token?: unknown; access_token?: unknown; message?: unknown } | null;
    const token = data?.token ?? data?.access_token;
    if (!res.ok || typeof token !== 'string' || !token) return { ok: false, message: messageOf(data?.message) || `HTTP ${res.status}` };
    deps.store.set(OSYNC_TOKEN_KEY, token);
    // The text above the connection says the galaxy goes too.
    deps.store.set(OSYNC_GALAXY_OK, true);
    // Which game account this device is: OStats ties the planets and the teams to it.
    await deps.guard
      .request(`${OSTATS_SYNC_BASE}me/game-identity`, 'user-sync', {
        method: 'POST',
        headers: authed(token, JSON_TYPE),
        body: JSON.stringify({ universe, nick: account.nick, player_id: account.playerId }),
      })
      .catch(() => null);
    return { ok: true, message: '' };
  } catch (e) {
    return { ok: false, message: e instanceof Error ? e.message : String(e) };
  }
}

/** Disconnects this device on OStats too (its token stops working), then forgets it here whatever the answer. */
export async function osyncDisconnect(deps: OsyncDeps): Promise<void> {
  const token = deps.store.get<string>(OSYNC_TOKEN_KEY, '');
  deps.store.delete(OSYNC_TOKEN_KEY);
  deps.store.delete(OSYNC_PLANETS_AT_KEY);
  deps.store.delete(OSYNC_TEAMS_KEY);
  deps.store.delete(OSYNC_GALAXY_OK);
  deps.store.delete(OSYNC_GALAXY_LAST);
  if (token) await deps.guard.request(`${OSTATS_SYNC_BASE}auth/userscript/self`, 'user-sync', { method: 'DELETE', headers: authed(token) }).catch(() => null);
}

/** OStats' merged roster of a player: the planets owned now (deleted ones and bad rows left out). */
/**
 * OStats' activity in minutes (0 = active now; left out or null = not known) as the game shows it: '*' within
 * 15 minutes, the minutes up to 59, none (null) from 60; '?' when not known.
 */
export function activityOf(min: unknown): SeenActivity {
  if (min === null || min === undefined || min === '' || !Number.isFinite(Number(min)) || Number(min) < 0) return '?';
  const m = Number(min);
  return m < 15 ? '*' : m < 60 ? Math.floor(m) : null;
}

/** Debris as a total: a number, or a map of amounts (OStats' upload sends `{ total }`); null when not given. */
function debrisOf(d: unknown): number | null {
  if (typeof d === 'number' || typeof d === 'string') return Number.isFinite(Number(d)) && Number(d) >= 0 ? Math.round(Number(d)) : null;
  if (d && typeof d === 'object') {
    const o = d as Record<string, unknown>;
    const parts = 'total' in o ? [o.total] : Object.values(o);
    const sum = parts.reduce<number>((a, v) => a + (Number.isFinite(Number(v)) ? Number(v) : 0), 0);
    return Math.round(sum);
  }
  return null;
}

export function parseOsyncPlanets(data: unknown, playerId: number): PtrePlanet[] {
  const list = rowsOf(data);
  const out: PtrePlanet[] = [];
  for (const raw of list as Record<string, unknown>[]) {
    if (!raw || typeof raw !== 'object' || raw.is_deleted === true || raw.deleted === true) continue;
    const coords = typeof raw.coords === 'string' ? raw.coords : [raw.galaxy, raw.system, raw.position].every((x) => Number(x) > 0) ? `${raw.galaxy}:${raw.system}:${raw.position}` : '';
    const owner = Number(raw.player_id ?? playerId);
    const when = raw.captured_at ?? raw.timestamp_iso ?? raw.seen_at ?? raw.last_seen_at ?? raw.last_seen ?? raw.updated_at ?? raw.observed_at ?? raw.timestamp;
    const at = typeof when === 'number' ? (when < 1e12 ? when * 1000 : when) : Date.parse(String(when ?? ''));
    if (!/^\d+:\d+:\d+$/.test(coords) || !(owner > 0) || !(at > 0)) continue;
    const moon = raw.has_moon === true || raw.moon === true;
    const debris = debrisOf(raw.debris);
    out.push({ coords, playerId: owner, moon, at, act: [activityOf(raw.activity_min), moon ? activityOf(raw.moon_activity_min) : null], ...(debris === null ? {} : { debris }) });
  }
  return out;
}

/** What the last answers about a player's planets said: for the sheet's line and the Settings tab. */
export const OSYNC_PULLS_KEY = 'ostatsSync.pulls';
export const OSYNC_LAST_KEY = 'ostatsSync.last';
const PULLS_MAX = 300;
export interface OsyncPull {
  at: number;
  /** HTTP status (0 = no answer). */
  status: number;
  /** Rows in the answer, and the planets read from them (owned now, valid). */
  rows: number;
  planets: number;
}
/** The last answer, for the Settings tab: also the field names, so a change in OStats' format shows. */
export interface OsyncLast extends OsyncPull {
  playerId: number;
  fields: string[];
}

/** When the sheet of `playerId` may ask again on its own (two minutes on); a click on «Update» asks at once. */
export function osyncNextAsk(store: Store, playerId: number): number {
  return (store.get<Record<string, number>>(OSYNC_PLANETS_AT_KEY, {})[String(playerId)] ?? 0) + PLANETS_EVERY;
}

/** The rows of the answer, wherever OStats puts them. */
const rowsOf = (data: unknown): unknown[] => {
  const d = data as Record<string, unknown> | unknown[] | null;
  return Array.isArray(d) ? d : (['planets', 'roster', 'items', 'data', 'events'].map((k) => d?.[k]).find(Array.isArray) ?? []);
};

/**
 * A player's planets the player's teams saw, or null (not connected, asked within the hour, refused). On its
 * own when the player opens that player's sheet, not again within two minutes ('user-browse'); `byClick`: the sheet's
 * «Update», at once ('user-sync', one click one call). A refused token (401) is forgotten: the tab says so.
 * Each answer is noted (OSYNC_PULLS_KEY, OSYNC_LAST_KEY) so the sheet and the tab say what came.
 */
export async function osyncPlayerPlanets(deps: OsyncDeps, playerId: number, byClick = false): Promise<PtrePlanet[] | null> {
  const token = deps.store.get<string>(OSYNC_TOKEN_KEY, '');
  const universe = osyncUniverse(deps.host);
  if (!token || !universe || !deps.guard.canReachOstatsSync || !(playerId > 0)) return null;
  const now = deps.now?.() ?? Date.now();
  const asked = deps.store.get<Record<string, number>>(OSYNC_PLANETS_AT_KEY, {});
  if (!byClick && now - (asked[String(playerId)] ?? 0) < PLANETS_EVERY) return null;
  // Remembered before the answer: a second sheet opened meanwhile does not ask again.
  deps.store.set(OSYNC_PLANETS_AT_KEY, Object.fromEntries(Object.entries({ ...asked, [String(playerId)]: now }).filter(([, at]) => now - at < PLANETS_EVERY)));
  const params = new URLSearchParams({ universe, player_id: String(playerId) });
  const note = (pull: OsyncPull, fields: string[]) => {
    const all = { ...deps.store.get<Record<string, OsyncPull>>(OSYNC_PULLS_KEY, {}), [String(playerId)]: pull };
    deps.store.set(OSYNC_PULLS_KEY, Object.fromEntries(Object.entries(all).sort((a, b) => a[1].at - b[1].at).slice(-PULLS_MAX)));
    deps.store.set(OSYNC_LAST_KEY, { ...pull, playerId, fields } satisfies OsyncLast);
  };
  let res: Response;
  try {
    res = await deps.guard.request(`${OSTATS_SYNC_BASE}ingest/player-planets?${params}`, byClick ? 'user-sync' : 'user-browse', { method: 'GET', headers: authed(token) });
  } catch {
    note({ at: now, status: 0, rows: 0, planets: 0 }, []);
    return null;
  }
  if (res.status === 401) deps.store.delete(OSYNC_TOKEN_KEY);
  const data = res.ok ? await res.json().catch(() => null) : null;
  const rows = rowsOf(data);
  const planets = res.ok ? parseOsyncPlanets(data, playerId) : [];
  const first = rows[0];
  const fields = first && typeof first === 'object' ? Object.keys(first) : data && typeof data === 'object' && !Array.isArray(data) ? Object.keys(data) : [];
  note({ at: now, status: res.status, rows: rows.length, planets: planets.length }, fields.slice(0, 20));
  return res.ok ? planets : null;
}

/** What the last answer about the team's target notes said, for Settings › OStats (format check). */
export const OSYNC_TARGETS_LAST_KEY = 'ostatsSync.targetsLast';
export interface OsyncTargetsLast {
  at: number;
  status: number;
  rows: number;
  targets: number;
  fields: string[];
}

/** The team's target notes as Future reads them: the player, a name, the note. Tolerant of the field names. */
export function parseOsyncTargets(data: unknown): OsyncTarget[] {
  const d = data as Record<string, unknown> | unknown[] | null;
  const list = Array.isArray(d) ? d : (['notes', 'targets', 'items', 'data'].map((k) => d?.[k]).find(Array.isArray) ?? []);
  const out: OsyncTarget[] = [];
  const seen = new Set<number>();
  for (const raw of list as Record<string, unknown>[]) {
    if (!raw || typeof raw !== 'object') continue;
    const id = Number(raw.player_id ?? raw.target_player_id ?? raw.targetPlayerId ?? raw.playerId);
    if (!Number.isInteger(id) || id <= 0 || seen.has(id)) continue;
    seen.add(id);
    const name = String(raw.player_name ?? raw.playerName ?? raw.label ?? raw.name ?? '').trim().slice(0, 40);
    const note = String(raw.notes_md ?? raw.notesMd ?? raw.note ?? raw.notes ?? '');
    out.push({ id, name, note });
  }
  return out;
}

/**
 * The target notes of the player's teams tracking this universe (their target board with its notes), on the
 * player's click in the side bar's OStats list ('user-sync'). Reading only: nothing is sent back. Each answer
 * is noted (OSYNC_TARGETS_LAST_KEY) so Settings shows what came. A refused token (401) is forgotten.
 */
export async function osyncTargets(deps: OsyncDeps): Promise<{ ok: boolean; message: string; targets: OsyncTarget[] }> {
  const token = deps.store.get<string>(OSYNC_TOKEN_KEY, '');
  const universe = osyncUniverse(deps.host);
  if (!token || !universe || !deps.guard.canReachOstatsSync) return { ok: false, message: 'no-token', targets: [] };
  const now = deps.now?.() ?? Date.now();
  let res: Response;
  try {
    res = await deps.guard.request(`${OSTATS_SYNC_BASE}ingest/target-notes?${new URLSearchParams({ universe })}`, 'user-sync', { method: 'GET', headers: authed(token) });
  } catch {
    deps.store.set(OSYNC_TARGETS_LAST_KEY, { at: now, status: 0, rows: 0, targets: 0, fields: [] } satisfies OsyncTargetsLast);
    return { ok: false, message: 'net', targets: [] };
  }
  if (res.status === 401) deps.store.delete(OSYNC_TOKEN_KEY);
  const data = res.ok ? await res.json().catch(() => null) : null;
  const d = data as Record<string, unknown> | unknown[] | null;
  const rows = Array.isArray(d) ? d : (['notes', 'targets', 'items', 'data'].map((k) => d?.[k]).find(Array.isArray) ?? []);
  const targets = res.ok ? parseOsyncTargets(data) : [];
  const first = rows[0];
  const fields = first && typeof first === 'object' ? Object.keys(first) : d && typeof d === 'object' && !Array.isArray(d) ? Object.keys(d) : [];
  deps.store.set(OSYNC_TARGETS_LAST_KEY, { at: now, status: res.status, rows: rows.length, targets: targets.length, fields: fields.slice(0, 20) } satisfies OsyncTargetsLast);
  if (!res.ok) return { ok: false, message: res.status === 401 ? 'no-token' : `HTTP ${res.status}`, targets: [] };
  return { ok: true, message: '', targets };
}

/* ---------- A player's hours (the sheet's «Hours», on the player's click) ---------- */

/** The ids of the player's teams following this universe, kept an hour (OSYNC_TEAMS_KEY), dropped on disconnect. */
export const OSYNC_TEAMS_KEY = 'ostatsSync.teams';
const TEAMS_EVERY = 3_600_000;
/** At most this many teams are asked about one player (one call each). */
const TEAMS_MAX = 3;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/** Every day together, or one weekday as OStats counts them: 0 = Monday … 6 = Sunday. */
export type OsyncScope = 'all' | 0 | 1 | 2 | 3 | 4 | 5 | 6;
export const OSYNC_SCOPES: readonly OsyncScope[] = ['all', 0, 1, 2, 3, 4, 5, 6];

/** A player's day as the teams saw it, hour by hour in the asked time zone. */
export interface OsyncHours {
  /** 24 hours: activity found in that hour, and the looks that tell about it (the hour's coverage). */
  hours: { active: number; seen: number }[];
  /** Days with observations in this view, and the newest observation (0 = none). */
  days: number;
  lastAt: number;
}

/**
 * OStats' activity matrix (verified 2026-12-05): `bodies[].samples[]`, each a look at a planet or moon at `minute`
 * of the day (in the asked time zone) with `activityMinutes` as OStatsSync uploads it from the galaxy: 0 = active
 * then, 15–59 = active that many minutes before, 60 = no activity. A look counts for its hour; an activity counts
 * for the hour it happened in, and that hour is then known too. `seen`: the looks already counted from another team's
 * matrix (OStatsSync uploads each look to all the uploader's teams), so a look shared by two teams counts once.
 */
export function parseOsyncMatrix(data: unknown, seen = new Set<string>()): OsyncHours | null {
  const d = data as { bodies?: unknown; coverageDays?: unknown; lastSampleAt?: unknown } | null;
  if (!d || typeof d !== 'object' || !Array.isArray(d.bodies)) return null;
  const hours = Array.from({ length: 24 }, () => ({ active: 0, seen: 0 }));
  for (const body of d.bodies as { coords?: unknown; samples?: unknown }[]) {
    for (const s of (Array.isArray(body?.samples) ? body.samples : []) as { minute?: unknown; activityMinutes?: unknown; isMoon?: unknown }[]) {
      const minute = Number(s?.minute);
      if (!Number.isInteger(minute) || minute < 0 || minute >= 1440) continue;
      const key = `${String(body?.coords ?? '')}|${s.isMoon === true ? 'm' : 'p'}|${minute}|${String(s.activityMinutes)}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const hour = Math.floor(minute / 60);
      hours[hour]!.seen++;
      const ago = s.activityMinutes === null || s.activityMinutes === undefined ? NaN : Number(s.activityMinutes);
      if (!(ago >= 0 && ago < 60)) continue;
      const at = Math.floor((((minute - (ago < 15 ? 0 : ago)) % 1440) + 1440) % 1440 / 60);
      hours[at]!.active++;
      if (at !== hour) hours[at]!.seen++;
    }
  }
  const last = Date.parse(String(d.lastSampleAt ?? ''));
  return { hours, days: Math.max(0, Number(d.coverageDays) || 0), lastAt: last > 0 ? last : 0 };
}

/** The teams' ids from OStats' answer to `ingest/team-streams` (`{ streams: [{ teamId }] }`, verified 2026-12-05). */
export function parseOsyncTeams(data: unknown): string[] {
  const list = (data as { streams?: unknown } | null)?.streams;
  const ids = (Array.isArray(list) ? list : []).map((s) => String((s as { teamId?: unknown })?.teamId ?? '').toLowerCase()).filter((id) => UUID.test(id));
  return [...new Set(ids)].slice(0, TEAMS_MAX);
}

/** "2026-12-05" for `now` in the browser's own time zone (the zone sent with it). */
const localDay = (now: number) => {
  const d = new Date(now);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

/**
 * A player's hours of activity as the player's teams saw them, for one view (`scope`), on the player's click in the
 * sheet ('user-sync', reading only). The teams' ids come first from OStats (kept an hour); then one call per team,
 * the hours added up. Sent: the player's id, the day and weekday asked, the browser's time zone (the consent text
 * says so). Both routes take this device's token (verified), so a 401 means it was revoked: it is forgotten.
 * `message`: 'no-token', 'no-team', 'net' or `HTTP n` when nothing came.
 */
export async function osyncHours(deps: OsyncDeps & { timeZone?: string }, playerId: number, scope: OsyncScope): Promise<{ hours: OsyncHours | null; message: string }> {
  const token = deps.store.get<string>(OSYNC_TOKEN_KEY, '');
  const universe = osyncUniverse(deps.host);
  if (!token || !universe || !deps.guard.canReachOstatsSync || !(playerId > 0)) return { hours: null, message: 'no-token' };
  const now = deps.now?.() ?? Date.now();
  const get = async (url: string) => {
    const res = await deps.guard.request(url, 'user-sync', { method: 'GET', headers: authed(token) });
    if (res.status === 401) deps.store.delete(OSYNC_TOKEN_KEY);
    return { status: res.status, data: res.ok ? await res.json().catch(() => null) : null };
  };
  try {
    const kept = deps.store.get<{ universe: string; ids: string[]; at: number } | null>(OSYNC_TEAMS_KEY, null);
    let teams = kept && kept.universe === universe && now - kept.at < TEAMS_EVERY ? kept.ids : null;
    if (!teams) {
      const r = await get(`${OSTATS_SYNC_BASE}ingest/team-streams?${new URLSearchParams({ universe })}`);
      if (r.status !== 200) return { hours: null, message: r.status === 401 ? 'no-token' : `HTTP ${r.status}` };
      teams = parseOsyncTeams(r.data);
      // Kept only when there is one: a player who joins a team on OStats is not left waiting an hour.
      if (teams.length) deps.store.set(OSYNC_TEAMS_KEY, { universe, ids: teams, at: now });
    }
    if (!teams.length) return { hours: null, message: 'no-team' };
    const timeZone = deps.timeZone ?? (Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC');
    const params = new URLSearchParams({
      day: localDay(now),
      scope: scope === 'all' ? 'all' : 'weekday',
      weekday: String(scope === 'all' ? (new Date(now).getDay() + 6) % 7 : scope),
      timezone: timeZone,
    });
    let out: OsyncHours | null = null;
    let failed = '';
    const looks = new Set<string>();
    // All the teams at once: one after the other, three teams took three waits.
    const answers = await Promise.all(teams.map((team) => get(`${OSTATS_SYNC_BASE}userscript/intel/teams/${team}/players/${playerId}/activity-matrix?${params}`)));
    for (const r of answers) {
      const one = r.status === 200 ? parseOsyncMatrix(r.data, looks) : null;
      if (r.status === 401) return { hours: null, message: 'no-token' };
      if (!one) {
        failed = `HTTP ${r.status}`;
        continue;
      }
      out = !out ? one : { hours: out.hours.map((h, i) => ({ active: h.active + one.hours[i]!.active, seen: h.seen + one.hours[i]!.seen })), days: Math.max(out.days, one.days), lastAt: Math.max(out.lastAt, one.lastAt) };
    }
    return { hours: out, message: out ? '' : failed };
  } catch {
    return { hours: null, message: 'net' };
  }
}

/**
 * Ships or defences as OStats reads them: hidden in the report, seen (the units, {} when none), or not known
 * (a row read before 1.4.0 with a value but no units): then nothing is said, never "seen, empty".
 */
function units(kind: 'fleet' | 'defense', value: number, list: Record<string, number> | undefined): Record<string, unknown> {
  const hidden = kind === 'fleet' ? 'hidden_fleet' : 'hidden_defense';
  if (value < 0) return { [hidden]: true };
  if (list) return { [kind]: list, [hidden]: false };
  return value === 0 ? { [kind]: {}, [hidden]: false } : {};
}

/** A spy table row as OStats' spy report event (the fields its own button sends), sent by hand (`shared`). */
export function spyEvent(universe: string, e: SpyEntry): Record<string, unknown> {
  const res = e.res.metal + e.res.crystal + e.res.deuterium;
  return {
    universe_code: universe,
    timestamp_iso: new Date(e.at).toISOString(),
    source_message_id: e.id,
    ...(e.apiKey ? { api_key: e.apiKey } : {}),
    coords: e.coords,
    target_player_id: e.playerId,
    target_player_name: e.playerName,
    target_type: e.moon ? 3 : 1,
    resources_total: res,
    metal: e.res.metal,
    crystal: e.res.crystal,
    deuterium: e.res.deuterium,
    loot_percent: Math.round(e.loot * 100),
    // Future keeps 0 = active now, 60 = nothing seen; OStats wants the minutes only when recent.
    ...(e.activity < 60 ? { activity: e.activity } : {}),
    is_active: e.activity < 60,
    ...units('fleet', e.fleetValue, e.fleet),
    ...units('defense', e.defValue, e.defense),
    shared: true,
  };
}

/** One spy report to the player's teams on OStats: one click of the player on the spy table's send button. */
export async function osyncSendSpy(deps: OsyncDeps, e: SpyEntry): Promise<{ ok: boolean; message: string }> {
  const token = deps.store.get<string>(OSYNC_TOKEN_KEY, '');
  const universe = osyncUniverse(deps.host);
  if (!token) return { ok: false, message: 'no-token' };
  if (!universe || !e.id || !(e.playerId > 0)) return { ok: false, message: 'report' };
  try {
    const res = await deps.guard.request(`${OSTATS_SYNC_BASE}ingest/spy-report`, 'user-sync', {
      method: 'POST',
      headers: authed(token, JSON_TYPE),
      body: JSON.stringify({ universe_code: universe, events: [spyEvent(universe, e)] }),
    });
    if (res.status === 401) deps.store.delete(OSYNC_TOKEN_KEY);
    if (!res.ok) {
      const data = (await res.json().catch(() => null)) as { message?: unknown } | null;
      return { ok: false, message: res.status === 401 ? 'no-token' : messageOf(data?.message) || `HTTP ${res.status}` };
    }
    const now = deps.now?.() ?? Date.now();
    const all = { ...deps.store.get<Record<string, number>>(OSYNC_SENT_KEY, {}), [e.id]: now };
    deps.store.set(OSYNC_SENT_KEY, Object.fromEntries(Object.entries(all).sort((a, b) => a[1] - b[1]).slice(-SENT_MAX)));
    return { ok: true, message: '' };
  } catch (err) {
    return { ok: false, message: err instanceof Error ? err.message : String(err) };
  }
}

/* ---------- The systems the player opens in the galaxy ---------- */

/** The player accepted that the galaxy goes to OStats (see the COMPLIANCE note above). */
export const OSYNC_GALAXY_OK = 'ostatsSync.galaxyOk';
export const osyncGalaxyOn = (store: Store): boolean => osyncConnected(store) && store.get<boolean>(OSYNC_GALAXY_OK, false);

/** What became of the last upload, for Settings › Team. */
export const OSYNC_GALAXY_LAST = 'ostatsSync.galaxyLast';
export interface OsyncGalaxyLast {
  at: number;
  /** The newest system of the upload, "g:s", and how many went with it. */
  system: string;
  systems: number;
  /** HTTP status (0 = no answer) and how long OStats took to answer (ms). */
  status: number;
  took: number;
  message: string;
}

/** OStats takes 500 events a call; a system is at most 15. */
const SYSTEMS_PER_CALL = 33;
/** Systems kept while OStats does not answer (the oldest go first). */
const SYSTEMS_WAITING = 99;

const minutesOf = (a: Activity): number => (a === '*' ? 0 : a ?? 60);

/**
 * One drawn system as OStats' galaxy events, in the shape its own script sends: every position, the empty ones too
 * (the team sees a planet that went). Left out: the player's own planets, and the game's administrators.
 */
export function galaxyEvents(universe: string, s: Pick<GalaxySystem, 'galaxy' | 'system' | 'rows'>, own: ReadonlySet<number>, at: number): Record<string, unknown>[] {
  const out: Record<string, unknown>[] = [];
  for (const r of s.rows) {
    if (r.position < 1 || r.position > 15 || r.statuses.includes('admin')) continue;
    const base = { universe_code: universe, timestamp_iso: new Date(at).toISOString(), coordinates: `${s.galaxy}:${s.system}:${r.position}` };
    if (!r.planetId && !r.playerId) {
      out.push({ ...base, player_id: 0 });
      continue;
    }
    // The game names no owner on the player's own planets: neither theirs nor empty, never sent.
    if (!r.planetId || !r.playerId || own.has(r.planetId)) continue;
    out.push({
      ...base,
      player_id: r.playerId,
      player_name: r.playerName,
      ...(r.alliance ? { alliance_tag: r.alliance } : {}),
      ...(r.planetName ? { planet_name: r.planetName } : {}),
      has_moon: !!r.moonId,
      ...(r.debris ? { debris: { total: debrisTotal(r.debris) } } : {}),
      player_status: r.statuses.map((x) => `status_abbr_${x}`).sort().join(' '),
      player_status_known: true,
      activity_min: minutesOf(r.activity.planet),
      ...(r.moonId ? { moon_activity_min: minutesOf(r.activity.moon) } : {}),
    });
  }
  return out;
}

interface GalaxyQueue {
  busy: boolean;
  /** System → its events: a system opened again replaces its older reading. */
  waiting: Map<string, Record<string, unknown>[]>;
}
const queues = new WeakMap<Store, GalaxyQueue>();

/**
 * Sends a system just drawn, at once. While a call is under way the next systems wait and go together in the one
 * after it: scrolling fast makes few calls, never a timer. What OStats could not take (no answer, too many calls, its
 * own error) goes with the next system the player opens; what it refuses is dropped.
 */
export async function osyncSendGalaxy(deps: OsyncDeps, s: Pick<GalaxySystem, 'galaxy' | 'system' | 'rows'>, own: ReadonlySet<number>, at: number): Promise<void> {
  const { store, guard } = deps;
  const universe = osyncUniverse(deps.host);
  if (!universe || !guard.canReachOstatsSync || !osyncGalaxyOn(store)) return;
  const events = galaxyEvents(universe, s, own, at);
  if (!events.length) return;
  const q = queues.get(store) ?? { busy: false, waiting: new Map() };
  queues.set(store, q);
  const system = `${s.galaxy}:${s.system}`;
  q.waiting.delete(system);
  q.waiting.set(system, events);
  while (q.waiting.size > SYSTEMS_WAITING) q.waiting.delete(q.waiting.keys().next().value!);
  if (q.busy) return;
  q.busy = true;
  try {
    while (q.waiting.size && osyncGalaxyOn(store)) {
      // The newest first: what is on screen never waits behind what an outage left.
      const batch = [...q.waiting].slice(-SYSTEMS_PER_CALL);
      for (const [k] of batch) q.waiting.delete(k);
      const from = performance.now();
      let status = 0;
      let message = '';
      try {
        const res = await guard.request(`${OSTATS_SYNC_BASE}ingest/galaxy-scan`, 'user-browse', {
          method: 'POST',
          headers: authed(store.get<string>(OSYNC_TOKEN_KEY, ''), JSON_TYPE),
          body: JSON.stringify({ universe_code: universe, events: batch.flatMap(([, e]) => e) }),
        });
        status = res.status;
        if (!res.ok) message = messageOf(((await res.json().catch(() => null)) as { message?: unknown } | null)?.message);
      } catch (e) {
        message = e instanceof Error ? e.message : String(e);
      }
      // Disconnected while it was under way: nothing about it is kept.
      if (!osyncConnected(store)) break;
      store.set(OSYNC_GALAXY_LAST, { at: deps.now?.() ?? Date.now(), system: batch.at(-1)![0], systems: batch.length, status, took: Math.round(performance.now() - from), message } satisfies OsyncGalaxyLast);
      if (status === 401) store.delete(OSYNC_TOKEN_KEY);
      else if (status === 0 || status === 408 || status === 429 || status >= 500) {
        // Back in the queue, before what came meanwhile and never over a newer reading of the same system.
        const newer = q.waiting;
        q.waiting = new Map([...batch.filter(([k]) => !newer.has(k)), ...newer]);
        break;
      }
    }
    if (!osyncConnected(store)) q.waiting.clear();
  } finally {
    q.busy = false;
  }
}
