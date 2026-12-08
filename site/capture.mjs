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

/** In the page: the element a find spec names, as a page-coordinate rect, or null. */
const FIND = `(spec) => {
  for (const one of spec.split('||').map((s) => s.trim())) {
    const [path, nth = '0'] = one.split('@');
    let el;
    if (path.startsWith('win:')) {
      const [host, ...rest] = path.slice(4).split(' ');
      el = document.getElementById(host)?.shadowRoot?.querySelectorAll(rest.join(' '))[+nth];
    } else el = document.querySelectorAll(path)[+nth];
    if (!el) continue;
    const r = el.getBoundingClientRect();
    if (r.width < 1 || r.height < 1) continue;
    return { x: r.x + scrollX, y: r.y + scrollY, w: r.width, h: r.height };
  }
  return null;
}`;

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
  for (const spec of scene.open ?? []) {
    const ok = await ev(`(() => { const r = (${FIND})(${JSON.stringify(spec)}); if (!r) return false; const p = document.elementFromPoint(r.x - scrollX + r.w / 2, r.y - scrollY + r.h / 2); (p?.closest('button,a') ?? p)?.click(); return true; })()`);
    if (!ok) throw new Error(`${scene.id}: nothing to open at ${spec}`);
    await sleep(2500);
  }
  if (scene.hover) {
    const r = await ev(`(${FIND})(${JSON.stringify(scene.hover)})`);
    if (!r) throw new Error(`${scene.id}: nothing to hover at ${scene.hover}`);
    await ev(`scrollTo(0, ${Math.max(0, r.y - 200)})`);
    const y = await ev('scrollY');
    await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: r.x + r.w / 2, y: r.y - y + r.h / 2 });
    await sleep(1500);
  }
  if (scene.blur) await ev(`(() => { const s = document.createElement('style'); s.textContent = ${JSON.stringify(`${scene.blur} { filter: blur(5px) !important; }`)}; document.head.append(s); })()`);

  const area = await ev(`(${FIND})(${JSON.stringify(scene.clip.at)})`);
  if (!area) throw new Error(`${scene.id}: no clip element ${scene.clip.at}`);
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
  // `pad` is vertical only: sideways the shot keeps the element's own edges, without the game around it.
  const clip = { x: Math.round(area.x), y: Math.round(top - pad), width: Math.round(area.w), height: Math.round(bottom - top + pad), scale: 1 };

  const points = {};
  for (const [n, p] of Object.entries(scene.points)) {
    const r = await ev(`(${FIND})(${JSON.stringify(p.at)})`);
    if (!r) {
      if (p.optional) continue;
      throw new Error(`${scene.id}: step ${n} not found (${p.at})`);
    }
    const pct = (v, of) => +((v / of) * 100).toFixed(2);
    points[n] = [pct(r.x - clip.x, clip.width), pct(r.y - clip.y, clip.height), pct(r.w, clip.width), pct(r.h, clip.height)];
    if (points[n].some((v, i) => (i < 2 ? v < -1 || v > 101 : v <= 0))) throw new Error(`${scene.id}: step ${n} falls outside the shot`);
  }

  const shot = await send('Page.captureScreenshot', { format: 'png', clip, captureBeyondViewport: true });
  const png = join(outDir, `${scene.id}.png`);
  writeFileSync(png, Buffer.from(shot.result.data, 'base64'));
  execFileSync('cwebp', ['-quiet', '-q', '84', png, '-o', join(ROOT, 'public', 'img', `scan-${scene.id}.webp`)]);
  scans[scene.id] = { w: clip.width, h: clip.height, points };
  console.log(`${scene.id}: ${clip.width}x${clip.height}, ${Object.keys(points).length} points`);
}

await send('Emulation.clearDeviceMetricsOverride');
await send('Emulation.setEmulatedMedia', { features: [] });
writeFileSync(scansFile, `${JSON.stringify(scans, null, 2)}\n`);
ws.close();
