# Privacy policy: Future for OGame

Last updated: 2026-12-21. Applies to the userscript and to the browser extension for Chrome and Firefox.

Future for OGame ("Future") is a free, open-source tool by Nicola Galassi that runs inside the pages of the browser
game OGame. Future is not made, run or endorsed by Gameforge or the OGame team. Source: https://github.com/nicolagalassi/ogame-future

## In short

- Future does not collect, sell or share your data, and it has no analytics, ads or trackers. Its one server of its own
  is for sync between your devices, off until you turn it on, and it only ever receives your data encrypted: it cannot read it.
- What Future saves (plans, journal, settings, game data it has read) stays in your browser.
- Your own game data goes to another service only when you turn that service on yourself (PTRE, OStats Sync) or click
  a link. Without that, Future only downloads public data (your universe's public OGame files and PTRE's public
  rankings), sending at most your universe's country and number.

## What Future stores, and where

Future reads the OGame pages you open (planets, resources, buildings, fleets, messages, galaxy) and keeps what it needs
to show you plans, overviews and your journal. It stores this locally:

- **Userscript:** in your userscript manager's storage (for example Tampermonkey).
- **Extension:** in the extension's local storage (`storage` permission; `unlimitedStorage` because the journal grows
  over months). The extension runs Future inside the game page, and a small part of the extension keeps the data. A
  script running in the same OGame page can therefore read Future's data and ask that it be changed, including a
  PTRE team key you saved.

Backups are files you save and restore yourself. Nothing is copied to a cloud by Future, except by the sync between
devices if you turn it on (below).

## What leaves your browser

| Service | What is sent | When |
|---|---|---|
| Your universe's public OGame API (Gameforge's servers) | Nothing of yours: Future downloads the universe's public files (`players.xml`, `highscore.xml`, `serverData.xml`, `playerData.xml`), without cookies | When a page loads, or when you open a player's card; results are cached |
| [PTRE](https://ptre.chez.gg) public rankings | Your universe's country and number | On the highscore page, at most every 6 hours |
| PTRE with your team key | The team key you entered, your universe, and: spy reports you choose to share; the players you flagged for PTRE, when you sync the team's target list; the id of a player whose activity you ask the team's data for. With "Send while you play" turned on, also the planets and moons the game shows you in the galaxy, the activity of players you follow and counter-espionage reports you read | Only after you save a team key. Sharing and syncing go on your click; "Send while you play" is a separate switch, off by default |
| [OStats Sync](https://sync.ostats.eu) (userscript only) | Once you connect your own OStats account: this game account (universe, nickname, player id) and a token for this device; spy reports you choose to send to your teams; every system you open in the galaxy (coordinates, players, alliances, status, planets, moons, debris, activity, empty positions), never your own planets. Future also asks for a player's planets known to your teams, your teams' target notes and a player's hours of activity (with your browser's time zone) | Only after you connect it in Settings. Connecting, sending reports, notes and hours go on your click; a system goes when you open it in the galaxy (a connection made before 1.45.0 asks you once first); a player's planets are read when you open that player's card, not again within two minutes |
| Future's sync server (future-sync.ovalue.net), for sync between your devices | Your expeditions, Orion data, marks, plans and settings of the universes you choose, and the names of your universes and players (to show them in the list), encrypted in your browser before they leave with a key made from your sync code, which the server never gets; the names of the stored values are hidden the same way. No name, email, password or game cookie. Never sent: the PTRE team key, the OStats connection, the sync code | Only after you make or enter a sync code in Settings › Sync: started by a page load, at most every 5 minutes, finishing in the background without holding the page; at once when you open expedition, raid or anomaly reports Future had not recorded yet (only the Journal and Orion data go then); or when you press «Sync now» |
| [Greasy Fork](https://greasyfork.org/scripts/609808-future) (userscript only) | Nothing of yours: Future reads its own public entry there to see the latest version. As with any site, Greasy Fork sees your IP address | Only when you press "Check for updates" in Settings › Data |
| Battle simulators (Osims, OGame Simulator), ostats.eu | Whatever the link carries, such as a report's fleets | Only when you click the link, which opens a new tab |

PTRE and OStats Sync are run by others and have their own rules; Future sends them data only for the team or account
you chose to join. The PTRE team key is never written to Future's logs and is not included in backups.

## Your choices

- Turn PTRE off by deleting the team key in Settings › PTRE; turn "Send while you play" off at any time.
- Disconnect OStats Sync in Settings; this also revokes the device's token.
- Settings › Sync › Disconnect stops syncing this device; «Delete from the server» removes everything synced from
  Future's server at once. A vault that no device has synced for a year is deleted
  by itself. Whoever has your sync code can read your synced data: keep it to yourself.
- Settings › Reset settings clears Future's settings. Uninstalling the extension, or deleting the userscript with its data,
  removes everything Future stored in your browser.
- Data already sent to PTRE or OStats is held by those services: ask them to remove it.

## Changes and contact

Changes to this policy are made in this file, and its history is public on GitHub. Questions:
https://github.com/nicolagalassi/ogame-future/issues
