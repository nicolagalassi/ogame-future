/**
 * Links to the community battle simulators and the combat report converter, built from the
 * report's API key (the code the game itself offers "for a compatible battle simulator").
 * Same tools and URL shapes as OGLight.
 *
 * COMPLIANCE (AGENTS.md §1.9): nothing is sent by Future. The player clicks a link that opens the
 * tool in a new tab with the report's API key and, for the simulators, the player's own combat
 * research levels so the attacker side is filled in. Opening it is the player's choice.
 */
import type { ShipBonus } from '../data/bonuses';
import type { Side } from './wave-sim';

export const OSIMS = 'https://www.ogameutilities.it/Osims/';
export const OGAME_TOOLS_SIM = 'https://simulator.ogame-tools.com/';
export const OGOTCHA = 'https://ogotcha.oplanet.eu/';

/** The simulator the player picked in the settings (Osims by default). */
export type SimTool = 'osims' | 'ogametools';
export const SIM_KEY = 'sim.tool';
export const SIM_TOOLS: Record<SimTool, { name: string; url: string }> = {
  osims: { name: 'Osims', url: OSIMS },
  ogametools: { name: 'OGame Simulator', url: OGAME_TOOLS_SIM },
};
export const simTool = (v: unknown): SimTool => (v === 'ogametools' ? 'ogametools' : 'osims');

/** Combat research the simulators use: weapons, shielding, armour, hyperspace, the three drives. */
const SIM_RESEARCH = [109, 110, 111, 114, 115, 117, 118];
/** Character class id of the General (2): +2 levels to weapons, shielding and armour in battle. */
const GENERAL = 2;
/** Alliance class id of the Warriors (1): +1 level to the three combat techs. */
const WARRIORS = 1;

export interface Attacker {
  coords: string;
  researches: Record<string, number>;
  classId: number;
  /** Alliance class id (0 none, 1 warriors, 2 traders, 3 researchers). */
  allianceClass?: number;
  /** Lifeform bonuses: per ship (fractions) and the class booster per class id. */
  lf?: { ships?: Record<string, ShipBonus>; classBooster?: Record<string, number> };
}

/** Language path the tools understand ("us" → "en", "ar" → "es", as OGLight). */
export const toolLang = (lang: string) => (lang === 'us' ? 'en' : lang === 'ar' ? 'es' : lang || 'en');

/**
 * The `#prefill=` payload, filled like OGLight's: the attacker's planet, combat research (with the
 * General's +2 and its lifeform boost, and the Warriors' +1), class, alliance class and the lifeform
 * bonuses of each ship. The defender comes from the report's key.
 */
/**
 * The player's side of a simulation, filled like OGLight's: combat research (with the General's +2 and
 * its lifeform boost, and the Warriors' +1), class, alliance class and the lifeform bonuses of each ship.
 */
function playerSide(attacker: Attacker | null) {
  const cls = attacker?.classId ?? 0;
  const booster = attacker?.lf?.classBooster?.[String(cls)] ?? 0;
  // OGLight: the General gets +2 combat levels, +1 more for every 50% of class booster.
  let bonus = cls === GENERAL ? 2 + Math.floor((booster * 100) / 50) : 0;
  if (attacker?.allianceClass === WARRIORS) bonus++;
  const research: Record<string, { level: number }> = {};
  for (const id of SIM_RESEARCH) research[id] = { level: (attacker?.researches[String(id)] ?? 0) + (id <= 111 ? bonus : 0) };
  const lifeformBonuses: Record<string, unknown> = { BaseStatsBooster: {}, CharacterClassBooster: { [cls]: booster } };
  for (const [id, b] of Object.entries(attacker?.lf?.ships ?? {})) {
    (lifeformBonuses.BaseStatsBooster as Record<string, unknown>)[id] = { weapon: b.weapon, shield: b.shield, armor: b.armor, cargo: b.cargo, speed: b.speed };
    if (b.fuel) lifeformBonuses.ShipFuelConsumption = Math.abs(b.fuel);
  }
  return { research, class: cls, characterClassesEnabled: true, allianceClass: attacker?.allianceClass ?? 0, lifeformBonuses };
}

