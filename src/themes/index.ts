/**
 * Themes: each one a set of values for the hooks in core/sheet.ts (THEME_DEFAULTS), written as one style on
 * the document (`:root { --fut-t-*: … }`). Every Future surface reads its look through those hooks, so the
 * whole tool changes at once, shadow roots included, and nothing is redrawn. The board (Plancia) sets nothing:
 * it is today's look, the defaults themselves.
 *
 * Rules for a theme (tests/themes.test.ts checks the first two):
 * - Dark only: the text Future prints on the game's own panels keeps fixed colours (PAGE_TOKENS), so every
 *   surface must keep them at 4.5:1, as it keeps its own text.
 * - Plain values: a value is resolved on :root, where the windows' tokens (`var(--accent)`) do not exist.
 * - `heading` only: titles, tabs and buttons take any face; `display` (figures, dense rows such as the planet
 *   list) stays the condensed face, or rows overflow.
 * - System fonts only: no font is fetched (AGENTS.md: nothing leaves the browser) and an embedded one costs
 *   about 30 KB per weight.
 * Resource, queue and age colours have no hook (DESIGN.md, Product Truth Rule).
 */
import { THEME_DEFAULTS, type ThemeKey } from '../core/sheet';

export type ThemeId = 'plancia' | 'terminale' | 'nebula' | 'neon';
export type ThemeValues = Partial<Record<ThemeKey, string>>;

/** Where the player's choice is kept: one per browser, for every universe (store namespace `future`). */
export const THEME_KEY = 'theme';
const STYLE_ID = 'fut-theme';

const MONO = 'ui-monospace, "Cascadia Mono", "SF Mono", Menlo, Consolas, "Liberation Mono", "DejaVu Sans Mono", monospace';
const SYSTEM = 'system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';

/** Terminale: a console. Square corners, hairline-outlined zones, capitals spaced out, teal on near-black green. */
const TERMINALE: ThemeValues = {
  bg: '#070F0D', surface: '#0F1C19', raised: '#0B1513', band: '#0C1A17', 'band-2': '#12241F', 'band-hover': '#183229',
  line: '#1D332D', 'line-soft': '#152622', faint: '#3B544C', 'line-strong': '#27443C', 'line-hover': '#3F665B', 'accent-line': '#1F7A68', hover: '#13271F',
  text: '#D8F5EC', 'text-2': '#BBDFD4', label: '#93BDB1', muted: '#86B0A4', quiet: '#7AA498', 'on-band': '#C2E7DC',
  accent: '#3EE6C1', 'accent-hi': '#80F2D9', 'on-accent': '#03110D', 'accent-soft': '#0F2B24', link: '#72D4E9', selection: '#1E5446',
  tile: '#6FA59A', veil: '#06110E',
  scrim: 'rgba(2,8,6,0.82)', 'shadow-panel': '0 0 0 1px #27443C, 0 24px 64px rgba(0,0,0,0.7)',
  round: '0', 'zone-outline': '1px solid #1D332D', 'panel-outline': '1px solid #27443C', 'tab-mark': '-2px',
  heading: MONO, 'display-case': 'uppercase', 'display-tracking': '0.06em',
};

/** Nebula: soft and round. Violet on deep indigo, generous corners, the main button drawn as an outline, upright letters. */
const NEBULA: ThemeValues = {
  bg: '#110E1B', surface: '#1C172E', raised: '#161224', band: '#1D1633', 'band-2': '#271E43', 'band-hover': '#322857',
  line: '#2B2444', 'line-soft': '#211B37', faint: '#4D4570', 'line-strong': '#3A3160', 'line-hover': '#5E5390', 'accent-line': '#6E4FB8', hover: '#241D3C',
  text: '#EEE9FA', 'text-2': '#D6CFEA', label: '#B3AACB', muted: '#A59CBE', quiet: '#968DB1', 'on-band': '#DCD5F0',
  accent: '#B48CFF', 'accent-hi': '#CDB2FF', 'on-accent': '#1A0F33', 'accent-soft': '#2A2048', link: '#A3BBFF', selection: '#43327A',
  tile: '#9A88C8', veil: '#140F22',
  scrim: 'rgba(10,6,20,0.78)', 'shadow-panel': '0 24px 80px rgba(18,6,44,0.75)',
  round: '1.8', 'zone-radius': '8px',
  'act-fill': 'transparent', 'act-text': '#CDB2FF', 'act-fill-hover': '#2A2048',
  heading: SYSTEM, 'display-tracking': '0.01em',
};

