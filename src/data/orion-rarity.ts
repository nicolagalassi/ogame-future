/**
 * How often each anomaly type comes out of the Orion scanner: offers of that type out of all the offers
 * counted. Source: ogameutilities.it, Ogame-Orion «Simulazione scansioni» (scan-data.mjs, 2026-12-09):
 * 358 real scans at the maximum scanner level of 3 accounts on a test server, 2,327 offers. Only the
 * aggregated counts per type are kept here; the page says the tables may change as more scans come in.
 *
 * The cards carry no type id, only the name in the server's language: a type is found by its exact name
 * (spaces and case aside), so "Incontro alieno" is not "Incontro alieno piccolo". All the Italian names
 * are the source's; the English ones are only those read on s808-en cards (2026-12-26). These counts are
 * only the start: the player's own scanner offers replace them as they come in (rarityModel), and a name
 * the source does not know is learned the same way, in any language.
 */

/** The tool the counts come from (a friend's, credited with a link on the Orion page: Nicola, 2026-12-11). */
export const RARITY_SOURCE = { name: 'OGame Utilities', url: 'https://www.ogameutilities.it/Ogame-Orion/' } as const;

/** The offers the source counted (in 358 scans). */
const SOURCE_OFFERS = 2_327;

/** Offers per type, with its names: Italian first, then the English ones seen in game. */
const TYPES: readonly [count: number, names: readonly string[]][] = [
  [279, ['Incontro alieno piccolo', 'Small Alien Encounter']],
  [226, ['Incontro alieno medio']],
  [204, ['Consegna: Metallo']],
  [189, ['Incontro alieno', 'Alien Encounter']],
  [182, ['Consegna: Cristallo', 'Delivery: Crystal']],
  [147, ['Incontro pirata medio']],
  [143, ['Soccorso', 'Rescue']],
  [97, ['Salvataggio Forme di vita']],
  [92, ['Risorsa: Deuterio']],
  [88, ['Risorsa: Cristallo']],
  [87, ['Risorsa: Metallo']],
  [79, ['Spedizione di valore']],
  [76, ['Consegna: Deuterio', 'Delivery: Deuterium']],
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

/**
 * Each type's reward multiplier, by its place in TYPES: read on an account's offers and claims (2026-12-26), whole numbers once the
 * account's own bonuses are taken away. 0: not seen paid in resources yet.
 */
const TYPE_M: readonly number[] = [12, 13, 13, 18, 13, 14, 15, 13, 13, 13, 13, 11, 13, 18, 0, 0, 0, 25, 20, 13, 13, 20, 20, 0];

const key = (name: string) => name.replace(/\s+/g, ' ').trim().toLowerCase();
/** A type's names (any language) → its row in TYPES. */
const ID = new Map(TYPES.flatMap(([, names], i) => names.map((n) => [key(n), String(i)] as const)));

/** A type's reward multiplier, by its name in a language known; undefined when not known. */
export const typeM = (name: string): number | undefined => TYPE_M[Number(ID.get(key(name)) ?? -1)] || undefined;

/** The names of the types known, each with its other names. */
export const TYPE_NAMES: readonly (readonly string[])[] = TYPES.map(([, names]) => names);

/** Four levels, shown as pips on the cards instead of the bare odds (Nicola, 2026-12-11). */
export const RARITY_TIERS = ['common', 'uncommon', 'rare', 'veryRare'] as const;
export type RarityTier = (typeof RARITY_TIERS)[number];

/** How many pips of four a level fills: 1 common … 4 very rare. */
export const pipsOf = (tier: RarityTier): number => RARITY_TIERS.indexOf(tier) + 1;

// ---------- learned from the player's own scanner (Nicola, 2026-12-21) ----------

/**
 * The offers seen on the scanner, each once: «coords|name|level|cost» → [its type name, when first seen, its MSU
 * per lithium when it had a cost]. The cards carry no id and are read again on every redraw: the key is what
 * tells one offer from another.
 */
export type Offers = Record<string, [name: string, at: number, x?: number]>;
export const OFFERS_KEY = 'orion.offers';
/**
 * Offers to learn the odds: the source's own count is near 2,300. Counted in offers, not scans, since a scan
 * shows more offers as the scanner level goes up. Below this the source's shares fill in what is missing.
 */
export const LEARN_OFFERS = 650;
/** Only the latest offers count: the odds change with the scanner level. */
export const OFFERS_WINDOW = 2_000;

/** The offers on screen written down, each once; the oldest dropped past the window. Null when nothing is new. */
export function noteOffers(offers: Offers, seen: readonly { key: string; name: string; x?: number }[], now: number): Offers | null {
  const add = seen.filter((o) => o.key && o.name && !offers[o.key]);
  if (!add.length) return null;
  return windowed({ ...offers, ...Object.fromEntries(add.map((o) => [o.key, o.x === undefined ? [o.name, now] : [o.name, now, o.x]])) });
}

// ---------- the grade: how good an offer is among those seen ----------

/**
 * The grades, worst first: `share` of the offers seen, the verdict's `tier` (its colour and word), `w` its width on the
 * scales (not the share: 5% would not hold its letters). S+ the best 5% (Nicola, 2026-12-26: the best tenth held both
 * common types with many waves, ×33, and the rare ones, ×52), S up to 10%, A up to 30%, B up to 70%, C the rest.
 */
export const GRADES = [
  { g: 'C', tier: 'poor', share: 0.3, w: 28 },
  { g: 'B', tier: 'fair', share: 0.4, w: 30 },
  { g: 'A', tier: 'good', share: 0.2, w: 18 },
  { g: 'S', tier: 'top', share: 0.05, w: 12 },
  { g: 'S+', tier: 'best', share: 0.05, w: 12 },
] as const;
export type Grade = (typeof GRADES)[number]['g'];
/** The star of S+, as a clip-path. */
export const STAR = 'polygon(50% 0, 62% 35%, 98% 36%, 69% 58%, 79% 93%, 50% 72%, 21% 93%, 31% 58%, 2% 36%, 38% 35%)';
export const gradeTier = (g: Grade) => GRADES.find((x) => x.g === g)!.tier;
/** Where an offer better than `beaten` of those seen (0 … 1) falls on a scale, in %. */
export function gradeSpot(beaten: number): number {
  let at = 0, left = beaten;
  for (const { share, w } of GRADES) {
    if (left <= share) return at + (Math.max(0, left) / share) * w;
    left -= share;
    at += w;
  }
  return 100;
}
/** Offers with a value needed before a grade means anything. */
export const LEARN_GRADE = 100;

export interface GradeModel {
  /** Offers with a value counted. */
  n: number;
  /** The grade of an offer worth `x` MSU per lithium, with the share of the offers seen worth more; null while learning. */
  of(x: number): { grade: Grade; better: number } | null;
  /** The × from which each grade starts; null while learning. */
  cuts: Record<Exclude<Grade, 'C'>, number> | null;
}

/**
 * How an offer's MSU per lithium ranks among the latest offers seen on the scanner, each carried to what it would
 * pay today (`toNow`): else after a bonus every new offer beats the old ones.
 */
export function gradeModel(offers: Offers, toNow: (at: number) => number = () => 1): GradeModel {
  // Not a 0: a card with ships only noted before its value could be estimated (1.29.0).
  const xs = Object.values(offers).flatMap((o) => (typeof o[2] === 'number' && o[2] > 0 ? [o[2] * toNow(o[1])] : []));
  const down = [...xs].sort((a, b) => b - a);
  const from = (share: number) => down[Math.max(0, Math.ceil(share * down.length) - 1)]!;
  return {
    n: xs.length,
    cuts: xs.length < LEARN_GRADE ? null : { 'S+': from(0.05), S: from(0.1), A: from(0.3), B: from(0.7) },
    of(x) {
      if (xs.length < LEARN_GRADE) return null;
      const better = xs.filter((y) => y > x).length / xs.length;
      return { grade: better < 0.05 ? 'S+' : better < 0.1 ? 'S' : better < 0.3 ? 'A' : better < 0.7 ? 'B' : 'C', better };
    },
  };
}

/** The newest offers within the window. */
function windowed(offers: Offers): Offers {
  const all = Object.entries(offers);
  if (all.length <= OFFERS_WINDOW) return offers;
  return Object.fromEntries(all.sort((a, b) => b[1][1] - a[1][1] || (a[0] < b[0] ? -1 : 1)).slice(0, OFFERS_WINDOW));
}

/** Two devices' offers made one: each offer once, when it was first seen, the newest kept within the window. */
export function mergeOffers(a: Offers, b: Offers): Offers {
  const all: Offers = { ...a };
  for (const [k, v] of Object.entries(b)) if (!all[k] || v[1] < all[k]![1]) all[k] = v;
  return windowed(all);
}

export interface Rarity {
  /** Offers of this type the player saw. */
  count: number;
  /** About one offer in `oneIn` is of this type. */
  oneIn: number;
  tier: RarityTier;
}

export interface RarityModel {
  of(name: string): Rarity | null;
  /** Offers of the player's counted (at most the window). */
  own: number;
  /** The source still fills in: fewer than LEARN_OFFERS of the player's. */
  seeded: boolean;
}

/**
 * Each type's share: the player's own offers, plus the source's shares for the offers still missing to
 * LEARN_OFFERS. The levels have no fixed share: the types from the most offered down, the first half of the
 * offers common, up to 80% uncommon, up to 95% rare, the rest very rare. Types offered alike share a level.
 */
export function rarityModel(offers: Offers): RarityModel {
  const typeOf = (name: string) => ID.get(key(name)) ?? key(name);
  const own = new Map<string, number>();
  const list = Object.values(offers);
  for (const [name] of list) own.set(typeOf(name), (own.get(typeOf(name)) ?? 0) + 1);
  const fill = Math.max(0, LEARN_OFFERS - list.length);
  const total = list.length + fill;
  const eff = new Map(own);
  if (fill) TYPES.forEach(([count], i) => eff.set(String(i), (eff.get(String(i)) ?? 0) + (count * fill) / SOURCE_OFFERS));
  const tiers = new Map<string, RarityTier>();
  let before = 0;
  let last = -1;
  let tier: RarityTier = 'common';
  for (const [id, n] of [...eff].sort((a, b) => b[1] - a[1])) {
    // Alike in count, alike in level: a single new offer does not split a tie across a boundary.
    if (n !== last) tier = before < 0.5 * total ? 'common' : before < 0.8 * total ? 'uncommon' : before < 0.95 * total ? 'rare' : 'veryRare';
    tiers.set(id, tier);
    before += n;
    last = n;
  }
  return {
    own: list.length,
    seeded: fill > 0,
    of(name) {
      const id = typeOf(name);
      const n = eff.get(id);
      return name.trim() && n ? { count: own.get(id) ?? 0, oneIn: Math.max(1, Math.round(total / n)), tier: tiers.get(id)! } : null;
    },
  };
}
