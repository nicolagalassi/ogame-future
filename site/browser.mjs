// The dev browser (`npm run dev`: Chrome with Future loaded and a game tab open), driven over its debugging port:
// shared by capture.mjs (the guide's stills) and film.mjs (its films).
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** In the page: the element a find spec names, or null. */
export const EL = `(spec) => {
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

/** Photos and films come from the test server only (Nicola, 2026-12-28), never from a live one. */
const SERVER = 's808-en.ogame.gameforge.com';

/** The game tab: `send` a protocol command, `ev` an expression in the page, `on` an event, `goto` a page of the game. */
export async function openTab(port = Number(process.env.FUTDEV_CDP_PORT) || 9223) {
  const list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
  const tab = list.find((t) => t.type === 'page' && new URL(t.url).host === SERVER);
  if (!tab) throw new Error(`no tab of ${SERVER} in the dev browser`);
  const ws = new WebSocket(tab.webSocketDebuggerUrl);
  await new Promise((r) => ws.addEventListener('open', r, { once: true }));
  let seq = 0;
  const pending = new Map();
  const heard = new Map();
  ws.addEventListener('message', (m) => {
    const msg = JSON.parse(m.data);
    if (msg.id) { pending.get(msg.id)?.(msg); pending.delete(msg.id); } else for (const fn of heard.get(msg.method) ?? []) fn(msg.params);
  });
  // A window nobody looks at may never answer: say which command, instead of waiting for ever.
  const send = (method, params = {}) => new Promise((r, fail) => {
    const i = ++seq;
    const late = setTimeout(() => fail(new Error(`the browser did not answer: ${method} ${JSON.stringify(params).slice(0, 120)}`)), 30_000);
    pending.set(i, (m) => { clearTimeout(late); r(m); });
    ws.send(JSON.stringify({ id: i, method, params }));
  });
  const ev = async (expr) => {
    const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true, userGesture: true });
    if (r.result?.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description ?? r.result.exceptionDetails.text);
    return r.result?.result?.value;
  };
  const on = (method, fn) => heard.set(method, [...(heard.get(method) ?? []), fn]);
  await send('Page.enable');
  let loaded = () => {};
  on('Page.loadEventFired', () => loaded());
  const goto = async (url) => {
    const done = new Promise((r) => { loaded = r; });
    await send('Page.navigate', { url: new URL(url, tab.url).href });
    await Promise.race([done, sleep(20_000)]);
  };
  return { url: tab.url, send, ev, on, goto, close: () => ws.close() };
}

/** Every other player of the universe: what a photo or a film must never leave readable. */
export async function otherPlayers(ev) {
  const own = await ev("document.querySelector('meta[name=\"ogame-player-name\"]').content");
  const names = await ev("fetch('/api/players.xml').then((r) => r.text()).then((x) => [...new DOMParser().parseFromString(x, 'text/xml').querySelectorAll('player')].map((p) => p.getAttribute('name')))");
  const others = names.filter((n) => n !== own && n.length > 2);
  if (others.length < 100) throw new Error('the list of players did not come: the guard would see nothing');
  return others;
}

/**
 * In the page: given the other players' names, a look at everything drawn (Future's windows too, `clip` alone if
 * given, in page pixels) that counts names and coordinates and lists the ones not blurred. The account's own planets
 * are the player's to show, and Orion's anomalies belong to nobody.
 */
export const LOOK = `(names) => {
  // Coordinates never have a leading zero: 3:07:41 PM is a clock. Position 16 is deep space, nobody's.
  const known = new Set(names);
  const long = names.filter((n) => n.length > 7 && n.includes(' '));
  const memo = new Map();
  const blurred = (el) => { for (let e = el; e; e = e.parentElement ?? e.getRootNode().host) if (parseFloat(getComputedStyle(e).filter.match(/blur\\((.+?)px/)?.[1]) >= 8) return true; return false; };
  return (clip) => {
    const out = { seen: 0, leaks: [] };
    const own = new Set([...document.querySelectorAll('#planetList .planet-koords')].map((e) => e.textContent.replace(/[^\\d:]/g, '')));
    const theirs = (text) => {
      if (!memo.has(text)) memo.set(text, known.has(text) || long.some((n) => text.includes(n)) || (text.match(/\\b[1-9]:[1-9]\\d{0,2}(:[1-9]\\d?)?\\b(?!:|\\s*[AP]M)/g) ?? []).some((c) => !own.has(c) && !c.endsWith(':16')));
      return memo.get(text);
    };
    const look = (root) => {
      const walk = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
      for (let n = walk.nextNode(); n; n = walk.nextNode()) {
        if (n.nodeType === 1) { if (n.shadowRoot) look(n.shadowRoot); continue; }
        const text = n.data.trim();
        const el = n.parentElement;
        if (!text || !el || /^(SCRIPT|STYLE|NOSCRIPT|OPTION)$/.test(el.tagName) || el.closest('#planetList, #playerName, .scannerResultCard, .scannerConfigSection, .fut-or-box') || !theirs(text)) continue;
        const r = el.getBoundingClientRect();
        if (!r.width || !r.height || getComputedStyle(el).visibility === 'hidden') continue;
        const x = r.x + scrollX, y = r.y + scrollY;
        if (clip && (x > clip.x + clip.width || x + r.width < clip.x || y > clip.y + clip.height || y + r.height < clip.y)) continue;
        out.seen++;
        if (!blurred(el)) out.leaks.push((el.className || el.tagName) + ': ' + text);
      }
    };
    look(document.documentElement);
    return out;
  };
}`;
