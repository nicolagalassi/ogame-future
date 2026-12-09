---
version: 1
slug: "site-index-html"
primary_target: "site/build.mjs"
related_targets: ["site/content.mjs", "site/public/site.css"]
---

# Surface: presentation site (future.ovalue.net)

Scope: public presentation site for Future, Persuade mode. EN at /, IT at /it/. Static, in site/, deployed later as a Cloudflare Worker with static assets on future.ovalue.net, only after the OGame team's toleration answer.
Audience: OGame players arriving from the forum, Greasy Fork or a store listing. Job: understand what Future does, trust that it plays by the rules, install it.
Proof: Nicola's nine real screenshots (dashboard, scrap merchant, construction plan, planet menu, fleet, reserves settings, expedition journal, Orion journal, galaxy). No invented users, counts or testimonials.
Constraints: no fonts over the network (self-host Barlow Semi Condensed); no Gameforge branding as our own; disclaimer in footer; store links say "in review" until approved.
User steer (2026-12-08): "more presentation", like a product launch page in the style of ogameinfinity.com but well made; the three board-style structures were declined.

## Direction contract

THESIS: a product presentation in chapters, one feature per chapter, each carried by its real screenshot at large scale over the brand's orbital chart; refuses the equal feature-card grid and the generic split hero with a badge row.
OWN-WORLD: the banner's deep navy (#0A101A) with its polar orbit grid (concentric arcs and radial lines, hairline #1A2433), pawn yellow #F2D04A only on the install action, the active tab and the logo, warm ink #ECE6D6 text, Barlow Semi Condensed 600 for headings and wide-tracked caps for the wordmark, system sans for body; screenshots float as Future's own windows (radius 6, window lift).
STORY: the visitor learns in the first viewport that Future puts the whole account on one board inside the game, sees it, and can install; each chapter shows one capability; then the rules it keeps, where data goes, how to install, Q&A; closes on install again.
FIRST VIEWPORT: top bar (mark, links, EN/IT, Install). Left: logo mark and FUTURE wordmark at banner scale, headline, two-line lede, primary yellow "Install from Greasy Fork" with Chrome and Firefox "in review" beside it. Right: the dashboard screenshot at about 60% width bleeding off the right edge, over the orbit grid.
FORM: grounded structure "keynote chapters" chosen by the user's steer after a declined round; seed: none (pinned) "vorrei qualcosa di diverso, più presentazione, stile https://ogameinfinity.com/". Signature interaction: the orbit grid turns with the scroll, one degree per chapter, frozen under reduced motion; chapters with two screenshots switch them with tabs.
FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
