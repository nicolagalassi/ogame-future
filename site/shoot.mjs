// Every photo and film of the site, in one go: `npm run site:shoot` with the dev browser open on the game
// (FUTDEV_HEADLESS=1 npm run dev films with the screen off too). Then `npm run site:build` and `node site/check.mjs`.
// What Future remembers is put aside first and put back at the end, whatever happens. The targets bar needs four
// flagged players: with fewer, their photos and films stop and say so. One failure does not stop the others.
import { spawnSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { openTab } from './browser.mjs';
import { FILMS } from './films.mjs';
import { HOME, SCENES } from './scenes.mjs';
import { fillPlan, putBack, quiet, remembered } from './stage.mjs';

const ROOT = dirname(fileURLToPath(import.meta.url));
const b = await openTab();
const before = await remembered(b);
const failed = [];
const run = (script, id) => { if (spawnSync(process.execPath, [join(ROOT, script), id], { stdio: 'inherit' }).status) failed.push(id); };
try {
  await quiet(b);
  await fillPlan(b);
  // The films first: each leaves things as it found them; the photos do not.
  for (const f of FILMS) run('film.mjs', f.id);
  const set = await remembered(b);
  for (const s of [...SCENES, ...HOME]) {
    run('capture.mjs', s.id);
    await putBack(b, set);
  }
} finally {
  await putBack(b, before);
  b.close();
}
console.log(failed.length ? `not redone: ${failed.join(', ')}` : 'all redone');
process.exitCode = failed.length ? 1 : 0;
