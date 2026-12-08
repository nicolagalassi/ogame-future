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

## Non fatto
- Testi a 10px in dashboard/orion/messages (non nell'elenco scelto); link a piè di pagina lasciato come i link del gioco.
