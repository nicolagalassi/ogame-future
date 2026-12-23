# Orion, missioni: stesse scritte su ogni cartellino (1.35.15, #446)

- `fitTitles` toglieva «MSU per litio» e la parola della rarità ai titoli troppo larghi, card per card: rimossa. Nessuna misura decide più l'aspetto.
- Titolo: nome e matita su una riga, sotto livello, badge e stelle; se manca spazio il nome va a capo e le stelle scendono.
- `bench.mjs cards` ora usa le larghezze di Verdana (DejaVu Sans): qui Verdana non c'è e le misure della 1.35.14 erano su un carattere più stretto. Ha trovato «Ready to launch» al bordo: riquadro del valore da 192 a 206 px.
- Il controllo verifica anche scritte uguali su tutte le card, titolo mai tagliato né sotto il cartellino, matita accanto al nome.
