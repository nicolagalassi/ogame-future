# Investimenti: livelli successivi uniti (0.3.75, PR #59)

- `groupSteps` (src/modules/dashboard/index.ts) unisce anche i passi consecutivi della stessa tecnologia sullo stesso pianeta (o account) con livelli contigui: una riga "8 → 10", costo sommato, giorni come intervallo.
- I due tipi di gruppo non si mescolano (catena su un pianeta vs. stesso livello su più pianeti); astrofisica esclusa.
- Chip: uno per pianeta, fatto se l'ultimo livello del gruppo su quel pianeta è fatto.
- Test: tests/dashboard.test.ts. Non provato in gioco (browser dev fermo alla lobby).
