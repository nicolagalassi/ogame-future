import { describe, expect, it } from 'vitest';
import { SCENES, HOME } from '../site/scenes.mjs';
import { FILMS } from '../site/films.mjs';
import { fingerprint, TAKES } from '../site/fresh.mjs';
import { GUIDES } from '../src/modules/guide';
import it_ from '../src/i18n/it.json';

/**
 * A guide step whose control is gone does not break: the guide skips it without a word, and a photo of the site keeps
 * its old number. So every name of Future's that a guide, a photo or a film points at must still be written by the
 * code that draws it (the guide's own file does not count).
 */
const CODE = import.meta.glob('../src/**/*.ts', { query: '?raw', import: 'default', eager: true });
const drawn = Object.entries(CODE).filter(([f]) => !f.includes('modules/guide/')).map(([, code]) => code).join('\n');
const guide = CODE['../src/modules/guide/index.ts']!;

/** The names of Future's own in a selector: fut- classes and ids anywhere, every class inside a window (`own`). */
const names = (sel: string, own: boolean) => [
  ...[...sel.matchAll(/[.#]([a-z][\w-]*)/gi)].map((m) => m[1]!).filter((n) => own || n.startsWith('fut-')),
  ...[...sel.matchAll(/\[data-(?:tab|section|scope|tour|fut-dock|mode)="([\w-]+)"\]/g)].map((m) => m[1]!),
];
/** Written as a word of its own in a string of the code. */
const word = (name: string) => new RegExp(`(?<![\\w-])${name}(?![\\w-])`).test(drawn);
/** Or put together there: `fut-tool-${kind}`, with the kind a word of its own. */
const isDrawn = (name: string) => word(name) || (name.lastIndexOf('-') > 3 && drawn.includes(`${name.slice(0, name.lastIndexOf('-') + 1)}\${`) && word(name.slice(name.lastIndexOf('-') + 1)));
// fut-shot-…: put there by the photo itself, to know what to blur.
const missing = (sels: { sel: string; own: boolean }[]) => [...new Set(sels.flatMap(({ sel, own }) => names(sel, own)))].filter((n) => !n.startsWith('fut-shot-') && !isDrawn(n));

const spec = (s: string) => s.split('||').map((one) => one.trim()).map((one) => (one.startsWith('win:')
  ? { sel: `#${one.slice(4).split(' ')[0]} ${one.slice(4).split(' ').slice(1).join(' ')}`, own: true }
  : { sel: one, own: false }));
/** Every selector anywhere in a scene or a film, whatever the field. */
const specs = (v: unknown): { sel: string; own: boolean }[] =>
  typeof v === 'string' ? (/^(win:|[.#[])/.test(v) ? spec(v) : []) : v && typeof v === 'object' ? Object.values(v).flatMap(specs) : [];

describe('what guides, photos and films point at', () => {
  it('a guide points only at what Future draws', () => {
    const block = guide.slice(guide.indexOf('const POINTS'), guide.indexOf('/** The fleet bar'));
    const sels = [...block.matchAll(/(?:q|nth|rowOf|querySelector(?:All)?)\('([^']+)'|win\(\w+, '([^']+)'/g)].map((m) => ({ sel: (m[1] ?? m[2])!, own: !!m[2] }));
    expect(sels.length).toBeGreaterThan(55);
    expect(missing(sels)).toEqual([]);
  });

  it('a photo and a film too', () => {
    for (const take of [...SCENES, ...HOME, ...FILMS]) expect(missing(specs(take)), take.id).toEqual([]);
  });

  it('the words of a photo are still among Future\'s', () => {
    const words = (v: unknown): string[] => (typeof v === 'string' ? (/^[a-z]\w*(\.\w+)+$/i.test(v) ? [v] : []) : v && typeof v === 'object' ? Object.values(v).flatMap(words) : []);
    const texts = it_ as Record<string, string>;
    for (const { id, title, extra } of SCENES) {
      const used = [title, ...(extra ?? []).flatMap((e) => [e.title, e.text, e.tips])];
      expect(words(used).filter((k) => !(k in texts)), id).toEqual([]);
    }
  });

  it('would notice a control that is gone', () => {
    expect(missing([{ sel: '.fut-gone-for-good', own: false }, { sel: '[data-tab="nowhere-tab"]', own: true }])).toEqual(['fut-gone-for-good', 'nowhere-tab']);
  });

  it('as many texts as points, and none left over', () => {
    const texts = it_ as Record<string, string>;
    const listed = Object.keys(texts).filter((k) => /^tour\.\w+\.\d+$/.test(k)).map((k) => k.split('.')[1]!);
    expect(new Set(listed)).toEqual(new Set(GUIDES));
    for (const id of GUIDES) expect(guide, id).toContain(`  ${id}: `);
  });

  it('every photo and film knows the code it shows', () => {
    for (const [id, of] of TAKES) expect(fingerprint(id, of)).toMatch(/^[0-9a-f]{16}$/);
  });
});
