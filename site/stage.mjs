// What Future remembers on the dev account: put aside before photos and films and put back after each take, so what
// they flag, plan or set leaves no trace, and every take starts from the same place.
//   node site/stage.mjs save|restore <file>
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { openTab, sleep } from './browser.mjs';

export const remembered = (b) => b.ev("Object.fromEntries(Object.entries(localStorage).filter(([k]) => k.startsWith('__futdev_gm:')))");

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
  for (const id of ['board', 'fleet', 'settings', 'dashboard', 'planner', 'journal', 'galaxy', 'messages', 'tech']) seen[id] ??= Date.now();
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
