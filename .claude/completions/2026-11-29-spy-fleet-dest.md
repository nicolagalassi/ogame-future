# 2026-11-29 — Tabella spiate, minaccia in rosso, flotta: destinazione dal menu, missione di default, mix cargo

PR #178 (0.3.195)
- Tabella spiate: nome intero; chip di stato su una riga che nasconde quelli che non ci stanno (ordinati: v, b, admin, n, s prima; ally e o spariscono per primi), elencati nel tooltip del nome.
- Attacchi propri in volo: `raidsByPlace` in `src/data/events.ts` (missioni 1/2/9, andata contata una volta col ritorno). Spada piena + numero flotte; contornata in rientro; bordo rosso sulla riga. Ridisegno quando arriva la lista eventi (`refreshInbox` in main.ts).
- Menu pianeti: solo rosso, niente simbolo; orario in una riga nascosta per lettori di schermo.

PR fleet (0.3.196)
- Tessere CL/CP/Path/Rici accendibili in ordine (`sendShips`, per pagina): `cargoMix` in engines/fleet.ts; `prepareSend` accetta una lista; le navi scelte a mano restano tra un clic e l'altro (`handPicked`).
- Missione di default (`defaultMission`, 3 come OGLight; 4 o 0 nelle impostazioni flotta): navi scelte a mano → luna del pianeta (pianeta dalla luna). Mai con bersaglio nell'URL, Ripeti o azione di Future attiva.
- Menu pianeti come destinazione con navi scelte o T/S acceso (scelta di Nicola: «solo con navi scelte»); Ctrl/Cmd/Maiusc/Alt aprono il pianeta. Pagina 2: `#slbox` del gioco + change. Area grigia, regola 12 in docs/OGLIGHT-RULES.md.
- `aimSend` chiama `fd.refresh()` (solo DOM) per aggiornare la barra di stato del gioco.

- Dopo la revisione: menu armato solo con T/S acceso o navi scelte a mano su pagina senza bersaglio e senza azione di Future attiva; la tabella spiate si ridisegna da sola (`refreshSpyTable`), non tutta la posta (che può parlare con PTRE); corsa in `fetchEvents`: se la tabella del gioco è già sulla pagina vince lei (prima una lettura di rete vecchia cancellava l'attacco in volo appena letto); singolare «un tuo attacco».

Verifica: npm run check; in gioco su s808: missione di default verso la luna, clic su Taldain, tessera CP, pagina 2 con la luna di Komashi, spada accesa su Demitheos [6:429:7] con un attacco vero in volo. Non verificato in gioco: mix con più tipi (su quel pianeta c'erano solo CP). Da capire: perché la lettura di rete della lista eventi al caricamento restituiva 0 righe con un attacco in volo (ora coperta dalla tabella della pagina).
