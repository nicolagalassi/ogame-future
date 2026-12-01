# 2026-11-29 — Diario: scheda Totale

- `dayTotals` (engines/expeditions.ts): per giorno netto MSU di spedizioni, raid e Orion (eventi valutati con `balance(orionTotals([ev]))`), artefatti contati a parte (non in MSU, mai nel totale), più la somma.
- Journal: scheda «Totale» in fondo alle schede tipo; netto del periodo grande, parti (Spedizioni, Raid e Orion se presenti, Artefatti), tabella giorno per giorno con riga Totale.
- Verifica: test; pagina di prova locale (browser dev sulla lobby, non provato con dati veri di Orion).

## 0.3.201 — totale per risorsa
- `DayTotal.res`: netto per metallo, cristallo, deuterio (spedizioni `netRes`, raid bottino − navi perse, Orion `balanceRes`: premi + navi ricevute − perse − carburante). In MSU torna il totale.
- Vista: chiavi M/C/D sotto il netto; colonne Metallo, Cristallo, Deuterio prima di «Totale MSU», anche nella riga Totale.
