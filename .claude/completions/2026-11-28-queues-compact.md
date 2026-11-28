# 2026-11-28 — Code in corso compatte, orario di fine nel cantiere (v0.3.188)

- Code in corso (Dashboard): una scheda per pianeta o luna, a 3 per riga, con entrambi i cantieri nella stessa scheda (Cantiere / Mecha). Ogni coda: tipo nel colore del gioco, cosa, tempo restante, barra, orario di fine, campanella.
- Scala unica delle barre decisa dalle code che finiscono entro 48 h; le più lunghe riempiono la barra e restano aperte a destra. Nome della scala accanto al titolo.
- `QueueItem.mecha` per il secondo cantiere (`time.ship_2nd`, come OGLight); un elemento del gioco viene letto una sola volta. L'id della campanella del primo cantiere non cambia.
- `formatEnd` in `src/core/format.ts`: «14:05», «sab 14:05», «12 dic 14:05», con l'anno solo se diverso.
- Pannello tech (edifici, ricerche, cantiere): il tempo prosegue con «→ orario di fine se avviata adesso»; nel tooltip la data completa.
- Verifica: test (372), pagina di prova a 1280 e 420 px. Da provare nel gioco: dati reali delle code e la durata del cantiere mecha nel pannello.
