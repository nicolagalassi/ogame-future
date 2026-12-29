/** The translation without the texts that say the same as the English one. */
export function withoutSame(dict: Record<string, string>, en: Record<string, string>): Record<string, string>;
export const LANGS: string[];
export function textRows(dicts: Record<string, Record<string, string>>): string;
export function oneLanguage(rows: Record<string, string | (string | 0)[]>, i: number): Record<string, string | undefined>;
