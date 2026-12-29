import { describe, expect, it } from 'vitest';
import { byArea, deadNames } from '../scripts/weight.mjs';

const CSS = 'const CSS = `.fut-note.fut-muted { color: red; } .fut-gone { color: red; } .fut-size-2 { top: 0; }`;';

describe('nothing dead in the published script', () => {
  it('finds a text, a class and an export nobody uses', () => {
    const dead = deadNames({ 'src/a.ts': `${CSS} export const lost = 1; el('b', 'fut-note'); t('used.text');` }, ['used.text', 'old.text']);
    expect(dead.testi).toEqual(['old.text']);
    expect(dead.classi).toEqual(['fut-muted', 'fut-gone', 'fut-size-2']);
    expect(dead.export).toEqual(['src/a.ts:lost']);
  });

  it('a name put together while running is used', () => {
    const code = "note('muted'); const c = `fut-note fut-${tone}`; const d = `fut-size-${n}`; t(`${id}.save`); section('osync'); t(`alert.${kind}.one`);";
    const dead = deadNames({ 'src/a.ts': CSS + code }, ['osync.save', 'alert.full.one', 'other.save']);
    expect(dead.classi).toEqual(['fut-gone']);
    expect(dead.testi).toEqual(['other.save']);
  });

  it('an export only the tests use is not dead', () => {
    expect(deadNames({ 'src/a.ts': 'export const lost = 1;' }, [], 'lost').export).toEqual([]);
  });

  it('counts every byte of the bundle in one area', () => {
    const dist = '// head\n// src/core/a.ts\nx\n// src/modules/orion/index.ts\nàà\n// texts:texts\n{}';
    const areas = byArea(dist);
    expect([...areas.keys()]).toEqual(['intestazione', 'src/core', 'src/modules/orion', 'testi']);
    expect([...areas.values()].reduce((a, b) => a + b, 0)).toBe(new TextEncoder().encode(dist).length + 1);
  });
});
