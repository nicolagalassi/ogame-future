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
    version: '1.61.2',
    date: '2026-12-29',
    items: [
      ['better', {
        it: 'Simula ondate: parti da «Cerca flotte migliori», e la migliore si apre da sola. Per una flotta tua c’è «Simula questa flotta», sotto le navi.',
        en: 'Simulate waves: start from “Look for better fleets”, and the best one opens by itself. For a fleet of your own, use “Simulate this fleet” under the ships.',
        fr: 'Simuler les vagues : commence par « Chercher de meilleures flottes », la meilleure s’ouvre toute seule. Pour ta propre flotte, « Simuler cette flotte » est sous les vaisseaux.',
        de: 'Wellen simulieren: Beginne mit „Bessere Flotten suchen“, die beste öffnet sich von selbst. Für eine eigene Flotte gibt es „Diese Flotte simulieren“ unter den Schiffen.',
      }],
    ],
  },
  {
    version: '1.61.1',
    date: '2026-12-29',
    items: [
      ['better', {
        it: 'Simula ondate: finestra ridisegnata, con le ondate in fila lungo la rotta. È in prova (Alpha): la «i» spiega da dove vengono i numeri.',
        en: 'Simulate waves: redrawn window, with the waves lined up along the route. It is on trial (Alpha): the “i” explains where the figures come from.',
        fr: 'Simuler les vagues : fenêtre redessinée, avec les vagues le long de la route. À l’essai (Alpha) : le « i » explique d’où viennent les chiffres.',
        de: 'Wellen simulieren: neu gezeichnetes Fenster, die Wellen liegen auf der Route. In Erprobung (Alpha): Das „i“ erklärt, woher die Zahlen kommen.',
      }],
      ['fix', {
        it: 'Simula ondate: niente più salti quando cambi nave, pianeta o flotta, e un doppio clic non richiude la finestra.',
        en: 'Simulate waves: no more jumps when you change ship, planet or fleet, and a double click no longer closes the window.',
        fr: 'Simuler les vagues : plus de sauts en changeant de vaisseau, planète ou flotte, et un double clic ne ferme plus la fenêtre.',
        de: 'Wellen simulieren: keine Sprünge mehr beim Wechsel von Schiff, Planet oder Flotte, und ein Doppelklick schließt das Fenster nicht mehr.',
      }],
    ],
  },
  {
    version: '1.61.0',
    date: '2026-12-29',
    items: [
      ['new', {
        it: 'Simula ondate: «Prepara la flotta» apre la pagina Flotta con navi, coordinate e missione già scelte. L’invio resta a te.',
        en: 'Simulate waves: “Prepare the fleet” opens the Fleet page with ships, coordinates and mission already chosen. Sending is up to you.',
        fr: 'Simuler les vagues : « Préparer la flotte » ouvre la page Flotte avec vaisseaux, coordonnées et mission déjà choisis. L’envoi reste à toi.',
        de: 'Wellen simulieren: „Flotte vorbereiten“ öffnet die Flottenseite mit Schiffen, Koordinaten und Mission. Absenden bleibt bei dir.',
      }],
      ['better', {
        it: 'Simula ondate: solo navi da battaglia, e nelle Impostazioni scegli quali. Conta solo le ondate che la flotta raggiunge in tempo.',
        en: 'Simulate waves: battle ships only, and Settings lets you choose which. It counts only the waves the fleet reaches in time.',
        fr: 'Simuler les vagues : seulement des vaisseaux de combat, à choisir dans les Réglages. Seules les vagues atteintes à temps comptent.',
        de: 'Wellen simulieren: nur Kampfschiffe, welche, wählst du in den Einstellungen. Es zählen nur Wellen, die die Flotte rechtzeitig erreicht.',
      }],
    ],
  },
  {
    version: '1.60.0',
    date: '2026-12-29',
    items: [
      ['new', {
        it: 'Simula ondate: con la stella scegli il pianeta o la luna da cui partire sempre.',
        en: 'Simulate waves: the star sets the planet or moon you always start from.',
        fr: 'Simuler les vagues : l’étoile fixe la planète ou la lune d’où tu pars toujours.',
        de: 'Wellen simulieren: Der Stern legt den Planeten oder Mond fest, von dem du immer startest.',
      }],
      ['fix', {
        it: 'Simula ondate: la lista dei pianeti si apre per intero.',
        en: 'Simulate waves: the planet list opens in full.',
        fr: 'Simuler les vagues : la liste des planètes s’ouvre en entier.',
        de: 'Wellen simulieren: Die Planetenliste öffnet sich vollständig.',
      }],
    ],
  },
  {
    version: '1.59.0',
    date: '2026-12-29',
    items: [
      ['new', {
        it: 'Orion: «Simula ondate» prova la tua flotta contro tutte le ondate di un’anomalia e cerca quelle che costano meno, tra perdite e deuterio.',
        en: 'Orion: “Simulate waves” tries your fleet against every wave of an anomaly and looks for the ones that cost least, in losses and deuterium.',
        fr: 'Orion : « Simuler les vagues » teste ta flotte contre toutes les vagues d’une anomalie et cherche celles qui coûtent le moins, en pertes et en deutérium.',
        de: 'Orion: „Wellen simulieren“ testet deine Flotte gegen alle Wellen einer Anomalie und sucht die günstigsten, nach Verlusten und Deuterium.',
      }],
    ],
  },
  {
    version: '1.58.0',
    date: '2026-12-29',
    items: [
      ['new', {
        it: 'Piano: quello che avvii resta nel piano come «in corso» fino alla fine. Se lo annulli, torna tra le cose da fare.',
        en: 'Plan: what you start stays in the plan as “under way” until it is done. If you cancel it, it comes back to the list.',
        fr: 'Plan : ce que tu lances reste dans le plan « en cours » jusqu’à la fin. Si tu l’annules, il revient dans la liste.',
        de: 'Plan: Was du startest, bleibt als „läuft“ im Plan, bis es fertig ist. Brichst du ab, kommt es zurück auf die Liste.',
      }],
      ['fix', {
        it: 'Orion: i comandi sopra le anomalie restano dentro il riquadro, in ogni lingua.',
        en: 'Orion: the controls above the anomalies stay inside their box, in every language.',
        fr: 'Orion : les commandes au-dessus des anomalies restent dans leur cadre, dans toutes les langues.',
        de: 'Orion: Die Bedienelemente über den Anomalien bleiben in jeder Sprache in ihrem Kasten.',
      }],
    ],
  },
  {
    version: '1.57.0',
    date: '2026-12-28',
    items: [
      ['new', {
        it: 'Impostazioni, Dati: «Verifica aggiornamenti» ti dice se c’è una versione nuova e la apre da installare.',
        en: 'Settings, Data: “Check for updates” tells you if a new version is out and opens it to install.',
        fr: 'Réglages, Données : « Vérifier les mises à jour » te dit si une nouvelle version est sortie et l’ouvre à installer.',
        de: 'Einstellungen, Daten: „Nach Updates suchen“ sagt dir, ob es eine neue Version gibt, und öffnet sie zum Installieren.',
      }],
    ],
  },
  {
    version: '1.56.0',
    date: '2026-12-28',
    items: [
      ['better', {
        it: 'Sincronizza: i rapporti nuovi di spedizioni, raid e anomalie partono appena li leggi. Puoi chiudere e ritrovarli sull’altro dispositivo.',
        en: 'Sync: new expedition, raid and anomaly reports go as soon as you read them. Close the game and find them on your other device.',
        fr: 'Synchro : les nouveaux rapports d’expédition, de raid et d’anomalie partent dès que tu les lis. Ferme le jeu et retrouve-les sur l’autre appareil.',
        de: 'Sync: Neue Berichte zu Expeditionen, Raids und Anomalien gehen raus, sobald du sie liest. Schließ das Spiel, auf dem anderen Gerät sind sie da.',
      }],
    ],
  },
  {
    version: '1.55.0',
    date: '2026-12-28',
    items: [
      ['new', {
        it: 'Guide: tre nuove, per Project Orion, Bersagli e Sincronizza. Partono dal ? della finestra o da Impostazioni, Guida.',
        en: 'Guides: three new ones, for Project Orion, Targets and Sync. Start them from the window’s ? or from Settings, Guide.',
        fr: 'Guides : trois nouveaux, pour Project Orion, Cibles et Synchro. Ils partent du ? de la fenêtre ou de Réglages, Guide.',
        de: 'Anleitungen: drei neue, für Project Orion, Ziele und Sync. Start über das ? im Fenster oder unter Einstellungen, Anleitung.',
      }],
    ],
  },
  {
    version: '1.54.0',
    date: '2026-12-28',
    items: [
      ['new', {
        it: 'Sincronizza: scegli cosa passa su ogni dispositivo. Diario, Orion, storico, bersagli e piani, e quali impostazioni: menu pianeti, flotta, messaggi, galassia, tasti.',
        en: 'Sync: choose what goes across on each device. Journal, Orion, history, targets and plans, and which settings: planet menu, fleet, messages, galaxy, keys.',
        fr: 'Synchro : choisis ce qui passe sur chaque appareil. Journal, Orion, historique, cibles et plans, et quels réglages : menu des planètes, flotte, messages, galaxie, touches.',
        de: 'Sync: Wähle auf jedem Gerät, was übertragen wird. Tagebuch, Orion, Verlauf, Ziele und Pläne, und welche Einstellungen: Planetenmenü, Flotte, Nachrichten, Galaxie, Tasten.',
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
