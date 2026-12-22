# Scanner di Orion: anomalie in corso sotto il litio (1.35.9)

Richiesta di Nicola: le righe con gli interruttori erano «staccate dal resto», in fondo dopo la classifica.

- `src/modules/orion/index.ts`: `.fut-or-rows` ora viene dopo `.fut-or-kline` e prima di `.fut-or-board`; riquadri a due per riga (uno su schermi stretti), con la struttura delle righe della classifica.
- Tutto il riquadro è l'interruttore (`role="switch"`, etichetta con nome e coordinate).
- La somma «da tenere per N anomalie» chiude la riga delle cifre, con il colore della parte occupata nel serbatoio.
- Una finita da pagare è in arancione; una esclusa ha bordo, cifra barrata e la parola «esclusa».

Revisione (impeccable, unslop, Emil):

| Before | After | Why |
| --- | --- | --- |
| Righe in fondo, dopo la classifica | Sotto le cifre del litio | Spiegano il litio libero: vicino a ciò che spiegano |
| Quattro righe a tutta larghezza, vuote al centro | Due per riga | Meno altezza e meno vuoto |
| Si tocca solo la levetta | Si tocca tutto il riquadro | Bersaglio più grande, con hover e pressione come la classifica |
| Cifre in Verdana grassetto | Carattere delle cifre della classifica | Un solo linguaggio nel pannello |

Provato con dati finti su PC e telefono (it, fr, de; 3, 4 e 5 anomalie; una esclusa, una finita). Non visto con lo scanner vero.
