# Posta: rapporti come schede di Future (0.3.239)

- Richiesta di Nicola: rifare l'aspetto dei messaggi (spedizioni, combattimenti con il convertitore che mancava, un tasto API che copia), più nello stile del tool.
- Risposte di Nicola: scheda Future con il testo del gioco piegato; il tasto API copia la chiave; ambito spedizioni, combattimenti, trasporti e riciclo.
- Il convertitore c'era già nella lista, mancava nel dettaglio aperto: ora c'è anche lì (`decorateDetails`).
- Il tetto del bundle è quasi pieno: il CSS nuovo sostituisce il vecchio blocco «B» invece di aggiungersi.
- Test: `tests/messages-card.test.ts`; `tests/messages.test.ts` è cambiato per il tasto «Rapporto del gioco», che prende il posto del clic sulla riga.
