/**
 * Themes: each one a set of values for the hooks in core/sheet.ts (THEME_DEFAULTS), written as one style on
 * the document (`:root { --fut-t-*: … }`). Every Future surface reads its look through those hooks, so the
 * whole tool changes at once, shadow roots included, and nothing is redrawn. The board (Plancia) sets nothing:
 * it is today's look, the defaults themselves.
 *
 * The row of the current planet keeps the theme's quiet accent line: the frame of the body you are on (planet
 * or moon, in the theme's accent) must stay the brightest mark in the list, as on the board.
 *
 * Rules for a theme (tests/themes.test.ts checks them):
 * - Dark only: the text Future prints on the game's own panels keeps fixed colours (PAGE_TOKENS), so every
 *   surface must keep them at 4.5:1, as it keeps its own text.
 * - Plain values: a value is resolved on :root, where the windows' tokens (`var(--accent)`) do not exist.
 * - `heading` only: titles, tabs and buttons take any face; `display` (figures, dense rows such as the planet
 *   list) stays the condensed face, or rows overflow.
 * - Fonts: system faces, or one carried here (base64, SIL OFL, credited in scripts/build.mjs): nothing is
 *   fetched (AGENTS.md: nothing leaves the browser).
 * Resource, queue and age colours have no hook (DESIGN.md, Product Truth Rule).
 */
import { THEME_DEFAULTS, type ThemeColor, type ThemeKey } from '../core/sheet';
import rajdhani from './fonts/rajdhani-600.woff2';
import nunito from './fonts/nunito-700.woff2';

export type ThemeId = 'plancia' | 'terminale' | 'nebula' | 'neon';
export type ThemeValues = Partial<Record<ThemeKey, string>>;

/** Where the player's choice is kept: one per browser, for every universe (store namespace `future`). */
export const THEME_KEY = 'theme';
const STYLE_ID = 'fut-theme';
const FONTS_ID = 'fut-theme-fonts';

const SYSTEM = 'system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';
const MONO = 'ui-monospace, "Cascadia Mono", "SF Mono", Menlo, Consolas, "Liberation Mono", "DejaVu Sans Mono", monospace';
const RAJDHANI = `'Future Rajdhani', ${SYSTEM}`;
const NUNITO = `'Future Nunito', ${SYSTEM}`;
/** One weight each, matched for the whole range so headings (600) and ghost buttons (500) use it as drawn. */
const face = (family: string, data: string) =>
  `@font-face { font-family: '${family}'; font-style: normal; font-weight: 400 900; font-display: swap; src: url(data:font/woff2;base64,${data}) format('woff2'); }`;
const FONT_FACES = `${face('Future Rajdhani', rajdhani)}\n${face('Future Nunito', nunito)}`;

/**
 * Terminale: a phosphor screen. Scanlines on the window, glowing capitals in monospace with a prompt before
 * each zone title, dashed zones, square everything, tabs as plain labels underlined in light.
 */
