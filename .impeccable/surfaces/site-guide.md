---
version: 1
slug: "site-guide"
primary_target: "site/build.mjs (guidePage)"
related_targets: ["site/index.html"]
---

# Surface: guide page of the presentation site (/guide/, /it/guida/)

Mode: Read. The visitor already has Future or is about to install it, and wants to know how each part works.
Source of truth: the tool's own guides (src/i18n tour.* strings, EN and IT), the same text the ? of every window shows; the page reads them at build time, so the site and the tool never disagree. Steps that only make sense with a highlighted element (welcome card, "I'll guide you", "Done") are left out.
Structure: head (title, two-line lede), first steps (the five steps of the Guide tab, in order), then one section per guide in the order a new player meets them: board and planet menu, dashboard, plan, fleet, journal, galaxy, messages, buildings and research, settings. Each section: name, where to find it, the steps as title + text rows, the real screenshot where the site already has one.
Navigation: sticky contents list on the left from 1000px, marking the section in view; a plain list above the content on phones.
Later: a short video per section may join the screenshot slot; nothing is reserved for it now (no placeholders).

## Direction contract

Same world as the home page (navy, orbit grid, pawn yellow only for install and the current item, Barlow Semi Condensed headings, system sans body). Quieter than home: no hero shot, no entrance motion; measure 65-75ch; rows separated by hairlines like the rules list.
