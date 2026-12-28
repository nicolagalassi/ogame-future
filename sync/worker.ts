/**
 * Future's sync server (future-sync.ovalue.net): a Worker in front of one Durable Object per vault.
 *
 * POST   /v1/vault/{id}/sync   what a device changed, back what the others changed (sync/vault.ts)
 * DELETE /v1/vault/{id}        everything of the vault, on the player's «Delete from the server»
 *
 * The vault id is derived from the player's sync code on the device; the data is encrypted there with a key
 * the server never gets. Answers only the game's pages (CORS), never with cookies, and logs nothing of a body.
 */
import { DurableObject } from 'cloudflare:workers';
import { parseRequest, Vault, VaultError, type Sql } from './vault';

interface Env {
  VAULTS: { idFromName(name: string): unknown; get(id: unknown): { fetch(req: Request): Promise<Response> } };
  /** Requests per address and minute (wrangler.jsonc): a device syncs every few minutes, and at each reading of new reports (20 a minute at most, core/guard REPORTS_PER_MINUTE). */
  PER_ADDRESS: { limit(o: { key: string }): Promise<{ success: boolean }> };
}

/** The game's pages: https://s<number>-<language>.ogame.gameforge.com. */
const GAME_ORIGIN = /^https:\/\/s\d{1,4}-[a-z]{2,3}\.ogame\.gameforge\.com$/;
const VAULT_PATH = /^\/v1\/vault\/([0-9a-f]{32})(\/sync)?$/;
/** A whole first upload of a large account fits; more is refused before it is read. */
const MAX_BODY = 48_000_000;
/** A vault nobody has synced for a year is deleted: the data stays on the devices. */
const IDLE_FOR = 365 * 24 * 3600 * 1000;

function cors(origin: string | null): Record<string, string> {
  if (!origin || !GAME_ORIGIN.test(origin)) return {};
  return { 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Methods': 'POST, DELETE', 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Max-Age': '86400', Vary: 'Origin' };
}

const json = (body: unknown, status: number, headers: Record<string, string>) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...headers } });

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);
    const headers = cors(req.headers.get('Origin'));
    if (req.method === 'OPTIONS') return new Response(null, { status: headers['Access-Control-Allow-Origin'] ? 204 : 403, headers });
    if (url.pathname === '/') return new Response('Future sync\n', { headers: { 'Content-Type': 'text/plain' } });
    const m = VAULT_PATH.exec(url.pathname);
    const ok = m && ((req.method === 'POST' && m[2]) || (req.method === 'DELETE' && !m[2]));
    if (!m || !ok) return json({ error: 'not found' }, 404, headers);
    if (Number(req.headers.get('Content-Length') ?? 0) > MAX_BODY) return json({ error: 'too large' }, 413, headers);
    const address = req.headers.get('CF-Connecting-IP') ?? 'unknown';
    if (!(await env.PER_ADDRESS.limit({ key: address })).success) return json({ error: 'slow down' }, 429, { ...headers, 'Retry-After': '60' });
    const res = await env.VAULTS.get(env.VAULTS.idFromName(m[1] as string)).fetch(req);
    return new Response(res.body, { status: res.status, headers: { ...Object.fromEntries(res.headers), ...headers } });
  },
};

export class SyncVault extends DurableObject {
  async fetch(req: Request): Promise<Response> {
    const storage = this.ctx.storage as unknown as { sql: Sql; transactionSync<T>(fn: () => T): T; deleteAll(): Promise<void>; setAlarm(at: number): Promise<void>; deleteAlarm(): Promise<void> };
    if (req.method === 'DELETE') {
      await storage.deleteAlarm();
      await storage.deleteAll();
      return json({ ok: true }, 200, {});
    }
    try {
      const text = await req.text();
      if (text.length > MAX_BODY) throw new VaultError(413, 'too large');
      const body = parseRequest(JSON.parse(text));
      const vault = new Vault(storage.sql);
      const answer = storage.transactionSync(() => vault.sync(body));
      await storage.setAlarm(Date.now() + IDLE_FOR);
      return json(answer, 200, {});
    } catch (e) {
      if (e instanceof VaultError) return json({ error: e.message }, e.status, {});
      if (e instanceof SyntaxError) return json({ error: 'bad json' }, 400, {});
      throw e;
    }
  }

  /** A year without a sync: the vault goes. */
  async alarm(): Promise<void> {
    await (this.ctx.storage as unknown as { deleteAll(): Promise<void> }).deleteAll();
  }
}
