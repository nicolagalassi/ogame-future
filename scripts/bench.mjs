#!/usr/bin/env node
// Speed and look of Future on real game pages, measured offline.
//
//   node scripts/bench.mjs record [page,…]        open each page ONCE in the dev Chrome (npm run dev, logged in) and
//                                                 keep what it loaded in .bench/ (git-ignored: a live session)
//   node scripts/bench.mjs run [options]          replay them in a separate headless Chrome, no network at all
//   node scripts/bench.mjs shots <dir> [options]  a screenshot of each page and of every window and tab of Future,
//                                                 the clock stopped: two versions compare pixel by pixel
//   node scripts/bench.mjs cards <dir> [options]  Orion's cards with every number of rewards, short and long figures, lithium that
//                                                 pays all, some or no waves, each order, language, theme and device: measured
//                                                 (nothing cut, overlapping or out of the card, value always in one place)
//     --lang it|en|fr|de   --shots-only  (cards) one language; the screenshots without the measure
//   node scripts/bench.mjs windows <dir>          Orion's small windows, opened in place and at the four corners: inside the screen, nothing cut
//   node scripts/bench.mjs news <dir>             the inbox's «Future» tab against the game's messages: every theme and language, measured and shot
//   node scripts/bench.mjs menu <dir>             the planet menu on made-up accounts: every switch, 1 to 20 planets, figures from 0 to
//                                                 the widest, every theme and language, measured and shot
//   node scripts/bench.mjs journal <dir>          the journal on made-up data, no recording needed: every tab, period and width, with 0, 9 and
//                                                 100 anomalies, scrolled to the top, the middle and the end: no zone over another
//     --script <file>   userscript to run (default dist/future.user.js), «none» = the game alone
//     --pages a,b       --device pc|phone   --n 10   --theme <id>   --light (the account's own data, not enlarged)
//     --idle <s>        instead of the load: Future's work in <s> seconds on the page at rest
//     Columns (ms): total = Future's CPU, longest = its longest run without a break, main = everything the page's main thread did
//     (compare with --script none), first / last = when Future's first and last elements came in.
//     --top <n>         also print the <n> functions of Future that take longest (with what they call, and alone)   --json <file>
//
// COMPLIANCE (AGENTS.md §1.3): recording is one normal page load per page, on an explicit command; every repeated
// load is served from disk, the game's server never sees it. Never part of Future.
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { LANGS, missionCard, MOST, scanCard } from './orion-cards.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const DIR = join(ROOT, '.bench');
const PORT = Number(process.env.FUTDEV_CDP_PORT ?? 9223);
const PAGES = ['overview', 'resourcesettings', 'supplies', 'facilities', 'research', 'shipyard', 'defenses', 'lfbuildings', 'fleetdispatch', 'movement', 'galaxy', 'messages', 'highscore', 'orion'];
/** Pages that are a tab of another one. */
const TABS = { scanner: 'orion&tab=scanner' };
const args = process.argv.slice(2);
const opt = (name, fallback) => {
  const i = args.indexOf(name);
  return i < 0 ? fallback : args.splice(i, 2)[1];
};
const has = (name) => {
  const i = args.indexOf(name);
  return i >= 0 && !!args.splice(i, 1);
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const median = (list) => {
  const s = [...list].sort((a, b) => a - b);
  return s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2;
};

async function connect(port) {
  const { webSocketDebuggerUrl } = await (await fetch(`http://127.0.0.1:${port}/json/version`)).json();
  const ws = new WebSocket(webSocketDebuggerUrl);
  await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = () => no(new Error('no DevTools connection')); });
  let seq = 0;
  const pending = new Map();
  const listeners = new Set();
  ws.onmessage = ({ data }) => {
    const m = JSON.parse(data);
    if (m.id === undefined) return listeners.forEach((f) => f(m));
    const p = pending.get(m.id);
    pending.delete(m.id);
    if (m.error) p?.no(new Error(`${p.method}: ${m.error.message}`));
    else p?.ok(m.result);
  };
  return {
    send: (method, params = {}, sessionId) => new Promise((ok, no) => {
      pending.set(++seq, { ok, no, method });
      ws.send(JSON.stringify({ id: seq, method, params, ...(sessionId && { sessionId }) }));
    }),
    on: (f) => (listeners.add(f), () => listeners.delete(f)),
    close: () => ws.close(),
  };
}

// ─── record ──────────────────────────────────────────────────────────────────────────────────────

async function record(pages) {
  await mkdir(join(DIR, 'files'), { recursive: true });
  const cdp = await connect(PORT);
  const { targetInfos } = await cdp.send('Target.getTargets');
  const tab = targetInfos.find((t) => t.type === 'page' && /\/game\/index\.php/.test(t.url));
  if (!tab) throw new Error('no game tab open: npm run dev, then log in through the lobby');
  const { sessionId: sid } = await cdp.send('Target.attachToTarget', { targetId: tab.targetId, flatten: true });
  await cdp.send('Page.enable', {}, sid);
  await cdp.send('Network.enable', { maxTotalBufferSize: 5e8, maxResourceBufferSize: 1e8 }, sid);
  for (const page of pages) {
    const { result } = await cdp.send('Runtime.evaluate', { expression: 'JSON.stringify([{ ...localStorage }, { ...sessionStorage }])', returnByValue: true }, sid);
    const [local, session] = JSON.parse(result.value);
    const seen = new Map();
    let last = Date.now();
    let loaded = false;
    const off = cdp.on((m) => {
      if (m.sessionId !== sid) return;
      const p = m.params;
      if (m.method === 'Page.loadEventFired') loaded = true;
      if (!m.method.startsWith('Network.')) return;
      last = Date.now();
      if (m.method === 'Network.requestWillBeSent') seen.set(p.requestId, { url: p.request.url, method: p.request.method, post: p.request.postData ?? '' });
      if (m.method === 'Network.responseReceived') Object.assign(seen.get(p.requestId) ?? {}, { status: p.response.status, type: p.response.mimeType });
      if (m.method === 'Network.loadingFinished' && seen.has(p.requestId)) seen.get(p.requestId).done = true;
    });
    const at = Date.now();
    const url = new URL(`/game/index.php?page=ingame&component=${TABS[page] ?? page}`, tab.url).href;
    await cdp.send('Page.navigate', { url }, sid);
    while (!loaded || Date.now() - last < 2000) {
      if (Date.now() - at > 40_000) break;
      await sleep(100);
    }
    off();
    // The game answered with another page (movement with no fleet in flight): nothing of this one to keep.
    if (![...seen.values()].some((r) => r.url === url && r.status === 200)) {
      console.log(`${page}: the game opened another page, skipped`);
      continue;
    }
    const responses = [];
    for (const [id, r] of seen) {
      if (!r.done || !r.status || !r.url.startsWith('http')) continue;
      const got = await cdp.send('Network.getResponseBody', { requestId: id }, sid).catch(() => null);
      if (!got) continue;
      const body = Buffer.from(got.body, got.base64Encoded ? 'base64' : 'utf8');
      const file = createHash('sha1').update(body).digest('hex');
      if (!existsSync(join(DIR, 'files', file))) await writeFile(join(DIR, 'files', file), body);
      responses.push({ url: r.url, method: r.method, post: r.post, status: r.status, type: r.type, file });
    }
    await writeFile(join(DIR, `${page}.json`), JSON.stringify({ page, url, at, local, session, responses }));
    console.log(`${page}: ${responses.length} of ${seen.size} responses`);
  }
  cdp.close();
}

// ─── replay ──────────────────────────────────────────────────────────────────────────────────────

const GM = '__futdev_gm:';

/** The account as a player of months has it: thousands of expeditions, the lists of the most used account here. */
function enlarge(gm, player, at) {
  const space = Object.keys(gm).find((k) => k.endsWith(`:${player}:account.snapshot`))?.replace(/account\.snapshot$/, '');
  if (!space) throw new Error('no snapshot of the open account in the recording');
  const server = space.slice(0, -`${player}:`.length);
  const others = Object.keys(gm).filter((k) => k.startsWith(server));
  for (const name of ['positions', 'galaxy.players', 'universe.players', 'universe.ranks', 'ptre.ranks', 'marks', 'spy.board', 'orion.archive', 'planner', 'fleet.profiles']) {
    const big = others.filter((k) => k.endsWith(`:${name}`)).sort((a, b) => gm[b].length - gm[a].length)[0];
    if (big && !['planner', 'fleet.profiles'].includes(name)) gm[space + name] = gm[big];
  }
  const all = others.filter((k) => k.endsWith(':exp.journal')).flatMap((k) => Object.values(JSON.parse(gm[k]))).filter((e) => !e.summary);
  const journal = {};
  for (let i = 0; i < 4500; i++) journal[String(9_000_000 + i)] = { ...all[i % all.length], at: at - i * 25 * 60_000 };
  gm[`${space}exp.journal`] = JSON.stringify(journal);
}

