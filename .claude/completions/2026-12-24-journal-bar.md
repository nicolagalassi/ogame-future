# Diario breve a barra (1.40.0, 2026-12-24)

- `dock/index.ts`: titolo «Oggi», totale con MSU, una barra in proporzione e al massimo tre cifre con il nome. Tre forme (`DockShow`): fonti, risorse, ieri.
- `dock.journal` ora è `{show, sources}`; `dockJournal()` legge anche le scelte vecchie (`view`, `res`) e le porta alla forma più vicina.
- Con una fonte sola «Da dove arriva» lascia il posto alle risorse (`shownPart`).
- Impostazioni: anteprime vere (`journalPreview`, CSS condiviso `DOCK_CSS`), con un esempio se oggi è vuoto. La finestra ha `.card` e `.head` suoi: nel CSS del Diario padding, margini e altezza vanno sempre scritti.
