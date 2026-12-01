# 2026-12-01 — Preparativi di pubblicazione (0.3.214)

- Tetto di `dist` da 1 300 000 a 1 400 000 byte: commit a parte con `Constraints-Approved: Nicola` (floor-guard lo riconosce).
- Nome pubblico «Future for OGame» (scelto da Nicola tra Future for OGame / OGame Future / OGame Futura). `@name Future` e `@namespace` invariati: identità in Tampermonkey, cambiarli può staccare aggiornamenti e dati.
- Intestazione: descrizione predefinita in inglese (`package.json`), `@description:it/fr/de`, `@supportURL` (issue GitHub).
- README pubblico in inglese: funzioni, regole, tabella dei dati che escono (API pubblica, ranking PTRE, PTRE con chiave, link a simulatori/ostats), installazione, crediti.
- `docs/PUBLISHING.md`: passi, 8 aree grigie da far approvare, autoverifica §7, bozza della richiesta di toleration.

## Aperto
- §6: API pubbliche chiamate direttamente sul server dell'universo, la checklist dice «via proxy». Domanda a un ToolDev prima di pubblicare (non inventare l'URL del proxy).
- Prova in gioco completa (browser dev non aperto).
