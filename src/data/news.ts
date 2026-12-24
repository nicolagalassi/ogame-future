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
        it: 'Il giro si ferma quando gli slot flotta sono tutti occupati, e ti dice quale era il corpo successivo.',
        en: 'The round stops when all fleet slots are taken, and tells you which body was next.',
        fr: 'Le tour s’arrête quand tous les emplacements de flotte sont occupés et indique quel astre était le suivant.',
        de: 'Die Runde hält an, wenn alle Flottenslots belegt sind, und nennt den nächsten Himmelskörper.',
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
  {
    version: '1.41.0',
    date: '2026-12-24',
    items: [
      ['better', {
        it: 'Il Diario è tutto nuovo: ogni scheda ha la stessa forma, il risultato a sinistra e i dettagli a destra, e la finestra non cambia più altezza.',
        en: 'The Journal is all new: every tab has the same layout, the result on the left and the details on the right, and the window keeps its height.',
        fr: "Le Journal fait peau neuve : chaque onglet a la même forme, le résultat à gauche et les détails à droite, et la fenêtre garde sa hauteur.",
        de: 'Das Tagebuch ist ganz neu: Jeder Reiter ist gleich aufgebaut, links das Ergebnis, rechts die Details, und das Fenster behält seine Höhe.',
      }],
    ],
  },
  {
    version: '1.40.4',
    date: '2026-12-24',
    items: [
      ['fix', {
        it: '«Sincronizza ora» non rilegge più tutti i dati in una volta: il controllo del giorno va avanti a pezzi, una pagina dopo l’altra.',
        en: '“Sync now” no longer reads all your data again in one go: the daily check goes on in pieces, page after page.',
        fr: '« Synchroniser » ne relit plus toutes les données d’un coup : le contrôle du jour avance par morceaux, page après page.',
        de: '„Jetzt synchronisieren“ liest nicht mehr alle Daten auf einmal neu: Die tägliche Prüfung läuft stückweise, Seite für Seite.',
      }],
    ],
  },
  {
    version: '1.40.3',
    date: '2026-12-24',
    items: [
      ['better', {
        it: 'Sincronizza più leggera: una spedizione nuova manda circa 2 kB invece di tutto il Diario. Vale anche per Orion e per lo storico.',
        en: 'Lighter sync: a new expedition sends about 2 kB instead of the whole Journal. The same goes for Orion and the history.',
        fr: 'Synchro plus légère : une nouvelle expédition envoie environ 2 Ko au lieu de tout le Journal. Pareil pour Orion et l’historique.',
        de: 'Leichterer Sync: Eine neue Expedition sendet etwa 2 kB statt des ganzen Journals. Das gilt auch für Orion und den Verlauf.',
      }],
      ['better', {
        it: 'Un dispositivo con una versione più vecchia riceve le novità una volta al giorno: aggiorna Future ovunque.',
        en: 'A device with an older version gets the news once a day: update Future everywhere.',
        fr: 'Un appareil avec une version plus ancienne reçoit les nouveautés une fois par jour : mets Future à jour partout.',
        de: 'Ein Gerät mit einer älteren Version erhält Neues einmal am Tag: Aktualisiere Future überall.',
      }],
    ],
  },
  {
    version: '1.40.2',
    date: '2026-12-24',
    items: [
      ['fix', {
        it: 'Sincronizza: se un dispositivo perde un dato, ora torna dagli altri invece di sparire ovunque. Le spedizioni registrate mentre arrivano dati non si perdono più.',
        en: 'Sync: if a device loses some data, it now comes back from the others instead of vanishing everywhere. Expeditions logged while data comes in are no longer lost.',
        fr: 'Synchro : si un appareil perd une donnée, elle revient des autres au lieu de disparaître partout. Les expéditions enregistrées pendant une réception ne se perdent plus.',
        de: 'Sync: Verliert ein Gerät Daten, kommen sie jetzt von den anderen zurück, statt überall zu verschwinden. Expeditionen, die beim Empfang erfasst werden, gehen nicht mehr verloren.',
      }],
      ['better', {
        it: 'Quello che cancelli su un altro dispositivo si può rimettere da Impostazioni, Sincronizza. Aggiorna Future su tutti i dispositivi.',
        en: 'What you delete on another device can be put back from Settings, Sync. Update Future on all your devices.',
        fr: 'Ce que tu supprimes sur un autre appareil peut être remis depuis Réglages, Synchro. Mets Future à jour sur tous tes appareils.',
        de: 'Was du auf einem anderen Gerät löschst, lässt sich in den Einstellungen unter Sync zurückholen. Aktualisiere Future auf allen Geräten.',
      }],
    ],
  },
  {
    version: '1.40.1',
    date: '2026-12-24',
    items: [
      ['better', {
        it: 'L’opzione che chiude il testo del gioco nella posta non è più nel Diario: la trovi in Impostazioni, Posta e spiate.',
        en: 'The option that folds the game’s text in the inbox is no longer in the Journal: find it in Settings, Inbox and spying.',
        fr: 'L’option qui replie le texte du jeu dans la messagerie n’est plus dans le Journal : elle est dans Réglages, « Messagerie et espionnage ».',
        de: 'Die Option, die den Spieltext im Postfach einklappt, ist nicht mehr im Tagebuch: Sie steht in den Einstellungen unter „Posteingang und Spionage“.',
      }],
    ],
  },
  {
    version: '1.40.0',
    date: '2026-12-24',
    items: [
      ['better', {
        it: 'Il Diario sotto il menu si legge a colpo d’occhio: il guadagno di oggi, una barra e ogni cifra con il suo nome.',
        en: 'The Journal under the menu reads at a glance: today’s gain, a bar, and every figure with its name.',
        fr: 'Le Journal sous le menu se lit d’un coup d’œil : le gain du jour, une barre et chaque chiffre avec son nom.',
        de: 'Das Tagebuch unter dem Menü ist auf einen Blick lesbar: der heutige Gewinn, ein Balken und jede Zahl mit ihrem Namen.',
      }],
      ['better', {
        it: 'In Impostazioni, Menu pianeti scegli cosa mostra guardando le anteprime: da dove arriva, quali risorse o rispetto a ieri.',
        en: 'In Settings, Planet menu you pick what it shows from previews: where it came from, which resources, or compared with yesterday.',
        fr: 'Dans Réglages, Menu des planètes, tu choisis ce qu’il montre avec des aperçus : d’où il vient, quelles ressources ou par rapport à hier.',
        de: 'In Einstellungen, Planetenmenü wählst du per Vorschau, was es zeigt: woher er kommt, welche Rohstoffe oder im Vergleich zu gestern.',
      }],
    ],
  },
  {
    version: '1.39.0',
    date: '2026-12-24',
    items: [
      ['better', {
        it: 'I Bersagli stanno sopra i pianeti, sempre in vista. In Impostazioni, Menu pianeti puoi rimetterli sotto il menu o spegnerli.',
        en: 'Targets now sit above the planets, always in sight. In Settings, Planet menu you can move them back under the menu or switch them off.',
        fr: 'Les Cibles sont au-dessus des planètes, toujours visibles. Dans Réglages, Menu des planètes, tu peux les remettre sous le menu ou les masquer.',
        de: 'Die Ziele stehen über den Planeten, immer im Blick. In Einstellungen, Planetenmenü kannst du sie wieder unter das Menü setzen oder ausblenden.',
      }],
      ['better', {
        it: 'Il Diario sotto il menu è più basso, anche con raid e Orion, e si può spegnere.',
        en: 'The Journal under the menu is shorter, raids and Orion included, and can be switched off.',
        fr: 'Le Journal sous le menu est moins haut, même avec les raids et Orion, et peut être masqué.',
        de: 'Das Tagebuch unter dem Menü ist niedriger, auch mit Raids und Orion, und lässt sich ausblenden.',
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
