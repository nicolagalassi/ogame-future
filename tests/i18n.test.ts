import { describe, expect, it } from 'vitest';
import it_ from '../src/i18n/it.json';
import en from '../src/i18n/en.json';
import fr from '../src/i18n/fr.json';
import de from '../src/i18n/de.json';
import { detectLocale, translator } from '../src/core/i18n';
import { LANGS, oneLanguage, textRows, withoutSame } from '../scripts/same-text.mjs';

describe('i18n', () => {
  it('the published script leaves out only texts the translator takes from English', () => {
    for (const [locale, dict] of [['it', it_], ['fr', fr], ['de', de]] as const) {
      const kept: Record<string, string> = withoutSame(dict, en);
      expect(Object.keys(kept).length).toBeLessThan(Object.keys(dict).length);
      for (const [key, text] of Object.entries(dict)) expect(kept[key] ?? (en as Record<string, string>)[key], `${locale} ${key}`).toBe(text);
    }
    expect(translator('it')('no.such.key')).toBe('no.such.key');
  });

  it('every language has the same keys as English', () => {
    const keys = Object.keys(en).sort();
    for (const dict of [it_, fr, de]) expect(Object.keys(dict).sort()).toEqual(keys);
  });

  it('the rows of the published script give back every text of every language', () => {
    const dicts: Record<string, Record<string, string>> = { it: it_, en, fr, de };
    const rows = JSON.parse(textRows(dicts));
    LANGS.forEach((l, i) => {
      const texts = oneLanguage(rows, i);
      expect(Object.fromEntries(Object.entries(en).map(([key, same]) => [key, texts[key] ?? same]))).toEqual(dicts[l]);
      expect(texts['no.such.key']).toBeUndefined();
    });
  });

  it('follows the UI language, not the server one', () => {
    document.head.innerHTML = '<meta name="ogame-language" content="en"><meta name="ogame-ui-language" content="it">';
    expect(detectLocale(document)).toBe('it');
    document.head.innerHTML = '<meta name="ogame-language" content="de">';
    expect(detectLocale(document)).toBe('de');
  });

  it('fills placeholders', () => {
    expect(translator('it')('tour.count', { n: 2, total: 7 })).toBe('2 di 7');
  });
});
