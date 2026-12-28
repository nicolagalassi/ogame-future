#!/usr/bin/env node
// Reports just read, sent at once (issue 552), measured in a real Chrome against a local copy of the sync server:
//   node scripts/sync-bench.mjs [reports=6000] [cpu slowdown=6]
// 1. time from the report logged to the server having it, and the longest the page was held;
// 2. the page closed 0…1000 ms after the reading: how often the server has the report anyway, and that the next
//    page load brings the rest, nothing lost or doubled;
// 3. twenty pages of messages in a row: calls made, and never two together.
// Made-up data, its own browser profile, nothing leaves this computer.
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import { build } from 'esbuild';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const REPORTS = Number(process.argv[2] ?? 6000);
const SLOW = Number(process.argv[3] ?? 6);
const RUNS = 12;
/** A mobile connection's way there and back (ms). */
const LAG = 60;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const bundle = async (entry, format) => (await build({ entryPoints: [join(ROOT, entry)], bundle: true, write: false, format, globalName: '__lab', logLevel: 'error' })).outputFiles[0].text;
const { parseRequest, Vault } = await import(`data:text/javascript;base64,${Buffer.from(await bundle('sync/vault.ts', 'esm')).toString('base64')}`);
const lab = await bundle('scripts/sync-lab.ts', 'iife');

// The sync server (sync/vault.ts), with the time each call came in.
const vaults = new Map();
const calls = [];
let open = 0;
let together = 0;
const api = createServer(async (req, res) => {
  open++;
  together = Math.max(together, open);
  const call = { at: Date.now(), bytes: 0 };
  let body = '';
  for await (const c of req) body += c;
  await wait(LAG / 2);
  const id = req.url.split('/')[2];
  if (!vaults.has(id)) {
    const db = new DatabaseSync(':memory:');
    vaults.set(id, new Vault({ exec: (q, ...b) => { const rows = db.prepare(q).all(...b); return { toArray: () => rows }; } }));
  }
  const answer = JSON.stringify(vaults.get(id).sync(parseRequest(JSON.parse(body))));
  Object.assign(call, { done: Date.now(), bytes: body.length });
  calls.push(call);
  await wait(LAG / 2);
  open--;
  res.writeHead(200, { 'Access-Control-Allow-Origin': '*', 'Content-Type': 'application/json' }).end(answer);
});
const site = createServer((_req, res) => res.writeHead(200, { 'Content-Type': 'text/html' }).end('<!doctype html><title>lab</title>'));
await new Promise((r) => api.listen(0, '127.0.0.1', r));
await new Promise((r) => site.listen(0, '127.0.0.1', r));
const SERVER = `http://127.0.0.1:${api.address().port}/`;
const PAGE = `http://127.0.0.1:${site.address().port}/`;