/** In the page before anything else: the recorded clock and storage, and the userscript manager's functions. */
function prepare(cfg) {
  if (window !== top || !location.pathname.startsWith('/game/')) return;
  const RealDate = Date;
  const shift = cfg.at - RealDate.now();
  const time = () => (cfg.still ? cfg.at : RealDate.now() + shift);
  window.Date = class extends RealDate {
    constructor(...a) { if (a.length) super(...a); else super(time()); }
    static now() { return time(); }
  };
  localStorage.clear();
  sessionStorage.clear();
  for (const [k, v] of Object.entries(cfg.local)) localStorage.setItem(k, v);
  for (const [k, v] of Object.entries(cfg.session)) sessionStorage.setItem(k, v);
  const gm = new Map(Object.entries(cfg.gm));
  window.__bench = { first: 0, last: 0, draws: 0, errors: [], reads: 0, writes: 0, gm };
  addEventListener('error', (e) => window.__bench.errors.push(String(e.message)));
  const ours = (n) => n.nodeType === 1 && n.localName !== 'style' && /(^|\s)fut-/.test(`${n.id} ${n.getAttribute('class') ?? ''}`);
  new MutationObserver((list) => {
    if (!list.some((r) => [...r.addedNodes].some(ours))) return;
    window.__bench.last = performance.now();
    window.__bench.draws++;
    window.__bench.first ||= window.__bench.last;
  }).observe(document, { childList: true, subtree: true });
  let tab = {};
  window.__benchApi = {
    unsafeWindow: window,
    GM_info: { script: { version: cfg.version } },
    // As the managers do: text kept in memory, a new value handed out at each read.
    GM_getValue: (k, d) => { window.__bench.reads++; const v = gm.get(k); return v === undefined ? d : JSON.parse(v); },
    GM_setValue: (k, v) => { window.__bench.writes++; gm.set(k, JSON.stringify(v)); },
    GM_deleteValue: (k) => void gm.delete(k),
    GM_listValues: () => [...gm.keys()],
    GM_getTab: (cb) => setTimeout(() => cb(tab)),
    GM_saveTab: (v) => { tab = v; },
    GM_addStyle: (css) => { const s = document.createElement('style'); s.textContent = css; document.head.append(s); return s; },
    GM_notification() {},
    GM_xmlhttpRequest: (d) => { setTimeout(() => d.onerror?.({ status: 0, responseText: '' })); return { abort() {} }; },
  };
}

const loose = (url) => {
  const u = new URL(url);
  for (const k of ['token', 'ajax', '_', 'cb', 't', 'time', 'timestamp']) u.searchParams.delete(k);
  return u.origin + u.pathname + [...u.searchParams].map((p) => p.join('=')).sort().join('&');
};

