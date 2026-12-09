---
version: 1
slug: "site-guide"
primary_target: "site/build.mjs"
related_targets: ["site/content.mjs", "site/public/site.js", "site/public/site.css"]
---

# Surface: guide page of the presentation site (/guide/, /it/guida/)

Mode: Read. The visitor already has Future or is about to install it, and wants to know how each part works.
Source of truth: the tool's own guides (src/i18n tour.* strings, EN and IT), the same text the ? of every window shows; the page reads them at build time, so the site and the tool never disagree. Steps that only make sense with a highlighted element (welcome card, "I'll guide you", "Done") are left out.
Structure: head (title, two-line lede), first steps (the five steps of the Guide tab, in order), then one section per guide in the order a new player meets them: board and planet menu, dashboard, plan, fleet, journal, galaxy, messages, buildings and research, settings. Each section: name, where to find it, the steps as title + text rows, the real screenshot where the site already has one.
Navigation: sticky contents list on the left from 1000px, marking the section in view; a plain list above the content on phones.
Interactive scans (Nicola, 2026-12-08: "una vera guida cibernetica, clicco su un punto e viene fuori spiegazione e tips"): each section's screenshot is a scan captured by Claude from the dev browser (site/capture.mjs), with one marker per guide step placed on the real element (the in-game guide's own targets, measured in the same capture). Clicking a marker or a list item selects that point: the rest of the shot dims, yellow corner brackets frame the element, and its list item opens with the text and tips (the tool's own *Hint strings). Hidden features (planet card on hover, scrap merchant, Orion, reminders...) get scans of their own.
Later: a short video per section may join the scan; nothing is reserved for it now (no placeholders).

## Direction contract

Same world as the home page (navy, orbit grid, pawn yellow only for install, the current contents item and the selected scan point, Barlow Semi Condensed headings, system sans body). Quieter than home: no hero shot, no entrance motion; measure 65-75ch; rows separated by hairlines like the rules list.
Scan markers: small numbered rings in label grey, numbered like their list rows (the same numbers, nowhere else); no pulsing, no looping motion. Selection moves the brackets in about 220ms ease-out; under reduced motion it jumps. The list is complete without JavaScript; markers are buttons with visible focus. On phones the list drives: selecting a point pans the scan (shown larger than the screen, scrollable) to it.

Scans per section (2026-12-08): a section may hold several scans. The first carries the tool's own guide for that
section; further ones (planet card, scrap merchant) sit under an h3 with their own points. Every point's words are
strings of the tool (src/i18n), never written for the site. Points with a marker come first; a point the shot cannot
show stays in the list, unnumbered. A shot is shown at most at its own size; on phones it is about 90% of it, panned.
Other players' names, planets and alliances are blurred in every scan; the account's own rows stay readable.


Future-only features (Nicola, 2026-12-09: show what exists only in Future): the Fleet section carries Settings › Reserves (masters, where reserves hold, Skip rounds), the body's rules from the fleet page's Rules button, Fleetsave per body and its editor; the Plan carries the queued-levels hold. Points whose state the account lacks (a level queued, a fleetsave round asking about speed) stay in the list without a marker until a capture can show them; captures only open and fold, they never type into Future's settings. How to read a scan is said once per section. Markers on tight rows sit beside the element (`mark: 'left'|'right'`); the card never covers the lit element (under, else over, else under past the shot).
