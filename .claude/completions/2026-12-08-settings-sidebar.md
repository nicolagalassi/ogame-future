# Impostazioni a barra laterale e grafica coerente (2026-12-08)

Branch `claude/settings-sidebar` (da main 1.17.1). Scelte di Nicola dopo l'audit impeccable + Emil: barra laterale, ricerca, quattro correzioni.

## Fatto
- `src/modules/settings/index.ts`: `fill(s, body)` disegna una sezione; testata (titolo, ricerca, ?, chiudi) costruita una volta; `draw()` riempie solo barra e pagina (la ricerca tiene il fuoco, la pagina lo scorrimento).
  - `AREAS`: Pianeti (Menu pianeti) · Flotta (Invio, Spedizioni, Fleetsave, Riserve) · Posta e galassia · Comandi (Tasti, Guida) · Account (Aspetto, Team, Dati). Le 12 `Section` restano l'unità: `o.section`, `TAB_KEY`, `OLD_TABS` invariati.
  - Sotto la sezione aperta, i suoi gruppi (`.group`, `h5.fut-fsec`) come scorciatoie.
  - Ricerca: `matches()` (parole in qualsiasi ordine, accenti e maiuscole a parte); righe `.row`/`.keyrow` di ogni sezione, funzionanti; Riserve e Fleetsave solo per nome (pannello con stato). Esc svuota, poi chiude.
  - Frecce su/giù nella barra. Telefono (@container ≤640px): elenco sezioni o pagina con «Indietro»; aperta con `o.section` va alla pagina.
  - Posta divisa in Messaggi / Tabella spiate; «Flotta» → «Invio» (sotto l'area Flotta).
- Coerenza: interruttori a destra anche stretti; spunta sulle scelte multiple; ultima fonte del diario non più `disabled`; hover solo `(hover: hover) and (pointer: fine)`; `:active` scale(0.97); via `#2B6F7D`; Arial → font del corpo (7 file); galassia senza Consolas, classifica 10→12px; chip Riserve/Giro e portale con lo stesso binario delle impostazioni (`--track` ora da `themed('faint')`: `--faint` mancava nei token della pagina flotta); tolto `.fut-fsw` inutilizzato.
- Guida impostazioni: selettori `.nav`, `.page .row`, `.item[data-section]`; testo del primo passo cita «Cerca».

## Verifica
- Test 619 ok (3 nuovi); `npm run check` ok salvo versione (da alzare al rilascio). Dimensione 1637752/1650000.
- Visto in gioco su PC e telefono 390px (s808).

- Dopo la revisione: titoli con icona anche in Tasti e Riserve (`secTitle` in fleet/index.ts); la ricerca trova i titoli dei gruppi e del pannello Riserve; scorciatoie risolte al clic; fuoco sulla barra dopo Invio; Consolas tolto dai numeri (dashboard, posta, menu pianeti; resta solo sulla team key PTRE, che è un codice).
- Tour «?» provato su PC e telefono; temi Plancia e Neon visti.

## Non fatto / non verificato
- Testi a 10px in dashboard/orion/messages (non nell'elenco scelto); link a piè di pagina lasciato come i link del gioco.
- Interruttore del portale (jumpgate) cambiato senza vederlo in gioco; chip flotta e galassia non fotografate a 390px.
- Sul telefono le scorciatoie dei gruppi non compaiono; il passo 2 del tour resta al centro nella vista elenco.

## Controllo approfondito (dopo la segnalazione del selettore del fleetsave)
Nicola ha trovato a occhio il selettore «Tuo pianeta o luna» spostato nella colonna di destra: il primo giro non l'aveva visto. Secondo giro con uno script in pagina (allineamento dei bordi dei controlli, testo tagliato, elementi che escono dal contenitore, sovrapposizioni, testo <11px, simboli di testo usati come icone, bersagli <24px al tocco) su tutte le 12 sezioni, Dashboard, Piano, Diario e 7 pagine del gioco, a 1280 e a 390px, più schermate guardate una per una.

Trovato e corretto:
- Fleetsave: selettore riportato nella colonna dei valori (subgrid; sotto 560px a tutta riga).
- Menu pianeti (telefono): il valore flotta della luna era tagliato («☾ 1,2»): tolto il simbolo nave sulla terza riga.
- Piano (telefono): la riga per pianeta chiedeva ~560px; su finestra stretta va su tre livelli. «Porta tutto» prima era fuori schermo, le chip sopra le cifre. Didascalie delle sezioni a capo.
- Diario (telefono): «MSU» sopra la colonna vicina → va a capo sotto la cifra; giorni del grafico a 30 giorni tagliati («1» per 13) → interi; totali del grafico 10→11px.
- Finestre su telefono: descrizione della testata (ferma in alto) limitata a 2 righe; prima arrivava a 6 e copriva un quarto dello schermo.
- Impostazioni: numeri e date usavano `<html lang>` (la lingua del server: «en» su s808-en) → «12/08, 04:05 PM», «5,000», «1.0G». Ora `detectLocale(doc)` (lingua dell'interfaccia). I test girano con `lang="en"` e meta `ogame-ui-language=it`.
- Impostazioni: con un controllo più alto di titolo+descrizione («Cosa mostra», «Carico da coprire») la descrizione scendeva staccata → `grid-template-rows: auto 1fr`.
- Dati: un `input type=file` nascosto tra le righe le divideva in due riquadri attaccati → in fondo; titoli di gruppo «Backup e import» e «Ripartire da zero» (4 lingue).
- Soglie della tabella spie: colore come bordo in basso (Printed Edge Rule), non barra a sinistra.
- Hover solo estetici limitati al mouse: 66 regole (non quelle che mostrano contenuto o unite a `:focus-visible`).
- Simboli come icone: «← Tutti i corpi», «×» di Orion, «✓» del Piano, «★» delle anomalie → icone.
- Tocco: filtri tabella spie 32px; stella nave principale 26px; bandierina della galassia visibile (attenuata) e 22px dove non c'è hover (prima opacità 0).

Lasciato com'è, di proposito: frecce nelle note e nei tasti (sono testo), barre a sinistra sulle righe di elenco (pianeta scelto, raid, classifica: linguaggio già diffuso), colonna «Specie» ridotta a barretta sul telefono, colonne del grafico 21px (30 giorni in 340px), pannello ripiegabile attaccato alla riga (-2px).

Dimensione 1645631/1650000: restano ~4 KB. `npm run check` ok salvo la versione.
