# 2026-12-07 — Tabella spiate: spiegazione in un tooltip, tasti più grandi (1.13.6)

Richiesta di Nicola: togliere il paragrafo di spiegazione sotto la tabella spiate e metterlo in un tooltip; ingrandire leggermente i tasti delle righe.

## Cosa è cambiato
- `messages/spy-table.ts`:
  - il paragrafo `spy.hint` sotto la tabella non c'è più;
  - nell'intestazione, a tabella aperta, c'è un'icona «?» (`.fut-sp-help`) con il testo come `title` e `aria-label`;
  - l'icona si raggiunge col tasto Tab (`tabindex=0`) e ha un contorno di focus;
  - i messaggi «nessuna spiata» restano come paragrafo.
- Tasti delle righe da 20 a 24px su ogni schermo (prima 24px solo su telefono e touch), icone da 14 a 16px.
- Colonna dei tasti a 128/102px: cinque o quattro tasti da 24 con spazi da 2, entrano senza tagli.
- `messages/style.ts`: tolta la regola touch che riportava i tasti a 24px, ora ridondante.

## Verifiche
- In gioco (Nicola connesso, pagina messaggi):
  - tasti 24×24, icone 16;
  - colonna dei tasti 128/128;
  - righe alte 24px;
  - nessun `.fut-sp-note`;
  - il tooltip contiene il testo.
- Screenshot su PC e in emulazione telefono 390px con touch.
- `npm run check` verde.

## Limite
Su telefono il tooltip non appare (non c'è passaggio del mouse): il testo resta leggibile con un lettore di schermo o da tastiera.
