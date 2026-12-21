# 2026-12-22 — Controllo generale: velocità, grafica, sincronizzazione

Richiesta di Nicola (notte del 21–22/12): controllo generale dopo molte modifiche; grafica comprensibile
e concreta, Future che non rallenta OGame, sincronizzazione che «pianta» il telefono. Solo s808 per le prove.

## Rilasci su `fixes` (main congelato)
- 1.32.5 (#408) sincronizzazione a fette, ricevuti per chiave; 1.32.6 (#410) Future disegna prima delle risposte del gioco.
- 1.33.0 (#412, issue #411) perdite sotto la linea nel grafico del diario; scanner Orion: barra del ×litio,
  riga «puoi lanciarla», classe solo imparata, barra del deposito; diario Orion «Per tipo».
- 1.33.1 (#414, issue #413) la sincronizzazione legge solo le chiavi segnate come scritte
  (`future:sync.dirty:<chiave>`, da `markWrites` in main.ts); lettura completa a collegamento, account nuovo,
  una volta al giorno; tempi per fase in Impostazioni › Sincronizza; unione del diario senza copia quadratica.
- 1.33.2 fumetto al tocco (`src/core/tap-tip.ts`) per i `title` di Future sul telefono; codice morto tolto (−7 KB).

## Misure (bench Playwright, CPU ×6, archivio che converte tutto il valore a ogni get/set, 4 MB)
- sincronizzazione senza novità: 0,25 s → 0,05 s, blocco più lungo 0,18 → 0,02 s;
- collegamento: blocco più lungo 0,53 → 0,21 s;
- caricamento pagine (s808, CPU ×4): JS di Future 50–95 ms per pagina, meno degli script del gioco.

## Aperto
- Telefono vero di Nicola non verificato: la riga «Ultima sincronizzazione» ora dice dove va il tempo.
- Eccezione del guard per la sincronizzazione in background: da confermare da Nicola prima di main.
- Riga «puoi lanciarla» ripetuta su ogni scheda: scelta di Nicola (tenerla, o solo quando il litio non basta).
- Tetto del dist: 1,79 MB su 1,8 MB.
