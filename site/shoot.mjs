// Every photo and film of the site, in one go: `npm run site:shoot` with the dev browser open on the game
// (FUTDEV_HEADLESS=1 npm run dev films with the screen off too). Then `npm run site:build` and `node site/check.mjs`.
// What Future remembers is put aside first and put back at the end, whatever happens. The targets bar gets its four
// flagged players from stage.mjs. `--photos` or `--films` for one half. One failure does not stop the others.
import { spawnSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { openTab } from './browser.mjs';
import { FILMS } from './films.mjs';
import { HOME, SCENES } from './scenes.mjs';
import { fillJournal, fillPlan, fillTargets, onlyThisAccount, putAllBack, putAside, putBack, quiet, remembered } from './stage.mjs';

const ROOT = dirname(fileURLToPath(import.meta.url));
const b = await openTab();
const before = await putAside(b);
const failed = [];
/** An account under attack is left alone, and its red alerts stay out of the photos. */
const attacked = async () => {
  await b.goto('/game/index.php?page=ingame&component=overview');
  await new Promise((r) => setTimeout(r, 2500));
  return b.ev("!!document.querySelector('#eventboxFilled .hostile, #attack_alert.soon')");
};
if (await attacked()) { b.close(); throw new Error('an attack is on its way: no photos until it has landed'); }
const half = process.argv[2]?.startsWith('--') ? process.argv[2] : null;
/** Only these takes, when named: `node site/shoot.mjs orion home-orion film-orion`. */
const named = process.argv.slice(half ? 3 : 2);
const wanted = (id) => !named.length || named.includes(id);
const run = (script, id) => { if (spawnSync(process.execPath, [join(ROOT, script), id], { stdio: 'inherit' }).status) failed.push(id); };
try {
  await quiet(b);
  await fillPlan(b);
  await fillTargets(b);
  await fillJournal(b);
  await onlyThisAccount(b);
  // The films first: each leaves things as it found them; the photos do not.
  if (half !== '--photos') for (const f of FILMS) if (wanted(`film-${f.id}`)) run('film.mjs', f.id);
  const set = await remembered(b);
  if (half !== '--films') for (const s of [...SCENES, ...HOME].filter((x) => wanted(x.id))) {
    run('capture.mjs', s.id);
    // Most photos leave nothing behind: put back only what changed.
    if (JSON.stringify(await remembered(b)) !== JSON.stringify(set)) await putBack(b, set);
  }
} finally {
  await putAllBack(b, before);
  b.close();
}
console.log(failed.length ? `not redone: ${failed.join(', ')}` : 'all redone');
process.exitCode = failed.length ? 1 : 0;
