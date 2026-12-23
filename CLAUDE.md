# Future — istruzioni per gli agenti

- Leggi [AGENTS.md](AGENTS.md) prima di ogni feature: sono vincoli, non preferenze. Testo ufficiale integrale (solo per casi dubbi): `docs/AGENTS-FULL.md`.
- Regole extra ricavate da OGLight: [docs/OGLIGHT-RULES.md](docs/OGLIGHT-RULES.md). API: [docs/API-NOTES.md](docs/API-NOTES.md).
- Ogni chiamata di rete passa da `src/core/guard.ts`. Mai `fetch` diretto altrove.
- Il codice pubblicato non si minifica (`scripts/build.mjs`).
- Prima di ogni push: `npm run check` (typecheck, regole, test con copertura, build). Leggi [CONSTRAINTS.md](CONSTRAINTS.md) prima di scrivere codice e non indebolirlo per far passare una modifica.
- Ogni bug segue tre passi: un'issue su GitHub (modello «Bug», etichetta `blocca`, `fastidio` o `estetica`), poi un test che lo riproduce e fallisce, poi la correzione, con la PR che chiude l'issue (`Closes #N`). Quello che non si può provare senza un caso vero in gioco va in un'issue `da verificare`. Il test si salta solo se il bug è puramente visivo, e allora la prova sono gli screenshot di telefono e PC.
- Ogni push su main alza `version` in `package.json` (Tampermonkey aggiorna solo se la versione cresce; `@updateURL` punta a `dist/future.user.js` su main).
- Versioni SemVer `X.Y.Z`, solo numeri (Nicola, 2026-12-04; dalla 1.0.0, pubblicazione finale). Z: correzioni e ritocchi. Y: funzione o scheda nuova, Z riparte da 0. X: i dati salvati vanno migrati o il comportamento cambia in modo incompatibile, Y e Z ripartono da 0. Niente suffissi tipo `-beta`: Chrome e Firefox non li accettano nelle estensioni.
- **Main congelato dal 2026-12-08 (1.19.5)**, durante la revisione della toleration (ultimo passaggio voluto da Nicola: 1.36.1, 2026-12-23): niente merge né push su main. Il lavoro parte dal branch `fixes` e le PR vanno verso `fixes` (versione alzata lì). Su main solo quando Nicola lo dice. Dettagli: `docs/PUBLISHING.md`, «Main congelato».
- A fine lavoro (quando main non è congelato): push sul branch di sviluppo, PR in bozza, poi merge su main subito, senza chiedere conferma a Nicola.
- Prova in gioco con il browser dev (`npm run dev`, poi `dev:reload` / `dev:eval` / `dev:shot`): vedi `.claude/QUICK_START.md`.

---

## Session Start Protocol ⚡

**MANDATORY** at start of each session:

```bash
# Load essential docs (~1600 tokens)
✓ .claude/COMMON_MISTAKES.md      # ⚠️ CRITICAL - Read FIRST
✓ .claude/QUICK_START.md          # Essential commands
✓ .claude/ARCHITECTURE_MAP.md     # File locations
```

**At task completion:**
- Create completion doc in `.claude/completions/YYYY-MM-DD-task-name.md`
- Move session file to `.claude/sessions/archive/` (if created)

**⚠️ NEVER auto-load:**
- Files in `.claude/completions/` (0 token cost)
- Files in `.claude/sessions/` (0 token cost)
- Files in `docs/archive/` (0 token cost)

---

**Last Updated**: 2026-11-05
**Optimized with**: [Claude Token Optimizer](https://github.com/nadimtuhin/claude-token-optimizer)
