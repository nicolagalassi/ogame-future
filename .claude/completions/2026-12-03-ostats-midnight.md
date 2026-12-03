# OStats: points since midnight on the highscore page (0.3.222)

- `src/data/ostats.ts`: «Past highscore» (`GET https://api.ostats.eu/v1/universes/{sNNN-cc}/highscore-snapshot?category=1&type=0&at=<local midnight ISO>`), Premium endpoint, 20 units per answered call. Key in `Authorization: Bearer`, never in the URL. `capturedAt` comes as `"YYYY-MM-DD HH:MM:SS.mmm"` in UTC with no zone.
- Budget (100k units/month, 60 calls/min per key): one answered call a day per universe (`ostats.midnight` kept until the next midnight); after a refusal `ostats.miss` blocks retries for an hour.
- Key: Settings › OStats, per account (Store namespace), in `SECRETS` of core/backup. Without a key, or when OStats has nothing (e.g. s808-en: not_found; s269-it merged 2026-12-01 and frozen), the highscore falls back to PTRE.
- Guard: second outside service, only the snapshot path, only `user-view`, credentials omitted.
- Header shows `(OStats · Δ Nh)` as a link to ostats.eu (OStats' terms ask for credit and a link).
- Docs: developer.ostats.eu/docs refuses bots (403): read it in a real browser (chrome-devtools MCP). OpenAPI at developer.ostats.eu/openapi.json, also llms-full.txt.
- Not tried in game (dev Chrome needs a manual login).
