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
