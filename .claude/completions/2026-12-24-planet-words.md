# Pianeti e lune, non «corpi» (1.44.1)

Tolto «corpo/body/corps/Körper» da tutti i testi in 4 lingue, novità e guida del sito compresi.

- Parole: «pianeta» o «luna» quando si sa dove sei, «pianeti e lune» dove contano entrambi, «qui» dove basta.
- `tests/i18n.test.ts` fallisce se la parola torna in un testo o in una novità.
- I nomi interni nel codice (`bodyId`, `skipBodies`) restano: non si leggono nel gioco e cambiarli toccherebbe i dati salvati.
