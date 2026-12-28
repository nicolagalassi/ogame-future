// Is every photo and film of the site still what Future looks like? Each take notes the fingerprint of the code that
// draws what it shows (taken.json); here it is compared with the code of today. `npm run site:fresh`, and before every
// publication of the site: it is not part of `npm run check`, or a change to a window could not ship before its photo.
// A change of the tool's words alone is not seen here: look at the photos after rewriting them.
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { FILMS } from './films.mjs';
import { HOME, SCENES } from './scenes.mjs';

const ROOT = dirname(fileURLToPath(import.meta.url));
const SRC = join(ROOT, '..', 'src');
const FILE = join(ROOT, 'taken.json');

/** What draws each window or page: folders or files of src. The looks every surface shares are in all of them. */
const SHARED = ['core/sheet.ts', 'core/icons.ts'];
const DRAWN = {
  board: ['modules/planet-menu', 'modules/dock'],
  dashboard: ['modules/dashboard'],
  planner: ['modules/tech/planner-view.ts'],
  fleet: ['modules/fleet'],
  journal: ['modules/messages/journal-view.ts', 'modules/messages/journal-parts.ts', 'modules/messages/journal-style.ts'],
  orionJournal: ['modules/messages/orion-view.ts'],
  orion: ['modules/orion'],
  galaxy: ['modules/galaxy'],
  targets: ['modules/marks'],
  tech: ['modules/tech/index.ts'],
  settings: ['modules/settings'],
};
/** The takes that show something else than their guide's own window, or more than it. */
const SHOWS = {
  orionjournal: ['journal', 'orionJournal'],
  reserves: ['settings', 'fleet'],
  reserverules: ['settings', 'fleet'],
  fleetsave: ['settings', 'fleet'],
  fleetsaveedit: ['settings', 'fleet'],
  sync: ['settings'],
  'film-plan': ['tech', 'planner'],
  'film-reserves': ['settings', 'fleet'],
  'film-fleetsave': ['settings', 'fleet'],
  'film-round': ['galaxy', 'targets'],
  'film-sheet': ['galaxy', 'targets'],
  'home-dashboard': ['dashboard'],
  'home-menu': ['board'],
  'home-planner': ['planner'],
  'home-scrap': ['dashboard'],
  'home-fleet': ['fleet'],
  'home-reserve-settings': ['settings', 'fleet'],
  'home-orion': ['orion'],
  'home-galaxy': ['galaxy', 'targets'],
  'home-journal': ['journal'],
  'home-theme-plancia': ['dashboard'],
  'home-theme-rame': ['dashboard'],
  'home-theme-nebula': ['dashboard'],
  'home-theme-neon': ['dashboard'],
};

const filesOf = (p) => (statSync(p).isDirectory() ? readdirSync(p).sort().flatMap((f) => filesOf(join(p, f))) : [p]);
/** Comments do not change a picture. */
const bare = (code) => code.replace(/\/\*[^]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '').replace(/\s+/g, ' ');

export function fingerprint(id, guide) {
  const parts = SHOWS[id] ?? [guide];
  const hash = createHash('sha256');
  for (const part of parts) if (!DRAWN[part]) throw new Error(`${id}: no code listed for «${part}» (site/fresh.mjs)`);
  for (const p of [...SHARED, ...parts.flatMap((x) => DRAWN[x])]) for (const f of filesOf(join(SRC, p))) hash.update(bare(readFileSync(f, 'utf8')));
  return hash.digest('hex').slice(0, 16);
}

const read = () => (existsSync(FILE) ? JSON.parse(readFileSync(FILE, 'utf8')) : {});
/** Called by capture.mjs and film.mjs once a take is written. */
export function noteTaken(id, guide) {
  const version = JSON.parse(readFileSync(join(ROOT, '..', 'package.json'), 'utf8')).version;
  const all = { ...read(), [id]: { version, code: fingerprint(id, guide) } };
  writeFileSync(FILE, `${JSON.stringify(Object.fromEntries(Object.entries(all).sort(([a], [b]) => a.localeCompare(b))), null, 2)}\n`);
}

/** Every take of the site: [id, guide]. */
export const TAKES = [...SCENES.map((s) => [s.id, s.guide]), ...HOME.map((s) => [s.id, s.id]), ...FILMS.map((f) => [`film-${f.id}`, f.guide])];

/** The takes that no longer show the code of today: [id, version they were taken at, or null if never noted]. */
export function stale() {
  const all = read();
  return TAKES.filter(([id, guide]) => all[id]?.code !== fingerprint(id, guide)).map(([id]) => [id, all[id]?.version ?? null]);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const old = stale();
  for (const [id, version] of old) console.log(`${id}: ${version ? `taken at ${version}, its code has changed since` : 'no note of when it was taken'}`);
  console.log(old.length ? `${old.length} of ${TAKES.length} to take again` : `all ${TAKES.length} photos and films show today's Future`);
  process.exitCode = old.length ? 1 : 0;
}
