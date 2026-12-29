# 1.61.0 — Simula ondate: navi da battaglia, tempi, «Prepara la flotta» (issue #568)

- Solo 9 navi da battaglia (`BATTLE_SHIPS`); quelle escluse in `orion.simSkip`, scelte in Impostazioni › Posta e spionaggio, sincronizzate con 'inbox'.
- `readBattles`: numero e tempo di ogni ondata dalla carta, solo quelle di combattimento. I `data-seconds` restano fermi al caricamento: salvati come ora assoluta.
- Motore: volo, sosta e deuterio per ogni flotta; le ondate che arrivano prima sono «saltate»; la ricerca preferisce chi ne salta meno.
- «Prepara la flotta»: link del pulsante «Send fleet» del gioco più `cp` e `am…`. `futwaves=1` fa correggere la sosta proposta (`fixAnomalyHold`): il gioco sbaglia se il fuso del browser è diverso dal server.
- Provato su Singularity: pagina 2 con missione 14, bersaglio e sosta giusti, senza inviare. Non provato: invio vero, telefono vero, una carta non di combattimento dal vivo (solo test).
