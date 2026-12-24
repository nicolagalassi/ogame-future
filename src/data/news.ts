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
    version: '1.36.3',
    date: '2026-12-24',
    items: [['fix', {
      it: 'Giro di tutti: passa da tutti i pianeti di ogni giocatore, anche quelli già visti da poco o nello stesso sistema di un altro bersaglio.',
      en: 'Round of all: it goes through every planet of each player, also those seen lately or in the same system as another target.',
      fr: 'Tour de tous : il passe par toutes les planètes de chaque joueur, même vues récemment ou dans le même système qu\'une autre cible.',
      de: 'Runde durch alle: Sie geht durch alle Planeten jedes Spielers, auch kürzlich gesehene oder im selben System wie ein anderes Ziel.',
    }]],
  },
  {
    version: '1.36.2',
    date: '2026-12-23',
    items: [['fix', {
      it: 'Bersagli: via le linee gialle tra i giocatori della lista. Chi ha un pianeta nel sistema aperto ha solo lo sfondo più chiaro.',
      en: 'Targets: no more yellow lines between the players of the list. Whoever has a planet in the open system just has a lighter row.',
      fr: 'Cibles : plus de lignes jaunes entre les joueurs de la liste. Celui qui a une planète dans le système ouvert a juste une ligne plus claire.',
      de: 'Ziele: keine gelben Linien mehr zwischen den Spielern der Liste. Wer einen Planeten im offenen System hat, hat nur eine hellere Zeile.',
    }]],
  },
  {
    version: '1.36.1',
    date: '2026-12-23',
    items: [['better', {
      it: 'Giro di tutti: sotto il giocatore che stai guardando si apre la lista dei suoi pianeti, con quello a schermo in evidenza.',
      en: 'Round of all: the planets of the player you are looking at open under their line, with the one on screen highlighted.',
      fr: 'Tour de tous : les planètes du joueur que tu regardes s\'ouvrent sous sa ligne, celle à l\'écran en évidence.',
      de: 'Runde durch alle: Unter dem Spieler, den du gerade ansiehst, öffnen sich seine Planeten, der angezeigte ist hervorgehoben.',
    }]],
  },
  {
    version: '1.36.0',
    date: '2026-12-23',
    items: [['new', {
      it: 'Bersagli, «Giro di tutti»: M passa tra i pianeti di tutti i giocatori della lista, uno dopo l\'altro. Vedi a che punto sei e puoi saltare chi è in vacanza.',
      en: 'Targets, "Round of all": M goes through the planets of every player in the list, one after the other. You see how far you are and can skip players on vacation.',
      fr: 'Cibles, « Tour de tous » : M parcourt les planètes de tous les joueurs de la liste, l\'un après l\'autre. Tu vois où tu en es et peux sauter les joueurs en vacances.',
      de: 'Ziele, „Runde durch alle“: M geht die Planeten aller Spieler der Liste nacheinander durch. Du siehst, wie weit du bist, und kannst Urlauber auslassen.',
    }], ['better', {
      it: 'Bersagli rifatti per chi attacca: prima flotta, spiate e pianeti, i punti con un clic. I detriti si accendono solo se sono cambiati. Sul telefono la lista sta sotto la galassia, a grandezza leggibile.',
      en: 'Targets rebuilt for attackers: fleet, spy reports and planets first, points one click away. Debris lights up only when it has changed. On a phone the list sits under the galaxy, at a readable size.',
      fr: 'Cibles refaites pour les attaquants : flotte, espionnages et planètes d\'abord, les points en un clic. Les débris ne s\'allument que s\'ils ont changé. Sur téléphone, la liste est sous la galaxie, à une taille lisible.',
      de: 'Ziele neu für Angreifer: zuerst Flotte, Spionage und Planeten, Punkte mit einem Klick. Trümmer leuchten nur, wenn sie sich geändert haben. Am Handy steht die Liste lesbar unter der Galaxie.',
    }]],
  },
  {
    version: '1.35.17',
    date: '2026-12-23',
    items: [['fix', {
      it: 'Bersagli: scorrendo i sistemi velocemente i pianeti restano al loro posto. Quelli dubbi salvati prima tornano nella lista con un «?», da ricontrollare con M.',
      en: 'Targets: moving through systems fast, planets stay where they belong. Doubtful ones saved before are back in the list with a "?", to be checked again with M.',
      fr: 'Cibles : en parcourant vite les systèmes, les planètes restent à leur place. Les douteuses enregistrées avant reviennent dans la liste avec un « ? », à revérifier avec M.',
      de: 'Ziele: Beim schnellen Blättern bleiben die Planeten an ihrem Platz. Zweifelhafte von früher stehen wieder mit „?“ in der Liste und können mit M erneut geprüft werden.',
    }], ['fix', {
      it: 'Bersagli: vacanza, inattività e ban visti in galassia compaiono subito nella lista e nella scheda del giocatore.',
      en: 'Targets: vacation, inactivity and bans seen in the galaxy show at once in the list and on the player\'s sheet.',
      fr: 'Cibles : vacances, inactivité et bannissement vus dans la galaxie apparaissent aussitôt dans la liste et sur la fiche du joueur.',
      de: 'Ziele: Urlaub, Inaktivität und Sperren aus der Galaxie erscheinen sofort in der Liste und auf der Spielerkarte.',
    }]],
  },
  {
    version: '1.35.16',
    date: '2026-12-23',
    items: [['better', {
      it: 'Novità di Future: una lista corta, le ultime 10 versioni, con l\'aspetto dei messaggi del gioco. Quelle ancora da leggere sono in evidenza.',
      en: 'Future news: a short list, the last 10 versions, in the look of the game\'s messages. The ones you have not read yet stand out.',
      fr: 'Nouveautés de Future : une liste courte, les 10 dernières versions, avec l\'aspect des messages du jeu. Celles que tu n\'as pas encore lues ressortent.',
      de: 'Neues in Future: eine kurze Liste, die letzten 10 Versionen, im Aussehen der Spielnachrichten. Was du noch nicht gelesen hast, ist hervorgehoben.',
    }]],
  },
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
];

/** Whether `a` is a later version than `b` (X.Y.Z). */
export function newerVersion(a: string, b: string): boolean {
  const pa = a.split('.').map(Number);
  const pb = b.split('.').map(Number);
  for (let i = 0; i < 3; i++) if ((pa[i] ?? 0) !== (pb[i] ?? 0)) return (pa[i] ?? 0) > (pb[i] ?? 0);
  return false;
}
