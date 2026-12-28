// @vitest-environment node
import { DatabaseSync } from 'node:sqlite';
import { ACCOUNTS_KEY } from '../src/engines/sync-plan';
import { describe, expect, it, vi } from 'vitest';
import { NetworkGuard, REPORTS_PER_MINUTE } from '../src/core/guard';
import { exportBackup } from '../src/core/backup';
import { MemoryStore } from '../src/core/storage';
import { accountsHere, applyInbox, chooseAccount, choosePart, partsOff, inboxNames, followOpenAccount, forgetAccount, hiddenName, joinSync, leaveSync, loadSyncState, markWrites, MARK_PREFIX, newCode, parseCode, runSync, seal, startSync, syncAfterReading, SYNC_EVERY, SYNC_STATE_KEY, syncDue, unseal, vaultKeys } from '../src/data/device-sync';
import { parseRequest, Vault, type Sql } from '../sync/vault';
import { Store } from '../src/core/storage';
import { noteErased } from '../src/engines/erased';
import { removedAt, restoreRemoved } from '../src/data/device-sync';

const GAME = 'https://s1-it.ogame.gameforge.com';
const NS = 'future:s1-it.ogame.gameforge.com:42:';

/** The sync server as the Worker runs it (sync/worker.ts), one vault per id, on Node's SQLite. */
function server() {
  const vaults = new Map<string, Vault>();
  const bodies: string[] = [];
  const fetchImpl = async (url: string, init?: RequestInit): Promise<Response> => {
    const m = /vault\/([0-9a-f]{32})(\/sync)?$/.exec(url)!;
    if (init?.method === 'DELETE') {
      vaults.delete(m[1]!);
      return new Response('{"ok":true}');
    }
    if (!vaults.has(m[1]!)) {
      const db = new DatabaseSync(':memory:');
      const sql: Sql = { exec: (q, ...b) => { const rows = db.prepare(q).all(...b) as Record<string, unknown>[]; return { toArray: () => rows }; } };
      vaults.set(m[1]!, new Vault(sql));
    }
    bodies.push(String(init?.body));
    return new Response(JSON.stringify(vaults.get(m[1]!)!.sync(parseRequest(JSON.parse(String(init?.body))))));
  };
  return { fetchImpl, bodies, vaults };
}

function device(srv: ReturnType<typeof server>, t0 = 1_000_000) {
  const kv = markWrites(new MemoryStore());
  const guard = new NetworkGuard(srv.fetchImpl, GAME);
  let now = t0;
  return { kv, guard, now: () => now, tick: (ms: number) => (now += ms) };
}

describe('sync code', () => {
  it('five groups of five, read back however it is typed, a typo caught', () => {
    const code = newCode(() => new Uint8Array(15).fill(7));
    expect(code).toMatch(/^[0-9A-Z]{5}(-[0-9A-Z]{5}){4}$/);
    expect(parseCode(code.toLowerCase().replace(/-/g, ' '))).toBe(code);
    expect(parseCode(code.replace(/0/g, 'O'))).toBe(code);
    const typo = code.slice(0, 3) + (code[3] === 'A' ? 'B' : 'A') + code.slice(4);
    expect(parseCode(typo)).toBeNull();
    expect(parseCode('too short')).toBeNull();
    expect(newCode()).not.toBe(newCode());
  });

  it('the same code gives every device the same vault and keys; another code cannot read it', async () => {
    const code = newCode();
    const [a, b, other] = await Promise.all([vaultKeys(code), vaultKeys(code), vaultKeys(newCode())]);
    expect(a.id).toMatch(/^[0-9a-f]{32}$/);
    expect(b.id).toBe(a.id);
    expect(await hiddenName(b, 'future:x')).toBe(await hiddenName(a, 'future:x'));
    const blob = await seal(a, 'future:x', { secret: 'Orion' });
    expect(blob).not.toContain('Orion');
    expect(await unseal(b, blob)).toEqual({ n: 'future:x', v: { secret: 'Orion' } });
    expect(await unseal(other, blob)).toBeNull();
    expect(await unseal(a, 'garbage')).toBeNull();
  });
});

