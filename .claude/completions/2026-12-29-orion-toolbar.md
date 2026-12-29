# Orion: i comandi del riquadro del litio restano dentro (1.57.1, issue 558)

- La riga andava a capo solo sotto i 640 px e il menu «Ordina» era largo quanto la voce più lunga: l'occhio usciva di 51 px (it, 121M).
- `orion/index.ts`: la riga va a capo a ogni larghezza, `field-sizing: content` sul menu (dove manca, si va a capo), barra del litio minimo 28 px, pulsanti con 7 px ai lati.
- Con l'ordine predefinito resta una riga sola in 4 lingue su PC; con le voci lunghe («Rarità…») i comandi vanno sotto.
- `bench.mjs cards` misura anche questa riga, con cifre corte e larghe, e crea i contenitori del gioco se l'account non ha mai scansionato.
