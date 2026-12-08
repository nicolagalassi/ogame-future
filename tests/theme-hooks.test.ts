import { describe, expect, it } from 'vitest';
import { THEME_DEFAULTS, themed, tint, type ThemeKey } from '../src/core/sheet';

declare global {
  interface ImportMeta { glob(pattern: string, options: { query: '?raw'; import: 'default'; eager: true }): Record<string, string> }
}
/** Every source file's text, read by Vite at test time. */
const SOURCES = import.meta.glob('../src/**/*.ts', { query: '?raw', import: 'default', eager: true });

describe('theme hooks', () => {
  it('falls back to today\'s value and needs nothing in scope', () => {
    expect(themed('raised')).toBe('var(--fut-t-raised, #151C26)');
    expect(tint('bad', 24)).toBe('color-mix(in srgb, var(--fut-t-bad, #EF6A60) 24%, transparent)');
  });

  // A hook written out by hand in a module (corners, display face) must name a known hook with its own default:
  // a typo there would leave that value out of every theme without any error.
  it('names only known hooks, with their defaults, where written out by hand', () => {
    const seen = new Set<string>();
    expect(Object.keys(SOURCES).length).toBeGreaterThan(100);
    for (const [file, text] of Object.entries(SOURCES)) {
      for (const m of text.matchAll(/var\(--fut-t-([a-z0-9-]+), ([^)]*)\)/g)) {
        const name = m[1] as ThemeKey;
        expect(THEME_DEFAULTS, `${file}: --fut-t-${name}`).toHaveProperty(name);
        expect(m[2], `${file}: --fut-t-${name}`).toBe(THEME_DEFAULTS[name]);
        seen.add(name);
      }
    }
    expect([...seen].sort()).toEqual(['display-stretch', 'display-weight', 'round', 'signal']);
  });
});