describe('device sync', () => {
  it('the phone joins with the PC\'s code: it gets the PC\'s data, both keep every expedition, secrets stay home', async () => {
    const srv = server();
    const pc = device(srv);
    const phone = device(srv);
    pc.kv.set(`${NS}exp.journal`, { r1: { at: 1, kind: 'exp' } });
    pc.kv.set(`${NS}fleet.settings`, { speed: 7 });
    pc.kv.set(`${NS}ptre.teamKey`, 'TE-AM-KEY');
    phone.kv.set(`${NS}exp.journal`, { r2: { at: 2, kind: 'exp' } });
    phone.kv.set(`${NS}fleet.settings`, { speed: 3 });

    expect((await startSync(pc)).ok).toBe(true);
    const code = loadSyncState(pc.kv)!.code;
    // How long it took and how much went, for Settings.
    const timed = loadSyncState(pc.kv)!;
    expect(timed.took).toBeGreaterThanOrEqual(0);
    expect(timed.bytes).toBeGreaterThan(0);
    // Where the time went on this device, by kind of work, and the longest step no pause could split.
    expect(Object.keys(timed.phases!).sort()).toEqual(['crypto', 'hash', 'longest', 'merge', 'read', 'worst', 'write']);
    expect(timed.phases!.longest).toBeGreaterThanOrEqual(0);
    const joined = await joinSync(phone, code);
    expect(joined.ok).toBe(true);
    // The phone: both expeditions, the PC's settings (they were there first), never the PC's team key.
    expect(phone.kv.get(`${NS}exp.journal`, {})).toEqual({ r1: { at: 1, kind: 'exp' }, r2: { at: 2, kind: 'exp' } });
    expect(phone.kv.get(`${NS}fleet.settings`, {})).toEqual({ speed: 7 });
    expect(phone.kv.get(`${NS}ptre.teamKey`, null)).toBeNull();
    // Nothing readable reached the server.
    expect(srv.bodies.join('')).not.toMatch(/TE-AM-KEY|exp\.journal|speed|s1-it/);

    // The joined journal went up from the phone with the join; the PC takes it on its next sync.
    expect(joined.sent).toBeGreaterThan(0);
    expect(syncDue(phone.kv, phone.now())).toBe(false);
    pc.tick(SYNC_EVERY);
    expect(syncDue(pc.kv, pc.now())).toBe(true);
    await runSync(pc, 'page-load');
    expect(Object.keys(pc.kv.get(`${NS}exp.journal`, {})).sort()).toEqual(['r1', 'r2']);
  });

  it('the device that joins sends its own data in the same click, not on a later page', async () => {
    const srv = server();
    const pc = device(srv);
    const phone = device(srv);
    const fresh = device(srv);
    pc.kv.set(`${NS}exp.journal`, { r1: { at: 1, kind: 'exp' } });
    phone.kv.set(`${NS}exp.journal`, { r2: { at: 2, kind: 'raid' } });
    phone.kv.set(`${NS}planner`, { goal: 'moon' });
    await startSync(pc);
    const joined = await joinSync(phone, loadSyncState(pc.kv)!.code);
    // What the phone had is on the server before the phone loads another page.
    expect(joined.sent).toBeGreaterThanOrEqual(2);
    expect(syncDue(phone.kv, phone.now())).toBe(false);
    await joinSync(fresh, loadSyncState(pc.kv)!.code);
    expect(Object.keys(fresh.kv.get(`${NS}exp.journal`, {})).sort()).toEqual(['r1', 'r2']);
    expect(fresh.kv.get(`${NS}planner`, null)).toEqual({ goal: 'moon' });
  });

  it('only the accounts chosen with the code travel; an account a device chose later comes and goes on every device, none deleted', async () => {
    const srv = server();
    const pc = device(srv);
    const phone = device(srv);
    const NOW = 'future:s284-it.ogame.gameforge.com:7:';
    const OLD = 'future:s269-it.ogame.gameforge.com:7:';
    const PHONE_ONLY = 'future:s280-it.ogame.gameforge.com:7:';
    pc.kv.set(`${NOW}exp.journal`, { a: { at: 1, kind: 'exp' } });
    pc.kv.set(`${OLD}exp.journal`, { old: { at: 1, kind: 'exp' } });
    pc.kv.set('future:news.seen', '1.31.0');
    phone.kv.set(`${NOW}exp.journal`, { b: { at: 2, kind: 'raid' } });
    phone.kv.set(`${PHONE_ONLY}exp.journal`, { c: { at: 3, kind: 'exp' } });
    expect(accountsHere(pc.kv)).toEqual(['s269-it.ogame.gameforge.com:7', 's284-it.ogame.gameforge.com:7']);

    await startSync(pc, ['s284-it.ogame.gameforge.com:7']);
    await joinSync(phone, loadSyncState(pc.kv)!.code);
    // The phone: the chosen account joined, the old universe never came, its own other universe stays home.
    expect(Object.keys(phone.kv.get(`${NOW}exp.journal`, {})).sort()).toEqual(['a', 'b']);
    expect(phone.kv.get(`${OLD}exp.journal`, null)).toBeNull();
    expect(phone.kv.get('future:news.seen', null)).toBe('1.31.0');
    pc.tick(SYNC_EVERY);
    await runSync(pc, 'page-load');
    expect(pc.kv.get(`${PHONE_ONLY}exp.journal`, null)).toBeNull();

    // The phone adds its other universe: it goes up and reaches the PC.
    chooseAccount(phone.kv, 's280-it.ogame.gameforge.com:7', true);
    // Everything is read again from the start, but what the phone already has is not news: no reload for it.
    expect(await runSync(phone, 'user-sync')).toMatchObject({ ok: true, got: 0 });
    pc.tick(SYNC_EVERY);
    await runSync(pc, 'page-load');
    expect(pc.kv.get(`${PHONE_ONLY}exp.journal`, null)).toEqual({ c: { at: 3, kind: 'exp' } });

    // The PC leaves it out again: both keep what they have, nothing more travels, nothing is deleted.
    chooseAccount(pc.kv, 's280-it.ogame.gameforge.com:7', false);
    await runSync(pc, 'user-sync');
    phone.tick(SYNC_EVERY);
    await runSync(phone, 'page-load');
    phone.kv.set(`${PHONE_ONLY}exp.journal`, { c: { at: 3, kind: 'exp' }, d: { at: 4, kind: 'exp' } });
    expect((await runSync(phone, 'user-sync')).sent).toBe(0);
    pc.tick(SYNC_EVERY);
    await runSync(pc, 'page-load');
    expect(pc.kv.get(`${PHONE_ONLY}exp.journal`, null)).toEqual({ c: { at: 3, kind: 'exp' } });
    expect(Object.keys(phone.kv.get(`${PHONE_ONLY}exp.journal`, {}))).toEqual(['c', 'd']);
  });

  it('an old universe deleted on one device stays on the others; the account open on the page joins the sync unless left out', async () => {
    const srv = server();
    const pc = device(srv);
    const phone = device(srv);
    const ACC = 's284-it.ogame.gameforge.com:7';
    pc.kv.set(`future:${ACC}:exp.journal`, { a: { at: 1, kind: 'exp' } });
    pc.kv.set(`future:${ACC}:marks`, { players: { p: { c: 'red' } } });
    await startSync(pc);
    await joinSync(phone, loadSyncState(pc.kv)!.code);
    expect(forgetAccount(pc.kv, ACC)).toBe(2);
    expect(accountsHere(pc.kv)).toEqual([]);
    await runSync(pc, 'user-sync');
    phone.tick(SYNC_EVERY);
    await runSync(phone, 'page-load');
    expect(phone.kv.get(`future:${ACC}:exp.journal`, null)).toEqual({ a: { at: 1, kind: 'exp' } });
    expect(phone.kv.get(`future:${ACC}:marks`, null)).toEqual({ players: { p: { c: 'red' } } });

    // Opening a page of an account: a new one is followed, one left out stays out, nothing without sync on.
    followOpenAccount(phone.kv, 's290-it.ogame.gameforge.com:7');
    followOpenAccount(phone.kv, ACC);
    const accounts = phone.kv.get<Record<string, boolean>>('future:synced.accounts', {});
    expect(accounts['s290-it.ogame.gameforge.com:7']).toBe(true);
    expect(accounts[ACC]).toBe(false);
    const off = device(srv);
    followOpenAccount(off.kv, ACC);
    expect(off.kv.get('future:synced.accounts', null)).toBeNull();
  });

  it('a device joins a vault made before the choice of universes, or one that never saw its universe: its open account goes up in the same click', async () => {
    const srv = server();
    const pc = device(srv);
    const phone = device(srv);
    const CEL = 's284-it.ogame.gameforge.com:7';
    pc.kv.set('future:news.seen', '1.31.0');
    // Made before the choice of universes: no account chosen or left out anywhere.
    await startSync(pc);
    pc.kv.delete('future:synced.accounts');
    pc.kv.set(`future:${CEL}:exp.journal`, { a: { at: 1, kind: 'exp' } });
    phone.kv.set(`future:${CEL}:exp.journal`, { b: { at: 2, kind: 'raid' } });
    const joined = await joinSync({ ...phone, open: CEL }, loadSyncState(pc.kv)!.code);
    expect(joined.ok).toBe(true);
    // The PC opens its page of the same universe: followed at once, and both journals end up on both devices.
    followOpenAccount(pc.kv, CEL);
    expect(syncDue(pc.kv, pc.now())).toBe(true);
    await runSync({ ...pc, open: CEL }, 'page-load');
    expect(Object.keys(pc.kv.get(`future:${CEL}:exp.journal`, {})).sort()).toEqual(['a', 'b']);
    phone.tick(SYNC_EVERY);
    await runSync({ ...phone, open: CEL }, 'page-load');
    expect(Object.keys(phone.kv.get(`future:${CEL}:exp.journal`, {})).sort()).toEqual(['a', 'b']);
  });

  it('home PC, phone and work PC, each with data the others lack: after joining, all three have everything', async () => {
    const srv = server();
    const home = device(srv);
    const phone = device(srv);
    const work = device(srv);
    home.kv.set(`${NS}exp.journal`, { h1: { at: 1, kind: 'exp' } });
    home.kv.set(`${NS}marks`, { players: { p1: { c: 'red' } }, lastFlag: 1 });
    phone.kv.set(`${NS}exp.journal`, { m1: { at: 2, kind: 'exp' }, m2: { at: 3, kind: 'exp' } });
    phone.kv.set(`${NS}marks`, { players: { p2: { c: 'green' } }, lastFlag: 2 });
    work.kv.set(`${NS}exp.journal`, { w1: { at: 4, kind: 'exp' } });
    work.kv.set(`${NS}marks`, { players: { p3: { c: 'blue' } }, lastFlag: 3 });
    work.kv.set(`${NS}planner`, { b1: { 1: 30 } });

    await startSync(home);
    const code = loadSyncState(home.kv)!.code;
    await joinSync(phone, code);
    await runSync(phone, 'page-load');
    await joinSync(work, code);
    await runSync(work, 'page-load');
    for (const d of [home, phone]) {
      d.tick(SYNC_EVERY);
      await runSync(d, 'page-load');
    }
    for (const d of [home, phone, work]) {
      expect(Object.keys(d.kv.get(`${NS}exp.journal`, {})).sort()).toEqual(['h1', 'm1', 'm2', 'w1']);
      expect(d.kv.get<{ players: object }>(`${NS}marks`, { players: {} }).players).toEqual({ p1: { c: 'red' }, p2: { c: 'green' }, p3: { c: 'blue' } });
      expect(d.kv.get(`${NS}planner`, {})).toEqual({ b1: { 1: 30 } });
    }
  });

  it('a setting changed on one device reaches the other; nothing changed, nothing sent', async () => {
    const srv = server();
    const pc = device(srv);
    const phone = device(srv);
    pc.kv.set(`${NS}fleet.settings`, { speed: 7 });
    await startSync(pc);
    await joinSync(phone, loadSyncState(pc.kv)!.code);
    phone.kv.set(`${NS}fleet.settings`, { speed: 9 });
    expect((await runSync(phone, 'user-sync')).sent).toBe(1);
    expect((await runSync(pc, 'user-sync')).got).toBe(1);
    expect(pc.kv.get(`${NS}fleet.settings`, {})).toEqual({ speed: 9 });
    expect(await runSync(pc, 'user-sync')).toEqual({ ok: true, sent: 0, got: 0 });
    expect(syncDue(pc.kv, pc.now())).toBe(false);
  });

  it('a key deleted on one device is deleted on the other', async () => {
    const srv = server();
    const pc = device(srv);
    const phone = device(srv);
    pc.kv.set(`${NS}marks`, { players: [1] });
    await startSync(pc);
    await joinSync(phone, loadSyncState(pc.kv)!.code);
    expect(phone.kv.get(`${NS}marks`, null)).toEqual({ players: [1] });
    phone.kv.delete(`${NS}marks`);
    await runSync(phone, 'user-sync');
    await runSync(pc, 'user-sync');
    expect(pc.kv.get(`${NS}marks`, null)).toBeNull();
  });

  it('the code never goes into a backup; leaving can delete the vault, and the other device starts over', async () => {
    const srv = server();
    const pc = device(srv);
    const phone = device(srv);
    pc.kv.set(`${NS}marks`, { players: [1] });
    await startSync(pc);
    await joinSync(phone, loadSyncState(pc.kv)!.code);
    expect(JSON.stringify(exportBackup(pc.kv, 0))).not.toContain(loadSyncState(pc.kv)!.code);
    expect(await leaveSync(phone, true)).toBe(true);
    expect(loadSyncState(phone.kv)).toBeNull();
    expect(srv.vaults.size).toBe(0);
    // The PC sees the vault gone and sends everything again on its next sync.
    await runSync(pc, 'user-sync');
    expect(loadSyncState(pc.kv)!.pending).toBe(true);
    await runSync(pc, 'user-sync');
    expect(srv.vaults.size).toBe(1);
  });

  it('in the background what comes in waits for the next page load; nothing on the page changes under the player, nothing is lost', async () => {
    const srv = server();
    const pc = device(srv);
    const phone = device(srv);
    pc.kv.set(`${NS}exp.journal`, { r1: { at: 1, kind: 'exp' } });
    pc.kv.set(`${NS}fleet.settings`, { speed: 7, repeat: true });
    await startSync(pc);
    await joinSync(phone, loadSyncState(pc.kv)!.code);
    // The phone logs a raid and changes a setting.
    phone.kv.set(`${NS}exp.journal`, { r1: { at: 1, kind: 'exp' }, r2: { at: 2, kind: 'raid' } });
    phone.kv.set(`${NS}fleet.settings`, { speed: 3, repeat: true });
    phone.tick(SYNC_EVERY);
    expect((await runSync({ ...phone, background: true }, 'page-load')).sent).toBe(2);
    // The PC, in the background, while it logs an expedition of its own: its keys are not touched.
    pc.kv.set(`${NS}exp.journal`, { r1: { at: 1, kind: 'exp' }, r3: { at: 3, kind: 'exp' } });
    pc.tick(SYNC_EVERY);
    const bg = await runSync({ ...pc, background: true }, 'page-load');
    expect(bg).toMatchObject({ ok: true, got: 2 });
    expect(Object.keys(pc.kv.get(`${NS}exp.journal`, {})).sort()).toEqual(['r1', 'r3']);
    expect(pc.kv.get(`${NS}fleet.settings`, {})).toEqual({ speed: 7, repeat: true });
    expect(inboxNames(pc.kv).length).toBeGreaterThan(0);
    // Next page load: joined before Future reads anything; the PC's own expedition went up already, with its news.
    await applyInbox(pc.kv);
    expect(inboxNames(pc.kv)).toEqual([]);
    expect(Object.keys(pc.kv.get(`${NS}exp.journal`, {})).sort()).toEqual(['r1', 'r2', 'r3']);
    expect(pc.kv.get(`${NS}fleet.settings`, {})).toEqual({ speed: 3, repeat: true });
    expect(syncDue(pc.kv, pc.now())).toBe(false);
    phone.tick(SYNC_EVERY);
    await runSync({ ...phone, background: true }, 'page-load');
    await applyInbox(phone.kv);
    expect(Object.keys(phone.kv.get(`${NS}exp.journal`, {})).sort()).toEqual(['r1', 'r2', 'r3']);
    // A click writes at once: what waited aside goes in first.
    expect(await applyInbox(phone.kv)).toBeNull();
  });

  it('what was kept aside belongs to its vault: a new code or another vault never takes it; a click counts it and reloads', async () => {
    const srv = server();
    const pc = device(srv);
    const phone = device(srv);
    pc.kv.set(`${NS}exp.journal`, { r1: { at: 1, kind: 'exp' } });
    await startSync(pc);
    await joinSync(phone, loadSyncState(pc.kv)!.code);
    phone.kv.set(`${NS}exp.journal`, { r1: { at: 1, kind: 'exp' }, r2: { at: 2, kind: 'raid' } });
    await runSync(phone, 'user-sync');
    pc.tick(SYNC_EVERY);
    await runSync({ ...pc, background: true }, 'page-load');
    expect(inboxNames(pc.kv).length).toBeGreaterThan(0);
    // On that page a click: what waited is written and counted, so the page reloads with it.
    expect(await runSync(pc, 'user-sync')).toMatchObject({ ok: true, got: 1 });
    expect(Object.keys(pc.kv.get(`${NS}exp.journal`, {})).sort()).toEqual(['r1', 'r2']);

    // Kept aside again, then the vault is deleted and a new code made on the same page.
    phone.kv.set(`${NS}exp.journal`, { r1: { at: 1, kind: 'exp' }, r2: { at: 2, kind: 'raid' }, r3: { at: 3, kind: 'exp' } });
    await runSync(phone, 'user-sync');
    pc.tick(SYNC_EVERY);
    await runSync({ ...pc, background: true }, 'page-load');
    expect(inboxNames(pc.kv).length).toBeGreaterThan(0);
    await leaveSync(pc, true);
    expect(inboxNames(pc.kv)).toEqual([]);
    await startSync(pc);
    // A fresh device sees everything the PC has, with nothing of the old vault in the way.
    const fresh = device(srv);
    await joinSync(fresh, loadSyncState(pc.kv)!.code);
    expect(Object.keys(fresh.kv.get(`${NS}exp.journal`, {})).sort()).toEqual(['r1', 'r2']);
    expect(loadSyncState(pc.kv)!.pending).toBeFalsy();
  });

  it('on a page load only a slice of what was kept aside is joined, the rest on the next pages; nothing is lost', async () => {
    const srv = server();
    const pc = device(srv);
    const phone = device(srv);
    pc.kv.set(`${NS}exp.journal`, { r1: { at: 1, kind: 'exp' } });
    await startSync(pc);
    await joinSync(phone, loadSyncState(pc.kv)!.code);
    phone.kv.set(`${NS}exp.journal`, { r1: { at: 1, kind: 'exp' }, r2: { at: 2, kind: 'raid' } });
    phone.kv.set(`${NS}fleet.settings`, { speed: 3 });
    phone.kv.set(`${NS}marks`, { players: { 7: { color: 'red' } } });
    await runSync(phone, 'user-sync');
    pc.tick(SYNC_EVERY);
    expect((await runSync({ ...pc, background: true }, 'page-load')).got).toBe(3);
    // No time to spare: one value per page load.
    expect((await applyInbox(pc.kv, 0))?.left).toBe(2);
    expect(syncDue(pc.kv, pc.now())).toBe(true);
    expect((await applyInbox(pc.kv, 0))?.left).toBe(1);
    // How long the page load's joining took, for Settings.
    expect(loadSyncState(pc.kv)!.boot).toMatchObject({ n: 1 });
    expect((await applyInbox(pc.kv, 0))?.left).toBe(0);
    expect(await applyInbox(pc.kv, 0)).toBeNull();
    expect(Object.keys(pc.kv.get(`${NS}exp.journal`, {})).sort()).toEqual(['r1', 'r2']);
    expect(pc.kv.get(`${NS}fleet.settings`, {})).toEqual({ speed: 3 });
    expect(pc.kv.get(`${NS}marks`, {})).toEqual({ players: { 7: { color: 'red' } } });
    // A record logged here meanwhile goes up with the rest.
    pc.kv.set(`${NS}exp.journal`, { ...pc.kv.get(`${NS}exp.journal`, {}), r3: { at: 3, kind: 'exp' } });
    await runSync({ ...pc, background: true }, 'page-load');
    phone.tick(SYNC_EVERY);
    await runSync(phone, 'user-sync');
    expect(Object.keys(phone.kv.get(`${NS}exp.journal`, {})).sort()).toEqual(['r1', 'r2', 'r3']);
  });

  it('what 1.32.3 kept aside in one key is still joined', async () => {
    const srv = server();
    const pc = device(srv);
    const phone = device(srv);
    pc.kv.set(`${NS}exp.journal`, { r1: { at: 1, kind: 'exp' } });
    await startSync(pc);
    await joinSync(phone, loadSyncState(pc.kv)!.code);
    phone.kv.set(`${NS}exp.journal`, { r1: { at: 1, kind: 'exp' }, r2: { at: 2, kind: 'raid' } });
    await runSync(phone, 'user-sync');
    pc.tick(SYNC_EVERY);
    await runSync({ ...pc, background: true }, 'page-load');
    // As 1.32.3 left it: every value in one key.
    const name = `${NS}exp.journal`;
    pc.kv.set('future:sync.inbox', { [name]: pc.kv.get(`future:sync.inbox:${name}`, null) });
    pc.kv.delete(`future:sync.inbox:${name}`);
    expect((await applyInbox(pc.kv))?.got).toBe(1);
    expect(pc.kv.get('future:sync.inbox', null)).toBeNull();
    expect(Object.keys(pc.kv.get(name, {})).sort()).toEqual(['r1', 'r2']);
  });

  it("a click while this tab's own sync runs waits its turn; a sync turned off meanwhile never comes back on", async () => {
    const srv = server();
    const pc = device(srv);
    pc.kv.set(`${NS}exp.journal`, { r1: { at: 1, kind: 'exp' } });
    await startSync(pc);
    let open!: () => void;
    const gate = new Promise<void>((r) => (open = r));
    const held = { ...pc, guard: new NetworkGuard(async (u: string, i?: RequestInit) => { await gate; return srv.fetchImpl(u, i); }, GAME) };
    pc.tick(SYNC_EVERY);
    const bg = runSync({ ...held, background: true }, 'user-sync');
    pc.kv.set(`${NS}exp.journal`, { r1: { at: 1, kind: 'exp' }, r2: { at: 2, kind: 'exp' } });
    const click = runSync(pc, 'user-sync');
    open();
    await bg;
    expect((await click).error).toBeUndefined();
    expect(loadSyncState(pc.kv)!.pending).toBeFalsy();

    // Another tab turns the sync off while this one's is on the way: it stays off.
    let open2!: () => void;
    const gate2 = new Promise<void>((r) => (open2 = r));
    const held2 = { ...pc, guard: new NetworkGuard(async (u: string, i?: RequestInit) => { await gate2; return srv.fetchImpl(u, i); }, GAME) };
    pc.tick(SYNC_EVERY);
    const bg2 = runSync({ ...held2, background: true }, 'user-sync');
    await new Promise((r) => setTimeout(r, 5));
    pc.kv.delete(SYNC_STATE_KEY);
    open2();
    expect((await bg2).error).toBe('off');
    expect(loadSyncState(pc.kv)).toBeNull();
  });

  it('a join that only read in the background sends this device\'s data on the next sync', async () => {
    const srv = server();
    const pc = device(srv);
    const phone = device(srv);
    pc.kv.set(`${NS}exp.journal`, { r1: { at: 1, kind: 'exp' } });
    await startSync(pc);
    // The phone already had the same, and a mark of its own; its join click never finished.
    phone.kv.set(`${NS}exp.journal`, { r1: { at: 1, kind: 'exp' } });
    phone.kv.set(`${NS}marks`, { players: { 9: { color: 'blue' } } });
    phone.kv.set(ACCOUNTS_KEY, pc.kv.get(ACCOUNTS_KEY, null));
    phone.kv.set(SYNC_STATE_KEY, { code: loadSyncState(pc.kv)!.code, since: 0, base: {}, joining: true, at: 0 });
    expect((await runSync({ ...phone, background: true }, 'page-load')).got).toBe(0);
    expect(loadSyncState(phone.kv)).toMatchObject({ joining: false, pending: true });
    expect((await runSync({ ...phone, background: true }, 'page-load')).sent).toBe(1);
  });

  it('a value kept aside that cannot be joined never stops the page: it is dropped and the vault read again', async () => {
    const srv = server();
    const pc = device(srv);
    const phone = device(srv);
    pc.kv.set(`${NS}exp.journal`, { r1: { at: 1, kind: 'exp' } });
    await startSync(pc);
    await joinSync(phone, loadSyncState(pc.kv)!.code);
    phone.kv.set(`${NS}exp.journal`, { r1: { at: 1, kind: 'exp' }, r2: { at: 2, kind: 'raid' } });
    await runSync(phone, 'user-sync');
    pc.tick(SYNC_EVERY);
    await runSync({ ...pc, background: true }, 'page-load');
    const set = pc.kv.set.bind(pc.kv);
    pc.kv.set = (k: string, v: unknown) => { if (k === `${NS}exp.journal`) throw new Error('storage full'); set(k, v); };
    await expect(applyInbox(pc.kv)).resolves.toMatchObject({ got: 0, left: 0 });
    pc.kv.set = set;
    expect(inboxNames(pc.kv)).toEqual([]);
    expect(loadSyncState(pc.kv)!.since).toBe(0);
    // Read again from the start, it comes back and is joined.
    pc.tick(SYNC_EVERY);
    await runSync(pc, 'user-sync');
    expect(Object.keys(pc.kv.get(`${NS}exp.journal`, {})).sort()).toEqual(['r1', 'r2']);
  });

  it('a server that does not answer never holds the page: the sync gives up within its time, nothing written, Future goes on', async () => {
    const srv = server();
    const pc = device(srv);
    pc.kv.set(`${NS}exp.journal`, { r1: { at: 1, kind: 'exp' } });
    await startSync(pc);
    const before = JSON.stringify(loadSyncState(pc.kv)!.base);
    // The request hangs until the sync's own time is up.
    const hanging = (_url: string, init?: RequestInit) => new Promise<Response>((_, reject) => {
      init?.signal?.addEventListener('abort', () => reject(init.signal!.reason));
    });
    pc.kv.set(`${NS}exp.journal`, { r1: { at: 1, kind: 'exp' }, r2: { at: 2, kind: 'exp' } });
    const t = performance.now();
    const r = await runSync({ kv: pc.kv, guard: new NetworkGuard(hanging, GAME), now: pc.now, wait: 50 }, 'page-load');
    expect(performance.now() - t).toBeLessThan(2000);
    expect(r).toMatchObject({ ok: false, error: 'timeout' });
    expect(JSON.stringify(loadSyncState(pc.kv)!.base)).toBe(before);
    expect(pc.kv.get('future:sync.lock', null)).toBeNull();
    // The next sync, with a server that answers, sends what waited.
    pc.tick(SYNC_EVERY);
    expect((await runSync(pc, 'page-load')).sent).toBeGreaterThan(0);
  });

  it('a wrong code, a server error and a sync already under way in another tab are said, not thrown', async () => {
    const srv = server();
    const pc = device(srv);
    expect(await joinSync(pc, 'nope')).toEqual({ ok: false, sent: 0, got: 0, error: 'code' });
    expect(await runSync(pc, 'user-sync')).toEqual({ ok: false, sent: 0, got: 0, error: 'off' });
    const broken = { kv: new MemoryStore(), guard: new NetworkGuard(async () => new Response('', { status: 500 }), GAME), now: () => 5 };
    expect((await startSync(broken)).error).toBe('HTTP 500');
    expect(broken.kv.get<{ error?: string }>(SYNC_STATE_KEY, {}).error).toBe('HTTP 500');
    broken.kv.set('future:sync.lock', 4);
    expect((await runSync(broken, 'user-sync')).error).toBe('busy');
  });

  it('the guard lets the sync go while the page loads or on a click, the deletion only on a click', async () => {
    const srv = server();
    const g = new NetworkGuard(srv.fetchImpl, GAME);
    const id = '0'.repeat(32);
    await expect(g.request(`https://future-sync.ovalue.net/v1/vault/${id}`, 'page-load', { method: 'DELETE' })).rejects.toThrow('only on the player');
    await expect(g.request(`https://future-sync.ovalue.net/v1/vault/${id}/sync`, 'user-view', { method: 'POST', body: '{"since":0,"items":[]}' })).rejects.toThrow('Call refused');
    await expect(g.request('https://future-sync.ovalue.net/v1/other', 'user-sync')).rejects.toThrow('not a call');
    g.closePageLoadWindow();
    await expect(g.request(`https://future-sync.ovalue.net/v1/vault/${id}/sync`, 'page-load', { method: 'POST', body: '{"since":0,"items":[]}' })).rejects.toThrow('finished loading');
    expect((await g.request(`https://future-sync.ovalue.net/v1/vault/${id}/sync`, 'user-sync', { method: 'POST', body: '{"since":0,"items":[]}' })).ok).toBe(true);
  });

  it('the sync of a page load may finish after the page is drawn: only its own calls to the sync server, only while it runs', async () => {
    const srv = server();
    const g = new NetworkGuard(srv.fetchImpl, GAME);
    const id = '0'.repeat(32);
    const sync = () => g.request(`https://future-sync.ovalue.net/v1/vault/${id}/sync`, 'page-load', { method: 'POST', body: '{"since":0,"items":[]}' });
    const end = g.openSyncPass();
    expect(() => g.openSyncPass()).toThrow('only one');
    g.closePageLoadWindow();
    expect((await sync()).ok).toBe(true);
    // Never the game, never another service, never the deletion.
    await expect(g.request(`${GAME}/game/index.php?page=ingame&component=overview`, 'page-load')).rejects.toThrow('finished loading');
    await expect(g.request('https://ptre.chez.gg/scripts/api_get_ranks.php', 'page-load')).rejects.toThrow('finished loading');
    await expect(g.request(`https://future-sync.ovalue.net/v1/vault/${id}`, 'page-load', { method: 'DELETE' })).rejects.toThrow('only on the player');
    end();
    await expect(sync()).rejects.toThrow('finished loading');
    // Not after the page has loaded.
    expect(() => g.openSyncPass()).toThrow('only while the page loads');
  });
});

