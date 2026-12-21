// Photographs the guide's scans (site/scenes.mjs) in the dev browser: Chrome with Future loaded and a game tab
// open, remote debugging on port 9224 (`npm run dev`, .claude/QUICK_START.md). For each scene: one navigation,
// open and hover only, then the points are measured and the shot taken in the same moment, at 2x.
// Writes public/img/scan-<id>.webp and scans.json (each point as % of its shot). Needs `cwebp` on the PATH.
//   node site/capture.mjs [scene-id ...]
// Never run against an account in a fight: it opens pages, nothing else (see the LIVE ACCOUNT note in scenes.mjs).
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SCENES } from './scenes.mjs';

const ROOT = dirname(fileURLToPath(import.meta.url));
const PORT = 9224;
// Tall enough that a shot never runs under the game's fixed footer bar.
const W = 1440, H = 1400;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
const tab = list.find((t) => t.type === 'page' && /ogame\.gameforge\.com\/game\//.test(t.url));
if (!tab) throw new Error('no game tab in the dev browser');
const ws = new WebSocket(tab.webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener('open', r, { once: true }));
let seq = 0;
const pending = new Map();
const events = [];
ws.addEventListener('message', (m) => {
  const msg = JSON.parse(m.data);
  if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id); } else events.push(msg);
});
const send = (method, params = {}) => new Promise((r) => { const i = ++seq; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
const ev = async (expr) => {
  const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
  if (r.result?.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description ?? r.result.exceptionDetails.text);
  return r.result?.result?.value;
};

/** In the page: the element a find spec names, or null. */
const EL = `(spec) => {
  for (const one of spec.split('||').map((s) => s.trim())) {
    // 'a@n rest': the n-th a, then rest inside it ('details@1 > summary').
    const [, path, nth, rest = ''] = one.match(/^(.*?)(?:@(\\d+)(.*))?$/);
    let all;
    if (path.startsWith('win:')) {
      const [host, ...rest] = path.slice(4).split(' ');
      all = [...(document.getElementById(host)?.shadowRoot?.querySelectorAll(rest.join(' ')) ?? [])];
    } else all = [...document.querySelectorAll(path)];
    // '@n': that match; none: the first one on screen (a hidden tab keeps its own copies).
    const shown = (e) => { const r = e?.getBoundingClientRect(); return !!r && r.width >= 1 && r.height >= 1; };
    let el = nth === undefined ? all.find(shown) : all[+nth];
    if (el && rest.trim()) el = el.querySelector(':scope ' + rest.trim());
    if (!shown(el)) continue;
    return el;
  }
  return null;
}`;
/** The same element as a page-coordinate rect. */
const FIND = `(spec) => { const el = (${EL})(spec); if (!el) return null; const r = el.getBoundingClientRect(); return { x: r.x + scrollX, y: r.y + scrollY, w: r.width, h: r.height }; }`;

/** Every animation at its end state, in the page and in each Future window: a background tab does not run them,
 *  and a window would be caught half transparent. */
const STILL = `(() => {
  const css = '*, *::before, *::after { animation-duration: 0s !important; animation-delay: 0s !important; transition-duration: 0s !important; }';
  for (const root of [document, ...[...document.querySelectorAll('*')].map((e) => e.shadowRoot).filter(Boolean)]) {
    if (root.querySelector?.(':scope > style[data-still], style[data-still]')) continue;
    const s = document.createElement('style');
    s.dataset.still = '';
    s.textContent = css;
    (root === document ? document.head : root).append(s);
  }
})()`;

const outDir = mkdtempSync(join(tmpdir(), 'future-scan-'));
const scansFile = join(ROOT, 'scans.json');
let scans = {};
try { scans = JSON.parse(readFileSync(scansFile, 'utf8')); } catch { /* first run */ }
const only = process.argv.slice(2);

await send('Page.enable');
await send('Page.bringToFront');
await send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 2, mobile: false });
await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });

