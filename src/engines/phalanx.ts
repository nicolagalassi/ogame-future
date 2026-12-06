/**
 * Sensor Phalanx range (asked by Nicola, 2026-12-06): level² − 1 systems on each side of the moon's system,
 * times the Discoverer's bonus (+20%, raised by the Kaelesh class enhancement). Checked against the
 * ProxyForGame moon calculator: level 10 → 99, Discoverer 118, Discoverer with +50% enhancement 128.
 */

/** Systems the phalanx sees on each side. `bonus` is a fraction (0.2 = +20%). */
export const phalanxRange = (level: number, bonus = 0): number => (level > 0 ? Math.floor((level * level - 1) * (1 + bonus)) : 0);

/** The Discoverer's phalanx bonus: 20% times the class enhancement (0.5 = +50%); none for other classes. */
export const discovererPhalanxBonus = (discoverer: boolean, enhancement = 0): number => (discoverer ? 0.2 * (1 + Math.max(0, enhancement)) : 0);

/**
 * The systems seen from `system`, as one or two spans (two when a round galaxy wraps past its last system).
 * The whole galaxy when the range reaches it.
 */
export function phalanxSpans(system: number, range: number, systems: number, round: boolean): { from: number; to: number }[] {
  if (range * 2 + 1 >= systems) return [{ from: 1, to: systems }];
  const from = system - range;
  const to = system + range;
  if (!round) return [{ from: Math.max(1, from), to: Math.min(systems, to) }];
  if (from < 1) return [{ from: from + systems, to: systems }, { from: 1, to }];
  if (to > systems) return [{ from, to: systems }, { from: 1, to: to - systems }];
  return [{ from, to }];
}