describe('a sync reads only the keys written since the last one', () => {
  it('nothing written, nothing read; a key written is read and sent; a day on, everything is read again', async () => {
    const srv = server();
    const raw = new MemoryStore();
    const pc = { ...device(srv), kv: markWrites(raw) };
    const phone = device(srv);
    pc.kv.set(`${NS}exp.journal`, { r1: { at: 1, kind: 'exp' } });
    pc.kv.set(`${NS}fleet.settings`, { speed: 7 });
    await startSync(pc);
    await joinSync(phone, loadSyncState(pc.kv)!.code);
    // Marks are this device's own: never sent, never in the way.
    expect(pc.kv.keys().some((k) => k.startsWith(MARK_PREFIX))).toBe(false);
    const read = vi.spyOn(raw, 'get');
    pc.tick(SYNC_EVERY);
    await runSync(pc, 'page-load');
    // Nothing written since: the journal is not read (nor fingerprinted) at all.
    expect(read.mock.calls.filter(([k]) => k === `${NS}exp.journal`)).toHaveLength(0);
    // Written through the store: marked, read, and sent.
    pc.kv.set(`${NS}fleet.settings`, { speed: 9 });
    expect(pc.kv.get(MARK_PREFIX + `${NS}fleet.settings`, 0)).toBeGreaterThan(0);
    pc.tick(SYNC_EVERY);
    expect((await runSync(pc, 'page-load')).sent).toBe(1);
    expect(pc.kv.get(MARK_PREFIX + `${NS}fleet.settings`, 0)).toBe(0);
    // Written where no mark is made (a tab of an older version): the daily full read finds it.
    raw.set(`${NS}exp.journal`, { r1: { at: 1, kind: 'exp' }, r9: { at: 9, kind: 'exp' } });
    pc.tick(SYNC_EVERY);
    expect((await runSync(pc, 'page-load')).sent).toBe(0);
    pc.tick(24 * 3_600_000);
    expect((await runSync(pc, 'page-load')).sent).toBe(1);
    phone.tick(25 * 3_600_000);
    await runSync(phone, 'page-load');
    expect(Object.keys(phone.kv.get(`${NS}exp.journal`, {})).sort()).toEqual(['r1', 'r9']);
    expect(phone.kv.get(`${NS}fleet.settings`, {})).toEqual({ speed: 9 });
  });

  it('a sync that fails puts its marks back; leaving the sync takes them away', async () => {
    let down = false;
    const srv = server();
    const pc = device(srv);
    const flaky = new NetworkGuard(async (url: string, init?: RequestInit) => (down ? new Response('', { status: 500 }) : srv.fetchImpl(url, init)), GAME);
    const d = { ...pc, guard: flaky };
    pc.kv.set(`${NS}fleet.settings`, { speed: 7 });
    await startSync(d);
    pc.kv.set(`${NS}fleet.settings`, { speed: 8 });
    down = true;
    pc.tick(SYNC_EVERY);
    expect((await runSync(d, 'page-load')).ok).toBe(false);
    expect(pc.kv.get(MARK_PREFIX + `${NS}fleet.settings`, 0)).toBeGreaterThan(0);
    down = false;
    pc.tick(SYNC_EVERY);
    expect((await runSync(d, 'page-load')).sent).toBe(1);
    pc.kv.set(`${NS}fleet.settings`, { speed: 6 });
    await leaveSync(d, false);
    expect(pc.kv.keys().some((k) => k.startsWith(MARK_PREFIX))).toBe(false);
    // Off: nothing is marked any more.
    pc.kv.set(`${NS}fleet.settings`, { speed: 5 });
    expect(pc.kv.keys().some((k) => k.startsWith(MARK_PREFIX))).toBe(false);
  });
});

