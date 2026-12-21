import { describe, expect, it } from 'vitest';
import { amoMetadata, readDocs } from '../scripts/amo-metadata.mjs';

const release = [
  '# Rilascio',
  '## 4. Merge e dopo',
  '- [ ] non è una nota',
  '## Note di rilascio: dalla 1.0.0 alla 1.1.0',
  '### Italiano',
  '**Flotta**',
  '- Una riga che va',
  '  a capo.',
  '- Il canale `fixes`.',
  '### English (stores)',
  '```text',
  'Fleet: one line.',
  '```',
  '## Dopo',
  'altro',
].join('\n');
const listing = ['**Note per il revisore** (campo):', '', '```text', 'Build: Linux, Node.js 1.2.3 and npm 4.5.6. From the root:', '  npm ci', '```'].join('\n');

describe('AMO metadata for a new Firefox version', () => {
  it('sends only the version: release notes in Italian and English, reviewer notes with this build\'s Node and npm', () => {
    const meta = amoMetadata({ release, listing, node: 'v26.15.0', npm: '12.2.3' });
    expect(Object.keys(meta)).toEqual(['version']);
    expect(meta.version.release_notes).toEqual({ it: 'Flotta\n- Una riga che va a capo.\n- Il canale fixes.', 'en-US': 'Fleet: one line.', 'en-GB': 'Fleet: one line.' });
    expect(meta.version.approval_notes).toBe('Build: Linux, Node.js 26.15.0 and npm 12.2.3. From the root:\n  npm ci');
  });

  it('stops when a part is missing, instead of sending empty notes', () => {
    expect(() => amoMetadata({ release: '# x', listing, node: 'v1', npm: '1' })).toThrow(/Note di rilascio/);
    expect(() => amoMetadata({ release, listing: '**Note per il revisore**\n```text\nno build line\n```', node: 'v1', npm: '1' })).toThrow(/Node\.js/);
  });

  it('cuts notes over AMO\'s 3000 characters at a whole line, with the link to the full notes (issue 389)', () => {
    const long = (n: number, w: string) => Array.from({ length: n }, (_, i) => `- ${w} ${i} ${'x'.repeat(60)}`).join('\n');
    const big = release.replace('- Una riga che va\n  a capo.', long(80, 'riga')).replace('Fleet: one line.', long(80, 'line'));
    const meta = amoMetadata({ release: big, listing, node: 'v1', npm: '1' });
    for (const text of Object.values(meta.version.release_notes)) {
      expect(text.length).toBeLessThanOrEqual(3000);
      expect(text).toMatch(/\n…\n.*https:\/\/github\.com\/nicolagalassi\/ogame-future\/blob\/main\/docs\/RELEASE\.md$/);
      expect(text.split('\n').slice(0, -2).every((l) => /^- (riga|line) \d+ x{60}$|^Flotta$/.test(l))).toBe(true);
    }
    expect(meta.version.release_notes.it).toMatch(/Note complete/);
    expect(meta.version.release_notes['en-US']).toMatch(/Full notes/);
  });

  it('reads the real docs: both notes present, the reviewer gets the build commands', () => {
    const meta = amoMetadata({ ...readDocs(), node: 'v26.15.0', npm: '12.2.3' });
    expect(meta.version.release_notes.it.length).toBeGreaterThan(100);
    expect(meta.version.release_notes['en-US'].length).toBeGreaterThan(100);
    for (const text of Object.values(meta.version.release_notes)) expect(text.length).toBeLessThanOrEqual(3000);
    expect(meta.version.release_notes.it).not.toMatch(/\*\*/);
    expect(meta.version.approval_notes).toContain('npm run build:extension');
  });
});
