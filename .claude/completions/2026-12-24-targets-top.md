# Bersagli sopra i pianeti, Diario compatto (1.39.0, 2026-12-24)

- `dock/index.ts`: i Bersagli sono una riga della barra sopra i pianeti (`.fut-tgline`), o una card sotto il menu, o spenti (`dock.targets`).
  Il Diario si spegne con `dock.journalOn`. `drawDock` gira dopo `renderPlanetMenu`: la riga vive nella barra appena disegnata.
- Diario: con ieri accanto 75 px; con raid e Orion «Per fonte» 70 px, il totale nella testata. In ogni vista il passaggio dice cosa ha reso ogni fonte.
- A 1536x760 si vede tutto senza scorrere, tranne le risorse «In colonna».
- Agganci per guida, sito e banco: `[data-fut-dock="journal"|"targets"]`.