async function replay({ script, device, theme, light, still = false, verdana = false }) {
  const profile = mkdtempSync(join(tmpdir(), 'future-bench-'));
  const chrome = ['/usr/bin/google-chrome-stable', '/usr/bin/google-chrome', '/usr/bin/chromium'].find(existsSync);
  const child = spawn(process.env.FUTDEV_CHROME ?? chrome, ['--headless=new', `--user-data-dir=${profile}`, '--remote-debugging-port=0', '--no-first-run', '--hide-scrollbars', '--force-color-profile=srgb', '--mute-audio', ...(device === 'phone' ? [] : ['--blink-settings=primaryHoverType=2,availableHoverTypes=2,primaryPointerType=4,availablePointerTypes=4']), 'about:blank'], { stdio: 'ignore' });
  const gone = new Promise((r) => child.once('exit', r));
  let port = 0;
  for (let i = 0; i < 100 && !port; i++) {
    await sleep(100);
    port = Number((await readFile(join(profile, 'DevToolsActivePort'), 'utf8').catch(() => '')).split('\n')[0]);
  }
  const cdp = await connect(port);
  const { targetInfos } = await cdp.send('Target.getTargets');
  const { sessionId: sid } = await cdp.send('Target.attachToTarget', { targetId: targetInfos.find((t) => t.type === 'page').targetId, flatten: true });
  const send = (m, p) => cdp.send(m, p, sid);
  await send('Page.enable');
  await send('Runtime.enable');
  await send('Performance.enable');
  await send('Fetch.enable', { patterns: [{ urlPattern: '*' }] });
  const phone = device === 'phone';
  await send('Emulation.setDeviceMetricsOverride', phone ? { width: 390, height: 844, deviceScaleFactor: 2, mobile: true } : { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
  if (phone) await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  // Where Verdana is not installed (Linux) a narrower face takes its place: DejaVu Sans has its widths, as players see it.
  const wide = (text) => text.replace(/\bVerdana\b/g, "'DejaVu Sans'");
  const source = script === 'none' ? '' : (verdana ? wide : String)(await readFile(script, 'utf8'));
  const version = /@version\s+(\S+)/.exec(source)?.[1] ?? '';
  const names = ['unsafeWindow', 'GM_info', ...[...source.matchAll(/^\/\/ @grant\s+(GM_\w+)/gm)].map((m) => m[1])];
  const files = new Map();
  let rec = null;
  let exact = new Map();
  let near = new Map();
  const missed = new Set();
  let added = [];
  let state = null;
  const inject = async () => {
    for (const identifier of added) await send('Page.removeScriptToEvaluateOnNewDocument', { identifier });
    added = [];
    const add = async (code) => added.push((await send('Page.addScriptToEvaluateOnNewDocument', { source: code })).identifier);
    await add(`(${prepare})(${JSON.stringify({ ...state, version, still })})\n//# sourceURL=bench.js`);
    if (source) await add(`(function(){const p=globalThis.__benchApi;if(!p)return;(function(${names.join(',')}){${source}\n}).apply(window,${JSON.stringify(names)}.map((n)=>p[n]));})();\n//# sourceURL=future.user.js`);
  };
  cdp.on(async (m) => {
    if (m.sessionId !== sid || m.method !== 'Fetch.requestPaused') return;
    const { requestId, request } = m.params;
    const hit = exact.get(request.method + request.url) ?? near.get(request.method + loose(request.url));
    if (!hit) {
      missed.add(`${request.method} ${request.url.slice(0, 160)}`);
      return void send('Fetch.failRequest', { requestId, errorReason: 'Failed' }).catch(() => {});
    }
    if (!files.has(hit.file)) {
      const body = await readFile(join(DIR, 'files', hit.file));
      files.set(hit.file, verdana && hit.type.includes('css') ? Buffer.from(wide(body.toString('utf8'))).toString('base64') : body.toString('base64'));
    }
    const text = /text|json|javascript|xml|svg/.test(hit.type);
    await send('Fetch.fulfillRequest', { requestId, responseCode: hit.status >= 300 && hit.status < 400 ? 200 : hit.status, responseHeaders: [{ name: 'content-type', value: hit.type + (text ? '; charset=utf-8' : '') }, { name: 'access-control-allow-origin', value: '*' }], body: files.get(hit.file) }).catch(() => {});
  });
  return {
    send, missed,
    /** `edit`: changes the page's own HTML before the browser gets it. */
    async open(page, edit) {
      rec = JSON.parse(await readFile(join(DIR, `${page}.json`), 'utf8'));
      // Cards put in by hand show icons this page did not need: from the scanner's recording.
      if (edit && page !== 'scanner') rec.responses.unshift(...JSON.parse(await readFile(join(DIR, 'scanner.json'), 'utf8')).responses.filter((r) => r.type.startsWith('image/')));
      exact = new Map(rec.responses.map((r) => [r.method + r.url, r]));
      near = new Map(rec.responses.map((r) => [r.method + loose(r.url), r]));
      const gm = {};
      const local = {};
      for (const [k, v] of Object.entries(rec.local)) k.startsWith(GM) ? (gm[k.slice(GM.length)] = v) : (local[k] = v);
      const own = exact.get(`GET${rec.url}`);
      const html = await readFile(join(DIR, 'files', own.file), 'utf8');
      if (edit) files.set(own.file, Buffer.from(edit(html)).toString('base64'));
      if (!light) enlarge(gm, /name="ogame-player-id" content="(\d+)"/.exec(html)[1], rec.at);
      if (theme) gm['future:theme'] = JSON.stringify(theme);
      // Orion's grades (S, A…) show after 100 offers seen: the widest tag.
      if (edit) for (const k of Object.keys(gm)) if (k.endsWith(':orion.offers')) gm[k] = JSON.stringify(Object.fromEntries(Array.from({ length: 120 }, (_, i) => [`k${i}`, ['A', i, 1]])));
      state = { at: rec.at, local, session: rec.session, gm };
      await inject();
    },
    /** Writes made-up data over what the recording holds: `make(at, n)` → the account's keys. */
    async fill(make, n) {
      const prefix = Object.keys(state.gm).find((k) => k.endsWith(':marks')).replace(/marks$/, '');
      const own = /name="ogame-player-id" content="(\d+)"/.exec(await readFile(join(DIR, 'files', exact.get(`GET${rec.url}`).file), 'utf8'))[1];
      const base = prefix.replace(/\d+:$/, `${own}:`);
      for (const [k, v] of Object.entries(make(state.at, n))) state.gm[base + k] = JSON.stringify(v);
      await inject();
    },
    /** What the warm-up page stored for the first time is there for the next ones, as for a player going from page to page. */
    async keepNew() {
      const now = JSON.parse(await this.eval('JSON.stringify([[...(__bench.gm ?? [])], { ...sessionStorage }])'));
      for (const [k, v] of now[0]) state.gm[k] ??= v;
      for (const [k, v] of Object.entries(now[1])) state.session[k] ??= v;
      await inject();
    },
    async load(settle) {
      const fired = new Promise((r) => { const off = cdp.on((m) => { if (m.sessionId === sid && m.method === 'Page.loadEventFired') { off(); r(); } }); });
      await send('Page.navigate', { url: rec.url });
      let timer;
      await Promise.race([fired, new Promise((r) => { timer = setTimeout(r, 30_000); })]);
      clearTimeout(timer);
      await sleep(settle);
    },
    /** Everything the page's main thread did so far (ms), whoever asked for it: with and without Future, the true cost. */
    async task() {
      const { metrics } = await send('Performance.getMetrics');
      return metrics.find((m) => m.name === 'TaskDuration').value * 1000;
    },
    async eval(expression) {
      const { result, exceptionDetails } = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
      if (exceptionDetails) throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text);
      return result.value;
    },
    async close() {
      cdp.close();
      child.kill();
      await gone;
      rmSync(profile, { recursive: true, force: true, maxRetries: 5 });
    },
  };
}

/** Future's share of a CPU profile: total, the longest single run without giving the page back, time by function. */
function share(profile) {
  const nodes = new Map(profile.nodes.map((n) => [n.id, n]));
  for (const n of profile.nodes) for (const c of n.children ?? []) nodes.get(c).parent = n;
  const mine = (n) => n.ours ??= n.callFrame.url === 'future.user.js' || (!!n.parent && mine(n.parent));
  const self = new Map();
  const alone = new Map();
  let total = 0;
  let run = 0;
  let longest = 0;
  let before = false;
  profile.samples.forEach((id, i) => {
    const n = nodes.get(id);
    const ms = (profile.timeDeltas[i + 1] ?? 0) / 1000;
    // Garbage collected right after Future's own work counts as Future's.
    const ours = mine(n) || (before && n.callFrame.functionName === '(garbage collector)');
    if (ours) {
      total += ms;
      run += ms;
      longest = Math.max(longest, run);
      const inside = new Set();
      let own = n;
      while (own && own.callFrame.url !== 'future.user.js') own = own.parent;
      if (own) { const f = `${own.callFrame.functionName || 'anonymous'}:${own.callFrame.lineNumber + 1}`; alone.set(f, (alone.get(f) ?? 0) + ms); }
      for (let p = n; p; p = p.parent) if (p.callFrame.url === 'future.user.js') inside.add(`${p.callFrame.functionName || 'anonymous'}:${p.callFrame.lineNumber + 1}`);
      for (const f of inside) self.set(f, (self.get(f) ?? 0) + ms);
    } else run = 0;
    before = ours;
  });
  return { total, longest, self, alone };
}

async function measure(o, pages, n, idle, top) {
  const b = await replay(o);
  const out = [];
  try {
    if (o.device === 'phone') await b.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    await b.send('Profiler.enable');
    await b.send('Profiler.setSamplingInterval', { interval: 200 });
    for (const page of pages) {
      await b.open(page);
      await b.load(idle ? 3000 : 1000); // warm-up: the game's files are in memory from here on
      if (!idle) await b.keepNew();
      const runs = [];
      const by = new Map();
      const own = new Map();
      for (let i = 0; i < (idle ? 1 : n); i++) {
        await b.send('Profiler.start');
        if (idle) await sleep(idle * 1000);
        else await b.load(o.device === 'phone' ? 1200 : 700);
        const { profile } = await b.send('Profiler.stop');
        const s = { ...share(profile), main: await b.task() };
        for (const [f, ms] of s.alone) own.set(f, (own.get(f) ?? 0) + ms / (idle ? 1 : n));
        for (const [f, ms] of s.self) by.set(f, (by.get(f) ?? 0) + ms / (idle ? 1 : n));
        runs.push({ ...s, ...(await b.eval('({ first: __bench.first, last: __bench.last, reads: __bench.reads, writes: __bench.writes, errors: __bench.errors })')) });
      }
      const row = { page, device: o.device, ...Object.fromEntries(['total', 'longest', 'main', 'first', 'last', 'reads', 'writes'].map((k) => [k, Math.round(median(runs.map((r) => r[k])) * 10) / 10])), errors: [...new Set(runs.flatMap((r) => r.errors))] };
      row.top = [...by].sort((x, y) => y[1] - x[1]).slice(0, top).map(([f, ms]) => `${ms.toFixed(1)} ${(own.get(f) ?? 0).toFixed(1)} ${f}`);
      out.push(row);
    }
  } finally {
    await b.close();
  }
  return { rows: out, missed: [...b.missed] };
}

// ─── Orion's cards ───────────────────────────────────────────────────────────────────────────────

/** In the page: these cards in place of the tab's own, as the game puts them in (Future sees them come). */
function fill(html, page) {
  // An account that never scanned has no list on the page: the game's own containers, empty (its styles set the widths).
  if (!document.querySelector('#scannerResultHolder, .orionTabContentWrapper')) {
    const root = document.querySelector('#orioncomponent') ?? document.querySelector('#middle').appendChild(Object.assign(document.createElement('div'), { id: 'orioncomponent' }));
    root.insertAdjacentHTML('beforeend', page === 'scanner' ? '<div id="scanner"><div id="scannerResult"><div id="scannerResultHolder"></div></div></div>' : '<div class="orionTabContentWrapper"></div>');
  }
  if (!document.querySelector('#lithiumAmount, .orionLithiumAmount')) document.querySelector('#orioncomponent').insertAdjacentHTML('beforeend', '<span id="lithiumAmount" hidden>121.000.000</span>');
  let box = document.querySelector(page === 'scanner' ? '#scannerResultHolder' : '.orionTabContentWrapper');
  if (page !== 'scanner') box.className = 'orionTabContentWrapper anomalyMissions';
  box.innerHTML = html;
}

/** In the page: every card's reward figures and Future's, read as drawn. */
function inspect() {
  const faults = [];
  const heights = [];
  const places = new Set();
  const shapes = new Set();
  const cards = [...document.querySelectorAll('.fut-or-card')];
  // The lithium box: its first line inside it, with the free lithium at its shortest and at its widest.
  const box = document.querySelector('.fut-or-box');
  const free = box?.querySelector('.fut-or-free b');
  const figure = free?.textContent;
  for (const v of free ? [figure, '0', '-888,8M'] : []) {
    free.textContent = v;
    const edge = box.getBoundingClientRect();
    const row = [...box.querySelectorAll('.fut-or-head > *, .fut-or-tools > *, .fut-or-sort select')].map((e) => [e, e.getBoundingClientRect()]);
    for (const [e, r] of row) if (r.left < edge.left - 0.5 || r.right > edge.right + 0.5) faults.push(`box (${v}): out of it by ${Math.round(r.right - edge.right)}px: ${e.className || e.localName}`);
    heights.push([`box ${v}`, Math.round(box.querySelector('.fut-or-head').offsetHeight)]);
  }
  if (free) free.textContent = figure;
  for (const card of cards) {
    const name = `card ${card.querySelector('.scannerResultRow:not(.header) a, .nodeCoords')?.textContent} (${card.querySelectorAll('.scannerResultRewardsList .rewardLine, .possibleRewardsList .rewardLine').length} rewards)`;
    const zone = card.querySelector('.scannerResultContentData, .anomalyMissionDetails').getBoundingClientRect();
    const parts = [...card.querySelectorAll('.scannerResultRewardsTitle, .possibleRewardsCell .cellLabel, .scannerResultRewardsList .rewardLine, .possibleRewardsList .rewardLine, .fut-or-worth, .fut-or-worth b, .fut-or-worth strong, .fut-or-of, .fut-or-pills:not(.fut-or-now) > *, .scannerResultBriefing, .briefingText, .scannerResultButtonContainer')].map((e) => ({ e, r: e.getBoundingClientRect() })).filter((x) => x.r.width > 1);
    for (const { e, r } of parts) {
      const what = `${e.className.slice(0, 40)} «${e.textContent.trim().replace(/\s+/g, ' ').slice(0, 30)}»`;
      if (r.left < zone.left - 0.5 || r.right > zone.right + 0.5 || r.bottom > zone.bottom + 0.5) faults.push(`${name}: out of the card: ${what}`);
      if (!e.matches('.scannerResultBriefing, .briefingText') && e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline') faults.push(`${name}: cut: ${what}`);
    }
    // The title: the same words on every card, nothing cut or under the tag.
    const title = card.querySelector('.fut-or-titled');
    const tag = title.querySelector('.fut-or-tagbox').getBoundingClientRect();
    for (const [kind, q] of [['rarity', '.fut-or-pips small'], ['verdict', '.fut-or-val .fut-or-word'], ['unit', '.fut-or-val small > span:not(.fut-or-word)']]) {
      const x = title.querySelector(q);
      if (x) shapes.add(`${kind} ${x.getBoundingClientRect().width > 0 ? 'shown' : 'hidden'}`);
    }
    for (const x of title.querySelectorAll('.missionNameText, .missionNameEdit, .missionLevel, .titleTypeIcon, .missionDifficultyStars')) {
      const y = x.getBoundingClientRect();
      if (y.right > tag.left && y.bottom > tag.top && y.top < tag.bottom) faults.push(`${name}: under the tag: ${x.className}`);
      if (x.scrollWidth > x.clientWidth + 1 && getComputedStyle(x).display !== 'inline') faults.push(`${name}: cut: ${x.className} «${x.textContent}»`);
    }
    const edit = title.querySelector('.missionNameEdit');
    if (edit && edit.getBoundingClientRect().top > title.querySelector('.missionNameText').getBoundingClientRect().bottom - 4) faults.push(`${name}: the pencil is under the name`);
    const worth = card.querySelector('.fut-or-worth');
    if (worth) {
      const w = worth.getBoundingClientRect();
      const c = card.getBoundingClientRect();
      places.add([w.left - c.left, c.right - w.right, w.height].map(Math.round).join('/'));
      for (const x of worth.querySelectorAll('b, strong, .fut-or-of')) {
        const y = x.getBoundingClientRect();
        if (y.left < w.left || y.right > w.right || y.top < w.top - 0.5 || y.bottom > w.bottom + 0.5) faults.push(`${name}: out of the value's box: «${x.textContent}»`);
      }
      for (const x of worth.querySelectorAll('b')) if (parseFloat(getComputedStyle(x).fontSize) < 15) faults.push(`${name}: «${x.textContent}» under 15 px`);
    } else faults.push(`${name}: no value`);
    parts.forEach((a, i) => parts.slice(i + 1).forEach((b) => {
      if (a.e.contains(b.e) || b.e.contains(a.e)) return;
      const w = Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left);
      const h = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top);
      if (w > 1 && h > 1) faults.push(`${name}: ${a.e.className.slice(0, 30)} over ${b.e.className.slice(0, 30)}`);
    }));
    heights.push([card.querySelectorAll('.scannerResultRewardsList .rewardLine, .possibleRewardsList .rewardLine').length, Math.round(card.offsetHeight)]);
  }
  // The ranking board: each reward whole or counted in «+n», every row of one height.
  const rows = [...document.querySelectorAll('.fut-or-brow')];
  const tall = new Set(rows.map((r) => Math.round(r.offsetHeight)));
  if (tall.size > 1) faults.push(`board rows of several heights: ${[...tall].join(' ')}`);
  if (new Set(rows.map((r) => Math.round(r.querySelector('.bar').getBoundingClientRect().left))).size > 1) faults.push('board bars not in one column');
  rows.forEach((row, i) => {
    const seen = (x) => x.getBoundingClientRect().width > 0;
    const rw = row.querySelector('.rw');
    const zone = rw.getBoundingClientRect();
    const chips = [...rw.children].filter(seen);
    const name = `board row ${i + 1}`;
    for (const c of chips) {
      const y = c.getBoundingClientRect();
      if (y.left < zone.left - 0.5 || y.right > zone.right + 0.5 || y.top < zone.top - 0.5 || y.bottom > zone.bottom + 0.5) faults.push(`${name}: cut: reward «${c.textContent}»`);
    }
    const more = chips.filter((c) => c.matches('.n')).reduce((s, c) => s + Number(c.textContent), 0);
    const all = cards[i].querySelectorAll('.scannerResultRewardsList .rewardLine').length;
    const shown = chips.filter((c) => !c.matches('.n')).length;
    if (shown + more !== all) faults.push(`${name}: ${shown} rewards and «+${more}» of ${all}`);
    for (const c of row.querySelectorAll('.bar b, .bar small, .pay')) {
      const y = c.getBoundingClientRect();
      const z = (c.closest('.bar') ?? row).getBoundingClientRect();
      if (y.width && (y.right > z.right + 0.5 || y.left < z.left - 0.5)) faults.push(`${name}: cut: «${c.textContent}»`);
    }
  });
  if (rows.length) heights.push(['board', Math.max(...tall)]);
  for (const k of ['rarity', 'verdict', 'unit']) if (shapes.has(`${k} shown`) && shapes.has(`${k} hidden`)) faults.push(`the ${k}'s words on some cards only`);
  if (places.size > 1) faults.push(`value not in one place: ${[...places].join(' ')}`);
  return { cards: cards.length, faults, heights };
}

