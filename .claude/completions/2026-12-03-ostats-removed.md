# OStats API removed, PTRE only (0.3.223)

- Nicola chose the community's midnight and PTRE alone: OStats' API (key, Settings tab, `src/data/ostats.ts`, guard permission, i18n) is gone. The plain links to ostats.eu (footer, player sheet) stay.
- Checked on 2026-12-03 over 24 communities: PTRE's `api_get_ranks.php` reads at the community's local midnight (table in `docs/API-NOTES.md`); br is one hour after Brasília's midnight.
- A key left in storage by 0.3.222 (`ostats.key`) stays in backup `SECRETS` and is never read.
- Floor guard: `tests/ostats.test.ts` kept as a regression file (guard refuses OStats, leftovers unused) and the replaced assertions in guard/settings tests are named by `Behavior-Changed` trailers.
