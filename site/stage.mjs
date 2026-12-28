// What Future remembers on the dev account: put aside before photos and films and put back after each take, so what
// they flag, plan or set leaves no trace, and every take starts from the same place.
//   node site/stage.mjs save|restore <file>
import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { openTab, sleep } from './browser.mjs';
import { TARGETS_LIST } from './films.mjs';

export const remembered = (b) => b.ev("Object.fromEntries(Object.entries(localStorage).filter(([k]) => k.startsWith('__futdev_gm:')))");

/** What was put aside, on disk while photos and films are taken: a run cut short (the game logged out) loses nothing. */
const ASIDE = join(homedir(), '.cache', 'future-dev-aside.json');
export async function putAside(b) {
  if (existsSync(ASIDE)) {
    console.log('the last run was cut short: putting back what it had set aside');
    await putBack(b, JSON.parse(readFileSync(ASIDE, 'utf8')));
  }
  const all = await remembered(b);
  writeFileSync(ASIDE, JSON.stringify(all), { mode: 0o600 });
  return all;
}
/** Everything back in its place, checked, and only then the copy on disk goes. */
export async function putAllBack(b, all) {
  await putBack(b, all);
  const now = await remembered(b);
  const lost = Object.keys(all).filter((k) => !(k in now));
  if (lost.length) throw new Error(`${lost.length} values not put back: they are in ${ASIDE}`);
  rmSync(ASIDE);
}

export async function putBack(b, all) {
  // From a page of the same site without Future: a page with it saves its own state on the way out.
  await b.goto('/robots.txt');
  await sleep(1200);
  if (await b.ev("location.pathname !== '/robots.txt' || !!document.querySelector('#fut-dock')")) throw new Error('Future is running here: nothing put back');
  const n = await b.ev(`(() => { const all = ${JSON.stringify(all)}; for (const k of Object.keys(localStorage)) if (k.startsWith('__futdev_gm:') && !(k in all)) localStorage.removeItem(k); for (const [k, v] of Object.entries(all)) localStorage.setItem(k, v); return Object.keys(all).length; })()`);
  await b.goto('/game/index.php?page=ingame&component=overview');
  return n;
}

/** No «First time here?» in the corner: every guide counts as seen. */
export async function quiet(b) {
  const all = await remembered(b);
  const key = '__futdev_gm:future:tour.seen';
  const seen = JSON.parse(all[key] ?? '{}');
  for (const id of ['board', 'fleet', 'settings', 'dashboard', 'planner', 'journal', 'galaxy', 'messages', 'tech', 'sync', 'orion', 'targets']) seen[id] ??= Date.now();
  await putBack(b, { ...all, [key]: JSON.stringify(seen) });
}

/** A plan with something in it: the next mine on five planets, added with Future's own Plan button (nothing is built). */
export async function fillPlan(b) {
  await b.goto('/game/index.php?page=ingame&component=overview');
  await sleep(3000);
  const ids = await b.ev("[...document.querySelectorAll('#planetList .smallplanet')].map((e) => e.id.replace('planet-', ''))");
  for (const [i, tech] of [[2, 1], [4, 1], [6, 2], [9, 1], [12, 3]]) {
    await b.goto(`/game/index.php?page=ingame&component=supplies&cp=${ids[i]}&openTech=${tech}`);
    const ok = await b.ev("(async () => { for (let k = 0; k < 40; k++) { const p = document.querySelector('.fut-tp-plan'); if (p) { if (!p.classList.contains('on')) p.click(); await new Promise((r) => setTimeout(r, 400)); return true; } await new Promise((r) => setTimeout(r, 200)); } return false; })()");
    if (!ok) throw new Error(`no Plan button on ${ids[i]}`);
  }
  // Back on the planet the takes start from.
  await b.goto(`/game/index.php?page=ingame&component=overview&cp=${ids[1]}`);
  await sleep(2000);
}

/**
 * A journal with something in it: when the account in the game has none (a test account just made), the fullest one
 * this browser keeps of the player's own earlier accounts on this server. Real expeditions, never made up.
 */
