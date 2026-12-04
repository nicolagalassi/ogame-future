# Temi: piano e primo passo (2026-12-04)

Decisione di Nicola: la pulizia del CSS va su main (piccole PR, aspetto invariato); temi, scelta in
Impostazioni, preferenza e test del contrasto vivono sul branch `nicolagalassi/theme`, che non si unisce
a main a fine lavoro (eccezione esplicita alla regola di CLAUDE.md). Si aggiorna da main con merge;
`dist/` si ricostruisce con `npm run build`, mai unito a mano.

## Fatto (PR #238, 1.2.1, su main)
- `core/sheet.ts`: `themed(name, value)` → `var(--fut-t-<name>, <valore>)`; superfici, linee, testi,
  accento e stati, font, velo, ombra, hover schede, selezione. Fissi: risorse, code, età, `PAGE_TOKENS`
  testi (`--hi/--txt/--mute/--dim`), `MISSION_TONES`.
- Tutti i `border-radius` in px → `calc(Npx * var(--fut-t-round, 1))`.
- Prova: build confrontato con main togliendo gli agganci (sostituisce `var(--fut-t-x, v)` → `v` e
  diffa). Meccanismo provato in una scheda vuota del Chrome dev (CDP 9223). Non provato in gioco né in Firefox.

## Prossimi passi su main
1. Agganci additivi per contorni ed evidenze in `sheet.ts` (con default neutri): raggio e bordo delle
   zone (`.card`, `.kpi`, oggi senza raggio: il moltiplicatore non li crea), geometria del segno della
   scheda attiva, stile del bottone principale, peso/larghezza del display.
2. Colori scritti a mano nei moduli → token o `themed()`: prima le superfici a token completi (planet
   menu, marks, dashboard, galaxy, tech, dock, reminders), poi messages / fleet / orion.
   Prova: colori calcolati confrontati nella scheda vuota, non più testuale (`color-mix` non si toglie).
3. Da chiedere a Nicola: regola in CONSTRAINTS.md che impedisca ai colori/raggi scritti a mano fuori da
   `sheet.ts` di crescere.

## Sul branch theme
- Temi come dati (`src/themes/*.ts`) → un `<style id="fut-theme">` con `:root { --fut-t-*: … }`.
- Solo temi scuri: i testi sulle pagine del gioco restano fissi, quindi le superfici devono tenerli a 4.5:1.
- Font: solo font di sistema. Un font incorporato costa ~30 KB per peso in base64 e restano ~52 KB al tetto.
- Un valore di tema non può usare `var(--accent)` (si risolve su :root): solo valori o altri `--fut-t-*`.
- Da verificare: lettura della preferenza prima del primo disegno nello store dell'estensione (asincrono).
