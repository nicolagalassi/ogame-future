// Used by scripts/build.mjs on every source file it bundles, after css-comments.mjs.
// The runs of CSS written dozens of times (a flex row, a text cut with dots, figures of one width) are written once in
// the published script, under a name that says what they do; src/ keeps them in full. Only the text inside template
// literals is touched, and a name stands for exactly the text it replaces: every style the page gets is the same,
// letter by letter (tests/css-words.test.ts tries it on all of src/).
import ts from 'typescript';

/** Name → the text it stands for. The longer ones first: a run may hold a shorter one. */
export const WORDS = {
  CUT_TEXT: 'overflow: hidden; text-overflow: ellipsis; white-space: nowrap',
  WRAP_ROW: 'display: flex; flex-wrap: wrap; align-items: center',
  ICON_ROW: 'display: inline-flex; align-items: center',
  COLUMN: 'display: flex; flex-direction: column',
  ROW: 'display: flex; align-items: center',
  DOTS: 'overflow: hidden; text-overflow: ellipsis',
  DIGITS: 'font-variant-numeric: tabular-nums',
  FOCUS: 'outline: 2px solid var(--accent)',
};
const NAMES = Object.keys(WORDS);

/** The module the names come from, as it goes into the published script. */
export const wordsModule = () => NAMES.map((n) => `export const ${n} = ${JSON.stringify(WORDS[n])};`).join('\n');

const TEXT = new Set([
  ts.SyntaxKind.NoSubstitutionTemplateLiteral,
  ts.SyntaxKind.TemplateHead,
  ts.SyntaxKind.TemplateMiddle,
  ts.SyntaxKind.TemplateTail,
]);
const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const RUNS = new RegExp(`(?<![\\w-])(?:${NAMES.map((n) => escape(WORDS[n])).join('|')})(?=\\s*[;}])`, 'g');
const nameOf = new Map(NAMES.map((n) => [WORDS[n], n]));

/** A TypeScript source with those runs named, and the import of the names it uses. */
export function nameCss(source, file = 'source.ts') {
  if (!source.includes('`')) return source;
  const sf = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
  const spans = [];
  const visit = (node) => {
    // A tagged template is read as written.
    if (ts.isTaggedTemplateExpression(node)) return;
    if (TEXT.has(node.kind)) spans.push([node.getStart(sf), node.end]);
    ts.forEachChild(node, visit);
  };
  visit(sf);
  const used = new Set();
  let out = source;
  // From the end, so the positions still to come do not move.
  for (const [a, b] of spans.sort((x, y) => y[0] - x[0])) {
    const text = out.slice(a, b).replace(RUNS, (run) => { const n = nameOf.get(run); used.add(n); return `\${${n}}`; });
    out = out.slice(0, a) + text + out.slice(b);
  }
  if (!used.size) return source;
  for (const n of used) if (new RegExp(`\\b${n}\\b`).test(source)) throw new Error(`${file}: ${n} is a name of scripts/css-words.mjs`);
  return `import { ${[...used].sort().join(', ')} } from 'future:css-words';\n${out}`;
}
