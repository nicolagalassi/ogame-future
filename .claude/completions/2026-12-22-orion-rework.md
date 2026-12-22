# 2026-12-22 — Orion ridisegnato (1.34.0, 1.35.0)

**Richiesta (Nicola):** «rework totale grafico più "cute"… il colpo d'occhio è tutto»; le schede non devono allungarsi («bisogna introdurre cose ma sfruttando gli spazi già presenti»); poi la panoramica delle missioni nello stesso stile, il Diario Orion, i colori degli esiti, le ondate.

**Fatto**
- 1.34.0 (PR #420): cartellino nel titolo (×valore, giudizio Eccellente/Buona/Discreta/Scarsa o classe S–C, ore di produzione col simbolo del litio); cifre nella riga delle ricompense; briefing su una riga; litio libero grande con il deposito come barra; «Classifica» a richiesta (`orion.board`); missioni con lo stesso cartellino; #419 (litio che resta dopo il riscatto). Tetto del file 1,9 MB (`Constraints-Approved`).
- 1.35.0: Diario Orion con giudizio a colori (per tipo e colonna «Resa»), schede al posto della tabella su finestra stretta (`@container`), ordine in un menu; esiti delle spedizioni colorati per significato (`OUTCOME_COLORS`); barra delle ondate accanto al cartellino delle missioni.

**Da sapere**
- Il giudizio (`shareTier`) sta in `src/engines/orion.ts`, condiviso da pagina e diario.
- Tutto ciò che Future aggiunge a una scheda ha la classe `fut-or-x` e si toglie insieme prima di ridisegnare; con l'occhio chiuso è nascosto da `html[data-fut-or-hidden]`.
- Le prove con il browser dev vanno fatte con la scheda di s808 in primo piano: in secondo piano requestAnimationFrame si ferma e Orion non ridisegna.
- Missioni completate e di consegna provate solo nei test (su s808 c'era una sola missione, di battaglia).
