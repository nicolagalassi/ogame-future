# 2026-12-21: sincronizzazione tra dispositivi e scheda «Future» nella posta (1.31.0, su `fixes`)

## Fatto

### Sincronizzazione

Solo con un codice, cifrata sul dispositivo. Decisioni di Nicola: niente account, niente Google, la si dichiara dopo averla costruita.

- **Codice:** 120 bit in base32 Crockford. Da qui, con HKDF, si ricavano l'id della cassetta, la chiave AES-GCM e la chiave HMAC dei nomi.
- **Server:** `sync/` (Worker con un Durable Object SQLite per ogni cassetta), su `future-sync.ovalue.net` e già in produzione. Ha un limite di 30 richieste al minuto per indirizzo e cancella le cassette ferme da un anno.
- **Client:** `src/data/device-sync.ts`. Le regole di unione stanno in `src/engines/sync-plan.ts`.
- **Base per ogni chiave:** `{h, rev, ids?, f?}`.
- **Unione:**
  - le statistiche si uniscono record per record (`engines/merge`);
  - gli oggetti come impostazioni, segni e piani si uniscono campo per campo, a tre vie, fino a tre livelli (`f` contiene l'hash di ogni campo per percorso);
  - gli array e i valori semplici si prendono interi: vince la scelta locale, tranne quando si entra con il codice.
- **Quando sincronizza:** al caricamento della pagina, al massimo ogni 5 minuti (subito se c'è qualcosa in sospeso), oppure con un clic. Dopo una sincronizzazione a mano che riceve dati, la pagina si ricarica.

### Scheda «Future» nella posta

Il codice sta in `src/modules/news`, i testi in `src/data/news.ts`, da aggiornare a ogni versione.

## Provato

- `npm run check` passa.
- Test con tre dispositivi (PC di casa, telefono, PC del lavoro), ognuno con dati propri: alla fine tutti e tre hanno tutto.
- Nel gioco (s808), con un secondo dispositivo simulato in Node contro il server vero:
  - collegamento con il codice;
  - ricezione al caricamento della pagina e con il clic;
  - due campi diversi della stessa impostazione, cambiati sui due dispositivi, restano tutti e due;
  - cancellazione dal server.
- Il limite per indirizzo scatta: 7 richieste su 90 rifiutate con 429.

## Resta

- Va dichiarata nella richiesta di toleration prima di arrivare su main. La bozza e l'elenco dei testi da cambiare sono in `docs/PUBLISHING.md`, sezione «Sincronizzazione tra dispositivi».
- L'estensione (Chrome/Firefox) non è stata provata con la sincronizzazione: solo lo userscript nel browser di sviluppo.
- Manca una prova vera tra telefono e PC con due browser.
- Gli array (promemoria, bersagli in galassia) si prendono interi: se li si cambia su due dispositivi tra una sincronizzazione e l'altra, resta una sola versione.
