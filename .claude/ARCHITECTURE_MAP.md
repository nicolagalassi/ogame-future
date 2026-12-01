# Architecture Map

| Path | What |
|---|---|
| `src/main.ts` | bootstrap per game page: hydrate once, close the network window, mount modules |
| `src/core/` | `guard.ts` (only network door), `storage.ts` (GM storage per server), `i18n.ts`, `icons.ts` (SVG icons + `BASE_SHEET`), `format.ts` |
| `src/modules/welcome/` | first-install welcome card (thanks, features, guide, Ko-fi `DONATE_URL`); `future:welcome` = 'pending' until answered |
| `src/extension/` | browser extension: `store.ts` (ExtensionStore, page half), `bridge.ts` (chrome.storage half), `channel.ts` (DOM events between them), `icons/`; built by `scripts/build-extension.mjs` → `dist/extension/` (docs/PUBLISHING.md) |
| `src/data/` | readers: accountInfo snapshot, planet list, queues, bonuses, tech pages, messages, fleet page, tech table and names |
| `src/engines/` | pure maths: resources, account summary, mine ROI, tech costs, planner, fleet, expedition journal, Orion, raids, backup merge (`merge.ts`) |
| `src/modules/planet-menu` | side-by-side planet menu and the top toolbar (Dashboard / Piano / Diario) |
| `src/modules/dashboard` | Dashboard window (tabs: summary, mines, facilities, lifeforms, ships, defence, scrap) |
| `src/modules/tech` | cost panel on tech pages, planner window |
| `src/modules/fleet` | fleet page buttons, reserves, fleetsave, jump gate, repeat, ACS delay (`acs.ts`) |
| `src/modules/messages` | inbox summaries, expedition journal window |
| `src/modules/orion` | Project Orion pages: anomaly profitability, lithium planning, archive (stats in the journal's Orion tab) |
| `src/modules/shortcuts` | keyboard shortcuts |
| `src/modules/dock` | dock under the game's left menu (journal and plan cards) |
| `src/modules/galaxy` | galaxy view: system summary, inactive/own marks, debris, flags |
| `src/modules/marks` | player mark picker shared by every page, side panel of targets |
| `src/modules/player-card` | player tooltip: points and ranks by category, military split |
| `src/modules/highscore` | highscore: difference from PTRE snapshot, cleaner table |
| `src/modules/settings` | settings window (all preferences, backup, reset) |
| `src/modules/guide` | per-surface guides (tour starts only on the player's click) |
| `src/modules/queue-ends` | end hour next to the game's production countdowns |
| `src/modules/reminders` | manual reminders (the only place allowed to use `Notification`) |
| `src/modules/ping` | server response time next to the clock |
| `src/modules/merchant` | merchant menu entry tinted while today's offer is unused |
| `src/modules/footer-links` | quick links in the game's footer (ostats.eu) |
| `src/i18n/` | it / en / fr / de strings |
| `tests/` | vitest specs and fixtures |
| `docs/` | `HANDOFF.md`, `API-NOTES.md`, `OGLIGHT-RULES.md` |

Windows live in Shadow DOM; menu and inbox styles are global and prefixed `fut-`.

**Last Updated**: 2026-12-01
