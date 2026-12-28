/**
 * «Check for updates» in Settings › Data: the version published on Greasy Fork, read when the player asks.
 * COMPLIANCE (AGENTS.md §1.3): one call per click, never on its own, on a timer or at page load. Nothing is
 * installed from here: the link opens the script's own page, where the userscript manager asks the player.
 */
import { SCRIPT_INFO_URL, type NetworkGuard } from '../core/guard';

/** The script as Greasy Fork serves it: opening it shows the userscript manager's install page. */
export const SCRIPT_URL = 'https://update.greasyfork.org/scripts/609808/Future.user.js';

/** The published version (X.Y.Z). Rejects when Greasy Fork does not answer with one. */
export async function publishedVersion(guard: NetworkGuard): Promise<string> {
  const res = await guard.request(SCRIPT_INFO_URL, 'user-sync', { cache: 'no-store', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(15_000) });
  const { version } = (await res.json()) as { version?: unknown };
  if (!res.ok || typeof version !== 'string' || !/^\d+\.\d+\.\d+$/.test(version)) throw new Error(`no version (${res.status})`);
  return version;
}
