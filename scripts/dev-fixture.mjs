#!/usr/bin/env node
// Saves a real game page as a test fixture (tests/fixtures/pages/<name>.html), from the dev Chrome of
// scripts/dev-browser.mjs (`npm run dev`, logged in by hand).
//
//   node scripts/dev-fixture.mjs <name> <component> <selector>[,<selector>…] [--wait <selector>] [--click <selector>]
//   e.g. node scripts/dev-fixture.mjs overview overview '#planetList,#resourcesbarcomponent,#overviewcomponent'
//
// - The page is opened as the player opens it (one normal page load; what the page then loads by itself, like the
//   galaxy rows, is the game's own doing). Future is switched off for that load (the `data-future` mark that makes a
//   second copy of Future step aside, src/main.ts), so the fixture is the game's markup without Future's.
// - Only the containers named are kept, with the page's `ogame-*` meta tags.
// - Public repository: scripts, hidden inputs and the session go; the player's name, id and alliance, the planet
//   names, and every other player's name, id and alliance are replaced by made-up ones. At the end every original
//   value is looked for in the file: if one is left, nothing is written.
// COMPLIANCE: a manual tool for the developer, never part of Future; it sends no game action (AGENTS.md §1).
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const PORT = Number(process.env.FUTDEV_CDP_PORT ?? 9223);
const args = process.argv.slice(2);
const flag = (name) => {
  const i = args.indexOf(name);
  return i < 0 ? null : args.splice(i, 2)[1];
};
const wait = flag('--wait');
const click = flag('--click');
const [name, component, selectors] = args;
if (!name || !component || !selectors) {
  console.error('usage: node scripts/dev-fixture.mjs <name> <component> <selector>[,<selector>…] [--wait <selector>] [--click <selector>]');
  process.exit(2);
}

