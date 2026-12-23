# Pagine più leggere (1.35.13)

Banco: `scripts/bench.mjs` (pagine vere registrate, riprodotte offline; diario da 4500 voci; telefono = CPU 4x più lenta).
Somma delle 13 pagine, lavoro di Future: PC 649 -> 278 ms, telefono 3345 -> 1101 ms. Blocco più lungo: PC 78 -> 18, telefono 270 -> 40.
Ultimo elemento disegnato: mai più tardi, su nessuna pagina. Il 10x non è raggiunto (1,6–3,8x).

- Diario: il riquadro legge `exp.recent` (ultimi giorni) invece dell'archivio intero; controllo con l'archivio una volta per scheda, a pagina tranquilla (`data/recent-journal.ts`). Chiave solo del dispositivo: né sync né backup.
- Menu pianeti e riquadro: ridisegnati solo se cambia qualcosa (firma dei dati).
- Un solo osservatore del body (`core/page-watch.ts`), che ignora i testi e l'orologio del gioco.
- Misure del layout con ResizeObserver invece di letture forzate (`core/when.ts`).
- `pacer`: pausa tra le parti dell'avvio solo dopo 20 ms di lavoro. Provato sempre-pausa: su PC il gioco passava davanti e la galassia finiva dopo. Provato mai-pausa: sul telefono blocchi fino a 77 ms.
- Classifica: XML letto come testo, segni letti una volta, icone clonate.

Resta (telefono): primo disegno del menu 22–28 ms, coda di produzione ~13, valutazione dello script ~6, posta ~37, pagina flotta ~11 per il cibo.
Non misurata: pagina Movimenti (nessuna flotta in volo sul server di prova).
Grafica: 376 viste (4 temi, PC e telefono) confrontate con la 1.35.12; differenze solo in testi animati del gioco, pallino delle novità, numero di versione.
