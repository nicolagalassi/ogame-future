# Project Orion — dati e formule

Raccolta di quello che si sa su Project Orion (anomalie, litio, Scanner IA), con la fonte e lo stato di
verifica. Fonti: il Discord internazionale di OGame (canale Orion, novembre 2026, nomi dei giocatori
omessi), una guida della community, un foglio Google della community, un messaggio dello sviluppatore
e le anomalie vere viste su s808-en (Singularity, velocità economica 8, classe Generale).

Legenda: **verificato** = ricontrollato su dati del gioco; **community** = dichiarato da altri, non
ricontrollato; **ufficiale** = detto da Gameforge.

## Ricompensa e costo di un'anomalia — verificato su s808

```
MSU ricompense = base × m × livello × stelle × ondate × (1 + (ondate − 1) / 51) × modalità × j/ondate
costo in litio = c × livello × stelle × ondate
```

- `m`: moltiplicatore del tipo di missione (nome), fisso nel codice del gioco. Su s808: Risorsa, Consegna e
  Incontro alieno medio = 13; Incontro alieno piccolo = 12. Il resto della lista circola solo come
  grafico su Discord: Future la impara dalle schede (`orion.mult`, vedi sotto).
- `modalità`: Generale 1,5 in PvE e 4 in PvP (con la tecnologia T18 Mecha del Generale 1,75 e 5); le altre
  classi 1 in PvE e 2 in PvP (**community**).
