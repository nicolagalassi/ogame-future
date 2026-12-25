# Diagnostica: letture interrotte (1.46.1, 2026-12-25)

- `leavingPage` (core/errors) su `beforeunload`: per 10 s le richieste che non arrivano in fondo non sono errori.
- Prova con 6 modi di lasciare la pagina: Firefox rifiuta ogni lettura in corso (NetworkError/AbortError), Chrome nessuna. In Chrome «Failed to fetch» = connessione caduta o caricamento fermato.
- Ogni lettura fallita riporta `online/offline` e i secondi dall'apertura della pagina.
- Scelta di Nicola: niente nuovo tentativo automatico per bonus forme di vita e Mercante.