const TERMINALE: ThemeValues = {
  bg: '#070F0D', surface: '#0F1C19', raised: '#0B1513', band: '#0C1A17', 'band-2': '#12241F', 'band-hover': '#183229',
  line: '#1D332D', 'line-soft': '#152622', faint: '#3B544C', 'line-strong': '#27443C', 'line-hover': '#3F665B', 'accent-line': '#1F7A68', hover: '#13271F',
  text: '#D8F5EC', 'text-2': '#BBDFD4', label: '#93BDB1', muted: '#86B0A4', quiet: '#7AA498', 'on-band': '#C2E7DC',
  accent: '#3EE6C1', 'accent-hi': '#80F2D9', 'on-accent': '#03110D', 'accent-soft': '#0F2B24', link: '#72D4E9', selection: '#1E5446',
  tile: '#6FA59A', veil: '#06110E', signal: '#3EE6C1', chip: '#12241F',
  'page-fill': 'repeating-linear-gradient(0deg, rgba(62,230,193,0.035) 0 1px, transparent 1px 3px), #08110F', 'page-heading': MONO,
  scrim: 'rgba(1,6,4,0.86)', 'shadow-panel': '0 0 0 1px #2E5248, 0 0 40px rgba(62,230,193,0.1), 0 24px 64px rgba(0,0,0,0.75)',
  round: '0', 'panel-outline': '1px solid #27443C',
  'panel-fill': 'repeating-linear-gradient(0deg, rgba(62,230,193,0.045) 0 1px, transparent 1px 3px), radial-gradient(120% 90% at 50% 0%, #0E1F1B, #08110F)',
  'band-fill': 'linear-gradient(180deg, #0F221D, #0A1714)',
  'zone-fill': 'rgba(15,28,25,0.85)', 'zone-outline': '1px dashed #2E5248',
  heading: MONO, 'display-case': 'uppercase', 'display-tracking': '0.08em',
  'heading-glow': '0 0 6px rgba(62,230,193,0.55)', 'heading-mark': '"> "',
  'tab-gap': '0', 'tab-radius': '0', 'tab-fill': 'transparent', 'tab-fill-on': 'rgba(62,230,193,0.1)', 'tab-mark': '-2px',
  'tab-shadow-on': '0 8px 14px -10px rgba(62,230,193,0.9)',
  'act-fill': 'transparent', 'act-text': '#3EE6C1', 'act-fill-hover': 'rgba(62,230,193,0.12)',
  'act-shadow': '0 0 8px rgba(62,230,193,0.35), inset 0 0 8px rgba(62,230,193,0.15)',
  'row-fill': 'linear-gradient(90deg, #0B1513, #0E1C18)',
};

/**
 * Nebula: a dream. Violet and pink clouds inside the window, floating rounded zones with a soft drop shadow,
 * a rounded face with a star before each zone title, the main button a violet-to-pink gradient.
 */
const NEBULA: ThemeValues = {
  bg: '#110E1B', surface: '#1C172E', raised: '#161224', band: '#1D1633', 'band-2': '#271E43', 'band-hover': '#322857',
  line: '#2B2444', 'line-soft': '#211B37', faint: '#4D4570', 'line-strong': '#3A3160', 'line-hover': '#5E5390', 'accent-line': '#6E4FB8', hover: '#241D3C',
  text: '#EEE9FA', 'text-2': '#D6CFEA', label: '#B3AACB', muted: '#A59CBE', quiet: '#968DB1', 'on-band': '#DCD5F0',
  accent: '#B48CFF', 'accent-hi': '#CDB2FF', 'on-accent': '#1A0F33', 'accent-soft': '#2A2048', link: '#A3BBFF', selection: '#43327A',
  tile: '#9A88C8', veil: '#140F22', signal: '#B48CFF', chip: '#271E43',
  'page-fill': 'radial-gradient(120% 90% at 100% 0%, rgba(180,140,255,0.14), transparent 60%), #120E20', 'page-heading': NUNITO,
  scrim: 'rgba(12,6,24,0.62)', 'scrim-blur': 'blur(6px)', 'shadow-panel': '0 30px 90px rgba(20,6,50,0.8), 0 0 0 1px rgba(180,140,255,0.18)',
  round: '2.2',
  'panel-fill': 'radial-gradient(120% 70% at 100% 0%, rgba(180,140,255,0.22), transparent 60%), radial-gradient(90% 60% at 0% 100%, rgba(255,138,216,0.14), transparent 65%), #161224',
  'band-fill': 'linear-gradient(100deg, #2A1D52, #1D1633 55%, #2E1A45)',
  'zone-fill': 'linear-gradient(160deg, rgba(38,30,66,0.92), rgba(26,21,48,0.92))', 'zone-radius': '16px', 'zone-shadow': '0 10px 28px rgba(8,2,24,0.55)',
  heading: NUNITO, 'display-tracking': '0.01em', 'heading-glow': '0 0 14px rgba(180,140,255,0.45)', 'heading-mark': '"✦ "',
  'tabs-pad': '6px 14px 0', 'tab-gap': '4px', 'tab-radius': '14px 14px 0 0', 'tab-fill': 'rgba(39,30,67,0.6)', 'tab-fill-on': '#1F1838',
  'tab-shadow-on': '0 -8px 18px -8px rgba(255,138,216,0.7)',
  'act-fill': 'linear-gradient(90deg, #B48CFF, #FF8AD8)', 'act-text': '#1A0F33', 'act-fill-hover': 'linear-gradient(90deg, #CDB2FF, #FFA8E2)',
  'act-shadow': '0 4px 14px rgba(255,138,216,0.35)',
  'row-fill': 'linear-gradient(90deg, #1D1633, #161224)',
};

