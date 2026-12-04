# Temi: piano e stato (2026-12-04)

Decisione di Nicola: la pulizia del CSS va su main (piccole PR, aspetto invariato); temi, scelta in
Impostazioni, preferenza e test del contrasto vivono sul branch `nicolagalassi/theme`, che non si unisce
a main a fine lavoro (eccezione esplicita alla regola di CLAUDE.md). Si aggiorna da main con merge;
`dist/` si ricostruisce con `npm run build`, mai unito a mano.

## Fatto su main
- #238 (1.2.1): `themed()` → `var(--fut-t-<nome>, <valore>)` nei token; ogni `border-radius` in px →
  `calc(Npx * var(--fut-t-round, 1))`.
- #239 (1.2.2): tetto a 1650000 byte (cifra scelta da Claude, approvata da Nicola senza numero); regola
  `stile-a-mano` in `constraints.mjs src`: colori e angoli a mano fuori da `sheet.ts`/`src/themes/` non crescono.
- #240 (1.2.3): agganci per contorni ed evidenze (`zone-*`, `panel-outline`, `tab-mark`, `act-*`,
  `display-*`).
- #241 (1.2.4): `THEME_DEFAULTS` tipizzato (`ThemeKey`) = intero contratto; `tint(name, pct)`; ruoli
  `shade`, `glare`, `signal`, `amber`; palette fisse `RES_COLORS` (+energy), `AGE_COLORS`, `FLAG_COLORS`,
  `SCORE_COLORS`, `SPECIES_COLORS`; `display-case/tracking` su `revert`; test `theme-hooks`. Valori a mano 257 → 179.
- Prove: strip/fold dello script in scratchpad + coppie color-mix/rgba al pixel in una scheda vuota del
  Chrome dev (CDP 9223). Nessuna release provata in gioco né in Firefox.

## Prossimi passi su main
1. Posta, flotta, Orion (`messages/style.ts`, `messages/orion-view.ts`, `fleet/style.ts`, `orion/index.ts`):
   stesso metodo. Tinte ricorrenti senza token: `#7896B4` (tile, 21 usi), `#0D1522` (velo scuro).
2. Colori usati una volta (es. promemoria, `#16243A` icone, `#2B6F7D` impostazioni, overlay scuri
   `#060A10/#080D14/#050A12`, rosa flotte `#F2A3A3/#D8A0A0`, `#9FB4C8` fine coda): avvicinarli ai token
   cambia l'aspetto → commit a parte, guardato in gioco su telefono e PC.
3. Prova in gioco delle 1.2.1–1.2.4 (o Nicola, o un Chrome dev privato con `FUTDEV_CDP_PORT`/`FUTDEV_PROFILE`).

## Sul branch theme
- Temi come dati (`src/themes/*.ts`, `Partial<Record<ThemeKey, string>>`) → un `<style id="fut-theme">`
  con `:root { --fut-t-*: … }`.
- Solo temi scuri: `PAGE_TOKENS` (`--hi/--txt/--mute/--dim`) restano fissi sulle pagine del gioco, quindi le
  superfici devono tenerli a 4.5:1 (test del contrasto sui temi).
- Font: font di sistema, o incorporati entro il tetto (~30 KB per peso in base64, margine ~195 KB).
- Un valore di tema non può usare `var(--accent)` (si risolve su :root): solo valori o altri `--fut-t-*`.
- Da verificare: lettura della preferenza prima del primo disegno nello store dell'estensione (asincrono).

## Fatto sul branch theme (1.3.0)
- `src/themes/index.ts`: Plancia (nessun valore, l'aspetto di oggi), Terminale (verde acqua, angoli vivi,
  zone a filo, monospazio maiuscolo spaziato, segno della scheda in basso), Nebula (viola su indaco, angoli
  ×1.8, zone tonde, bottone principale a contorno, sans di sistema). `applyTheme` scrive o toglie
  `<style id="fut-theme">`; `themeSample` dà i valori piani per l'anteprima.
- Preferenza: `future:theme` nell'archivio globale (uno per browser, ogni universo), letta in `bootstrap()`
  subito dopo `installFonts`, prima di ogni superficie: niente lampo. La lettura è sincrona (archivio già aperto).
- Impostazioni → «Aspetto» (opzione `theme` di `openSettings`): tre schede con anteprima disegnata con i
  valori del proprio tema (`--p-*`), scelta in diretta. i18n it/en/fr/de.
