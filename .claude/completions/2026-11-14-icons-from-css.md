# Icone ricavate dal CSS del gioco (0.3.76, PR #60)

- `techIcons(doc, store)` in src/data/tech-icons.ts: tessere salvate + quelle mancanti lette da elementi sonda nascosti (stile calcolato), salvate una volta. Usata da main.ts (dashboard) e planner-view.ts.
- Base: `.icon.sprite.sprite_medium.<classe>` (mappa TILE_CLASS; 45 = `iaScanner`). Forme di vita: `.queuePic.lifeformqueue.lifeformTech<id>` (tessere 40 px, stesso sprite delle pagine).
- Una classe sconosciuta ricade sulla prima tessera (0 0): scartata, tranne per gli id 1 e 11101.
- Le tessere lette dalle pagine reali (100 px, `rememberTechIcons`) hanno la precedenza.
- Verificato in gioco: da storage vuoto, 183 tessere all'apertura della dashboard.