export async function fillJournal(b) {
  await b.goto('/game/index.php?page=ingame&component=overview');
  await sleep(2000);
  const me = await b.ev("document.querySelector('meta[name=\"ogame-player-id\"]').content");
  const all = await remembered(b);
  const at = (id, key) => `__futdev_gm:future:${new URL(b.url).host}:${id}:${key}`;
  const size = (id) => Object.keys(JSON.parse(all[at(id, 'exp.journal')] ?? '{}')).length;
  if (size(me) >= 20) return;
  const ids = Object.keys(all).flatMap((k) => (k.startsWith(at('', '').slice(0, -1)) && k.endsWith(':exp.journal') ? [k.split(':').at(-2)] : []));
  const best = ids.sort((x, y) => size(y) - size(x))[0];
  if (!best || size(best) < 20) throw new Error('no journal to show: open some expedition reports in the messages first');
  // What each type of anomaly pays, from the account that scanned the most; never the lithium held back, which is this account's.
  const types = (id) => Object.keys(JSON.parse(all[at(id, 'orion.mult')] ?? '{}')).length;
  const scanned = [...new Set(Object.keys(all).flatMap((k) => (k.startsWith(at('', '').slice(0, -1)) && k.endsWith(':orion.mult') ? [k.split(':').at(-2)] : [])))].sort((x, y) => types(y) - types(x))[0];
  const copy = Object.fromEntries([[best, 'exp.journal'], [best, 'orion.archive'], ...(types(me) < 5 && scanned ? [[scanned, 'orion.mult'], [scanned, 'orion.offers']] : [])]
    .flatMap(([id, k]) => (all[at(id, k)] ? [[at(me, k), all[at(id, k)]]] : [])));
  await putBack(b, { ...all, ...copy, [at(me, 'exp.period')]: '"all"', [at(me, 'exp.kind')]: '"expedition"' });
  console.log(`journal: ${size(best)} entries of the player's account ${best}`);
}

/** Only the account in the game: the player's earlier ones, bare numbers in the sync's list, wait outside the photos. */
export async function onlyThisAccount(b) {
  await b.goto('/game/index.php?page=ingame&component=overview');
  await sleep(2000);
  const me = await b.ev("document.querySelector('meta[name=\"ogame-player-id\"]').content");
  const all = await remembered(b);
  await putBack(b, Object.fromEntries(Object.entries(all).filter(([k]) => { const id = /^__futdev_gm:future:[^:]+:(\d+):/.exec(k)?.[1]; return !id || id === me; })));
}

/** The players the targets' photos and films show: Future's own flags, in this browser only. */
const TARGETS = [104349, 101770, 113158, 107492];
export async function fillTargets(b) {
  await b.goto('/game/index.php?page=ingame&component=overview');
  await sleep(2000);
  const [me, names] = await b.ev(`(async () => {
    const x = new DOMParser().parseFromString(await (await fetch('/api/players.xml')).text(), 'text/xml');
    return [document.querySelector('meta[name="ogame-player-id"]').content, ${JSON.stringify(TARGETS)}.map((id) => x.querySelector('player[id="' + id + '"]')?.getAttribute('name') ?? null)];
  })()`);
  const gone = TARGETS.filter((_, i) => !names[i]);
  if (gone.length) throw new Error(`players no longer in this universe: ${gone.join(', ')}`);
  const all = await remembered(b);
  const key = `__futdev_gm:future:${new URL(b.url).host}:${me}:marks`;
  const marks = { players: {}, recent: [], ...JSON.parse(all[key] ?? '{}'), lastFlag: 'target' };
  TARGETS.forEach((id, i) => { marks.players[id] = { flag: 'target', name: names[i], at: Date.now() }; });
  await putBack(b, { ...all, [key]: JSON.stringify(marks) });
  // Each sheet once: Future keeps the public list of their planets, and the round has somewhere to go.
  await b.goto('/game/index.php?page=ingame&component=galaxy');
  await sleep(4000);
  await b.ev(TARGETS_LIST);
  const unknown = await b.ev("[...document.getElementById('fut-side').shadowRoot.querySelectorAll('.ps .row > .cell-r:nth-child(3)')].filter((c) => !/^\\d/.test(c.textContent.trim())).length");
  if (unknown) throw new Error(`the planets of ${unknown} targets are not known: the round would be empty`);
  await b.ev("document.getElementById('fut-side').shadowRoot.querySelector('.head > button.ib:last-of-type').click()");
  await sleep(500);
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [what, file] = process.argv.slice(2);
  if (!['save', 'restore'].includes(what) || !file) throw new Error('node site/stage.mjs save|restore <file>');
  const b = await openTab();
  if (what === 'save') {
    if (existsSync(file)) throw new Error(`${file} is there already: restore it, or it would be lost`);
    const all = await remembered(b);
    writeFileSync(file, JSON.stringify(all), { mode: 0o600 });
    console.log(`${Object.keys(all).length} values put aside`);
  } else console.log(`${await putBack(b, JSON.parse(readFileSync(file, 'utf8')))} values put back`);
  b.close();
}
