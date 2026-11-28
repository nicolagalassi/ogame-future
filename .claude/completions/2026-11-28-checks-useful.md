# 2026-11-28 — «Da controllare» utile su un account avanzato (v0.3.189)

- Nuovo avviso «Pronti da costruire» (bordo verde, primo): per ogni corpo le prime voci del piano che le risorse libere pagano già (meno quelle tenute per i livelli in coda nel gioco). `readyItems` in `engines/planner.ts`.
- «Senza costruzioni» diventa «fermi con qualcosa da fare»: solo pianeti fermi con voci nel piano o con un investimento della scheda accanto (primi 5); dice cosa. Esclusi quelli già in «Pronti».
- Nuovo «Risorse da raccogliere»: corpi con più di 3 giorni di produzione ferma (lune e miniere ferme: media dei pianeti), esclusi i depositi pieni già segnalati; in MSU, dal più grande.
- «Dati vecchi» in fondo e discreto (livello `quiet`).
- `planLines` / `planLineText` condivise tra menu pianeti e cruscotto; investimenti calcolati una volta per il riepilogo.
- Verifica: test (374), pagina di prova. Dimensione dist 1244247 / 1250000.
