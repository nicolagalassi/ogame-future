# Telefono: menu pianeti allargabile, niente banda bianca (0.3.106, PR #90)
- Telefono = pagina 980px senza meta viewport; il banner skyscraper parte a ~991px, già fuori schermo.
- `canWiden` ora accetta la vista affiancata se il banner è già oltre il bordo, e lo misura senza lo shift di Future (prima al ridisegno lo contava due volte).
- Sfondo: `html { background-color: #030408 }` in planet-menu/style.ts, come OGLight (il gioco dipinge solo body; Chrome Android lasciava bianca l'eccedenza). Il primo tentativo (riempitivo JS, #90) è stato sostituito in #91, 0.3.107.
- Verifica: emulazione mobile via CDP con banner finto 160x600 (script nello scratchpad, non nel repo).
