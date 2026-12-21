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

  it('reads the real docs: both notes present, the reviewer gets the build commands', () => {
    const meta = amoMetadata({ ...readDocs(), node: 'v26.15.0', npm: '12.2.3' });
    expect(meta.version.release_notes.it.length).toBeGreaterThan(100);
    expect(meta.version.release_notes['en-US'].length).toBeGreaterThan(100);
    expect(meta.version.release_notes.it).not.toMatch(/\*\*/);
    expect(meta.version.approval_notes).toContain('npm run build:extension');
  });
});
