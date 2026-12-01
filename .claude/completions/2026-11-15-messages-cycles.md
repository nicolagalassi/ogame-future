# 2026-11-15 Cicli di import in messages (0.3.84)

- `shipIcon` / `shipName` spostati da `modules/messages/index.ts` a `data/ship-icons.ts` (accanto a `SHIP_ICONS`); `type T` (traduttore) unico in `core/i18n.ts`, tolto il doppione da `tech/index.ts`.
- Chiusi i cicli `messages/index ↔ exp-fresh` e `messages/index ↔ spy-table`; la dashboard non importa più il modulo messaggi per un'icona.
- Nessun cambio di comportamento. Trovati con graphify (`graphify-out/`, non committato); dopo `graphify update .` la sezione Import Cycles è vuota.
