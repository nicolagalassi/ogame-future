# Pianifica: costo in Pacchetti Metallo (1.10.0)

- Richiesta di Nicola: «joint venture con OValue», cioè quanto costa una struttura in pacchetti di metallo con la produzione attuale, a 3:2:1.
- Regola presa da OValue (Pack Exchange, `~/Project/ovalue/src/views/PackCalc.vue`): un Pacchetto Metallo vale un giorno di produzione di metallo dell'account; pacchetti = MSU(costo, 3:2:1) / metallo al giorno.
- `engines/account.ts`: `metalPackages(cost, metalPerDay)` e `metalPerDay(snapshot)` (somma `production.metal` di tutti i corpi × 24, null senza sync).
- `modules/tech/index.ts`: `packChip` in fondo alla riga dei chip, per livelli (intervallo scelto) e per navi/difese (quantità). Sotto 10 una cifra decimale, sopra interi, sotto 0,05 «<0,1». Tooltip con MSU e valore di un pacchetto. Tolta la copia locale di `msu`.
- `main.ts`: `metalPerDay: () => metalPerDay(snapshot)` nelle opzioni del pannello.
- Testi `tech.packsShort` / `tech.packs` nelle 4 lingue; nessun nome di altri tool nell'interfaccia.
- Provato in gioco (s808, miniera di metallo 45→46: «9,1 pacchetti»), screenshot PC e telefono 390px.
- Coordinato con theme-36 (che aveva toccato `tech/style.ts`, PR #257): niente sovrapposizioni.
- 1.11.3 (Nicola, 2026-12-06): accanto al totale, i pacchetti che mancano sul pianeta («9,1 pacchetti · ne mancano 8,9»), dalla colonna «Mancano»; niente se manca nulla o le risorse non sono lette.
