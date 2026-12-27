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
    version: '1.53.2',
    date: '2026-12-27',
    items: [
      ['fix', {
        it: 'Piano: «in coda» mostra solo quello che è davvero in coda nel gioco. Le voci annullate o già partite escono da sole, e quelle tolte con la X non tornano.',
        en: 'Plan: “queued” only shows what is really in the game’s queue. Levels cancelled or already started leave by themselves, and those you remove do not come back.',
        fr: 'Plan : « en file » montre seulement ce qui est vraiment dans la file du jeu. Les niveaux annulés ou déjà lancés partent seuls, et ceux que tu retires ne reviennent pas.',
        de: 'Plan: „In der Warteschlange“ zeigt nur, was im Spiel wirklich wartet. Abgebrochene oder gestartete Stufen verschwinden von selbst, und entfernte kommen nicht zurück.',
      }],
      ['fix', {
        it: 'Piano: i tasti «+5» e «+10» del gioco contano tutti i livelli avviati. Quelli in attesa tengono da parte le loro risorse.',
        en: 'Plan: the game’s “+5” and “+10” buttons now count every level started. Those waiting keep their resources aside.',
        fr: 'Plan : les boutons « +5 » et « +10 » du jeu comptent tous les niveaux lancés. Ceux en attente gardent leurs ressources de côté.',
        de: 'Plan: Die Knöpfe „+5“ und „+10“ des Spiels zählen jetzt alle gestarteten Stufen. Wartende Stufen halten ihre Rohstoffe zurück.',
      }],
      ['fix', {
        it: 'Code: per le ricerche delle forme di vita si vede il livello in corso, non quello di partenza.',
        en: 'Queues: lifeform research shows the level being researched, not the one it starts from.',
        fr: 'Files : les recherches de formes de vie montrent le niveau en cours, pas celui de départ.',
        de: 'Warteschlangen: Bei Lebensform-Forschungen steht die laufende Stufe, nicht die Ausgangsstufe.',
      }],
    ],
  },
  {
    version: '1.53.1',
    date: '2026-12-26',
    items: [
      ['better', {
        it: 'Orion: la S+ ha una stella e un blocco pieno, la S solo il contorno. Si distinguono anche senza guardare il colore.',
        en: 'Orion: S+ has a star and a full block, S only an outline. You can tell them apart without looking at the colour.',
        fr: 'Orion : S+ a une étoile et un bloc plein, S seulement un contour. On les distingue même sans regarder la couleur.',
        de: 'Orion: S+ hat einen Stern und einen vollen Block, S nur eine Umrandung. So sind sie auch ohne Farbe zu unterscheiden.',
      }],
    ],
  },
  {
    version: '1.53.0',
    date: '2026-12-26',
    items: [
      ['new', {
        it: 'Orion, Approfondimenti: la resa nel tempo dice che cosa l’ha cambiata: classe, potenziatore, Centro controllo, forme di vita. Anche per il passato, quando i conti tornano.',
        en: 'Orion, Insights: your yield over time now says what changed it: class, amplifier, control centre, lifeforms. For the past too, when the figures add up.',
        fr: 'Orion, Analyses : le rendement au fil du temps dit ce qui l’a changé : classe, amplificateur, centre de contrôle, formes de vie. Pour le passé aussi, quand les chiffres concordent.',
        de: 'Orion, Einblicke: Der Ertrag im Lauf der Zeit zeigt, was ihn verändert hat: Klasse, Verstärker, Kontrollzentrum, Lebensformen. Auch rückwirkend, wenn die Zahlen passen.',
      }],
      ['new', {
        it: 'Impostazioni, Aspetto: la grafica di Orion si può spegnere, per chi usa un altro strumento. I dati si registrano lo stesso.',
        en: 'Settings, Look: Orion’s graphics can be switched off, if you use another tool. The data is still recorded.',
        fr: 'Réglages, Apparence : l’affichage d’Orion peut être désactivé, si tu utilises un autre outil. Les données sont enregistrées quand même.',
        de: 'Einstellungen, Aussehen: Die Orion-Anzeige lässt sich abschalten, falls du ein anderes Tool nutzt. Die Daten werden trotzdem erfasst.',
      }],
      ['fix', {
        it: 'Orion: in una missione completata il valore intero è scritto una volta sola e non tocca più i premi.',
        en: 'Orion: on a completed mission the whole value is written once and no longer touches the prizes.',
        fr: 'Orion : sur une mission terminée, la valeur totale est écrite une seule fois et ne touche plus les récompenses.',
        de: 'Orion: Bei einer abgeschlossenen Mission steht der Gesamtwert nur einmal da und berührt die Belohnungen nicht mehr.',
      }],
    ],
  },
  {
    version: '1.52.0',
    date: '2026-12-26',
    items: [
      ['new', {
        it: 'Orion: nuova classe S+ per il 5% migliore delle offerte viste. La S resta per quelle subito sotto, fino al 10%.',
        en: 'Orion: a new S+ grade for the best 5% of the offers you saw. S stays for the ones right below, up to 10%.',
        fr: 'Orion : nouvelle classe S+ pour les 5 % meilleures offres vues. La classe S reste pour celles juste en dessous, jusqu’à 10 %.',
        de: 'Orion: neue Klasse S+ für die besten 5 % der gesehenen Angebote. S bleibt für die direkt darunter, bis 10 %.',
      }],
    ],
  },
  {
    version: '1.51.1',
    date: '2026-12-26',
    items: [
      ['fix', {
        it: 'Orion: la × di una missione in corso non estende più le prime ondate a tutte le altre. Conta le risorse ancora in arrivo e le navi alla loro resa, che è più bassa.',
        en: 'Orion: the × of a mission under way no longer takes its first waves for all the others. It counts the resources still to come, and the ships at their own lower yield.',
        fr: 'Orion : le × d’une mission en cours n’étend plus les premières vagues à toutes les autres. Il compte les ressources encore à venir, et les vaisseaux à leur rendement, plus faible.',
        de: 'Orion: Das × einer laufenden Mission überträgt die ersten Wellen nicht mehr auf alle anderen. Es zählt die noch kommenden Ressourcen und die Schiffe mit ihrem geringeren Ertrag.',
      }],
    ],
  },
  {
    version: '1.51.0',
    date: '2026-12-26',
    items: [
      ['new', {
        it: 'Orion: la × distingue Centro controllo e potenziatore attivo, letti da soli una volta per sessione. Se cambi bonus, le rese si aggiornano subito.',
        en: 'Orion: the × tells the Control centre and the active amplifier apart, read on their own once per session. Change your bonuses and the yields follow at once.',
        fr: 'Orion : le × distingue le Centre de contrôle et l’amplificateur actif, lus tout seuls une fois par session. Si tes bonus changent, les rendements suivent aussitôt.',
        de: 'Orion: Das × unterscheidet Kontrollzentrum und aktiven Verstärker, einmal pro Sitzung von selbst gelesen. Ändern sich deine Boni, folgen die Erträge sofort.',
      }],
      ['fix', {
        it: 'Spedizioni, simulatori e Orion: se le forme di vita non danno più bonus alle spedizioni, Future non usa più quello vecchio.',
        en: 'Expeditions, simulators and Orion: when lifeforms no longer give an expedition bonus, Future stops using the old one.',
        fr: 'Expéditions, simulateurs et Orion : si les formes de vie ne donnent plus de bonus d’expédition, Future n’utilise plus l’ancien.',
        de: 'Expeditionen, Simulatoren und Orion: Geben Lebensformen keinen Expeditionsbonus mehr, nutzt Future den alten nicht weiter.',
      }],
    ],
  },
  {
    version: '1.50.1',
    date: '2026-12-26',
    items: [
      ['fix', {
        it: 'Orion, «Approfondimenti»: si vede quale potenziatore risorse è attivo, e sceglierne un altro lo sostituisce invece di sommarsi. Apri la Panoramica una volta per farlo leggere.',
        en: 'Orion, “Insights”: you can see which resource amplifier is active, and picking another one replaces it instead of adding to it. Open the Overview once to have it read.',
        fr: 'Orion, « Analyses » : on voit quel amplificateur de ressources est actif, et en choisir un autre le remplace au lieu de s’y ajouter. Ouvre une fois la Vue d’ensemble pour qu’il soit lu.',
        de: 'Orion, „Einblicke“: Du siehst, welcher Ressourcen-Verstärker aktiv ist, und ein anderer ersetzt ihn, statt dazuzukommen. Öffne einmal die Übersicht, damit er gelesen wird.',
      }],
    ],
  },
  {
    version: '1.50.0',
    date: '2026-12-26',
    items: [
      ['new', {
        it: 'Orion: «Approfondimenti» confronta tutti i tipi di anomalia e la tua resa nel tempo. La finestrella sulla × spiega come nasce, con classe, potenziatore, ricerche e ondate.',
        en: 'Orion: “Insights” compares every anomaly type and your yield over time. The small window on the × explains how it is made, with class, amplifier, research and waves.',
        fr: 'Orion : « Analyses » compare tous les types d’anomalie et ton rendement au fil du temps. La petite fenêtre sur le × explique d’où il vient : classe, amplificateur, recherches et vagues.',
        de: 'Orion: „Einblicke“ vergleicht alle Anomalietypen und deinen Ertrag im Lauf der Zeit. Das kleine Fenster am × erklärt, wie es entsteht: Klasse, Verstärker, Forschung und Wellen.',
      }],
    ],
  },
  {
    version: '1.49.1',
    date: '2026-12-26',
    items: [
      ['fix', {
        it: 'Orion: se un bonus cambia le ricompense, la × stimata, le classi S–C e il massimo possibile si adeguano subito alla resa di oggi. Le rese assurde salvate per sbaglio si correggono da sole.',
        en: 'Orion: when a bonus changes the rewards, the estimated ×, the S–C grades and the highest possible follow today’s yield at once. Absurd yields saved by mistake put themselves right.',
        fr: 'Orion : quand un bonus change les récompenses, le × estimé, les classes S–C et le maximum possible suivent aussitôt le rendement du jour. Les rendements absurdes enregistrés par erreur se corrigent seuls.',
        de: 'Orion: Ändert ein Bonus die Belohnungen, richten sich das geschätzte ×, die Klassen S–C und das mögliche Maximum sofort nach dem heutigen Ertrag. Versehentlich gespeicherte absurde Erträge korrigieren sich selbst.',
      }],
    ],
  },
  {
    version: '1.49.0',
    date: '2026-12-26',
    items: [
      ['new', {
        it: 'Orion: passa il mouse su un dato, o toccalo, e si apre una finestrella con barre e numeri. Quanto pesa ogni premio, cosa ricevi per ciò che spendi, se puoi lanciarla e quale ondata rende di più.',
        en: 'Orion: rest the mouse on a figure, or tap it, and a small window opens with bars and numbers. What each reward weighs, what you get for what you spend, whether you can launch it and which wave pays best.',
        fr: 'Orion : passe la souris sur une donnée, ou touche-la, et une petite fenêtre s’ouvre avec barres et chiffres. Le poids de chaque récompense, ce que tu reçois pour ta dépense, si tu peux la lancer et quelle vague rapporte le plus.',
        de: 'Orion: Fahr mit der Maus über einen Wert oder tippe ihn an, und ein kleines Fenster mit Balken und Zahlen öffnet sich. Wie viel jede Belohnung zählt, was du für deinen Einsatz bekommst, ob du starten kannst und welche Welle am meisten bringt.',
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