/**
 * Neon: a night arcade. Navy glass over a blurred page, cyan glow on the window, its zones and the planet
 * rows, glowing Rajdhani capitals, tabs and buttons as lit pills.
 */
const NEON: ThemeValues = {
  bg: '#070B18', surface: '#0F1730', raised: '#0B1124', band: '#0C1430', 'band-2': '#131D40', 'band-hover': '#1B2856',
  line: '#1C2A50', 'line-soft': '#141F3E', faint: '#3A4A78', 'line-strong': '#25386A', 'line-hover': '#3D5A9A', 'accent-line': '#1592AE', hover: '#142043',
  text: '#EAF6FF', 'text-2': '#CFE0F5', label: '#A3B8D8', muted: '#97ADCF', quiet: '#8CA2C6', 'on-band': '#D4E4F7',
  accent: '#22D3EE', 'accent-hi': '#7DEBFA', 'on-accent': '#03141C', 'accent-soft': '#0A2A3E', link: '#C08BFF', selection: '#1B4A6B',
  tile: '#6E8CC4', veil: '#060A16', signal: '#22D3EE', chip: '#131D40',
  'page-fill': 'linear-gradient(160deg, #0E1634, #080A1C)', 'page-heading': RAJDHANI,
  scrim: 'rgba(4,4,20,0.55)', 'scrim-blur': 'blur(3px)',
  'shadow-panel': '0 0 0 1px rgba(34,211,238,0.7), 0 0 24px rgba(34,211,238,0.35), 0 0 80px rgba(192,139,255,0.25), 0 24px 64px rgba(0,0,0,0.6)',
  round: '2',
  'panel-fill': 'linear-gradient(160deg, rgba(22,30,72,0.88), rgba(8,10,30,0.92) 55%, rgba(34,14,58,0.9))', 'panel-blur': 'blur(14px) saturate(1.4)',
  'band-fill': 'linear-gradient(90deg, rgba(34,211,238,0.14), rgba(192,139,255,0.16))',
  'zone-fill': 'rgba(12,20,48,0.62)', 'zone-radius': '12px', 'zone-outline': '1px solid rgba(34,211,238,0.3)',
  'zone-shadow': '0 0 18px rgba(34,211,238,0.14), inset 0 0 22px rgba(34,211,238,0.06)',
  heading: RAJDHANI, 'display-case': 'uppercase', 'display-tracking': '0.06em',
  'heading-glow': '0 0 8px rgba(34,211,238,0.75), 0 0 18px rgba(34,211,238,0.35)',
  'tabs-pad': '8px 14px 10px', 'tab-gap': '6px', 'tab-radius': '999px', 'tab-fill': 'rgba(19,29,64,0.65)', 'tab-fill-on': 'rgba(34,211,238,0.16)',
  'tab-mark': '0px', 'tab-shadow-on': '0 0 0 1px #22D3EE, 0 0 14px rgba(34,211,238,0.55)',
  'act-fill': 'transparent', 'act-text': '#7DEBFA', 'act-fill-hover': 'rgba(34,211,238,0.14)',
  'act-shadow': '0 0 10px rgba(34,211,238,0.5), inset 0 0 10px rgba(34,211,238,0.2)',
  'row-fill': 'linear-gradient(90deg, rgba(22,30,72,0.85), rgba(10,12,34,0.85))', 'row-line': 'rgba(34,211,238,0.28)',
  'row-shadow': '0 0 6px rgba(34,211,238,0.12)',
};

