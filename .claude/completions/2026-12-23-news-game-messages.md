# Scheda «Future»: novità come messaggi del gioco (1.35.16)

- Ultime 10 versioni soltanto, anche nel file (`NEWS_MAX`, test): a ogni versione nuova si toglie la più vecchia.
- Ogni versione usa le classi del gioco `msg`, `msgHead`, `msgTitle`, `msgDate`. MAI `messagesHolder` (il gioco lo svuota), `msg_new` (lo conta) né `data-msg-id` (Future e il gioco lo leggono come messaggio).
- Di Future: bollino con icona per tipo, angoli morbidi, puntino turchese su quelle da leggere (dopo `news.seen`).
- Misura: `node scripts/bench.mjs news <dir>`.
