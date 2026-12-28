# Sincronizza: scelta delle voci per dispositivo (1.54.0, 2026-12-28)

- `engines/sync-plan.ts`: dieci voci (`PARTS`), chiavi assegnate in `PART_OF`. Una chiave senza voce viaggia sempre; un test elenca quelle ammesse.
- La scelta sta in `future:sync.off`: solo di questo dispositivo, mai sincronizzata, mai nel backup.
- `device-sync.ts`: una voce spenta non si legge, non si manda, non si scrive. `state.parts` ricorda quelle seguite: una riaccesa fa rileggere tutto da capo, e per le impostazioni vincono quelle già condivise. Le statistiche tengono la loro base, così le cancellazioni fatte altrove nel frattempo valgono.
- `noteErased` non annota nulla per una voce spenta: svuotare il diario qui non tocca gli altri dispositivi.
- Prove: casi mirati in `device-sync.test.ts`, storie casuali con voci spente e riaccese in `sync-sim.test.ts`.
