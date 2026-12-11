/**
 * How often each anomaly type comes out of the Orion scanner: offers of that type out of all the offers
 * counted. Source: ogameutilities.it, Ogame-Orion «Simulazione scansioni» (scan-data.mjs, 2026-12-09):
 * 358 real scans at the maximum scanner level of 3 accounts on a test server, 2,327 offers. Only the
 * aggregated counts per type are kept here; the page says the tables may change as more scans come in.
 *
 * The cards carry no type id, only the name in the server's language: a type is found by its exact name
 * (spaces and case aside), so "Incontro alieno" is not "Incontro alieno piccolo". All the Italian names
 * are the source's; the English ones are only those read on s808-en cards (2026-12-11). An unknown
 * name, a renamed mission or another language gives no rarity.
 */

/** The tool the counts come from (a friend's, credited with a link on the Orion page: Nicola, 2026-12-11). */
export const RARITY_SOURCE = { name: 'OGame Utilities', url: 'https://www.ogameutilities.it/Ogame-Orion/' } as const;

export const OFFERS = 2_327;
export const SCANS = 358;

/** Offers per type, with its names: Italian first, then the English ones seen in game. */
const TYPES: readonly [count: number, names: readonly string[]][] = [
  [279, ['Incontro alieno piccolo', 'Small Alien Encounter']],
  [226, ['Incontro alieno medio']],
  [204, ['Consegna: Metallo']],
  [189, ['Incontro alieno', 'Alien Encounter']],
  [182, ['Consegna: Cristallo']],
  [147, ['Incontro pirata medio']],
  [143, ['Soccorso', 'Rescue']],
  [97, ['Salvataggio Forme di vita']],
  [92, ['Risorsa: Deuterio']],
  [88, ['Risorsa: Cristallo']],
  [87, ['Risorsa: Metallo']],
  [79, ['Spedizione di valore']],
  [76, ['Consegna: Deuterio']],
  [73, ['Difendere']],
  [70, ['Squadrone di caccia']],
  [62, ['Armada di caccia']],
  [61, ['Pattuglia di caccia']],
  [54, ['Missione Caos']],
  [37, ['Covo dei pirati']],
  [24, ['Relitto perduto']],
  [23, ['Misteriosa nebulosa stellare', 'Mysterious Cloud Nebula']],
  [21, ['Nave ammiraglia aliena']],
  [9, ['Mercante specializzato']],
  [4, ['Nave madre aliena']],
];

const key = (name: string) => name.replace(/\s+/g, ' ').trim().toLowerCase();
const COUNTS = new Map(TYPES.flatMap(([count, names]) => names.map((n) => [key(n), count] as const)));

/**
 * Four levels, shown as pips on the cards instead of the bare odds (Nicola, 2026-12-11): 7 common types,
 * 11 uncommon, 4 rare, 2 very rare.
 */
export const RARITY_TIERS = ['common', 'uncommon', 'rare', 'veryRare'] as const;
export type RarityTier = (typeof RARITY_TIERS)[number];

export interface Rarity {
  /** Offers of this type among those counted. */
  count: number;
  /** About one offer in `oneIn` is of this type. */
  oneIn: number;
  tier: RarityTier;
}

/** By share of the offers: from 5% common, from 2% uncommon, from 0.5% rare, below that very rare. */
export function tierOf(count: number): RarityTier {
  const share = count / OFFERS;
  return share >= 0.05 ? 'common' : share >= 0.02 ? 'uncommon' : share >= 0.005 ? 'rare' : 'veryRare';
}

/** How many pips of four a level fills: 1 common … 4 very rare. */
export const pipsOf = (tier: RarityTier): number => RARITY_TIERS.indexOf(tier) + 1;

/** The rarity of an anomaly type by its name on the card; null when the name is not a known type. */
export function rarityOf(name: string): Rarity | null {
  const count = COUNTS.get(key(name));
  return count ? { count, oneIn: Math.round(OFFERS / count), tier: tierOf(count) } : null;
}
