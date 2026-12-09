---
name: Future
description: The player's board for OGame, printed in dark ink inside the game's own pages.
colors:
  bg: "#0F141B"
  raised: "#151C26"
  surface: "#1A2230"
  hover: "#212B3A"
  band: "#152036"
  band-2: "#1C2940"
  line: "#263142"
  line-soft: "#1D2531"
  line-strong: "#33415A"
  line-hover: "#56657C"
  faint: "#4A5566"
  text: "#ECE6D6"
  text-2: "#D2CCBE"
  label: "#A9B2BE"
  muted: "#9AA3AE"
  quiet: "#8A95A3"
  on-band: "#D3DAE4"
  link: "#8FB4D8"
  accent: "#F2D04A"
  accent-hi: "#F7DF7A"
  on-accent: "#1A1606"
  accent-soft: "#2A2614"
  accent-line: "#8A7420"
  ok: "#7BC47F"
  warn: "#F08A3C"
  bad: "#EF6A60"
  metal: "#B8C2CC"
  crystal: "#7FB8FF"
  deuterium: "#4FE0B0"
  dark-matter: "#B58CDB"
  q-building: "#FF8200"
  q-research: "#32FB2F"
  q-ship: "#FFEB00"
  q-lfbuilding: "#FF79BD"
  q-lfresearch: "#42AFFF"
  fresh: "#38C56E"
  warm: "#E3BB28"
  old: "#EF7676"
typography:
  display:
    fontFamily: "\"Future Barlow\", Bahnschrift, \"DIN Alternate\", \"Roboto Condensed\", \"sans-serif-condensed\", \"Liberation Sans Narrow\", \"Arial Narrow\", \"Open Sans Condensed\", \"Fira Sans Condensed\", \"DejaVu Sans Condensed\", sans-serif"
    fontSize: "19px"
    fontWeight: 600
    lineHeight: 1.2
  figure-lg:
    fontFamily: "\"Future Barlow\", Bahnschrift, \"DIN Alternate\", \"Roboto Condensed\", \"Arial Narrow\", sans-serif"
    fontSize: "22px"
    fontWeight: 600
    lineHeight: 1
    fontFeature: "tnum"
  figure:
    fontFamily: "\"Future Barlow\", Bahnschrift, \"DIN Alternate\", \"Roboto Condensed\", \"Arial Narrow\", sans-serif"
    fontSize: "18px"
    fontWeight: 600
    fontFeature: "tnum"
  headline:
    fontFamily: "\"Future Barlow\", Bahnschrift, \"DIN Alternate\", \"Roboto Condensed\", \"Arial Narrow\", sans-serif"
    fontSize: "15px"
    fontWeight: 600
    lineHeight: 1.2
  title:
    fontFamily: "\"Future Barlow\", Bahnschrift, \"DIN Alternate\", \"Roboto Condensed\", \"Arial Narrow\", sans-serif"
    fontSize: "14px"
    fontWeight: 600
  control:
    fontFamily: "\"Future Barlow\", Bahnschrift, \"DIN Alternate\", \"Roboto Condensed\", \"Arial Narrow\", sans-serif"
    fontSize: "13px"
    fontWeight: 600
  body:
    fontFamily: "\"Segoe UI\", Roboto, \"Helvetica Neue\", Arial, sans-serif"
    fontSize: "13px"
    fontWeight: 400
    lineHeight: 1.4
  label:
    fontFamily: "\"Segoe UI\", Roboto, \"Helvetica Neue\", Arial, sans-serif"
    fontSize: "12px"
    fontWeight: 400
  small:
    fontFamily: "\"Segoe UI\", Roboto, \"Helvetica Neue\", Arial, sans-serif"
    fontSize: "11px"
    fontWeight: 400
rounded:
  mark: "3px"
  control: "4px"
  tab: "5px"
  panel: "6px"
  pill: "8px"
  disc: "50%"
spacing:
  seam: "2px"
  xs: "4px"
  sm: "8px"
  md: "12px"
  inset: "14px"
  lg: "16px"