/** Neon: a night console. Navy glass, cyan glow on the window and its zones, violet links, round corners, outlined button. */
const NEON: ThemeValues = {
  bg: '#070B18', surface: '#0F1730', raised: '#0B1124', band: '#0C1430', 'band-2': '#131D40', 'band-hover': '#1B2856',
  line: '#1C2A50', 'line-soft': '#141F3E', faint: '#3A4A78', 'line-strong': '#25386A', 'line-hover': '#3D5A9A', 'accent-line': '#1592AE', hover: '#142043',
  text: '#EAF6FF', 'text-2': '#CFE0F5', label: '#A3B8D8', muted: '#97ADCF', quiet: '#8CA2C6', 'on-band': '#D4E4F7',
  accent: '#22D3EE', 'accent-hi': '#7DEBFA', 'on-accent': '#03141C', 'accent-soft': '#0A2A3E', link: '#C08BFF', selection: '#1B4A6B',
  tile: '#6E8CC4', veil: '#060A16',
  scrim: 'rgba(3,6,16,0.8)', 'shadow-panel': '0 0 0 1px rgba(34,211,238,0.5), 0 0 32px rgba(34,211,238,0.18), 0 24px 64px rgba(0,0,0,0.7)',
  round: '1.6', 'zone-radius': '8px', 'zone-outline': '1px solid rgba(34,211,238,0.22)', 'zone-shadow': '0 0 12px rgba(34,211,238,0.08)',
  'act-fill': 'transparent', 'act-text': '#7DEBFA', 'act-fill-hover': '#0A2A3E',
  heading: SYSTEM, 'display-tracking': '0.02em',
};

export const THEMES: Record<ThemeId, ThemeValues> = { plancia: {}, terminale: TERMINALE, nebula: NEBULA, neon: NEON };
export const THEME_IDS = Object.keys(THEMES) as ThemeId[];

export const isThemeId = (v: unknown): v is ThemeId => typeof v === 'string' && v in THEMES;

/** The theme's hooks as declarations, one per line. */
export const themeDeclarations = (values: ThemeValues): string =>
  Object.entries(values).map(([k, v]) => `--fut-t-${k}: ${v};`).join('\n  ');

/**
 * What a theme's sample in Settings needs, as plain values (`--p-*` on the sample): the sample shows that theme
 * whatever theme the page wears, so nothing may fall back to the page's own hooks.
 */
export function themeSample(id: ThemeId): Record<string, string> {
  const v = { ...THEME_DEFAULTS, ...THEMES[id] };
  const accent = v.accent;
  return {
    band: v.band, 'band-2': v['band-2'], raised: v.raised, surface: v.surface, line: v.line, text: v.text, label: v.label, 'on-band': v['on-band'],
    accent, 'r-sample': `${6 * Number(v.round)}px`, 'r-mark': `${4 * Number(v.round)}px`, 'tab-mark': v['tab-mark'], 'zone-radius': v['zone-radius'], 'zone-outline': v['zone-outline'], 'zone-shadow': v['zone-shadow'],
    display: v.display, heading: v.heading, 'display-weight': v['display-weight'], 'display-stretch': v['display-stretch'], 'display-case': v['display-case'] === 'revert' ? 'none' : v['display-case'],
    'display-tracking': v['display-tracking'] === 'revert' ? 'normal' : v['display-tracking'],
    'act-fill': v['act-fill'] === 'var(--accent)' ? accent : v['act-fill'], 'act-text': v['act-text'] === 'var(--on-accent)' ? v['on-accent'] : v['act-text'],
  };
}

/** Puts the theme on the page (or takes it away for the board): every surface follows at once. */
export function applyTheme(doc: Document, id: ThemeId): void {
  const values = THEMES[id];
  let style = doc.getElementById(STYLE_ID);
  if (!Object.keys(values).length) {
    style?.remove();
    return;
  }
  if (!style) {
    style = doc.createElement('style');
    style.id = STYLE_ID;
    (doc.head ?? doc.documentElement).append(style);
  }
  style.textContent = `:root {\n  ${themeDeclarations(values)}\n}`;
}
