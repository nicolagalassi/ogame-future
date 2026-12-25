/**
 * What changed in each version, as the player reads it in the inbox's «Future» tab (modules/news).
 * Newest first, short, in the four languages of the interface. Add the new version's lines here with every release
 * that changes something the player sees, and drop the oldest: NEWS_MAX at most (git keeps the rest).
 */
export const NEWS_MAX = 10;
export type NewsKind = 'new' | 'better' | 'fix';
type Text = { it: string; en: string; fr: string; de: string };

export interface NewsEntry {
  version: string;
  /** Day of the release, YYYY-MM-DD. */
  date: string;
  items: [NewsKind, Text][];
}

export const NEWS: NewsEntry[] = [
  {
    version: '1.44.2',
    date: '2026-12-25',
    items: [
      ['better', {
        it: 'Tabella spionaggio: l’invio di un rapporto a OStats o PTRE parte subito al clic, anche con centinaia di rapporti.',
        en: 'Espionage table: sending a report to OStats or PTRE starts right on the click, even with hundreds of reports.',
        fr: 'Tableau d’espionnage : l’envoi d’un rapport à OStats ou PTRE part dès le clic, même avec des centaines de rapports.',
        de: 'Spionagetabelle: Ein Bericht geht sofort beim Klick an OStats oder PTRE, auch bei Hunderten von Berichten.',
      }],
      ['fix', {
        it: 'Scheda giocatore, «Orari»: se OStats non risponde, un altro clic riprova.',
        en: 'Player sheet, «Hours»: if OStats does not answer, another click tries again.',
        fr: 'Fiche joueur, « Heures » : si OStats ne répond pas, un autre clic réessaie.',
        de: 'Spielerkarte, „Stunden“: Antwortet OStats nicht, versucht es ein weiterer Klick erneut.',
      }],
    ],
  },
  {
    version: '1.44.1',
    date: '2026-12-24',
    items: [
      ['better', {
        it: 'Future parla come il gioco: pianeti e lune, ovunque. Nella pagina flotta il tasto dice «Salta pianeta» o «Salta luna», secondo dove sei.',
        en: 'Future speaks like the game: planets and moons, everywhere. On the fleet page the button says «Skip planet» or «Skip moon», depending on where you are.',
        fr: 'Future parle comme le jeu : planètes et lunes, partout. Sur la page flotte, le bouton dit « Sauter planète » ou « Sauter lune », selon où tu es.',
        de: 'Future spricht wie das Spiel: überall Planeten und Monde.',
      }],
    ],
  },
  {
    version: '1.44.0',
    date: '2026-12-24',
    items: [
      ['new', {
        it: 'Dashboard ridisegnata: in Riepilogo, Investimenti, Storico e Rottamatore il risultato sta sempre a sinistra e i dettagli a destra, e la finestra non cambia più altezza.',
        en: 'Dashboard redesigned: in Summary, Investments, History and Scrap the result is always on the left and the details on the right, and the window keeps its height.',
        fr: 'Tableau de bord redessiné : dans Résumé, Investissements, Historique et Ferrailleur, le résultat est toujours à gauche et les détails à droite, et la fenêtre garde sa hauteur.',
        de: 'Dashboard neu gestaltet: In Übersicht, Investitionen, Verlauf und Schrotthändler steht das Ergebnis immer links und die Details rechts, und das Fenster behält seine Höhe.',
      }],
    ],
  },
  {
    version: '1.43.4',
    date: '2026-12-24',
    items: [
      ['fix', {
        it: 'Dashboard: niente più testi tagliati, numeri scritti tutti allo stesso modo e grafici leggibili anche sul telefono.',
        en: 'Dashboard: no more cut texts, numbers all written the same way, and charts you can read on a phone too.',
        fr: 'Tableau de bord : plus de textes coupés, des nombres tous écrits de la même façon et des graphiques lisibles aussi sur téléphone.',
        de: 'Dashboard: keine abgeschnittenen Texte mehr, einheitlich geschriebene Zahlen und Diagramme, die auch am Handy lesbar sind.',
      }],
    ],
  },
  {
    version: '1.43.3',
    date: '2026-12-24',
    items: [
      ['fix', {
        it: 'Diario, scheda Orion: scorrendo, il riepilogo a sinistra non finisce più sopra la tabella delle anomalie.',
        en: 'Journal, Orion tab: when you scroll, the summary on the left no longer ends up over the table of anomalies.',
        fr: 'Journal, onglet Orion : en faisant défiler, le résumé à gauche ne passe plus par-dessus le tableau des anomalies.',
        de: 'Tagebuch, Reiter Orion: Beim Scrollen liegt die Übersicht links nicht mehr über der Tabelle der Anomalien.',
      }],
    ],
  },
  {
    version: '1.43.2',
    date: '2026-12-24',
    items: [
      ['better', {
        it: 'Mercante: quando l’import/export è disponibile, il tasto nel menu ha un contorno azzurro e si nota subito.',
        en: 'Merchant: while the import/export offer is waiting, its button in the menu has a light blue outline and stands out.',
        fr: 'Marchand : quand l’offre d’import/export est disponible, son bouton dans le menu a un contour bleu clair et se remarque tout de suite.',
        de: 'Händler: Solange das Import/Export-Angebot wartet, hat der Knopf im Menü einen hellblauen Rahmen und fällt sofort auf.',
      }],
    ],
  },
  {
    version: '1.43.1',
    date: '2026-12-24',
    items: [
      ['fix', {
        it: 'Pagina flotta: le spiegazioni dei tasti non finiscono più dietro «Ripeti» e «Salta».',
        en: 'Fleet page: the explanations of the buttons no longer end up behind «Repeat» and «Skip».',
        fr: 'Page flotte : les explications des boutons ne passent plus derrière « Répéter » et « Sauter ».',
        de: 'Flottenseite: Die Erklärungen der Knöpfe verschwinden nicht mehr hinter «Wiederholen» und «Auslassen».',
      }],
    ],
  },
  {
    version: '1.43.0',
    date: '2026-12-24',
    items: [
      ['better', {
        it: 'Pagina flotta ridisegnata: occupa circa la metà. Missioni sopra le navi, riserve e stiva sotto, il colore solo sulla missione in uso.',
        en: 'Fleet page redrawn: it takes about half the room. Missions above the ships, reserves and cargo below, colour only on the mission in use.',
        fr: 'Page flotte redessinée : elle prend environ moitié moins de place. Missions au-dessus des vaisseaux, réserves et fret en dessous, la couleur seulement sur la mission en cours.',
        de: 'Flottenseite neu gezeichnet: Sie braucht etwa halb so viel Platz. Aufträge über den Schiffen, Reserven und Laderaum darunter, Farbe nur beim aktiven Auftrag.',
      }],
    ],
  },
  {
    version: '1.42.0',
    date: '2026-12-24',
    items: [
      ['new', {
        it: 'Flotta: un avviso ti dice quando una flotta porta il deuterio sotto la tua riserva, per esempio per il carburante.',
        en: 'Fleet: a warning tells you when a fleet takes the deuterium below your reserve, for example because of the fuel.',
        fr: 'Flotte : un avertissement signale quand une flotte fait passer le deutérium sous votre réserve, par exemple à cause du carburant.',
        de: 'Flotte: Ein Hinweis zeigt, wenn eine Flotte das Deuterium unter deine Reserve bringt, etwa durch den Treibstoff.',
      }],
      ['better', {
        it: 'Il giro si ferma quando gli slot flotta sono tutti occupati, e ti dice quale era il pianeta o la luna successiva.',
        en: 'The round stops when all fleet slots are taken, and tells you which planet or moon was next.',
        fr: 'Le tour s’arrête quand tous les emplacements de flotte sont occupés et indique quel astre était le suivant.',
        de: 'Die Runde hält an, wenn alle Flottenslots belegt sind, und nennt den nächsten Planeten oder Mond.',
      }],
    ],
  },
  {
    version: '1.41.1',
    date: '2026-12-24',
    items: [
      ['fix', {
        it: 'Flotta: parte sempre quello che vedi. Cambiando risorse, navi o destinazione la flotta si prepara di nuovo, e il deuterio di riserva resta a casa a ogni velocità.',
        en: 'Fleet: what you see is what leaves. Change resources, ships or destination and the fleet is prepared again, and the deuterium reserve stays home at any speed.',
        fr: 'Flotte : ce que vous voyez est ce qui part. Si vous changez ressources, vaisseaux ou destination, la flotte est préparée à nouveau, et la réserve de deutérium reste sur place à toute vitesse.',
        de: 'Flotte: Es startet immer das, was du siehst. Änderst du Rohstoffe, Schiffe oder Ziel, wird die Flotte neu vorbereitet, und die Deuterium-Reserve bleibt bei jedem Tempo zu Hause.',
      }],
      ['better', {
        it: 'La flotta è pronta subito, anche con Ripeti, e «Ultima» ricorda le ore di stazionamento e di spedizione.',
        en: 'The fleet is ready at once, also with Repeat, and “Last” remembers the holding and expedition hours.',
        fr: 'La flotte est prête tout de suite, aussi avec Répéter, et « Dernière » retient les heures de stationnement et d’expédition.',
        de: 'Die Flotte ist sofort bereit, auch mit Wiederholen, und „Letzte“ merkt sich die Halte- und Expeditionsstunden.',
      }],
    ],
  },
];

/** Whether `a` is a later version than `b` (X.Y.Z). */
export function newerVersion(a: string, b: string): boolean {
  const pa = a.split('.').map(Number);
  const pb = b.split('.').map(Number);
  for (let i = 0; i < 3; i++) if ((pa[i] ?? 0) !== (pb[i] ?? 0)) return (pa[i] ?? 0) > (pb[i] ?? 0);
  return false;
}
