# Dashboard: Investimenti e Rottamatore rifatti (0.3.232)

## Investimenti
- Testa: titolo + pulsante «Opzioni»; sotto una frase: ordine per rientro ai tassi X : Y : Z, e «Esclusi: …» in giallo caldo se qualche tipo è spento.
- Opzioni (chiuse di default, stato tenuto finché la finestra vive): tassi con il gettone di ogni risorsa; «Cosa proporre» come caselle di spunta (`.kinds .kind[aria-pressed]`).
- Dati mancanti (`.needs`): bordo superiore blu (da guardare, non arancio), al massimo 8 pianeti per voce poi «+N».
- Lista: una sola tabella (`.inv-list`, righe `.inv-row` su griglia): #, investimento (immagine, nome, livelli), dove (chip pianeta, 6 poi «+N» che espande sul posto), metallo/cristallo/deuterio in colonne colorate (gettoni nell'intestazione), rientro. Telefono (≤640px): ogni riga su tre righe, gettoni di nuovo accanto alle cifre.
- Riepilogo invariato: `groupLine` usa gli stessi helper (`groupTotal`, `paybackEl`, `planetChips`, `costTokens`).

## Rottamatore
- Causa del menu pianeti tagliato: `.panel` ha overflow hidden; con poche navi la finestra era alta ~320px e `scrollIntoView` scorreva la finestra stessa. Ora `.scrap-card { min-height: 480px }` (bmenu condiviso non toccato).
- Controlli in tre gruppi con etichetta (Da dove, Resa, Unità), alti 32px; tabella 14–15px, righe da ~34px, immagini 28px; campo quantità riportato al massimo all'uscita.
- Totale: un riquadro per risorsa con la nota del deposito: «Nel deposito: X su Y» oppure in arancio «Serve deposito liv. N (ora M)». Calcolo `storageAfter` in `engines/resources.ts` (scorta stimata ora + resa contro la capacità; il rapporto capacità del gioco/formula si applica al livello cercato; fino al liv. 60). Assunzione: conta la capacità del deposito del corpo scelto.
- Telefono: niente colonne M/C/D per unità (le somme stanno nei riquadri), campi a 16px (niente zoom iOS).

## Prova
- Anteprima locale (26 pianeti, flotta piena e ridotta) a 1280×900 e 390×844 touch: Investimenti (chiuso, opzioni aperte), Riepilogo, Rottamatore (pieno, poche navi, menu aperto). Nessuno scorrimento orizzontale sul telefono.
- Non provato in gioco (browser di sviluppo spento).

## Seguito (0.3.233)
- La lista Investimenti si ripiega su tre righe sotto i 900px di finestra (a 844px, telefono orizzontale, «Dove» restava largo 85px e la lista sbordava); colonna Rientro a 120px (gli intervalli come «94,7–96,8 g» sbordavano a 1000px).
- Rottamatore: scheda vuota senza altezza minima quando non ci sono unità; tooltip del deposito tolto quando la resa torna a starci.
- Lista Investimenti: niente ruoli di tabella a metà; intestazione nascosta ai lettori di schermo, ogni cifra ha l'etichetta della sua risorsa.
- Verificato anche: navi e difese affiancate a 1280 senza scorrimento; la guida «?» punta solo alle schede.
