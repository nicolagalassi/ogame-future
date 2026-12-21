// The CSS design notes leave the published script (scripts/css-comments.mjs, used by scripts/build.mjs).
import { describe, expect, it } from 'vitest';
import { stripCssComments } from '../scripts/css-comments.mjs';

describe('stripCssComments', () => {
  it('takes the comments out of a style, its lines and the spaces before them', () => {
    const src = [
      'const CSS = `',
      '  /* The bar: one row of tiles. */',
      '  .a { color: red; } /* the accent */',
      '  /* two',
      '     lines */',
      '  .b { margin: 0; }',
      '`;',
    ].join('\n');
    expect(stripCssComments(src)).toBe(['const CSS = `', '  .a { color: red; }', '  .b { margin: 0; }', '`;'].join('\n'));
  });

  it('leaves the code and its own comments alone', () => {
    const src = '/** A function. */\nfunction f(a: number) { /* inline */ return a / 2 * 3; }\nconst re = /a\\/*b/;\n';
    expect(stripCssComments(src)).toBe(src);
  });

  it('cleans each part of a template with values in it', () => {
    const src = 'const css = (w: number) => `/* width */ .a { width: ${w}px; } /* end */ .b { x: ${w}; }`;';
    expect(stripCssComments(src)).toBe('const css = (w: number) => ` .a { width: ${w}px; } .b { x: ${w}; }`;');
  });

  it('keeps a comment marked GRAY AREA', () => {
    const src = 'const CSS = `\n  /* GRAY AREA: requires ToolDev approval */\n  /* design */\n  .a { b: c; }\n`;';
    expect(stripCssComments(src)).toBe('const CSS = `\n  /* GRAY AREA: requires ToolDev approval */\n  .a { b: c; }\n`;');
  });

  it('leaves alone a string that only looks like a path with stars', () => {
    const src = "const match = 'https://*.ogame.gameforge.com/game/*';";
    expect(stripCssComments(src)).toBe(src);
  });
});