describe('a sync never holds the page and never starts over', () => {
  /** The same browser on another page: nothing of the module's memory is left, only what is stored. */
  const nextPage = async (raw: MemoryStore) => {
    vi.resetModules();
    const mod = await import('../src/data/device-sync');
    return { mod, kv: mod.markWrites(raw) };
  };
  const never = () => new NetworkGuard(() => new Promise<Response>(() => undefined), GAME);
  const paired = async () => {
    const srv = server();
    const raw = new MemoryStore();
    const phone = { ...device(srv), kv: markWrites(raw) };
    const pc = device(srv);
    pc.kv.set(`${NS}exp.journal`, { r1: { at: 1, kind: 'exp' } });
    pc.kv.set(`${NS}fleet.settings`, { speed: 7 });
    await startSync(pc);
    await joinSync(phone, loadSyncState(pc.kv)!.code);
    return { srv, raw, phone, pc };
  };

  it('left before the server answers: what waited to go goes from the next page', async () => {
    const { raw, phone } = await paired();
    phone.kv.set(`${NS}fleet.settings`, { speed: 9 });
    phone.tick(SYNC_EVERY);
    const left = await nextPage(raw);
    void left.mod.runSync({ ...phone, kv: left.kv, guard: never(), background: true }, 'page-load');
    await new Promise((r) => setTimeout(r, 40));
    left.mod.releaseSyncLock(left.kv);
    const page = await nextPage(raw);
    expect((await page.mod.runSync({ ...phone, kv: page.kv, background: true }, 'page-load')).sent).toBe(1);
  });

  it('on a page load the news that came in are joined with one read and one write of this device\'s journal', async () => {
    const { raw, phone, pc } = await paired();
    phone.kv.set(`${NS}exp.journal`, { r1: { at: 1, kind: 'exp' }, mine: { at: 3, kind: 'exp' } });
    pc.kv.set(`${NS}exp.journal`, { r1: { at: 1, kind: 'exp' }, theirs: { at: 2, kind: 'exp' } });
    pc.tick(SYNC_EVERY);
    phone.tick(SYNC_EVERY);
    await runSync(pc, 'page-load');
    await runSync({ ...phone, background: true }, 'page-load');
    const read = vi.spyOn(raw, 'get');
    const write = vi.spyOn(raw, 'set');
    await applyInbox(phone.kv, 40);
    expect(read.mock.calls.filter(([k]) => k === `${NS}exp.journal`)).toHaveLength(1);
    expect(write.mock.calls.filter(([k]) => k === `${NS}exp.journal`)).toHaveLength(1);
    read.mockRestore();
    write.mockRestore();
    expect(Object.keys(phone.kv.get(`${NS}exp.journal`, {})).sort()).toEqual(['mine', 'r1', 'theirs']);
    // This device's own record went up already, and reaches the other one.
    pc.tick(SYNC_EVERY);
    await runSync(pc, 'page-load');
    expect(Object.keys(pc.kv.get(`${NS}exp.journal`, {})).sort()).toEqual(['mine', 'r1', 'theirs']);
  });

  it.each([['a small value', 1], ['a large one', 3000]])('%s written here after the sync prepared it keeps both changes', async (_, n) => {
    const { phone, pc } = await paired();
    const many = Object.fromEntries(Array.from({ length: n }, (_x, i) => [`p${i}`, { at: 10 + i, kind: 'exp' }]));
    pc.kv.set(`${NS}exp.journal`, { r1: { at: 1, kind: 'exp' }, ...many });
    pc.tick(SYNC_EVERY);
    phone.tick(SYNC_EVERY);
    await runSync(pc, 'page-load');
    await runSync({ ...phone, background: true }, 'page-load');
    // A report opened on this same page, after the sync read the journal.
    phone.kv.set(`${NS}exp.journal`, { r1: { at: 1, kind: 'exp' }, late: { at: 99, kind: 'exp' } });
    await applyInbox(phone.kv, 40);
    expect(phone.kv.get<Record<string, unknown>>(`${NS}exp.journal`, {}).late).toBeDefined();
    await runSync({ ...phone, background: true }, 'page-load');
    await applyInbox(phone.kv, 40);
    expect(Object.keys(phone.kv.get(`${NS}exp.journal`, {}))).toHaveLength(n + 2);
  });

  it('left while what came in is being prepared: the next page goes on from there', async () => {
    const { raw, phone, pc } = await paired();
    for (let i = 0; i < 6; i++) pc.kv.set(`${NS}note.${i}`, { n: i });
    pc.tick(SYNC_EVERY);
    phone.tick(SYNC_EVERY);
    await runSync(pc, 'page-load');
    // The page goes away after three values: its store takes nothing more.
    let kept = 0;
    const set = raw.set.bind(raw);
    const dying = vi.spyOn(raw, 'set').mockImplementation((k, v) => {
      if (k.startsWith('future:sync.inbox:') && ++kept > 3) throw new Error('page left');
      set(k, v);
    });
    await runSync({ ...phone, background: true }, 'page-load');
    dying.mockRestore();
    await applyInbox(phone.kv, 40);
    const have = () => phone.kv.keys().filter((k) => k.startsWith(`${NS}note.`)).length;
    expect(have()).toBe(3);
    const again = await runSync({ ...phone, background: true }, 'page-load');
    expect(again.got).toBe(3);
    await applyInbox(phone.kv, 40);
    expect(have()).toBe(6);
  });

  it('the daily full read goes a slice per page and still finds a write no mark was made for', async () => {
    const { raw, phone } = await paired();
    for (let i = 0; i < 5; i++) phone.kv.set(`${NS}note.${i}`, { n: i });
    phone.tick(SYNC_EVERY);
    await runSync(phone, 'page-load');
    raw.set(`${NS}note.4`, { n: 44 });
    phone.tick(25 * 3_600_000);
    const read = vi.spyOn(raw, 'get');
    let sent = 0;
    let pages = 0;
    do {
      read.mockClear();
      sent += (await runSync({ ...phone, background: true, slice: 0 }, 'page-load')).sent;
      expect(read.mock.calls.filter(([k]) => k.startsWith(NS)).length).toBeLessThanOrEqual(1);
      pages++;
    } while (syncDue(phone.kv, phone.now()) && pages < 50);
    expect(sent).toBe(1);
    expect(pages).toBeGreaterThan(3);
    expect(pages).toBeLessThan(50);
  });
});

