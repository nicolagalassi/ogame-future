# Galassia a OStats (1.45.0, 2026-12-25)

Decisione di Nicola: nessun interruttore, parte a ogni sistema aperto. `POST ingest/galaxy-scan` (`osyncSendGalaxy` in `data/ostats-sync.ts`, chiamata da `modules/galaxy`).

- Il primo sistema parte subito; quelli aperti mentre una richiesta è in volo vanno insieme nella successiva. Nessun timer.
- 0, 408, 429, 5xx: si riprova con il prossimo sistema aperto (99 al massimo, solo in memoria). Altri 4xx: scartati. 401: token dimenticato.
- Mai i pianeti del giocatore né gli amministratori. Posizioni vuote: `player_id: 0`.
- Consenso: `ostatsSync.galaxyOk`, scritto dal collegamento. Chi era collegato prima aveva letto «né galassia»: conferma una volta in Impostazioni › Team (AGENTS.md §1.9).
- Area grigia: da dichiarare ai ToolDev prima di main (`docs/PUBLISHING.md`, riga 9 aggiornata).

Provato sulla galassia registrata con OStats finto. Da provare con l'account vero: risposta di OStats, limite di richieste, tempo di comparsa sul sito.
