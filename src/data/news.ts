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
];

/** Whether `a` is a later version than `b` (X.Y.Z). */
export function newerVersion(a: string, b: string): boolean {
  const pa = a.split('.').map(Number);
  const pb = b.split('.').map(Number);
  for (let i = 0; i < 3; i++) if ((pa[i] ?? 0) !== (pb[i] ?? 0)) return (pa[i] ?? 0) > (pb[i] ?? 0);
  return false;
}
