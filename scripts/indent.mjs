// Used by scripts/build.mjs on the finished bundle: the same lines, indented with one tab per level instead of two
// spaces, without the level of the function that wraps the whole script. Every line break, name and comment stays,
// so the script reads as before (AGENTS.md §0); about 110 KB of spaces are not downloaded by every player.
// The lines inside a template literal are its text (styles, markup), not indentation: left as they are.
import ts from 'typescript';

const TEXT = new Set([
  ts.SyntaxKind.NoSubstitutionTemplateLiteral,
  ts.SyntaxKind.TemplateHead,
  ts.SyntaxKind.TemplateMiddle,
  ts.SyntaxKind.TemplateTail,
]);

/** The bundle with its indentation in tabs. */
export function tabIndent(code) {
  const sf = ts.createSourceFile('bundle.js', code, ts.ScriptTarget.Latest, false, ts.ScriptKind.JS);
  /** Where each literal's text starts and ends, in order. */
  const spans = [];
  const visit = (node) => {
    if (TEXT.has(node.kind)) spans.push([node.getStart(sf), node.end]);
    ts.forEachChild(node, visit);
  };
  visit(sf);
  let at = 0;
  let next = 0;
  return code.split('\n').map((line) => {
    const start = at;
    at += line.length + 1;
    while (next < spans.length && spans[next][1] <= start) next++;
    if (next < spans.length && spans[next][0] < start) return line;
    const spaces = /^ */.exec(line)[0].length;
    if (spaces < 2) return line;
    return '\t'.repeat(Math.floor(spaces / 2) - 1) + ' '.repeat(spaces % 2) + line.slice(spaces);
  }).join('\n');
}
