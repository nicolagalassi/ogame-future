import { describe, expect, it } from 'vitest';
import { tabIndent } from '../scripts/indent.mjs';

describe('the published script indented with tabs', () => {
  it('one tab per level, without the level of the wrapping function', () => {
    expect(tabIndent('(() => {\n  var a = 1;\n  if (a) {\n    b();\n  }\n})();\n')).toBe('(() => {\nvar a = 1;\nif (a) {\n\tb();\n}\n})();\n');
  });

  it('the text of a template literal is not touched, the code after it is', () => {
    const css = '`\n    .a { color: red; }\n  ${x.map((y) => {\n    return y;\n  })}\n    .b {}`';
    expect(tabIndent(`(() => {\n  var s = ${css};\n    t();\n})();`)).toBe('(() => {\nvar s = `\n    .a { color: red; }\n  ${x.map((y) => {\n\treturn y;\n})}\n    .b {}`;\n\tt();\n})();');
  });

  it('a comment block keeps its shape', () => {
    expect(tabIndent('(() => {\n    /**\n     * COMPLIANCE\n     */\n})();')).toBe('(() => {\n\t/**\n\t * COMPLIANCE\n\t */\n})();');
  });
});