/** In the page: opens every small window of Orion (core/hover-card) with its part at each edge of the screen. */
async function inspectWindows(phone) {
  const faults = [];
  const kinds = {};
  let seen = 0;
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  // The made-up list has not the game's id: marked as already read, or Future would read it again at every change.
  document.querySelector('.orionTabContentWrapper')?.setAttribute('data-fut-or-synced', '1');
  const query = () => [...document.querySelectorAll('.fut-or-brow, .fut-or-brow .bar, .fut-or-tag, .fut-or-rar, .fut-or-worth, .fut-or-go, .fut-or-prize, .fut-or-free, .fut-or-tank, .fut-or-sum .fut-or-val, .fut-or-chips, .fut-or-cargo, .fut-or-cw')].filter((x) => x.getBoundingClientRect().width);
  const count = query().length;
  let redraws = 0;
  let parts = query();
  for (let i = 0; i < count; i++) {
    // Future redraws when the game's page changes: the same part, drawn again.
    if (!parts[i]?.isConnected) { parts = query(); redraws++; }
    const at = parts[i];
    const kind = at.classList[at.classList[0] === 'fut-or-x' ? 1 : 0];
    if (phone && at.closest('button')) continue;
    // Many offers alike: the edges on the first three of a kind, the place it is in on all.
    kinds[kind] = (kinds[kind] ?? 0) + 1;
    for (const edge of kinds[kind] <= 3 ? ['', 'left:0;top:0', 'right:0;top:0', 'left:0;bottom:0', 'right:0;bottom:0'] : ['']) {
      const style = at.getAttribute('style');
      if (edge) at.style.cssText += `;position:fixed!important;margin:0;z-index:9;${edge}`;
      else at.scrollIntoView({ block: 'center' });
      // A scroll closes the windows: let the one just made pass.
      await wait(40);
      const title = at.getAttribute('title');
      if (phone) (at.getAttribute('title') ? at : at.querySelector('[title]') ?? at).dispatchEvent(new MouseEvent('click', { bubbles: true, composed: true }));
      else at.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
      if (!phone) await wait(175);
      const card = document.querySelector('.fut-hc');
      const name = `window of ${kind}${edge ? ` at ${edge}` : ''}`;
      if (!at.isConnected) break;
      if (!card) faults.push(`${name}: not open`);
      else {
        seen++;
        card.getAnimations().forEach((a) => a.finish());
        const r = card.getBoundingClientRect();
        const v = window.visualViewport;
        const y = at.getBoundingClientRect();
        if (r.left < v.offsetLeft - 0.5 || r.top < v.offsetTop - 0.5 || r.right > v.offsetLeft + v.width + 0.5 || r.bottom > v.offsetTop + v.height + 0.5) faults.push(`${name}: out of the screen`);
        if (Math.min(r.right, y.right) - Math.max(r.left, y.left) > 1 && Math.min(r.bottom, y.bottom) - Math.max(r.top, y.top) > 1) faults.push(`${name}: over what it explains`);
        if (!phone && at.getAttribute('title')) faults.push(`${name}: the plain title is still there`);
        const k = r.width / card.offsetWidth;
        const inner = [...card.querySelectorAll('b, small, .ln > span, .hd > span, .grades i')].filter((e) => e.textContent && !e.querySelector('b, small'));
        const boxes = inner.map((e) => [e, e.getBoundingClientRect()]);
        for (const [e, q] of boxes) {
          if (q.right > r.right - 6 * k || q.left < r.left + 6 * k) faults.push(`${name}: out of it: «${e.textContent.slice(0, 40)}»`);
          if (e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline' && !e.closest('.nm')) faults.push(`${name}: cut: «${e.textContent.slice(0, 40)}»`);
        }
        boxes.forEach(([a, p], i) => boxes.slice(i + 1).forEach(([b, q]) => {
          if (Math.min(p.right, q.right) - Math.max(p.left, q.left) > 1 && Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top) > 2) faults.push(`${name}: «${a.textContent.slice(0, 20)}» over «${b.textContent.slice(0, 20)}»`);
        }));
        if (/undefined|NaN|orion\./.test(card.textContent)) faults.push(`${name}: «${card.textContent.slice(0, 90)}»`);
      }
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
      if (phone) document.body.dispatchEvent(new MouseEvent('click', { bubbles: true, composed: true }));
      if (at.getAttribute('title') !== title) faults.push(`${name}: its title did not come back`);
      if (style === null) at.removeAttribute('style');
      else at.setAttribute('style', style);
    }
  }
  if (redraws > 3) faults.push(`redrawn ${redraws} times`);
  return { seen, faults, kinds, redraws };
}

// ─── main ────────────────────────────────────────────────────────────────────────────────────────