const planetOf = (c: string) => {
  const [galaxy, system, position] = c.split(':');
  return { galaxy, system, position };
};

/**
 * The `#prefill=` payload, filled like OGLight's: the attacker's planet and side (see playerSide).
 * The defender comes from the report's key.
 */
export function simPrefill(server: string, attacker: Attacker | null, defenderCoords: string): string {
  const data = {
    settings: { server },
    0: [{ planet: planetOf(attacker?.coords ?? '0:0:0'), ...playerSide(attacker) }],
    1: [{ planet: planetOf(defenderCoords), research: {}, resources: {}, defence: {} }],
  };
  return btoa(JSON.stringify(data));
}

/**
 * An Orion wave as the game offers it "for a compatible battle simulator" (the API button of the
 * wave): the NPC fleet with its research, ships and their bonuses (fractions).
 */
export interface WaveFleet {
  coords: string;
  characterClassId?: number;
  allianceClassId?: number;
  researches?: Record<string, number>;
  ships?: Record<string, WaveUnit>;
  /** The anomaly's defences: seen empty (`[]`) so far; read as a map by id or as a list with the id inside. */
  defenses?: Record<string, WaveUnit | number> | (WaveUnit & { id?: number | string; technologyId?: number | string })[];
  bonuses?: { characterClassBooster?: Record<string, number> };
}
type WaveUnit = { amount?: number; weapon?: number; shield?: number; armor?: number; cargo?: number; speed?: number };

/** The wave's defences as id → { amount, bonuses }, whatever shape the game gives them in. */
function waveDefences(wave: WaveFleet): Record<string, WaveUnit> {
  const out: Record<string, WaveUnit> = {};
  const d = wave.defenses;
  if (Array.isArray(d)) {
    for (const x of d) {
      const id = String(x?.technologyId ?? x?.id ?? '');
      if (id) out[id] = x;
    }
  } else if (d && typeof d === 'object') for (const [id, x] of Object.entries(d)) out[id] = typeof x === 'number' ? { amount: x } : x;
  return out;
}

/**
 * A wave in the simulator: the player attacks (side 0: research, class and bonuses as for the reports; the
 * ships are added in the simulator, the page does not say which), the anomaly defends (side 1: the wave's
 * fleet and its defences, with the research and bonuses of the game's data). Orion can have defences, so
 * the anomaly is the defender (Nicola, 2026-12-01). Defence ids (400 and up) found among the ships go with
 * the defences.
 */
export function waveSimPrefill(server: string, wave: WaveFleet, player: Attacker | null): string {
  const research: Record<string, { level: number }> = {};
  for (const [id, level] of Object.entries(wave.researches ?? {})) research[id] = { level };
  const ships: Record<string, { count: number }> = {};
  const defence: Record<string, { count: number }> = {};
  const base: Record<string, unknown> = {};
  const add = (id: string, x: WaveUnit, into: Record<string, { count: number }>) => {
    if (!x?.amount) return;
    into[id] = { count: x.amount };
    base[id] = { weapon: x.weapon ?? 0, shield: x.shield ?? 0, armor: x.armor ?? 0, cargo: x.cargo ?? 0, speed: x.speed ?? 0 };
  };
  for (const [id, x] of Object.entries(wave.ships ?? {})) add(id, x, Number(id) >= 400 ? defence : ships);
  for (const [id, x] of Object.entries(waveDefences(wave))) add(id, x, defence);
  const data = {
    settings: { server },
    0: [{ planet: planetOf(player?.coords ?? '0:0:0'), ...playerSide(player) }],
    1: [{ planet: planetOf(wave.coords), research, class: wave.characterClassId ?? 0, allianceClass: wave.allianceClassId ?? 0, ships, defence, resources: {}, lifeformBonuses: { BaseStatsBooster: base, CharacterClassBooster: wave.bonuses?.characterClassBooster ?? {} } }],
  };
  return btoa(JSON.stringify(data));
}

