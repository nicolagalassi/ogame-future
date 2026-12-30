// The runs of CSS written over and over are named once in the published script (scripts/css-words.mjs).
import { describe, expect, it } from 'vitest';
import { stripCssComments } from '../scripts/css-comments.mjs';
import { nameCss, WORDS, wordsModule } from '../scripts/css-words.mjs';

/** The source with every name it imports put back into the text it stands for. */
const inFull = (named: string) => {
  const head = /^import \{ ([A-Z_, ]+) \} from 'future:css-words';\n/.exec(named);
  if (!head) return named;
  const names = new Set(head[1]!.split(', '));
  return named.slice(head[0].length).replace(/\$\{([A-Z_]+)\}/g, (all, n: string) => (names.has(n) ? WORDS[n]! : all));
};

describe('nameCss', () => {
  it('names a run and imports the name', () => {
    expect(nameCss('const CSS = `.a { display: flex; align-items: center; gap: 4px; }`;'))
      .toBe("import { ROW } from 'future:css-words';\nconst CSS = `.a { ${ROW}; gap: 4px; }`;");
  });

  it('touches only whole declarations, and only inside template literals', () => {
    for (const src of [
      "const a = 'display: flex; align-items: center;';",
      '// `display: flex; align-items: center;`\nconst a = `x`;',
      'const a = `.a { -x-display: flex; align-items: center; }`;',
      'const a = `.a { display: flex; align-items: center !important; }`;',
      'const a = tag`.a { display: flex; align-items: center; }`;',
    ]) expect(nameCss(src)).toBe(src);
  });

  it('refuses a source that already uses the name', () => {
    expect(() => nameCss('const ROW = 1; const a = `.a { display: flex; align-items: center; }`;')).toThrow('ROW');
  });

  it('leaves every style of Future the same, letter by letter', () => {
    const files = (import.meta as unknown as { glob(p: string, o: object): Record<string, string> }).glob('../src/**/*.ts', { query: '?raw', import: 'default', eager: true });
    expect(Object.keys(files).length).toBeGreaterThan(100);
    let named = 0;
    for (const [f, text] of Object.entries(files)) {
      const src = stripCssComments(text, f);
      const out = nameCss(src, f);
      if (out !== src) named++;
      expect(inFull(out), f).toBe(src);
    }
    expect(named).toBeGreaterThan(20);
    for (const [n, text] of Object.entries(WORDS)) expect(wordsModule()).toContain(`export const ${n} = ${JSON.stringify(text)};`);
  }, 30_000);
});
