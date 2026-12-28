// Films the guide's demonstrations (site/films.mjs) in the dev browser: Future as it is, used for real, on a computer
// and on a phone. Writes public/film/<id>-<pc|phone>.mp4, its first frame as a .webp still, and films.json (size,
// length, when each caption starts). Needs ffmpeg and cwebp on the PATH.
//   node site/film.mjs [film-id ...] [--device pc|phone]
// Two guards on other players' data. What `hide` names is blurred by a style sheet every Future window is born with,
// so nothing is drawn in the clear first. And at every frame the page looks for any player name or coordinates left
// readable: one is enough to stop, and no film is written.
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { EL, LOOK, openTab, otherPlayers, sleep } from './browser.mjs';
import { FILMS } from './films.mjs';
import { noteTaken } from './fresh.mjs';
import { putBack, remembered } from './stage.mjs';

const ROOT = dirname(fileURLToPath(import.meta.url));
const OUT = join(ROOT, 'public', 'film');
const JSON_FILE = join(ROOT, 'films.json');
const FPS = 30;
/** The end melts into the beginning over this long: the film loops without a jump. */
const FADE = 0.4;
const MAX_BYTES = 700_000;
// Low enough for the film and its captions to share a screen of the guide.
const DEVICES = {
  pc: { w: 1440, h: 720, dpr: 2, out: 1200 },
  phone: { w: 390, h: 720, dpr: 2, out: 780 },
};
const args = process.argv.slice(2);
const at = args.indexOf('--device');
const devices = at < 0 ? Object.keys(DEVICES) : [args.splice(at, 2)[1]];
const films = FILMS.filter((f) => !args.length || args.includes(f.id));

/** In the page, before anything else: Future's windows are born with the blur; the guard counts what escapes it. */
const GUARD = ({ page = null, side = null } = {}, names) => {
  const css = (sel) => `:is(${sel}) { filter: blur(9px) !important; }`;
  const attach = Element.prototype.attachShadow;
  Element.prototype.attachShadow = function (init) {
    const root = attach.call(this, init);
    if (side) { const s = new CSSStyleSheet(); s.replaceSync(css(side)); root.adoptedStyleSheets = [...root.adoptedStyleSheets, s]; }
    return root;
  };
  const s = new CSSStyleSheet();
  if (page) s.replaceSync(css(page));
  document.adoptedStyleSheets = [...document.adoptedStyleSheets, s];
  const film = (window.__film = { on: false, frames: 0, seen: 0, leaks: new Set() });
  const look = window.__look(names);
  const tick = () => { if (film.on) { film.frames++; const l = look(); film.seen += l.seen; for (const x of l.leaks) film.leaks.add(x); } requestAnimationFrame(tick); };
  requestAnimationFrame(tick);
};

/** In the page: the pointer and the key shown on camera (the browser films the page, not the system's cursor). */
const HAND = (phone) => {
  const k = 1 / (window.visualViewport?.scale || 1);
  const make = (css, html) => { const e = document.createElement('div'); e.style.cssText = `position:fixed;z-index:2147483647;pointer-events:none;left:0;top:0;transform-origin:0 0;${css}`; e.innerHTML = html; document.documentElement.append(e); return e; };
  const dot = phone
    ? make('width:44px;height:44px;margin:-22px 0 0 -22px;border-radius:50%;background:rgba(236,230,214,.35);border:2px solid rgba(236,230,214,.85);opacity:0;transform-origin:50% 50%', '')
    : make('width:26px;height:26px;opacity:0', '<svg viewBox="0 0 24 24" width="26" height="26"><path d="M5 2.5v17l4.3-4 2.7 6.2 3-1.3-2.7-6.1 6-.4z" fill="#ECE6D6" stroke="#0A101A" stroke-width="1.4" stroke-linejoin="round"/></svg>');
  const key = make('left:50%;top:auto;bottom:28px;min-width:64px;height:64px;box-sizing:border-box;display:grid;place-items:center;border-radius:10px;background:#ECE6D6;color:#0A101A;font:600 32px/1 "Barlow Semi Condensed",sans-serif;box-shadow:0 5px 0 #959EAA,0 14px 30px rgba(0,0,0,.55);opacity:0', '');
  let x = innerWidth * (phone ? 0.5 : 0.36), y = (phone ? visualViewport.height : innerHeight) * 0.75;
  const put = (sc = 1) => `translate(${x}px, ${y}px) scale(${(phone ? k : 1) * sc})`;
  dot.style.transform = put();
  window.__hand = {
    async to(nx, ny) {
      const from = put();
      x = nx; y = ny;
      await dot.animate([{ transform: from, opacity: 1 }, { transform: put(), opacity: 1 }], { duration: phone ? 260 : 620, easing: 'cubic-bezier(0.77, 0, 0.175, 1)', fill: 'forwards' }).finished;
    },
    press: () => dot.animate([{ transform: put() }, { transform: put(0.8) }, { transform: put() }], { duration: 220 }),
    leave: () => dot.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, fill: 'forwards' }),
    key(name) {
      key.textContent = name.toUpperCase();
      key.animate([{ opacity: 1, transform: 'translate(-50%, 0)' }, { opacity: 1, transform: 'translate(-50%, 5px)', offset: 0.18 }, { opacity: 1, transform: 'translate(-50%, 0)', offset: 0.4 }, { opacity: 1, transform: 'translate(-50%, 0)', offset: 0.85 }, { opacity: 0, transform: 'translate(-50%, 0)' }], { duration: 800, fill: 'forwards' });
    },
  };
};

