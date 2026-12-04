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
 * - System fonts only: no font is fetched (AGENTS.md: nothing leaves the browser) and an embedded one costs
 *   about 30 KB per weight.
 * Resource, queue and age colours have no hook (DESIGN.md, Product Truth Rule).
 */
import { THEME_DEFAULTS, type ThemeKey } from '../core/sheet';

export type ThemeId = 'plancia' | 'terminale' | 'nebula';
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
  display: MONO, 'display-stretch': 'normal', 'display-case': 'uppercase', 'display-tracking': '0.06em',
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
  display: SYSTEM, 'display-weight': '600', 'display-stretch': 'normal', 'display-tracking': '0.01em',
};

export const THEMES: Record<ThemeId, ThemeValues> = { plancia: {}, terminale: TERMINALE, nebula: NEBULA };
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
    accent, 'r-sample': `${6 * Number(v.round)}px`, 'r-mark': `${4 * Number(v.round)}px`, 'tab-mark': v['tab-mark'], 'zone-radius': v['zone-radius'], 'zone-outline': v['zone-outline'],
    display: v.display, 'display-weight': v['display-weight'], 'display-stretch': v['display-stretch'], 'display-case': v['display-case'] === 'revert' ? 'none' : v['display-case'],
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
