# 1.61.1 — Simula ondate: finestra ridisegnata, senza salti (issue #570)

- Ogni riquadro e riga nasce una volta e si riempie sul posto; i risultati vecchi restano attenuati e non preparano la flotta. Una riga a confronto mostra subito il suo esito, senza ricalcolo.
- `core/window.ts` (tutte le finestre): si chiude da fuori solo se la pressione parte da fuori, e non nei primi 350 ms.
- Badge Alpha, nota dietro la «i» (sistemi vuoti, ipotesi, livelli e bonus letti), avviso se mancano ricerche o LF.
- Le navi perse mancano nelle ondate dopo: confermato da Nicola il 2026-12-29, test dedicato. Resta da verificare la riparazione degli scafi.
- Unico movimento rimasto: la fermata «arrivo» prende il suo posto nella rotta dopo Simula.
- Misure: 2.000 storie casuali nei test; Chrome vero, PC, telefono simulato e processore 6 volte più lento.