const b = await openTab();
const { send, ev } = b;
let meta = {};
try { meta = JSON.parse(readFileSync(JSON_FILE, 'utf8')); } catch { /* first run */ }
mkdirSync(OUT, { recursive: true });
const others = await otherPlayers(ev);
/** Each take starts from what Future remembers now, and leaves it so. */
const stage = await remembered(b);

async function shoot(film, device) {
  const d = DEVICES[device];
  const phone = device === 'phone';
  await send('Page.bringToFront');
  await send('Emulation.setDeviceMetricsOverride', { width: d.w, height: d.h, deviceScaleFactor: d.dpr, mobile: phone });
  await send('Emulation.setTouchEmulationEnabled', { enabled: phone, maxTouchPoints: 5 });
  const guard = (await send('Page.addScriptToEvaluateOnNewDocument', { source: `window.__look = ${LOOK}; (${GUARD})(${JSON.stringify(film.hide ?? {})}, ${JSON.stringify(others)})`, runImmediately: false })).result.identifier;
  const dir = mkdtempSync(join(tmpdir(), 'future-film-'));
  const frames = [];
  let rolling = false;
  try {
    await b.goto(film.url);
    await sleep(3500);
    if (film.prep) {
      await ev(film.prep);
      // Started again from its first page: the camera finds everything as the page draws it.
      await b.goto(film.url);
      await sleep(3500);
    }
    // `ready`: a part Future draws late.
    for (let i = 0; film.ready && i < 40 && !(await ev(`!!document.querySelector(${JSON.stringify(film.ready)})`)); i++) await sleep(250);
    // On a phone the game's page is wider than the screen: the player zooms on the part they use.
    if (phone && film.phoneZoom) {
      const w = await ev(`(${EL})(${JSON.stringify(film.phoneZoom)}).getBoundingClientRect().width`);
      await send('Emulation.setPageScaleFactor', { pageScaleFactor: (d.w / w) * (film.phoneScale ?? 1) });
      await sleep(400);
      await ev(`(${EL})(${JSON.stringify(film.phoneAt ?? film.phoneZoom)}).scrollIntoView({ block: 'start', inline: ${JSON.stringify(film.phoneScale ? 'start' : 'center')} })`);
      await sleep(400);
    }
    // Windows open before the camera rolls.
    for (const spec of film.open ?? []) {
      if (!(await ev(`(() => { const e = (${EL})(${JSON.stringify(spec)}); e?.click(); return !!e; })()`))) throw new Error(`${film.id}: nothing to open at ${spec}`);
      await sleep(1800);
    }
    // `scroll`: the page starts at that element, the game's header out of the shot (a computer's; a phone shows it all).
    if (film.scroll && !phone) await ev(`scrollTo(0, (${EL})(${JSON.stringify(film.scroll)}).getBoundingClientRect().top + scrollY - 8)`);
    await ev(`(${HAND})(${phone})`);
    const rect = (spec) => ev(`(() => { const e = (${EL})(${JSON.stringify(spec)}); if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; })()`);
    const clip = { x: 0, y: 0, w: d.w, h: d.h };
    if (film.clip?.[device]?.w) Object.assign(clip, film.clip[device]);
    else if (film.clip?.[device]) {
      const all = await Promise.all(film.clip[device].map(rect));
      if (all.some((r) => !r)) throw new Error(`${film.id}: no clip element`);
      clip.x = Math.max(0, Math.min(...all.map((r) => r.x)));
      clip.w = Math.min(d.w, Math.max(...all.map((r) => r.x + r.w))) - clip.x;
      clip.h = Math.min(d.h, Math.max(...all.slice(-1).map((r) => r.y + r.h)) + 8);
    }
    b.on('Page.screencastFrame', (f) => {
      void send('Page.screencastFrameAck', { sessionId: f.sessionId });
      if (rolling) frames.push({ t: f.metadata.timestamp, data: f.data });
    });
    rolling = true;
    await ev('window.__film.on = true');
    await send('Page.startScreencast', { format: 'jpeg', quality: 95, maxWidth: d.w * d.dpr, maxHeight: d.h * d.dpr, everyNthFrame: 1 });
    await sleep(250);
    const marks = [];
    let start = 0;
    const now = () => Date.now() / 1000 - start;
    start = Date.now() / 1000;
    for (const s of film.steps) {
      if (s.chapter) marks.push([s.chapter, now()]);
      // On a phone there is no keyboard: the same step is a tap on the key's own button.
      const spec = (phone && s.tap) || (s.click ?? s.point ?? s.type?.at ?? s.choose?.at ?? null);
      if (s.key && phone && !spec) throw new Error(`${film.id}: ${s.key} has no button to tap on a phone`);
      if (spec) {
        const el = `(${EL})(${JSON.stringify(spec)})`;
        // Already on screen, the page stays still: on a zoomed phone the call would jump it sideways.
        await ev(`(() => { const e = ${el}, v = visualViewport; if (!e) return; const r = e.getBoundingClientRect();
          if (e.getRootNode() === document && r.left >= v.offsetLeft && r.right <= v.offsetLeft + v.width && r.top >= v.offsetTop && r.bottom <= v.offsetTop + v.height) return;
          e.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); })()`);
        await sleep(s.far ? 700 : 60);
        const r = await rect(spec);
        if (!r) throw new Error(`${film.id}: nothing to press at ${spec}`);
        await ev(`window.__hand.to(${r.x + r.w / 2}, ${r.y + r.h / 2})`);
        if (!s.point) {
          await ev('void window.__hand.press()');
          await sleep(90);
          // The game's own buttons are out of reach: Future's only (its windows, its .fut- controls), or the galaxy's.
          if (!(await ev(`(() => { const e = ${el}; return e.getRootNode() !== document || !!e.closest('[class*="fut-"], [id^="fut-"]'); })()`))) throw new Error(`${film.id}: ${spec} is the game's, not Future's`);
          if (s.type) {
            await ev(`(${el}.focus(), ${el}.select())`);
            for (const c of s.type.text) { await send('Input.insertText', { text: c }); await sleep(110); }
            await ev(`${el}.blur()`);
            if ((await ev(`${el}?.value.replace(/\\D/g, '')`)) !== s.type.text) throw new Error(`${film.id}: ${spec} did not take ${s.type.text}`);
          } else if (s.choose) await ev(`(() => { const e = ${el}; e.value = ${JSON.stringify(s.choose.value)}; e.dispatchEvent(new Event('change', { bubbles: true })); })()`);
          else await ev(`${el}.click()`);
        }
      } else if (s.scroll) {
        await ev(`(window.__hand.leave(), (${EL})(${JSON.stringify(s.scroll)}).scrollIntoView({ block: 'start', behavior: 'smooth' }))`);
      } else if (s.key) {
        await ev(`void (window.__hand.leave(), window.__hand.key(${JSON.stringify(s.key)}))`);
        await sleep(120);
        const code = { key: s.key, code: `Key${s.key.toUpperCase()}`, windowsVirtualKeyCode: s.key.toUpperCase().charCodeAt(0) };
        await send('Input.dispatchKeyEvent', { type: 'keyDown', text: s.key, ...code });
        await send('Input.dispatchKeyEvent', { type: 'keyUp', ...code });
      }
      if (s.wait) await sleep(s.wait);
    }
    const length = now();
    await send('Page.stopScreencast');
    rolling = false;
    const seen = await ev('({ frames: __film.frames, seen: __film.seen, leaks: [...__film.leaks] })');
    if ((film.hide && !seen.seen) || seen.frames < length * 5) throw new Error(`${film.id} ${device}: the guard saw nothing (${JSON.stringify(seen)})`);
    if (seen.leaks.length) throw new Error(`${film.id} ${device}: readable data of other players: ${seen.leaks.slice(0, 8).join(' | ')}`);

    // Frames come when something changes: each one lasts until the next.
    const list = [];
    frames.forEach((f, i) => {
      const file = join(dir, `${String(i).padStart(5, '0')}.jpg`);
      writeFileSync(file, Buffer.from(f.data, 'base64'));
      const end = i + 1 < frames.length ? frames[i + 1].t : start + length;
      list.push(`file '${file}'`, `duration ${Math.max(0.001, end - Math.max(f.t, i ? 0 : start)).toFixed(4)}`);
    });
    list.push(list.at(-2));
    writeFileSync(join(dir, 'list.txt'), list.join('\n'));
    const even = (n) => Math.round(n / 2) * 2;
    const [w, h] = [even(d.out), even((d.out * clip.h) / clip.w)];
    const crop = `crop=iw*${clip.w / d.w}:ih*${clip.h / d.h}:iw*${clip.x / d.w}:0,scale=${w}:${h}:flags=lanczos,fps=${FPS},format=yuv420p`;
    const base = join(OUT, `${film.id}-${device}`);
    const flat = join(dir, 'flat.mp4');
    execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', join(dir, 'list.txt'), '-vf', crop, '-c:v', 'libx264', '-crf', '8', '-preset', 'veryfast', flat]);
    const total = Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', flat]));
    // [body from FADE] then a cross-fade back into [the first FADE seconds]: last frame = first frame.
    const loop = `[0:v]split[a][b];[a]trim=${FADE},setpts=PTS-STARTPTS[body];[b]trim=0:${FADE},setpts=PTS-STARTPTS[head];[body][head]xfade=transition=fade:duration=${FADE}:offset=${(total - 2 * FADE).toFixed(3)},format=yuv420p`;
    let bytes = Infinity;
    for (let crf = 25; crf <= 33 && bytes > MAX_BYTES; crf += 2) {
      execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', flat, '-filter_complex', loop, '-an', '-c:v', 'libx264', '-profile:v', 'high', '-preset', 'veryslow', '-tune', 'animation', '-crf', String(crf), '-movflags', '+faststart', `${base}.mp4`]);
      bytes = readFileSync(`${base}.mp4`).length;
    }
    if (bytes > MAX_BYTES) throw new Error(`${film.id} ${device}: ${bytes} bytes`);
    execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', `${base}.mp4`, '-frames:v', '1', join(dir, 'still.png')]);
    execFileSync('cwebp', ['-quiet', '-q', '84', join(dir, 'still.png'), '-o', `${base}.webp`]);
    const seconds = Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', `${base}.mp4`]));
    meta[film.id] = { ...meta[film.id], [device]: { w, h, seconds: +seconds.toFixed(2), chapters: Object.fromEntries(marks.map(([k, t]) => [k, +Math.max(0, t - FADE).toFixed(2)])) } };
    console.log(`${film.id} ${device}: ${w}x${h}, ${seconds.toFixed(1)} s, ${Math.round(bytes / 1000)} KB, ${frames.length} frames; guard: ${seen.frames} frames looked at, ${seen.seen} names or coordinates, 0 readable`);
  } finally {
    await send('Page.stopScreencast');
    await send('Page.removeScriptToEvaluateOnNewDocument', { identifier: guard });
    await send('Emulation.setPageScaleFactor', { pageScaleFactor: 1 });
    await putBack(b, stage);
  }
}

try {
  for (const film of films) for (const device of devices) await shoot(film, device);
  writeFileSync(JSON_FILE, `${JSON.stringify(meta, null, 2)}\n`);
  if (devices.length === 2) for (const film of films) noteTaken(`film-${film.id}`, film.guide);
} finally {
  await send('Emulation.clearDeviceMetricsOverride');
  await send('Emulation.setTouchEmulationEnabled', { enabled: false });
  b.close();
}
