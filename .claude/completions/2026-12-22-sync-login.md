# Sincronizza: niente blocco al login (1.35.12, issue #439)

- Misura di Nicola: 13,8 s, rete 0,2; impronte 5,2 s, unione 7,7 s; all'apertura 43 dati in 8,2 s.
- `applyInbox` (apertura) ora scrive soltanto: l'unione la fa la sincronizzazione in background (`Ready`, tenuto come testo). Budget 150 ms.
- Una chiave scritta dopo la preparazione: riunita subito se piccola, altrimenti `since` torna indietro e il server la rimanda.
- I segni «da inviare» restano (`READ`) finché il server non ha il valore. Lettura completa giornaliera a fette (`fullFrom`).
- `ownCopy`: copia propria e impronta a pezzi; stessa impronta di `hashOf`, le basi salvate restano valide.
- Banco (dati veri di backup, CPU 6×, archivio con accessi lenti): apertura 3,8 s -> 0,27 s; pagine per ricevere tutto 14 -> 2; blocco più lungo della sincronizzazione 2,4 s -> 0,3 s.
- Ipotesi non provata: gli oggetti del gestore di script sono lenti da percorrere. Da confermare con la riga dei tempi sul dispositivo di Nicola.
