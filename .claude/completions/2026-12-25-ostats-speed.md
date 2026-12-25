# OStats: l'invio parte al clic (1.44.2, 2026-12-25)

Issue #514. Il tasto di invio della tabella spionaggio ridisegnava tutta la tabella prima della richiesta e dopo la risposta. Ora `paint` cambia solo il tasto; lo stato dell'invio non è più nella firma della tabella, il numero di inviati è in `data-sent`.

Misure (Chrome, 200 ms di rete finta, CPU 6 volte più lenta, 200 rapporti): partenza 338 → 1 ms, fine 1.248 → 238 ms.

«Orari»: team chiesti insieme; dopo un errore un clic riprova. Ricezione dei pianeti: 158 ms a CPU 6x con 42.000 posizioni, non toccata.
Non provato con un account OStats vero.
