/**
 * Marks the player puts on other players (a flag and a note), as OGLight's pinned players.
 * (Coloured planets existed until 2026-11-11; Nicola had them removed: stored ones are ignored.)
 * Pure functions over Future's own stored data: no DOM, no network.
 */

/**
 * Player flags, in the order the picker shows them. 'ptre' is the team's target list on PTRE (synced with a
 * click in the side bar, as OGLight's «ptre» pin): offered only while a PTRE team key is saved. 'ostats' is the
 * same for the player's OStats Sync teams (their target notes, brought with a click): offered only when connected.
 * The two are kept apart, so one service's list never goes to the other.
 */
export const FLAGS = ['watch', 'target', 'danger', 'friend', 'ptre', 'ostats'] as const;
export type Flag = (typeof FLAGS)[number];
/**
 * Flags that existed until 1.14.0 ('farm', 'trade'; Nicola had them removed): a player stored with one reads
 * as a target. Any other unknown flag reads as 'watch'.
 */
const RETIRED: Record<string, Flag> = { farm: 'target', trade: 'target' };
export const asFlag = (f: unknown): Flag => ((FLAGS as readonly unknown[]).includes(f) ? (f as Flag) : RETIRED[String(f)] ?? 'watch');
/** The longest note kept. */
export const NOTE_MAX = 500;

export interface PlayerMark {
  flag: Flag;
  name: string;
  at: number;
  /** The player's own words about this one (kept locally, like the flag). */
  note?: string;
}

export interface Marks {
  players: Record<string, PlayerMark>;
  /** Players opened in the targets window, newest first. */
  recent: { id: number; name: string }[];
  lastFlag: Flag;
}

export const MARKS_KEY = 'marks';
export const RECENT_MAX = 30;
export const EMPTY_MARKS: Marks = { players: {}, recent: [], lastFlag: 'watch' };

/** Stored marks, players and recent ones only (old coloured planets in the store are left out); retired flags read as today's. */
export const loadMarks = (stored: Partial<Marks> | null): Marks => ({
  players: Object.fromEntries(Object.entries(stored?.players ?? {}).map(([id, p]) => [id, FLAGS.includes(p.flag) ? p : { ...p, flag: asFlag(p.flag) }])),
  recent: [...(stored?.recent ?? [])],
  lastFlag: stored?.lastFlag ? asFlag(stored.lastFlag) : EMPTY_MARKS.lastFlag,
});

/** Sets (or clears with null) a player's flag; a set flag becomes the one shift+click repeats. */
export function flagPlayer(m: Marks, id: number, name: string, flag: Flag | null, now: number): Marks {
  const players = { ...m.players };
  if (flag) players[String(id)] = { ...players[String(id)], flag, name: name || players[String(id)]?.name || '', at: now };
  else delete players[String(id)];
  return { ...m, players, lastFlag: flag ?? m.lastFlag };
}

/** The players with the PTRE flag, as PTRE's target list takes them. */
export const ptreTargets = (m: Marks): { id: number; pseudo: string }[] =>
  Object.entries(m.players).filter(([, p]) => p.flag === 'ptre').map(([id, p]) => ({ id: Number(id), pseudo: p.name }));

/**
 * The team's targets back from PTRE: a player with no flag of the player's own gets the PTRE flag (as
 * OGLight does); every one already flagged keeps its flag and takes PTRE's name for it.
 */
export function mergePtreTargets(m: Marks, targets: { id: number; name: string }[], now: number): { marks: Marks; added: number } {
  const players = { ...m.players };
  let added = 0;
  for (const { id, name } of targets) {
    if (!(id > 0)) continue;
    const mine = players[String(id)];
    if (mine) {
      if (name && mine.name !== name) players[String(id)] = { ...mine, name };
    } else {
      players[String(id)] = { flag: 'ptre', name, at: now };
      added++;
    }
  }
  return { marks: { ...m, players }, added };
}

/** A team target from OStats Sync: the player, the name it gave, the team's note (may be empty). */
export interface OsyncTarget {
  id: number;
  name: string;
  note: string;
}

/**
 * The team's targets back from OStats Sync. A player with no flag of the player's own gets the OStats flag; one
 * already flagged keeps its flag and takes the name. A team note fills an empty note here; a note already
 * written here is never overwritten, a different one is only counted (`differ`).
 */
export function mergeOsyncTargets(m: Marks, targets: OsyncTarget[], now: number): { marks: Marks; added: number; notes: number; differ: number } {
  const players = { ...m.players };
  let added = 0;
  let notes = 0;
  let differ = 0;
  for (const { id, name, note } of targets) {
    if (!(id > 0)) continue;
    const key = String(id);
    const mine = players[key];
    const next: PlayerMark = mine ? { ...mine, ...(name && mine.name !== name ? { name } : {}) } : { flag: 'ostats', name, at: now };
    if (!mine) added++;
    const text = note.trim().slice(0, NOTE_MAX);
    if (text) {
      if (!next.note) {
        next.note = text;
        notes++;
      } else if (next.note !== text) differ++;
    }
    players[key] = next;
  }
  return { marks: { ...m, players }, added, notes, differ };
}

/** Writes (or clears) the note of a flagged player; a player without a flag has no note. */
export function notePlayer(m: Marks, id: number, note: string): Marks {
  const mark = m.players[String(id)];
  if (!mark) return m;
  const next = { ...mark };
  const text = note.trim().slice(0, NOTE_MAX);
  if (text) next.note = text;
  else delete next.note;
  return { ...m, players: { ...m.players, [String(id)]: next } };
}

/**
 * Names as the game shows them now (galaxy rows, a player's card): flagged and recent players take a new
 * name the player chose since. Null when no name changed (no write needed).
 */
export function renamePlayers(m: Marks, seen: Iterable<readonly [number, string]>): Marks | null {
  let next: Marks | null = null;
  for (const [id, name] of seen) {
    if (!id || !name) continue;
    const mark = (next ?? m).players[String(id)];
    const recentAt = (next ?? m).recent.findIndex((r) => r.id === id && r.name !== name);
    if (mark && mark.name !== name) {
      next ??= { ...m, players: { ...m.players }, recent: [...m.recent] };
      next.players[String(id)] = { ...mark, name };
    }
    if (recentAt >= 0) {
      next ??= { ...m, players: { ...m.players }, recent: [...m.recent] };
      next.recent[recentAt] = { id, name };
    }
  }
  return next;
}

export function rememberRecent(m: Marks, id: number, name: string): Marks {
  return { ...m, recent: [{ id, name }, ...m.recent.filter((r) => r.id !== id)].slice(0, RECENT_MAX) };
}

/**
 * One-time move of the data Future kept before 2026-11-06: rivals become players to watch (the old
 * galaxy targets went with the coloured planets). Returns null when there is nothing to move.
 */
export function migrateOld(m: Marks, old: { targets: { coords: string; planet: string; player: string; at: number }[]; rivals: { id: number; name: string; at: number }[] }): Marks | null {
  if (!old.rivals.length) return null;
  let next = m;
  for (const r of old.rivals) if (!next.players[String(r.id)]) next = flagPlayer(next, r.id, r.name, 'watch', r.at);
  return { ...next, lastFlag: m.lastFlag };
}