const chrome = spawn(process.env.CHROME ?? '/usr/bin/google-chrome-stable', ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${mkdtempSync(join(tmpdir(), 'future-sync-'))}`, 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
const wsUrl = await new Promise((r) => { let t = ''; chrome.stderr.on('data', (d) => { t += d; const m = /listening on (\S+)/.exec(t); if (m) r(m[1]); }); });
const ws = new WebSocket(wsUrl);
await new Promise((r) => (ws.onopen = r));
let n = 0;
const pending = new Map();
ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id) { const p = pending.get(m.id); pending.delete(m.id); m.error ? p.no(new Error(m.error.message)) : p.ok(m.result); } };
const send = (method, params = {}, sessionId) => new Promise((ok, no) => { pending.set(++n, { ok, no }); ws.send(JSON.stringify({ id: n, method, params, sessionId })); });

/** A device: its own storage (browser context), pages opened and closed on it. */
async function device() {
  const { browserContextId } = await send('Target.createBrowserContext');
  return async () => {
    const { targetId } = await send('Target.createTarget', { url: PAGE, browserContextId });
    const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
    const run = async (expression, awaitPromise = true) => {
      const r = await send('Runtime.evaluate', { expression, awaitPromise, returnByValue: true }, sessionId);
      if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
      return r.result.value;
    };
    while ((await run('location.href + document.readyState')) !== `${PAGE}complete`) await wait(10);
    await run(`${lab};window.lab=__lab.open(${JSON.stringify(SERVER)});window.held=[];new PerformanceObserver(l=>l.getEntries().forEach(e=>held.push(e.duration))).observe({entryTypes:['longtask']});0`);
    return { run, slow: (rate) => send('Emulation.setCPUThrottlingRate', { rate }, sessionId), close: () => send('Target.closeTarget', { targetId }) };
  };
}
const mid = (a) => [...a].sort((x, y) => x - y)[a.length >> 1];
const ids = (from, k) => JSON.stringify(Array.from({ length: k }, (_, i) => `n${from + i}`));

let failed = 0;
try {
  const pc = await device();
  const phone = await device();
  let p = await pc();
  const code = await p.run(`lab.fill(${REPORTS})`);
  const other = await phone();
  await other.run(`lab.join(${JSON.stringify(code)})`);
  await other.run('lab.now()');
  await p.run('lab.now()');
  let made = 0;

  // 1. Time to the server, the page left open.
  await p.slow(SLOW);
  const took = [];
  const held = [];
  const bytes = [];
  for (let i = 0; i < RUNS; i++) {
    await p.run('held.length=0');
    const before = calls.length;
    const at = await p.run(`(()=>{const t=Date.now();lab.read(${ids(made, 14)});return t})()`, false);
    made += 14;
    while (calls.length === before) await wait(2);
    took.push(calls.at(-1).done - at);
    bytes.push(calls.at(-1).bytes);
    await wait(400);
    held.push(Math.max(0, ...(await p.run('held'))));
  }
  const alone = [];
  for (let i = 0; i < 5; i++) {
    await p.run('held.length=0');
    await p.run(`lab.read(${ids(made, 1)}, false);0`);
    made++;
    await wait(300);
    alone.push(Math.max(0, ...(await p.run('held'))));
  }
  console.log(`${REPORTS} reports, CPU ${SLOW}x slower, network ${LAG} ms: 14 reports on the server in ${mid(took)} ms (worst ${Math.max(...took)}), ${mid(bytes)} bytes (worst ${Math.max(...bytes)})`);
  console.log(`page held: ${Math.round(mid(held))} ms (worst ${Math.round(Math.max(...held))}); logging the report alone, as before: ${Math.round(mid(alone))} ms`);
  if (Math.max(...took) > 1000) failed++;
  await p.run('lab.now()');
  await p.close();

  // 2. Closed soon after the reading.
  for (const sendIt of [false, true]) {
    for (const ms of sendIt ? [0, 50, 100, 200, 300, 500, 1000] : [1000]) {
      let there = 0;
      let after = 0;
      const runs = 6;
      for (let i = 0; i < runs; i++) {
        p = await pc();
        await p.slow(SLOW);
        const before = calls.length;
        await p.run(`lab.read(${ids(made, 3)}, ${sendIt});0`, false);
        made += 3;
        await wait(ms);
        await p.close();
        await wait(250);
        if (calls.length > before) there++;
        // The next page: the lock of the closed one is let go by pagehide in Future (main.ts).
        p = await pc();
        await p.run("localStorage.removeItem('future:sync.lock');0");
        if ((await p.run('lab.load()')) === true) after++;
        await p.close();
      }
      console.log(`closed after ${String(ms).padStart(4)} ms${sendIt ? '' : ' (1.55.0)'}: on the server ${there}/${runs}, next page load synced at once ${after}/${runs}`);
      if (sendIt && there < runs && after < runs - there) failed++;
    }
  }

  // 3. Twenty pages of messages in a row.
  p = await pc();
  await p.run('lab.now()');
  const before = calls.length;
  together = 0;
  await p.run(`(async()=>{for(let i=0;i<20;i++){lab.read(['q'+i]);await new Promise(r=>setTimeout(r,150))}await new Promise(r=>setTimeout(r,1500))})()`);
  console.log(`20 pages in 3 s: ${calls.length - before} calls, at most ${together} together`);
  if (together > 1 || calls.length - before > 20) failed++;

  // Everything everywhere, once.
  for (let i = 0; i < 3; i++) {
    await p.run('lab.now()');
    await other.run('lab.now()');
  }
  const [a, b] = [await p.run('lab.ids()'), await other.run('lab.ids()')].map((x) => x.sort());
  const want = made + 20;
  const has = (list) => list.filter((id) => /^[nq]/.test(id)).length;
  console.log(`read ${want}; on the PC ${has(a)}, on the phone ${has(b)}; the two journals ${a.join() === b.join() ? 'alike' : 'DIFFERENT'}`);
  if (has(a) !== want || has(b) !== want || a.join() !== b.join()) failed++;
} finally {
  chrome.kill();
  api.close();
  site.close();
}
console.log(failed ? `${failed} faults` : 'no fault');
process.exit(failed ? 1 : 0);
