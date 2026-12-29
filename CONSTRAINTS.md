# Constraints

Last reviewed: 2026-11-18 by Nicola (asserzioni sostituibili quando cambia il comportamento; scelte: base e conformità bloccano; copertura, dipendenze e dimensione avvisano fino al 2026-12-01, poi bloccano; tutto in `npm run check` e nell'hook pre-push).

Questo file è la regola; `scripts/constraints.json` ne copia i numeri per gli script. Se i due divergono vale questo file.
Un controllo rosso si risolve correggendo il codice, non questo file. Abbassare una soglia o aggiungere un'eccezione è una decisione di Nicola, in un commit a parte.

## Floor (sempre, blocca)

Controllato da `node scripts/floor-guard.mjs` sulle righe cambiate rispetto a `origin/main` (src, tests, scripts, questo file).

- Nessuna soppressione nuova: `@ts-ignore`, `@ts-expect-error`, `@ts-nocheck`, `eslint-disable`, `istanbul ignore`
- Nessun lavoro lasciato a metà: `throw new Error('not implemented')`, `catch {}` vuoto, `TODO` al posto del codice
- Nessun test reso più facile: `.skip`, `.only`, `.todo`, file di test cancellato, `expect` tolto da un test che resta
- Asserzione sostituita quando cambia il comportamento: ammessa solo se il file di test finisce con almeno tante asserzioni quante ne aveva e un commit del branch porta la riga `Behavior-Changed: <file di test>: <comportamento cambiato>`. Il guard stampa ogni asserzione tolta così; `.skip`, `.only`, `.todo`, file cancellati e asserzioni tolte senza sostituto restano bloccati. Chi cambia scrive la riga: il guard la registra ma non può verificarla (deciso da Nicola il 2026-11-18)
- Questo file non si indebolisce per far passare una modifica: soglia abbassata, regola tolta o eccezione nuova vengono segnalate
- Una modifica qui che abbassa la soglia passa solo se decisa da Nicola: in un commit a parte, senza codice, con la riga `Constraints-Approved: Nicola, <motivo>`. Il guard la stampa comunque; non vale mai per il codice

## Conformità AGENTS.md (sempre, blocca)

Controllato da `node scripts/constraints.mjs src` (sorgenti) e `dist` (file pubblicato). Ogni regola viene da AGENTS.md o da CLAUDE.md.

| Regola | Perché | Controllo |
|--------|--------|-----------|
| Rete solo da `src/core/guard.ts` | §1.3, §4: un solo punto che decide cosa parte | nessun `fetch(`, `XMLHttpRequest`, `GM_xmlhttpRequest`, `sendBeacon`, `WebSocket`, `EventSource`, `$.ajax` fuori dal guard (in `src/main.ts` solo la riga che gli passa `fetch`) |
| `guard.request` solo in `src/data/` | i moduli chiedono i dati al livello data, così le chiamate restano poche e visibili | regola sui sorgenti |
| Niente `cp=` in una chiamata di rete | §4.2: cambia il pianeta attivo della sessione | riga con `.request(` e `cp=`; i link `cp=` cliccati dal giocatore sono ammessi |
| Notifiche solo nei promemoria manuali | §1.4: niente avvisi per eventi di gioco | `Notification` solo in `src/modules/reminders/index.ts` e `src/modules/settings/index.ts` |
| Nessun `setInterval` nuovo | un timer non deve chiamare il server; quelli esistenti aggiornano solo la pagina | ammesso solo in `src/modules/planet-menu/index.ts` (età dei dati) |
| Build non minificata | il codice pubblicato si legge (AGENTS.md, CLAUDE.md) | `minify: false` in `scripts/build.mjs`; in `dist` riga più lunga ≤ 2000 caratteri e media ≤ 120 (oggi 522 e 51), escluse le righe che sono solo dati base64 (il font della plancia, `src/core/fonts.ts`) |
| Stile scritto a mano non cresce | un tema cambia solo ciò che passa da un token o da `themed()` (DESIGN.md, Theme hooks); deciso da Nicola il 2026-12-04 | colori esadecimali, `rgb()`/`rgba()`/`hsl()` e `border-radius` in px non in scala nei sorgenti, fuori da `src/core/sheet.ts` e `src/themes/`: il totale non supera quello della base con `origin/main` (il controllo stampa i due numeri) |
| Credito OGLight | licenza MIT del codice e delle tabelle riprese | `dist/future.user.js` contiene "2019 Oz" |
| La versione sale | Tampermonkey aggiorna solo se `@version` cresce | se `src/` o `dist/` cambiano rispetto a `origin/main`, la versione in `package.json` è maggiore; `@version` del dist è uguale a `package.json`; la versione è `X.Y.Z` di soli numeri (SemVer senza suffissi, come vogliono le estensioni) |

## Enforced with numbers (avviso fino al 2026-12-01, poi blocca)

| Dimension | Rule | Checked by | Runs at |
|-----------|------|-----------|---------|
| Types | Zero errori | `tsc --noEmit` | `npm run check` |
| Coverage | Righe cambiate in `src/engines/` coperte ≥ 80% | `vitest run --coverage` + `node scripts/constraints.mjs coverage` | `npm run check` |
| Dependencies | Niente a high o sopra | `node scripts/constraints.mjs audit` (`npm audit`) | pre-push (`npm run check:push`) |
| Size | `dist/future.user.js` ≤ 1918000 byte | `node scripts/constraints.mjs dist` | `npm run check` |

Perché questi numeri:
- **80% delle righe cambiate**: obbliga a un test per ogni calcolo nuovo (ROI, MSU, spedizioni) senza contare le righe di configurazione. Solo `src/engines/`, dove un numero sbagliato toglie fiducia al giocatore; l'interfaccia si controlla in gioco.
- **high o sopra**: sotto è quasi sempre rumore. È l'unico controllo esterno: lo decide il database delle vulnerabilità di npm, non i nostri test.
- **1918000 byte**: oggi 1826819 (2026-12-29, 1.58.3), più il 5%. Abbassato da 1975000 dopo aver alleggerito il file (Nicola, 2026-12-29: «vai» al piano «alla fine abbassa il tetto a quota raggiunta + 5%»). Prima 1975000 byte, con 1949802 (2026-12-29, 1.57.1). Alzato da 1950000 (Nicola, 2026-12-22: «Alza il tetto del file quando lo ritieni necessario»): restavano 198 byte, e il piano che segue i livelli avviati fino alla fine non ci entrava; sempre sotto i 2 MB di Greasy Fork. Prima 1950000 byte, con 1899837 il 2026-12-26 (1.50.0): alzato da 1900000 (Nicola, 2026-12-26: «si alza pure il limite»): restavano 163 byte; sempre sotto i 2 MB di Greasy Fork. Prima 1900000 byte, con circa 1800900 il 2026-12-22 (1.34.0). Alzato da 1800000 (Nicola, 2026-12-22: «Alza il tetto del file quando lo ritieni necessario»): il nuovo disegno di Orion (cartellino, classifica, quattro lingue) non entrava nei 9 KB rimasti dopo sincronizzazione e scheda delle novità; sempre sotto i 2 MB di Greasy Fork. Prima 1800000 byte, con 1698912 il 2026-12-21 (1.30.1): alzato da 1700000 (Nicola, 2026-12-21): restava 1 KB, e la versione da portare su main e sul forum non doveva fermarsi sul tetto; sempre sotto i 2 MB di Greasy Fork. Prima 1700000 byte, con 1651621 il 2026-12-08: alzato da 1650000 (Nicola, 2026-12-08): le flotte nel colore della loro missione e l'ora di rientro accanto al richiamo non entravano nei 1,8 KB rimasti (la barra laterale delle Impostazioni e il controllo approfondito avevano riempito il tetto). Prima 1650000 byte, con 1448020 il 2026-12-04: alzato da 1500000 (Nicola, 2026-12-04): i temi (agganci `--fut-t-*` in tutti gli stili, temi e scelta in Impostazioni, eventuali font incorporati a circa 30 KB per peso in base64) non entravano nei 52 KB rimasti. Prima da 1400000 (Nicola, 2026-12-04): la scheda del pianeta di Future al posto di quella del gioco e le impostazioni del menu pianeti riordinate non entravano nei 9 KB rimasti (Orion, Diario e portale avevano riempito il tetto). Prima da 1300000 (Nicola, 2026-12-01): verso la pubblicazione, per non fermare ogni funzione nuova sul tetto (le 70 traduzioni inutili erano già state tolte). Prima da 1250000 (Nicola, 2026-11-28): code in corso a schede, «Da controllare» utile, pianeti non più suoi, punti dalla classifica e astrofisica dalle proprie spiate avevano riempito il tetto. Prima da 1150000 (Nicola, 2026-11-27): le guide sopra al gioco in quattro lingue (+60 KB, già asciugate e con lo script passato a UTF-8) avevano riempito il tetto; prima ancora da 1050000 (2026-11-25) per il font Barlow incorporato. Superarlo chiede di alzare il tetto qui, con il motivo, o di togliere peso.

## Measured, not yet enforced

| Metric | Today | Direction |
|--------|-------|-----------|
| Copertura righe di `src/engines/` | 96.38% (2026-11-17, Vitest 5) | must not fall (tolleranza 0.5) |
| Copertura righe di tutto `src/` | 75.93% (2026-11-17, Vitest 5) | must not fall |

I valori sono misurati con `@vitest/coverage-v8` 5, che conta le righe diversamente dalla 2 (sullo stesso codice la 2 dava 97.12% e 78.38%). Base riregistrata con l'ok di Nicola il 2026-11-17.

## Exceptions

| ID | Rule | Path | Reason | Owner | Expires |
|----|------|------|--------|-------|---------|
| W1 | Dependencies | `picomatch` (GHSA-fc5q-39xc-vjpf) e la sua catena: `fdir`, `tinyglobby`, `vite`, `vitest`, `@vitest/coverage-v8` | ReDoS nei glob: npm dà vulnerabile ogni versione e l'unica "correzione" è tornare a Vitest 3.1.4. Serve solo ai test per leggere i glob della nostra configurazione; non entra nello script pubblicato | Nicola | 2027-02-15 |

L'audit ignora solo quella segnalazione e solo fino alla scadenza (`audit.exceptions` in `scripts/constraints.json`); ogni altra vulnerabilità alta o critica resta un avviso fino al 2026-12-01, poi blocca. Alla scadenza: se picomatch ha una versione corretta si aggiorna, altrimenti Nicola decide se rinnovare.

## Dove gira

- `npm run check` (prima di ogni push, CLAUDE.md): typecheck → regole dei sorgenti → floor → test con copertura → build → regole del dist e copertura. Circa 15 secondi.
- `npm run check:push`: `check` più `npm audit`. Lo lancia l'hook `.git/hooks/pre-push`, da installare una volta per clone con `npm run hooks`.
- Le sessioni di Claude Code sul web non hanno l'hook: lì `npm run check:push` va lanciato a mano prima del push.
- Uscita: 0 pulito (o solo avvisi), 1 violazione bloccante, 2 il controllo non ha potuto girare (mai letto come pulito).