- `tests/themes.test.ts`: per ogni tema testi ≥4.5:1 su tutte le superfici, on-band, on-accent, bottone
  principale, testi fissi delle pagine del gioco; niente `var()` nei valori; `applyTheme`.
- Viste in una scheda vuota del Chrome dev (harness in scratchpad), PC 1280 e telefono 390. Non provato in
  gioco: dashboard, galassia, posta, flotta da guardare con ciascun tema.
- Aggiornare il branch: `git merge origin/main`, su conflitto di `package.json` tenere la versione del
  branch (> main), poi `npm run build` per `dist/`, mai unire a mano.

## 1.4.0 (branch theme) e #244/#245 su main
- Lezione: `display` è il carattere di cifre e righe fitte (lista pianeti, Dashboard), misurato sul Barlow
  stretto; un carattere largo le fa sforare. Su main l'aggancio `heading` (titoli, schede, bottoni) e
  `zone-shadow`; i temi cambiano solo `heading`, `tests/themes.test.ts` vieta `display`/`display-stretch`.
- Tema Neon (ispirato a OGame One): vetro blu notte, alone ciano su finestra e riquadri, link viola.
- Provato in gioco con un Chrome dev a parte (CDP 9224, profilo `~/.cache/future-dev-chrome-theme`,
  `FUTDEV_CDP_PORT=9224` per dev:eval/shot/reload; tema in `localStorage['__futdev_gm:future:theme']`):
  pagina e Dashboard nei quattro temi, lista pianeti con lo stesso unico taglio («First of The Sun») di Plancia.
- Da fare: sulla pagina del gioco Neon e gli altri si vedono poco (solo riga scelta e riquadri laterali);
  per l'alone sulle righe dei pianeti servirebbe un aggancio in `planet-menu/style.ts` (su main).
  Riquadri delle ricerche senza immagine: fondo `#16243A` fisso, stona in Terminale.
- Errore: un collegamento `node_modules` in un worktree è finito in #244 (`.gitignore` copriva solo la
  cartella); tolto in #245, ora `.gitignore` ha `node_modules` senza barra. Il merge aveva sostituito la
  cartella di questo worktree: `npm ci`.

## 1.5.0 (branch theme) e #246 su main
- #246: agganci di forma, neutri (ricadono sul token sostituito): fondi `panel-fill`/`band-fill`/`zone-fill`/
  `row-fill`, vetro `panel-blur`/`scrim-blur`, `heading-glow`, `heading-mark`, `act-shadow`, schede
  `tabs-pad`/`tab-gap`/`tab-radius`/`tab-fill`/`tab-fill-on`/`tab-shadow-on`, righe `row-line*`/`row-shadow*`.
- Temi spinti: Terminale (scanline, prompt `> `, riquadri tratteggiati, alone), Nebula (nuvole, Nunito,
  `✦`, riquadri galleggianti, bottone sfumato), Neon (vetro sfocato, Orbitron, schede a pillola, righe con alone,
  pianeta scelto in viola). Caratteri in `src/themes/fonts` (OFL, senza nome riservato), dichiarati sempre
  (`#fut-theme-fonts`) perché le anteprime li usano. +36 KB.
- `resolvedTheme()` sostituisce `var(--token)` e `var(--fut-t-round, 1)` dei predefiniti con i valori del tema
  (anteprime e test). Il test controlla il testo del bottone su ogni colore pieno del suo sfondo.
- Schermate CDP: con la pagina lenta (ping >1 s) la prima foto può essere un fotogramma vecchio con la
  finestra semitrasparente: rifarla prima di concludere.
- 1.5.1: la riga del pianeta attuale resta sulla `accent-line` del tema (niente bordo vivo né alone sulla riga):
  il segno più forte deve essere la cornice del corpo scelto, pianeta o luna, come su Plancia; `signal` di ogni
  tema nella sua tinta (fondo del corpo scelto). Neon: Rajdhani al posto di Orbitron (troppo largo e pesante).
- Nicola sta cambiando la tabella spionaggio su main: dopo il merge, guardarla con i quattro temi.
- 1.5.3: tabella spiate (#247 di Nicola) sui temi via #248 su main: `page-fill` (era `#0A0F14`), `chip` (era
  `#1A2733`), `page-heading` (`inherit`), più `zone-outline`/`zone-shadow` e case/tracking/glow sul titolo.
  Il test dei temi controlla i testi fissi delle pagine anche su `chip` e su ogni colore pieno di `page-fill`.
  Vista in gioco nei quattro temi. Pagina messaggi nel Chrome dev: `dev:goto -- 'index.php?page=ingame&component=messages'`.
