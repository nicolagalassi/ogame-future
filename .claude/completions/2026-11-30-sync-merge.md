# 2026-11-30 — Unione delle statistiche (base della sync tra dispositivi)

- Nicola vuole tenere sincronizzate statistiche e impostazioni tra telefono e due PC (uno in rete aziendale),
  soprattutto Orion (le anomalie registrate non si recuperano più). Soluzione usabile dalla community.
  In futuro userà OStats Sync (conosce gli sviluppatori): il trasporto deve restare intercambiabile.
- Fatto (PR #187, 0.3.204; correzione #188, 0.3.205: campi Orion vuoti non cancellano i noti, rapporti per firma): `src/engines/merge.ts`, unione record per record, pura, senza rete.
  Backup › Importa la usa (`importBackup(kv, text, mergeStored)`): prima sovrascriveva le chiavi intere.
  - Diario: per id + `dedupe`; riepilogo OGLight `ogl-expe/ogl-disc` tolto se una copia che lo contiene non ha tutti i rapporti propri di quel giorno.
  - Storico: per giorno, vince la lettura più tarda senza azzerare prodDay/fleet.
  - Orion: anomalie unite (`mergeEntry`: stato dall'ultima lettura, raccolte unite per at|wave, coordinate e primo avvistamento mai persi, expired+raccolte → collected); battaglie per id; carburante per at|coords|deut|mission; ledger per `at`; mult e ignored uniti.
  - Altre chiavi: vince il file (come prima).
- Deciso con Nicola: hosting Cloudflare Worker per un ponte con cifratura end-to-end (codice di sync, nessun account).
  NON costruito: è un servizio esterno nuovo (§1.9 consenso, §5 toleration) → area grigia, mai su main senza ok scritto di un ToolDev.
  In attesa di sapere se aspettare OStats Sync.
- Aperti: cancellazioni (un'anomalia cancellata a mano su un device riappare dopo l'unione: serve lo stato dell'ultima sync, solo per la sync);
  chiavi solo-dispositivo (`keys.touch`, `remind.desktop`) da non far viaggiare in una sync; dist a 1291574/1300000 byte.
