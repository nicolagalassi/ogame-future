/**
 * What changed in each version, as the player reads it in the inbox's «Future» tab (modules/news).
 * Newest first; a few versions back, short, in the four languages of the interface. Add the new version's lines
 * here with every release that changes something the player sees.
 */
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
    version: '1.35.15',
    date: '2026-12-23',
    items: [['fix', {
      it: 'Orion, missioni in corso: rarità e cartellino hanno le stesse scritte su tutte le card, e la matita torna accanto al nome.',
      en: 'Orion, missions under way: rarity and tag carry the same words on every card, and the pencil is back beside the name.',
      fr: 'Orion, missions en cours : la rareté et l\'étiquette ont les mêmes mots sur toutes les cartes, et le crayon revient à côté du nom.',
      de: 'Orion, laufende Missionen: Seltenheit und Schild tragen auf allen Karten dieselben Wörter, und der Stift steht wieder neben dem Namen.',
    }]],
  },
  {
    version: '1.35.14',
    date: '2026-12-23',
    items: [['fix', {
      it: 'Orion: il valore di una missione (MSU, MSU/h e se puoi lanciarla) sta sempre nello stesso punto, in cifre grandi, e le ricompense si vedono tutte anche quando sono tante.',
      en: 'Orion: what a mission is worth (MSU, MSU/h and whether you can launch it) is always in the same place, in large figures, and all the rewards show even when there are many.',
      fr: 'Orion : la valeur d\'une mission (MSU, MSU/h et si vous pouvez la lancer) est toujours au même endroit, en grands chiffres, et toutes les récompenses se voient même quand il y en a beaucoup.',
      de: 'Orion: Der Wert einer Mission (MSU, MSU/h und ob du sie starten kannst) steht immer an derselben Stelle, in großen Ziffern, und alle Belohnungen sind zu sehen, auch wenn es viele sind.',
    }]],
  },
  {
    version: '1.35.13',
    date: '2026-12-23',
    items: [['better', {
      it: 'Pagine più leggere, soprattutto sul telefono: Future fa meno lavoro a ogni pagina e non la ferma più a lungo mentre si disegna.',
      en: 'Lighter pages, above all on a phone: Future does less work on every page and no longer holds it up for long while it draws.',
      fr: 'Pages plus légères, surtout sur téléphone : Future travaille moins à chaque page et ne la bloque plus longtemps pendant son affichage.',
      de: 'Leichtere Seiten, vor allem auf dem Handy: Future arbeitet auf jeder Seite weniger und hält sie beim Zeichnen nicht mehr lange auf.',
    }]],
  },
  {
    version: '1.35.12',
    date: '2026-12-22',
    items: [['fix', {
      it: 'Sincronizzazione: al login il gioco non resta più fermo, i dati degli altri dispositivi si vedono già dalla pagina dopo e, se cambi pagina prima della fine, riprende da dove era.',
      en: 'Sync: the game no longer hangs after login, data from your other devices shows from the next page, and a sync you leave halfway picks up where it was.',
      fr: 'Synchronisation : le jeu ne se fige plus à la connexion, les données de vos autres appareils apparaissent dès la page suivante et une synchronisation interrompue reprend où elle en était.',
      de: 'Synchronisierung: Das Spiel hängt nach dem Login nicht mehr, Daten deiner anderen Geräte erscheinen ab der nächsten Seite, und ein unterbrochener Abgleich macht dort weiter, wo er war.',
    }]],
  },
  {
    version: '1.35.11',
    date: '2026-12-22',
    items: [['better', {
      it: 'Il benvenuto dice quando i dati escono dal browser: solo se attivi la sincronizzazione o un servizio di squadra.',
      en: 'The welcome says when data leaves the browser: only if you turn on sync or a team service.',
      fr: 'L\'accueil dit quand les données quittent le navigateur : seulement si vous activez la synchronisation ou un service d\'équipe.',
      de: 'Die Begrüßung sagt, wann Daten den Browser verlassen: nur wenn du die Synchronisierung oder einen Team-Dienst einschaltest.',
    }]],
  },
  {
    version: '1.35.10',
    date: '2026-12-22',
    items: [['fix', {
      it: 'Classifica di Orion: la barra mostra il valore per cui stai ordinando (MSU/h di missione, metallo, navi…), non sempre gli MSU per litio.',
      en: 'Orion ranking: the bar shows the figure you are sorting by (MSU per mission hour, metal, ships…), not always MSU per lithium.',
      fr: 'Classement d\'Orion : la barre montre la valeur du tri choisi (MSU/h de mission, métal, vaisseaux…), pas toujours les MSU par lithium.',
      de: 'Orion-Rangliste: Der Balken zeigt den Wert, nach dem du sortierst (MSU/h Mission, Metall, Schiffe…), nicht immer MSU pro Lithium.',
    }]],
  },
  {
    version: '1.35.9',
    date: '2026-12-22',
    items: [['better', {
      it: 'Scanner di Orion: le anomalie in corso stanno subito sotto il litio libero, con il totale da tenere da parte, e prima della classifica. Un tocco sul riquadro la conta o la esclude.',
      en: 'Orion scanner: the anomalies under way sit right under the free lithium, with the total held back, and before the ranking. A tap on the tile counts one or leaves it out.',
      fr: 'Scanner d\'Orion : les anomalies en cours sont juste sous le lithium libre, avec le total à garder, et avant le classement. Un appui sur la case la compte ou l\'exclut.',
      de: 'Orion-Scanner: Die laufenden Anomalien stehen direkt unter dem freien Lithium, mit der zurückgehaltenen Summe, und vor der Rangliste. Ein Tippen auf die Kachel zählt sie mit oder nimmt sie aus.',
    }]],
  },
  {
    version: '1.35.8',
    date: '2026-12-22',
    items: [['better', {
      it: 'Diario Orion: il bilancio ha i colori dello scanner. La resa sul suo cartellino con il litio speso, una barra che dice da dove arriva il guadagno, i simboli delle risorse accanto alle cifre.',
      en: 'Orion journal: the balance has the scanner\'s colours. The yield on its tag with the lithium spent, a bar that says where the gain came from, the resources\' symbols beside the figures.',
      fr: 'Journal Orion : le bilan a les couleurs du scanner. Le rendement sur son étiquette avec le lithium dépensé, une barre qui dit d\'où vient le gain, les symboles des ressources à côté des chiffres.',
      de: 'Orion-Tagebuch: Die Bilanz hat die Farben des Scanners. Der Ertrag auf seinem Schild mit dem ausgegebenen Lithium, ein Balken, der zeigt, woher der Gewinn kommt, die Symbole der Ressourcen neben den Zahlen.',
    }]],
  },
  {
    version: '1.35.7',
    date: '2026-12-22',
    items: [['fix', {
      it: 'Orion, missioni: nome, livello e stelle restano interi anche con molte ondate. Le ondate sono ora una barra sottile sotto il cartellino.',
      en: 'Orion, missions: name, level and stars stay whole even with many waves. The waves are now a thin bar under the tag.',
      fr: 'Orion, missions : le nom, le niveau et les étoiles restent entiers même avec beaucoup de vagues. Les vagues sont maintenant une barre fine sous l\'étiquette.',
      de: 'Orion, Missionen: Name, Stufe und Sterne bleiben auch bei vielen Wellen vollständig. Die Wellen sind jetzt ein schmaler Balken unter dem Schild.',
    }]],
  },
  {
    version: '1.35.6',
    date: '2026-12-22',
    items: [['new', {
      it: 'Orion: dopo 3 riscatti di un tipo di anomalia, le sue schede con navi valgono quanto hai ricevuto davvero (il riscatto tipico) e non più la stima dall\'offerta. Il massimo teorico ne tiene conto: la Missione Caos, che paga circa il doppio di quanto promette, lo alza.',
      en: 'Orion: after 3 claims of an anomaly type, its cards with ships are worth what you really received (the typical claim), no longer the estimate from the offer. The theoretical best counts it: the Chaos Mission, which pays about twice what it promises, raises it.',
      fr: 'Orion : après 3 rachats d\'un type d\'anomalie, ses cartes avec vaisseaux valent ce que tu as vraiment reçu (le rachat typique), et non plus l\'estimation de l\'offre. Le maximum théorique en tient compte : la Mission Chaos, qui paie environ le double de ce qu\'elle promet, le relève.',
      de: 'Orion: Nach 3 Einlösungen eines Anomalietyps sind seine Karten mit Schiffen so viel wert, wie du wirklich erhalten hast (die typische Einlösung), nicht mehr die Schätzung aus dem Angebot. Das theoretische Maximum berücksichtigt es: Die Chaos-Mission, die etwa das Doppelte des Versprochenen zahlt, hebt es an.',
    }], ['fix', {
      it: 'Scanner Orion: anche sulle schede strette la riga delle ricompense resta una sola. Il totale e l\'MSU/h si mettono uno sopra l\'altro.',
      en: 'Orion scanner: on narrow cards too the rewards row stays on one line. The total and the MSU/h stack one above the other.',
      fr: 'Scanner Orion : même sur les cartes étroites la ligne des récompenses reste sur une seule ligne. Le total et le MSU/h se placent l\'un au-dessus de l\'autre.',
      de: 'Orion-Scanner: Auch auf schmalen Karten bleibt die Belohnungszeile einzeilig. Summe und MSU/h stehen übereinander.',
    }]],
  },
  {
    version: '1.35.5',
    date: '2026-12-22',
    items: [['fix', {
      it: 'Scanner Orion: con ricompense lunghe la riga resta una sola. Le cifre del gioco non si sovrappongono più, e se manca spazio «Puoi lanciarla» diventa solo la spunta verde.',
      en: 'Orion scanner: with long rewards the row stays on one line. The game\'s figures no longer overlap, and with no room «You can launch it» becomes the green tick alone.',
      fr: 'Scanner Orion : avec de longues récompenses la ligne reste sur une seule ligne. Les chiffres du jeu ne se chevauchent plus, et faute de place « Vous pouvez la lancer » devient la coche verte seule.',
      de: 'Orion-Scanner: Bei langen Belohnungen bleibt die Zeile einzeilig. Die Zahlen des Spiels überlappen sich nicht mehr, und ohne Platz wird «Kann gestartet werden» zum grünen Haken allein.',
    }]],
  },
  {
    version: '1.35.4',
    date: '2026-12-22',
    items: [['fix', {
      it: 'Diario Orion: il litio pagato per riscattare torna nel conto, anche per i riscatti passati. Il resoconto arriva quando le ricompense raggiungono il pianeta, mezz\'ora dopo, e Future non lo abbinava più al riscatto: mancavano la resa e il bilancio era troppo alto.',
      en: 'Orion journal: the lithium paid to claim is counted again, past claims included. The report comes when the rewards reach the planet, half an hour later, and Future no longer matched it to the claim: the yield was missing and the balance too high.',
      fr: 'Journal Orion : le lithium payé pour réclamer est de nouveau compté, réclamations passées comprises. Le rapport arrive quand les récompenses atteignent la planète, une demi-heure plus tard, et Future ne le reliait plus à la réclamation : le rendement manquait et le bilan était trop haut.',
      de: 'Orion-Tagebuch: Das zum Einlösen gezahlte Lithium wird wieder gezählt, auch für frühere Einlösungen. Der Bericht kommt, wenn die Belohnungen den Planeten erreichen, eine halbe Stunde später, und Future ordnete ihn der Einlösung nicht mehr zu: Der Ertrag fehlte und die Bilanz war zu hoch.',
    }]],
  },
  {
    version: '1.35.3',
    date: '2026-12-22',
    items: [['better', {
      it: 'Tabella spiate: sull\'età trovi anche l\'ora in cui il pianeta torna a 15, cioè 15 minuti dopo lo spionaggio (passandoci sopra, o nella riga aperta).',
      en: 'Spy table: the age also shows when the planet is back to 15, 15 minutes after the report (on hover, or in the opened row).',
      fr: 'Tableau d\'espionnage : l\'âge montre aussi quand la planète revient à 15, 15 minutes après le rapport (au survol, ou dans la ligne ouverte).',
      de: 'Spionagetabelle: Das Alter zeigt auch, wann der Planet wieder bei 15 ist, 15 Minuten nach dem Bericht (beim Überfahren oder in der geöffneten Zeile).',
    }]],
  },
  {
    version: '1.35.2',
    date: '2026-12-22',
    items: [['better', {
      it: 'Tabella spiate: le razzie successive contano anche i Pathfinder, e sull\'età trovi l\'ora esatta dello spionaggio (passandoci sopra, o nella riga aperta).',
      en: 'Spy table: the next raids count Pathfinders too, and the age shows the exact time of the report (on hover, or in the opened row).',
      fr: 'Tableau d\'espionnage : les pillages suivants comptent aussi les éclaireurs, et l\'âge montre l\'heure exacte du rapport (au survol, ou dans la ligne ouverte).',
      de: 'Spionagetabelle: Die nächsten Raubzüge zählen auch Pathfinder, und das Alter zeigt die genaue Uhrzeit des Berichts (beim Überfahren oder in der geöffneten Zeile).',
    }]],
  },
  {
    version: '1.35.1',
    date: '2026-12-22',
    items: [['better', {
      it: 'Orion: gli MSU all\'ora della missione tornano sempre accanto al totale, e la rarità ha una sua targhetta con le gemme e la parola (comune, rara…), anche nella classifica.',
      en: 'Orion: the mission\'s MSU per hour is back beside the total at all times, and the rarity has a badge of its own with gems and its word (common, rare…), in the ranking too.',
      fr: 'Orion : les MSU par heure de mission reviennent toujours à côté du total, et la rareté a son propre badge avec gemmes et mot (commune, rare…), aussi dans le classement.',
      de: 'Orion: Die MSU pro Missionsstunde stehen wieder immer neben der Summe, und die Seltenheit hat ein eigenes Abzeichen mit Edelsteinen und Wort (häufig, selten…), auch in der Rangliste.',
    }]],
  },
  {
    version: '1.35.0',
    date: '2026-12-22',
    items: [
      ['better', {
        it: 'Diario Orion: ogni tipo e ogni anomalia mostrano la resa per litio nel colore del giudizio, come nello scanner; sul telefono le anomalie sono schede leggibili invece di una tabella da scorrere.',
        en: 'Orion journal: each type and each anomaly shows its yield per lithium in the verdict\'s colour, as in the scanner; on a phone the anomalies are readable cards instead of a table to scroll.',
        fr: 'Journal Orion : chaque type et chaque anomalie montrent leur rendement par lithium dans la couleur du verdict, comme dans le scanner ; sur téléphone, les anomalies sont des cartes lisibles au lieu d\'un tableau à faire défiler.',
        de: 'Orion-Tagebuch: Jeder Typ und jede Anomalie zeigt den Ertrag pro Lithium in der Farbe des Urteils, wie im Scanner; auf dem Handy sind die Anomalien lesbare Karten statt einer Tabelle zum Scrollen.',
      }],
      ['better', {
        it: 'Esiti delle spedizioni colorati per significato: guadagni in tinte fredde, perdite in rosso dal ritardo al buco nero.',
        en: 'Expedition outcomes coloured by meaning: gains in cool colours, losses in red from a delay to a black hole.',
        fr: 'Résultats d\'expédition colorés selon leur sens : gains en couleurs froides, pertes en rouge du retard au trou noir.',
        de: 'Expeditionsergebnisse nach Bedeutung gefärbt: Gewinne in kühlen Farben, Verluste in Rot von der Verspätung bis zum Schwarzen Loch.',
      }],
      ['fix', {
        it: 'Orion: i cartellini sono nitidi (prendevano l\'ombra del titolo del gioco) e nella classifica le ricompense non finiscono più sotto le ore.',
        en: 'Orion: the tags are crisp (they took the game title\'s shadow) and in the ranking the rewards no longer run under the hours.',
        fr: 'Orion : les étiquettes sont nettes (elles prenaient l\'ombre du titre du jeu) et dans le classement les récompenses ne passent plus sous les heures.',
        de: 'Orion: Die Etiketten sind scharf (sie übernahmen den Schatten des Spieltitels) und in der Rangliste laufen die Belohnungen nicht mehr unter die Stunden.',
      }],
      ['new', {
        it: 'Missioni Orion: accanto al cartellino una barra con le ondate combattute e quella in arrivo.',
        en: 'Orion missions: beside the tag, a bar with the waves fought and the one on its way.',
        fr: 'Missions Orion : à côté de l\'étiquette, une barre avec les vagues combattues et celle qui arrive.',
        de: 'Orion-Missionen: neben dem Etikett ein Balken mit den bekämpften Wellen und der kommenden.',
      }],
    ],
  },
  {
    version: '1.34.0',
    date: '2026-12-22',
    items: [
      ['new', {
        it: 'Orion ridisegnato: ogni anomalia ha un cartellino colorato con quanto rende per litio, un giudizio in una parola e le ore di produzione che la ripagano; «Puoi lanciarla» si legge accanto alle ricompense. Le schede non sono più lunghe di quelle del gioco.',
        en: 'Orion redesigned: each anomaly has a coloured tag with its value per lithium, a one-word verdict and the hours of production that pay it back; «Ready to launch» sits beside the rewards. The cards are no longer than the game\'s.',
        fr: 'Orion redessiné : chaque anomalie a une étiquette colorée avec sa valeur par lithium, un verdict en un mot et les heures de production qui la remboursent ; « Prête à lancer » se lit à côté des récompenses. Les cartes ne sont pas plus longues que celles du jeu.',
        de: 'Orion neu gestaltet: Jede Anomalie hat ein farbiges Etikett mit ihrem Wert pro Lithium, einem Urteil in einem Wort und den Produktionsstunden, die sie zurückzahlen; «Startbereit» steht neben den Belohnungen. Die Karten sind nicht länger als die des Spiels.',
      }],
      ['new', {
        it: 'Pulsante «Classifica» nello scanner: tutte le offerte a confronto in poche righe, con barra del valore, ricompense in breve e ore; un clic porta alla scheda.',
        en: '«Ranking» button in the scanner: every offer side by side in a few rows, with a value bar, the rewards in short and the hours; a click shows its card.',
        fr: 'Bouton « Classement » dans le scanner : toutes les offres côte à côte en quelques lignes, avec une barre de valeur, les récompenses en bref et les heures ; un clic affiche sa carte.',
        de: 'Schaltfläche «Rangliste» im Scanner: alle Angebote nebeneinander in wenigen Zeilen, mit Wertbalken, Belohnungen in Kürze und Stunden; ein Klick zeigt ihre Karte.',
      }],
      ['better', {
        it: 'In cima a Orion il litio libero è grande, col deposito come barra accanto; la panoramica delle missioni usa lo stesso cartellino ed è più corta.',
        en: 'At the top of Orion the free lithium is big, with the storage as a bar beside it; the missions overview uses the same tag and is shorter.',
        fr: 'En haut d\'Orion, le lithium libre est en grand, avec le stockage en barre à côté ; l\'aperçu des missions utilise la même étiquette et est plus court.',
        de: 'Oben in Orion steht das freie Lithium groß, mit dem Speicher als Balken daneben; die Missionsübersicht nutzt dasselbe Etikett und ist kürzer.',
      }],
    ],
  },
  {
    version: '1.33.3',
    date: '2026-12-22',
    items: [['fix', {
      it: 'Sul telefono il fumetto al tocco si apre solo sulle parti di Future, non più sugli elementi del gioco nei messaggi.',
      en: 'On a phone the tap bubble opens only on Future\'s own parts, no longer on the game\'s elements in messages.',
      fr: 'Sur téléphone, la bulle au toucher ne s\'ouvre que sur les éléments de Future, plus sur ceux du jeu dans les messages.',
      de: 'Auf dem Handy öffnet sich die Tipp-Blase nur noch bei Teilen von Future, nicht mehr bei Elementen des Spiels in Nachrichten.',
    }]],
  },
  {
    version: '1.33.2',
    date: '2026-12-22',
    items: [['better', {
      it: 'Sul telefono un tocco su una cifra o una barra di Future mostra la sua spiegazione, che prima si vedeva solo col mouse.',
      en: 'On a phone a tap on one of Future\'s figures or bars shows its explanation, which only a mouse could show before.',
      fr: 'Sur téléphone, toucher un chiffre ou une barre de Future affiche son explication, qu\'on ne voyait avant qu\'à la souris.',
      de: 'Auf dem Handy zeigt ein Tippen auf eine Zahl oder einen Balken von Future die Erklärung, die vorher nur mit der Maus zu sehen war.',
    }]],
  },
  {
    version: '1.33.1',
    date: '2026-12-22',
    items: [
      ['fix', {
        it: 'Sincronizzazione più leggera: legge solo i dati cambiati dall\'ultima volta, così il gioco non rallenta; in Impostazioni si vede dove va il tempo.',
        en: 'Lighter sync: it reads only the data changed since last time, so the game does not slow down; Settings show where the time goes.',
        fr: 'Synchronisation plus légère : elle ne lit que les données changées depuis la dernière fois, le jeu ne ralentit plus ; les Paramètres montrent où va le temps.',
        de: 'Leichtere Synchronisierung: sie liest nur die seit dem letzten Mal geänderten Daten, das Spiel wird nicht langsamer; die Einstellungen zeigen, wohin die Zeit geht.',
      }],
      ['better', {
        it: 'Scanner Orion e diario più puliti: la legenda delle perdite sotto il grafico, la barra del deposito accanto al litio, meno cifre ripetute.',
        en: 'Cleaner Orion scanner and journal: the losses key under the chart, the storage bar beside the lithium, fewer repeated figures.',
        fr: 'Scanner Orion et journal plus nets : la légende des pertes sous le graphique, la barre du stock à côté du lithium, moins de chiffres répétés.',
        de: 'Aufgeräumter Orion-Scanner und Tagebuch: die Verlust-Legende unter dem Diagramm, der Lagerbalken neben dem Lithium, weniger wiederholte Zahlen.',
      }],
    ],
  },
  {
    version: '1.33.0',
    date: '2026-12-22',
    items: [
      ['new', {
        it: 'Diario Orion: la sezione «Per tipo» mostra quanto ha reso ogni tipo di anomalia per litio speso, il migliore in cima.',
        en: 'Orion journal: the «By type» section shows what each type of anomaly returned per lithium spent, the best on top.',
        fr: 'Journal Orion : la section « Par type » montre ce que chaque type d\'anomalie a rapporté par lithium dépensé, le meilleur en haut.',
        de: 'Orion-Tagebuch: der Abschnitt «Nach Typ» zeigt, was jeder Anomalietyp pro ausgegebenem Lithium eingebracht hat, der beste oben.',
      }],
      ['better', {
        it: 'Scanner Orion più chiaro: una barra mostra quanto rende ogni offerta rispetto al massimo, una riga sola dice se puoi lanciarla, il litio ha la sua barra.',
        en: 'Clearer Orion scanner: a bar shows how each offer compares with the best, one line says whether you can launch it, the lithium has its own bar.',
        fr: 'Scanner Orion plus clair : une barre montre ce que rapporte chaque offre par rapport au maximum, une seule ligne dit si tu peux la lancer, le lithium a sa barre.',
        de: 'Klarerer Orion-Scanner: ein Balken zeigt, wie jedes Angebot zum Besten steht, eine Zeile sagt, ob du es starten kannst, das Lithium hat seinen Balken.',
      }],
      ['fix', {
        it: 'Diario: nel grafico giorno per giorno le navi perse compaiono sotto la linea, e un giorno in perdita ha il totale in rosso.',
        en: 'Journal: in the day-by-day chart the ships lost show below the line, and a day at a loss has its total in red.',
        fr: 'Journal : dans le graphique jour par jour, les vaisseaux perdus apparaissent sous la ligne, et un jour en perte a son total en rouge.',
        de: 'Tagebuch: im Tag-für-Tag-Diagramm erscheinen verlorene Schiffe unter der Linie, und ein Verlusttag hat seine Summe in Rot.',
      }],
    ],
  },
  {
    version: '1.32.6',
    date: '2026-12-22',
    items: [['better', {
      it: 'Future compare subito con i dati salvati, senza aspettare le risposte del gioco, e si aggiorna quando arrivano; una risposta del gioco che non arriva non blocca più le altre.',
      en: 'Future shows up at once with the data it kept, without waiting for the game\'s answers, and updates when they arrive; a game answer that never comes no longer holds the others.',
      fr: 'Future s\'affiche tout de suite avec les données gardées, sans attendre les réponses du jeu, et se met à jour quand elles arrivent ; une réponse du jeu qui n\'arrive pas ne bloque plus les autres.',
      de: 'Future erscheint sofort mit den gespeicherten Daten, ohne auf die Antworten des Spiels zu warten, und aktualisiert sich, wenn sie ankommen; eine Antwort des Spiels, die nicht kommt, hält die anderen nicht mehr auf.',
    }]],
  },
  {
    version: '1.32.5',
    date: '2026-12-22',
    items: [['fix', {
      it: 'Sincronizza: la prima sincronizzazione con molti dati non blocca più il gioco; lavora a pezzi lasciando la pagina libera, e quello che arriva entra un po\' per volta nei caricamenti successivi.',
      en: 'Sync: the first sync with lots of data no longer freezes the game; it works in pieces, leaving the page free, and what comes in goes in a little at a time over the next page loads.',
      fr: 'Synchro : la première synchro avec beaucoup de données ne bloque plus le jeu ; elle travaille par morceaux en laissant la page libre, et ce qui arrive entre peu à peu aux chargements suivants.',
      de: 'Sync: Der erste Sync mit vielen Daten friert das Spiel nicht mehr ein; er arbeitet in Stücken und lässt die Seite frei, und was ankommt, fließt nach und nach bei den nächsten Seitenaufrufen ein.',
    }]],
  },
  {
    version: '1.32.4',
    date: '2026-12-21',
    items: [['fix', {
      it: 'Sincronizza: un nuovo codice o un altro collegamento non prende più dati arrivati per il codice precedente; «Sincronizza ora» ricarica la pagina anche per i dati arrivati prima.',
      en: 'Sync: a new code or another link no longer takes data received for the previous code; «Sync now» reloads the page also for data received earlier.',
      fr: 'Synchro : un nouveau code ou une autre liaison ne prend plus les données reçues pour le code précédent ; «Synchroniser» recharge la page aussi pour les données reçues avant.',
      de: 'Sync: Ein neuer Code oder eine andere Verbindung übernimmt keine Daten mehr, die für den vorigen Code kamen; «Jetzt synchronisieren» lädt die Seite auch für vorher angekommene Daten neu.',
    }]],
  },
  {
    version: '1.32.3',
    date: '2026-12-21',
    items: [['better', {
      it: 'Sincronizza: Future compare subito, la sincronizzazione lavora dopo senza fermare la pagina; quello che arriva dagli altri dispositivi si vede dalla pagina successiva.',
      en: 'Sync: Future shows up at once, the sync works afterwards without holding the page; what comes from your other devices shows from the next page.',
      fr: 'Synchro : Future s’affiche tout de suite, la synchro travaille ensuite sans bloquer la page ; ce qui arrive des autres appareils se voit à la page suivante.',
      de: 'Sync: Future erscheint sofort, der Sync läuft danach, ohne die Seite aufzuhalten; was von anderen Geräten kommt, zeigt sich ab der nächsten Seite.',
    }]],
  },
  {
    version: '1.32.2',
    date: '2026-12-21',
    items: [['fix', {
      it: 'Sincronizza: se il server non risponde, Future si carica lo stesso dopo pochi secondi invece di restare fermo; si riprova più tardi.',
      en: 'Sync: if the server does not answer, Future loads anyway after a few seconds instead of waiting; it tries again later.',
      fr: 'Synchro : si le serveur ne répond pas, Future se charge quand même après quelques secondes au lieu d’attendre ; nouvel essai plus tard.',
      de: 'Sync: Antwortet der Server nicht, lädt Future nach wenigen Sekunden trotzdem, statt zu warten; später neuer Versuch.',
    }]],
  },
  {
    version: '1.32.1',
    date: '2026-12-21',
    items: [['fix', {
      it: 'Sincronizza: collegando un dispositivo, l\'universo aperto passa subito agli altri anche se il codice è stato creato prima della scelta degli universi.',
      en: 'Sync: when you link a device, the universe open on it goes to the others at once, even with a code made before universes could be chosen.',
      fr: 'Synchro : en reliant un appareil, l\'univers ouvert passe tout de suite aux autres, même avec un code créé avant le choix des univers.',
      de: 'Sync: Beim Verbinden eines Geräts geht das offene Universum sofort zu den anderen, auch mit einem Code von vor der Universumswahl.',
    }]],
  },
  {
    version: '1.32.0',
    date: '2026-12-21',
    items: [['new', {
      it: 'Sincronizza: scegli con un interruttore quali universi passano agli altri dispositivi; un universo nuovo si aggiunge da solo.',
      en: 'Sync: choose with a switch which universes go to your other devices; a new universe is added by itself.',
      fr: 'Synchro : choisis avec un interrupteur les univers qui passent à tes autres appareils ; un nouvel univers s’ajoute tout seul.',
      de: 'Sync: Wähle per Schalter, welche Universen auf deine anderen Geräte gehen; ein neues Universum kommt von selbst dazu.',
    }], ['new', {
      it: 'Impostazioni › Dati: elimina da questo dispositivo i dati degli universi che non giochi più.',
      en: 'Settings › Data: delete from this device the data of universes you no longer play.',
      fr: 'Réglages › Données : supprime de cet appareil les données des univers où tu ne joues plus.',
      de: 'Einstellungen › Daten: Lösche auf diesem Gerät die Daten von Universen, die du nicht mehr spielst.',
    }], ['fix', {
      it: 'Sincronizza: il dispositivo che si collega invia subito anche i suoi dati, non solo al caricamento successivo.',
      en: 'Sync: the device you link sends its own data straight away, not only on the next page load.',
      fr: 'Synchro : l’appareil que tu relies envoie aussi ses données tout de suite, pas seulement au chargement suivant.',
      de: 'Sync: Das verbundene Gerät sendet seine eigenen Daten sofort, nicht erst beim nächsten Laden.',
    }]],
  },
  {
    version: '1.31.1',
    date: '2026-12-21',
    items: [['better', {
      it: 'Scheda Future nella posta: sta nell\'area dei messaggi del gioco, con l\'icona in cornice come le altre e un colore per ogni tipo di novità.',
      en: 'Future tab in the inbox: it sits in the game\'s message area, its icon framed like the others, with a colour for each kind of change.',
      fr: 'Onglet Future dans la messagerie : il s\'affiche dans la zone des messages du jeu, son icône encadrée comme les autres, avec une couleur par type de nouveauté.',
      de: 'Future-Tab im Postfach: Er steht im Nachrichtenbereich des Spiels, das Symbol gerahmt wie die anderen, mit einer Farbe für jede Art von Änderung.',
    }], ['better', {
      it: 'Sincronizzazione: un passaggio di rete in meno, e in Impostazioni › Sincronizza quanto è durata, quanta parte in rete e quanti dati.',
      en: 'Sync: one network round trip less, and Settings › Sync shows how long it took, how much of it was network and how much data.',
      fr: 'Synchro : un aller-retour réseau en moins, et Réglages › Synchro indique sa durée, la part réseau et la quantité de données.',
      de: 'Sync: ein Netzwerk-Umlauf weniger, und Einstellungen › Sync zeigt die Dauer, den Netzanteil und die Datenmenge.',
    }]],
  },
  {
    version: '1.31.0',
    date: '2026-12-21',
    items: [
      ['new', {
        it: 'Sincronizzazione tra i tuoi dispositivi: spedizioni, Orion, scanner, segni, piani e impostazioni uguali su PC e telefono. Si attiva con un codice in Impostazioni › Sincronizza; i dati partono cifrati e il server non può leggerli.',
        en: 'Sync between your devices: expeditions, Orion, scanner, marks, plans and settings the same on PC and phone. Turn it on with a code in Settings › Sync; the data leaves encrypted and the server cannot read it.',
        fr: 'Synchro entre tes appareils : expéditions, Orion, scanner, marques, plans et réglages identiques sur PC et téléphone. À activer avec un code dans Réglages › Synchro ; les données partent chiffrées et le serveur ne peut pas les lire.',
        de: 'Synchronisierung zwischen deinen Geräten: Expeditionen, Orion, Scanner, Markierungen, Pläne und Einstellungen gleich auf PC und Handy. Mit einem Code in Einstellungen › Sync einschalten; die Daten gehen verschlüsselt raus, der Server kann sie nicht lesen.',
      }],
      ['new', {
        it: 'Questa scheda nella posta: le novità di ogni versione di Future.',
        en: 'This tab in the inbox: what is new in each version of Future.',
        fr: 'Cet onglet dans la messagerie : les nouveautés de chaque version de Future.',
        de: 'Dieser Tab im Postfach: was in jeder Version von Future neu ist.',
      }],
      ['fix', {
        it: 'Telefono: la domanda sulla velocità del fleetsave torna sopra la barra in basso, con Sì e No a portata di pollice.',
        en: 'Phone: the fleetsave speed question is back above the bottom bar, with Yes and No within thumb reach.',
        fr: 'Téléphone : la question sur la vitesse du fleetsave revient au-dessus de la barre du bas, avec Oui et Non sous le pouce.',
        de: 'Handy: Die Frage zur Fleetsave-Geschwindigkeit steht wieder über der unteren Leiste, Ja und Nein in Daumennähe.',
      }],
    ],
  },
  {
    version: '1.30.1',
    date: '2026-12-21',
    items: [['fix', {
      it: 'Orion: le carte con sole navi restano stimate anche dopo un riscatto.',
      en: 'Orion: cards that give only ships keep their estimate after a redemption.',
      fr: 'Orion : les cartes qui ne donnent que des vaisseaux gardent leur estimation après un rachat.',
      de: 'Orion: Karten, die nur Schiffe geben, behalten ihre Schätzung nach einer Einlösung.',
    }]],
  },
  {
    version: '1.30.0',
    date: '2026-12-21',
    items: [['new', {
      it: 'Orion: le carte che danno solo navi stimate da quanto hanno reso i tuoi riscatti.',
      en: 'Orion: cards that give only ships are estimated from what your redemptions paid.',
      fr: 'Orion : les cartes qui ne donnent que des vaisseaux sont estimées d\'après ce qu\'ont rapporté tes rachats.',
      de: 'Orion: Karten, die nur Schiffe geben, werden nach dem geschätzt, was deine Einlösungen gebracht haben.',
    }]],
  },
  {
    version: '1.29.0',
    date: '2026-12-21',
    items: [['new', {
      it: 'Orion: ogni carta dice anche il massimo teorico accanto al suo ×, per vedere quanto è vicina alla migliore.',
      en: 'Orion: each card also shows the theoretical best next to its ×, to see how close it is to the top.',
      fr: 'Orion : chaque carte affiche aussi le maximum théorique à côté de son ×, pour voir à quel point elle s\'en approche.',
      de: 'Orion: Jede Karte zeigt neben ihrem × auch das theoretische Maximum, damit du siehst, wie nah sie am Besten ist.',
    }]],
  },
  {
    version: '1.28.2',
    date: '2026-12-21',
    items: [['better', {
      it: 'Approfondimenti delle spedizioni: nella colonna Totale anche la quota di ogni esito.',
      en: 'Expedition insights: the Total column also shows each outcome\'s share.',
      fr: 'Analyses des expéditions : la colonne Total montre aussi la part de chaque résultat.',
      de: 'Expeditions-Auswertung: Die Spalte Gesamt zeigt auch den Anteil jedes Ergebnisses.',
    }]],
  },
  {
    version: '1.28.0',
    date: '2026-12-21',
    items: [['new', {
      it: 'Orion: il valore di ogni carta in MSU per litio, con una classe S, A, B o C imparata dalle offerte del tuo scanner.',
      en: 'Orion: each card\'s value in MSU per lithium, with an S, A, B or C grade learned from your scanner\'s offers.',
      fr: 'Orion : la valeur de chaque carte en MSU par lithium, avec une classe S, A, B ou C apprise des offres de ton scanner.',
      de: 'Orion: der Wert jeder Karte in MSU pro Lithium, mit einer Klasse S, A, B oder C aus den Angeboten deines Scanners.',
    }]],
  },
  {
    version: '1.27.0',
    date: '2026-12-21',
    items: [['new', {
      it: 'Orion: la rarità delle carte si impara dalle offerte che vede il tuo scanner.',
      en: 'Orion: card rarity is learned from the offers your scanner sees.',
      fr: 'Orion : la rareté des cartes s\'apprend des offres que voit ton scanner.',
      de: 'Orion: Die Seltenheit der Karten wird aus den Angeboten deines Scanners gelernt.',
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