const cmd = args.shift();
/** In the page: opens Future's news and holds one, already read, against a message of the game. */
function inspectNews() {
  const style = (x, keys) => Object.fromEntries(keys.map((k) => [k, getComputedStyle(x)[k]]));
  const parts = [['', ['backgroundColor', 'boxShadow', 'marginBottom', 'borderRadius']], ['.msgTitle', ['color', 'fontSize', 'fontWeight', 'fontFamily']], ['.msgDate', ['fontSize', 'color']]];
  // A plain message in the game's own list: what no module of Future has dressed.
  const plain = document.createElement('div');
  plain.className = 'msg';
  plain.innerHTML = '<div class="msgHead"><div class="msgHeadItem"><div class="msgTitle">x</div></div><div class="msgHeadItem"><div class="msgDate">x</div></div></div>';
  document.querySelector('#messages .messagesHolder').append(plain);
  const read = (m) => parts.map(([q, keys]) => [q, style(q ? m.querySelector(q) : m, keys)]);
  const game = read(plain);
  plain.remove();
  const tab = document.querySelector('.fut-newstab');
  tab.click();
  const box = document.getElementById('fut-news');
  const news = [...box.querySelectorAll('.msg')];
  document.querySelector('#messagescomponent').scrollIntoView();
  const faults = [];
  const r = box.getBoundingClientRect();
  if (box.scrollWidth > box.clientWidth + 1) faults.push('scrolls sideways');
  for (const x of box.querySelectorAll('.top > *, .msg, .msgTitle, .msgDate, .now, li, li b, .stamp')) {
    const y = x.getBoundingClientRect();
    const name = `${x.className || x.tagName} «${x.textContent.slice(0, 24)}»`;
    if (!y.width || !y.height) faults.push(`not drawn: ${name}`);
    if (y.left < r.left - 0.5 || y.right > r.right + 0.5) faults.push(`out of the box: ${name}`);
    if (x.scrollWidth > x.clientWidth + 1 && getComputedStyle(x).display !== 'inline') faults.push(`cut: ${name}`);
  }
  for (const m of news) {
    const row = [...m.querySelector('.msgHead').children].map((x) => x.getBoundingClientRect());
    row.forEach((y, i) => { if (i && (y.left < row[i - 1].right || y.top > row[i - 1].bottom)) faults.push(`head on two lines or overlapping: ${m.querySelector('.msgTitle').textContent}`); });
    for (const li of m.querySelectorAll('li')) if (li.querySelector('.stamp').getBoundingClientRect().right > li.querySelector('b').getBoundingClientRect().left) faults.push('stamp over the text');
  }
  // Opened again, all are read: that is the one to hold against the game's.
  document.querySelector('.mainTabs .singleTab').dispatchEvent(new Event('click'));
  box.remove();
  tab.click();
  const mine = read(document.querySelector('#fut-news .msg:not(.unread)'));
  const unlike = mine.flatMap(([q, st], i) => Object.keys(st).filter((k) => st[k] !== game[i][1][k]).map((k) => `${q || 'box'} ${k} ${game[i][1][k]} -> ${st[k]}`));
  // Shown as at the first visit, two of them still to read.
  [...document.querySelectorAll('#fut-news .msg')].slice(0, 2).forEach((m) => m.classList.add('unread'));
  return { news: news.length, faults, unlike, heights: [...document.querySelectorAll('#fut-news .msg')].map((m) => Math.round(m.getBoundingClientRect().height) || 0) };
}

/** Made-up targets, the widest and the emptiest of everything. */
function targetsData(at, n) {
  const names = ['Capitano Lunghissimo', 'WWWWWWWWWWWWWWWWWWWW', 'Zed', 'Señor Müller-Łódź', 'Ii'];
  const H = 3_600_000;
  const players = {};
  const cards = {};
  const positions = {};
  const spies = {};
  const ranks = Object.fromEntries(['total', 'economy', 'research', 'military', 'lifeform'].map((k) => [k, { at, ranks: {} }]));
  const status = {};
  for (let i = 0; i < n; i++) {
    const id = 900_000 + i;
    players[id] = { flag: 'target', name: names[i % 5], at, ...(i % 3 === 0 ? { note: 'Esce sempre con la flotta dopo le ventidue, occhio alla luna di 4:499:15' } : {}) };
    const size = i === 0 ? 18 : i % 7;
    const planets = Array.from({ length: size }, (_, p) => ({ id: p + 1, name: 'Avamposto lontanissimo', coords: i === 0 && p === 9 ? '1:159:4' : `${1 + (p % 9)}:${490 - p}:${1 + ((p + i) % 15)}`, moon: p % 2 ? null : { id: p, name: 'm', size: 8000 } }));
    if (i % 6 !== 5) cards[id] = { id, name: names[i % 5], at, updated: at - 9 * H, planetsSince: at - 900 * H, scores: { total: { points: 88_888_888_888, rank: 1888 + i }, economy: { points: 44_444_444_444, rank: 2888 }, research: { points: 22_222_222_222, rank: 3888 }, military: { points: 33_333_333_333, rank: 1088 }, lifeform: { points: 0, rank: 2000 } }, ships: 888_888_888, planets };
    planets.forEach((p, k) => {
      if (k % 5 === 4) return;
      positions[p.coords] = { player: id, name: p.name, moon: !!p.moon, debris: [888_888_888, 0, 88_800, 5][k % 4], act: [k % 3 ? 59 : '*', 45], at: at - [0.1, 7, 60, 2000][k % 4] * H, ...(k % 3 ? {} : { was: { debris: k % 2 ? 999_999_999 : 12, at: at - 90 * H } }) };
      if (k % 2 === 0) spies[`s${id}.${k}`] = { key: p.coords, id: `s${id}.${k}`, at: at - (k + 0.3) * 3 * H, coords: p.coords, moon: k % 4 === 0, playerId: id, playerName: 'x', statuses: [], activity: 60, res: { metal: 1e9, crystal: 1e9, deuterium: 1e9 }, loot: 0.5, fleetValue: [888_888_000_000, 0, -1][(k / 2) % 3], defValue: 0 };
    });
    if (i % 4 === 1) status[id] = { s: [['vacation', 'longinactive'], ['banned'], ['inactive']][(i >> 2) % 3], at };
    ranks.total.ranks[id] = [1888 + i, 88_888_888_888]; ranks.economy.ranks[id] = [1, 44_444_444_444]; ranks.research.ranks[id] = [1, 22_222_222_222]; ranks.military.ranks[id] = [1, 33_333_333_333 + (n - i) * 1e6]; ranks.lifeform.ranks[id] = [1, 0];
  }
  return {
    marks: { players, recent: [], lastFlag: 'target' }, 'marks.view': { open: true, flagTab: 'target', player: null }, 'marks.round': null, 'galaxy.players': cards, positions, 'spy.board': spies, 'player.status': status, 'positions.sure': 1,
    'universe.ranks': ranks.total, ...Object.fromEntries(['economy', 'research', 'military', 'lifeform'].map((k) => [`universe.ranks.${k}`, ranks[k]])),
  };
}

/** In the page: brings the bar to one view, then looks for anything cut, overlapping, sideways or out of reach. */
async function inspectTargets(view) {
  const root = () => document.getElementById('fut-side').shadowRoot;
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const t0 = performance.now();
  if (view === 'round') root().querySelector('.round .sw').click();
  if (view === 'options') root().querySelector('.round .where2 button').click();
  if (view === 'rank') { root().querySelector('.round .where2 button').click(); [...root().querySelectorAll('.sort button')].at(-1).click(); }
  if (view === 'round' && !root().querySelector('.ps .pl .row.active')) return { faults: ['the planets of the round are not open'], rows: 0, ms: 0 };
  if (view === 'sheet') root().querySelector('.ps .pname').click();
  const ms = Math.round(performance.now() - t0);
  if (view === 'sheet') for (let i = 0; i < 40 && !root().querySelector('.pl .row'); i++) await wait(50);
  if (view === 'points') { root().querySelector('.fold summary').click(); await wait(80); }
  const side = root().querySelector('.side');
  const box = side.getBoundingClientRect();
  const scroll = root().querySelector('.scroll').getBoundingClientRect();
  const faults = [];
  const label = (x) => `${x.className || x.tagName} «${(x.textContent || '').slice(0, 26)}»`;
  if (side.scrollWidth > side.clientWidth + 1 || root().querySelector('.scroll').scrollWidth > root().querySelector('.scroll').clientWidth + 1) faults.push('scrolls sideways');
  const px = root().querySelector('.scroll').clientHeight;
  if (px < 120) faults.push(`only ${px} px left for the list`);
  const touch = document.getElementById('fut-touchbar')?.getBoundingClientRect();
  if (touch?.height && box.bottom > touch.top + 1) faults.push('under the touch bar');
  // A name, a note and the round's line may end with «…» (their title has it whole); nothing else may.
  const may = '.pname, .pnote, .where2 span, .pn, .title .name';
  for (const x of side.querySelectorAll('button, a, .cell-r, .age, .act, .coords, .chip, .sum b, .sum .k, .score b, .score .k, .count, .cols span, .round label span, .sort button, .foot span, .fold summary *, .actions span')) {
    const y = x.getBoundingClientRect();
    const st = getComputedStyle(x);
    if (!y.width || st.visibility === 'hidden') continue;
    if (y.left < box.left - 0.5 || y.right > box.right + 0.5) faults.push(`out of the bar: ${label(x)}`);
    if (!x.matches(may) && st.display !== 'inline' && x.scrollWidth > x.clientWidth + 1) faults.push(`cut: ${label(x)} ${x.scrollWidth}>${x.clientWidth}`);
  }
  for (const row of side.querySelectorAll('.row, .cols, .round .line, .sum')) {
    const kids = [...row.children].map((x) => [x, x.getBoundingClientRect()]).filter(([, y]) => y.width);
    kids.forEach(([x, y], i) => { if (i && y.left < kids[i - 1][1].right - 0.5 && y.top < kids[i - 1][1].bottom) faults.push(`over its neighbour: ${label(x)}`); });
  }
  const on = side.querySelector('.ps .pl .row.active')?.getBoundingClientRect();
  if (view === 'round' && (on.top < scroll.top - 1 || on.bottom > scroll.bottom + 1)) faults.push('the planet on screen is out of sight');
  const rows = [...side.querySelectorAll('.ps .row, .pl:not(.gone) .row')].filter((x) => { const y = x.getBoundingClientRect(); return y.top >= scroll.top - 1 && y.bottom <= scroll.bottom + 1; }).length;
  return { faults: [...new Set(faults)], rows, ms };
}