export const THEMES: Record<ThemeId, ThemeValues> = { plancia: {}, terminale: TERMINALE, nebula: NEBULA, neon: NEON };
export const THEME_IDS = Object.keys(THEMES) as ThemeId[];

export const isThemeId = (v: unknown): v is ThemeId => typeof v === 'string' && v in THEMES;

/** The theme's hooks as declarations, one per line. */
export const themeDeclarations = (values: ThemeValues): string =>
  Object.entries(values).map(([k, v]) => `--fut-t-${k}: ${v};`).join('\n  ');

/** Every hook of a theme, the defaults' `var(--token)` and `var(--fut-t-round, 1)` replaced by that theme's own values. */
export function resolvedTheme(id: ThemeId): Record<ThemeKey, string> {
  const v: Record<string, string> = { ...THEME_DEFAULTS, ...THEMES[id] };
  const plain = (value: string): string => value
    .replace(/var\(--fut-t-round, 1\)/g, v.round ?? '1')
    .replace(/var\(--([a-z0-9-]+)\)/g, (m, name: string) => (name in v ? plain(v[name as ThemeColor] as string) : m));
  return Object.fromEntries(Object.entries(v).map(([k, value]) => [k, plain(value)])) as Record<ThemeKey, string>;
}

/** The hooks a theme's sample in Settings draws with, as `--p-*`: it shows that theme whatever the page wears. */
const SAMPLE_KEYS: ThemeKey[] = [
  'accent', 'text', 'label', 'on-band', 'line', 'display', 'heading', 'display-weight', 'display-stretch',
  'panel-fill', 'band-fill', 'zone-fill', 'zone-radius', 'zone-outline', 'zone-shadow', 'heading-glow', 'heading-mark',
  'tab-radius', 'tab-fill', 'tab-fill-on', 'tab-mark', 'tab-shadow-on', 'act-fill', 'act-text', 'act-shadow',
];
export function themeSample(id: ThemeId): Record<string, string> {
  const v = resolvedTheme(id);
  const out: Record<string, string> = Object.fromEntries(SAMPLE_KEYS.map((k) => [k, v[k]]));
  out['display-case'] = v['display-case'] === 'revert' ? 'none' : v['display-case'];
  out['display-tracking'] = v['display-tracking'] === 'revert' ? 'normal' : v['display-tracking'];
  out['r-sample'] = `${6 * Number(v.round)}px`;
  out['r-mark'] = `${4 * Number(v.round)}px`;
  return out;
}

/** Puts the theme on the page (or takes it away for the board): every surface follows at once. */
export function applyTheme(doc: Document, id: ThemeId): void {
  const parent = doc.head ?? doc.documentElement;
  // The carried faces are declared once, whatever the theme: the samples in Settings use them too.
  if (!doc.getElementById(FONTS_ID)) {
    const fonts = doc.createElement('style');
    fonts.id = FONTS_ID;
    fonts.textContent = FONT_FACES;
    parent.append(fonts);
  }
  const values = THEMES[id];
  let style = doc.getElementById(STYLE_ID);
  if (!Object.keys(values).length) {
    style?.remove();
    return;
  }
  if (!style) {
    style = doc.createElement('style');
    style.id = STYLE_ID;
    parent.append(style);
  }
  style.textContent = `:root {\n  ${themeDeclarations(values)}\n}`;
}
