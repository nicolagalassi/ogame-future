// Builds dist/future.user.js: one readable (NOT minified) userscript.
// COMPLIANCE: AGENTS.md §0 — the reviewed source must stay human-readable.
// Version: bump package.json "version" on every push to main, or Tampermonkey will not update. SemVer X.Y.Z (CLAUDE.md).
// --watch rebuilds on every change in src/ (used by `npm run dev`; the dev browser picks it up on the next page load).
import { context } from 'esbuild';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { stripCssComments } from './css-comments.mjs';
import { nameCss, wordsModule } from './css-words.mjs';
import { tabIndent } from './indent.mjs';
import { LANGS, oneLanguage, textRows } from './same-text.mjs';

// Read on every build: the watcher must not write an older version over a newer one.
const readPkg = () => JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
// Public name: "Future for OGame" (Nicola, 2026-12-01). @name and @namespace stay "Future" and the repo URL:
// they are the script's identity in Tampermonkey, and changing them can break updates or leave the player's
// stored data behind. The public name lives in the descriptions, the README and the listings.
// Two files, the same script: dist/future.user.js updates from main (players, the stores), dist/future-test.user.js
// from the `fixes` branch (testers, while main is frozen for the toleration review: Nicola, 2026-12-09). Same @name and
// @namespace: installed over the other, Tampermonkey keeps the player's stored data; the update URL picks the channel.
const CHANNELS = [
  { file: 'dist/future.user.js', branch: 'main' },
  { file: 'dist/future-test.user.js', branch: 'fixes' },
];
const headerFor = (pkg, branch, file) => `// ==UserScript==
// @name         Future
// @namespace    https://github.com/nicolagalassi/ogame-future
// @version      ${pkg.version}
// @description  ${pkg.description}
// @description:it Future for OGame: pianifica e sviluppa l'account dentro le pagine del gioco (piano, ROI, plancia, menu pianeti, flotta, diario, Orion). Rispetta le regole del team OGame, i dati restano nel browser.
// @description:fr Future for OGame : planifiez et développez votre compte dans les pages du jeu (plan, ROI, tableau de bord, menu des planètes, flotte, journal, Orion). Respecte les règles de l'équipe OGame, les données restent dans le navigateur.
// @description:de Future for OGame: Plane und entwickle deinen Account direkt in den Spielseiten (Plan, ROI, Übersicht, Planetenmenü, Flotte, Journal, Orion). Hält sich an die Regeln des OGame-Teams, die Daten bleiben im Browser.
// @author       Nicola Galassi
// @license      MIT
// @icon         https://raw.githubusercontent.com/nicolagalassi/ogame-future/main/src/extension/icons/icon-48.png
// @homepageURL  https://github.com/nicolagalassi/ogame-future
// @supportURL   https://github.com/nicolagalassi/ogame-future/issues
// @updateURL    https://raw.githubusercontent.com/nicolagalassi/ogame-future/${branch}/${file}
// @downloadURL  https://raw.githubusercontent.com/nicolagalassi/ogame-future/${branch}/${file}
// @match        https://*.ogame.gameforge.com/game/*
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_listValues
// @grant        GM_deleteValue
// @grant        GM_xmlhttpRequest
// @connect      sync.ostats.eu
// @grant        unsafeWindow
// @run-at       document-start
// ==/UserScript==
// Written from scratch. OGLight (Copyright (c) 2019 Oz, MIT License) used as a reference; some game data and formulas come from it (see NOTICE).
// Includes Barlow Semi Condensed (base64, src/assets/fonts), Copyright 2017 The Barlow Project Authors, SIL Open Font License 1.1.
// Includes Rajdhani (Copyright (c) 2014 Indian Type Foundry) and Nunito (Copyright 2014 The Nunito Project Authors), base64 in src/themes/fonts, SIL Open Font License 1.1.
`;

const ctx = await context({
  entryPoints: ['src/main.ts'],
  bundle: true,
  format: 'iife',
  target: 'es2021',
  minify: false,
  legalComments: 'inline',
  // Accented letters as they are (à, é, ü), not as \u escapes: the same text, half the bytes. Tampermonkey
  // reads scripts as UTF-8 (GitHub serves dist/ as text/plain; charset=utf-8).
  charset: 'utf8',
  // The board's font travels inside the script (src/core/fonts.ts): no network.
  // The welcome's logo (src/assets/logo-mark.webp) travels inside too: base64 as the fonts (one data line, which
  // constraints.mjs dist reads as data), the data: URL is made where it is used.
  loader: { '.woff2': 'base64', '.webp': 'base64' },
  outfile: 'dist/future.user.js',
  write: false,
  logLevel: 'info',
  plugins: [{
    // The CSS design notes stay in src/, not in the published script (./css-comments.mjs); the runs of CSS written
    // over and over are written once (./css-words.mjs).
    name: 'css',
    setup(build) {
      build.onLoad({ filter: /[\\/]src[\\/].*\.ts$/ }, (args) => {
        const source = readFileSync(args.path, 'utf8');
        const contents = nameCss(stripCssComments(source, args.path), args.path);
        return contents === source ? undefined : { contents, loader: 'ts' };
      });
      build.onResolve({ filter: /^future:css-words$/ }, () => ({ path: 'css-words', namespace: 'css' }));
      build.onLoad({ filter: /./, namespace: 'css' }, () => ({ contents: wordsModule(), loader: 'js' }));
    },
  }, {
    // The four languages side by side, each key written once (./same-text.mjs).
    name: 'same-text',
    setup(build) {
      const file = (name) => fileURLToPath(new URL(`../src/i18n/${name}`, import.meta.url));
      build.onLoad({ filter: /[\\/]i18n[\\/](en|it|fr|de)\.json$/ }, (args) => {
        const lang = LANGS.indexOf(args.path.slice(-7, -5));
        return { contents: `import rows from 'future:texts';\nimport { oneLanguage } from 'future:one-language';\nexport default oneLanguage(rows, ${lang});`, loader: 'js' };
      });
      build.onResolve({ filter: /^future:/ }, (args) => ({ path: args.path.slice(7), namespace: 'texts' }));
      build.onLoad({ filter: /^texts$/, namespace: 'texts' }, () => ({
        contents: textRows(Object.fromEntries(LANGS.map((l) => [l, JSON.parse(readFileSync(file(`${l}.json`), 'utf8'))]))),
        loader: 'json',
        watchFiles: LANGS.map((l) => file(`${l}.json`)),
      }));
      build.onLoad({ filter: /^one-language$/, namespace: 'texts' }, () => ({ contents: `export ${oneLanguage}`, loader: 'js' }));
    },
  }, {
    name: 'userscript-header',
    setup(build) {
      build.onEnd((result) => {
        const pkg = readPkg();
        for (const out of result.outputFiles ?? []) {
          // esbuild's own marks for other bundlers: nothing reads them in the finished script.
          const text = tabIndent(out.text.replaceAll('/* @__PURE__ */ ', ''));
          for (const { file, branch } of CHANNELS) writeFileSync(new URL(`../${file}`, import.meta.url), headerFor(pkg, branch, file) + '\n' + text);
        }
      });
    },
  }],
});

if (process.argv.includes('--watch')) {
  await ctx.watch();
} else {
  await ctx.rebuild();
  await ctx.dispose();
}
