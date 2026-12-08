# 2026-12-08 — Fleetsave: dopo un cambio di velocità la riserva resta esatta (1.16.2)

Segnalazione di Nicola: dopo il tasto Fleetsave, cambiando la percentuale della velocità, la riserva non veniva ricalcolata e sul corpo restava sempre qualcosa in più o in meno.

## Causa
- Il carico veniva calcolato una sola volta, con il carburante alla velocità impostata da Future: disponibile − riserva − carburante.
- In pagina 2 una velocità diversa cambia il carburante, ma il carico restava quello di prima.
- Sul corpo restava quindi la riserva più o meno la differenza di carburante.

## Cosa è cambiato
- `modules/fleet/actions.ts`:
  - `loadCargo` restituisce cosa ha caricato (`LoadedCargo`: riserva, ordine e carico);
  - Fleetsave, trasporto e schieramento della raccolta lo riportano in `PrepareResult.loaded`;
  - `reloadCargo(fd, loaded)` ricarica con lo stesso ordine e la stessa riserva, con il carburante attuale, e restituisce null se il carico è stato cambiato a mano.
- `engines/fleet.ts`: `cargoUntouched` dice se il carico è ancora quello di Future. Lo è quando è uguale, o quando il gioco ha solo ridotto il deuterio a ciò che lascia il carburante nuovo.
- `modules/fleet/index.ts`:
  - lo stato della pagina tiene `loaded` dell'ultima preparazione riuscita;
  - `followSpeed` ascolta i clic sulla barra della velocità in pagina 2 e, al giro successivo, chiama `reloadCargo`;
  - un carico cambiato a mano non viene più seguito.

## Verifiche
- Test nuovo:
  - fleetsave con 5.000 di deuterio da lasciare;
  - più lento: il deuterio caricato sale e ne restano 5.000;
  - più veloce, con il deuterio già ridotto dal gioco: ricaricato a 0;
  - carico cambiato a mano: lasciato com'è;
  - `cargoUntouched` da solo.
- `npm run check` verde.
- Non provato in gioco: il Chrome dev era sulla lobby, senza accesso all'universo.
  - L'ascolto usa lo stesso clic e lo stesso giro successivo della domanda sulla velocità del giro, già in uso.