- `j/ondate`: quota delle ondate pagate quando il litio non basta per tutte. Paghi e ricevi in proporzione.
- Su s808: `base` ≈ 95,09, `c` = 310,77 (dipendono dall'universo, ma `base / c = 0,306` è quello della guida).

Conseguenza: **MSU per litio = 0,306 × m × bonus ondate × modalità**, uguale a ogni livello e a ogni numero
di stelle. Il livello decide quanto è grande l'anomalia, non quanto rende per litio. Un minimo o un massimo
per livello non esiste.

Verifica (s808, Generale, 14/11/2026):

| Anomalia | Liv. | Ondate | Stelle | Modo | MSU ÷ (L·★·W·bonus·4) | Costo ÷ (L·★·W) |
|---|---|---|---|---|---|---|
| Risorsa: Cristallo | 287 | 6 | 4 | PvP | 1236,2 | 310,77 |
| Incontro alieno medio | 390 | 2 | 2 | PvP | 1236,2 | 310,77 |
| Incontro alieno medio | 342 | 1 | 1 | PvP | 1236,2 | 310,77 |
| Incontro alieno piccolo (+32 navi) | 277 | 3 | 1 | PvP | 760,8 (risorse) | 310,77 |

Altre 5 anomalie (PvE e PvP, livelli 296–379) danno lo stesso `m` con la formula senza stelle della guida.

- **Livelli bassi**: secondo Discord il livello 10 è molto potenziato (oltre 70 MSU per litio) e nei primi
  livelli dell'universo il rapporto parte altissimo e poi scende (**community**).
- **Bonus ondate**: (W + 50) / 51, da +0% con 1 ondata a +17,6% con 10 (verificato).

## La formula completa (dai 140 riscatti di Nicola, 2026-12-26)

```
MSU per litio = 0,306 × m × bonus ondate × modo × (1 + R)
modo: PvP 2, PvE 1; col Generale PvP 2 + 2 × (1 + b), PvE 1 + 0,5 × (1 + b)
```

- `m` è un numero intero: 11 Spedizione di valore · 12 Incontro alieno piccolo · 13 Risorse, Consegne, Incontro alieno medio,
  Salvataggio, Nebulosa · 14 Incontro pirata medio · 15 Soccorso · 18 Incontro alieno, Difendere · 20 Covo dei pirati, Nave
  ammiraglia, Mercante · 25 Missione Caos.
- `b` è il potenziamento della classe dalle forme di vita (`classBooster[2]`): 0,2814 ricavato dai riscatti, 0,28143 letto dal gioco.
- `R` somma i bonus alle ricompense: 0,45 fino al 23 dicembre, 0,80 dal 24 con il Potenziatore risorse Orion +35%: si somma,
  non moltiplica. Il giorno senza Generale (3 dicembre) dà modo = 2 esatto con R = 0,45. Da dove venga lo 0,45 è da verificare.
- **Navi**: 0,75 × la parte di budget che non è in risorse; il Potenziatore risorse non le tocca.
- Le schede includono già i bonus del momento, e un bonus preso a missione in corso vale al riscatto (2 casi, 30 novembre).
- `src/engines/orion-yield.ts`: `u = k / m` per modalità, con la sua storia (`orion.units`); ogni resa vecchia è riportata a oggi.

## Casualità

- **Combattimento**: secondo la community al riscatto si prende il 100% oppure il 37,5% delle ricompense ("low roll").
  Nicola non l'ha mai visto succedere: dalla 1.23.0 (2026-12-11) Future non mostra più «se esce basso» e non segna
  più gli esiti nel Diario. Un campo `roll` rimasto nei dati salvati non viene letto.
- **Rarità** (dalla 1.23.0): quante offerte dello scanner sono di ogni tipo, da ogameutilities.it, Ogame-Orion,
  «Simulazione scansioni» (`scan-data.mjs`, 2026-12-09): 358 scansioni vere al livello massimo di 3 account su un
  server di prova, 2.327 offerte. Le stelle escono quasi alla pari (531 / 479 / 452 / 427 / 438), quindi conta solo il
  tipo. Livelli: comune da 5% (7 tipi), rara da 2% (11), rarissima sotto (6). Le carte non hanno un id del tipo, solo il
  nome nella lingua del server: tutti i nomi italiani; in inglese solo quelli letti su s808-en (Small Alien Encounter,
  Alien Encounter, Rescue, Mysterious Cloud Nebula); tedesco e francese nessuno. Una missione rinominata non ha rarità.
  Codice: `src/data/orion-rarity.ts`.
- Le cifre dello scanner hanno "≈": sono i valori pieni.

## Riscatti dai rapporti (0.3.220)

- Il gioco manda per ogni riscatto il rapporto «Ricompensa per l'anomalia ricevuta» (messaggio **76**): coordinate
  dell'anomalia nel primo link del testo (`data-raw-coords` è il pianeta di arrivo), risorse e navi nelle tessere
  `.loot-item` (numero intero in `aria-description`, navi dall'attributo di `<technology-icon>`, es. `fighterlight`).
  Non dice quanto litio è stato pagato né il tipo di anomalia (**verificato**, rapporto su s284-it, 2026-12-01).
- Future salva i rapporti per id del messaggio (`orion.archive.rewards`), qualunque sia il modo del riscatto (litio
  o materia oscura): da lì vengono risorse e navi, su ogni dispositivo che apre la posta. Il clic su «Riscatta» resta
  solo una nota (`note`) con litio pagato e ondate. Il rapporto arriva quando le ricompense raggiungono il pianeta:
  28-32 minuti dopo il riscatto su s284-it, 22-25 su s277-it (**verificato**, backup di Nicola, 2026-12-22, issue 426).
  Ogni rapporto prende la nota più vecchia non usata della sua anomalia fatta prima di lui, fino a 6 ore prima. Le
  raccolte scritte prima dei rapporti contano come erano.
- Battaglie: un rapporto di combattimento con luogo `anomaly` conta anche dove l'anomalia non è mai stata vista.
- Detriti riciclati all'anomalia: non ancora (serve un rapporto di riciclaggio fatto lì).

## Valore vero di una missione (1.47.0)

- Ogni ondata di una missione rende uguale per litio: due ondate vere di «Misteriosa nebulosa stellare» (s284-it,
  2026-12-25), con navi diverse, valgono 118.909.000 e 118.910.000 MSU per 5.742.187 di litio l'una (×20,71). Un caso solo,
  ma è quello che dice la formula sopra. Aspettare la fine non cambia la resa, quindi Future non dà consigli.
- La resa di un **tipo** invece si muove nel tempo: k imparato per l'Incontro alieno medio, ×23,3 il 1° dicembre e ×25,1 il 6.
  Sui backup di Nicola la stima dal tipo sbaglia fino al 57% sui riscatti vecchi e 0-1% sui 6 con il rapporto (1-6 dicembre).
- Quindi, appena un'ondata è pronta o riscattata, la missione vale la **sua** resa vera, portata alle ondate che mancano
  (`realValue`); la stima dal tipo resta solo finché non si sa nulla, o se tra le navi ce n'è una sconosciuta.

## Navi come ricompensa

- Una parte del budget va in navi («Navi casuali N»: la pagina dice quante, non quali). Nell'Incontro alieno
  piccolo con 32 navi le risorse sono il 67% del budget.
- Valore: «0,75× il valore MSU» secondo Discord; «75% del costo di costruzione» secondo la guida
  (**community**, in contrasto). Future stima le altre ricompense come (budget − risorse) × 0,75, con il
  budget dal moltiplicatore imparato; l'archivio conta le navi ricevute al loro costo di costruzione, così
  le due cose si possono confrontare.
- Confronto sui riscatti veri (backup di Nicola, 2026-12-22): navi ricevute al costo di costruzione / (budget −
  risorse) = 0,70 (Incontro pirata medio), 0,76 (Misteriosa nebulosa stellare), 0,67 (s277-it): la regola dello 0,75
  regge. La Missione Caos invece paga circa il doppio del budget imparato dalle offerte (5 riscatti su 7 a 45-46 MSU
  per litio contro 22,2 imparato): già le sole risorse superano l'offerta.
- Da qui (1.35.6): con almeno 3 riscatti di un tipo, le sue schede con ricompense non di sole risorse valgono il
  riscatto tipico (la mediana, MSU per litio prima del bonus delle ondate), non la stima dall'offerta; le schede di sole
  risorse restano esatte. Il massimo teorico prende per ogni tipo il più alto tra offerte e riscatti veri. Sul backup di
  Nicola i tipi di sole risorse pagano come l'offerta entro il 2%; la Missione Caos alza il massimo da ×47,6 a ×53,7.

## Consegne

- Il gioco: «Invia esclusivamente cargo … Se la tua flotta comprende navi da guerra, non riceverai alcuna ricompensa»
  e «Devi inviare una capacità di carico almeno pari a quella della flotta in arrivo» (**ufficiale**, testi del gioco).
- Le ondate di una consegna sono flotte NPC di cargo (cargo leggeri, pesanti, a volte sonde): la capacità da tenere
  all'anomalia è quella della flotta in arrivo, non la ricompensa dell'ondata (s808: ondata da 4.752 cargo leggeri =
  23,8M di capacità per ≈7,9M di ricompensa). Future la calcola alla capacità base delle navi NPC (da verificare).

## Litio

- **Produzione dello Scanner** durante la conversione: `floor(15,36 × L × 1,1^L × velocità economica)`
  (verificato sulla tabella "new" di Discord a economia 10: liv. 1 = 168, liv. 9 = 3.259, liv. 50 = 901.561;
  la tabella è sfasata di una riga). La vecchia formula aveva base 20.
- Cibo convertito: produzione × 100 (**community**).
- Deposito: la produzione si ferma a una settimana di produzione di tutti gli scanner; il litio delle
  ricompense può superarlo (**ufficiale**, testo del gioco). La pagina lo dà in `lithiumStorageCapacity`.
- Il litio non si scambia e non si ruba; serve per scansioni e riscatti (**ufficiale**).

## Edifici (foglio Google della community)

Costo livello n = base × 1,5^(n−1).

| Edificio | Metallo | Cristallo | Deuterio | Livello max nel foglio |
|---|---|---|---|---|
| Scanner di anomalie interstellari (45) | 90 | 45 | 15 | 77 |
| Anomaly Analysis Centre | 67.500 | 37.500 | 22.500 | 60 |
| Metal Recycling Unit | 112.500 | 37.500 | 18.000 | 60 |
| Lithium Electrolysis Lab | 52.500 | 37.500 | 37.500 | 60 |
| High-Pressure Deuterium Tanks | 30.000 | 37.500 | 45.000 | 60 |
| Intergalactic Recovery Centre | 75.000 | 52.500 | 22.500 | 60 |
| Catalytic Converter | 127.500 | 112.500 | 52.500 | 60 |
| Crystal Finishing Station | 37.500 | 67.500 | 27.000 | 60 |

Con la 13.1.0-beta13 lo Scanner è passato da base 84/42/14 e crescita 1,4 a 90/45/15 e 1,5.
Effetti degli impianti del Centro controllo secondo la guida (**community**): +0,2% ricompense per livello
(totale impero), Recovery Centre +0,2% navi per livello, Electrolysis Lab +0,2% di probabilità di rimborso
del litio per livello, Catalytic Converter −0,05% sul costo di conversione per livello.

## Tempi (sviluppatore, ottobre 2026)

- Il volo degli NPC è più veloce ai livelli alti, per seguire la progressione del giocatore.
- La distanza scelta (10, 50, 150) cambia molto i tempi: un livello 1000 a distanza 150 ha circa 1h30 per
  ondata, a distanza 10 circa 50 minuti (velocità 1×). Alcuni tipi sono rallentati apposta.
- In media le missioni di livello alto hanno 3,7 ondate, cioè 7–8 ore; ogni ondata ha 10 minuti in più per
  reagire.

## Cosa dà una missione, a scheda chiusa (1.48.0)

Riquadro in `.missionActionBar .actionLeft`, che il gioco lascia vuoto (189 × 40 px): la scheda non cresce. Bozza C,
scelta da Nicola il 2026-12-25. In grande il premio con più MSU, accanto gli altri, «+N» per quelli che non ci stanno,
tutti nell'elenco del suggerimento (mouse o tocco). «pronto»: quello che si può ritirare adesso; «possibile»: le
ricompense possibili della missione. Manufatti, esperienza, litio e oggetti non hanno un valore in MSU: vengono dopo.
A dettagli aperti sparisce; se il gioco mette qualcosa in quel posto, Future non disegna. Codice: `prizesOf`, `prizeBox`.

## Come sceglie Future

Indice principale: MSU per ora di produzione di litio (o per 1M di litio). Accanto: MSU per ora di
missione sulle schede dello scanner, valore stimato delle altre ricompense, rarità del tipo. Il menu «Ordina»
non ha più «MSU per h di missione» (Nicola, 2026-12-11); al suo posto «Rarità», le più rare prima. Codice: `src/engines/orion.ts` (sezione «reward model»), `src/modules/orion`.

## Le finestrelle sui dati (1.49.0)

- `src/core/hover-card.ts`: un componente solo. `explain(elemento, costruisci)` registra; si costruisce solo all'apertura. Mouse dopo 160 ms e poi subito da un dato all'altro, tastiera col focus, dito tramite `core/tap-tip.ts`. Non riceve clic. Si apre sotto, sopra o di lato, mai sul dato che spiega.
- Il `title` di testo resta sull'elemento (lettori di schermo, dove la finestrella non si apre) e viene tolto solo mentre è aperta.
- `src/modules/orion/hover.ts`: i contenuti (offerta o missione, ×, lancio, rarità, litio, ondate da ritirare, stiva delle consegne). Ricevono cifre già calcolate, non le ricalcolano.
- Restano frasi: interruttori, ordine, classifica, simulatori, valore non ancora stimato, briefing, ondata in corso.
- Misura: `node scripts/bench.mjs windows <dir>`.

## Approfondimenti e «Come nasce la ×» (1.50.0)

- `src/modules/orion/insights.ts`: la finestra; `yieldParts` (`orion-yield.ts`) scompone la resa in modo, potenziatore e altri bonus.
- Il potenziatore attivo si legge per nome e percentuale da `accountInfo` (`planets.*.buffs`: `name`, `itemUuid`, `effectEnd`) una volta
  per sessione, e dalla barra oggetti della Panoramica. Verificato in gioco il 2026-12-26: «Potenziatore risorse Orion Epico +35%».
- Se i conti non tornano (classe cambiata dopo l'ultima lettura) la scomposizione non compare.

## Da dove viene il +45%: il Centro controllo (1.51.0, letto in gioco il 2026-12-26)

- Edifici 4001 navi, 4002 litio, 4003 metallo, 4004 cristallo, 4006 deuterio: +0,2% a livello, sommati su tutti i pianeti (15 × 15 = 45%).
  4007 costi di conversione: 0,05% a livello. `accountInfo` elenca i livelli (4001–4007 e lo scanner, 45).
- Con il bonus di classe delle forme di vita a 0 le rese viste sono esatte: PvE 0,306 × 1,5 × 1,8 = 0,8262; PvP 0,306 × 4 × 1,8 = 2,2032.
- `followBonuses`: quando i bonus letti cambiano la resa si aggiorna subito; un'offerta o un riscatto visto dopo vince sempre.
  La somma vale quanto la sua lettura più vecchia (`knownSince`).
- `speciesBonuses` senza la sezione `expedition` è una risposta valida: nessun pianeta ha tecnologie di spedizione attive.

## Missioni in corso: fatte + da fare (1.51.1)

- Un'ondata dà risorse o navi, e quante diano navi cambia da missione a missione. Valore = ondate fatte (vero) + risorse che la scheda
  promette ancora (esatte) + resto della quota in navi alla loro resa (`restValue`): 0,75, o 0,60 con il +35% attivo.
- Verificato su 9 riscatti di «Missione Caos»: navi / (quota − risorse) = 0,749–0,764 prima del 24 dicembre, 0,56–0,61 dopo.
- Per i tipi con moltiplicatore noto e resa letta il conto dalla scheda viene prima della mediana dei riscatti.

## Classe S+ (1.52.0)

- S+ il 5% migliore delle offerte viste, S fino al 10% (Nicola, 2026-12-26). Su 519 offerte vere: S da ×32,9, S+ da ×42; tra ×37 e ×39 c'è un vuoto.
- `GRADES` (`data/orion-rarity.ts`) è l'unico elenco: quote, colori e larghezze delle scale.

## Perché la resa è cambiata, e Orion spento (1.53.0)

- `orion.log`: classe, potenziatori, Centro controllo, bonus Generale delle forme di vita, scanner. Si scrive solo quando un valore cambia, con l'ora della sua lettura; tra dispositivi si uniscono tutte le voci.
- `yieldChanges`: ogni salto oltre l'1%. Se il registro lo spiega è certo; prima del registro si parte dal conto di oggi e si va indietro, e la causa si dice («probabile») solo se una sola la spiega. Oltre 72 ore senza dati: «causa non nota».
- Sullo storico vero: 8 salti PvP su 8 spiegati. Il 3 dicembre u = 0,306 × 2 × 1,45, cioè senza Generale e con il 45% del Centro controllo.
- `orion.look` (`always`, `auto`, `never`): da spento le schede si leggono e si calcolano su una copia buttata via, così i dati raccolti sono gli stessi. `auto` riconosce i segni delle estensioni (come per i rapporti); non è provato con un altro strumento installato davvero.
- Diario, totali e Dashboard contano Orion anche da spento.
