# 2026-12-04 — Riserve: dove valgono (0.3.240)

Richiesta di Nicola: capire le riserve (regole, copia, funzionamento) e poterle sistemare un po' alla volta, con impostazioni per decidere dove valgono (es. il trasporto del piano).

Mappa di partenza (con gli interruttori accesi): navi e risorse valgono per Su luna/Accentra, Schiera di Accentra, Trasporto/Schiera (navi solo sui cargo aggiunti da Future), Ultima (solo navi), Porta qui (più le risorse in coda), tasti del gioco «tutte le navi/risorse» in ogni missione; non per spedizione; il fleetsave ha la sua; il portale ha la sua regola.

Decisioni di Nicola (2026-12-04):
- Porta qui le risorse: navi e risorse con interruttori separati. Caso reale: da una luna con riserva, Porta qui non prendeva nulla senza spegnere la riserva ovunque.
- Anche Trasporto/Schiera configurabili; tasti del gioco, Ultima e Accentra (oltre a quello che c'era) restano come sono.
- Interruttori Navi/Risorse/Portale globali come ora.
- Le risorse dei livelli in coda restano anche con Accentra e Su luna.

Fatto:
- `reserveFor(reserve, settings, use, hold)` in `src/engines/fleet.ts`: un solo punto decide cosa tiene ogni azione (collect, collectDeploy, send, plan). Nuove impostazioni `sendIgnoreShips`, `sendIgnoreResources`, `planIgnoreShips`, `planIgnoreResources` (spente = come prima); `collectIgnoreShips` spostata nel nuovo gruppo.
- `prepareTransport` / `prepareDeploy` ricevono `hold` (coda del gioco); `prepareDelivery` e Trasporto/Schiera passano da `reserveFor`.
- Impostazioni › Flotta: gruppo «Dove valgono le riserve» con 5 interruttori.
- Regole: l'etichetta dice solo «solo qui / uguale su …» (acceso/spento è l'interruttore accanto); tolte le chiavi `fleet.rule.on/off`.
- Copia su…: il fleetsave non è spuntato in partenza; il testo dice che è già salvato e avvisa delle coordinate scritte.
- Testi delle regole Navi/Risorse non elencano più le azioni a mano (rimandano alle impostazioni), in it/en/fr/de.

Verificato: npm run check; in gioco (secondo browser di prova sulla 9224, copia del profilo) finestra Regole, Copia su… e il nuovo gruppo su PC e telefono 390. Nessuna flotta inviata.

## Seguito (0.3.242)
- Nicola: interruttori anche per Ultima flotta, schieramento di Accentra e i tasti del gioco.
- `RESERVE_USES` (engines/fleet.ts): per azione, quale impostazione lascia da parte navi o risorse; `reserveFor` e la finestra delle impostazioni leggono la stessa tabella. Nuove: `collectDeployIgnoreShips`, `lastIgnoreShips`, `gameIgnoreShips`, `gameIgnoreResources` (spente = come prima).
- Impostazioni: una riga per azione con i chip Navi / Risorse (acceso = la riserva vale), al posto dei 5 interruttori. Le chiavi del gruppo ora sono `fleet.use.*` / `settings.use.*`.
- Verificato: npm run check; in gioco su PC e telefono 390, un clic su un chip salva e si annulla.

Punto ancora aperto: interruttori globali vs valori per corpo (lasciati globali per scelta).