components:
  button-primary:
    backgroundColor: "{colors.accent}"
    textColor: "{colors.on-accent}"
    typography: "{typography.control}"
    rounded: "{rounded.control}"
    padding: "0 12px"
    height: "26px"
  button-primary-hover:
    backgroundColor: "{colors.accent-hi}"
    textColor: "{colors.on-accent}"
  button-ghost:
    backgroundColor: "transparent"
    textColor: "{colors.text-2}"
    typography: "{typography.control}"
    rounded: "{rounded.control}"
    padding: "0 12px"
    height: "26px"
  button-ghost-hover:
    textColor: "{colors.text}"
  button-disabled:
    backgroundColor: "transparent"
    textColor: "{colors.quiet}"
  window-head:
    backgroundColor: "{colors.band}"
    textColor: "{colors.text}"
    typography: "{typography.display}"
    padding: "8px 10px 8px 18px"
    height: "48px"
  tab:
    backgroundColor: "{colors.band-2}"
    textColor: "{colors.on-band}"
    typography: "{typography.control}"
    rounded: "{rounded.tab}"
    padding: "0 16px"
    height: "34px"
  tab-active:
    backgroundColor: "{colors.raised}"
    textColor: "{colors.text}"
  zone:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.text-2}"
    padding: "12px 14px"
  investment-rung:
    backgroundColor: "{colors.raised}"
    textColor: "{colors.text}"
    typography: "{typography.title}"
    padding: "8px 10px"
  rung-number:
    backgroundColor: "{colors.accent}"
    textColor: "{colors.on-accent}"
    rounded: "{rounded.disc}"
    size: "22px"
  planet-chip:
    backgroundColor: "transparent"
    textColor: "{colors.text-2}"
    typography: "{typography.label}"
    rounded: "{rounded.mark}"
    padding: "0 7px"
    height: "20px"
  resource-token:
    rounded: "{rounded.disc}"
    size: "11px"
  track-cell-filled:
    backgroundColor: "{colors.faint}"
    height: "18px"
  track-cell-pawn:
    backgroundColor: "{colors.accent}"
    height: "18px"
  track-cell-empty:
    backgroundColor: "{colors.raised}"
    height: "18px"
  check-item:
    backgroundColor: "{colors.raised}"
    textColor: "{colors.text}"
    typography: "{typography.title}"
    padding: "10px 12px"
  queue-tape:
    backgroundColor: "{colors.line-soft}"
    height: "6px"
  key-figure:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.text}"
    typography: "{typography.figure}"
    padding: "8px 12px 9px"
---

# Design System: Future

<!-- impeccable:design-map -->
Name: Future
Colors: primary: accent #F2D04A; secondary: band #152036; tertiary: ok #7BC47F; neutral: bg #0F141B; product-truth: metal #B8C2CC; primary: accent-hi #F7DF7A; primary: on-accent #1A1606 (+31 more in the sidecar)
Fonts: Future Barlow (display, figure-lg, figure, headline, title, control); Segoe UI (body, label, small)
Spacing: seam 2px, xs 4px, sm 8px, md 12px, inset 14px, lg 16px
Radius: mark 3px, control 4px, tab 5px, panel 6px, pill 8px, disc 50%
North Star: "Plancia del giocatore" (the player's board)
Rules:
- The One Pawn Rule. Pawn yellow marks where the player stands, what is chosen, what has focus, or the one action on a view.
- The Product Truth Rule. Resource, queue and age colours belong to the game.
- The Warm Ink Rule. Text is printed in the warm ink ramp (`text`, `text-2`) and the grey ramp down to `quiet`; every text colour holds 4.5:1 on the surface it sits on.
- The Printed Once Rule. Each figure appears once, in the display face, with its label in body sans at 12px in label grey after or above it.
- The Flat Board Rule. Zones, rungs, tiles and tabs never cast shadows.
- The Printed Edge Rule. A state on a field is printed as an edge (3px top, 2px bottom) or a 1px outline, not as a full border, a glow or a coloured fill.
Elevation:
- Window lift: 0 24px 64px rgba(0,0,0,0.6)
- Popover lift: 0 10px 30px rgba(0,0,0,0.6)
- Printed top edge: inset 0 3px 0 <colour>
- Printed underline: inset 0 -2px 0 var(--accent)
- Printed outline: inset 0 0 0 1px <colour>
Don't:
- Don't draw bordered boxes or cast shadows on zones, rungs or tiles; only the window and its popovers float.
- Don't build an equal-card dashboard grid; the board's columns are weighted by what they carry.
- Don't dress the board in sci-fi costume: no HUD frames, neon glows, scanlines or gradients.
- Don't load any font over the network.
- Don't restyle or borrow the resource, game-queue or age colours for any other meaning.
- Don't use pawn yellow for warnings (orange) or decoration.
- Don't set text below 10px or below 4.5:1 on its surface; `faint` is a fill, not a text colour.
- Don't use pure white or a cool grey for main text; the ink is warm (`text`).
Map: src/core/fonts.ts
Map: src/core/res-icons.ts
Map: src/core/sheet.ts
Full: .impeccable/design-full.md (read a section when you need its detail)
Sections there: Overview, Colors, Typography, Layout, Elevation & Depth, Shapes, Theme hooks (the `--fut-t-*` contract the code and `npm run check` point to), Components (buttons, chips, cards, fields, navigation, Income Track, Investment Ladder, To Check, Queue Tapes, Level Stepper, Dock, Planet card, Journal Totale, Touch Bar, Score Line), Do's and Don'ts.
