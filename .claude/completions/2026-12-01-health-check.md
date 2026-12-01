# 2026-12-01 — Controllo generale (0.3.212)

## Fatto
- Analisi delle modifiche 0.3.197→0.3.207 (merge backup, ACS, salta, piano copia, diario Totale, Orion) con due revisioni parallele + lettura diretta di `engines/merge.ts`, `fleet/acs.ts`.
- Tolte 70 chiavi i18n mai usate (×4 lingue): residui delle vecchie viste Plancia/Piano/Diario. Bundle −12 KB: su main 0.3.212 1 277 975 / 1 300 000 byte (margine 22 KB).
- Piano: la riga «copia» lasciata aperta non ricompare alla riapertura della finestra (`copyFrom` azzerato in `openPlanner`), con test.
- Documenti di avvio allineati: QUICK_START e HANDOFF non indicano più `feat/messages`; ARCHITECTURE_MAP con i 12 moduli mancanti.
- Cartelle di strumenti locali (.gemini, .serena, graphify-out, mock impeccable, txt Orion) in `.git/info/exclude`.
- Grafo graphify: aggiornato dal hook post-commit (solo codice, AST); documenti non riestratti.

## Verificato e non è un difetto
- Totale del diario senza le scoperte: il tipo 61 porta solo artefatti/XP, mai risorse.
- Unione backup: idempotente; `mine` vince su moltiplicatori/ignorate per scelta.

## Aperto (decisioni / raccomandazioni)
- Tetto dimensione: da oggi blocca (warnUntil 2026-12-01). Pesano i18n (~300 KB, 4 lingue), fleet/index.ts (83 KB), font (60 KB).
- `bootstrap()` monta i moduli in fila senza isolamento: un'eccezione ferma i successivi. Proposta: `safely(name, fn)`.
- Osservatore Orion in main.ts montato solo se `#technologies` manca al caricamento: da verificare in gioco.
- `fleet/index.ts` 2344 righe: candidato a dividersi.