const techOf = (level: (id: string) => number): Side['tech'] => [level('109'), level('110'), level('111')];
/** The player's side for Future's own simulation: the same levels and bonuses as the links; no ships yet. */
export function mySide(player: Attacker | null, ids: readonly (string | number)[]): Side {
  const { research } = playerSide(player);
  return { tech: techOf((id) => research[id]?.level ?? 0), units: Object.fromEntries(ids.map((id) => [id, { n: 0, ...player?.lf?.ships?.[String(id)] }])) };
}
/** A wave's side, ships and defences together. */
export function waveSide(wave: WaveFleet): Side {
  const units = { ...wave.ships, ...waveDefences(wave) };
  return { tech: techOf((id) => wave.researches?.[id] ?? 0), units: Object.fromEntries(Object.entries(units).flatMap(([id, x]) => (x?.amount ? [[id, { ...x, n: x.amount }]] : []))) };
}

/** A fleet seen in the event list or the phalanx: where it flies, its ships and defences by id, its cargo. */
export interface SeenFleet {
  origin: string;
  destination: string;
  ships: Record<string, number>;
  cargo: { metal: number; crystal: number; deuterium: number };
}

/** What one of the player's bodies has to fight with, by id (last reading of that body). */
export interface HomeUnits {
  ships: Record<string, number>;
  defence: Record<string, number>;
}

const counts = (m: Record<string, number>) => Object.fromEntries(Object.entries(m).filter(([, n]) => n > 0).map(([id, n]) => [id, { count: n }]));

/**
 * An enemy fleet seen in the event list or the phalanx, in the simulator (OGLight's cases, own fleets left out:
 * Nicola, 2026-12-05):
 * - `role: 'defend'`, it comes at one of the player's bodies: the fleet attacks (side 0, its research is not
 *   known), the player defends there with that body's ships and defences (`home`) and their research;
 * - `role: 'hit'`, anywhere else: the player attacks it (research and bonuses; the ships are added in the
 *   simulator), the fleet defends where it lands, with its cargo as the loot.
 */
export function fleetSimPrefill(server: string, fleet: SeenFleet, player: Attacker | null, role: 'defend' | 'hit', home: HomeUnits | null = null): string {
  const me = playerSide(player);
  const ships = counts(fleet.ships);
  const loot = { metal: fleet.cargo.metal, crystal: fleet.cargo.crystal, deuterium: fleet.cargo.deuterium };
  const data =
    role === 'defend'
      ? {
          settings: { server },
          0: [{ planet: planetOf(fleet.origin), research: {}, ships }],
          1: [{ planet: planetOf(fleet.destination), ...me, ships: counts(home?.ships ?? {}), defence: counts(home?.defence ?? {}), resources: {} }],
        }
      : {
          settings: { server },
          0: [{ planet: planetOf(player?.coords ?? '0:0:0'), ...me }],
          1: [{ planet: planetOf(fleet.destination), research: {}, ships, defence: {}, resources: loot }],
        };
  return btoa(JSON.stringify(data));
}

/** The picked simulator with a prefilled battle and no report: `<tool>/<lang>#prefill=…`. */
export const prefillLink = (tool: SimTool, lang: string, prefill: string): string => `${SIM_TOOLS[tool].url}${toolLang(lang)}#prefill=${prefill}`;

/** The picked simulator with the report loaded: `<tool>/<lang>?SR_KEY=…#prefill=…`, as OGLight builds it. */
export function simLink(tool: SimTool, apiKey: string, lang: string, prefill: string): string {
  return `${SIM_TOOLS[tool].url}${toolLang(lang)}?SR_KEY=${encodeURIComponent(apiKey)}#prefill=${prefill}`;
}


export function converterLink(apiKey: string, lang: string): string {
  return `${OGOTCHA}${toolLang(lang)}?CR_KEY=${encodeURIComponent(apiKey)}`;
}
