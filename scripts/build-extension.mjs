// Builds dist/extension/: Future as a browser extension (Manifest V3, one folder for Chrome and Firefox).
// Run after scripts/build.mjs: future.js is dist/future.user.js as it is (same bundle, same checks in
// constraints.mjs dist), the bridge is built here. NOT minified (AGENTS.md §0, AMO source review).
// COMPLIANCE: AGENTS.md §5 — store review only together with the toleration request (a ToolDev's go-ahead, 2026-12-08;
// docs/PUBLISHING.md); if the toleration is refused, the listings are withdrawn.
// Zips for the stores (package and, for AMO, the source): npm run package:extension (scripts/package-extension.mjs).
import { build } from 'esbuild';
import { copyFileSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';

const OUT = 'dist/extension';
const pkg = JSON.parse(readFileSync('package.json', 'utf8'));
const MATCHES = ['https://*.ogame.gameforge.com/game/*'];

rmSync(OUT, { recursive: true, force: true });
mkdirSync(`${OUT}/icons`, { recursive: true });

copyFileSync('dist/future.user.js', `${OUT}/future.js`);
await build({
  entryPoints: ['src/extension/bridge-main.ts'],
  bundle: true,
  format: 'iife',
  target: 'es2020',
  minify: false,
  outfile: `${OUT}/bridge.js`,
  logLevel: 'warning',
});

// Icons cut from docs/brand/future-logo.png: 128 and 48 the whole icon, 32 and 16 a little closer on the mark.
const SIZES = [16, 32, 48, 128];
for (const size of SIZES) copyFileSync(`src/extension/icons/icon-${size}.png`, `${OUT}/icons/icon-${size}.png`);
const icons = Object.fromEntries(SIZES.map((size) => [String(size), `icons/icon-${size}.png`]));

// Licences travel with the package: MIT for Future and OGLight's parts, OFL for the three fonts inside future.js
// (the OFL asks for its text next to every copy of the font). The list of what is bundled is in NOTICE.
const LICENCES = {
  LICENSE: 'LICENSE',
  NOTICE: 'NOTICE',
  'OFL-barlow.txt': 'src/assets/fonts/OFL.txt',
  'OFL-rajdhani.txt': 'src/themes/fonts/OFL-rajdhani.txt',
  'OFL-nunito.txt': 'src/themes/fonts/OFL-nunito.txt',
};
for (const [name, from] of Object.entries(LICENCES)) copyFileSync(from, `${OUT}/${name}`);

const manifest = {
  manifest_version: 3,
  name: 'Future for OGame',
  short_name: 'Future',
  version: pkg.version,
  // The stores cut the description at 132 characters.
  description: "Plan and grow your OGame account inside the game's pages: plan, ROI, board, planet menu, fleet, journal, Orion.",
  author: 'Nicola Galassi',
  homepage_url: 'https://github.com/nicolagalassi/ogame-future',
  icons,
  // storage: chrome.storage.local, read by the bridge only. unlimitedStorage: the journal and the positions
  // seen outgrow Chrome's 10 MB default over months (Tampermonkey had no cap).
  permissions: ['storage', 'unlimitedStorage'],
  content_scripts: [
    // The bridge, in the extension's world: it holds the data (src/extension/bridge.ts).
    { matches: MATCHES, js: ['bridge.js'], run_at: 'document_start' },
    // Future in the page's world, as the userscript runs: it calls the game's own functions.
    { matches: MATCHES, js: ['future.js'], run_at: 'document_start', world: 'MAIN' },
  ],
  // world MAIN in the manifest: Chrome 111, Firefox 128 (MDN browser-compat-data).
  minimum_chrome_version: '111',
  browser_specific_settings: {
    gecko: {
      id: 'future-for-ogame@nicolagalassi.github.io',
      // data_collection_permissions needs Firefox 140 (Android 142); required by AMO since 2025-11-03.
      strict_min_version: '140.0',
      // PTRE with the player's team key (nothing until a key is saved): spy reports and galaxy systems
      // (websiteContent) and the team key itself (authenticationInfo). Declared required, Nicola 2026-12-08: an
      // optional category would need a background script to ask for it, content scripts have no permissions API.
      data_collection_permissions: { required: ['websiteContent', 'authenticationInfo'] },
    },
    gecko_android: { strict_min_version: '142.0' },
  },
};
writeFileSync(`${OUT}/manifest.json`, JSON.stringify(manifest, null, 2) + '\n');
console.log(`extension ${pkg.version} → ${OUT}/`);