/** Runs in the page: the containers, cleaned, and every original value that must not be left in them. */
function extract(selectorList) {
  const metas = [...document.querySelectorAll('meta[name^="ogame-"]')];
  const meta = (n) => metas.find((m) => m.name === n)?.content ?? '';
  /** original → made-up; ids are replaced only as whole numbers. */
  const swap = new Map();
  const add = (value, fake) => {
    const v = String(value ?? '').trim();
    if (v.length >= 2 && !swap.has(v)) swap.set(v, fake);
  };
  add(meta('ogame-player-name'), 'Tester');
  add(meta('ogame-player-id'), '100001');
  add(meta('ogame-alliance-name'), 'Test Alliance');
  add(meta('ogame-alliance-tag'), 'TST');
  add(meta('ogame-alliance-id'), '500001');
  add(meta('ogame-universe-name'), 'Testverse');
  const secrets = [meta('ogame-session')].filter(Boolean);

  const parts = selectorList.map((s) => document.querySelector(s)?.cloneNode(true)).filter(Boolean);
  let n = 0;
  for (const root of parts) {
    root.querySelectorAll('script, noscript, iframe, link, style, input[type="hidden"]').forEach((e) => e.remove());
    // The player's planets and moons (own data, still made up: the fixture is public).
    root.querySelectorAll('.planet-name, .moon-name').forEach((e) => add(e.textContent, `Colony ${++n}`));
    // Moons have no name element in the planet list: their name opens the link's tooltip («<b>Name [1:2:3]</b>»).
    for (const e of root.querySelectorAll('.moonlink, .planetlink')) {
      const tip = e.getAttribute('data-tooltip-title') ?? e.getAttribute('title') ?? '';
      add(/<b>([^<[]+?)\s*\[/.exec(tip)?.[1], `Moon ${++n}`);
    }
    // Every other player: ids from links and data attributes, names, alliances and planet names from the galaxy.
    for (const e of root.querySelectorAll('[data-playerid], [data-player-id]')) add(e.getAttribute('data-playerid') ?? e.getAttribute('data-player-id'), String(200000 + ++n));
    for (const e of root.querySelectorAll('a[href*="playerId="]')) add(/playerId=(\d+)/.exec(e.getAttribute('href'))?.[1], String(200000 + ++n));
    for (const e of root.querySelectorAll('.playerName, .cellPlayerName > span:not([class]), [class*="playerName"] > span')) add(e.textContent, `Player${++n}`);
    for (const e of root.querySelectorAll('.cellPlanetName span, .cellPlanetName a')) add(e.textContent, `Planet${++n}`);
    // Planet and moon names in the tooltips, and the title a player shows under the name.
    for (const e of root.querySelectorAll('.spaceObjectName')) add(e.textContent, `Body${++n}`);
    for (const e of root.querySelectorAll('.playerTitle')) add(e.textContent, `Title${++n}`);
    // An alliance: the tag is the cell's own text, the name the tooltip's title, the id in rel="alliance<id>" and links.
    for (const e of root.querySelectorAll('[rel^="alliance"]')) {
      add(e.getAttribute('rel').slice('alliance'.length), String(500000 + ++n));
      add([...e.childNodes].find((c) => c.nodeType === 3 && c.textContent.trim())?.textContent, `AL${++n}`);
      add(root.querySelector(`#${e.getAttribute('rel')} h1`)?.textContent, `Alliance ${++n}`);
    }
    for (const e of root.querySelectorAll('a[href*="allianceId="]')) add(/allianceId=(\d+)/.exec(e.getAttribute('href'))?.[1], String(500000 + ++n));
    for (const e of root.querySelectorAll('.allytagwrapper, [class*="allianceName"]')) add(e.textContent, `ALLY${++n}`);
    // Tooltips name the player in their title line («Player: Name»).
    for (const e of root.querySelectorAll('[data-tooltip-title], [title]')) {
      const tip = e.getAttribute('data-tooltip-title') ?? e.getAttribute('title') ?? '';
      for (const m of tip.matchAll(/(?:Player|Giocatore|Spieler|Joueur):?\s*<span[^>]*>([^<]+)</g)) add(m[1], `Player${++n}`);
    }
  }
  const box = document.createElement('div');
  box.append(...parts);
  let html = box.innerHTML;
  const keep = metas.filter((m) => !/session|token/i.test(m.name)).map((m) => m.outerHTML).join('\n');
  html = `${keep}\n${html}`;
  // Tokens anywhere (links, onclick, data): the value goes, the name stays.
  html = html.replace(/\b(token|sid|session\w*)(=|['"]?\s*:\s*['"]|=&quot;)([0-9a-f]{16,})/gi, (all, k, sep, v) => {
    secrets.push(v);
    return `${k}${sep}0`;
  });
  const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  for (const [orig, fake] of [...swap].sort((a, b) => b[0].length - a[0].length)) {
    const re = /^\d+$/.test(orig) ? new RegExp(`(?<!\\d)${orig}(?!\\d)`, 'g') : new RegExp(orig.length < 4 ? `(?<![\\w])${esc(orig)}(?![\\w])` : esc(orig), 'g');
    html = html.replace(re, fake);
  }
  return { html, secrets: [...swap.keys(), ...secrets], version: meta('ogame-version') };
}

const tabs = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json();
const tab = tabs.find((t) => t.type === 'page' && /\/game\/index\.php/.test(t.url));
if (!tab) {
  console.error('no game tab: start `npm run dev` and log in');
  process.exit(1);
}
const ws = new WebSocket(tab.webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener('open', r, { once: true }));
let id = 0;
const pending = new Map();
ws.addEventListener('message', (m) => {
  const d = JSON.parse(m.data);
  if (d.id && pending.has(d.id)) {
    pending.get(d.id)(d);
    pending.delete(d.id);
  }
});
const send = (method, params = {}) => new Promise((r) => {
  const i = ++id;
  pending.set(i, r);
  ws.send(JSON.stringify({ id: i, method, params }));
});
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const evaluate = async (expression) => {
  const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
  if (r.result?.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description ?? r.result.exceptionDetails.text);
  return r.result?.result?.value;
};

// Future off for this load only: the script added here lives as long as this connection.
await send('Page.enable');
// At that moment <html> does not exist yet: the mark goes on it as soon as the parser adds it, long before the
// DOMContentLoaded at which Future looks for it.
const mark = () => {
  const done = () => document.documentElement?.setAttribute('data-future', 'fixture');
  if (document.documentElement) done();
  else new MutationObserver((_, o) => { if (document.documentElement) { done(); o.disconnect(); } }).observe(document, { childList: true });
};
await send('Page.addScriptToEvaluateOnNewDocument', { source: `(${mark.toString()})()` });
const origin = new URL(tab.url).origin;
await send('Page.navigate', { url: `${origin}/game/index.php?page=ingame&component=${component}` });
const until = async (selector, ms = 15000) => {
  for (let t = 0; t < ms; t += 250) {
    if (await evaluate(`!!document.querySelector(${JSON.stringify(selector)})`).catch(() => false)) return;
    await sleep(250);
  }
  throw new Error(`not on the page: ${selector}`);
};
await sleep(1500);
await until('#planetList');
if (click) {
  await evaluate(`document.querySelector(${JSON.stringify(click)})?.click()`);
  await sleep(1500);
}
if (wait) await until(wait);
await sleep(500);
if (await evaluate("document.documentElement.getAttribute('data-future') !== 'fixture' || !!document.querySelector('[class^=\"fut-\"], [id^=\"fut-\"]')")) throw new Error('Future ran on this load: the fixture would hold its markup');
const { html, secrets, version } = await evaluate(`(${extract.toString()})(${JSON.stringify(selectors.split(','))})`);
// Looked for as the replacement did: whole numbers for ids, whole words for short names.
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const found = (s) => new RegExp(/^\d+$/.test(s) ? `(?<!\\d)${s}(?!\\d)` : s.length < 4 ? `(?<![\\w])${esc(s)}(?![\\w])` : esc(s)).test(html);
const left = secrets.filter(found);
if (left.length) {
  console.error(`not written: ${left.length} original value(s) still in the page (first: ${left[0].length} characters)`);
  process.exit(1);
}
const out = resolve(ROOT, 'tests/fixtures/pages', `${name}.html`);
await mkdir(dirname(out), { recursive: true });
await writeFile(out, `<!-- OGame ${version}, component=${component}, saved by scripts/dev-fixture.mjs: names and ids made up -->\n${html}\n`);
console.log(`${out} (${html.length} characters, ${secrets.length} values replaced)`);
ws.close();
process.exit(0);
