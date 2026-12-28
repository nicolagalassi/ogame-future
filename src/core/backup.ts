/**
 * Backup of everything Future keeps (all universes and players of this install).
 *
 * COMPLIANCE (AGENTS.md §1.9): the file is built and read in the browser; it goes only
 * where the player saves it. No network call is involved.
 */
import type { KeyValueStore } from './storage';
import { ERRORS_KEY } from './errors';

const PREFIX = 'future:';
const VERSION = 1;
/**
 * Never written to a file the player may share: PTRE's team key (data/ptre TEAM_KEY) opens the whole
 * team's data, like a password (AGENTS.md §1.9). 'ostats.key' is the OStats API key that 0.3.222 let
 * the player save (removed in 0.3.223): it may still sit in their storage, so it stays out of backups too.
 */
// 'ostatsSync.token': this device's OStats Sync token (data/ostats-sync), one per device, never copied to another.
// 'sync.state': the device sync's code (data/device-sync), which opens the player's synced data; 'sync.lock' and 'sync.off' (what it keeps out of the sync) are about this device.
export const SECRETS = ['ptre.teamKey', 'ostats.key', 'ostatsSync.token', 'sync.state', 'sync.lock', 'sync.inbox', 'sync.off', 'sync.read'];
// 'future:sync.inbox:…': values from the other devices waiting to be joined here (data/device-sync).
// 'future:sync.dirty:…': keys written since the last sync, for this device only; 'sync.gone' and 'sync.kept': what was deleted here, and copies of it.
const secret = (key: string) => SECRETS.some((s) => key.endsWith(`:${s}`)) || ['inbox', 'dirty', 'gone', 'kept'].some((s) => key.startsWith(`future:sync.${s}:`));
/** About this device, not the account: Future's errors (core/errors) neither leave in a file nor arrive from one. */
// 'exp.recent': the journal's last days, worked out again from the journal (data/recent-journal).
const deviceOnly = (key: string) => key === `${PREFIX}${ERRORS_KEY}` || key.endsWith(':exp.recent');

export interface BackupFile {
  app: 'future';
  version: number;
  at: number;
  data: Record<string, unknown>;
}

export function exportBackup(kv: KeyValueStore, now: number): BackupFile {
  const data: Record<string, unknown> = {};
  for (const key of kv.keys().filter((k) => k.startsWith(PREFIX) && !secret(k) && !deviceOnly(k)).sort()) data[key] = kv.get(key, null);
  return { app: 'future', version: VERSION, at: now, data };
}

/** Future's own keys of a parsed backup file, or null when it is not one. */
function dataOf(file: Partial<BackupFile> | null): Record<string, unknown> | null {
  if (!file || file.app !== 'future' || file.version !== VERSION || !file.data || typeof file.data !== 'object' || Array.isArray(file.data)) return null;
  // Only Future's own keys: a hand-edited file cannot write anything else into the storage.
  return Object.fromEntries(Object.entries(file.data).filter(([k]) => k.startsWith(PREFIX) && !deviceOnly(k)));
}

/** What a stored key becomes when the file brings `theirs` (engines/merge joins the statistics record by record). */
export type MergeValue = (key: string, mine: unknown, theirs: unknown) => unknown;

/**
 * Writes a backup back. Keys missing from the file stay as they are; a key in both gets what `merge`
 * makes of the two (by default the file's value). `only`: the keys to take (another device's statistics),
 * the others are left out. Returns the keys written.
 */
export function importBackup(kv: KeyValueStore, text: string, merge: MergeValue = (_key, _mine, theirs) => theirs, only?: (key: string) => boolean): number {
  let file: Partial<BackupFile>;
  try { file = JSON.parse(text) as Partial<BackupFile>; } catch { throw new Error('backup: not JSON'); }
  const data = dataOf(file);
  if (!data) throw new Error('backup: not a Future backup');
  const entries = Object.entries(data).filter(([key]) => !only || only(key));
  for (const [key, value] of entries) kv.set(key, merge(key, kv.get<unknown>(key, undefined), value));
  return entries.length;
}

export const backupFileName = (now: number) => `future-backup-${new Date(now).toISOString().slice(0, 10)}.json`;

/** Saves the backup as a file through the browser's own download (no network). */
export function downloadBackup(doc: Document, kv: KeyValueStore, now: number): number {
  const file = exportBackup(kv, now);
  const url = URL.createObjectURL(new Blob([JSON.stringify(file)], { type: 'application/json' }));
  const a = doc.createElement('a');
  a.href = url;
  a.download = backupFileName(now);
  doc.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 0); // not a game action: frees the local file URL
  return Object.keys(file.data).length;
}