/** Everything in the planet menu that answers to a pointer, a finger or a key, used for real: what it must do, and nothing else. */
async function clicks(b, d, size) {
  const phone = d === 'phone';
  const faults = [];
  const redraw = () => b.eval(`__lab.draw({ lang: 'it', n: 8, moons: 'all', figures: 'usual', settings: { showTotals: true, showFleet: true, summary: 'ribbon', size: '${size}' } }); __lab.state()`);
  const at = (sel) => b.eval(`(() => { const e = document.querySelector(${JSON.stringify(sel)}); if (!e) return null; const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; })()`);
  const press = async ([x, y]) => {
    if (phone) {
      await b.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
      await b.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    } else for (const type of ['mousePressed', 'mouseReleased']) await b.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 });
    await sleep(phone ? 120 : 30);
  };
  const key = async (k, code = k) => {
    for (const type of ['keyDown', 'keyUp']) await b.send('Input.dispatchKeyEvent', { type, key: k, code, windowsVirtualKeyCode: { Tab: 9, Enter: 13, Escape: 27 }[k], ...(k === 'Enter' && type === 'keyDown' ? { text: '\r' } : {}) });
    await sleep(20);
  };
  const expect = (what, got, want) => { if (JSON.stringify(got) !== JSON.stringify(want)) faults.push(`${what}: ${JSON.stringify(got)}, not ${JSON.stringify(want)}`); };
  const R = '#planet-1000 ';
  const table = [
    [`${R}.planetPic`, 'open 1000'], [`${R}.planet-name`, 'open 1000'], [`${R}.planet-koords`, 'open 1000'], [`${R}a.planetlink .fut-c`, 'open 1000'], [`${R}a.planetlink .fut-age`, 'open 1000'], [`${R}a.planetlink .fut-queue`, 'open 1000'],
    [`${R}.icon-moon`, 'open 1001'], [`${R}a.moonlink .fut-c`, 'open 1001'], [`${R}a.moonlink .fut-age`, 'open 1001'], [`${R}a.moonlink .fut-queue`, 'open 1001'],
    [`${R}.fut-plan-p`, 'plan 1000'], [`${R}.fut-plan-m`, 'plan 1001'], ['.fut-toolbar .fut-cell', 'dashboard'], ['.fut-toolbar .fut-cell + .fut-cell', 'plan'], ['.fut-tool-sync', 'sync'], ['.fut-tool-settings', 'settings'],
    ['#planet-1002 .fut-move', null], ['.fut-colonies', null], ['.fut-totals .fut-sum-head', null],
  ];
  for (const [sel, want] of table) {
    await redraw();
    const p = await at(sel);
    if (!p) { faults.push(`${sel}: not on the page`); continue; }
    await press(p);
    const s = await b.eval('__lab.state()');
    // A finger near a link counts as on it (the browser's own aim): the colony line is not judged on a phone.
    if (!phone || sel !== '.fut-colonies') expect(`click ${sel}`, s.did, want ? [want] : []);
    if (phone && want && s.card) faults.push(`tap ${sel}: the hover card opened under the finger`);
  }
  // Fleets in flight: the details open, the same place closes them, and the planet is not opened.
  await redraw();
  await press(await at(`${R}.fut-flights`));
  let s = await b.eval('__lab.state()');
  expect('fleets, first click', [s.did, s.tip || s.note], [[], true]);
  await press(await at(`${R}.fut-flights`));
  s = await b.eval('__lab.state()');
  expect('fleets, second click', [s.did, s.tip || s.note], [[], false]);
  if (phone) return faults;
  // The ribbon turns to the daily figures and back.
  const ribbon = () => b.eval(`document.querySelector('.fut-sum-turn').textContent`);
  const stock = await ribbon();
  await press(await at('.fut-sum-turn'));
  const day = await ribbon();
  await press(await at('.fut-sum-turn'));
  expect('ribbon', [day.startsWith('+'), day !== stock, await ribbon()], [true, true, stock]);
  // The mouse at rest opens the card, Escape closes it; away from the planet it closes by itself.
  await redraw();
  const [x, y] = await at(`${R}.planet-name`);
  await b.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 5, y: 5 });
  await b.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y });
  await sleep(260);
  expect('card on hover', (await b.eval('__lab.state()')).card, true);
  // Beside the row and inside the screen, at every size.
  expect('card beside its row', await b.eval(`(() => { const c = document.getElementById('fut-planet-card').getBoundingClientRect(), r = document.querySelector('${R}').getBoundingClientRect(); return [Math.abs(r.left - 8 - c.right) < 2, c.top >= 0, c.bottom <= innerHeight]; })()`), [true, true, true]);
  await key('Escape');
  expect('card after Escape', (await b.eval('__lab.state()')).card, false);
  await b.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 5, y: 5 });
  await sleep(300);
  // The keyboard reaches every key of the menu, in the order it is drawn.
  await redraw();
  await b.eval(`document.querySelector('.fut-toolbar .fut-cell').focus()`);
  const walk = [];
  for (let i = 0; i < 9; i++) {
    walk.push(await b.eval(`((e) => /fut-tool-(\\w+)/.exec(e.className)?.[1] ?? /(fut-cell|planetlink|moonlink|fut-plan-[pm]$)/.exec(e.className)?.[1] ?? e.className)(document.activeElement)`));
    await key('Tab');
  }
  expect('Tab order', walk, ['fut-cell', 'fut-cell', 'sync', 'settings', 'planetlink', 'moonlink', 'fut-plan-p', 'fut-plan-m', 'planetlink']);
  await b.eval(`document.querySelector('${R}.fut-plan-p').focus(); __lab.state()`);
  expect('plan card on focus', (await b.eval('__lab.state()')).tip, true);
  await key('Escape');
  expect('plan card after Escape', (await b.eval('__lab.state()')).tip, false);
  await key('Enter');
  expect('plan from the keyboard', (await b.eval('__lab.state()')).did, ['plan 1000']);
  return faults;
}

