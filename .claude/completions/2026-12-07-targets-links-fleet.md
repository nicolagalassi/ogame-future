# 2026-12-07 — Bersagli: Farm e Commercio tolti, scheda Link utili, badge punti flotta (1.14.0)

Richiesta di Nicola: badge con i punti flotta (senza difese) sui giocatori dei Bersagli; togliere le tipologie «casa» (Farm/Frigo) e Commercio; al loro posto una pagina di link utili (ProxyForGame, OGame Utilities, OValue, Tools tollerati del forum Origin, guide sviluppo FdV). Link e versione 1.14.0 confermati da lui.

## Cosa è cambiato
- `engines/marks.ts`: `FLAGS` senza `farm` e `trade`.
  - `asFlag` porta le tipologie tolte su `target` e quelle sconosciute su `watch`.
  - `loadMarks` le converte mentre legge, anche `lastFlag`: dati salvati, dispositivi con versioni vecchie e import OGLight restano leggibili.
  - Import OGLight: i pin fridge, trade e money diventano target.
  - Tolti anche i colori (`FLAG_COLORS`), le icone (`MARK_PATHS`) e i testi `mark.flag.farm` e `mark.flag.trade`.
- `marks/side.ts`:
  - la scheda salvata di una tipologia tolta apre su Bersaglio;
  - nuova scheda `links` con icona catena, renderizzata da `marks/links.ts`.
- `marks/links.ts`, link semplici in nuova scheda, nessuna immagine caricata:
  - Calcolatori: ProxyForGame, OGame Utilities, OValue.
  - Regole: Tolerated Tools.
  - Forme di vita: post FAQ con la guida (postID=401) e le quattro immagini `i.rivnull.de/{rocktal,mecha,human,kaelesh}-v2.png`.
- `data/universe-ranks.ts`: `universeRanks(deps, type)` legge le classifiche di tutto l'universo per tipo: 0, 1, 2, 3 e 8 (forme di vita).
  - Chiave `universe.ranks` per la generale; `universe.ranks.<tipo>` per le altre.
  - Ogni file si chiede al massimo una volta all'ora per pagina, anche se la lettura fallisce.
  - Una lista FdV vuota è una risposta valida, non un errore.
- `engines/military.ts`: `fleetOf(tabelle, id)` dà la stessa stima della scheda giocatore (`splitMilitary`). Restituisce null finché manca una tabella, così le difese non vengono contate come flotta.
- Badge nella lista: icona flotta e punti, con i punti esatti nel tooltip.
- Testi in quattro lingue.

## Verifiche
- Indirizzi verificati via web: ognuno risponde 200; le immagini sono PNG; `humans-v2.png` dà 404, il nome giusto è `human-v2.png`.
- Tipo 8 di `highscore.xml` controllato su s808-en: con la formula vengono difese non negative.
- Test nuovi: conversione delle tipologie tolte, `fleetOf` (tabella FdV mancante, giocatore assente).
- Le asserzioni cambiate passano dal floor-guard con `Behavior-Changed` nel commit.
- `npm run check` verde (611 test).
- Chrome dev chiuso: la barra è stata montata in una pagina di prova con dati finti e fotografata in Chrome headless, a 1400 e 390px, lista e scheda Link.
