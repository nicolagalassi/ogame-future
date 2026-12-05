# OStats: attività, detriti, bacheca bersagli e note (1.8.0)

- Pianeti: `parseOsyncPlanets` legge `activity_min`, `moon_activity_min` (`activityOf`) e `debris` (numero o
  mappa). `mergePtrePlanets` sostituisce attività, detriti e ora se la lettura OStats è più recente.
  `activityCell` mostra l'attività OStats (la regola dell'ora resta).
- Bandierina `ostats` (`FLAGS`, colore, icona a barre), offerta solo se collegato. Lista OStats nel pannello con
  «Scarica da OStats»: `osyncTargets` (GET ingest/target-notes, `user-sync`) e `mergeOsyncTargets` (nuovi con
  bandierina OStats; nota del team solo se quella locale è vuota; quelle diverse sono contate).
- Niente invio delle note per ora (forma della risposta ignota, POST senza team e `notes_md` vuoto cancella).
- `resetSideCache` svuota anche `sheetData`.
- Test: ostats-sync, ostats-sheet.
