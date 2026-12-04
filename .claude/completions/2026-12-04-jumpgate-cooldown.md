# 2026-12-04 — Ricarica del portale nella barra dei pianeti (0.3.234)

Richiesta di Nicola: dopo un salto, vedere il tempo di ripristino del portale della luna di partenza e di quella d'arrivo.

- `src/engines/jumpgate.ts` (nuovo): durata della ricarica con la formula di OGLight, 0.25·L² − 7.57·L + 67.34 minuti diviso la velocità flotta di guerra (livelli oltre il 15 contano come 15, dove la curva risale); timer per luna in `jumpgate.ready` (id luna → pronto alle, orologio locale), scaduti eliminati.
- `src/modules/fleet/jumpgate.ts`: avvolge `jumpgateDone` del gioco (la risposta al salto) senza sostituirlo: registra partenza e `targetMoon` prima, poi chiama sempre la funzione del gioco con i suoi argomenti (al successo il gioco porta alla luna d'arrivo). Agganciato al caricamento e di nuovo all'apertura del dialogo. Livello dal `data-jumpgatelevel` della luna nella lista pianeti, altrimenti dal livello 43 dell'ultima sincronizzazione.
- `src/modules/planet-menu`: sulla terza riga del pianeta, icona del portale e tempo «12:34» in blu che scende ogni secondo; la luna ha l'immagine grigia finché il portale è pronto (anche nella lista del gioco non allargata, con testo per i lettori di schermo). A zero sparisce da solo.
- i18n `planetMenu.gateWait` in it/en/fr/de. Test: `tests/jumpgate.test.ts`.
- Accanto ai voli in corso il tempo è in minuti («13m»), come lo spostamento del pianeta; la riga resta stretta (71px) e i voli possono restare raccolti in «+N».
- Verificato: npm run check; anteprima PC 1280 e telefono 390 (con voli in corso sulla stessa riga). NON provato in gioco: un salto è un'azione di Nicola. Ipotesi da confermare: formula, campo `targetMoon` e momento dell'aggancio (tutti da OGLight 5.4.2).

## Seguito (0.3.235)
- Nicola: il tempo nella terza riga era troppo piccolo e si confondeva. Ora è una linguetta blu attaccata a destra della riga (`placeGateTab`), fuori dalla barra. Se il banner è accanto (AGENTS.md §1.7), se lo schermo finisce prima o se qualcosa la copre, va sulla casella della luna, al posto delle cifre. Sul telefono (impaginazione a 980px) è sempre sulla luna.
- Corretto un `@media (hover: hover)` rimasto aperto dalla 0.3.227: sui touch spegneva tutte le regole successive della barra. Il test `tests/planet-menu-css.test.ts` controlla che le parentesi siano bilanciate.
