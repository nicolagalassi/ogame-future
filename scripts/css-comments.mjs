// Used by scripts/build.mjs on every source file it bundles.
// The design notes inside the CSS (comments in the styles' template strings) stay in src/ and leave the published
// script: about 38 KB that the player's browser downloads and never reads (Nicola, 2026-12-11). Only comments inside
// string and template literals are touched, found with TypeScript's own parser; the code, its JS comments and the CSS
// rules stay as they are, so the script stays readable (AGENTS.md §0). A comment marked GRAY AREA stays (AGENTS.md §3).
import ts from 'typescript';

const LITERALS = new Set([
  ts.SyntaxKind.StringLiteral,
  ts.SyntaxKind.NoSubstitutionTemplateLiteral,
  ts.SyntaxKind.TemplateHead,
  ts.SyntaxKind.TemplateMiddle,
  ts.SyntaxKind.TemplateTail,
]);

const keep = (comment, gone) => (comment.includes('GRAY AREA') ? comment : gone);

/** The text of one literal without its CSS comments. */
function clean(text) {
  return text
    // A comment on lines of its own goes with its lines…
    .replace(/\n[ \t]*\/\*[\s\S]*?\*\/[ \t]*(?=\n)/g, (m) => keep(m, ''))
    // …one beside a rule goes with the spaces before it.
    .replace(/[ \t]*\/\*[\s\S]*?\*\//g, (m) => keep(m, ''));
}

/** A TypeScript source with the comments inside its string and template literals taken out. */
export function stripCssComments(source, file = 'source.ts') {
  if (!source.includes('/*')) return source;
  const sf = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, false, ts.ScriptKind.TS);
  const spans = [];
  const visit = (node) => {
    if (LITERALS.has(node.kind)) spans.push([node.getStart(sf), node.end]);
    ts.forEachChild(node, visit);
  };
  visit(sf);
  let out = source;
  // From the end, so the positions still to come do not move.
  for (const [a, b] of spans.sort((x, y) => y[0] - x[0])) {
    const text = out.slice(a, b);
    if (text.includes('/*')) out = out.slice(0, a) + clean(text) + out.slice(b);
  }
  return out;
}
