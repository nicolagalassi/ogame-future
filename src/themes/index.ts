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

export type ThemeId = 'plancia' | 'rame' | 'nebula' | 'neon';
export type ThemeValues = Partial<Record<ThemeKey, string>>;

/** Where the player's choice is kept: one per browser, for every universe (store namespace `future`). */
export const THEME_KEY = 'theme';
const STYLE_ID = 'fut-theme';
const FONTS_ID = 'fut-theme-fonts';

const SYSTEM = 'system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';
const RAJDHANI = `'Future Rajdhani', ${SYSTEM}`;
const NUNITO = `'Future Nunito', ${SYSTEM}`;
/** One weight each, matched for the whole range so headings (600) and ghost buttons (500) use it as drawn. */
const face = (family: string, data: string) =>
  `@font-face { font-family: '${family}'; font-style: normal; font-weight: 400 900; font-display: swap; src: url(data:font/woff2;base64,${data}) format('woff2'); }`;
const FONT_FACES = `${face('Future Rajdhani', rajdhani)}\n${face('Future Nunito', nunito)}`;

/**
 * Rame: a warm night, the only warm theme (Nicola, 2026-12-08, in place of Terminale). Warm graphite, zones a
 * step lighter with medium corners, the accent in copper; its one mark is the copper line under the tab in use.
 * Nothing glows. Copper is not the selection's yellow: the board's yellow stays the selection's alone.
 */
const RAME: ThemeValues = {
  bg: '#120F0D', surface: '#1F1A15', raised: '#18140F', band: '#1B1612', 'band-2': '#261F19', 'band-hover': '#322820',
  line: '#2E261F', 'line-soft': '#221C17', faint: '#55483C', 'line-strong': '#3D3228', 'line-hover': '#6B5644', 'accent-line': '#9A5A2E', hover: '#251E18',
  text: '#F3E9E0', 'text-2': '#DDCFC2', label: '#BFAE9F', muted: '#B09F90', quiet: '#A08F80', 'on-band': '#E6D8CB',
  accent: '#E08A4A', 'accent-hi': '#F0A872', 'on-accent': '#1C0F05', 'accent-soft': '#33210F', link: '#E3B98F', selection: '#5A3A1E',
  tile: '#B08D70', veil: '#100D0B', signal: '#E08A4A', chip: '#261F19',
  'page-fill': '#15110E',
  scrim: 'rgba(10,6,3,0.74)', 'shadow-panel': '0 24px 64px rgba(0,0,0,0.65)',
  round: '1.4',
  'panel-fill': '#18140F',
  'band-fill': 'linear-gradient(180deg, #1F1914, #18130F)',
  'zone-fill': '#1F1A15', 'zone-radius': '10px',
  heading: SYSTEM,
  'tab-gap': '0', 'tab-radius': '0', 'tab-fill': 'transparent', 'tab-fill-on': 'rgba(224,138,74,0.1)', 'tab-mark': '-2px',
  'row-fill': 'linear-gradient(90deg, #1B1612, #16120F)',
};

/**
 * Nebula: a quiet night with violet light. Slate surfaces, close to neutral (Nicola, 2026-12-08: violet
 * everywhere, the galaxy too, was too much); the violet is the accent alone: one soft glow on the band of the
 * head and tabs, brightening to the right as a nebula on the horizon (its one mark), tabs, the main button
 * in solid violet. Rounded zones, a rounded face for the titles.
 */
