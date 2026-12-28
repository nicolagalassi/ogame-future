/** The site's plain modules (site/*.mjs), as far as the tests read them. */
declare module '*/site/scenes.mjs' {
  export const SCENES: { id: string; title?: string; extra?: { title?: string; text?: string[]; tips?: string[][] }[] }[];
  export const HOME: { id: string }[];
}
declare module '*/site/films.mjs' {
  export const FILMS: { id: string }[];
}
declare module '*/site/fresh.mjs' {
  export const TAKES: [string, string][];
  export function fingerprint(id: string, guide: string): string;
}
