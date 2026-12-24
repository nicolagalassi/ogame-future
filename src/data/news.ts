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
  {
    version: '1.38.0',
    date: '2026-12-24',
    items: [
      ['new', {
        it: 'I link utili hanno una pagina tutta loro nella Dashboard, scheda Link, con un disegno per ogni sito e per ogni specie. Nei Bersagli restano solo i giocatori.',
        en: 'Useful links have a page of their own in the Dashboard, Links tab, with a drawing for each site and species. Targets now holds only players.',
        fr: 'Les liens utiles ont leur propre page dans le Dashboard, onglet Liens, avec un dessin par site et par espèce. Les Cibles ne gardent que les joueurs.',
        de: 'Die nützlichen Links haben eine eigene Seite im Dashboard, Tab Links, mit einer Zeichnung je Seite und Spezies. Bei den Zielen stehen nur noch Spieler.',
      }],
    ],
  },
  {
    version: '1.37.1',
    date: '2026-12-24',
    items: [
      ['better', {
        it: 'Menu dei pianeti: le due grandezze in più sono più misurate, +10% e +20%.',
        en: 'Planet menu: the two larger sizes are gentler, +10% and +20%.',
        fr: 'Menu des planètes : les deux grandes tailles sont plus mesurées, +10 % et +20 %.',
        de: 'Planetenmenü: Die zwei größeren Stufen sind dezenter, +10 % und +20 %.',
      }],
    ],
  },
  {
    version: '1.37.0',
    date: '2026-12-24',
    items: [
      ['new', {
        it: 'Riepilogo delle risorse ridisegnato e più basso: barra, tessere, nastro o la tabella di prima, anche sopra i pianeti. Si sceglie in Impostazioni, Menu pianeti.',
        en: 'The resource summary is redrawn and shorter: bar, tiles, ribbon or the old table, also above the planets. Choose it in Settings, Planet menu.',
        fr: 'Le résumé des ressources est redessiné et moins haut : barre, tuiles, ruban ou l\'ancien tableau, aussi au-dessus des planètes. À choisir dans Réglages, Menu des planètes.',
        de: 'Die Rohstoffübersicht ist neu gezeichnet und niedriger: Balken, Kacheln, Band oder die alte Tabelle, auch über den Planeten. Wählbar in Einstellungen, Planetenmenü.',
      }],
      ['new', {
        it: 'Menu dei pianeti più grande per chi vede poco: due grandezze in più, alto contrasto e la colonna del piano che si può nascondere.',
        en: 'A larger planet menu for whoever finds it small: two more sizes, high contrast, and a plan column you can hide.',
        fr: 'Menu des planètes plus grand pour mieux voir : deux tailles de plus, contraste élevé et colonne du plan masquable.',
        de: 'Größeres Planetenmenü für bessere Lesbarkeit: zwei weitere Größen, hoher Kontrast und eine ausblendbare Plan-Spalte.',
      }],
    ],
  },
  {
    version: '1.36.5',
    date: '2026-12-24',
    items: [['fix', {
      it: 'Menu dei pianeti: sul telefono il tocco apre solo il pianeta, i dettagli di flotte e trasferimenti si aprono e si chiudono con un tocco, niente più cifre tagliate né «+-».',
      en: 'Planet menu: on a phone a tap only opens the planet, the details of fleets and relocations open and close with a tap, no more cut figures or «+-».',
      fr: 'Menu des planètes : sur téléphone, toucher n\'ouvre que la planète, les détails des flottes et déplacements s\'ouvrent et se ferment au toucher, plus de chiffres coupés ni de « +- ».',
      de: 'Planetenmenü: Am Handy öffnet ein Tippen nur den Planeten, Details zu Flotten und Umsiedlungen gehen per Tippen auf und zu, keine abgeschnittenen Zahlen und kein «+-» mehr.',
    }]],
  },
  {
    version: '1.36.4',
    date: '2026-12-24',
    items: [['new', {
      it: 'Menu dei pianeti: sotto Produzione e Piano leggi quanti pianeti hai su quelli possibili e quanti ne puoi ancora colonizzare.',
      en: 'Planet menu: under Production and Plan you read how many planets you have out of those allowed, and how many you can still colonise.',
      fr: 'Menu des planètes : sous Production et Plan, tu vois combien de planètes tu as sur celles possibles et combien il en reste à coloniser.',
      de: 'Planetenmenü: Unter Produktion und Plan steht, wie viele Planeten du von den möglichen hast und wie viele noch frei sind.',
    }]],
  },
];

/** Whether `a` is a later version than `b` (X.Y.Z). */
export function newerVersion(a: string, b: string): boolean {
  const pa = a.split('.').map(Number);
  const pb = b.split('.').map(Number);
  for (let i = 0; i < 3; i++) if ((pa[i] ?? 0) !== (pb[i] ?? 0)) return (pa[i] ?? 0) > (pb[i] ?? 0);
  return false;
}