describe('nothing is lost that the player did not delete (issues 477, 478)', () => {
  const [J, H, A, F, M] = ['exp.journal', 'account.history', 'orion.archive', 'fleet.settings', 'marks'].map((k) => NS + k) as [string, string, string, string, string];
  const rec = (at: number, more = {}) => ({ at, kind: 'exp', res: { metal: at }, ...more });
  const day = (n: number) => ({ day: `2026-11-${String(n).padStart(2, '0')}`, at: n, points: n, rank: 1, prodDay: 1, fleet: 1 });
  const anomaly = (id: string) => ({ id, status: 'running', collections: [], lastSeen: 1, endedAt: 0, firstSeen: 1, wave: 1 });
  const archive = (ids: string[]) => ({ entries: Object.fromEntries(ids.map((id) => [id, anomaly(id)])), fuel: [], battles: {}, rewards: {} });
  /** Two devices alike. `raw`: the browser's own store, where a value can vanish without Future's doing. */
  async function pair(seed: Record<string, unknown>) {
    const srv = server();
    const make = () => {
      const raw = new MemoryStore();
      const d = device(srv);
      return { ...d, raw, kv: markWrites(raw, d.now) };
    };
    const pc = make();
    const phone = make();
    for (const [k, v] of Object.entries(seed)) pc.kv.set(k, v);
    await startSync(pc);
    await joinSync(phone, loadSyncState(pc.kv)!.code);
    return { pc, phone };
  }
  type Dev = Awaited<ReturnType<typeof pair>>['pc'];
  const later = async (...ds: Dev[]) => {
    for (let i = 0; i < 3; i++) {
      for (const d of ds) {
        d.tick(25 * 3_600_000);
        await runSync(d, 'user-sync');
      }
    }
  };
  const idsOn = (d: Dev) => Object.keys(d.kv.get(J, {})).sort();

  it('a value the browser lost comes back from the other device, and empties nobody', async () => {
    const seed = { [J]: { a: rec(1), b: rec(2) }, [H]: [day(1), day(2)], [A]: archive(['x']), [F]: { speed: 7 }, [M]: { players: { p1: { c: 'red' } } } };
    const { pc, phone } = await pair(seed);
    for (const k of Object.keys(seed)) phone.raw.delete(k);
    await later(phone, pc);
    for (const d of [pc, phone]) for (const [k, v] of Object.entries(seed)) expect(d.kv.get(k, null)).toEqual(v);
  });

  it('lost and then written again: what was there joins what is new', async () => {
    const { pc, phone } = await pair({ [J]: { a: rec(1), b: rec(2) }, [H]: [day(1), day(2)], [M]: { players: { p1: { c: 'red' } } } });
    for (const k of [J, H, M]) phone.raw.delete(k);
    phone.kv.set(J, { c: rec(3) });
    phone.kv.set(H, [day(3)]);
    phone.kv.set(M, { players: { p2: { c: 'blue' } } });
    await later(phone, pc);
    for (const d of [pc, phone]) {
      expect(idsOn(d)).toEqual(['a', 'b', 'c']);
      expect(d.kv.get<unknown[]>(H, [])).toHaveLength(3);
      expect(d.kv.get(M, null)).toEqual({ players: { p1: { c: 'red' }, p2: { c: 'blue' } } });
    }
  });

  it('the browser kept an older journal: the expeditions of its last write come back', async () => {
    const { pc, phone } = await pair({ [J]: { a: rec(1) } });
    phone.kv.set(J, { a: rec(1), b: rec(2) });
    await later(phone, pc);
    phone.raw.set(J, { a: rec(1) });
    await later(phone, pc);
    expect([idsOn(pc), idsOn(phone)]).toEqual([['a', 'b'], ['a', 'b']]);
  });

  it('what the player deletes is deleted everywhere, with a copy to put back; what is logged later stays', async () => {
    const { pc, phone } = await pair({ [J]: { a: rec(1), b: rec(2) }, [A]: archive(['x', 'y']) });
    phone.tick(1000);
    noteErased(new Store(phone.kv, NS.slice(0, -1)), 'exp.journal', phone.now());
    phone.kv.set(J, {});
    noteErased(new Store(phone.kv, NS.slice(0, -1)), 'orion.archive', phone.now(), ['y']);
    phone.kv.set(A, archive(['x']));
    pc.kv.set(J, { a: rec(1), b: rec(2), c: rec(pc.now() + 9) });
    await later(phone, pc);
    for (const d of [pc, phone]) {
      expect(idsOn(d)).toEqual(['c']);
      expect(Object.keys(d.kv.get(A, archive([])).entries)).toEqual(['x']);
    }
    expect(removedAt(phone.kv)).toBe(0);
    expect(removedAt(pc.kv)).toBeGreaterThan(0);
    expect(restoreRemoved(pc.kv)).toBe(2);
    expect(removedAt(pc.kv)).toBe(0);
    await later(pc, phone);
    for (const d of [pc, phone]) {
      expect(idsOn(d)).toEqual(['a', 'b', 'c']);
      expect(Object.keys(d.kv.get(A, archive([])).entries).sort()).toEqual(['x', 'y']);
    }
  });

  it('the same report read by two devices: the fuller one stays, whoever syncs first', async () => {
    for (const fullOnPc of [true, false]) {
      const { pc, phone } = await pair({ [J]: {} });
      const full = rec(1, { ships: { 204: 5 } });
      pc.kv.set(J, { a: fullOnPc ? full : rec(1) });
      phone.kv.set(J, { a: fullOnPc ? rec(1) : full });
      await later(pc, phone);
      expect([pc.kv.get(J, {}), phone.kv.get(J, {})]).toEqual([{ a: full }, { a: full }]);
    }
  });

  it('the same setting changed on two devices: the later choice stays, whoever syncs first', async () => {
    for (const phoneFirst of [true, false]) {
      const { pc, phone } = await pair({ [F]: { speed: 5 }, [`${NS}planetMenu.mode`]: 'auto' });
      pc.kv.set(F, { speed: 7 });
      pc.kv.set(`${NS}planetMenu.mode`, 'wide');
      phone.tick(60_000);
      phone.kv.set(F, { speed: 9 });
      phone.kv.set(`${NS}planetMenu.mode`, 'narrow');
      await later(...(phoneFirst ? [phone, pc] : [pc, phone]));
      for (const d of [pc, phone]) {
        expect(d.kv.get(F, null)).toEqual({ speed: 9 });
        expect(d.kv.get(`${NS}planetMenu.mode`, null)).toBe('narrow');
      }
    }
  });

  describe('what each device syncs (Settings › Sync)', () => {
    const MENU = `${NS}planetMenu.mode`;

    it('a part off neither leaves nor arrives, on that device only; the rest goes on', async () => {
      const { pc, phone } = await pair({ [J]: { a: rec(1) }, [F]: { speed: 5 }, [MENU]: 'auto' });
      choosePart(phone.kv, 'journal', false);
      choosePart(phone.kv, 'fleet', false);
      pc.kv.set(J, { a: rec(1), pc: rec(2) });
      pc.kv.set(F, { speed: 7 });
      pc.kv.set(MENU, 'wide');
      phone.kv.set(J, { a: rec(1), phone: rec(3) });
      phone.kv.set(F, { speed: 1 });
      await later(phone, pc);
      expect(idsOn(pc)).toEqual(['a', 'pc']);
      expect(idsOn(phone)).toEqual(['a', 'phone']);
      expect(pc.kv.get(F, null)).toEqual({ speed: 7 });
      expect(phone.kv.get(F, null)).toEqual({ speed: 1 });
      expect(phone.kv.get(MENU, null)).toBe('wide');
      expect([...partsOff(pc.kv)]).toEqual([]);
    });

    it('on again: every record of both, and the settings already shared win', async () => {
      const { pc, phone } = await pair({ [J]: { a: rec(1) }, [F]: { speed: 5, own: 1 } });
      choosePart(phone.kv, 'journal', false);
      choosePart(phone.kv, 'fleet', false);
      await later(phone, pc);
      pc.kv.set(J, { a: rec(1), pc: rec(2) });
      pc.kv.set(F, { speed: 7, own: 1 });
      phone.tick(60_000);
      phone.kv.set(J, { a: rec(1), phone: rec(3) });
      phone.kv.set(F, { speed: 1, own: 1 });
      await later(phone, pc);
      choosePart(phone.kv, 'journal', true);
      choosePart(phone.kv, 'fleet', true);
      expect(syncDue(phone.kv, phone.now())).toBe(true);
      await later(phone, pc);
      for (const d of [pc, phone]) {
        expect(idsOn(d)).toEqual(['a', 'pc', 'phone']);
        expect(d.kv.get(F, null)).toEqual({ speed: 7, own: 1 });
      }
    });

    it('emptied or reset here while off: the other device keeps its own, and it comes back once on', async () => {
      const { pc, phone } = await pair({ [J]: { a: rec(1), b: rec(2) }, [F]: { speed: 5 } });
      choosePart(phone.kv, 'journal', false);
      choosePart(phone.kv, 'fleet', false);
      await later(phone);
      noteErased(new Store(phone.kv, NS.slice(0, -1)), 'exp.journal', phone.now());
      phone.kv.set(J, {});
      phone.kv.delete(F);
      await later(phone, pc);
      expect(idsOn(pc)).toEqual(['a', 'b']);
      expect(pc.kv.get(F, null)).toEqual({ speed: 5 });
      choosePart(phone.kv, 'journal', true);
      choosePart(phone.kv, 'fleet', true);
      await later(phone, pc);
      for (const d of [pc, phone]) {
        expect(idsOn(d)).toEqual(['a', 'b']);
        expect(d.kv.get(F, null)).toEqual({ speed: 5 });
      }
    });

    it('what the other device deleted meanwhile is deleted here too once on', async () => {
      const { pc, phone } = await pair({ [J]: { a: rec(1), b: rec(2) } });
      choosePart(phone.kv, 'journal', false);
      await later(phone);
      noteErased(new Store(pc.kv, NS.slice(0, -1)), 'exp.journal', pc.now(), ['a']);
      pc.kv.set(J, { b: rec(2) });
      await later(pc, phone);
      expect(idsOn(phone)).toEqual(['a', 'b']);
      choosePart(phone.kv, 'journal', true);
      await later(phone, pc);
      for (const d of [pc, phone]) expect(idsOn(d)).toEqual(['b']);
    });

    it('chosen before the code is entered: that part never comes in, nor goes up', async () => {
      const srv = server();
      const make = () => { const raw = new MemoryStore(); return { ...device(srv), raw, kv: markWrites(raw) }; };
      const [pc, phone] = [make(), make()];
      pc.kv.set(J, { a: rec(1) });
      pc.kv.set(F, { speed: 7 });
      phone.kv.set(J, { b: rec(2) });
      phone.kv.set(F, { speed: 1 });
      choosePart(phone.kv, 'fleet', false);
      await startSync(pc);
      await joinSync(phone, loadSyncState(pc.kv)!.code);
      await later(pc);
      expect(idsOn(phone)).toEqual(['a', 'b']);
      expect(phone.kv.get(F, null)).toEqual({ speed: 1 });
      expect(pc.kv.get(F, null)).toEqual({ speed: 7 });
      choosePart(phone.kv, 'fleet', true);
      await later(phone, pc);
      for (const d of [pc, phone]) expect(d.kv.get(F, null)).toEqual({ speed: 7 });
    });

    it('received in the background, turned off before the next page: not written; on again, it is asked for', async () => {
      const { pc, phone } = await pair({ [F]: { speed: 5 } });
      pc.kv.set(F, { speed: 7 });
      await later(pc);
      phone.tick(SYNC_EVERY);
      await runSync({ ...phone, background: true }, 'page-load');
      expect(inboxNames(phone.kv)).toContain(F);
      choosePart(phone.kv, 'fleet', false);
      await applyInbox(phone.kv);
      expect(phone.kv.get(F, null)).toEqual({ speed: 5 });
      choosePart(phone.kv, 'fleet', true);
      await later(phone);
      expect(phone.kv.get(F, null)).toEqual({ speed: 7 });
    });
  });

  describe('between two daily wholes only the news travel (engines/news-keys)', () => {
    const many = Object.fromEntries(Array.from({ length: 2000 }, (_, i) => [`r${i}`, rec(i + 1)]));
    const minutes = async (d: Dev, background = false) => {
      d.tick(6 * 60_000);
      return runSync({ ...d, background }, background ? 'page-load' : 'user-sync');
    };
    const newsOn = (d: Dev) => d.kv.keys().filter((k) => k.includes(':synced.new.') && !k.startsWith('future:sync.'));

    it('one expedition, one anomaly: a hundred times fewer bytes than the whole, there at the next sync', async () => {
      const { pc, phone } = await pair({ [J]: { r0: rec(1) }, [A]: archive(['x']) });
      const all = JSON.stringify(many).length;
      await later(pc, phone);
      pc.kv.set(J, many);
      await later(pc, phone);
      pc.kv.set(J, { ...many, new1: rec(pc.now()) });
      pc.kv.set(A, archive(['x', 'y']));
      await minutes(pc);
      expect(loadSyncState(pc.kv)!.bytes!).toBeLessThan(all / 60);
      await minutes(phone);
      expect(phone.kv.get<Record<string, unknown>>(J, {}).new1).toBeDefined();
      expect(Object.keys(phone.kv.get(A, archive([])).entries).sort()).toEqual(['x', 'y']);
      // Told by one device, not repeated by the other.
      await minutes(phone);
      expect(newsOn(phone).filter((k) => JSON.stringify(phone.kv.get(k, null)).includes('new1'))).toHaveLength(1);
    });

    it('once a day the whole goes, for a Future that knows no news', async () => {
      const { pc, phone } = await pair({ [J]: { a: rec(1) } });
      pc.kv.set(J, { a: rec(1), b: rec(2) });
      await minutes(pc);
      const wholeRev = loadSyncState(pc.kv)!.base[J]!.rev;
      pc.tick(25 * 3_600_000);
      await runSync(pc, 'user-sync');
      expect(loadSyncState(pc.kv)!.base[J]!.rev).toBeGreaterThan(wholeRev);
      expect(loadSyncState(pc.kv)!.base[J]!.ids).toEqual(['a', 'b']);
      await minutes(phone);
      expect(idsOn(phone)).toEqual(['a', 'b']);
    });

    it('a click does not do the whole daily look at once: a slice each sync, until it has gone round (issue 481)', async () => {
      const notes = Object.fromEntries(Array.from({ length: 30 }, (_, i) => [`${NS}note.${i}`, { n: i }]));
      const { pc } = await pair(notes);
      pc.tick(25 * 3_600_000);
      const read = vi.spyOn(pc.raw, 'get');
      const looked = () => new Set(read.mock.calls.map(([k]) => k).filter((k) => k.startsWith(`${NS}note.`))).size;
      const before = loadSyncState(pc.kv)!.full!;
      // Written here meanwhile: it goes with the click all the same.
      pc.kv.set(`${NS}note.29`, { n: 'new' });
      expect(await runSync({ ...pc, slice: 0 }, 'user-sync')).toMatchObject({ ok: true, sent: 1 });
      expect(looked()).toBeLessThan(4);
      for (let i = 0; i < 60 && loadSyncState(pc.kv)!.full === before; i++) await runSync({ ...pc, slice: 0 }, 'user-sync');
      expect(loadSyncState(pc.kv)!.full).toBeGreaterThan(before);
      expect(looked()).toBe(30);
    });

    it('news that came while an older Future ran are joined after the update', async () => {
      const { pc, phone } = await pair({ [J]: { a: rec(1) } });
      pc.kv.set(J, { a: rec(1), b: rec(2) });
      await minutes(pc);
      await minutes(phone);
      // As the older one left it: the news kept, the journal without them.
      phone.raw.set(J, { a: rec(1) });
      phone.tick(25 * 3_600_000);
      await runSync(phone, 'user-sync');
      await applyInbox(phone.kv);
      expect(idsOn(phone)).toEqual(['a', 'b']);
    });

    it('a report told and then lost by the browser is not taken off the server', async () => {
      const { pc, phone } = await pair({ [J]: { a: rec(1) } });
      phone.kv.set(J, { a: rec(1), b: rec(2) });
      await minutes(phone);
      phone.raw.set(J, { a: rec(1) });
      phone.kv.set(J, { a: rec(1), c: rec(3) });
      await minutes(phone);
      await minutes(pc);
      expect(idsOn(pc)).toEqual(['a', 'b', 'c']);
    });

    it('a journal emptied by the player is empty everywhere at the next sync, news included', async () => {
      const { pc, phone } = await pair({ [J]: { a: rec(1) } });
      phone.kv.set(J, { a: rec(1), b: rec(2) });
      await minutes(phone);
      await minutes(pc);
      noteErased(new Store(pc.kv, NS.slice(0, -1)), 'exp.journal', pc.now());
      pc.kv.set(J, {});
      await minutes(pc);
      await minutes(phone);
      await later(phone, pc);
      expect([idsOn(pc), idsOn(phone)]).toEqual([[], []]);
    });

    it('left while the news are joined: the next page joins them again', async () => {
      const { pc, phone } = await pair({ [J]: { a: rec(1) } });
      pc.kv.set(J, { a: rec(1), b: rec(2) });
      await minutes(pc);
      await minutes(phone, true);
      const set = phone.raw.set.bind(phone.raw);
      const stop = vi.spyOn(phone.raw, 'set').mockImplementation((k, v) => {
        if (k === J) throw new Error('page left');
        set(k, v);
      });
      await applyInbox(phone.kv).catch(() => undefined);
      stop.mockRestore();
      await minutes(phone);
      await applyInbox(phone.kv);
      expect(idsOn(phone)).toEqual(['a', 'b']);
    });
  });
});

