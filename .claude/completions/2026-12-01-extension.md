# Estensione Chrome/Firefox (0.3.216)

Richiesta di Nicola: preparare Future come estensione per Chrome e Firefox (punto 1: solo codice, niente store).

- `src/extension/`: `channel.ts` (eventi DOM con testo JSON tra pagina e ponte), `store.ts` (ExtensionStore:
  tutto in memoria all'avvio, letture sincrone e copie a ogni lettura come GM_getValue, scritture al ponte,
  aggiornamenti da altre schede), `bridge.ts` + `bridge-main.ts` (chrome.storage.local, onChanged senza l'eco delle
  proprie scritture), icone da `icon.svg`.
- `src/main.ts`: `openStorage()` sceglie GM o estensione e dà la versione; un solo Future per pagina
  (`data-future` su `<html>`).
- `scripts/build-extension.mjs` + `npm run build:extension` → `dist/extension/` (ignorata da git): manifest MV3,
  `world: "MAIN"`, Chrome ≥ 111, Firefox ≥ 140 / Android ≥ 142, `unlimitedStorage`, gecko id.
- `tests/extension.test.ts`: 6 test (avvio nei due ordini, copia, scritture, altre schede, nessun ponte, messaggi estranei).
- `web-ext lint`: 0 errori, 39 avvisi innerHTML.
- Documenti: PUBLISHING.md (sezione estensione, bozza richiesta), README, ARCHITECTURE_MAP, QUICK_START.

Aperto: mai caricata in un browser; PTRE in `data_collection_permissions` da decidere prima di AMO; store solo
dopo la toleration (§5).
