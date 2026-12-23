// Looks at the built site (site/dist) in a real browser, served with the headers it has online: both languages, on a
// computer, a tablet and a phone. Nothing cut, nothing sideways, no jump when a film starts, films loaded only when
// they come into view, their captions following, the still kept when less motion is asked for.
//   node site/check.mjs [folder for screenshots]
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { dirname, extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const DIST = join(dirname(fileURLToPath(import.meta.url)), 'dist');
const shots = process.argv[2];
if (shots) mkdirSync(shots, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const TYPE = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.webp': 'image/webp', '.png': 'image/png', '.mp4': 'video/mp4', '.woff2': 'font/woff2' };
const CSP = /Content-Security-Policy: (.*)/.exec(readFileSync(join(DIST, '_headers'), 'utf8'))[1];
const server = createServer((req, res) => {
  let file = join(DIST, decodeURIComponent(new URL(req.url, 'http://x').pathname));
  if (file.endsWith('/')) file += 'index.html';
  if (!file.startsWith(DIST) || !existsSync(file)) { res.writeHead(404).end(); return; }
  const body = readFileSync(file);
  const head = { 'Content-Type': TYPE[extname(file)] ?? 'application/octet-stream', 'Content-Security-Policy': CSP, 'Accept-Ranges': 'bytes' };
  const range = /bytes=(\d+)-(\d*)/.exec(req.headers.range ?? '');
  if (!range) { res.writeHead(200, { ...head, 'Content-Length': body.length }).end(body); return; }
  const from = Number(range[1]), to = range[2] ? Number(range[2]) : body.length - 1;
  res.writeHead(206, { ...head, 'Content-Range': `bytes ${from}-${to}/${body.length}`, 'Content-Length': to - from + 1 }).end(body.subarray(from, to + 1));
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const origin = `http://127.0.0.1:${server.address().port}`;
const chrome = ['google-chrome-stable', 'google-chrome', 'chromium'].map((n) => `/usr/bin/${n}`).find(existsSync);
const profile = mkdtempSync(join(tmpdir(), 'future-site-'));
const proc = spawn(chrome, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--no-first-run', '--disable-extensions', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
const wsUrl = await new Promise((r) => { let t = ''; proc.stderr.on('data', (d) => { t += d; const m = /DevTools listening on (\S+)/.exec(t); if (m) r(m[1]); }); });
const port = new URL(wsUrl).port;
const faults = [];
const main = new WebSocket(wsUrl);
await new Promise((r) => { main.onopen = r; });
let asked = 0;
const browser = (method, params) => new Promise((r) => {
  const id = ++asked;
  const hear = (m) => { const d = JSON.parse(m.data); if (d.id === id) { main.removeEventListener('message', hear); r(d.result); } };
  main.addEventListener('message', hear);
  main.send(JSON.stringify({ id, method, params }));
});

async function visit(path, w, h, { calm = false } = {}) {
  const name = `${path} ${w}${calm ? ' less motion' : ''}`;
  // A window of its own: a tab behind another plays no film.
  const { targetId } = await browser('Target.createTarget', { url: 'about:blank', newWindow: true });
  const ws = new WebSocket(`ws://127.0.0.1:${port}/devtools/page/${targetId}`);
  await new Promise((r) => { ws.onopen = r; });
  let seq = 0, bytes = 0, films = 0;
  const wait = new Map();
  ws.onmessage = (m) => {
    const d = JSON.parse(m.data);
    if (d.id) { wait.get(d.id)?.(d.result); wait.delete(d.id); }
    if (d.method === 'Network.loadingFinished') bytes += d.params.encodedDataLength;
    if (d.method === 'Network.requestWillBeSent') {
      if (d.params.request.url.endsWith('.mp4')) films++;
      if (!d.params.request.url.startsWith(origin) && !/^(data|chrome-extension):/.test(d.params.request.url)) faults.push(`${name}: asks ${d.params.request.url}`);
    }
    if (d.method === 'Log.entryAdded' && d.params.entry.level === 'error') faults.push(`${name}: ${d.params.entry.text}`);
    if (d.method === 'Runtime.exceptionThrown') faults.push(`${name}: ${d.params.exceptionDetails.exception?.description ?? d.params.exceptionDetails.text}`);
  };
  const send = (method, params = {}) => new Promise((r) => { const id = ++seq; wait.set(id, r); ws.send(JSON.stringify({ id, method, params })); });
  const ev = async (e) => { const r = await send('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true, userGesture: true }); if (r.exceptionDetails) throw new Error(`${name}: ${r.exceptionDetails.exception?.description}`); return r.result.value; };
  for (const x of ['Page', 'Network', 'Runtime', 'Log']) await send(`${x}.enable`);
  await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: w < 700 ? 2 : 1, mobile: w < 700 });
  if (calm) await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
  await send('Page.addScriptToEvaluateOnNewDocument', { source: 'window.__cls = 0; new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) __cls += e.value; }).observe({ type: "layout-shift", buffered: true });' });
  await send('Page.navigate', { url: origin + path });
  await sleep(1800);
  const first = { bytes, films, load: await ev('Math.round(performance.getEntriesByType("navigation")[0].loadEventEnd)') };
  if (films) faults.push(`${name}: a film was asked for before it came into view`);
  const wide = await ev(`(() => { const out = []; if (document.documentElement.scrollWidth > innerWidth) out.push('scrolls sideways');
    for (const e of document.querySelectorAll('.film *, .g-toc a, .g-sec h2, .g-sec h3')) { const r = e.getBoundingClientRect(); if (r.width && (r.left < -1 || r.right > innerWidth + 1)) out.push('out of the page: ' + (e.className || e.tagName)); if (e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display === 'block' && getComputedStyle(e).overflow === 'visible' && e.clientWidth) out.push('cut: ' + e.textContent.slice(0, 40)); }
    return out; })()`);
  for (const f of wide) faults.push(`${name}: ${f}`);
  const n = await ev("document.querySelectorAll('.film').length");
  for (let i = 0; i < n; i++) {
    const film = `document.querySelectorAll('.film')[${i}]`;
    await ev(`document.documentElement.style.scrollBehavior = 'auto', ${film}.querySelector('.film-shot').scrollIntoView({ block: 'center' })`);
    await sleep(700);
    const cls = await ev('__cls');
    await sleep(1300);
    const state = `(() => { const v = ${film}.querySelector('video'); return { on: !!v && v.classList.contains('is-on') && !v.paused, at: v?.currentTime ?? 0, end: v?.duration ?? 0, step: [...${film}.querySelectorAll('.film-steps li')].findIndex((l) => l.classList.contains('is-on')), label: ${film}.querySelector('.film-toggle').getAttribute('aria-label'), box: v ? Math.abs(v.offsetHeight - ${film}.querySelector('img').offsetHeight) : 0 }; })()`;
    let s = await ev(state);
    if (calm) {
      if (s.on || films) faults.push(`${name}: a film moves though less motion is asked for`);
      await ev(`${film}.querySelector('.film-toggle').click()`);
      await sleep(900);
      if (!(await ev(state)).on) faults.push(`${name}: play does not start the film`);
    } else {
      if (!s.on) faults.push(`${name}: the film does not play`);
      if (s.box > 1) faults.push(`${name}: film and still differ by ${s.box} px`);
      const steps = await ev(`${film}.querySelectorAll('.film-pick').length`);
      for (let k = 0; k < steps; k++) {
        await ev(`${film}.querySelectorAll('.film-pick')[${k}].click()`);
        await sleep(350);
        s = await ev(state);
        if (s.step !== k || !s.on) faults.push(`${name}: caption ${k + 1} leads to ${s.step + 1} (${s.at.toFixed(1)} s)`);
        if (shots && k === 3) { await ev(`(innerWidth > 760 ? ${film}.querySelector('.film-shot') : ${film}.querySelector('.film-steps')).scrollIntoView({ block: 'start' }), scrollBy(0, -80)`); await sleep(900); }
        if (shots && k === 3) writeFileSync(join(shots, `${path.replace(/\W+/g, '-')}${w}-film${i}.png`), Buffer.from((await send('Page.captureScreenshot', { format: 'png' })).data, 'base64'));
      }
      await ev(`${film}.querySelector('.film-toggle').click()`);
      await sleep(150);
      if ((await ev(state)).on) faults.push(`${name}: pause does not stop the film`);
      await ev(`${film}.querySelector('.film-toggle').click(), scrollTo(0, 0)`);
      await sleep(400);
      if ((await ev(state)).on) faults.push(`${name}: the film goes on out of view`);
    }
    const tall = await ev(`${film}.querySelector('.film-shot').offsetHeight + ${film}.querySelector('.film-steps').offsetHeight`);
    if (w !== 780 && tall > h - 64) faults.push(`${name}: film and captions do not fit one screen (${tall} px)`);
    const jump = (await ev('__cls')) - cls;
    if (jump > 0.001) faults.push(`${name}: the page moves with the film (${jump.toFixed(4)})`);
  }
  ws.close();
  await browser('Target.closeTarget', { targetId });
  console.log(`${name}: ${Math.round(first.bytes / 1000)} KB at first, loaded in ${first.load} ms, ${n} films`);
}

try {
  const pages = ['/guide/', '/it/guida/'];
  await Promise.all(pages.flatMap((p) => [visit(p, 1440, 900), visit(p, 780, 1000), visit(p, 390, 844)]));
  await Promise.all([...pages.map((p) => visit(p, 1440, 900, { calm: true })), visit('/', 1440, 900), visit('/it/', 390, 844)]);
} finally {
  server.close();
  server.closeAllConnections();
  proc.kill();
  await new Promise((r) => proc.once('exit', r));
  rmSync(profile, { recursive: true, force: true, maxRetries: 5 });
}
console.log(`${faults.length} faults`);
for (const f of new Set(faults)) console.log(f);
process.exitCode = faults.length ? 1 : 0;
