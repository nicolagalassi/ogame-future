// Used by scripts/build.mjs: a translation that says the same as the English one (names, abbreviations) is left out
// of the published script, where the translator falls back to English (src/core/i18n.ts). In src/ every language
// stays whole.
export const withoutSame = (dict, en) => Object.fromEntries(Object.entries(dict).filter(([key, text]) => text !== en[key]));

/** The languages of the published script, in the order of each row. */
export const LANGS = ['en', 'it', 'fr', 'de'];

/**
 * Every text once by its key, the four languages side by side: as readable as four files and without
 * the keys written four times. 0 where a language says the same as English; the key of
 * another text where all four languages use its words.
 */
export function textRows(dicts) {
  const kept = LANGS.map((l) => (l === 'en' ? dicts.en : withoutSame(dicts[l], dicts.en)));
  const first = new Map();
  const rows = Object.keys(dicts.en).map((key) => {
    const texts = kept.map((d) => JSON.stringify(d[key] ?? 0));
    // The same words in every language as an earlier text: its key, when that is shorter.
    const same = first.get(texts.join());
    if (same && same.length < texts.join(', ').length) return `  ${JSON.stringify(key)}: ${JSON.stringify(same)}`;
    if (!same) first.set(texts.join(), key);
    const line = `  ${JSON.stringify(key)}: [${texts.join(', ')}]`;
    // A long text gets a line per language.
    return line.length <= 240 ? line : `  ${JSON.stringify(key)}: [\n    ${texts.join(',\n    ')}\n  ]`;
  });
  return `{\n${rows.join(',\n')}\n}`;
}

/**
 * One language out of the rows, undefined for a text left to English. Looked up when asked: nothing is built while the
 * page opens. Goes into the published script as it is.
 */
export function oneLanguage(rows, i) {
  return new Proxy(rows, {
    get: (all, key) => {
      const row = typeof all[key] === 'string' ? all[all[key]] : all[key];
      return row?.[i] === 0 ? undefined : row?.[i];
    }
  });
}
