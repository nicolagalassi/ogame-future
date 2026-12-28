<p align="center"><img src="docs/brand/future-wordmark.png" alt="Future" width="420"></p>

# Future for OGame

A userscript that helps you plan and grow your OGame account from inside the game's own pages. Future is not made, run or endorsed by Gameforge or the OGame team.

> **Status:** in development, not yet submitted for toleration. The OGame team reviews tools that run inside the game page; until that review is done, use Future at your own discretion.

## What it does

- **Plan and ROI.** A construction plan for each planet with what is still missing, the cheapest next investments, payback times, and values in MSU.
- **Board.** An account overview with production, storage, queues, mines, facilities, lifeforms, ships and defences across all planets and moons.
- **Planet menu.** Each planet sits next to its moon, with resources, construction timers and fleets in flight per body.
- **Fleet.** Cargo, reserves, fleetsave and transport or deploy buttons that fill in the game's own form. You always press Send yourself.
- **Inbox and journal.** Summaries on reports, a spy table, and an expedition and raid journal with daily totals.
- **Galaxy and targets.** A summary of the system, player marks, a list of targets, and a player card.
- **Project Orion.** Anomaly profitability, lithium planning and an archive.
- Four languages: Italian, English, French, German. A touch bar is available for phones.

## Rules it follows

Future is built against the OGame team's tool rules ([AGENTS.md](AGENTS.md)):

- **No automation.** One click or key performs at most one game action. Nothing is scheduled, nothing is sent on its own, and every fleet is sent by your own click.
- **No polling.** Network calls go through a single guard (`src/core/guard.ts`). Background calls happen only on page load (account data once per session) or when you press Sync. There is no `cp=` in background calls and no timer that talks to the server.
- **No automatic alerts.** The only notifications are reminders you set yourself.
- **Ads, the Merchant, the Shop and the footer are never hidden or covered.**
- **Readable source.** The published file is not minified.

## Your data

Everything Future stores stays in your browser, in Tampermonkey's storage (or the extension's storage). Backup and restore use a file you save yourself. Future has no analytics. Its only server of its own is for sync between your devices, off until you make a sync code in Settings › Sync; what goes there is encrypted on your device and the server cannot read it. A few calls go to other servers:

| Where | What is sent | When |
|---|---|---|
| Your universe's public OGame API (`players.xml`, `highscore.xml`, `serverData.xml`, `playerData.xml`) | Nothing of yours. These are the public files for your universe. | When a page loads, or when you open a player's card; results are cached |
| [PTRE](https://ptre.chez.gg) rankings | Your universe's country and number | On the highscore page, at most every 6 hours |
| PTRE with your team key | Spy reports you choose to share. With "Send while you play" turned on, also the galaxy systems the game shows you, the activity of players you follow and counter-espionage reports | Only after you save a team key. Shared reports go on your click; "Send while you play" is a separate switch, off by default |
| [OStats Sync](https://sync.ostats.eu) (userscript only) | Once you connect your own OStats account: this game account (universe, nickname, player id) and a token for this device; spy reports you choose to send to your teams; every system you open in the galaxy (coordinates, players, alliances, status, planets, moons, debris, activity, empty positions), never your own planets. Future also asks for a player's planets known to your teams, your teams' target notes and a player's hours of activity (with your browser's time zone) | Only after you connect it in Settings. Connecting, sending reports, notes and hours go on your click; a system goes when you open it in the galaxy (a connection made before 1.45.0 asks you once first); a player's planets are read when you open that player's card, not again within two minutes |
| Future's sync server (future-sync.ovalue.net) | Your expeditions, Orion data, marks, plans and settings of the universes you choose, encrypted on your device with a key the server never gets. Never sent: the PTRE team key, the OStats connection, the sync code | Only after you make or enter a sync code: on a page load, at most every 5 minutes; at once when you open reports Future had not recorded yet; or when you press "Sync now" |
| [Greasy Fork](https://greasyfork.org/scripts/609808-future) (userscript only) | Nothing of yours: Future reads its own public entry there to see the latest version. As with any site, Greasy Fork sees your IP address | Only when you press "Check for updates" in Settings › Data |
| Battle simulators (Osims, OGame Simulator), ostats.eu | Whatever the link carries, such as a report's fleets | Only when you click the link, which opens a new tab |

## Screenshots

| Dashboard | Project Orion scanner |
|---|---|
| [![Dashboard](docs/screenshots/dashboard.webp)](docs/SCREENSHOTS.md#dashboard) | [![Orion scanner](docs/screenshots/orion-scanner.webp)](docs/SCREENSHOTS.md#project-orion-scanner) |

[All screenshots](docs/SCREENSHOTS.md)

## Install

1. Install [Tampermonkey](https://www.tampermonkey.net/).
2. Install Future from [Greasy Fork](https://greasyfork.org/scripts/609808-future), or straight from this repository: [`dist/future.user.js`](https://raw.githubusercontent.com/nicolagalassi/ogame-future/main/dist/future.user.js). Tampermonkey checks for updates on its own, from where you installed it.

A browser extension for Chrome and Firefox is built from the same source (`npm run build:extension`). It is on the [Chrome Web Store](https://chromewebstore.google.com/detail/future-for-ogame/lmaadejcnechlnfbbbdfckbgbagcijdn) and on [Firefox Add-ons](https://addons.mozilla.org/addon/future-for-ogame/). Data does not move between the two forms on its own: use Settings › Backup in one and restore it in the other.

Report problems in [Issues](https://github.com/nicolagalassi/ogame-future/issues).

## Support

Future is free and has no ads. If it helps you, you can buy me a coffee on [Ko-fi](https://ko-fi.com/galax95).

## Credits and licence

MIT, © 2026 Nicola Galassi: see [LICENSE](LICENSE). The code is written from scratch; [OGLight](https://openuserjs.org/users/nullNaN) (© 2019 Oz, MIT) was used as a reference, and some game data and formulas come from it (cost constants, expedition limits and item bonuses, jump gate recharge time). The script includes the fonts Barlow Semi Condensed (© 2017 The Barlow Project Authors), Rajdhani (© 2014 Indian Type Foundry) and Nunito (© 2014 The Nunito Project Authors), all under the SIL Open Font License 1.1. The full list is in [NOTICE](NOTICE); the privacy policy is in [docs/PRIVACY.md](docs/PRIVACY.md).

## For developers

Read [AGENTS.md](AGENTS.md) and [CONSTRAINTS.md](CONSTRAINTS.md) first. `npm ci`, then `npm run check`. The quick start is in [.claude/QUICK_START.md](.claude/QUICK_START.md), and the publication checklist is in [docs/PUBLISHING.md](docs/PUBLISHING.md).
