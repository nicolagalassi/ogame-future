# Raggio della falange nel «Pianifica» (1.12.0)

- Richiesta di Nicola (2026-12-06): sulla falange delle lune, il raggio che copre e i livelli successivi nel piano.
- `src/engines/phalanx.ts`: raggio = livello² − 1 sistemi per lato × (1 + bonus Esploratore 20% × (1 + potenziamento
  di classe Kaelesh)); intervalli di sistemi con la galassia circolare o piatta. Verificato con ProxyForGame
  (liv. 10 → 99, Esploratore 118, +50% 128; s808-en liv. 8 da 1:43 → 1:479–499 · 1:1–106).
- Chip «Raggio 63 → 80 sistemi» (livello costruito → livello scelto); il tooltip elenca ogni livello fino al più
  alto tra quello scelto e quelli nel piano di questa luna, con i sistemi coperti («ora», «nel piano»).
- Bonus dell'Esploratore: classe da `ogame-player-characterclass-id` = 3, potenziamento da `lf.bonuses.classBooster`.
  Il bonus Kaelesh «Rete di analisi interplanetaria» alla falange non è letto (chiave dell'export ignota).
- Forma della galassia: `universeOf` (serverData in cache, poi meta). Nessuna chiamata di rete nuova.
