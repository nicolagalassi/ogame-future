# Journal Totale tidied, dock journal views (0.3.226)

- Journal › Totale: net on the left and its sources on one grid row (the long note moved under the hero, it used to push Orion/Artefatti to a second ragged row); one tile per resource (22px figure, 2px edge in the resource colour); artefacts in neutral ink in hero and table (the green clashed with deuterium); the day table in the condensed display face. Orphan `.res`/`.res-tile`/`.res-name` rules from an old layout removed (unused).
- Engine: `sourceTotals` / `addSources` (expeditions.ts) give each source's MSU and resources for a stretch of time; `dayTotals` now builds on the same `sumSources`. `orionValues` (orion-view) shared by Totale and dock.
- Dock journal card: Settings › Menu pianeti › «Diario sotto il menu»: Vista (Oggi e ieri / Solo oggi / Per fonte), Fonti (Spedizioni, Raid, Orion; at least one), Risorse (Compatte / In colonna / Nascoste). Key `dock.journal`; default = expeditions only, today + yesterday, chips: same figures as before. Orion is valued only when counted (the dock redraws on every page).
- Tried in the dev browser with seeded data (removed afterwards): Totale today/30 days/narrow, three dock variants, settings. Dock "Oggi" with all sources = Totale's net.
- Design review vs DESIGN.md (impeccable): one fix, «Per fonte» with one source no longer repeats the total. No motion added.
