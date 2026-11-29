# Regole ricavate da OGLight

OGLight 5.4.3 è tollerato. Queste regole emergono dal suo codice e valgono anche per Future, in aggiunta ad [AGENTS.md](../AGENTS.md).

1. **Fetch solo al caricamento pagina.** Nessun polling. Future va oltre: `accountInfo` una sola volta per sessione (AGENTS.md §4.1).
2. **Sync manuale:** l'aggiornamento forzato parte solo da un click del giocatore.
3. **Un click, un invio.** Anche le code di sonde nascono da click distinti.
4. **Notifiche solo su richiesta, per singola flotta,** attivate a mano dal giocatore.
5. **Salvataggio a giocatore inattivo** (10 secondi senza input).
6. **Nessuna UI alternativa:** si arricchiscono le pagine del gioco, non si sostituiscono.
7. **Servizi esterni dichiarati:** nessun dato esce dal PC senza consenso esplicito.

8. **Mercante colorato con l'import/export disponibile** (riferito da Nicola il 2026-11-23, **non verificato** nel codice di OGLight): l'etichetta «Mercante» del menu del gioco si colora di azzurro finché l'offerta del giorno è da usare. In Future cambia solo il colore del testo, ciano acceso con un leggero alone (classe su `<body>` e foglio di stile di Future), mai l'elemento del gioco; lo stato viene da `importExportInfo` letto una volta per sessione (come OGame Infinity). AGENTS.md §1.7 protegge il Mercante: segnata come area grigia nel codice.

9. **Flotte in volo per pianeta e attacchi evidenziati** (chiesto da Nicola il 2026-11-26, **non verificato** nel codice di OGLight se OGLight legga l'elenco eventi con una propria richiesta): Future legge la tabella eventi del gioco (`page=componentOnly&component=eventList&ajax=1`) **una volta al caricamento della pagina** (guard 'page-load', non prima di 10 s dalla lettura precedente, mai a timer), come già fa per le code di produzione (AGENTS.md §4); se la tabella è già aperta nella pagina la legge dal DOM senza chiamate. Il menu pianeti colora il corpo attaccato/spiato: nessuna notifica, nessun suono (§1.4). `src/data/events.ts`.

10. **PTRE con la team key** (chiesto da Nicola il 2026-11-27): solo le funzioni che OGLight ha nella tabella di compatibilità di PTRE, nessun invio senza key, chiamate con la key solo da click (fase 2, invii durante la navigazione, dietro un interruttore spento di default). Dettagli e fasi in [PTRE.md](PTRE.md).

11. **Scheda giocatore al posto del tooltip del gioco sul nome in galassia** (chiesto da Nicola il 2026-11-27; OGLight sostituisce il contenuto dello stesso tooltip con il suo specchietto): Future toglie la classe `tooltipRel` dal nome e spegne il tooltip già agganciato (`_tippy.disable()`); le azioni del tooltip del gioco (scrivi, amicizia…) vengono copiate nella scheda di Future, cliccabili, così nessuna funzione del gioco sparisce. `src/modules/player-card`, `quietGameTooltip` in `src/modules/galaxy`.

12. **Menu pianeti come destinazione e missione di default nella pagina flotta** (chiesto da Nicola il 2026-11-29, **non verificato** nel codice di OGLight; la missione di default sì: `options.defaultMission: 3` nell'export di OGLight): con navi scelte o Trasporto/Schiera acceso, un clic su un altro pianeta o luna del menu lo imposta come destinazione invece di aprirlo (Ctrl/Cmd/Maiusc/Alt o tasto centrale aprono il pianeta come sempre). In pagina 1 cambia solo l'oggetto del modulo del gioco, nessuna richiesta; in pagina 2 si sceglie la voce del menu scorciatoie del gioco (`#slbox`), che controlla il bersaglio come quando lo sceglie il giocatore. Navi scelte a mano e nient'altro: la destinazione diventa la luna del pianeta (il pianeta dalla luna) con la missione scelta nelle impostazioni (Trasporto di default, Schieramento o spenta). Mai sopra un bersaglio con cui la pagina è stata aperta (galassia, tabella spiate, Ripeti). Segnata come area grigia nel codice (cambia cosa fa un clic sul menu del gioco in questa pagina). `watchPlanetPick`, `watchDefaultMission` in `src/modules/fleet/index.ts`.

Da verificare con un ToolDev prima di copiarle: "Repeat x" sulla coda e la pulizia automatica dei report.
