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
  {
    version: '1.48.1',
    date: '2026-12-26',
    items: [
      ['fix', {
        it: 'Orion, classifica: ogni ricompensa si legge intera, quella che vale di più davanti, e «+N» conta le altre. Anche sul telefono.',
        en: 'Orion, ranking: every reward reads whole, the one worth most first, and “+N” counts the others. On phones too.',
        fr: 'Orion, classement : chaque récompense se lit en entier, la plus précieuse devant, et « +N » compte les autres. Sur téléphone aussi.',
        de: 'Orion, Rangliste: Jede Belohnung ist ganz lesbar, die wertvollste zuerst, und „+N“ zählt die übrigen. Auch auf dem Handy.',
      }],
    ],
  },
  {
    version: '1.48.0',
    date: '2026-12-25',
    items: [
      ['new', {
        it: 'Orion, missioni: la scheda chiusa mostra cosa dà la missione e se è già pronto da ritirare. L’elenco completo si apre passando il mouse o toccando.',
        en: 'Orion, missions: the folded card shows what the mission gives and whether it is ready to collect. Hover or tap for the full list.',
        fr: 'Orion, missions : la carte repliée montre ce que donne la mission et si c’est prêt à récupérer. Survolez ou touchez pour la liste complète.',
        de: 'Orion, Missionen: Die eingeklappte Karte zeigt, was die Mission bringt und ob es schon bereitliegt. Die ganze Liste erscheint beim Darüberfahren oder Antippen.',
      }],
    ],
  },
  {
    version: '1.47.0',
    date: '2026-12-25',
    items: [
      ['new', {
        it: 'Orion: «Raccogli le ricompense» mostra quanto rende ogni ondata, in MSU per litio.',
        en: 'Orion: the collect window shows what each wave yields, in MSU per lithium.',
        fr: 'Orion : la fenêtre de collecte montre le rendement de chaque vague, en MSU par lithium.',
        de: 'Orion: Das Fenster zum Einsammeln zeigt den Ertrag jeder Welle in MSU pro Lithium.',
      }],
      ['better', {
        it: 'Orion: quando un’ondata è pronta, la × della missione usa le ricompense vere. «≈» e «stima» segnano i valori ancora ipotizzati.',
        en: 'Orion: once a wave is ready, the mission’s × uses the real rewards. «≈» and «estimate» mark the values still guessed.',
        fr: 'Orion : dès qu’une vague est prête, le × de la mission utilise les vraies récompenses. « ≈ » et « estimée » marquent les valeurs encore supposées.',
        de: 'Orion: Sobald eine Welle bereit ist, nutzt das × der Mission die echten Belohnungen. «≈» und «Schätzung» markieren noch geschätzte Werte.',
      }],
    ],
  },
  {
    version: '1.46.1',
    date: '2026-12-25',
    items: [
      ['fix', {
        it: 'Diagnostica: su Firefox cambiare pagina non lascia più errori finti, e una lettura fallita dice se eri offline.',
        en: 'Diagnostics: on Firefox changing page no longer leaves false errors, and a failed read says whether you were offline.',
        fr: 'Diagnostic : sur Firefox, changer de page ne laisse plus de fausses erreurs, et une lecture échouée indique si tu étais hors ligne.',
        de: 'Diagnose: In Firefox hinterlässt ein Seitenwechsel keine falschen Fehler mehr, und ein gescheiterter Abruf zeigt, ob du offline warst.',
      }],
    ],
  },
  {
    version: '1.46.0',
    date: '2026-12-25',
    items: [
      ['new', {
        it: 'Impostazioni: «Cosa mostra» fa vedere la scheda di un tuo pianeta, che cambia a ogni scelta.',
        en: 'Settings: «What it shows» now draws the card of one of your planets, and it changes with every choice.',
        fr: 'Paramètres : « Ce qu’elle montre » affiche la fiche d’une de tes planètes, qui change à chaque choix.',
        de: 'Einstellungen: «Was sie zeigt» zeigt die Karte eines deiner Planeten, die sich mit jeder Wahl ändert.',
      }],
      ['better', {
        it: 'Impostazioni riordinate: il Diario breve è in «Diario e promemoria», il posto dei Bersagli in «Galassia e bersagli».',
        en: 'Settings in order: the short Journal is under «Journal and reminders», where the Targets go under «Galaxy and targets».',
        fr: 'Paramètres réorganisés : le Journal court est dans « Journal et rappels », la place des Cibles dans « Galaxie et cibles ».',
        de: 'Einstellungen geordnet: Das kurze Tagebuch steht unter «Tagebuch und Erinnerungen», der Platz der Ziele unter «Galaxie und Ziele».',
      }],
      ['fix', {
        it: '«Azzera le impostazioni» ora riporta all’inizio anche Diario breve, soglie delle spiate e ordine di Orion, e le scelte vecchie non tornano.',
        en: '«Reset settings» now also resets the short Journal, the spy thresholds and Orion’s order, and old choices no longer come back.',
        fr: '« Remettre à zéro les réglages » concerne aussi le Journal court, les seuils d’espionnage et l’ordre d’Orion ; les anciens choix ne reviennent plus.',
        de: '«Einstellungen zurücksetzen» gilt jetzt auch für das kurze Tagebuch, die Spionage-Schwellen und Orions Reihenfolge; alte Einstellungen kommen nicht zurück.',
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
