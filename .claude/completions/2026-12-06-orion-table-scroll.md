# 2026-12-06 — Diario, tabella anomalie Orion: barra orizzontale introvabile (1.13.4)

Segnalazione di Nicola: sulla tabella «Anomalie apparse» del diario non si trova mai la barra per scorrere in orizzontale.

## Causa
- 17 colonne in un riquadro di 804px: la tabella ne chiedeva 1121.
- La barra c'era ma era sottile (`scrollbar-width: thin`, 10px) e con cursore `--line-strong` su `--raised`, contrasto circa 1,7:1: praticamente invisibile.

## Cosa è cambiato
- `messages/orion-view.ts`: una colonna che nessuna anomalia mostrata valorizza (litio, ricompense, navi…) non viene disegnata. Coi dati di prova su PC la tabella passa da 1121px a 804px e non serve più scorrere.
- `core/sheet.ts`: `.scroll` e `.table-wrap` (le tabelle larghe di diario e Dashboard) hanno la barra a misura piena (15px) e il cursore `--muted`, cioè grigio chiaro. `.backdrop` (lo scorrimento verticale della finestra) resta sottile.

## Verifiche
- Misure via CDP:
  - su PC il riquadro è largo quanto la tabella (804/804);
  - a 390px la tabella si estende 294→758px, la barra è alta 15px, colore `rgb(154,163,174)` su `rgb(21,28,38)`.
- Screenshot non riusciti: la cattura di Chrome dev si bloccava anche dopo `bringToFront`. La verifica è fatta solo con le misure.
- `npm run check` verde.

## Limite
Nei browser con barre sovrapposte (Firefox su Linux con le barre GTK, telefoni) la barra appare solo mentre si scorre. Lì aiuta il taglio delle colonne vuote, e si scorre con il trascinamento o con Maiusc + rotella.

## Seguito (1.13.5)
Nicola: nel suo caso non bastava; propone il nome nel tooltip, il tipo come badge abbreviato e lo stato più compatto.
- Colonna Nome tolta: il nome è il tooltip della riga (la ricerca lo trova ancora). Chiave `orion.col.name` tolta dalle quattro lingue.
- Modalità e Tipo in una sola cella con due badge, «PvP» e il tipo abbreviato («Battaglia» → «Bat»). Il tipo intero è nel tooltip del badge. `kindShort` prende la prima parola e la taglia a tre lettere quando supera le quattro.
- Stato come icona: orologio per in corso, spunta per riscattata, trattino per scaduta (non una ×, che a fine riga cancella). La parola è nel tooltip e nell'`aria-label`.
- Stelle «4★» invece di «★★★★».
- Titoli delle colonne a capo sugli spazi.
- Margini laterali delle celle da 6 a 4px.
- Misura del caso peggiore, con tutte le colonne valorizzate (simulato nel DOM): prima 1121px, poi 859px, ora 804px su 804. Su PC entra senza scorrere.
- Screenshot del Chrome dev ancora bloccati. Ho controllato a occhio una copia del riquadro, aperta in Chrome headless a 900 e 390px.