for (const scene of SCENES.filter((s) => !only.length || only.includes(s.id))) {
  events.length = 0;
  await send('Page.navigate', { url: new URL(scene.url, tab.url).href });
  for (let i = 0; i < 80 && !events.some((e) => e.method === 'Page.loadEventFired'); i++) await sleep(250);
  await sleep(3000);
  await send('Page.bringToFront');
  await ev(STILL);
  if (scene.wait) await sleep(scene.wait);
  // `ready`: a Future part drawn late (Orion's box waits for the game's own redraws): wait for it, nudging the
  // viewport once in a while so the page lays itself out again.
  for (let i = 0; scene.ready && i < 30 && !(await ev(`!!document.querySelector(${JSON.stringify(scene.ready)})`)); i++) {
    if (scene.nudge && i % 2 === 1) await ev(scene.nudge);
    if (i % 4 === 3) {
      await send('Emulation.setDeviceMetricsOverride', { width: W - 8, height: H, deviceScaleFactor: 1, mobile: false });
      await sleep(300);
      await send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 2, mobile: false });
    }
    await sleep(1000);
  }
  // `before`: run ahead of the opens (a side bar left open from an earlier page, closed so a click opens it).
  if (scene.before) { await ev(scene.before); await sleep(800); }
  // Opens a Future window or tab: a plain click on the element itself, so it works inside a shadow root too.
  for (const spec of scene.open ?? []) {
    const ok = await ev(`(() => { const el = (${EL})(${JSON.stringify(spec)}); el?.click(); return !!el; })()`);
    if (!ok) throw new Error(`${scene.id}: nothing to open at ${spec}`);
    await sleep(2500);
  }
  if (scene.hover) {
    const r = await ev(`(${FIND})(${JSON.stringify(scene.hover)})`);
    if (!r) throw new Error(`${scene.id}: nothing to hover at ${scene.hover}`);
    if (r.y + r.h > H) await ev(`scrollTo(0, ${r.y - 200})`);
    const y = await ev('scrollY');
    await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: r.x + r.w / 2, y: r.y - y + r.h / 2 });
    await sleep(1500);
  }
  // Again, for the windows just opened (their shadow roots).
  await ev(STILL);
  await sleep(300);
  if (scene.prep) await ev(scene.prep);
  if (scene.check && !(await ev(scene.check))) throw new Error(`${scene.id}: check failed (${scene.check})`);
  // Each blur spec: a page selector, or 'win:host-id .sel' inside a Future window (its own style sheet).
  for (const spec of [scene.blur ?? []].flat()) {
    const [host, sel] = spec.startsWith('win:') ? [spec.slice(4).split(' ')[0], spec.slice(4).split(' ').slice(1).join(' ')] : ['', spec];
    const root = host ? `document.getElementById(${JSON.stringify(host)})?.shadowRoot` : 'document';
    const n = await ev(`(${root})?.querySelectorAll(${JSON.stringify(sel)}).length ?? 0`);
    if (!n) throw new Error(`${scene.id}: blur matches nothing (${spec})`);
    await ev(`(() => { const s = document.createElement('style'); s.textContent = ${JSON.stringify(`${sel} { filter: blur(5px) !important; }`)}; const r = ${root}; (r === document ? document.head : r).append(s); })()`);
  }

  // `union`: the box around several elements (the menu and the journal under the game's menu, say).
  let area = null;
  for (const spec of scene.clip.union ?? [scene.clip.at]) {
    const r = await ev(`(${FIND})(${JSON.stringify(spec)})`);
    if (!r) throw new Error(`${scene.id}: no clip element ${spec}`);
    area = area ? { x: Math.min(area.x, r.x), y: Math.min(area.y, r.y), w: Math.max(area.x + area.w, r.x + r.w) - Math.min(area.x, r.x), h: Math.max(area.y + area.h, r.y + r.h) - Math.min(area.y, r.y) } : r;
  }
  const pad = scene.clip.pad ?? 0;
  let top = area.y;
  if (scene.clip.top) {
    const t = await ev(`(${FIND})(${JSON.stringify(scene.clip.top)})`);
    if (!t) throw new Error(`${scene.id}: no clip top ${scene.clip.top}`);
    top = t.y;
  }
  let bottom = area.y + area.h;
  if (scene.clip.bottom) {
    const b = await ev(`(${FIND})(${JSON.stringify(scene.clip.bottom)})`);
    if (!b) throw new Error(`${scene.id}: no clip bottom ${scene.clip.bottom}`);
    bottom = b.y + b.h;
  }
  const side = scene.clip.side ?? 0;
  // `pad` is vertical only: sideways the shot keeps the element's own edges, without the game around it.
  const clip = { x: Math.round(area.x - side), y: Math.round(top - pad), width: Math.round(area.w + 2 * side), height: Math.round(bottom - top + 2 * pad), scale: 1 };

  const points = {};
  const all = [...Object.entries(scene.points ?? {}), ...(scene.extra ?? []).map((p, i) => [`x${i + 1}`, p])];
  for (const [n, p] of all) {
    const r = await ev(`(${FIND})(${JSON.stringify(p.at)})`);
    if (!r) {
      if (p.optional) continue;
      throw new Error(`${scene.id}: step ${n} not found (${p.at})`);
    }
    const pct = (v, of) => +((v / of) * 100).toFixed(2);
    points[n] = [pct(r.x - clip.x, clip.width), pct(r.y - clip.y, clip.height), pct(r.w, clip.width), pct(r.h, clip.height)];
    if (points[n].some((v, i) => (i < 2 ? v < -1 || v > 101 : v <= 0))) throw new Error(`${scene.id}: step ${n} falls outside the shot`);
  }

  // A tab the game opens by itself (the lobby) can take the front, and a window nobody looks at may paint no
  // frame: the shot is retried in front, with the metrics set again, before giving up.
  let shot = null;
  for (let i = 0; i < 3 && !shot; i++) {
    await send('Page.bringToFront');
    if (i) await send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 2, mobile: false });
    shot = await Promise.race([send('Page.captureScreenshot', { format: 'png', clip, captureBeyondViewport: true }), sleep(15000).then(() => null)]);
  }
  if (!shot) throw new Error(`${scene.id}: the shot never came`);
  const png = join(outDir, `${scene.id}.png`);
  writeFileSync(png, Buffer.from(shot.result.data, 'base64'));
  execFileSync('cwebp', ['-quiet', '-q', '84', png, '-o', join(ROOT, 'public', 'img', `scan-${scene.id}.webp`)]);
  // `after`: run once the shot is taken, to leave Future as it was (a side bar it remembers open).
  if (scene.after) await ev(scene.after);
  scans[scene.id] = { w: clip.width, h: clip.height, points };
  console.log(`${scene.id}: ${clip.width}x${clip.height}, ${Object.keys(points).length} points`);
  writeFileSync(scansFile, `${JSON.stringify(scans, null, 2)}\n`);
}

await send('Emulation.clearDeviceMetricsOverride');
await send('Emulation.setEmulatedMedia', { features: [] });
ws.close();
