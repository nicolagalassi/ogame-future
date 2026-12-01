# Bersagli in galassia: M e letture PTRE (0.3.211)

- M (`nextInSide`): scorre solo i pianeti del giocatore (non la lista «Non più suoi») e va al primo sistema
  dopo quello sullo schermo in ordine di coordinate (`nextCoords`, engines/positions). Prima la riga «non più
  suo» del sistema mostrato era l'ultima attiva e M ripartiva dal primo pianeta.
- `mergePtrePlanets`: stesso proprietario → solo la luna vista dopo da PTRE, attività e ora restano quelle della
  galassia (prima diventavano [null, null] = «60» e l'ora del compagno); altro proprietario o posizione vista vuota →
  PTRE solo se più recente di almeno 10 minuti; letture datate nel futuro scartate; voci da PTRE marcate `ptre`
  (attività «?», «· PTRE» nel titolo dell'età).
