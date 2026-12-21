// The metadata `web-ext sign --amo-metadata` sends with a new Firefox version (.github/workflows/firefox.yml):
// - version.release_notes: the release notes in docs/RELEASE.md, Italian (the AMO listing's default locale) and
//   English (the "English (stores)" block), so what is written for a release reaches AMO without copying it by hand;
// - version.approval_notes: the "Notes to Reviewer" block in docs/STORE-LISTING.md, with the Node and npm of this
//   build, so the reviewer rebuilds the source zip with the same tools.
// Only `version` is sent: web-ext PUTs the whole object on the add-on, and any other key would edit the listing.
// Usage: node scripts/amo-metadata.mjs <out.json>   (write it outside the repo: package-extension needs a clean tree)
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

/** The text of a section: from its heading to the next heading of the same or a higher level. */
function section(md, heading) {
  const lines = md.split('\n');
  const start = lines.findIndex((l) => l.trim() === heading);
  if (start < 0) throw new Error(`heading not found: ${heading}`);
  const level = heading.match(/^#+/)[0].length;
  const end = lines.findIndex((l, i) => i > start && /^#+ /.test(l) && l.match(/^#+/)[0].length <= level);
  return lines.slice(start + 1, end < 0 ? undefined : end).join('\n');
}

/** The first ```text block after a marker. */
function textBlock(md, marker) {
  const from = md.indexOf(marker);
  if (from < 0) throw new Error(`marker not found: ${marker}`);
  const block = md.slice(from).match(/```text\n([\s\S]*?)\n```/);
  if (!block) throw new Error(`no text block after: ${marker}`);
  return block[1].trim();
}

/** The Italian notes as plain text: AMO shows release notes as text, so no ** or `, and the lines a list item
 *  wraps onto join back into one line. */
function plain(md) {
  const out = [];
  for (const raw of md.split('\n')) {
    const line = raw.replace(/\*\*(.+?)\*\*/g, '$1').replace(/`([^`]+)`/g, '$1');
    if (/^\s+\S/.test(line) && out.length && out[out.length - 1].startsWith('- ')) out[out.length - 1] += ` ${line.trim()}`;
    else out.push(line.trimEnd());
  }
  return out.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

/** AMO refuses release notes over 3000 characters per language (issue 389): a longer text is cut at a whole line,
 *  and the end points to the full notes on GitHub. */
export const AMO_NOTES_MAX = 3000;
const FULL_NOTES = 'https://github.com/nicolagalassi/ogame-future/blob/main/docs/RELEASE.md';
function fit(text, label) {
  if (text.length <= AMO_NOTES_MAX) return text;
  const tail = `\n…\n${label}: ${FULL_NOTES}`;
  const lines = text.split('\n');
  while (lines.length && lines.join('\n').length + tail.length > AMO_NOTES_MAX) lines.pop();
  return lines.join('\n').trimEnd() + tail;
}

/** @param {{ release: string, listing: string, node: string, npm: string }} input */
export function amoMetadata({ release, listing, node, npm }) {
  const heading = release.split('\n').find((l) => l.startsWith('## Note di rilascio'));
  if (!heading) throw new Error('docs/RELEASE.md: no "## Note di rilascio" section');
  const notes = section(release, heading);
  const it = fit(plain(section(notes, '### Italiano')), 'Note complete');
  const en = fit(textBlock(section(notes, '### English (stores)'), '```text'), 'Full notes');
  if (!it || !en) throw new Error('docs/RELEASE.md: empty release notes');
  const reviewer = textBlock(listing, '**Note per il revisore**');
  const build = /Node\.js \S+ and npm \S+\./;
  if (!build.test(reviewer)) throw new Error('reviewer notes: the "Node.js <v> and npm <v>." line is missing');
  return {
    version: {
      release_notes: { it, 'en-US': en, 'en-GB': en },
      approval_notes: reviewer.replace(build, `Node.js ${node.replace(/^v/, '')} and npm ${npm}.`),
    },
  };
}

/** The two docs the metadata comes from, read from the repo root. */
export const readDocs = () => ({ release: readFileSync('docs/RELEASE.md', 'utf8'), listing: readFileSync('docs/STORE-LISTING.md', 'utf8') });

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const out = process.argv[2];
  if (!out) throw new Error('usage: node scripts/amo-metadata.mjs <out.json>');
  const meta = amoMetadata({ ...readDocs(), node: process.version, npm: execFileSync('npm', ['--version'], { encoding: 'utf8' }).trim() });
  writeFileSync(out, `${JSON.stringify(meta, null, 2)}\n`);
  console.log(`AMO metadata → ${out}`);
}
