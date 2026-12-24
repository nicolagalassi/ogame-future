// Used by scripts/build.mjs: a translation that says the same as the English one (names, abbreviations) is left out
// of the published script, where the translator falls back to English (src/core/i18n.ts). In src/ every language
// stays whole.
export const withoutSame = (dict, en) => Object.fromEntries(Object.entries(dict).filter(([key, text]) => text !== en[key]));
