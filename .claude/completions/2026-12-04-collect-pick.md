# Accentra: destinazione dalla lista pianeti (1.2.0, 2026-12-04)

- Richiesta di Nicola: al posto di «Una volta sola verso» nel menu Accentra, dopo C o V scegliere un corpo cliccandolo nella lista pianeti, come già succede con Trasporto.
- `src/modules/fleet/index.ts`: `collectMenu` senza scelta trasporto/schieramento e griglia dei corpi, con una riga che spiega il clic; `collectActive` + `pickArmed` armano la lista anche con Accentra preparato in pagina 1; `pickDestination` richiama `rerun(mode, id)` (il giro tiene la nuova destinazione, la luna principale nelle impostazioni resta); `begin` aggiorna subito il mirino.
- i18n: `fleet.collectOnce` → `fleet.collectPick`; `fleet.err.noDefault` non cita più il menu.
- Provato in gioco (s808-en): C → Ashyn, clic sulla luna di Nalthis → trasporto verso 3:259:7 luna, cornice tratteggiata. Menu su PC e telefono.
- Senza luna principale C/V non preparano nulla, quindi non c'è più un modo di Accentra verso un corpo senza averla impostata.
