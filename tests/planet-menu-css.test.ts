import { describe, expect, it } from 'vitest';
import { PLANET_MENU_CSS } from '../src/modules/planet-menu/style';

describe('planet menu stylesheet', () => {
  // An unclosed block (0.3.227: an @media left open) silently turned off every rule after it on touch screens.
  it('closes every block it opens', () => {
    let depth = 0;
    for (const ch of PLANET_MENU_CSS.replace(/\/\*[\s\S]*?\*\//g, '')) {
      if (ch === '{') depth++;
      if (ch === '}') depth--;
      expect(depth).toBeGreaterThanOrEqual(0);
    }
    expect(depth).toBe(0);
  });
});
