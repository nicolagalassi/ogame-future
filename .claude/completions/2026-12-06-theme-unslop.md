# 2026-12-06 — Temi: passata unslop (1.13.2)

Richiesta di Nicola: «facciamo un giro sui temi con unslop per ottimizzare le grafiche». Direzione scelta: rifinitura, un solo dettaglio firma per tema.

## Cosa è cambiato
- `src/themes/index.ts`, solo valori:
  - Terminale: tolti bagliori (titoli, finestra, pulsante, scheda), scanline, sfumatura radiale, maiuscolo spaziato; riquadri a filo pieno invece che tratteggiati. Firma: prompt `> `.
  - Nebula: pulsante viola pieno (era viola→rosa), tolti ✦, bagliori, ombre colorate, nuvole rosa, sfocatura dello sfondo. Firma: chiarore viola a destra sulla fascia titolo + schede (stesso gradiente orizzontale nei due blocchi, quindi continuo).
  - Neon: finestra opaca (niente vetro né sfocature), fasce e riquadri a tinta piena, bordi sottili neutri, niente maiuscolo né bagliori su titoli, riquadri, righe e pulsante. Firma: solo la scheda attiva accesa.
- Descrizioni dei temi in it/en/fr/de.
- `dashboard/style.ts`: un titolo che è un pulsante («Investimenti più convenienti») resta sulla riga del segno del tema su telefono (prima il `>` restava solo).

## Verifiche
- Screenshot prima/dopo su PC (Dashboard, lista pianeti, tabella spiate, Impostazioni › Aspetto) e telefono 390px (Dashboard).
- `npm run check` verde; test dei temi 24/24 (contrasti invariati).

## Lasciato come suggerimento
- Neon: link viola `#C08BFF` accanto all'accento ciano.
- Terminale/Neon: riquadri con filo, DESIGN.md preferisce campi senza bordo (consentito dagli agganci).

## Seguito (1.13.3)
Nicola ha chiesto di correggere anche i due punti lasciati come suggerimento:
- Neon: link `#9CC9F5` (azzurro) al posto del viola `#C08BFF`.
- Terminale e Neon: niente filo sui riquadri (`zone-outline` tolto), le zone si staccano per colore come sulla Plancia. Su Neon la finestra è ora `#0B1124` pieno (era una sfumatura blu notte), così il passo verso i riquadri `#0F1730` si legge senza filo.
- Descrizione di Terminale senza «riquadri a filo» in quattro lingue.
