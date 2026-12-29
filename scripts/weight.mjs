#!/usr/bin/env node
// What the published script weighs, and nothing dead in it (part of `npm run check`, after the build).
// Prints the bytes by area and what this branch adds; fails on a text, an export or a fut-* class nobody uses.
// A name put together while running (`alert.${kind}.one`, `fut-${tone}`) counts as used when a template in the code can give it.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import ts from 'typescript';

const git = (...args) => { try { return execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 1 << 26 }); } catch { return ''; } };
const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Bytes by area (src/core, src/modules/orion…), read from the path each file of the bundle is announced with. */
export function byArea(dist) {
  const out = new Map();
  let area = 'intestazione';
  for (const line of dist.split('\n')) {
    const path = /^\s*\/\/ (src\/\S+|texts:\S+)$/.exec(line)?.[1];
    if (path) area = path.startsWith('texts:') ? 'testi' : path.split('/').slice(0, path.startsWith('src/modules/') ? 3 : 2).join('/');
    out.set(area, (out.get(area) ?? 0) + Buffer.byteLength(line) + 1);
  }
  return out;
}

/** The texts, exports and fut-* classes nobody uses. `sources`: path → text of src/; `tests`: the tests' text (an export may be theirs). */
export function deadNames(sources, keys, tests = '') {
  const words = new Set();
  const made = [];
  const classes = new Set();
  const exported = [];
  const names = new Map();
  for (const [path, text] of Object.entries(sources)) {
    const sf = ts.createSourceFile(path, text, ts.ScriptTarget.Latest, true);
    const visit = (n) => {
      if (ts.isIdentifier(n)) names.set(n.text, (names.get(n.text) ?? 0) + 1);
      if (ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n) || ts.isTemplateExpression(n)) {
        const parts = ts.isTemplateExpression(n) ? [n.head.text, ...n.templateSpans.map((s) => s.literal.text)] : [n.text];
        if (/\{[^{}]*[a-z-]+\s*:[^{}]*[;}]/.test(parts.join('x'))) {
          for (const m of parts.join('\0').matchAll(/\.(fut-[\w-]+)(?![\w-]*\0)/g)) classes.add(m[1]);
        } else {
          for (const w of parts.join('\0').split(/[\s"'<>=#]+/)) {
            for (const x of w.split(/\.(?=fut-)/)) if (x.includes('\0')) made.push(x.split('\0')); else words.add(x);
          }
        }
      }
      if (ts.canHaveModifiers(n) && ts.getModifiers(n)?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword)) {
        for (const d of ts.isVariableStatement(n) ? n.declarationList.declarations : [n]) if (d.name && ts.isIdentifier(d.name)) exported.push([path, d.name.text]);
      }
      ts.forEachChild(n, visit);
    };
    visit(sf);
  }
  // A template gives a name when its fixed parts are in it; if they say little («fut-», «.one»), the rest must be a word of the code.
  const can = made.filter((p) => p.join('').length >= 3).map((p) => ({ clear: p[0].length > 4, re: new RegExp(`^${p.map(escape).join('([\\w.-]*)')}$`) }));
  const composed = (name) => can.some(({ clear, re }) => { const m = re.exec(name); return m && (clear || m.slice(1).every((x) => !x || words.has(x) || names.has(x) || /^\d+$/.test(x) || x.split(/[.-]/).every((y) => words.has(y) || names.has(y)))); });
  const used = (name) => words.has(name) || composed(name);
  return {
    testi: keys.filter((k) => !used(k)),
    classi: [...classes].filter((c) => !used(c)),
    export: exported.filter(([, n]) => names.get(n) === 1 && !new RegExp(`\\b${escape(n)}\\b`).test(tests)).map(([p, n]) => `${p}:${n}`),
  };
}

if (process.argv[1] === new URL(import.meta.url).pathname) {
  process.chdir(git('rev-parse', '--show-toplevel').trim());
  const read = (...globs) => Object.fromEntries(git('ls-files', '-co', '--exclude-standard', ...globs).split('\n').filter((f) => f.endsWith('.ts')).map((f) => [f, readFileSync(f, 'utf8')]));
  const now = byArea(readFileSync('dist/future.user.js', 'utf8'));
  const base = git('merge-base', 'origin/fixes', 'HEAD').trim() || git('merge-base', 'origin/main', 'HEAD').trim();
  const before = base ? byArea(git('show', `${base}:dist/future.user.js`)) : null;
  const sum = (m) => [...m.values()].reduce((a, b) => a + b, 0);
  const plus = (n) => (n > 0 ? `+${n}` : `${n}`);
  console.log(`peso: ${sum(now)} byte${before ? ` (${plus(sum(now) - sum(before))} rispetto alla base)` : ''}`);
  for (const [area, n] of [...now].sort((a, b) => b[1] - a[1])) {
    const d = before ? n - (before.get(area) ?? 0) : 0;
    if (n > 25000 || d) console.log(`  ${String(n).padStart(8)}  ${area}${d ? `  ${plus(d)}` : ''}`);
  }
  const dead = deadNames(read('src'), Object.keys(JSON.parse(readFileSync('src/i18n/en.json', 'utf8'))), Object.values(read('tests', 'scripts')).join('\n'));
  for (const [kind, list] of Object.entries(dead)) for (const name of list) console.error(`  ✗ [mai usato: ${kind}] ${name}`);
  if (Object.values(dead).some((l) => l.length)) process.exit(1);
  console.log('  testi, export e classi: niente di mai usato');
}
