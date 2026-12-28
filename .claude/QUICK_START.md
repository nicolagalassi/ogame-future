# Quick Start

```bash
npm ci              # install
npm run check       # typecheck + rules + vitest with coverage + build (run before every push), see CONSTRAINTS.md
npm run hooks       # once per clone: pre-push hook running npm run check:push (check + npm audit)
npm test            # tests only (vitest + jsdom, fixtures in tests/)
npm run build       # writes dist/future.user.js (readable, not minified)
npm run build:extension  # + dist/extension/ (Chrome/Firefox MV3, not committed; docs/PUBLISHING.md)
```

- Work on a `claude/<topic>` branch off `main`, open a draft PR, merge it into `main` (every push to main bumps `version`).
- Install `dist/future.user.js` in Tampermonkey to try it in game, or use the dev browser below.

## Speed and look, measured offline

```bash
node scripts/bench.mjs record                 # each game page once from the dev browser, kept in .bench/ (git-ignored)
node scripts/bench.mjs run --n 5 --top 20     # Future's ms per page, PC and phone (CPU 4x slower); --idle 6 = page at rest
node scripts/bench.mjs shots /tmp/after --theme neon   # every page, window and tab, to compare with another version
```

- Orion's cards: `bench.mjs record scanner,orion` once, then `bench.mjs cards <dir>`: every number of rewards, language, theme and order, measured; it fails if something is cut, overlaps or the value moves.
- The journal: `bench.mjs journal <dir>`, no recording needed (made-up data): every tab, period and width, scrolled; it fails if a zone lies over another.
- `--script <file>` measures another version: keep a copy of the old `dist/future.user.js` before changing the code.

## Photos and films of the site

```bash
FUTDEV_HEADLESS=1 npm run dev   # draws with the screen off too; logged in, with at least four flagged targets
npm run site:fresh              # which photos and films no longer show today's code; 0 before going online
npm run site:shoot              # every photo and film again (~25 minutes), then puts back what Future remembered
node site/shoot.mjs --photos orion home-orion   # only these, with the same preparation (--films film-orion)
node site/film.mjs plan --device phone ; node site/capture.mjs settings   # or one at a time, never two at once
node site/tours.mjs --shots /tmp/tours   # every guide of the tool walked to its end, computer and phone; names steps that never show
npm run site:build && node site/check.mjs /tmp/site    # the built pages in a real browser, both languages, three widths
```

- Each stops by itself if another player's name or coordinates can be read, or if a click would land on the game's own button.
- With no expeditions on the account, the journal's photos use the player's own earlier account kept in this browser (`fillJournal`).
- The browser opens no game server but Singularity (`scripts/dev-browser.mjs`, `site/browser.mjs`).
- A new window or page in a photo goes in `DRAWN` (`site/fresh.mjs`), or its changes are not seen.
- Going online is a separate step, after Nicola has seen it: `npx wrangler deploy -c site/wrangler.jsonc`.

## Testing in the real game (dev browser)

```bash
npm run dev            # build --watch + dedicated Chrome (CDP 9223, profile ~/.cache/future-dev-chrome)
                       # log in through the Pioneers lobby by hand, once; open a universe
npm run dev:reload     # reload the game tab once (after an edit: the rebuild applies on the next load)
npm run dev:goto -- 'index.php?page=ingame&component=fleetdispatch'
npm run dev:eval -- "document.querySelector('#planetList').children.length"
npm run dev:shot -- /tmp/future-shot.png   # then Read the PNG to see it
npm run dev:tabs
```

- The script runs without Tampermonkey (GM_* shim, see the top of `scripts/dev-browser.mjs`).
  Its GM storage is in the page's `localStorage` under `__futdev_gm:` keys, separate from Tampermonkey's.
- Script console output, errors with real line numbers of `dist/future.user.js`, and
  `devDump(label, value)` land in `devlog.jsonl` (git-ignored: live session data, never commit it).
- Loop: edit `src/` → `npm run dev:reload` → read `devlog.jsonl` / `dev:shot` / `dev:eval` → repeat.
- COMPLIANCE: reloads only on explicit command, never on a timer or on file save. Game actions
  (sending fleets, building) stay with Nicola: do not click them from the harness.
- State of the work and Nicola's decisions: `docs/HANDOFF.md`.
- UI text: add every key to `src/i18n/{it,en,fr,de}.json`.

**Last Updated**: 2026-12-01
