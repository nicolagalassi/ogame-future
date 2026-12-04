import { describe, expect, it } from 'vitest';
import { PAGE_TOKENS, THEME_DEFAULTS, type ThemeKey } from '../src/core/sheet';
import { applyTheme, isThemeId, resolvedTheme, themeSample, THEME_IDS, THEMES } from '../src/themes';

const luminance = (hex: string): number => {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string): number => {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p) as [number, number];
  return (x + 0.05) / (y + 0.05);
};
/** The fixed text Future prints on the game's own pages (PAGE_TOKENS). */
const PAGE_TEXT = [...PAGE_TOKENS.matchAll(/--(hi|txt|mute|dim): (#[0-9A-F]{6})/g)].map((m) => m[2] as string);

describe.each(THEME_IDS)('theme %s', (id) => {
  const v = { ...THEME_DEFAULTS, ...THEMES[id] };
  /** A colour value of the theme, `var(--x)` defaults followed to the colour they name. */
  const color = (key: ThemeKey): string => {
    const value = v[key];
    const ref = value.match(/^var\(--([a-z0-9-]+)\)$/)?.[1];
    return ref ? color(ref as ThemeKey) : value;
  };
  const surfaces: ThemeKey[] = ['bg', 'raised', 'surface', 'hover', 'band', 'band-2'];

  it('sets only plain values (a var() would be resolved on :root, where no token exists)', () => {
    for (const value of Object.values(THEMES[id])) expect(value).not.toMatch(/var\(/);
  });

  // The planet list and the figures are sized for the condensed face: a wider one overflows them.
  it('changes the face of titles, tabs and buttons only', () => {
    expect(THEMES[id]).not.toHaveProperty('display');
    expect(THEMES[id]).not.toHaveProperty('display-stretch');
  });

  it('marks zone titles with a quoted string or nothing', () => {
    expect(resolvedTheme(id)['heading-mark']).toMatch(/^(none|"[^"]{1,3}")$/);
  });

  it('keeps every text colour at 4.5:1 or more on every surface', () => {
    for (const text of ['text', 'text-2', 'label', 'muted', 'quiet', 'link'] as ThemeKey[]) {
      for (const s of surfaces) expect(contrast(color(text), color(s)), `${text} on ${s}`).toBeGreaterThanOrEqual(4.5);
    }
    for (const s of ['band', 'band-2'] as ThemeKey[]) expect(contrast(color('on-band'), color(s)), `on-band on ${s}`).toBeGreaterThanOrEqual(4.5);
    expect(contrast(color('on-accent'), color('accent')), 'on-accent on accent').toBeGreaterThanOrEqual(4.5);
    // The main button: its text on every solid colour of its fill (a gradient's stops), or on the board when clear.
    const stops = resolvedTheme(id)['act-fill'].match(/#[0-9A-F]{6}/gi) ?? [color('raised')];
    for (const stop of stops) expect(contrast(color('act-text'), stop), `main button on ${stop}`).toBeGreaterThanOrEqual(4.5);
  });

  // Dark only: the inbox, fleet bar and Orion print fixed text on Future's surfaces.
  it('keeps the fixed text of the game pages at 4.5:1 or more', () => {
    expect(PAGE_TEXT).toHaveLength(4);
    for (const text of PAGE_TEXT) for (const s of ['bg', 'raised', 'surface', 'chip'] as ThemeKey[]) expect(contrast(text, color(s)), `${text} on ${s}`).toBeGreaterThanOrEqual(4.5);
    // The spy table's ground: every solid colour of it (a gradient's stops).
    const ground = resolvedTheme(id)['page-fill'].match(/#[0-9A-F]{6}/gi) ?? [];
    expect(ground.length).toBeGreaterThan(0);
    for (const text of PAGE_TEXT) for (const stop of ground) expect(contrast(text, stop), `${text} on the spy table ${stop}`).toBeGreaterThanOrEqual(4.5);
  });
});

describe('applyTheme', () => {
  it('writes one style on the page and takes it away for the board', () => {
    applyTheme(document, 'terminale');
    applyTheme(document, 'nebula');
    const styles = document.querySelectorAll('#fut-theme');
    expect(styles).toHaveLength(1);
    expect(styles[0]?.textContent).toContain('--fut-t-accent: #B48CFF;');
    applyTheme(document, 'plancia');
    expect(document.getElementById('fut-theme')).toBeNull();
  });

  it('declares the carried faces once, whatever the theme', () => {
    applyTheme(document, 'neon');
    applyTheme(document, 'plancia');
    expect(document.querySelectorAll('#fut-theme-fonts')).toHaveLength(1);
    expect(document.getElementById('fut-theme-fonts')?.textContent).toContain("font-family: 'Future Rajdhani'");
  });

  it('draws each sample with its own values, nothing left to the page', () => {
    for (const id of THEME_IDS) {
      for (const [k, value] of Object.entries(themeSample(id))) expect(value, `${id} ${k}`).not.toMatch(/var\(/);
    }
    expect(themeSample('plancia')['tab-radius']).toBe('calc(5px * 1) calc(5px * 1) 0 0');
    expect(themeSample('neon')['act-fill']).toBe('transparent');
  });

  it('knows its themes', () => {
    expect(isThemeId('nebula')).toBe(true);
    expect(isThemeId('neon')).toBe(true);
    expect(isThemeId('aurora')).toBe(false);
    expect(isThemeId(null)).toBe(false);
  });
});