describe('reports just read go to the other devices at once (issue 552)', () => {
  const J = `${NS}exp.journal`;
  const A = `${NS}orion.archive`;
  const FLEET = `${NS}fleet.settings`;
  const SYNC = `https://future-sync.ovalue.net/v1/vault/${'0'.repeat(32)}/sync`;
  const post = { method: 'POST', body: '{"since":0,"items":[]}' };
  type D = ReturnType<typeof device>;
  const read = (d: D, id: string) => {
    d.kv.set(J, { ...d.kv.get<object>(J, {}), [id]: { at: d.now(), kind: 'exp', res: { metal: 1 } } });
    return syncAfterReading(d);
  };
  /** PC and phone on one code, both up to date, the page of both loaded. */
  const pair = async () => {
    const srv = server();
    const calls: RequestInit[] = [];
    const slow = { gate: null as Promise<void> | null, status: 200 };
    const net = { ...srv, fetchImpl: async (url: string, init?: RequestInit) => {
      calls.push(init!);
      await slow.gate;
      return slow.status === 200 ? srv.fetchImpl(url, init) : new Response('{}', { status: slow.status });
    } };
    const [pc, phone] = [device(net), device(net)];
    pc.kv.set(J, { a: { at: 1, kind: 'exp', res: {} } });
    await startSync(pc, ['s1-it.ogame.gameforge.com:42']);
    await joinSync(phone, loadSyncState(pc.kv)!.code);
    for (const d of [pc, phone, pc]) await runSync(d, 'user-sync');
    pc.guard.closePageLoadWindow();
    phone.guard.closePageLoadWindow();
    calls.length = 0;
    return { srv, calls, slow, pc, phone };
  };

  it('read a second after a sync, the page closed: the phone has it at its next sync', async () => {
    const { calls, pc, phone } = await pair();
    pc.tick(1000);
    expect(syncDue(pc.kv, pc.now())).toBe(false);
    expect((await read(pc, 'b'))?.ok).toBe(true);
    expect(calls).toHaveLength(1);
    // The browser finishes the call of a page that is closed.
    expect(calls[0]!.keepalive).toBe(true);
    await runSync(phone, 'user-sync');
    expect(Object.keys(phone.kv.get<object>(J, {})).sort()).toEqual(['a', 'b']);
    // Nothing left to say: the next page load keeps its pace.
    expect(syncDue(pc.kv, pc.now())).toBe(false);
  });

  it('only the Journal and Orion go; the rest waits for its page load, no later than before', async () => {
    const { pc, phone } = await pair();
    const at = loadSyncState(pc.kv)!.at;
    pc.tick(60_000);
    pc.kv.set(FLEET, { speed: 7 });
    pc.kv.set(A, { entries: {}, fuel: [], battles: { x: { at: 5, coords: '', entry: '', lost: {}, won: true, draw: false } }, rewards: {} });
    expect((await syncAfterReading(pc))?.sent).toBe(1);
    expect(loadSyncState(pc.kv)!.at).toBe(at);
    await runSync(phone, 'user-sync');
    expect(phone.kv.get<unknown>(FLEET, null)).toBeNull();
    expect(Object.keys(phone.kv.get<{ battles: object }>(A, { battles: {} }).battles)).toEqual(['x']);
    pc.tick(SYNC_EVERY);
    await runSync(pc, 'user-sync');
    await runSync(phone, 'user-sync');
    expect(phone.kv.get<unknown>(FLEET, null)).toEqual({ speed: 7 });
  });

  it('nothing new, sync off, the Journal off here or the universe left out: no call', async () => {
    const { calls, pc } = await pair();
    expect(await syncAfterReading(pc)).toBeNull();
    pc.kv.set(FLEET, { speed: 3 });
    expect(await syncAfterReading(pc)).toBeNull();
    choosePart(pc.kv, 'journal', false);
    expect(await read(pc, 'b')).toBeNull();
    choosePart(pc.kv, 'journal', true);
    chooseAccount(pc.kv, 's1-it.ogame.gameforge.com:42', false);
    expect(await read(pc, 'c')).toBeNull();
    const alone = device(server());
    expect(await read(alone, 'd')).toBeNull();
    expect(calls).toHaveLength(0);
  });

  it('pages of messages gone through while one goes: a single one after it, never two together', async () => {
    const { calls, slow, pc, phone } = await pair();
    let open = () => {};
    slow.gate = new Promise((r) => (open = r));
    const all = [read(pc, 'b')];
    await vi.waitFor(() => expect(calls).toHaveLength(1));
    for (let i = 0; i < 20; i++) all.push(read(pc, `p${i}`));
    await new Promise((r) => setTimeout(r, 20));
    expect(calls).toHaveLength(1);
    open();
    await Promise.all(all);
    expect(calls).toHaveLength(2);
    await runSync(phone, 'user-sync');
    expect(Object.keys(phone.kv.get<object>(J, {}))).toHaveLength(22);
  });

  it('left before the call goes: the next page load syncs at once; refused by the server: at its usual pace, nothing retried', async () => {
    const { calls, slow, pc } = await pair();
    const real = pc.guard.reportRead;
    pc.guard.reportRead = () => false;
    await read(pc, 'b');
    expect(syncDue(pc.kv, pc.now())).toBe(true);
    pc.guard.reportRead = real;
    slow.status = 429;
    expect((await read(pc, 'c'))?.error).toBe('HTTP 429');
    expect(calls).toHaveLength(1);
    expect(syncDue(pc.kv, pc.now())).toBe(false);
    pc.tick(SYNC_EVERY);
    slow.status = 200;
    expect(syncDue(pc.kv, pc.now())).toBe(true);
    expect((await runSync(pc, 'user-sync')).sent).toBeGreaterThan(0);
  });

  it('read after the journal was emptied: the other device gets both from the next page load, which syncs at once', async () => {
    const { pc, phone } = await pair();
    pc.tick(1000);
    noteErased(new Store(pc.kv, NS.slice(0, -1)), 'exp.journal', pc.now());
    pc.kv.set(J, {});
    pc.tick(1000);
    await read(pc, 'b');
    expect(syncDue(pc.kv, pc.now())).toBe(true);
    await applyInbox(pc.kv);
    await runSync({ ...pc, background: true }, 'user-sync');
    expect(syncDue(pc.kv, pc.now())).toBe(false);
    await runSync(phone, 'user-sync');
    expect(Object.keys(phone.kv.get<object>(J, {}))).toEqual(['b']);
  });

  it('the guard: one call per reading, only to the sync, never the game, another service or the deletion', async () => {
    let now = 0;
    const g = new NetworkGuard(server().fetchImpl, GAME, () => now);
    g.closePageLoadWindow();
    await expect(g.request(SYNC, 'report-read', post)).rejects.toThrow('one sync for each reading');
    expect(g.reportRead()).toBe(true);
    for (const url of [`${GAME}/game/index.php?page=messages`, `${GAME}/api/players.xml`, 'https://ptre.chez.gg/scripts/api_get_ranks.php', 'https://sync.ostats.eu/v1/ingest/galaxy-scan', 'https://example.org/']) {
      await expect(g.request(url, 'report-read', post)).rejects.toThrow("only Future's sync server");
    }
    await expect(g.request(SYNC.replace('/sync', ''), 'report-read', { method: 'DELETE' })).rejects.toThrow('only on the player');
    expect((await g.request(SYNC, 'report-read', post)).ok).toBe(true);
    await expect(g.request(SYNC, 'report-read', post)).rejects.toThrow('one sync for each reading');
    for (let i = 1; i < REPORTS_PER_MINUTE; i++) expect(g.reportRead()).toBe(true);
    expect(g.reportRead()).toBe(false);
    now = 60_000;
    expect(g.reportRead()).toBe(true);
  });
});
