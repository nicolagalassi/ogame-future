# Diario Orion: colonna sopra la tabella (1.43.3, #501)

- Causa: `.side` è `sticky` e in Chrome si fermava alla fine di tutto il foglio, non della sua riga; sotto, solo Orion ha la zona `.wide`.
- Correzione: `.side` e `.main` in una riga propria (`.pair`); `.wide` viene dopo.
- Prova: `node scripts/bench.mjs journal <dir>`, 11.025 viste, 840 con difetto prima, 0 dopo; le altre schede identiche al pixel.