const NEBULA: ThemeValues = {
  bg: '#0F1018', surface: '#181A26', raised: '#14151F', band: '#191A29', 'band-2': '#222436', 'band-hover': '#2C2F45',
  line: '#272A3C', 'line-soft': '#1C1E2C', faint: '#474B66', 'line-strong': '#33364E', 'line-hover': '#565B80', 'accent-line': '#6E4FB8', hover: '#1F2133',
  text: '#EEECF8', 'text-2': '#D5D4E8', label: '#AEB0C8', muted: '#A1A3BE', quiet: '#9295B1', 'on-band': '#DADBEE',
  accent: '#B48CFF', 'accent-hi': '#CDB2FF', 'on-accent': '#1A0F33', 'accent-soft': '#2A2048', link: '#A3BBFF', selection: '#43327A',
  tile: '#9196C4', veil: '#12131C', signal: '#B48CFF', chip: '#222436',
  'page-fill': '#11121B', 'page-heading': NUNITO,
  scrim: 'rgba(8,8,18,0.7)', 'shadow-panel': '0 24px 64px rgba(0,0,0,0.6), 0 0 0 1px rgba(238,236,248,0.08)',
  round: '2.2',
  'panel-fill': '#14151F',
  'band-fill': 'linear-gradient(100deg, #191A29 45%, #2C1F56)',
  'zone-fill': '#181A26', 'zone-radius': '16px',
  heading: NUNITO,
  'tabs-pad': '6px 14px 0', 'tab-gap': '4px', 'tab-radius': '14px 14px 0 0', 'tab-fill': 'rgba(34,36,54,0.6)', 'tab-fill-on': '#1B1C2B',
  'act-fill': '#B48CFF', 'act-text': '#1A0F33', 'act-fill-hover': '#CDB2FF',
  'row-fill': 'linear-gradient(90deg, #191A29, #14151F)',
};

/**
 * Neon: a night arcade with the lights down. A navy window with zones one step lighter, links in pale blue
 * beside the cyan, Rajdhani titles, tabs as pills, and one thing lit: the tab in use, ringed in cyan (its
 * one mark, the only glow).
 */
const NEON: ThemeValues = {
  bg: '#070B18', surface: '#0F1730', raised: '#0B1124', band: '#0C1430', 'band-2': '#131D40', 'band-hover': '#1B2856',
  line: '#1C2A50', 'line-soft': '#141F3E', faint: '#3A4A78', 'line-strong': '#25386A', 'line-hover': '#3D5A9A', 'accent-line': '#1592AE', hover: '#142043',
  text: '#EAF6FF', 'text-2': '#CFE0F5', label: '#A3B8D8', muted: '#97ADCF', quiet: '#8CA2C6', 'on-band': '#D4E4F7',
  accent: '#22D3EE', 'accent-hi': '#7DEBFA', 'on-accent': '#03141C', 'accent-soft': '#0A2A3E', link: '#9CC9F5', selection: '#1B4A6B',
  tile: '#6E8CC4', veil: '#060A16', signal: '#22D3EE', chip: '#131D40',
  'page-fill': 'linear-gradient(160deg, #0E1634, #080A1C)', 'page-heading': RAJDHANI,
  scrim: 'rgba(4,4,20,0.7)',
  'shadow-panel': '0 0 0 1px rgba(234,246,255,0.1), 0 24px 64px rgba(0,0,0,0.6)',
  round: '2',
  'panel-fill': '#0B1124',
  'band-fill': '#0D1533',
  'zone-fill': '#0F1730', 'zone-radius': '12px',
  heading: RAJDHANI,
  'tabs-pad': '8px 14px 10px', 'tab-gap': '6px', 'tab-radius': '999px', 'tab-fill': 'rgba(19,29,64,0.65)', 'tab-fill-on': 'rgba(34,211,238,0.16)',
  'tab-mark': '0px', 'tab-shadow-on': '0 0 0 1px #22D3EE, 0 0 12px rgba(34,211,238,0.45)',
  'act-fill': 'transparent', 'act-text': '#7DEBFA', 'act-fill-hover': 'rgba(34,211,238,0.14)',
  'row-fill': 'linear-gradient(90deg, rgba(22,30,72,0.85), rgba(10,12,34,0.85))', 'row-line': 'rgba(234,246,255,0.1)',
  // The body you are on lit in cyan; the row around it only a pale frame (Nicola, 2026-12-08: the two cyan frames,
  // row and body, looked alike and the body did not stand out).
  'row-line-on': 'rgba(234,246,255,0.3)', 'body-fill-on': 'rgba(34,211,238,0.3)',
  'body-ring-on': 'inset 0 0 0 2px #22D3EE, inset 4px 0 0 #22D3EE, inset 0 0 12px rgba(34,211,238,0.5)',
};

export const THEMES: Record<ThemeId, ThemeValues> = { plancia: {}, rame: RAME, nebula: NEBULA, neon: NEON };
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
