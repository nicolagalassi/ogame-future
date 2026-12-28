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
      ['better', {
        it: 'Guide: riviste con le finestre di oggi, dal Diario ai Bersagli sopra i pianeti.',
        en: 'Guides: brought up to date with today’s windows, from the Journal to Targets above the planets.',
        fr: 'Guides : mis à jour avec les fenêtres d’aujourd’hui, du Journal aux Cibles au-dessus des planètes.',
        de: 'Anleitungen: auf dem Stand der heutigen Fenster, vom Tagebuch bis zu den Zielen über den Planeten.',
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
];

/** Whether `a` is a later version than `b` (X.Y.Z). */
export function newerVersion(a: string, b: string): boolean {
  const pa = a.split('.').map(Number);
  const pb = b.split('.').map(Number);
  for (let i = 0; i < 3; i++) if ((pa[i] ?? 0) !== (pb[i] ?? 0)) return (pa[i] ?? 0) > (pb[i] ?? 0);
  return false;
}
