# Spedizioni contate due volte nel menu pianeti (1.0.1, 2026-12-04)

- Segnalato da Nicola: una spedizione in andata mostrava «→ 2».
- Causa: in volo d'andata la lista eventi ha tre righe (arrivo, fine esplorazione, ritorno); `eventsByBody` contava come flotta ogni riga non di ritorno.
- Correzione (`src/data/events.ts`): `parseEventRows` legge l'id della riga. Ogni flotta occupa 3 id in ordine (arrivo, fine esplorazione, ritorno; gli ultimi due visti nella fixture v12): una riga d'arrivo seguita da id+1 non di ritorno e id+2 di ritorno è la stessa flotta e non conta. Se gli id non seguono quell'ordine o mancano (liste salvate prima), il conteggio resta quello di prima.
- Test: `tests/events.test.ts`, spedizione in andata, in esplorazione e in rientro insieme.
- Non provato in gioco: l'account di sviluppo (s808-en) non ha spedizioni in volo.
