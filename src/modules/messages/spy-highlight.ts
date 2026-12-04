/**
 * Highlights in the spy table (Settings › Mail): the loot or fleet cell takes a colour when its value reaches
 * a threshold the player set, as "loot from 1G yellow, from 5G red". The highest threshold reached wins.
 * Stored data only, nothing on the network.
 */
import { HIGHLIGHT_COLORS } from '../../core/sheet';

export const SPY_HIGHLIGHT_KEY = 'spy.highlight';
export type HlColor = keyof typeof HIGHLIGHT_COLORS;
export const HL_COLORS = Object.keys(HIGHLIGHT_COLORS) as HlColor[];
/** The columns that can be highlighted: the loot you carry away and the fleet's value in resources. */
export type HlMetric = 'loot' | 'fleet';
export const HL_METRICS: HlMetric[] = ['loot', 'fleet'];
export interface Tier {
  min: number;
  color: HlColor;
}
export type Highlights = Record<HlMetric, Tier[]>;
/** Thresholds per column: three colours are enough to tell targets apart at a glance. */
export const HL_MAX = 3;
/** Nicola's example: yellow from 1G, red from 5G. */
export const DEFAULT_HIGHLIGHTS: Highlights = {
  loot: [{ min: 1e9, color: 'yellow' }, { min: 5e9, color: 'red' }],
  fleet: [{ min: 1e9, color: 'yellow' }, { min: 5e9, color: 'red' }],
};

const tierOk = (x: unknown): x is Tier => {
  const t = x as Tier | null;
  return !!t && typeof t.min === 'number' && Number.isFinite(t.min) && t.min > 0 && HL_COLORS.includes(t.color);
};

/** The saved thresholds, lowest first; a column saved badly (or never) gets the default one. */
export function highlights(saved: unknown): Highlights {
  const s = (saved ?? {}) as Partial<Record<HlMetric, unknown>>;
  const out = {} as Highlights;
  for (const k of HL_METRICS) {
    const list = s[k];
    out[k] = Array.isArray(list) && list.every(tierOk) ? [...list].sort((a, b) => a.min - b.min).slice(0, HL_MAX) : DEFAULT_HIGHLIGHTS[k];
  }
  return out;
}

/** The highest threshold `value` reaches, or none (a hidden fleet, -1, never matches). */
export function tierFor(value: number, tiers: Tier[]): Tier | null {
  let best: Tier | null = null;
  for (const t of tiers) if (value >= t.min && (!best || t.min > best.min)) best = t;
  return best;
}
