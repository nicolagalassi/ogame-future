# Orion: il valore della missione in un posto solo (1.35.14, #444)

- Causa: `flex-shrink: 0` sulla lista del gioco, che da sola andrebbe a capo; il valore aveva 3 forme scelte misurando (`fitRows`), la più stretta a 11 px.
- Ora `.fut-or-worth`: una forma, accanto a «Ricerca» (scanner) o al briefing (missioni). MSU sopra MSU/h, 17 px, larghezza fissa. Bozza C scelta da Nicola tra tre.
- La cifra dell'ordine scelto (navi, artefatti…) e la stiva delle consegne stanno in coda alle ricompense. Briefing su una riga anche in Missioni.
- Valore ignoto: «?» nello stesso posto.
- Controllo ripetibile: `bench.mjs cards` (`scripts/orion-cards.mjs` genera le card). 10.336 card, 0 difetti; la 1.35.13 ne dà 3.200 nel solo tema plancia.
- Altezze: scanner 195 px come prima; con 6-7 ricompense al massimo 8 px in più nel caso peggiore, con 5 o 8 meno; missioni 8-30 px in meno.

| Before | After | Why |
| --- | --- | --- |
| Tre forme, scelte dallo spazio | Una sola | Il valore si trova senza cercarlo |
| Cifre impilate a 11 px | 17 px | Si leggono anche sul telefono |
| «≈» in una colonna sua | Attaccato alla cifra | Non resta staccato con numeri corti |
| «Puoi lanciarla» nelle ricompense | Accanto al pulsante | Sta dove si decide |

Missioni: provate su card ricostruite, su s808 non ce n'erano in corso.