const pagesArg = opt('--pages', null)?.split(',');
const device = opt('--device', null);
const o = { script: opt('--script', join(ROOT, 'dist', 'future.user.js')), theme: opt('--theme', null), light: has('--light') };
const n = Number(opt('--n', 10));
const idle = Number(opt('--idle', 0));
const top = Number(opt('--top', 0));
const json = opt('--json', null);
const verbose = has('--missed');
const lang = opt('--lang', null);
const shotsOnly = has('--shots-only');
if (cmd === 'record') {
  await record(args[0]?.split(',') ?? PAGES);
  process.exit(0);
}
const pages = pagesArg ?? PAGES.filter((p) => existsSync(join(DIR, `${p}.json`)));
if (cmd === 'run') {
  // Up to four Chromes at a time, each on its own core: more would slow each other down.
  const jobs = (device ? [device] : ['pc', 'phone']).flatMap((d) => pages.map((p) => ({ d, p })));
  const rows = [];
  const missed = new Set();
  await Promise.all(Array.from({ length: Math.min(4, jobs.length) }, async () => {
    for (let j = jobs.shift(); j; j = jobs.shift()) {
      const r = await measure({ ...o, device: j.d }, [j.p], n, idle, top);
      rows.push(...r.rows);
      r.missed.forEach((m) => missed.add(m));
    }
  }));
  rows.sort((a, b) => a.device.localeCompare(b.device) || pages.indexOf(a.page) - pages.indexOf(b.page));
  console.log('device page              total longst   main  first   last  reads writes');
  for (const r of rows) {
    console.log(`${r.device.padEnd(6)} ${r.page.padEnd(16)} ${[r.total, r.longest, r.main, r.first, r.last, r.reads, r.writes].map((x) => String(x).padStart(6)).join(' ')} ${r.errors.join(' | ')}`);
    r.top.forEach((t) => console.log(`         ${t}`));
  }
  if (verbose) console.log([...missed].join('\n'));
  if (json) await writeFile(json, JSON.stringify(rows, null, 1));
} else if (cmd === 'shots') {
  const dir = resolve(args[0]);
  await mkdir(dir, { recursive: true });
  const jobs = (device ? [device] : ['pc', 'phone']);
  await Promise.all(jobs.map(async (d) => {
    const b = await replay({ ...o, device: d, still: true });
    try {
      const shoot = async (name) => {
        const { data } = await b.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: d === 'pc' });
        await writeFile(join(dir, `${name}-${d}${o.theme ? `-${o.theme}` : ''}.png`), Buffer.from(data, 'base64'));
      };
      // Nothing moving, and not the ping: its figure is this load's own.
      const calm = "const css = '*, *::before, *::after { animation: none !important; transition: none !important; caret-color: transparent !important; } #fut-ping { visibility: hidden !important; }'; for (const r of [document, ...[...document.querySelectorAll('*')].map((e) => e.shadowRoot).filter(Boolean)]) (r.head ?? r).append(Object.assign(document.createElement('style'), { textContent: css }));";
      for (const p of pages) {
        await b.open(p);
        await b.load(1500);
        await b.eval(`{ ${calm} }`);
        await shoot(p);
      }
      // Future's windows, each of its tabs (they live in shadow roots under <body>).
      const windows = { settings: '.fut-tool-settings', dashboard: '.fut-toolbar .fut-cell:nth-of-type(1)', planner: '.fut-toolbar .fut-cell:nth-of-type(2)', journal: '[data-fut-dock="journal"] .head', targets: '[data-fut-dock="targets"] .head' };
      await b.open('overview');
      const roots = "[...document.querySelectorAll('body > *')].flatMap((e) => (e.shadowRoot ? [e.shadowRoot] : /^fut-/.test(e.id) ? [e] : []))";
      const tabs = `${roots}.flatMap((r) => [...r.querySelectorAll('.tabs button, [role=tab], .item[data-section]')])`;
      for (const [name, button] of Object.entries(windows)) {
        await b.load(900);
        if (!(await b.eval(`{ const e = document.querySelector(${JSON.stringify(button)}); e?.click(); !!e }`))) throw new Error(`no button for ${name}: ${button}`);
        await sleep(400);
        const count = await b.eval(`${tabs}.length`);
        for (let i = 0; i < Math.max(1, count); i++) {
          await b.eval(`{ ${tabs}[${i}]?.click(); }`);
          await sleep(120);
          await b.eval(`{ ${calm} }`);
          await sleep(60);
          await shoot(`${name}-${i}`);
        }
      }
    } finally {
      await b.close();
    }
  }));
  console.log(dir);
} else if (cmd === 'cards') {
  const dir = resolve(args[0]);
  await mkdir(dir, { recursive: true });
  const themes = o.theme ? [o.theme] : ['plancia', 'rame', 'nebula', 'neon'];
  const langs = lang ? [lang] : LANGS;
  // Lithium stored in the recording is about 100M: a cost it pays, one it pays in part, one it never pays.
  const costs = [12_773_000, 260_000_000, 9_900_000_000];
  const grid = [];
  for (const long of [false, true]) for (let k = 1; k <= MOST; k++) grid.push({ rewards: k, long, cost: costs[grid.length % 3] });
  // Then the kinds alone, and a mission without a value of its own.
  grid.push({ rewards: [5], cost: costs[0] }, { rewards: [3, 4], cost: costs[1] }, { rewards: [0, 5], long: true, cost: costs[2] });
  // Titles short and long, one star to five.
  grid.forEach((c, i) => { c.stars = 1 + (i % 5); if (i % 3) c.name = ['Difendere', 'Consegna: Metallo'][i % 3 - 1]; });
  const small = [{ rewards: 6, cost: costs[0], stars: 5 }, { rewards: [2], long: true, cost: costs[0], delivery: true, name: 'Consegna: Metallo', stars: 1 }, { rewards: [0, 1, 5], cost: costs[1], name: 'Difendere', stars: 2 }];
  const jobs = themes.flatMap((theme) => (device ? [device] : ['pc', 'phone']).map((d) => ({ theme, d })));
  const found = [];
  const seen = { cards: 0, tall: new Map() };
  await Promise.all(jobs.map(async ({ theme, d }) => {
    const b = await replay({ ...o, theme, device: d, still: true, verdana: true });
    try {
      for (const lg of langs) for (const page of ['scanner', 'orion']) {
        await b.open(page, (html) => html.replace(/(<meta name="ogame-(?:ui-)?language" content=")\w+/g, `$1${lg}`));
        await b.load(900);
        const make = page === 'scanner' ? scanCard : missionCard;
        const show = (set) => b.eval(`(${fill})(${JSON.stringify(set.map((c, i) => make({ ...c, lang: lg, n: i + 1 })).join('\n'))}, ${JSON.stringify(page)})`);
        await b.eval(`document.querySelector('.fut-or-board-btn[aria-pressed=false]')?.click()`);
        await show(small);
        await sleep(500);
        await b.eval(`document.querySelector('.fut-or-box').scrollIntoView()`);
        const { data } = await b.send('Page.captureScreenshot', { format: 'png' });
        await writeFile(join(dir, `${page}-${d}-${lg}-${theme}.png`), Buffer.from(data, 'base64'));
        if (shotsOnly) continue;
        await show(grid);
        await sleep(400);
        const orders = await b.eval(`[...document.querySelector('.fut-or-box select').options].map((x) => x.value)`);
        for (const by of orders) {
          await b.eval(`{ const s = document.querySelector('.fut-or-box select'); s.value = ${JSON.stringify(by)}; s.dispatchEvent(new Event('change', { bubbles: true })); }`);
          await sleep(120);
          const got = await b.eval(`(${inspect})()`);
          seen.cards += got.cards;
          for (const [k, v] of got.heights) seen.tall.set(`${page}-${d}-${k}`, Math.max(v, seen.tall.get(`${page}-${d}-${k}`) ?? 0));
          for (const f of got.faults) found.push(`${page} ${d} ${lg} ${theme} ${by}: ${f}`);
        }
      }
    } finally {
      await b.close();
    }
  }));
  console.log(`${seen.cards} cards measured, ${found.length} faults`);
  // The same fault on several cards once: a sample of each.
  for (const f of [...new Map(found.map((x) => [x.replace(/^(\S+ \S+ \S+) \S+ \S+ card \S+/, '$1'), x])).values()].slice(0, 40)) console.log(f);
  console.log([...seen.tall].sort().map(([k, v]) => `${k}: ${v}`).join('\n'));
  process.exitCode = found.length ? 1 : 0;
} else if (cmd === 'windows') {
  // Orion's small windows (hover, tap), each opened where it is and at the four corners of the screen.
  const dir = resolve(args[0]);
  await mkdir(dir, { recursive: true });
  const found = [];
  let seen = 0;
  const jobs = (o.theme ? [o.theme] : ['plancia', 'rame', 'nebula', 'neon']).flatMap((theme) => (device ? [device] : ['pc', 'phone']).map((d) => ({ theme, d })));
  await Promise.all(jobs.map(async ({ theme, d }) => {
    const b = await replay({ ...o, theme, device: d, still: true, verdana: true });
    try {
      for (const lg of lang ? [lang] : LANGS) for (const page of ['scanner', 'orion']) {
        await b.open(page, (html) => html.replace(/(<meta name="ogame-(?:ui-)?language" content=")\w+/g, `$1${lg}`));
        await b.load(900);
        await b.eval(`document.querySelector('.fut-or-board-btn[aria-pressed=false]')?.click()`);
        const make = page === 'scanner' ? scanCard : missionCard;
        const set = [{ rewards: 3, cost: 12_773_000, stars: 5 }, { rewards: MOST, long: true, cost: 260_000_000, name: 'Difendere', stars: 2 }, { rewards: [5], cost: 9_900_000_000, name: 'Consegna: Metallo', delivery: true, stars: 1 }, { rewards: [0, 5, 6], cost: 4_100_000, name: 'Risorsa: Cristallo', stars: 3 }];
        await b.eval(`(${fill})(${JSON.stringify(set.map((c, i) => make({ ...c, lang: lg, n: i + 1 })).join('\n'))}, ${JSON.stringify(page)})`);
        await sleep(500);
        // The boxes on a folded mission too.
        const got = await b.eval(`(${inspectWindows})(${d === 'phone'})`);
        seen += got.seen;
        for (const f of got.faults) found.push(`${page} ${d} ${lg} ${theme} ${f}`);
        if (lg === 'it' && theme === jobs[0].theme) console.log(page, d, JSON.stringify(got.kinds), `redraws ${got.redraws}`);
      }
    } finally {
      await b.close();
    }
  }));
  console.log(`${seen} windows opened, ${found.length} faults`);
  for (const f of [...new Map(found.map((x) => [x.replace(/^(\S+ \S+) \S+ \S+/, '$1').replace(/ at [^:]+:[^:]+:?\d*/, ''), x])).values()].slice(0, 40)) console.log(f);
  process.exitCode = found.length ? 1 : 0;
} else if (cmd === 'news') {
  // The inbox's «Future» tab beside the game's messages: the same ground, title and date, nothing cut, nothing sideways.
  const dir = resolve(args[0]);
  await mkdir(dir, { recursive: true });
  const jobs = (o.theme ? [o.theme] : ['plancia', 'rame', 'nebula', 'neon']).flatMap((theme) => (device ? [device] : ['pc', 'phone']).map((d) => ({ theme, d })));
  const found = [];
  let seen = 0;
  await Promise.all(jobs.map(async ({ theme, d }) => {
    const b = await replay({ ...o, theme, device: d, still: true, verdana: true });
    try {
      for (const lg of lang ? [lang] : LANGS) {
        await b.open('messages', (html) => html.replace(/(<meta name="ogame-(?:ui-)?language" content=")\w+/g, `$1${lg}`));
        await b.load(1200);
        const got = await b.eval(`(${inspectNews})()`);
        seen += got.news;
        for (const f of got.faults) found.push(`${d} ${lg} ${theme}: ${f}`);
        if (lg === 'it' && theme === jobs[0].theme) console.log(`${d}: heights ${got.heights.join(' ')}; unlike the game's: ${got.unlike.join(', ') || 'nothing'}`);
        const { data } = await b.send('Page.captureScreenshot', { format: 'png' });
        await writeFile(join(dir, `news-${d}-${lg}-${theme}.png`), Buffer.from(data, 'base64'));
      }
    } finally {
      await b.close();
    }
  }));
  console.log(`${seen} news measured, ${found.length} faults`);
  for (const f of found.slice(0, 40)) console.log(f);
  process.exitCode = found.length || !seen ? 1 : 0;
} else if (cmd === 'targets') {
  // The targets bar with made-up players: 1, 5 and 100 of them, the longest names, every list and the sheet.
  const dir = resolve(args[0]);
  await mkdir(dir, { recursive: true });
  const jobs = (o.theme ? [o.theme] : ['plancia', 'rame', 'nebula', 'neon']).flatMap((theme) => (device ? [device] : ['pc', 'phone']).map((d) => ({ theme, d })));
  const found = [];
  let views = 0;
  // Four browsers at a time.
  await Promise.all(Array.from({ length: 4 }, async () => {
    for (let j = jobs.shift(); j; j = jobs.shift()) {
      const { theme, d } = j;
      const b = await replay({ ...o, light: true, theme, device: d, still: true });
      try {
        for (const lg of lang ? [lang] : LANGS) {
          for (const many of [1, 5, 100]) {
            await b.open('galaxy', (html) => html.replace(/(<meta name="ogame-(?:ui-)?language" content=")\w+/g, `$1${lg}`));
            await b.fill(targetsData, many);
            await b.load(many === 100 ? 900 : 700);
            for (const view of ['list', 'round', 'options', 'rank', 'sheet', 'points']) {
              const got = await b.eval(`(${inspectTargets})(${JSON.stringify(view)})`);
              await sleep(60);
              views++;
              for (const f of got.faults) found.push(`${d} ${lg} ${theme} ${many} ${view}: ${f}`);
              if (lg === 'it' && theme === 'plancia' && many === 100) console.log(`${d} ${view}: ${got.rows} rows in sight, drawn in ${got.ms} ms`);
              if ((lg === 'it' && many === 5 && ['round', 'sheet'].includes(view)) || (theme === 'plancia' && many === 100)) {
                const { data } = await b.send('Page.captureScreenshot', { format: 'png' });
                await writeFile(join(dir, `${view}-${many}-${d}-${lg}-${theme}.png`), Buffer.from(data, 'base64'));
              }
            }
          }
        }
      } finally {
        await b.close();
      }
    }
  }));
  console.log(`${views} views measured, ${found.length} faults`);
  for (const f of found.slice(0, 40)) console.log(f);
  process.exitCode = found.length || !views ? 1 : 0;
} else if (cmd === 'menu') {
  // The planet menu drawn by its own module inside the overview (scripts/menu-lab.ts): no page load between two looks.
  const { build } = await import('esbuild');
  const lab = (await build({ entryPoints: [join(ROOT, 'scripts', 'menu-lab.ts')], bundle: true, write: false, format: 'iife', globalName: '__lab', loader: { '.woff2': 'base64' } })).outputFiles[0].text;
  const dir = resolve(args[0]);
  await mkdir(dir, { recursive: true });
  const jobs = (o.theme ? [o.theme] : ['plancia', 'rame', 'nebula', 'neon']).flatMap((theme) => (device ? [device] : ['pc', 'phone']).map((d) => ({ theme, d })));
  const found = new Map();
  let seen = 0;
  await Promise.all(Array.from({ length: 4 }, async () => {
    for (let j = jobs.shift(); j; j = jobs.shift()) {
      const { theme, d } = j;
      const b = await replay({ ...o, light: true, theme, device: d, still: true, verdana: true });
      const note = (list, where) => list.forEach((f) => { const k = f.replace(/«.*»/, ''); found.set(k, { n: (found.get(k)?.n ?? 0) + 1, where: found.get(k)?.where ?? where, f }); });
      try {
        await b.open('overview');
        await b.load(1500);
        await b.eval(`${lab}; globalThis.__lab = __lab; document.fonts.ready.then(() => 1)`);
        if (theme === 'plancia') {
          const r = await b.eval(`__lab.switches('it')`);
          seen += r.seen;
          note(r.faults, `${d} switches`);
        }
        if (theme === 'plancia') for (const size of ['normal', 'huge']) note(await clicks(b, d, size), `${d} clicks ${size}`);
        const views = ['bar', 'deeds', 'ribbon', 'table'];
        const sizes = ['normal', 'large', 'huge'];
        const look = async (scene, shot) => {
          note(await b.eval(`__lab.draw(${JSON.stringify(scene)}); __lab.inspect()`), `${d} ${theme} ${JSON.stringify(scene)}`);
          seen++;
          if (!shot) return;
          const { data } = await b.send('Page.captureScreenshot', { format: 'png' });
          await writeFile(join(dir, `menu-${shot}-${d}-${theme}.png`), Buffer.from(data, 'base64'));
        };
        let i = 0;
        for (const lg of lang ? [lang] : LANGS) for (const figures of ['zero', 'usual', 'wide']) for (const totalView of ['msu', 'sum']) for (const extra of [true, false]) {
          const settings = { showTotals: true, showFleet: extra, showFlights: extra, showMoves: extra, totalView };
          // Every size with every form of the summary; then each number of planets, going round the looks.
          for (const size of sizes) for (const summary of views) {
            const shot = lg === 'it' && figures === 'usual' && totalView === 'sum' && extra && `${size}-${summary}`;
            await look({ lang: lg, n: 8, moons: 'half', figures, settings: { ...settings, size, summary } }, shot);
          }
          for (const n of [1, 8, 20]) for (const moons of ['all', 'none', 'half']) {
            await look({ lang: lg, n, moons, figures, settings: { ...settings, size: sizes[i % 3], summary: views[i % 4], contrast: i % 2 === 1, totalsTop: i % 5 === 0, showPlan: i % 7 !== 0 } }, lg === 'it' && n === 8 && moons === 'all' && figures === 'usual' && totalView === 'sum' && extra && 'mixed');
            i++;
          }
        }
      } finally {
        await b.close();
      }
    }
  }));
  console.log(`${seen} menus measured, ${found.size} kinds of fault`);
  for (const [, x] of [...found].slice(0, 40)) console.log(`${x.n}× ${x.f}\n     ${x.where}`);
  process.exitCode = found.size || !seen ? 1 : 0;
} else if (cmd === 'journal') {
  // The journal drawn by its own module in an empty page (scripts/journal-lab.ts): made-up data, nothing recorded.
  const { build } = await import('esbuild');
  const lab = (await build({ entryPoints: [join(ROOT, 'scripts', 'journal-lab.ts')], bundle: true, write: false, format: 'iife', globalName: '__lab', loader: { '.woff2': 'base64' } })).outputFiles[0].text;
  const dir = resolve(args[0]);
  await mkdir(dir, { recursive: true });
  const SIZES = { pc: [[1440, 900], [1440, 600], [820, 900], [700, 900], [600, 900]], phone: [[390, 844], [360, 640]] };
  const jobs = (o.theme ? [o.theme] : ['plancia', 'rame', 'nebula', 'neon']).flatMap((theme) => (device ? [device] : ['pc', 'phone']).map((d) => ({ theme, d })));
  const found = new Map();
  let seen = 0;
  let bad = 0;
  let moved = 0;
  await Promise.all(Array.from({ length: 4 }, async () => {
    for (let j = jobs.shift(); j; j = jobs.shift()) {
      const { theme, d } = j;
      const b = await replay({ ...o, script: 'none', device: d });
      try {
        await b.eval(`document.write('<!doctype html><html lang="it"><head></head><body></body></html>'); document.close(); ${lab}; globalThis.__lab = __lab; 1`);
        const shoot = async (name) => writeFile(join(dir, `journal-${name}-${d}-${theme}.png`), Buffer.from((await b.send('Page.captureScreenshot', { format: 'png' })).data, 'base64'));
        for (const [i, [width, height]] of SIZES[d].entries()) {
          await b.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: d === 'phone' ? 2 : 1, mobile: d === 'phone' });
          for (const lg of lang ? [lang] : theme === 'plancia' ? LANGS : ['it']) for (const kind of ['total', 'expedition', 'raid', 'orion', 'discovery']) for (const period of ['today', 'yesterday', 'week', 'month', 'all']) for (const anomalies of [0, 9, 100]) {
            const scene = { lang: lg, theme, kind, period, anomalies };
            await b.eval(`__lab.draw(${JSON.stringify(scene)}); document.fonts.ready.then(() => 1)`);
            for (const share of [0, 0.5, 1]) {
              const { room, faults } = await b.eval(`(() => { const room = __lab.scroll(${share}); return { room, faults: __lab.inspect('${kind}') }; })()`);
              seen++;
              if (room) moved++;
              if (faults.length) bad++;
              for (const f of faults) { const k = f.replace(/«.*»/, ''); found.set(k, { n: (found.get(k)?.n ?? 0) + 1, where: found.get(k)?.where ?? `${d} ${width}x${height} ${share} ${JSON.stringify(scene)}`, f }); }
              if (lg === 'it' && i === 0 && period === 'today' && anomalies === 9) await shoot(`${kind}-${share * 100}`);
            }
          }
        }
        await b.eval(`__lab.draw(${JSON.stringify({ lang: 'it', theme, kind: 'expedition', period: 'week', anomalies: 0 })}); __lab.deep()`);
        await shoot('deep');
        await b.eval(`__lab.draw(${JSON.stringify({ lang: 'it', theme, kind: 'expedition', period: 'week', anomalies: 0, empty: true })}); 1`);
        await shoot('empty');
      } finally {
        await b.close();
      }
    }
  }));
  console.log(`${seen} views measured (${moved} with something to scroll), ${bad} with a fault, ${found.size} kinds of fault`);
  for (const [, x] of found) console.log(`${x.n}× ${x.f}\n     ${x.where}`);
  // Nothing that scrolls: the measure would say nothing about scrolling.
  process.exitCode = found.size || !moved ? 1 : 0;
} else {
  console.error('usage: node scripts/bench.mjs record | run | shots <dir> | cards <dir> | news <dir> | targets <dir> | menu <dir> | journal <dir>  (see the top of the file)');
  process.exit(2);
}
