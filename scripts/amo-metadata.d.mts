// Types for ./amo-metadata.mjs, so tests/amo-metadata.test.ts can import it under strict TypeScript.
export interface AmoMetadata {
  version: { release_notes: { it: string; 'en-US': string; 'en-GB': string }; approval_notes: string };
}
export function amoMetadata(input: { release: string; listing: string; node: string; npm: string }): AmoMetadata;
export function readDocs(): { release: string; listing: string };
