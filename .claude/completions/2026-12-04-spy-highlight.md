# Tabella spiate: righe fitte ed evidenza a soglie (1.3.0)

- Righe 22px su PC (pulsanti 20px, bandierina 18px); su telefono e touch restano 28px/24px.
- `src/modules/messages/spy-highlight.ts`: soglie per Bottino e Flotta (`spy.highlight`), lettura validata,
  `tierFor` (soglia più alta raggiunta, flotta nascosta mai). Palette `HIGHLIGHT_COLORS` in `core/sheet.ts`.
- Cella evidenziata: fondo tinto 26%, barra di 2px sotto, testo chiaro; sostituisce il colore `warm`.
- Impostazioni › Posta e spiate: gruppo «Evidenza nella tabella spiate», soglia + 6 colori + togli, max 3.
- `parseAmount` accetta anche `b`/`bn` e `t`.
- Provato in gioco (s808-en) su PC 1400px e telefono 390px; test in spy-panel, settings, fleet.
