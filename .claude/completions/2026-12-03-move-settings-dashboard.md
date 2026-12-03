# Settings for fleets/relocations on the planet menu, relocations in the dashboard (0.3.225)

- Settings › Menu pianeti: «Flotte in volo» (`planetMenu.flights`) and «Trasferimenti» (`planetMenu.moves`), both on by default (MenuSettings.showFlights / showMoves). Enemy landings stay red regardless.
- Dashboard › Riepilogo › Da controllare: one card per relocation still to land, first in the column: "Trasferimento di <name>", [from] → [to], arrival + time left, the game's warning or Future's fleet clash (warn stripe), bell (reminder an hour before, modules/planet-move moveBell). Built in main by `moveViews()`, shared with the menu's clash set.
- Tried in the dev browser (s808-en): card aligned with the others (`.alert.move { align-items: stretch }`, the card column centres by default).
